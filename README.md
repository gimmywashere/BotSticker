# botstickers with sound

WhatsApp bot for creating stickers. Works on Termux and Windows.

<details>
<summary><b>Is this bot safe? (tap to view)</b></summary>

Yes, it is not a virus. Everything included is text and source code,
so you can open it and read what it does.

#### What it does

- It connects to your WhatsApp as a linked device, just like
  WhatsApp Web.
- It only responds when someone sends a command (#s, #s+a, #toimg,
  #tomp4, #recortar, #s-name, or owner commands). It never sends messages
  on its own or publishes statuses.
- Owner commands (#grupos, #privado, #listagrupos, #permitir, and
  #quitar) only work with your personal number. If another person sends
  them, the bot does not respond.
- It converts received photos and videos into stickers and only deletes
  temporary files.

#### What it does not do

- It does not send your data, photos, or messages to other servers.
- It does not read your contacts or files on the phone.
- It does not request passwords or payment information.

#### What it connects to

- During installation, it downloads what it needs from Termux (pkg) and npm,
  official package sources.
- At startup, it checks GitHub for the current WhatsApp Web version. It
  then communicates only with WhatsApp.
- At startup, it checks GitHub for a new bot version. It only downloads
  the update if you accept.
- If someone uses `#s <link>`, the bot downloads the video from that site
  (TikTok, Facebook, or X) using yt-dlp.

#### Where your data stays

Your WhatsApp session is stored in the `baileys_auth_info` folder inside
the bot folder and is never uploaded anywhere.

To delete it on Android, stop the bot and enter this in Termux:

```bash
rm -rf ~/botstickers/baileys_auth_info
```

The folder is inside Termux's private storage, so it is not visible in
the file manager and cannot be deleted there. If you uninstall Termux,
it is deleted too.

On Windows, close the bot and delete the `baileys_auth_info` folder inside
the bot folder.

You can also close the session from WhatsApp under Linked devices.

Your owner number is stored in `config/owners.json`, and the choices made
with #grupos, #privado, and #permitir are stored in `config/settings.json`.
Both files remain on your phone or PC.

#### Things to consider

- WhatsApp does not officially allow bots on normal accounts, so there is
  a small risk that the number may be blocked. If you are concerned, use
  a number that is not your primary account.
- It is best to use the bot only for yourself or a small group. The fewer
  people sending commands, the lower the risk. With `#privado off`, the
  bot stops responding in private chats, and with `#permitir` you can limit
  it to selected groups.
- Enter your owner number correctly. The person who owns that number can
  use the bot without limits and manage its commands.
- Publishing the bot number is risky. If many people message it, the bot
  sends many consecutive messages and WhatsApp may treat it as spam and block
  the number. Reports make blocking more likely. If you publish it, use a
  separate number that you are willing to lose.
- Only download the bot from its creator. If someone gives you a modified
  copy, you cannot ensure it is identical.
- Never share the `baileys_auth_info` folder: someone could use it to enter
  your WhatsApp account.

</details>

## Deleted TikTok video tutorial

https://github.com/user-attachments/assets/dbd03b35-76f3-4806-a1fa-f1958b2dbc60

## Commands

| Command | What it does |
| --- | --- |
| `#s` | Converts a photo or video into a sticker |
| `#s "hello"` | Sticker with the text "hello" at the bottom |
| `#s <link>` | Sticker from a link (TikTok, Facebook, or X), square-cropped and centered |
| `#s <link> full` | Same, but keeps the full centered video (does not crop) |
| `#s+a` | Sticker from a video with sound |
| `#s+a <link>` | Sticker with sound from a link |
| `#toimg` | Sticker to image |
| `#tomp4` | Animated sticker to video |
| `#recortar` | Crops a video to 1:1 |
| `#s-name` | Sets the sticker name and author to ㅤ |

Send the command together with the photo or video, or reply to a message.

### Owner commands

The owner is your personal number. The bot asks for it the first time it
starts, after you choose how to link it, and stores it in
`config/owners.json`. Only that number can use these commands. If another
person sends them, the bot does not respond.

The bot always works for the owner, even if it is disabled in groups or
private chats.

| Command | What it does |
| --- | --- |
| `#grupos on` / `#grupos off` | Enables or disables the bot in groups |
| `#privado on` / `#privado off` | Enables or disables the bot in private chats |
| `#listagrupos` | Displays the groups containing the bot |
| `#permitir <number>` | Restricts the bot to selected groups |
| `#quitar <number>` | Removes a group from the allowed list |

The number used with `#permitir` and `#quitar` is the one shown by
`#listagrupos`. You can also send `#permitir` or `#quitar` inside the group
without a number. If no groups are allowed, the bot works in every group.

### Stickers from links

Send `#s` or `#s+a` followed by a video link, for example
`#s https://vm.tiktok.com/...`. The bot downloads the video, removes
black borders, and crops it into a square. If you add `full`, it does not
crop the video and the complete video is kept. With `#s+a`, the sticker
includes the video sound.

It only accepts links from TikTok, Facebook, and X (Twitter). With any
other site, it replies that the site is not allowed.

The video can be up to 50MB and 2 minutes long. The sticker uses the first
12 seconds.

**Links:** `#s <link>` requires [yt-dlp](https://github.com/yt-dlp/yt-dlp).
It is optional: without it, everything else works normally.

- Termux: `pkg install -y yt-dlp`
- Windows: `winget install yt-dlp.yt-dlp`
- Linux: install the `yt-dlp` package or place the executable in `bin/yt-dlp`
  (you can also set the `YTDLP_PATH` variable).

## Performance

<details>
<summary><b>Bot speed (tap to view)</b></summary>

The bot creates stickers on the same phone or PC where it is installed,
so speed depends on that device. On a low-end phone, stickers take longer
than on a high-end phone or PC.

Photos are fast on almost every device. Videos take longer because the bot
converts them repeatedly, reducing quality until the sticker fits WhatsApp's
size limit. `#s+a` takes a little longer because it also extracts audio.
With a link, it first downloads the video, so internet speed matters too.

The bot converts up to 3 videos at once. Additional jobs wait their turn.
If more than 30 jobs are waiting, it reacts with 🕐 and skips that sticker.
Owner videos do not enter the queue: they pass first when a slot opens and
never receive 🕐.

On Termux, you can change how many videos are converted at once when
starting the bot. On a high-end phone, you can raise it to 5:

```bash
cd ~/botstickers && FFMPEG_MAX_CONCURRENT=5 bash start.sh
```

If your phone is low-end and Termux closes itself while creating stickers,
lower it to 1 with `FFMPEG_MAX_CONCURRENT=1`.

To improve performance:

- Disable battery saving for Termux. If enabled, Android may slow down or
  close the bot.

</details>

# THE NUMBER MUST INCLUDE THE COUNTRY CODE AND HAVE NO SPACES. FOR EXAMPLE:
+502 1234 5678 : (This has spaces)
+50212345678 : (This is the correct format)

## Termux

### Install

Install Termux from [F-Droid](https://f-droid.org/packages/com.termux/),
[GitHub](https://github.com/termux/termux-app/releases), or the
[Play Store](https://play.google.com/store/apps/details?id=com.termux),
and enter:

```bash
pkg update -y && pkg upgrade -y && pkg install -y git && git clone https://github.com/opgbl/botstickers ~/botstickers && cd ~/botstickers && bash start.sh
```

The first time, it installs everything required and asks how to link the
bot: `1` with code or `2` with QR.

### Stop the bot

Press `CTRL` + `C` (the `CTRL` key is in the top row of the keyboard).
If "Restarting in 5 s" appears, press `CTRL` + `C` again before it starts.

To completely close Termux, enter `exit` or tap "Exit" in the Termux
notification.

### Start the bot again

```bash
cd ~/botstickers && bash start.sh
```

You do not need to link it again: the session remains stored in
`baileys_auth_info`.

### Update the bot

When a new version is available, stop the bot and enter:

```bash
cd ~/botstickers && git pull && npm install --omit=dev --no-audit --no-fund && bash start.sh
```

You do not lose the session or settings: `baileys_auth_info`,
`config/owners.json`, and `config/settings.json` are not changed by the
update.

### Connection problems or relinking

If the bot cannot connect, disconnects repeatedly, or you closed the
session in WhatsApp, delete the session and link it again:

```bash
rm -rf ~/botstickers/baileys_auth_info && cd ~/botstickers && bash start.sh
```

### Remove the bot completely

1. Stop the bot.
2. Close the session in WhatsApp (steps are below).
3. Delete the bot folder:

   ```bash
   rm -rf ~/botstickers
   ```

4. Optional: if you do not use Node.js or ffmpeg for anything else, remove
   them:

   ```bash
   pkg uninstall -y nodejs-lts ffmpeg
   ```

## Windows

### Install

1. Install [Node.js](https://nodejs.org) (version 20 or newer).
2. Install ffmpeg. In PowerShell or CMD:

   ```
   winget install Gyan.FFmpeg
   ```

3. Download the bot via Code > Download ZIP and unzip it.
4. Open `iniciar.bat`. The first time, it installs dependencies and asks
   how to link the bot, just like Termux.

### Stop the bot

Close the `iniciar.bat` window. You can also press `Ctrl` + `C` and,
when asked "Terminate batch job?", enter `Y` and press Enter.

### Start the bot again

Open `iniciar.bat` again. You do not need to link it again.

### Update the bot

Stop the bot, download the ZIP again, and unzip it. Copy the
`baileys_auth_info` folder and `config/owners.json` and
`config/settings.json` from the old folder into the new folder, then open
`iniciar.bat`. If `config/settings.json` does not exist, you never used
the owner commands.

### Connection problems or relinking

If the bot cannot connect, repeatedly disconnects, or you closed the
session in WhatsApp, stop the bot, delete the `baileys_auth_info` folder,
and open `iniciar.bat` again.

### Remove the bot completely

1. Stop the bot.
2. Close the session in WhatsApp (steps are below).
3. Delete the folder where you extracted the bot.
4. Optional: if you do not use Node.js or ffmpeg for anything else,
   uninstall Node.js from Settings > Apps, and uninstall ffmpeg with:

   ```
   winget uninstall Gyan.FFmpeg
   ```

## Close the linked-device session

This disconnects the bot from your WhatsApp. Use it if you no longer want
to use the bot, if you think someone else has your session, or if you want
to link another number.

1. Open WhatsApp on your phone.
2. On Android, tap the three dots (⋮) at the top right. On iPhone,
   go to Settings.
3. Open Linked devices.
4. Tap the bot device and then Log out.

After this, the bot cannot connect. If you start it, it will display
"Session closed by WhatsApp". To use it again, follow the steps in
"Connection problems or relinking" for Termux or Windows.

If you change phones or relink the bot, also remove the old device from
Linked devices.
