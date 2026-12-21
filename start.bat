@echo off
rem Secret Santa House: start the local test server (Windows).
rem   start.bat          this computer only        http://localhost:8787
rem   start.bat phone    also phones on the same Wi-Fi
rem Press Ctrl+C to stop.
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is needed ^(version 20 or newer^): https://nodejs.org
  pause
  exit /b 1
)

rem First run on this computer: make the local secret and switch on the test sign-in.
if not exist .dev.vars (
  for /f %%s in ('node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"') do (
    >.dev.vars echo SESSION_SECRET=%%s
    >>.dev.vars echo DEV_LOGIN=1
  )
  echo Made .dev.vars ^(local secret + test sign-in^). Never share or commit it.
)

set "IP=127.0.0.1"
if /i "%~1"=="phone" set "IP=0.0.0.0"

echo.
echo   Secret Santa House
echo   On this computer:      http://localhost:8787
if /i "%~1"=="phone" (
  for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    for /f "tokens=*" %%b in ("%%a") do echo   On your phone ^(Wi-Fi^): http://%%b:8787
  )
  echo   If Windows asks about the firewall, allow access on private networks.
)
echo   Sign in with "Local test sign-in" ^(Google sign-in works once it is online^).
echo   Press Ctrl+C to stop.
echo.

rem open the browser once the server has had a moment to start
start "" /b cmd /c "ping -n 9 127.0.0.1 >nul & start http://localhost:8787"

npx --yes wrangler@4.150.0 dev --port 8787 --ip %IP%
