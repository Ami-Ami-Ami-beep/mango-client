@echo off
rem Startet den Mango Launcher. Beim ersten Mal werden die Pakete installiert.
cd /d "%~dp0"
if not exist node_modules (
  echo Installiere Launcher-Pakete ...
  call npm install
)
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
