# Workshop 105 desktop candidate

Baseline: integrated 0.104 stabilization PR #176, exact commit 9095dba6f63e89f5513337d3cb9e77de157fa899. Existing editor HTML, renderer, serialization and project formats are intentionally unchanged. This is a test branch, not a release or a claim that every historical PR is integrated.

## Windows x64

Install the .NET 8 SDK and Microsoft Edge WebView2 Evergreen Runtime using Microsoft's official installers if missing. From the repository checkout run:

    powershell -NoProfile -File .\desktop105\Build-Workshop105.ps1

Open Workshop105.exe in the new dist105-* directory. Keep content and runtime DLLs next to it. The packaged editor retains its 0.104 internal format; 105 names the integration candidate and desktop host. A separate persistent WebView2 profile uses %LOCALAPPDATA%\IronSightWorkshop\105-test\WebView2. Export existing projects first; browser storage is not automatically migrated. Do not distribute local game assets without permission.

The host maps only the content directory to https://workshop105.test, blocks external top-level navigation, new windows and permission requests, and exposes no native object or web-message bridge. External fonts may still be requested by the existing editor; this is not a verified offline or fully network-isolated build. No change to GPU flags. Native close confirmation is not a guarantee of autosave completion.

## Integration and acceptance

- Inherited: the exact stabilization candidate; prior CI run 49730328511 passed, not a new desktop result.
- Pending: inventory and dependency review of other branches, only integrate verified compatible changes after joint review. Do not import Stage 39 or stages 40-43; do not merge to main or modify Qwen's branch.
- Models, skins, textures and effects already in the baseline remain available subject to their original asset paths. Private/local catalogs remain local; no additional assets are published.
- Desktop gate: Windows build, runtime launch, GPU renderer identification, catalog load, model rotation, layers/effects, save/reopen, IRC2 regression, download/export, local profile persistence, context loss and clean close.
- Startup smoke passed on the Windows runner at 76ab0d2 (runs 49751890369 and 49751897625), using Microsoft Basic Render Driver. Full GPU parity and catalog availability are not established. The native window is a candidate, not an official game client or launcher.

Microsoft docs: https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/working-with-local-content

## Automated desktop smoke test

After publishing, run from PowerShell (use an absolute report path in an existing directory):

    $report = Join-Path $env:TEMP 'workshop105-smoke.json'
    $p = Start-Process -FilePath .\Workshop105.exe -ArgumentList @('--smoke-test', ('"' + $report + '"')) -PassThru -Wait
    Get-Content $report
    $p.ExitCode

The smoke mode opens the actual packaged editor in a new temporary WebView2 profile, checks origin and required UI elements, loading completion, WebGL context, localStorage and IndexedDB read/write, and opt90.js availability. The build now reconstructs gallery90.js from the three tracked parts into the distribution and verifies the prepare.py SHA-256. Smoke mode requires the gallery resource, initialized gallery controls, successful Game models search and opening a populated Skin catalog dialog. It reports catalog counts, guns/index.json availability (informational only), runtime and renderer strings, errors and a pass/fail exit code. The catalog listing can contain unavailable rows; this does not assert that every model has geometry or textures. Private guns files remain optional and local. The CI runner checks the same procedure with a hard timeout. Temporary profiles may remain on disk until cleaned up after WebView2 exits; no normal user profile is touched. This is a startup smoke test, not proof of hardware acceleration, rendering parity, IRC2 compatibility or full catalog functionality.
