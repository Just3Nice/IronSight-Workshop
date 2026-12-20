$ErrorActionPreference='Stop'
$base=Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString('N'))
[void](New-Item -ItemType Directory -Path $base)
foreach($folder in 'ui/workshop','ui/mapmaker','profiles/workshop','unrelated'){
 $dir=New-Item -ItemType Directory -Path (Join-Path $base $folder) -Force
 $title= switch($folder){
 'ui/workshop' {'Weapon Workshop 0.13.1'}
 'ui/mapmaker' {'Map Maker 0.5'}
 'profiles/workshop' {'Weapon Workshop 0.13.1'}
 default {'ordinary page'}
 }
 Set-Content -LiteralPath (Join-Path $dir.FullName 'index.html') -Value "<title>$title</title>" -Encoding UTF8
}
& (Join-Path $PSScriptRoot 'Inspect-Editors.ps1') -Roots @($base,$base,(Join-Path $base 'absent')) -OutputDirectory $base
$file=Get-ChildItem $base -Filter inventory.json -Recurse
$raw=Get-Content -LiteralPath $file.FullName -Raw
$result=$raw|ConvertFrom-Json
if($result.scan.unavailable -ne 1 -or $result.editors.Count -ne 2 -or $raw.Contains($base) -or $raw.Contains('ordinary page')){throw 'Inventory failed'}
if(($result.editors.candidate|Sort-Object) -join ',' -ne 'MapMaker,Workshop'){throw 'Identity failed'}
foreach($r in $result.editors){if($r.exactWorkshop0131 -or $r.sha256.Length -ne 64){throw 'Hash check failed'}}
if(Get-ChildItem $base -Recurse -Filter '*.zip'){throw 'Unexpected archive'}
Write-Host "PASS. Synthetic test files remain in $base"
