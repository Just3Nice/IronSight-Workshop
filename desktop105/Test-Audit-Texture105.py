#!/usr/bin/env python3
"""Regression tests using generated images only; no game assets required."""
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

SCRIPT = Path(__file__).with_name('Audit-Texture105.py')
spec = importlib.util.spec_from_file_location('texture105', SCRIPT)
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


def png(colour=(10, 20, 30, 40), size=(3, 2), compression=6):
    out = io.BytesIO()
    Image.new('RGBA', size, colour).save(out, format='PNG', compress_level=compression)
    return out.getvalue()


def uri(raw):
    return 'data:image/png;base64,' + base64.b64encode(raw).decode('ascii')


class TextureAudit(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name).resolve()
        self.original = png()
        self.pack = {'format': 'workshop-model-export-2', 'models': {
            'skin': {'d': uri(self.original), 'm': uri(self.original), 'geo': 'geo-skin'},
            'geo-skin': {'edge': uri(self.original)}}}
        self.manifest = {'models': [{'id': 'skin', 'textures': {
            f: f + '.png' for f in audit.FIELDS}}]}
        for f in audit.FIELDS:
            (self.root / (f + '.png')).write_bytes(self.original)

    def run_audit(self):
        return audit.audit(self.pack, self.manifest, self.root)

    def test_identical(self):
        r = self.run_audit()
        self.assertTrue(r['passed'])
        self.assertEqual(r['equalChannels'], 3)
        self.assertFalse(r['provenanceVerified'])
        self.assertTrue(all(x['encodedEqual'] for x in r['results']))

    def test_different_encoding_same_pixels(self):
        r = audit.compare(png(compression=0), png(compression=9))
        self.assertFalse(r['encodedEqual'])
        self.assertTrue(r['pixelEqual'])
        self.assertEqual(r['differentPixels'], 0)

    def test_rgb_change_with_unchanged_alpha(self):
        r = audit.compare(self.original, png((11, 20, 30, 40)))
        self.assertFalse(r['pixelEqual'])
        self.assertEqual(r['differentPixels'], 6)

    def test_alpha_only_change(self):
        r = audit.compare(self.original, png((10, 20, 30, 41)))
        self.assertFalse(r['pixelEqual'])
        self.assertEqual(r['differentPixels'], 6)

    def test_one_changed_pixel(self):
        with Image.open(io.BytesIO(self.original)) as im:
            im.putpixel((1, 1), (0, 0, 0, 0))
            out = io.BytesIO()
            im.save(out, format='PNG')
        self.assertEqual(audit.compare(self.original, out.getvalue())['differentPixels'], 1)

    def test_dimensions(self):
        r = audit.compare(self.original, png(size=(2, 3)))
        self.assertFalse(r['pixelEqual'])
        self.assertIsNone(r['differentPixels'])

    def test_shared_edge_mismatch(self):
        (self.root / 'edge.png').write_bytes(png((0, 0, 0, 0)))
        r = self.run_audit()
        self.assertFalse(r['passed'])
        self.assertEqual(r['equalChannels'], 2)
        self.assertEqual(r['results'][2]['differentPixels'], 6)

    def test_missing_shared_geometry(self):
        del self.pack['models']['geo-skin']
        r = self.run_audit()
        self.assertFalse(r['passed'])
        self.assertTrue(all('error' in x for x in r['results']))

    def test_missing_reference(self):
        (self.root / 'm.png').unlink()
        self.assertFalse(self.run_audit()['passed'])

    def test_missing_channel(self):
        del self.pack['models']['skin']['d']
        self.assertFalse(self.run_audit()['passed'])

    def test_invalid_base64(self):
        self.pack['models']['skin']['d'] = 'data:image/png;base64,@@@@'
        self.assertFalse(self.run_audit()['passed'])

    def test_external_reference(self):
        with tempfile.TemporaryDirectory() as other:
            external = Path(other) / 'd.png'
            external.write_bytes(self.original)
            self.manifest['models'][0]['textures']['d'] = str(external.resolve())
            self.assertFalse(self.run_audit()['passed'])

    def test_duplicate_ids(self):
        self.manifest['models'] *= 2
        with self.assertRaises(ValueError):
            self.run_audit()

    def test_empty_manifest(self):
        self.manifest['models'] = []
        with self.assertRaises(ValueError):
            self.run_audit()

    def test_cli_exit_and_no_overwrite(self):
        export = self.root / 'export.json'
        manifest = self.root / 'manifest.json'
        report = self.root / 'report.json'
        export.write_text(json.dumps(self.pack), encoding='utf-8')
        manifest.write_text(json.dumps(self.manifest), encoding='utf-8')
        cmd = [sys.executable, str(SCRIPT), '--export', str(export), '--manifest', str(manifest), '--report', str(report)]
        self.assertEqual(subprocess.run(cmd, capture_output=True).returncode, 0)
        before = report.read_bytes()
        self.assertNotEqual(subprocess.run(cmd, capture_output=True).returncode, 0)
        self.assertEqual(report.read_bytes(), before)
        report.unlink()
        (self.root / 'd.png').write_bytes(png((99, 99, 99, 99)))
        self.assertEqual(subprocess.run(cmd, capture_output=True).returncode, 1)
        self.assertFalse(json.loads(report.read_bytes())['passed'])


if __name__ == '__main__':
    unittest.main(verbosity=2)
