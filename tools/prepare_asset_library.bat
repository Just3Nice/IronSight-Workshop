@echo off
setlocal
chcp 65001 >nul
set "ROOT=%~dp0.."
pushd "%ROOT%"
where py >nul 2>nul
if errorlevel 1 (echo Python 3 Launcher is required. & pause & exit /b 1)
if not exist "guns.zip" (echo Copy guns.zip into the project root. & pause & exit /b 1)
if not exist "Workshop_092_AssetLibrary.html" (
  if not exist "Workshop_092.html" (echo Copy your original Workshop_092.html into the project root. & pause & exit /b 1)
  py -3 tools\patch_workshop_html.py --input "Workshop_092.html" --output "Workshop_092_AssetLibrary.html"
  if errorlevel 1 (echo Could not patch the editor HTML. Original remains unchanged. & pause & exit /b 1)
)
py -3 tools\convert_gun_catalog.py --source-zip guns.zip --output-root . --editor-html Workshop_092_AssetLibrary.html --overwrite
if errorlevel 1 (echo Conversion failed. & pause & exit /b 1)
start "IronSight Workshop server" cmd /k "cd /d ""%ROOT%"" && py -3 -m http.server 8000 --bind 127.0.0.1"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8000/Workshop_092_AssetLibrary.html"
echo Keep the server window open while using the editor.
popd
