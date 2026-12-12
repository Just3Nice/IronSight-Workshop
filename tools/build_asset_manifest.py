#!/usr/bin/env python3
"""Build an inventory-only Asset Library manifest from archive_file_manifest.csv.

This script indexes file metadata only. It does not extract assets, validate model
payloads, generate previews, or grant redistribution permissions.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import PurePosixPath
from typing import Any


GROUP_RULES = {
    "TF2 previews": ("tf2", "preview", "effects-previews"),
    "TF2 preview images": ("tf2", "preview", "effects-previews"),
    "TF2 particle systems": ("tf2", "particle-source", "effects-source"),
    "TF2 particle systems (.pcf)": ("tf2", "particle-source", "effects-source"),
    "TF2 material definitions": ("tf2", "material-source", "effects-source"),
    "TF2 materials (.vmt)": ("tf2", "material-source", "effects-source"),
    "TF2 texture files": ("tf2", "texture-source", "effects-source"),
    "IronSight weapon/model data": ("ironsight", "weapon-model-source", "weapons"),
    "IronSight weapon catalog": ("ironsight", "weapon-catalog", "weapons"),
    "IronSight skin reference images": ("ironsight", "reference-image", "references"),
    "Skin artwork and texture maps": ("ironsight", "texture-artwork", "skins"),
    "Custom QBZ95 ICE model/source": ("custom", "custom-model-source", "models"),
    "Workshop model/skin exports and status": ("ironsight", "model-skin-export", "exports"),
    "Editor data/dependencies": ("custom", "editor-dependency", "editor"),
    "Editor application": ("custom", "editor-source", "editor"),
    "Separate client package": ("ironsight", "client-package", "client"),
    "Separate IronSight client package": ("ironsight", "client-package", "client"),
    "Other project file": ("custom", "other-file", "misc"),
}

EXTENSION_TYPES = {
    ".png": "image",
    ".jpg": "image",
    ".jpeg": "image",
    ".webp": "image",
    ".gif": "image",
    ".pcf": "particle-source",
    ".vmt": "material-source",
    ".vtf": "texture-source",
    ".obj": "mesh-source",
    ".mtl": "material-definition",
    ".html": "html-source",
    ".js": "javascript-source",
    ".json": "json-data",
    ".blend": "blend-source",
    ".glb": "glb-model",
    ".gltf": "gltf-model",
    ".csv": "table-data",
    ".txt": "text-document",
    ".md": "markdown-document",
    ".zip": "archive",
    ".rar": "archive",
}


def slugify(value: str) -> str:
    value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    value = re.sub(r"[^a-zA-Z0-9]+", "-", value.lower()).strip("-")
    return value[:64] or "asset"


def tokenize(path: str, group: str) -> list[str]:
    text = f"{PurePosixPath(path).stem} {group}".lower()
    words = re.findall(r"[a-z0-9]+|[а-яё]+", text)
    # Keep deterministic order and remove duplicate/one-character tokens.
    return list(dict.fromkeys(word for word in words if len(word) > 1))[:20]


def classify(path: str, extension: str, group: str) -> tuple[str, str, str]:
    source_game, default_type, category = GROUP_RULES.get(
        group, ("custom", EXTENSION_TYPES.get(extension, "unknown-file"), "misc")
    )
    # An extension-based type is more precise when the group is generic.
    if group == "Other project file":
        default_type = EXTENSION_TYPES.get(extension, default_type)
    return source_game, default_type, category


def build_record(row: dict[str, str]) -> dict[str, Any]:
    archive_path = (row.get("archive_relative_path") or "").replace("\\", "/").strip()
    if not archive_path:
        raise ValueError("Row has an empty archive_relative_path")

    extension = (row.get("extension") or PurePosixPath(archive_path).suffix).lower()
    group = (row.get("group") or "Other project file").strip()
    try:
        size_bytes = int(row.get("size_bytes") or 0)
    except ValueError as exc:
        raise ValueError(f"Invalid size_bytes for {archive_path}") from exc

    source_game, asset_type, category = classify(archive_path, extension, group)
    filename = PurePosixPath(archive_path).name
    stem = PurePosixPath(filename).stem
    digest = hashlib.sha256(archive_path.casefold().encode("utf-8")).hexdigest()[:10]
    asset_id = ".".join(
        ("asset", source_game, asset_type, slugify(stem), digest)
    )

    return {
        "id": asset_id,
        "name": stem.replace("_", " ").replace("-", " ").strip() or filename,
        "type": asset_type,
        "category": category,
        "sourceGame": source_game,
        "source": {
            "archivePath": archive_path,
            "group": group,
            "author": None,
            "license": "unknown",
            "permission": "review-required",
        },
        "file": {
            "extension": extension,
            "sizeBytes": size_bytes,
            "storagePath": None,
        },
        "preview": None,
        "tags": tokenize(archive_path, group),
        "dependencies": [],
        "status": "inventory-only",
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", default="archive_file_manifest.csv", help="Input CSV inventory")
    parser.add_argument("--output", default="assets/manifest.json", help="Output JSON manifest")
    args = parser.parse_args()

    records: list[dict[str, Any]] = []
    errors: list[str] = []
    with open(args.input, "r", encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        required = {"archive_relative_path", "size_bytes", "extension", "group"}
        missing = required - set(reader.fieldnames or [])
        if missing:
            raise SystemExit("CSV is missing columns: " + ", ".join(sorted(missing)))
        for line_number, row in enumerate(reader, start=2):
            try:
                records.append(build_record(row))
            except Exception as exc:  # Keep processing the remaining inventory rows.
                errors.append(f"line {line_number}: {exc}")

    ids = [record["id"] for record in records]
    if len(ids) != len(set(ids)):
        raise SystemExit("Generated duplicate asset IDs; review path normalization.")

    manifest = {
        "schemaVersion": 1,
        "generatedFrom": PurePosixPath(args.input).name,
        "generationMode": "inventory-only",
        "assetCount": len(records),
        "assets": records,
    }

    output_path = args.output
    output_parent = PurePosixPath(output_path).parent
    if str(output_parent) not in ("", "."):
        import os
        os.makedirs(str(output_parent), exist_ok=True)

    with open(output_path, "w", encoding="utf-8", newline="\n") as destination:
        json.dump(manifest, destination, ensure_ascii=False, indent=2)
        destination.write("\n")

    group_counts = Counter(record["source"]["group"] for record in records)
    print(f"Wrote {len(records)} assets to {output_path}")
    for group, count in sorted(group_counts.items()):
        print(f"  {group}: {count}")
    if errors:
        print(f"Skipped {len(errors)} rows:")
        for error in errors[:20]:
            print("  " + error)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
