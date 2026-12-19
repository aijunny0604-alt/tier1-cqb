@echo off
cd /d "%~dp0"
echo TIER ONE CQB - starting... (close this window to quit)
if not exist node_modules call npm install
npx vite --host 127.0.0.1 --port 5311 --open
pause
