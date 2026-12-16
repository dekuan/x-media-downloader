<img src="icons/128.png" width="64" height="64" alt="X-Media-Downloader icon">

# X-Media-Downloader

Save photos and videos from X (Twitter) in desktop Chrome. One click on the **blue download arrow** under a post saves each supported attachment as a separate file.

## Install in Chrome

1. Clone or download this repository. Keep the project folder in a permanent location because Chrome loads the extension directly from it.
2. Open `chrome://extensions/` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains [manifest.json](manifest.json).
4. Refresh any open X tabs.

No build tools or dependencies are required.

## Download media

1. Open [X](https://x.com/) and find a post with a photo or video.
2. Click the **blue arrow** at the far right of the row with **Reply**, **Repost**, **Like**, and **Share**. If Chrome asks to download multiple files, allow it to save all attachments.
3. Open `chrome://downloads/` to check progress or find your files. Filenames use the beginning of the post text, with a number for each attachment in a set. For posts without text, the extension uses the author and post ID when available.

A **check mark** means Chrome accepted all download requests. An **exclamation mark** means at least one download failed to start. Check which files you already have before trying again.

## Video controls

The first click on a muted video turns on sound and keeps it playing. If the volume is zero, it starts at 25%. Subsequent clicks toggle playback. Double-click to enter full screen, then double-click again or press **Esc** to return to the post. A single click takes about a third of a second to distinguish it from a double-click.

The current video keeps playing while you move the pointer or scroll with part of the player still visible. Click once to pause it yourself.

## Supported media

| Post attachment | What you get |
| --- | --- |
| Photo | The original-size image requested from X |
| Video | The highest-bitrate MP4 available in the post metadata or a direct MP4 from the player |
| Animated GIF | An MP4 when X serves the animation as video |

The extension skips direct messages and chats. Streaming videos require a direct MP4 link to download.

## Updates and troubleshooting

- **Updated the extension?** Open `chrome://extensions/`, click **Reload** on the X-Media-Downloader card, then refresh your X tabs.
- **Missing download arrow?** Open the post in its own tab and refresh it. The arrow appears only when the extension detects supported media. Try a photo post to check your installation.
- **Chrome cannot load the extension?** Check that `manifest.json` is directly inside the folder you selected. If you moved the folder, use **Load unpacked** again from its new location.

## Permissions and privacy

The extension runs on HTTPS pages at `x.com` and `twitter.com`, including their `www` variants. It finds media links in the page and in data X already requested. It uses post text locally to name downloaded files.

When you click the arrow, the extension uses Chrome’s `downloads` permission to save files directly from `pbs.twimg.com` and `video.twimg.com`. It uses no analytics or third-party download service.
