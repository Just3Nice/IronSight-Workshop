# Workshop 0.95 — browser QA

This is an isolated Playwright harness for the Workshop 0.95 catalog. It does not patch the editor and does not include game assets.

## Requirements

- Node.js 20+
- The matching local `Workshop_095.html` build
- The complete local `guns` directory for that build
- Chromium installed by Playwright

The repository currently does **not** contain Workshop 0.95 or its `guns` assets. The test suite therefore cannot be truthfully run against the target build from this checkout alone.

## Setup (Windows PowerShell)

From the repository root:

```powershell
cd qa/catalog-095
npm install
npx playwright install chromium
$env:WORKSHOP_HTML = "D:\IronSight\Workshop_095.html"
$env:WORKSHOP_GUNS = "D:\IronSight\guns"
npm test
```

For a visible browser:

```powershell
npm run test:headed
```

For macOS/Linux, set the same environment variables before running `npm test`.

The local HTTP server maps `/` to the supplied HTML, maps `/guns/*` to the supplied guns directory, and serves other relative editor dependencies from the HTML file's directory. It does not copy or upload those files.

## Coverage

- Catalog opening through `#catalog94` / `#lib94`
- Folder import when the build exposes a directory file input; repeated import is checked for duplicate growth
- Search, category selection, reset, and inventory count (79 base models + 290 variants = 369)
- Thumbnail presence and non-empty image/canvas dimensions across three category choices and scrolling
- Regression scenario: scroll to queue previews, close without selecting, change editor camera, then check that delayed work does not overwrite the user's camera action
- RU, EN, FR, DE, KO locale options and narrow-screen horizontal overflow
- Browser console and uncaught page errors

## Important interpretation

A test is not considered passed if its required control or evidence cannot be found. Such cases fail or are explicitly skipped with a reason; inspect the attached diagnostics and adapt selectors to the exact 0.95 DOM. A passing automation run is not a substitute for checking the actual visual quality of the 3D previews.

The 0.95 UI has not been inspected in this environment because the target HTML and assets are not present. Selectors beyond the IDs explicitly specified in Issue #3 are defensive candidates and may need adjustment after the first local run. No editor source, game assets, local project files, archives, credentials, or generated binaries belong in this QA branch.
