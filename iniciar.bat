@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20 or newer is missing. Download it from https://nodejs.org
  pause
  exit /b 1
)
where ffmpeg >nul 2>nul
if errorlevel 1 (
  echo ffmpeg is missing. Install it with: winget install Gyan.FFmpeg
  echo Then close this window and open iniciar.bat again.
  pause
  exit /b 1
)

where yt-dlp >nul 2>nul
if errorlevel 1 echo Optional: to make stickers from links, install yt-dlp with: winget install yt-dlp.yt-dlp

node -e "process.exit(+process.versions.node.split('.')[0]<20?1:0)"
if errorlevel 1 (
  echo Node.js 20 or newer is required. Download it from https://nodejs.org
  pause
  exit /b 1
)

if defined BOT_NO_UPDATE_CHECK goto skipupdate
if not exist ".git" goto skipupdate
where git >nul 2>nul
if errorlevel 1 goto skipupdate
echo Checking for updates...
git fetch -q origin <nul >nul 2>nul
if errorlevel 1 (
  echo Could not check for updates.
  goto skipupdate
)
set "BEHIND="
for /f %%n in ('git rev-list --count HEAD..@{u} 2^>nul') do set "BEHIND=%%n"
if not defined BEHIND goto skipupdate
if "%BEHIND%"=="0" (
  echo The bot is up to date.
  goto skipupdate
)
echo.
echo There is a bot update (%BEHIND% commits):
git --no-pager log --format="  - %%s" -n 10 HEAD..@{u} <nul
set "TRIES=0"
:askupdate
set /a TRIES+=1
if %TRIES% GTR 5 (
  echo No update performed.
  goto skipupdate
)
set "ANSWER="
set /p "ANSWER=Do you want to update now? Enter yes or no and press Enter: "
if not defined ANSWER goto askupdate
if /i "%ANSWER:~0,1%"=="n" (
  echo No update performed. You will be asked again next time you start the bot.
  goto skipupdate
)
if /i not "%ANSWER:~0,1%"=="y" (
  echo Enter yes or no.
  goto askupdate
)
for /f %%h in ('git rev-parse HEAD') do set "OLDHEAD=%%h"
(
  git pull --ff-only -q
  if errorlevel 1 (
    echo Could not update. If you changed bot files, save a copy or reinstall the bot.
    goto skipupdate
  )
  git diff --quiet %OLDHEAD% HEAD -- package.json package-lock.json || call npm install --omit=dev --no-audit --no-fund
  echo Bot updated.
  set "BOT_NO_UPDATE_CHECK=1"
  call "%~f0"
  exit /b
)
:skipupdate

node -e "const d=Object.keys(require('./package.json').dependencies||{});process.exit(d.some(x=>!require('fs').existsSync('node_modules/'+x+'/package.json'))?1:0)"
if errorlevel 1 (
  echo Installing dependencies...
  call npm install --omit=dev --no-audit --no-fund
  if errorlevel 1 (
    echo Could not install dependencies. Check your internet connection.
    pause
    exit /b 1
  )
)

:loop
node index.js
echo The bot stopped. Restarting in 5 s. Close the window to exit.
timeout /t 5 /nobreak >nul
goto loop
