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

    def test_refuses_already_patched_source(self):
        result = patch(self.minimal_source())
        with self.assertRaisesRegex(ValueError, "already contains"):
            patch(result)

    def test_refuses_wrong_editor_version(self):
        with self.assertRaisesRegex(ValueError, "opt90.js"):
            patch("<html><body><script>no version marker</script></body></html>")


if __name__ == "__main__":
    unittest.main()
