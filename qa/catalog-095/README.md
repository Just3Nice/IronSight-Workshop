# Workshop 0.95 — browser QA

This is an isolated Playwright harness for the Workshop 0.95 catalog. It does not patch the editor and does not include game assets.

## Requirements

- Node.js 20+
- The matching `Workshop_095.html` build and its adjacent JavaScript files
- Chromium installed by Playwright
- Optional: the matching local `guns` directory extracted from `workShopTExtureSkin.rar`

The `release/workshop-095` branch contains `Workshop_095.html`, `opt90.js`, and the three `gallery.part00–02` source parts. Run `python prepare.py` in that checkout to restore and SHA-256-verify `gallery90.js`. The original `workShopTExtureSkin.rar` archive and the `guns` directory are not stored in the repository.

## Setup (Windows PowerShell)

From the repository root:

```powershell
git fetch origin release/workshop-095
git worktree add --detach ..\workshop095 FETCH_HEAD
cd ..\workshop095
python prepare.py
cd ..\IronSight-Workshop\qa\catalog-095
npm install
npx playwright install chromium
$env:WORKSHOP_HTML = "..\..\..\workshop095\Workshop_095.html"
# Optional, only if the matching archive has been extracted:
$env:WORKSHOP_GUNS = "D:\IronSight\guns"
npm test
```

For a visible browser, run `npm run test:headed`. On macOS/Linux, set the same environment variables before `npm test`.

The local HTTP server maps `/` to the supplied HTML, maps `/guns/*` to the optional supplied guns directory, and serves other relative editor dependencies from the HTML file's directory. It does not copy or upload those files.

## GitHub Actions

The workflow in `.github/workflows/catalog-095-qa.yml` checks out the QA branch and `release/workshop-095` separately, runs `python prepare.py`, installs Playwright Chromium, and executes the browser checks without the optional `guns` archive. The folder-import test is skipped with an explicit resource-blocked reason when `WORKSHOP_GUNS` is not supplied.

## Coverage

- Catalog opening through `#catalog94` / `#lib94`
- Folder import and repeat-import duplication check when the optional guns directory is available
- Search, category selection, reset, and inventory count diagnostics (79 base models + 290 variants = 369)
- Thumbnail presence and non-empty image/canvas dimensions across three category choices and scrolling
- Regression scenario: scroll to queue previews, close without selecting, change editor camera, then check that delayed work does not overwrite the user's camera action
- RU, EN, FR, DE, KO locale options and narrow-screen horizontal overflow
- Browser console and uncaught page errors

## Interpreting results

A test is not considered passed if its required control or evidence cannot be found. Such cases fail or are explicitly skipped with a reason; inspect the attached diagnostics and adapt selectors to the exact 0.95 DOM. A passing automation run is not a substitute for checking actual visual quality of the 3D previews.

The harness should report the browser/resource blockers separately. No editor source, game assets, local project files, archives, credentials, or generated binaries belong in this QA branch.
