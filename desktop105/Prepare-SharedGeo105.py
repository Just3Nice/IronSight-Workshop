"""Create CI-only split geometry from the already pinned JS catalog sample."""
import json
import pathlib
import sys

source, destination = map(pathlib.Path, sys.argv[1:])
text = source.read_text(encoding="utf-8")
model = json.loads(text[text.index("(") + 1:text.rindex(")")])
if not model.get("parts") or not model.get("pieces"):
    raise ValueError("Pinned catalog fixture has no geometry")
destination.mkdir(parents=True, exist_ok=True)
geometry = {key: model[key] for key in ("parts", "pieces", "edge") if key in model}
for name, data in (("geo-ci105.json", geometry), ("geo-ci105malformed.json", {"parts": {}, "pieces": []})):
    path = destination / name
    with path.open("x", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
if (destination / "geo-ci105missing.json").exists():
    raise ValueError("Missing-geometry control must not exist")
