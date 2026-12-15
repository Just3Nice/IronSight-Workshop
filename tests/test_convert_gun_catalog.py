from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from tools.convert_gun_catalog import convert, parse_payload


def model_payload(name="ACR", asset_id=None, parts=None, pieces=None, **extra):
    result = {
        "name": name,
        "parts": parts if parts is not None else [{"n": 3, "pos": "abc", "uv": "uv"}],
        "pieces": pieces if pieces is not None else [{"a": 1}],
        "d": "data:image/png;base64,AA==",
        "m": "data:image/png;base64,AA==",
        "edge": "data:image/png;base64,AA==",
    }
    if asset_id:
        result["id"] = asset_id
    result.update(extra)
    return result


class ConverterTests(unittest.TestCase):
    def setUp(self):
        self.editor_categories = {
            "acr": {"name": "ACR", "cat": "Assault rifles"},
            "m4a1": {"name": "M4 ACC-M", "cat": "Assault rifles"},
        }

    def test_standard_catalog_wrapper(self):
        value = {"name": "ACR", "parts": [], "pieces": []}
        source = "window.workshopCatalogModel(" + json.dumps(value) + ");"
        parsed = parse_payload("guns/acr.js", source)
        self.assertEqual(parsed["name"], "ACR")

    def test_custom_model_wrapper(self):
        value = {"id": "custom-qbz95-ice-final", "name": "QBZ 95 · ICE Geometry"}
        source = (
            'window.WORKSHOP_CUSTOM_MODELS = window.WORKSHOP_CUSTOM_MODELS || {};\n'
            'window.WORKSHOP_CUSTOM_MODELS["custom-qbz95-ice-final"] = '
            + json.dumps(value) + ';\n'
            'window.WS_DATA.guns.push({id:"custom-qbz95-ice-final"});'
        )
        parsed = parse_payload("guns/custom-qbz95-ice-final.js", source)
        self.assertEqual(parsed["id"], "custom-qbz95-ice-final")

    def test_extracts_shared_geometry_once_and_infers_exact_name_relation(self):
        shape_parts = [{"n": 3, "pos": "same", "uv": "same"}]
        shape_pieces = [{"a": 1}]
        sources = [
            ("guns/acr.js", ("window.workshopCatalogModel(" + json.dumps(model_payload("ACR")) + ");").encode()),
            ("guns/v-acr-ice.js", ("window.workshopCatalogModel(" + json.dumps(model_payload(
                "ACR · Ice", "v-acr-ice", shape_parts, shape_pieces,
                base="ACR", base_id="acr", variant="Ice", geo="geo-123456abcdef"
            )) + ");").encode()),
            ("guns/v-acr-fire.js", ("window.workshopCatalogModel(" + json.dumps(model_payload(
                "ACR · Fire", "v-acr-fire", shape_parts, shape_pieces,
                base="ACR", base_id="acr", variant="Fire", geo="geo-123456abcdef",
                d="data:image/png;base64,BB=="
            )) + ");").encode()),
            ("guns/m4-fire-howl.js", ("window.workshopCatalogModel(" + json.dumps(model_payload("M4 ACC-M · Fire Howl")) + ");").encode()),
        ]
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            result = convert(sources, out, self.editor_categories)
            self.assertEqual(result["assets"], 4)
            self.assertEqual(result["baseModels"], 1)
            self.assertEqual(result["variants"], 3)
            self.assertEqual(result["geometryPayloads"], 1)
            self.assertEqual(result["unresolvedBaseIds"], [])
            index = json.loads((out / "guns/index.json").read_text(encoding="utf-8"))
            self.assertEqual(len(index["guns"]), 1)
            self.assertEqual(len(index["variants"]), 3)
            self.assertEqual(next(v for v in index["variants"] if v["id"] == "m4-fire-howl")["base_id"], "m4a1")
            slim = json.loads((out / "guns/v-acr-ice.json").read_text(encoding="utf-8"))
            self.assertEqual(slim["geo"], "geo-123456abcdef")
            self.assertNotIn("parts", slim)
            self.assertNotIn("pieces", slim)
            self.assertNotIn("edge", slim)
            shape = json.loads((out / "guns/geo-123456abcdef.json").read_text(encoding="utf-8"))
            self.assertEqual(shape["parts"], shape_parts)
            self.assertEqual(shape["pieces"], shape_pieces)
            self.assertIn("edge", shape)

    def test_rejects_conflicting_payloads_for_shared_geometry(self):
        sources = [
            ("guns/v-acr-a.js", ("window.workshopCatalogModel(" + json.dumps(model_payload(
                "ACR · A", "v-a", base="ACR", base_id="acr", variant="A", geo="geo-123456abcdef")) + ");").encode()),
            ("guns/v-acr-b.js", ("window.workshopCatalogModel(" + json.dumps(model_payload(
                "ACR · B", "v-b", parts=[{"n": 3, "pos": "DIFFERENT"}],
                base="ACR", base_id="acr", variant="B", geo="geo-123456abcdef")) + ");").encode()),
        ]
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaisesRegex(ValueError, "Conflicting"):
                convert(sources, Path(tmp), self.editor_categories)


if __name__ == "__main__":
    unittest.main()
