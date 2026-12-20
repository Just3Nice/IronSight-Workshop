# Windows PowerShell 5.1 / PowerShell 7. Offline, no profile or network required.
[CmdletBinding()]
param(
 [string[]]$Roots=@(),
 [string]$OutputDirectory=$PSScriptRoot,
 [switch]$Interactive,
 [string]$ExtraRoot
)
$ErrorActionPreference='Stop'
if (!$Roots.Count -and $env:LOCALAPPDATA) { $Roots=@((Join-Path $env:LOCALAPPDATA 'Ironsight')) }
if ($ExtraRoot) { $Roots+=@($ExtraRoot) }
if (!$Roots.Count) { throw 'Supply -Roots' }
$results=New-Object System.Collections.ArrayList
$paths=New-Object System.Collections.ArrayList
$seen=@{}
$stats=@{folders=0; skipped=0; unavailable=0; truncated=$false}
$queue=New-Object System.Collections.Queue
foreach($r in $Roots){
 if(!(Test-Path -LiteralPath $r -PathType Container)){ $stats.unavailable++;continue }
 $queue.Enqueue(@((Get-Item -LiteralPath $r).FullName,0))
}
while($queue.Count){
 $job=$queue.Dequeue()
 if($stats.folders -ge 25000){$stats.truncated=$true;break}
 try{
  $dir=Get-Item -Force -LiteralPath $job[0]
  if($dir.Attributes -band [IO.FileAttributes]::ReparsePoint){continue}
  $key=$dir.FullName
  if($seen[$key]){continue}
  $seen[$key]=1;$stats.folders++
  $entries=@(Get-ChildItem -LiteralPath $key -Force)
 }catch{$stats.skipped++;continue}
 foreach($f in $entries){
  if($f.Attributes -band [IO.FileAttributes]::ReparsePoint){continue}
  if($f.PSIsContainer){
   if($f.Name -match '^(\.git|node_modules|\.venv|\.env|accounts?|logs?|user data|profiles?|cache|cookies|session storage|local storage|indexeddb|webview2|EBWebView|userdata|saves?|credentials?|passwords?)$'){continue}
   if($job[1] -ge 14){$stats.truncated=$true;continue}
   $queue.Enqueue(@($f.FullName,($job[1]+1)))
   continue
  }
  if($f.Extension -notin '.html','.htm' -or $f.Length -gt 32MB){continue}
  if($f.BaseName -ne 'index' -and $f.FullName -notmatch 'iron.?sight|workshop|map[ _-]?(maker|editor)|[\\/]tools[\\/]|[\\/]ui[\\/]'){continue}
  try{
   $bytes=[IO.File]::ReadAllBytes($f.FullName)
   $html=[Text.Encoding]::UTF8.GetString($bytes)
   $title=[regex]::Match($html,'(?is)<title[^>]*>([^<]{1,250})</title>').Groups[1].Value
   $hint=$title+' '+$f.Directory.Name+' '+$f.BaseName
   $kind=if($hint -match 'map[ _-]?(maker|editor)|[\\/]maps?[\\/]' -or $f.FullName -match '[\\/]map[ _-]?(maker|editor)?[\\/]'){'MapMaker'}
    elseif($hint -match 'weapon[ _-]?workshop|workshop' -or $html -match 'function\s+setExplode\('){'Workshop'}
    else{continue}
   $h=[Security.Cryptography.SHA256]::Create()
   try{$sha=[BitConverter]::ToString($h.ComputeHash($bytes)).Replace('-','').ToLowerInvariant()}finally{$h.Dispose()}
   $version=[regex]::Match($title,'\b\d+\.\d+(?:\.\d+)?\b').Value
   $markers=@(foreach($name in 'openDoc','geoDoc','newSlot','exportObj','exportAll','setExplode','studioShot','undo','redo','GLTFLoader','Raycaster','TransformControls'){
    if($html -match ('\b'+$name+'\b')){$name}
   })
   $id=$results.Count+1
   $known=($sha -eq '090cc74fb40398573ea0998ea4793b05d7392f262c114288da246fe85c10ad97')
   [void]$results.Add([pscustomobject]@{id=$id;candidate=$kind;titleVersion=$version;sha256=$sha;size=$bytes.Length;exactWorkshop0131=$known;markers=$markers})
   [void]$paths.Add($f.FullName)
   Write-Host "[$id] $kind $version  $($f.FullName)"
  }catch{$stats.skipped++}
 }
}
$dest=Join-Path $OutputDirectory ('EditorReview-'+[guid]::NewGuid().ToString('N').Substring(0,10))
[void](New-Item -ItemType Directory -Path $dest)
$report=Join-Path $dest 'inventory.json'
[pscustomobject]@{schema=1;scan=$stats;editors=@($results)}|ConvertTo-Json -Depth 6|Set-Content -Encoding UTF8 -LiteralPath $report
Write-Host "Candidates: $($results.Count). Unavailable roots: $($stats.unavailable). Skipped: $($stats.skipped). Truncated: $($stats.truncated)"
Write-Host "Report: $report"
if(!$Interactive -or !$results.Count){return}
$pick=Read-Host 'Optional: enter HTML numbers for a local ZIP (e.g. 1,2), or press Enter for report only'
if(!$pick.Trim()){return}
$items=@($pick.Split(',')|ForEach-Object{
 if($_.Trim() -notmatch '^[1-9][0-9]*$' -or [int]$_ -gt $results.Count){throw 'Invalid selection'}
 [int]$_
}|Sort-Object -Unique)
if($items.Count -gt 6){throw 'Select at most six entry pages'}
$files=@($report)
foreach($id in $items){
 $record=$results[$id-1]
 $target=Join-Path $dest ($record.candidate+'-'+$id+'.html')
 Copy-Item -LiteralPath $paths[$id-1] -Destination $target
 if((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $record.sha256){throw 'Input changed. Please scan again.'}
 $files+=$target
}
$zip=Join-Path $dest 'Editors.zip'
Compress-Archive -LiteralPath $files -DestinationPath $zip
Write-Host "Local only. Inspect contents before sharing: $zip"
