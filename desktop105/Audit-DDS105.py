#!/usr/bin/env python3
"""Audit an explicit game DDS-to-Workshop mapping without modifying assets.

Manifest: {"pairs":[{"id":"model-id","field":"d","source":"file_d.dds",
"sourceSHA256":"<64 hex digits>"}]}. For masks field="m" uses the fixed B channel.
Paths are relative to manifest. A match does not establish provenance.
Base colour recolouring, fallback masks and edge generation are not assumed.
"""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path

from PIL import Image, ImageChops


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def compare(source, target, field):
    if field not in ("d", "m"):
        raise ValueError("only diffuse d and mask m are supported")
    if not source.startswith(b"DDS "):
        raise ValueError("reference is not DDS")
    with Image.open(io.BytesIO(target)) as target_image:
        expected = target_image.convert("RGBA")
    with Image.open(io.BytesIO(source)) as original:
        size = original.size
        scaled = original.convert("RGB").resize(expected.size, Image.Resampling.LANCZOS)
    out = io.BytesIO()
    if field == "d":
        scaled.save(out, "JPEG", quality=82, subsampling=2, optimize=True)
    else:
        scaled.getchannel("B").save(out, "PNG")
    converted = out.getvalue()
    with Image.open(io.BytesIO(converted)) as image:
        actual = image.convert("RGBA")
    diff = ImageChops.difference(actual, expected)
    mask = diff.getchannel(0)
    for c in (1, 2, 3):
        mask = ImageChops.lighter(mask, diff.getchannel(c))
    count = expected.width * expected.height - mask.histogram()[0]
    return {"sourceSize": list(size), "targetSize": list(expected.size),
            "convertedSHA256": sha(converted), "targetSHA256": sha(target),
            "encodedEqual": converted == target, "differentPixels": count,
            "pixelEqual": count == 0}


def audit(pack, manifest, root):
    if pack.get("format") != "workshop-model-export-2":
        raise ValueError("unsupported export format")
    pairs = manifest["pairs"]
    if not isinstance(pairs, list) or not pairs:
        raise ValueError("empty manifest")
    keys = [(p["id"], p["field"]) for p in pairs]
    if len(set(keys)) != len(keys):
        raise ValueError("duplicate mapping")
    result = []
    for pair in pairs:
        item = {"id": pair["id"], "field": pair["field"], "pixelEqual": False}
        try:
            path = (root / pair["source"]).resolve(strict=True)
            if not path.is_relative_to(root) or not path.is_file():
                raise ValueError("source must be within manifest directory")
            source = path.read_bytes()
            item["sourceSHA256"] = sha(source)
            if item["sourceSHA256"] != pair["sourceSHA256"].lower():
                raise ValueError("source SHA256 mismatch")
            uri = pack["models"][pair["id"]][pair["field"]]
            header, encoded = uri.split(",", 1)
            if not header.startswith("data:image/") or not header.endswith(";base64"):
                raise ValueError("target is not an embedded image")
            item.update(compare(source, base64.b64decode(encoded, validate=True), pair["field"]))
        except Exception as exc:
            item["error"] = type(exc).__name__ + ": " + str(exc)
        result.append(item)
    equal = sum(item["pixelEqual"] for item in result)
    return {"passed": equal == len(pairs), "expectedPairs": len(pairs),
            "equalPairs": equal, "provenanceVerified": False, "results": result}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("export", "manifest", "report"):
        parser.add_argument("--" + arg, required=True, type=Path)
    args = parser.parse_args()
    if args.report.exists():
        parser.error("report already exists")
    export = args.export.read_bytes()
    manifest = args.manifest.read_bytes()
    result = audit(json.loads(export), json.loads(manifest), args.manifest.resolve().parent)
    result.update(exportSHA256=sha(export), manifestSHA256=sha(manifest))
    with args.report.open("x", encoding="utf-8") as out:
        json.dump(result, out, ensure_ascii=False, indent=2)
    print(f"Exact converted pixel matches: {result['equalPairs']}/{result['expectedPairs']}")
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
