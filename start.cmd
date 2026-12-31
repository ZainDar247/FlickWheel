@echo off
rem Double-click this after downloading the source code: it installs what is missing, then builds and starts the app.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start.ps1"
if errorlevel 1 pause
