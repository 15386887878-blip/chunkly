@echo off
setlocal
chcp 65001 >nul
title 语时句进
cd /d "%~dp0"
python.exe -I -X utf8 "ai\server.py" --desktop
if errorlevel 1 pause
