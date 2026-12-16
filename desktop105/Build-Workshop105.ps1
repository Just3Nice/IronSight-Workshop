# Run on Windows with .NET 8 SDK and WebView2 Runtime installed.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$required = @('Workshop_104.html','opt90.js')
foreach ($relative in $required) {
    if (-not (Test-Path -LiteralPath (Join-Path $root $relative) -PathType Leaf)) {
        throw "Missing required editor resource: $relative"
    }
}
$out = Join-Path $root ('dist105-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff'))
$project = Join-Path $PSScriptRoot 'Workshop105.csproj'
dotnet publish $project -c Release -r win-x64 --self-contained true -o $out
if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed: $LASTEXITCODE" }
$content = Join-Path $out 'content'
New-Item -ItemType Directory -Path $content | Out-Null
foreach ($relative in $required) {
    Copy-Item -LiteralPath (Join-Path $root $relative) -Destination $content
}
# Generate the isolated 105 candidate; preserve the original 104 bytes for parity checks.
& (Join-Path $PSScriptRoot 'Patch-Catalog105.ps1') -Source (Join-Path $content 'Workshop_104.html') -Destination (Join-Path $content 'Workshop_105.html')
# Reassemble the existing tracked gallery directly into the distribution.
# Use the exact same byte order and SHA-256 as prepare.py; do not change the checkout.
$gallery = Join-Path $content 'gallery90.js'
$stream = [System.IO.File]::Open($gallery, [System.IO.FileMode]::CreateNew)
try {
    foreach ($i in 0..2) {
        $part = Join-Path $root ('gallery.part{0:D2}' -f $i)
        $inputStream = [System.IO.File]::OpenRead($part)
        try { $inputStream.CopyTo($stream) } finally { $inputStream.Dispose() }
    }
} finally { $stream.Dispose() }
$expected = 'dd23063e8e4c9e2fc189f5df23d56b021368bba47da59a0f831c162324bc1f49'
if ((Get-FileHash -LiteralPath $gallery -Algorithm SHA256).Hash -ne $expected) {
    Remove-Item -LiteralPath $gallery -Force
    throw 'Gallery SHA-256 verification failed'
}
Write-Host "Gallery verified: $expected"
# Only package the user's existing local catalog, never upload it.
$guns = Join-Path $root 'guns'
if (Test-Path -LiteralPath $guns -PathType Container) {
    Copy-Item -LiteralPath $guns -Destination $content -Recurse
    if (-not (Test-Path -LiteralPath (Join-Path $content 'guns/index.json') -PathType Leaf)) {
        Write-Warning 'Local guns folder has no index.json. File-based catalog import remains available.'
    }
} else {
    Write-Warning 'No local guns folder. Only embedded editor assets will be available.'
}
Write-Host "Test application: $(Join-Path $out 'Workshop105.exe')"
