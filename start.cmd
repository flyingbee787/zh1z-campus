@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
    python -X utf8 start.py %*
) else (
    py -3 -X utf8 start.py %*
)
if errorlevel 1 (
    echo Start failed. Check Python 3.10+, Node.js 22+ and Git.
    if "%~1"=="" pause
    exit /b 1
)
