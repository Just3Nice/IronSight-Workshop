<#
.SYNOPSIS
Run a private, local-only Workshop 105 export import audit on Windows.
.EXAMPLE
.\desktop105\Test-LocalImport105.ps1 -Distribution "C:\Workshop\dist105-test" -ExportJson "D:\Exports\Workshop_models_and_skins_resumed.json" -Report "D:\Reports\workshop105-local.json" -ExpectedCount 729
.NOTES
Requires a previously built Workshop105 distribution and Edge WebView2 Evergreen.
Uses an isolated temporary distribution and the host's temporary smoke profile.
No assets are uploaded. The report contains diagnostic IDs, not image payloads.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Distribution,
    [Parameter(Mandatory=$true)][string]$ExportJson,
    [Parameter(Mandatory=$true)][string]$Report,
    [ValidateRange(1,100000)][int]$ExpectedCount = 729
)
$ErrorActionPreference = 'Stop'
$dist = (Resolve-Path -LiteralPath $Distribution).ProviderPath
$source = (Resolve-Path -LiteralPath $ExportJson).ProviderPath
$reportPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Report)
if (!(Test-Path -LiteralPath $dist -PathType Container)) { throw 'Distribution must be a directory.' }
if (!(Test-Path -LiteralPath $source -PathType Leaf)) { throw 'Export must be a file.' }
if (!(Test-Path -LiteralPath (Split-Path -Parent $reportPath) -PathType Container)) { throw 'Report parent must exist.' }
if (Test-Path -LiteralPath $reportPath) { throw 'Report path already exists; select a new path.' }
foreach ($name in @('Workshop105.exe','content/Workshop_105.html','content/opt90.js','content/gallery90.js')) {
    if (!(Test-Path -LiteralPath (Join-Path $dist $name) -PathType Leaf)) { throw "Missing distribution file: $name" }
}
if (Test-Path -LiteralPath (Join-Path $dist 'content/ci-local-import')) { throw 'Distribution already contains a local-import staging directory. Use a clean distribution.' }
$root = Join-Path ([System.IO.Path]::GetTempPath()) ('Workshop105-local-audit-' + [guid]::NewGuid().ToString('N'))
$oldAudit = [Environment]::GetEnvironmentVariable('WORKSHOP105_LOCAL_IMPORT_AUDIT','Process')
$oldShard = [Environment]::GetEnvironmentVariable('WORKSHOP105_CATALOG_SHARD','Process')
$proc = $null
try {
    New-Item -ItemType Directory -Path $root | Out-Null
    $copy = Join-Path $root 'dist'
    Copy-Item -LiteralPath $dist -Destination $copy -Recurse
    $stage = Join-Path $copy 'content/ci-local-import'
    New-Item -ItemType Directory -Path $stage | Out-Null
    $stagedFile = Join-Path $stage 'export.json'
    $sourceHash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
    Copy-Item -LiteralPath $source -Destination $stagedFile
    if ((Get-FileHash -LiteralPath $stagedFile -Algorithm SHA256).Hash -ne $sourceHash) { throw 'Export copy hash mismatch.' }
    [Environment]::SetEnvironmentVariable('WORKSHOP105_LOCAL_IMPORT_AUDIT','1','Process')
    [Environment]::SetEnvironmentVariable('WORKSHOP105_CATALOG_SHARD',$null,'Process')
    Write-Host "Export SHA256: $sourceHash"
    $proc = Start-Process -FilePath (Join-Path $copy 'Workshop105.exe') -WorkingDirectory $copy -ArgumentList @('--smoke-test', ('"' + $reportPath + '"')) -PassThru
    if (!$proc.WaitForExit(1220000)) { throw 'Local import audit exceeded 1220 seconds.' }
    if (!(Test-Path -LiteralPath $reportPath -PathType Leaf)) { throw "No audit report; exit code $($proc.ExitCode)." }
    $result = Get-Content -LiteralPath $reportPath -Raw | ConvertFrom-Json
    $audit = $result.probe.catalog.exportImport
    if ($proc.ExitCode -ne 0 -or $result.passed -ne $true -or $result.probe.checks.workshopExportImport -ne $true) { throw "Import audit failed; inspect $reportPath" }
    if ($audit.mode -ne 'local-export' -or $audit.expected -ne $ExpectedCount -or $audit.loaded -ne $ExpectedCount -or @($audit.failed).Count -ne 0) { throw "Import coverage mismatch; inspect $reportPath" }
    $renders = @($audit.renders)
    if ($audit.renderMode -ne 'full' -or $audit.renderExpected -ne $ExpectedCount -or $renders.Count -ne $ExpectedCount -or @($renders | Where-Object { $_.passed -ne $true -or !$_.id }).Count -ne 0 -or @($renders.id | Sort-Object -CaseSensitive -Unique).Count -ne $ExpectedCount) { throw "Full render coverage mismatch; inspect $reportPath" }
    [pscustomobject]@{ Passed=$true; SourceSHA256=$sourceHash; Loaded=$audit.loaded; Expected=$audit.expected; RenderSamples=$renders.Count; Renderer=$result.probe.renderer; Report=$reportPath }
} finally {
    [Environment]::SetEnvironmentVariable('WORKSHOP105_LOCAL_IMPORT_AUDIT',$oldAudit,'Process')
    [Environment]::SetEnvironmentVariable('WORKSHOP105_CATALOG_SHARD',$oldShard,'Process')
    if ($null -ne $proc -and !$proc.HasExited) {
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
        $null = $proc.WaitForExit(10000)
    }
    if (Test-Path -LiteralPath $root) {
        try { Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction Stop }
        catch { Write-Warning "Temporary copy could not be fully removed: $root. Close remaining WebView2 processes belonging to the audit before deleting it." }
    }
}
