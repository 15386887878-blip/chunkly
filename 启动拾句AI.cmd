@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
python.exe -I -X utf8 "ai\server.py" --desktop
if errorlevel 1 pause
