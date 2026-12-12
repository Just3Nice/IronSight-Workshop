# Workshop 0.95 — browser QA

An isolated Playwright test suite for the real Workshop 0.95 build. This branch contains only QA automation and documentation; the editor build and game assets are fetched from the source branch during CI and are not copied into this branch.

## Source and asset branches

The full test inputs are available in `assets/guns-369`:

- `Workshop_095.html` and its supporting `opt90.js`
- Three `gallery.part00–02` chunks, restored and SHA-256-verified by `prepare.py`
- Thirteen `guns.zip.part00–12` chunks, reassembled and verified by `unpack_guns.py`
- `unpack_guns.py` validates the archive SHA-256, ZIP integrity, exactly 369 entries, and safe `.js` file paths before extraction to `guns/`

The separate `release/workshop-095` branch contains the editor build and gallery chunks, but not the full guns archive. Use `assets/guns-369` for a complete local browser run.

## Requirements

- Python 3.12 (Python 3.8+ is sufficient for the two restore scripts)
- Node.js 20+
- Chromium installed by Playwright
- Git access to `assets/guns-369`

## Setup (Windows PowerShell)

Run from the existing repository root:

```powershell
git fetch origin qa/catalog-095 assets/guns-369
git worktree add --detach ..\workshop-assets origin/assets/guns-369

Push-Location ..\workshop-assets
python prepare.py
python unpack_guns.py
Pop-Location

Push-Location qa\catalog-095
npm install
npx playwright install chromium
$env:WORKSHOP_HTML = "..\..\..\workshop-assets\Workshop_095.html"
$env:WORKSHOP_GUNS = "..\..\..\workshop-assets\guns"
npm test
Pop-Location
```

For a visible browser, run `npm run test:headed`. On macOS/Linux, set the same two environment variables to the corresponding paths before `npm test`.

The local HTTP server maps `/` to `WORKSHOP_HTML`, maps `/guns/*` to the extracted `WORKSHOP_GUNS` directory, and serves relative editor dependencies from the HTML file's directory. It does not copy or upload the source files.

## GitHub Actions

The workflow in `.github/workflows/catalog-095-qa.yml` checks out `qa/catalog-095` and `assets/guns-369` separately, runs both restore/validation scripts, installs Playwright Chromium and executes the browser checks with the complete asset directory. Reports and failure diagnostics are uploaded as a workflow artifact.

## Coverage

Eight Playwright tests cover:

1. Catalog opening and expected inventory (369 total: 79 base models + 290 variants).
2. Directory import and repeated import without duplicate catalog entries.
3. Search, model type, category filtering and reset.
4. Embedded/model thumbnail generation across available categories and scrolling.
5. 3D preview rotation, zoom and double-click reset, verified by canvas changes.
6. Opening a selected skin variant in the editor and checking the selected base gun and skin menus.
7. Closing the catalog during queued thumbnail work, then changing the editor camera and confirming delayed work does not overwrite the user's action.
8. RU, EN, FR, DE and KO labels plus narrow-screen horizontal overflow.

The current full-asset run passed **8/8 tests** on Chrome for Testing **160.0.8195.19** (Playwright Chromium build 1259); the Playwright test time was 44.0 seconds. Workflow run: [#12](https://github.com/Just3Nice/IronSight-Workshop/actions/runs/49004461719).

## Interpreting results

A test is not considered passed if its required control or evidence cannot be found. Review the attached Playwright report for run details. Browser automation verifies interactions and rendered-canvas changes in the CI environment; it does not replace a final visual review on a local machine with the target game/editor setup.

No editor source, game assets, segmented archives, local projects, credentials or generated binaries belong in this QA branch.
