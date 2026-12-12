#!/usr/bin/env python3
"""Create a separate Workshop 0.92 HTML copy that loads the Asset Library module."""
from __future__ import annotations
import argparse
from pathlib import Path

MODULE_TAG = '<script src="./asset-library/asset-library.js"></script>'
HOOK = """if (typeof window.installIronSightAssetLibrary92 === "function") {
  window.installIronSightAssetLibrary92({
    WS,
    catalogDefinitions: GUN_INDEX.guns,
    fillGunMenu,
    syncGunMenu,
    getCurrentGunIndex: () => state.gun,
    selectGunById: async id => {
      const index = WS.guns.findIndex(g => g.id === id);
      if (index < 0) return false;
      return await selectGun(index);
    }
  });
}
"""
HOOK_ANCHOR = "installLanguage();install80();install90();install91();install92();initCaps();\n})();"

def patch(source: str) -> str:
    if "window.installIronSightAssetLibrary92" in source:
        raise ValueError("Source already contains the Asset Library hook; use original Workshop_092.html.")
    opt_tag = '<script src="./opt90.js"></script>'
    if opt_tag not in source:
        raise ValueError("Could not find opt90.js script tag; this patcher targets Workshop 0.92.")
    source = source.replace(opt_tag, opt_tag + MODULE_TAG, 1)
    if source.count(HOOK_ANCHOR) != 1:
        raise ValueError("Could not uniquely locate the Workshop 0.92 initialization anchor.")
    return source.replace(HOOK_ANCHOR,
        "installLanguage();install80();install90();install91();install92();initCaps();\n" + HOOK + "})();", 1)

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--input", type=Path, default=Path("Workshop_092.html"))
    ap.add_argument("--output", type=Path, default=Path("Workshop_092_AssetLibrary.html"))
    args = ap.parse_args()
    if not args.input.is_file():
        raise SystemExit("Input HTML not found: " + str(args.input))
    try:
        result = patch(args.input.read_text(encoding="utf-8-sig"))
    except Exception as exc:
        raise SystemExit("PATCH FAILED: " + str(exc))
    args.output.write_text(result, encoding="utf-8")
    print("Created separate patched editor:", args.output)

if __name__ == "__main__":
    main()
