@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20+ is required to run Steady.
  echo Download it from https://nodejs.org/ and try again.
  pause
  exit /b 1
)
set STEADY_HOST=0.0.0.0
start "" /b node server.mjs
timeout /t 1 /nobreak >nul
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:4173
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=http://127.0.0.1:4173
) else (
  start http://127.0.0.1:4173
)
