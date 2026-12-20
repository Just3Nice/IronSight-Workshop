@echo off
setlocal
pushd "%~dp0"
if "%~1"=="" (
 powershell.exe -NoLogo -NoProfile -File "%~dp0Inspect-Editors.ps1" -Interactive
) else (
 powershell.exe -NoLogo -NoProfile -File "%~dp0Inspect-Editors.ps1" -Interactive -ExtraRoot "%~1"
)
popd
pause
