@echo off
echo Starting Dawn's Family Recipe App & Live Online Recipe Puller...
cd /d "%~dp0"
start /B "" node "%~dp0server.js"
timeout /t 1 /nobreak >nul
start "" "http://localhost:3456"
