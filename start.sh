#!/data/data/com.termux/files/usr/bin/bash
cd "$(dirname "$0")" || exit 1

IS_TERMUX=0
[ -n "$PREFIX" ] && [ "${PREFIX#*com.termux}" != "$PREFIX" ] && IS_TERMUX=1

HERE=$(pwd -P)
if [ "$IS_TERMUX" = 1 ] && case "$HERE" in /storage/*|/sdcard/*|/mnt/*) true;; *) false;; esac; then
  DEST="$HOME/$(basename "$HERE")"
  if [ -e "$DEST" ]; then
    echo "$DEST already exists. Use: cd $DEST && bash start.sh"
    exit 1
  fi
  mkdir -p "$DEST" && cp -r . "$DEST"/ && rm -rf "$DEST/node_modules" || { echo "Could not move the folder."; exit 1; }
  echo "The folder moved to $DEST"
  exec bash "$DEST/start.sh"
fi

if [ "$IS_TERMUX" = 1 ]; then
  NEED=""
  command -v node >/dev/null || NEED="$NEED nodejs-lts"
  command -v ffmpeg >/dev/null || NEED="$NEED ffmpeg"
  [ -f "$PREFIX/share/fonts/TTF/DejaVuSans-Bold.ttf" ] || NEED="$NEED ttf-dejavu"
  if [ -n "$NEED" ]; then
    echo "Installing$NEED"
    pkg update -y && pkg upgrade -y && pkg install -y $NEED || { echo "Could not install:$NEED"; exit 1; }
  fi
else
  command -v node >/dev/null || { echo "Node.js 20 or newer is missing."; exit 1; }
  command -v ffmpeg >/dev/null || { echo "ffmpeg is missing."; exit 1; }
fi

if ! node -v >/dev/null 2>&1; then
  echo "Node.js is installed but it cannot start."
  if [ "$IS_TERMUX" = 1 ]; then
    echo "Run: pkg update && pkg upgrade -y"
    echo "Then open the bot again with: bash start.sh"
  fi
  exit 1
fi

if ! ffmpeg -version >/dev/null 2>&1; then
  echo "ffmpeg is installed but it cannot start."
  [ "$IS_TERMUX" = 1 ] && echo "Run: pkg update && pkg upgrade -y"
  exit 1
fi

check_update() {
  [ -n "$BOT_NO_UPDATE_CHECK" ] && return
  [ -d .git ] && command -v git >/dev/null && [ -t 0 ] || return
  echo "Checking for updates..."
  if command -v timeout >/dev/null; then
    timeout 20 git fetch -q origin 2>/dev/null || { echo "Could not check for updates."; return; }
  else
    git fetch -q origin 2>/dev/null || { echo "Could not check for updates."; return; }
  fi
  local upstream behind answer old_head
  upstream=$(git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null) || return
  behind=$(git rev-list --count "HEAD..$upstream" 2>/dev/null)
  if [ "${behind:-0}" -eq 0 ]; then
    echo "The bot is up to date."
    return
  fi
  echo ""
  echo "There is a bot update ($behind changes):"
  git log --format='  - %s' -n 10 "HEAD..$upstream"
  while true; do
    printf "Do you want to update now? Type yes or no and press Enter: "
    read -r answer || answer=no
    case "$answer" in
      y|Y|yes|Yes|YES) break ;;
      n|N|no|No|NO)
        echo "Not updated. I will ask again the next time you start the bot."
        return ;;
      *) echo "Type yes or no." ;;
    esac
  done
  old_head=$(git rev-parse HEAD)
  if ! git pull --ff-only -q; then
    echo "Could not update. If you changed bot files, save a copy and delete them, or reinstall the bot."
    return
  fi
  if ! git diff --quiet "$old_head" HEAD -- package.json package-lock.json; then
    echo "Installing new dependencies..."
    npm install --omit=dev --no-audit --no-fund || echo "Could not install dependencies. Check your internet connection."
  fi
  echo "Bot updated."
  BOT_NO_UPDATE_CHECK=1 exec bash start.sh
}
check_update

NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Node.js 20 or newer is required."
  [ "$IS_TERMUX" = 1 ] && echo "Use: pkg upgrade -y nodejs-lts"
  exit 1
fi

if ! ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libwebp; then
  echo "ffmpeg does not include libwebp; stickers will not work."
fi

if ! command -v yt-dlp >/dev/null && [ ! -x bin/yt-dlp ] && [ -z "$YTDLP_PATH" ]; then
  if [ "$IS_TERMUX" = 1 ]; then
    echo "Optional: to make stickers from links (#s <link>), install yt-dlp: pkg install -y yt-dlp"
  else
    echo "Optional: to make stickers from links (#s <link>), install yt-dlp."
  fi
fi

MISSING=$(node -e '
  const deps = Object.keys(require("./package.json").dependencies || {});
  const fs = require("fs");
  console.log(deps.filter((d) => !fs.existsSync(`node_modules/${d}/package.json`)).join(" "));
')
if [ -n "$MISSING" ]; then
  echo "Installing dependencies..."
  npm install --omit=dev --no-audit --no-fund || { echo "Could not install dependencies. Check your internet connection."; exit 1; }
fi

command -v termux-wake-lock >/dev/null && termux-wake-lock

export FFMPEG_MAX_CONCURRENT="${FFMPEG_MAX_CONCURRENT:-3}"

[ -t 1 ] && { clear 2>/dev/null || printf '\033c'; }

while true; do
  node index.js
  echo "The bot closed. Restarting in 5 s (Ctrl+C to exit)."
  sleep 5
done
