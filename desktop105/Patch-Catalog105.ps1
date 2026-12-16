param([Parameter(Mandatory=$true)][string]$Source, [Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference = 'Stop'
$utf8 = [System.Text.UTF8Encoding]::new($false, $true)
# Git checkout may convert LF to CRLF on Windows. Normalize only the generated candidate;
# the original 104 file is never rewritten and its byte parity is checked by CI.
$sourceText = [IO.File]::ReadAllText($Source, $utf8).Replace("`r`n", "`n")
$patches = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'catalog105-patches.json') -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($patch in $patches) {
    $old = ([string]$patch.old).Replace("`r`n", "`n")
    $new = ([string]$patch.new).Replace("`r`n", "`n")
    if ([string]::IsNullOrEmpty($old)) { throw "Empty catalog patch anchor: $($patch.id)" }
    $first = $sourceText.IndexOf($old, [StringComparison]::Ordinal)
    if ($first -lt 0 -or $sourceText.IndexOf($old, $first + $old.Length, [StringComparison]::Ordinal) -ge 0) {
        throw "Catalog 105 patch anchor missing or ambiguous: $($patch.id)"
    }
    $sourceText = $sourceText.Remove($first, $old.Length).Insert($first, $new)
}
[IO.File]::WriteAllText($Destination, $sourceText, $utf8)
Write-Host "Catalog 105 candidate generated: $((Get-FileHash -LiteralPath $Destination -Algorithm SHA256).Hash)"
