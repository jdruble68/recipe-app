@echo off
echo ===================================================================
echo   Deploying Dawn's Family Recipe App to Railway
echo ===================================================================
cd /d "%~dp0"
echo.
echo Step 1: Checking Railway CLI login...
call npx -y @railway/cli whoami
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo Logging into your Railway account in your browser...
    call npx -y @railway/cli login
)
echo.
echo Step 2: Linking or creating Railway project...
call npx -y @railway/cli status
if %ERRORLEVEL% NEQ 0 (
    call npx -y @railway/cli init
)
echo.
echo Step 3: Deploying app to Railway...
call npx -y @railway/cli up --detach
echo.
echo Step 4: Generating public domain URL for Dawn, Mom, Grace & Husband...
call npx -y @railway/cli domain
echo.
echo Done! Copy the https://...up.railway.app link above and text it to Dawn & Mom!
pause
