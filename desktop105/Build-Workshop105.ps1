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
# Gallery assets are optional in the current baseline; report missing content.
$gallery = Join-Path $root 'gallery90.js'
if (Test-Path -LiteralPath $gallery -PathType Leaf) {
    Copy-Item -LiteralPath $gallery -Destination $content
} else {
    Write-Warning 'gallery90.js is absent in this checkout. Gallery-dependent functions require separate validation.'
}
# Only package the user's existing local catalog, never upload it.
$guns = Join-Path $root 'guns'
if (Test-Path -LiteralPath $guns -PathType Container) {
    Copy-Item -LiteralPath $guns -Destination $content -Recurse
} else {
    Write-Warning 'No local guns folder. Only embedded editor assets will be available.'
}
Write-Host "Test application: $(Join-Path $out 'Workshop105.exe')"
