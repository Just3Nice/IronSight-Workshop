#!/usr/bin/env python3
"""Regression checks using generated DDS data only."""
import base64
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from PIL import Image

SCRIPT = Path(__file__).with_name("Audit-DDS105.py")
spec = importlib.util.spec_from_file_location("dds105", SCRIPT)
dds = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dds)


def encode(im, fmt, **kw):
    out = io.BytesIO()
    im.save(out, fmt, **kw)
    return out.getvalue()


def uri(raw, mime):
    return "data:image/" + mime + ";base64," + base64.b64encode(raw).decode("ascii")


class DDSAudit(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.original = Image.new("RGB", (16, 8))
        self.original.putdata([(x*15, y*29, (x+y)*9) for y in range(8) for x in range(16)])
        self.source = encode(self.original, "DDS")
        self.path = self.root / "sample.dds"
        self.path.write_bytes(self.source)
        # Decode the stored DDS, then prepare independent expected representations.
        with Image.open(io.BytesIO(self.source)) as im:
            self.scaled = im.convert("RGB").resize((8, 4), Image.Resampling.LANCZOS)
        self.target_d = encode(self.scaled, "JPEG", quality=82, subsampling=2, optimize=True)
        self.target_m = encode(self.scaled.getchannel("B"), "PNG")
        self.pack = {"format": "workshop-model-export-2", "models": {"sample": {
            "d": uri(self.target_d, "jpeg"), "m": uri(self.target_m, "png")}}}
        self.manifest = {"pairs": [{"id": "sample", "field": f,
            "source": "sample.dds", "sourceSHA256": dds.sha(self.source)} for f in ("d", "m")]}

    def run_audit(self):
        return dds.audit(self.pack, self.manifest, self.root)

    def test_diffuse(self):
        r = dds.compare(self.source, self.target_d, "d")
        self.assertTrue(r["encodedEqual"])
        self.assertTrue(r["pixelEqual"])
        self.assertEqual(r["sourceSize"], [16, 8])
        self.assertEqual(r["targetSize"], [8, 4])

    def test_mask_blue(self):
        self.assertTrue(dds.compare(self.source, self.target_m, "m")["pixelEqual"])
        wrong = encode(self.scaled.getchannel("R"), "PNG")
        self.assertFalse(dds.compare(self.source, wrong, "m")["pixelEqual"])

    def test_one_changed_pixel(self):
        mask = self.scaled.getchannel("B")
        mask.putpixel((0, 0), (mask.getpixel((0, 0)) + 1) % 256)
        self.assertEqual(dds.compare(self.source, encode(mask, "PNG"), "m")["differentPixels"], 1)

    def test_alpha_only(self):
        mask = self.scaled.getchannel("B").convert("RGBA")
        r, g, b, _ = mask.getpixel((0, 0))
        mask.putpixel((0, 0), (r, g, b, 254))
        self.assertEqual(dds.compare(self.source, encode(mask, "PNG"), "m")["differentPixels"], 1)

    def test_wrong_signature(self):
        with self.assertRaises(ValueError):
            dds.compare(b"not DDS", self.target_d, "d")

    def test_unsupported_channel(self):
        with self.assertRaises(ValueError):
            dds.compare(self.source, self.target_m, "edge")

    def test_manifest_success(self):
        r = self.run_audit()
        self.assertTrue(r["passed"])
        self.assertEqual(r["equalPairs"], 2)
        self.assertFalse(r["provenanceVerified"])

    def test_hash_mismatch(self):
        self.manifest["pairs"][0]["sourceSHA256"] = "0"*64
        r = self.run_audit()
        self.assertFalse(r["passed"])
        self.assertIn("SHA256 mismatch", r["results"][0]["error"])

    def test_missing_source(self):
        self.path.unlink()
        self.assertFalse(self.run_audit()["passed"])

    def test_invalid_base64(self):
        self.pack["models"]["sample"]["m"] = "data:image/png;base64,@@@@"
        self.assertFalse(self.run_audit()["passed"])

    def test_duplicate_mapping(self):
        self.manifest["pairs"].append(self.manifest["pairs"][0])
        with self.assertRaises(ValueError):
            self.run_audit()

    def test_empty_manifest(self):
        self.manifest["pairs"] = []
        with self.assertRaises(ValueError):
            self.run_audit()

    def test_external_path(self):
        with tempfile.TemporaryDirectory() as external:
            path = Path(external) / "sample.dds"
            path.write_bytes(self.source)
            self.manifest["pairs"][0]["source"] = str(path.resolve())
            self.assertFalse(self.run_audit()["passed"])

    def test_cli_report_and_exit(self):
        export = self.root / "export.json"
        manifest = self.root / "manifest.json"
        report = self.root / "report.json"
        export.write_text(json.dumps(self.pack), encoding="utf-8")
        manifest.write_text(json.dumps(self.manifest), encoding="utf-8")
        command = [sys.executable, str(SCRIPT), "--export", str(export),
                   "--manifest", str(manifest), "--report", str(report)]
        self.assertEqual(subprocess.run(command, capture_output=True).returncode, 0)
        before = report.read_bytes()
        self.assertNotEqual(subprocess.run(command, capture_output=True).returncode, 0)
        self.assertEqual(before, report.read_bytes())
        report.unlink()
        self.manifest["pairs"][0]["sourceSHA256"] = "0"*64
        manifest.write_text(json.dumps(self.manifest), encoding="utf-8")
        self.assertEqual(subprocess.run(command, capture_output=True).returncode, 1)
        self.assertFalse(json.loads(report.read_bytes())["passed"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
