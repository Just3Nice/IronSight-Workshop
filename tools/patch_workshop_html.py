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
    },
    captureAssetPreview: async (id, width = 420, height = 236) => {
      const index = WS.guns.findIndex(g => g.id === id);
      if (index < 0 || typeof viewer?.capture !== "function" || typeof viewer?.setGun !== "function") return null;
      const previousIndex = state.gun;
      const previousCamera = typeof viewer.camera === "function" ? viewer.camera() : null;
      const previousSpin = typeof viewer.spinning === "function" ? viewer.spinning() : false;
      const previousSpread = spread90;
      const previousExplode = d92.explode;
      let preview = null;
      try {
        if (WS.guns[index].lazy) await loadGun(index);
        const loaded = await viewer.setGun(index);
        if (!loaded) throw new Error("Unable to render preview for " + id + ".");
        spread90 = false;
        d92.explode = 0;
        viewer.spin?.(false);viewer.reset?.();
        viewer.setZones(zmapFor(index), index);viewer.setHover([]);viewer.dirty();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const image = viewer.capture(width, height, true);
        if (image) preview = image.toDataURL("image/jpeg", 0.84);
      } finally {
        spread90 = previousSpread;d92.explode = previousExplode;
        if (Number.isInteger(previousIndex) && WS.guns[previousIndex]) {
          await viewer.setGun(previousIndex);viewer.setZones(zmapFor(previousIndex), previousIndex);
        }
        if (previousCamera && typeof viewer.restoreCamera === "function") viewer.restoreCamera(previousCamera);
        viewer.spin?.(previousSpin);viewer.setHover([]);viewer.dirty();
      }
      return preview;
    }
  });
}
"""
HOOK_ANCHOR = "installLanguage();install80();install90();install91();install92();initCaps();\n})();"

PREVIEW_PATCHES = (
    ("let spin = false;", "let previewOnly = false;\n  let spin = false;"),
    ("const shine=light91(M);gl.uniform1f(U.uZoneView, zoneView ? 1 : 0);", "const shine=previewOnly?null:light91(M);gl.uniform1f(U.uZoneView, previewOnly ? 0 : zoneView ? 1 : 0);"),
    ("[baseOv && baseOv.gi === cur.gi ? baseOv.tex : cur.dTex, bakeTex, cur.eTex, noiseTex, scratchTex, flagTex, cur.nTex,materialTex||cur.nTex].forEach", "[!previewOnly && baseOv && baseOv.gi === cur.gi ? baseOv.tex : cur.dTex, bakeTex, cur.eTex, noiseTex, scratchTex, flagTex, cur.nTex,previewOnly ? cur.nTex : materialTex||cur.nTex].forEach"),
    ("gl.uniform1f(U.uHas,materialTex?1:0);", "gl.uniform1f(U.uHas,!previewOnly&&materialTex?1:0);"),
    ("for(let pass=0;pass<(partUI.open&&partUI.ids.size?2:1);pass++){", "for(let pass=0;pass<(!previewOnly&&partUI.open&&partUI.ids.size?2:1);pass++){"),
    ("shine?.();paintHandles92();", "shine?.();if(!previewOnly)paintHandles92();"),
    ("    spin(on) { spin = !!on; },\n    capture(w, h) {", "    spin(on) { spin = !!on; },\n    spinning() { return spin; },\n    capture(w, h, clean = false) {"),
    ("    capture(w, h, clean = false) {\n      if (!cur) return null;\n      drawFrame(); dirty = false;\n      const c = mk(w, h), x = c.getContext(\"2d\"), s = Math.max(w / cv.width, h / cv.height);", "    capture(w, h, clean = false) {\n      if (!cur) return null;\n      const wasPreviewOnly = previewOnly;\n      if (clean) previewOnly = true;\n      let c;\n      try {\n        drawFrame(); dirty = false;\n        c = mk(w, h);\n      } finally {\n        previewOnly = wasPreviewOnly;\n      }\n      const x = c.getContext(\"2d\"), s = Math.max(w / cv.width, h / cv.height);")
)


def patch(source: str) -> str:
    if "window.installIronSightAssetLibrary92" in source:
        raise ValueError("Source already contains the Asset Library hook; use original Workshop_092.html.")
    opt_tag = '<script src="./opt90.js"></script>'
    if opt_tag not in source:
        raise ValueError("Could not find opt90.js script tag; this patcher targets Workshop 0.92.")
    source = source.replace(opt_tag, opt_tag + MODULE_TAG, 1)
    for old, new in PREVIEW_PATCHES:
        if source.count(old) != 1:
            raise ValueError("Could not uniquely locate a Workshop 0.92 3D-preview anchor: " + old[:90])
        source = source.replace(old, new, 1)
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
