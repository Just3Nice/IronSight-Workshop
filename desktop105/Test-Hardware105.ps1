<#
.SYNOPSIS
Run the local export audit and require evidence of the intended Windows GPU.
.EXAMPLE
.\desktop105\Test-Hardware105.ps1 -Distribution "D:\Workshop\dist105-test" -ExportJson "D:\Exports\Workshop_models_and_skins_resumed.json" -Report "D:\Reports\import.json" -HardwareReport "D:\Reports\hardware.json" -ExpectedAdapter "GeForce RTX 5060"
.NOTES
No driver changes, GPU overrides or uploads. The expected adapter name is a literal
substring, not a regular expression. A matching WebGL renderer and Windows adapter
inventory are evidence of the selected adapter, not proof of pixel parity or absence
of GPU memory leaks. Requires all indexed imports and their framebuffer captures.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Distribution,
    [Parameter(Mandatory=$true)][string]$ExportJson,
    [Parameter(Mandatory=$true)][string]$Report,
    [Parameter(Mandatory=$true)][string]$HardwareReport,
    [Parameter(Mandatory=$true)][ValidateNotNullOrEmpty()][string]$ExpectedAdapter,
    [ValidateRange(1,100000)][int]$ExpectedCount = 729
)
$ErrorActionPreference = 'Stop'
$ExpectedAdapter = $ExpectedAdapter.Trim()
if ($ExpectedAdapter.Length -lt 5) { throw 'Specify a distinctive adapter name.' }
$reportPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Report)
$hardwarePath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($HardwareReport)
if ([string]::Equals($reportPath,$hardwarePath,[StringComparison]::OrdinalIgnoreCase)) { throw 'Use separate report paths.' }
foreach ($path in @($reportPath,$hardwarePath)) {
    if (Test-Path -LiteralPath $path) { throw "Report already exists: $path" }
    if (!(Test-Path -LiteralPath (Split-Path -Parent $path) -PathType Container)) { throw "Report parent must exist: $path" }
}
$software = '(?i)Microsoft Basic|SwiftShader|llvmpipe|softpipe|software|WARP|GDI Generic'
if ($ExpectedAdapter -match $software) { throw 'A software renderer is not a hardware acceptance target.' }
$adapters = @(Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion,DriverDate,Status)
$matches = @($adapters | Where-Object {
    $_.Name -and $_.Name.IndexOf($ExpectedAdapter,[StringComparison]::OrdinalIgnoreCase) -ge 0 -and $_.Name -notmatch $software
})
$os = Get-CimInstance Win32_OperatingSystem
$summary = [ordered]@{
    Passed = $false
    TimestampUtc = [DateTime]::UtcNow.ToString('o')
    ExpectedAdapter = $ExpectedAdapter
    AdapterInventory = $adapters
    MatchingAdapters = $matches
    OS = [ordered]@{ Caption=$os.Caption; Version=$os.Version; BuildNumber=$os.BuildNumber }
    ImportReport = $reportPath
    ImportReportSHA256 = $null
    ImportPassed = $false
    Renderer = $null
    Vendor = $null
    RuntimeVersion = $null
    SoftwareRendererDetected = $null
    RendererMatches = $false
    Loaded = $null
    ExpectedCount = $ExpectedCount
    RenderSamples = $null
    SourceSHA256 = $null
    Error = $null
}
try {
    if ($matches.Count -eq 0) { throw 'Expected GPU was not found in Windows adapter inventory.' }
    $local = & (Join-Path $PSScriptRoot 'Test-LocalImport105.ps1') -Distribution $Distribution -ExportJson $ExportJson -Report $reportPath -ExpectedCount $ExpectedCount
    $raw = Get-Content -LiteralPath $reportPath -Raw | ConvertFrom-Json
    $summary.ImportReportSHA256 = (Get-FileHash -LiteralPath $reportPath -Algorithm SHA256).Hash
    $summary.ImportPassed = ($local.Passed -eq $true -and $raw.passed -eq $true)
    $summary.Renderer = [string]$raw.probe.renderer
    $summary.Vendor = $raw.probe.vendor
    $summary.RuntimeVersion = $raw.runtimeVersion
    $summary.Loaded = $local.Loaded
    $summary.RenderSamples = $local.RenderSamples
    $summary.SourceSHA256 = $local.SourceSHA256
    $summary.SoftwareRendererDetected = ($summary.Renderer -match $software)
    $summary.RendererMatches = ($summary.Renderer.IndexOf($ExpectedAdapter,[StringComparison]::OrdinalIgnoreCase) -ge 0)
    if (!$summary.ImportPassed -or $summary.Loaded -ne $ExpectedCount -or $summary.RenderSamples -ne $ExpectedCount) { throw 'Full import/render coverage did not pass.' }
    if (!$summary.Renderer -or $summary.SoftwareRendererDetected -or !$summary.RendererMatches) {
        throw 'WebGL renderer does not provide matching hardware adapter evidence.'
    }
    $summary.Passed = $true
} catch {
    $summary.Error = $_.Exception.Message
    if ((Test-Path -LiteralPath $reportPath -PathType Leaf) -and !$summary.ImportReportSHA256) {
        $summary.ImportReportSHA256 = (Get-FileHash -LiteralPath $reportPath -Algorithm SHA256).Hash
    }
} finally {
    # CreateNew prevents overwriting another report even if the path appeared mid-run.
    $stream = [System.IO.File]::Open($hardwarePath,[System.IO.FileMode]::CreateNew)
    try {
        $bytes = [System.Text.UTF8Encoding]::new($false).GetBytes(($summary | ConvertTo-Json -Depth 12))
        $stream.Write($bytes,0,$bytes.Length)
    } finally { $stream.Dispose() }
}
if (!$summary.Passed) { throw "Hardware audit failed: $($summary.Error). See $hardwarePath" }
[pscustomobject]$summary
