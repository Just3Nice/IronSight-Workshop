from __future__ import annotations

import unittest

from tools.patch_workshop_html import patch


class WorkshopHtmlPatcherTests(unittest.TestCase):
    def minimal_source(self):
        return (
            '<html><head>'
            '<script src="./gallery90.js"></script>'
            '<script src="./opt90.js"></script>'
            '</head><body><script>'
            'const WS = window.WS_DATA; const GUN_INDEX = {guns:[]};'
            'let spin = false;'
            'const shine=light91(M);gl.uniform1f(U.uZoneView, zoneView ? 1 : 0);'
            '[baseOv && baseOv.gi === cur.gi ? baseOv.tex : cur.dTex, bakeTex, cur.eTex, noiseTex, scratchTex, flagTex, cur.nTex,materialTex||cur.nTex].forEach'
            'gl.uniform1f(U.uHas,materialTex?1:0);'
            'for(let pass=0;pass<(partUI.open&&partUI.ids.size?2:1);pass++){'
            'shine?.();paintHandles92();'
            '    spin(on) { spin = !!on; },\n    capture(w, h) {\n      if (!cur) return null;\n      drawFrame(); dirty = false;\n      const c = mk(w, h), x = c.getContext("2d"), s = Math.max(w / cv.width, h / cv.height);'
            'function selectGun(){} function fillGunMenu(){} function syncGunMenu(){}'
            'installLanguage();install80();install90();install91();install92();initCaps();\n})();'
            '</script></body></html>'
        )

    def test_adds_module_and_bridge_without_mutating_input(self):
        original = self.minimal_source()
        result = patch(original)
        self.assertNotIn("asset-library.js", original)
        self.assertIn('<script src="./asset-library/asset-library.js"></script>', result)
        self.assertIn("catalogDefinitions: GUN_INDEX.guns", result)
        self.assertIn("window.installIronSightAssetLibrary92", result)
        self.assertIn("captureAssetPreview: async", result)
        self.assertIn("previewOnly = false", result)
        self.assertIn("capture(w, h, clean = false)", result)
        self.assertIn("spinning() { return spin; }", result)

    def test_refuses_already_patched_source(self):
        result = patch(self.minimal_source())
        with self.assertRaisesRegex(ValueError, "already contains"):
            patch(result)

    def test_refuses_wrong_editor_version(self):
        with self.assertRaisesRegex(ValueError, "opt90.js"):
            patch("<html><body><script>no version marker</script></body></html>")


if __name__ == "__main__":
    unittest.main()
