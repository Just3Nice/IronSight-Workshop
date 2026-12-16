#!/usr/bin/env python3
"""Local exact texture audit. Requires Pillow. No network or asset writes.
Manifest: {"models": [{"id":"qbz95", "textures":{"d":"qbz95/d.png",
"m":"qbz95/m.png", "edge":"qbz95/edge.png"}}]}. Paths are relative to manifest.
Use independently acquired reference images; this tool cannot certify provenance.
"""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path

from PIL import Image, ImageChops

FIELDS = ("d", "m", "edge")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def image(data):
    with Image.open(io.BytesIO(data)) as im:
        if getattr(im, "n_frames", 1) != 1:
            raise ValueError("multi-frame image unsupported")
        im.load()
        return im.convert("RGBA")


def compare(candidate, reference):
    a, b = image(candidate), image(reference)
    result = {"candidateSize": list(a.size), "referenceSize": list(b.size),
              "encodedEqual": candidate == reference,
              "candidateFileSHA256": sha(candidate), "referenceFileSHA256": sha(reference),
              "candidateRGBASHA256": sha(a.tobytes()), "referenceRGBASHA256": sha(b.tobytes()),
              "pixelEqual": False, "differentPixels": None}
    if a.size == b.size:
        diff = ImageChops.difference(a, b)
        # Include alpha; do not rely on RGBA getbbox's default alpha-only behaviour.
        mask = diff.getchannel(0)
        for channel in (1, 2, 3):
            mask = ImageChops.lighter(mask, diff.getchannel(channel))
        result["differentPixels"] = a.width * a.height - mask.histogram()[0]
        result["pixelEqual"] = result["differentPixels"] == 0
    return result


def audit(pack, manifest, root):
    if pack.get("format") != "workshop-model-export-2":
        raise ValueError("unsupported export format")
    models = pack["models"]
    rows = manifest["models"]
    if not isinstance(rows, list) or not rows:
        raise ValueError("empty reference manifest")
    ids = [row["id"] for row in rows]
    if len(set(ids)) != len(ids):
        raise ValueError("duplicate reference IDs")
    results = []
    for row in rows:
        for field in FIELDS:
            item = {"id": row["id"], "field": field, "pixelEqual": False}
            try:
                model = models[row["id"]]
                shape = models[model["geo"]] if model.get("geo") else model
                value = (shape if field == "edge" else model)[field]
                header, payload = value.split(",", 1)
                if not header.startswith("data:image/") or not header.endswith(";base64"):
                    raise ValueError("not an embedded image")
                candidate = base64.b64decode(payload, validate=True)
                path = (root / row["textures"][field]).resolve(strict=True)
                if not path.is_relative_to(root) or not path.is_file():
                    raise ValueError("reference must be a file inside manifest directory")
                item.update(compare(candidate, path.read_bytes()))
            except Exception as exc:
                item["error"] = type(exc).__name__ + ": " + str(exc)
            results.append(item)
    passed = sum(x["pixelEqual"] for x in results)
    return {"passed": passed == len(rows) * len(FIELDS), "referenceModels": len(rows),
            "expectedChannels": len(rows) * len(FIELDS), "equalChannels": passed,
            "provenanceVerified": False, "results": results}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", required=True, type=Path)
    parser.add_argument("--manifest", required=True, type=Path)
    parser.add_argument("--report", required=True, type=Path)
    args = parser.parse_args()
    if args.report.exists():
        parser.error("report already exists")
    pack_bytes = args.export.read_bytes()
    manifest_bytes = args.manifest.read_bytes()
    result = audit(json.loads(pack_bytes), json.loads(manifest_bytes), args.manifest.resolve().parent)
    result.update(exportSHA256=sha(pack_bytes), manifestSHA256=sha(manifest_bytes))
    with args.report.open("x", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print(f"Exact RGBA matches: {result['equalChannels']}/{result['expectedChannels']}")
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
