# BotStickers

A WhatsApp sticker bot for Termux, Linux, and Windows.

## Features

- Convert images and videos into stickers.
- Add text to stickers.
- Create stickers from TikTok, Facebook, and X links.
- Convert animated stickers to MP4.
- Convert stickers to images.
- Rename sticker packs.
- Crop videos into 1:1 format.
- Restrict bot access for groups and private chats.

## Commands

| Command | Description |
| --- | --- |
| `#s` | Convert an attached or quoted image/video into a sticker |
| `#s "text"` | Add text to the sticker |
| `#s <link>` | Download and crop a TikTok, Facebook, or X video |
| `#s <link> full` | Use the complete linked video without cropping |
| `#s+a` | Create a sticker with audio |
| `#s+a <link>` | Create an audio sticker from a link |
| `#toimg` | Convert a sticker to an image |
| `#tomp4` | Convert an animated sticker to MP4 |
| `#crop` | Crop a video to 1:1 |
| `#crop bars` | Add black bars instead of cropping |
| `#crop blur` | Use a blurred background |
| `#s-name "pack" "author"` | Rename a sticker pack |

Spanish command aliases remain supported for backward compatibility.

## Owner Commands

Set the owner number during the first startup. Only the owner can use these commands.

| English command | Description |
| --- | --- |
| `#groups on` / `#groups off` | Enable or disable the bot in groups |
| `#private on` / `#private off` | Enable or disable the bot in private chats |
| `#listgroups` | List groups the bot has joined |
| `#allow <number>` | Allow the bot only in selected groups |
| `#remove <number>` | Remove a group from the allowed list |

The group number is shown by `#listgroups`. You can also use `#allow` or `#remove` inside a group without a number.

## Installation

### Termux

```bash
pkg update -y
pkg install -y git
git clone https://github.com/gimmywashere/BotSticker ~/botstickers
cd ~/botstickers
bash start.sh
```

On first startup, choose pairing with a code or QR. Enter the bot WhatsApp number with the country code and without spaces.

### Windows

1. Install Node.js 20 or newer and ffmpeg.
2. Open `iniciar.bat`.
3. Follow the pairing prompts.

Optional for links:

```powershell
winget install yt-dlp.yt-dlp
```

### Linux

Install Node.js 20+, ffmpeg, and optional yt-dlp. Then run:

```bash
bash start.sh
```

## Updates

The startup scripts check for updates when running from a Git checkout.

## Re-linking

Stop the bot and delete `baileys_auth_info`, then restart it. This removes the current WhatsApp session.

See [SECURITY.txt](SECURITY.txt) for security information.
