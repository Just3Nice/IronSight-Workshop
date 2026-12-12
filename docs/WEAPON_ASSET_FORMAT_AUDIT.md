# Weapon asset format audit (guns.zip)

Date: 2026-12-12
Baseline: Workshop 0.92
Input: user-provided guns.zip (121,832,177 bytes)

## Findings

- The ZIP contains 370 entries: one guns/ directory and 369 JavaScript files.
- 368 files use window.workshopCatalogModel(<JSON>);.
- One file, guns/custom-qbz95-ice-final.js, uses window.WORKSHOP_CUSTOM_MODELS registration and then registers metadata in window.WS_DATA.guns.
- Payloads are JSON data wrapped in JavaScript, not executable model-building code. Parse wrapper contents as JSON; do not evaluate these files merely to index metadata.
- Parsed records: 85 base models and 284 variants.
- One variant refers to base_id m4a1, which is not represented by a base-model record in this ZIP. However, Workshop 0.92's built-in GUN_INDEX includes m4a1 (M4 ACC-M), so this is only absent from the uploaded archive, not necessarily unresolved at runtime. Confirm that the built-in WS.guns entry retains id m4a1 before relying on the link.
- Common fields include name, parts, pieces, d, m, edge. Variants commonly add id, cat, base, base_id, variant, nebula, geo, and sometimes maskless.
- Geometry is stored in compact strings in parts (pos, uv, nrm, idx, pid) with vertex count n. Textures are embedded as data URLs (d, m, edge, sometimes nm).
- The manifest should contain metadata and relative paths only, not duplicate large base64 payloads.

## Three requested samples

| File | Registration | Name | Parts | Vertices in first part | Pieces | Base relationship |
|---|---|---|---:|---:|---:|---|
| guns/acr.js | workshopCatalogModel | ACR | 1 | 19,388 | 39 | Base model |
| guns/qbz95.js | workshopCatalogModel | QBZ 95 | 1 | 8,543 | 16 | Base model |
| guns/v-qbz95-ice-study.js | workshopCatalogModel | QBZ 95 · Ice (адаптация) | 1 | 8,543 | 16 | Variant of qbz95 |

The QBZ 95 Ice study shares pos, uv, idx, and scale with the base QBZ 95 first part, but nrm and pid differ. Treat it as a linked variant, not as byte-identical geometry.

## Integration recommendation

1. Keep original guns/*.js files as authoritative source payloads.
2. Generate a lightweight metadata manifest for browsing, searching, and filtering.
3. Resolve a selected asset to its source file and load the original payload through the editor's existing model-loading path.
4. Keep base models and variants distinct; variants expose their base_id relationship.
5. Add a dedicated parser for WORKSHOP_CUSTOM_MODELS registration. Do not append collection80.js to Workshop 0.92 without compatibility review.
6. Test ACR, QBZ 95 with a variant, and the custom ICE geometry entry before bulk integration.

## Validation boundary

This audit validates archive contents, wrapper syntax, JSON parsing, metadata counts, and sample-field comparisons. It does not claim that all 369 assets render correctly in a browser. Visual correctness requires testing in the actual editor.

## Workshop 0.92 loader contract

The HTML source already contains a lazy-loading path:

- `loadGun(i)` first checks `importedModels`, then asks the local bridge for a gun payload, otherwise fetches `guns/{id}.json`.
- It validates that the payload has `parts`, `pieces`, and a `name` matching `g.sourceName || g.name`.
- `refreshGunIndex(menu)` reads `guns/index.json`; it expects base entries in `index.guns` and skin entries in `index.variants`.
- Variant entries need `id`, `name`, `cat`, and `base_id`; the editor links them to a base model when it finds that base ID.

The converter therefore writes individual JSON payloads named by their asset IDs, plus an index with separate `guns` and `variants` arrays. The converter output is designed to match this contract. This is a stronger first integration path than injecting 369 JavaScript files into the page or adding collection80.js.

The generated `index.json` is a deployment artifact: place it at `guns/index.json` alongside the converted JSON payload files. Keep the original JS files in the source archive for provenance and future regeneration.
