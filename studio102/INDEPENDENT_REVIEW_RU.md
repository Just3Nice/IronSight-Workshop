# Workshop 0.102 — independent QA review

- Reviewed PR: [#11](https://github.com/Just3Nice/IronSight-Workshop/pull/11)
- Source branch: `feature/studio-102`
- Exact source commit: `98e34069b35b0667d1088a5ec94ba81d7e54edb1`
- Base branch: `feature/studio-101` at `2730061886229915e6973c386647c523e421f35e`
- Review branch: `qa/studio-102-independent-review`
- Scope: static code review, CI log inspection, inventory CSV analysis and an additional no-VAO fallback regression test.

## Results independently confirmed

Both PR #11 Actions runs completed successfully:

- Push run [49074985995](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49074985995): success.
- Pull-request run [49075010057](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49075010057): success.

The push log confirms:

- Python build / generated HTML consistency check passed.
- `npm test` passed, including project migration, pattern/undo flows, split-scissor and scroll assertions, PCF alpha fixtures and particle cleanup.
- `npm run stress` passed for 12 synthetic model copies. The test serialized a 5,172,931-character JSON project in 8 ms and reopened it in 76 ms in jsdom. This is a mocked DOM/storage/canvas benchmark, **not** a real browser/GPU performance benchmark.
- Mesa offscreen OpenGL ES 3.2 compiled and exercised the two shader variants. The recorded red channel values were neutral 214, rotated 105, warm 249 and cool 180.
- Playwright Chrome ran at 390 px and 1366 px. Both runs passed the Escape scroll restore and 1600×1000 PNG checks; the selected pattern changed 90,009 PNG channel samples under the test's threshold.

Do not overstate the result: Chrome was launched with SwiftShader flags; this is real browser automation but software rendering, not a physical GPU test.

## Findings / attention points

### P1 — wrong WebGL enum when capturing ARRAY_BUFFER binding

The reviewed code uses `gl.getParameter(gl.ARRAY_BUFFER)`. `getParameter()` requires `gl.ARRAY_BUFFER_BINDING`; `ARRAY_BUFFER` is a target enum for `bindBuffer()`, not a valid `getParameter()` pname. A real WebGL context reports `INVALID_ENUM` for this query and the guard does not capture the caller's current array buffer. The cleanup can then call `bindBuffer(gl.ARRAY_BUFFER, null)`, unbinding the application's previous buffer.

I added `fallback-state.test.cjs` as a standalone reproducer. Run `npm run review-fallback`. It deliberately throws on unknown `getParameter()` enums and exercises the no-VAO path with eight attribute slots. It is not included in default `npm test` yet because it is expected to expose the current defect; after the source and generated HTML are fixed together, promote it to the standard test command.

### P1 — WebGL context restoration does not rebuild the PCF renderer resources

The 0.102 builder injects an `OES_vertex_array_object` extension object and creates `obj102/vao102` once. The PCF renderer also retains `soft96`, `dust91` and textures in the `maps97` Map. The added `webglcontextrestored` listener resets the catalogue `miniature` / `renderer` objects and redraws the catalogue, but it does not invalidate/recreate the PCF program, VBO, VAO or cached WebGLTexture handles.

WebGL context loss invalidates context-owned GPU resources. After a restore, old handles in `maps97` and the old VAO/program/buffer must not be treated as valid. Add a single reinitialization path for all PCF-owned GPU objects (and clear the texture cache) on context restoration. Add a browser test using `WEBGL_lose_context` when available; report an explicit skip when the browser does not expose it.

Relevant source:
- [0.102 builder](https://github.com/Just3Nice/IronSight-Workshop/blob/feature/studio-102/studio102/build.py)
- [PCF renderer and texture cache](https://github.com/Just3Nice/IronSight-Workshop/blob/fix/particle-alpha-099/pcf99/draw.js)

### P1 — no-VAO fallback was not covered by the existing particle test

In `studio102/particle.cjs`, the mock returns `getExtension() => null` but also returns `MAX_VERTEX_ATTRIBS => 0`. As a result, the fallback attribute snapshot loop in `guard102(gl, null)` is never entered. The test therefore did not prove restoration of enabled flags, VBO bindings, pointer sizes/types/strides/offsets for a realistic WebGL1 context without OES VAO.

This review branch adds `fallback-state.test.cjs` as an isolated reproduction command (`npm run review-fallback`). It models eight attribute slots, two texture units and a thrown draw callback. It is intentionally not wired into `npm test` until the senior fixes the invalid enum and synchronizes the generated HTML. It covers the bound-buffer case used by the PCF pass; it does not replace browser testing across actual WebGL1 implementations.

### P1 — real PCF/catalog fixture tests were skipped in the standard CI run

The CI log explicitly prints:

`SKIP local PCF and catalog files; use npm run assets -- <zip> <base> <variant>`

Therefore favourites/playback and import/restore of the original local PCF/catalog files were not exercised in the public CI run. The author records a local fixture pass in `TESTS_RU.md`, but that is not the same as a reproducible CI result. Keep these checks as a documented local/private fixture tier and attach its exact sample hashes, command output and browser version to the PR review.

### P2 — inventory accurately exposes low-information diffuse maps

I parsed the committed `studio102/inventory.csv`:

- 369 rows: 79 base records and 290 variants.
- 369 rows have status `ok`.
- 33 records have a 4×4 diffuse image and zero recorded source/render chroma: 31 base records and 2 variants.

These records will render as flat monochrome/grey regardless of a more sophisticated preview shader, because the stored diffuse image itself has no color information at that resolution. This is useful evidence for the Skin Catalog issue: do not "fix" these entries by artificially saturating the model; first determine whether a higher-quality base texture exists in the original game resources or whether the 4×4 map is an intentional fallback.

Also, `render_saturation` in `inventory.py` is calculated as the mean per-pixel RGB channel range (`np.ptp(rgb, axis=1).mean()`), not HSV saturation. Rename the column/description to something like `mean_rgb_channel_range`, or calculate actual saturation, before using it as a colorfulness metric.

### P2 — inventory results are a snapshot, not a reproducible CI test

The workflow only runs `py_compile` on `inventory.py`; it does not execute the inventory against the 369 local source files or compare the resulting CSV. The CSV is a committed snapshot. Keep original game assets outside the repository, but record the exact private/local asset manifest hash and provide a deterministic comparison procedure for regenerating it.

### P2 — browser QA scope is focused, not a full 369-item catalog test

`browser.cjs` verifies the base editor's WebGL availability, focus/scroll, clean 1600×1000 export, compare mode not affecting exported pixels, visible Pattern change and day background at two viewport widths. It does not import the local 369-file `guns` package, visit every catalogue thumbnail, rapidly filter/reopen the catalogue, or simulate WebGL context loss. The successful CI should be described as editor browser smoke + screenshot checks, not complete catalog visual QA.

## Recommendation

**Accept the 0.102 direction, but keep PR #11 Draft** until:

1. PCF renderer resources are explicitly rebuilt after context restoration, or the editor performs a controlled reload that guarantees they are rebuilt.
2. The new no-VAO fallback regression test passes.
3. Local-asset PCF/catalog tests are reproducibly documented with hashes and output.
4. The 4×4 diffuse records are identified as intentional placeholders or mapped to better licensed/original assets.
5. Export/catalog claims distinguish Mesa, SwiftShader, mocked jsdom and original game-asset tests.

No production runtime code or `main` branch was modified by this review.
