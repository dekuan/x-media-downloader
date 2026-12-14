<img src="icons/128.png" width="64" height="64" alt="X-Media-Downloader icon">

# X-Media-Downloader

Save photos and MP4 videos from X (Twitter) posts in desktop Chrome. Click the **blue download arrow** at the right end of a post’s action bar to save all supported attachments in that post.

## Install in Chrome

1. Clone this repository or choose **Code → Download ZIP** on the repository page and extract the ZIP.
2. Keep the project folder in a permanent location. Chrome loads the extension directly from this folder.
3. Open `chrome://extensions/` in Chrome and turn on **Developer mode**.
4. Click **Load unpacked** and select the folder containing [manifest.json](manifest.json), `buttons.js`, and `save.js` together.
5. Confirm that **X-Media-Downloader** appears in the extension list. Refresh any open X tabs.

No build step or package installation is required.

> [!WARNING]
> The ZIP inside `docs/` is an archived third-party extension with known privacy concerns. Leave it closed. The current extension does not use it.

## Download a post’s media

1. Open [X](https://x.com/) and find a post with photos or a video.
2. Look along the row with **Reply**, **Repost**, **Like**, and **Share**. Click the small blue arrow at the far right. The Chrome toolbar icon has no download menu.
3. For a post with several attachments, one click starts a separate download for each detected file. If Chrome asks about multiple downloads, allow them to save the entire set.
4. Open `chrome://downloads/` to check progress or locate the saved files. Filenames begin with `X-` and follow your Chrome download settings.

A **check mark** means Chrome accepted all download requests. An **exclamation mark** means at least one request failed to start. Check which files were saved before retrying.

## Supported media

| Media | What gets saved |
| --- | --- |
| Photos | The original-size image requested from X. |
| Videos | The highest-bitrate MP4 found in the post metadata, or a direct MP4 available in the player. |
| Animated GIF posts | An MP4 file when X provides the animation as video. |

The extension skips direct messages and chat. Posts that only offer streaming video without a direct MP4 are unsupported.

## Updates and troubleshooting

- **After updating the files**, open `chrome://extensions/`, click the reload icon on the **X-Media-Downloader** card, then refresh your X tabs.
- **If the arrow is missing**, open the post on its own page and refresh it. The arrow appears only when the extension detects a supported media URL. Try a photo post to check the installation.
- **If Chrome cannot load the extension**, confirm that the selected folder contains `manifest.json` directly. If you moved the folder, use **Load unpacked** again from its new location.

## Permissions and privacy

The content scripts run on HTTPS pages at `x.com` and `twitter.com`, including their `www` variants. They read media URLs from the page and from responses X already requested. The extension uses Chrome’s `downloads` permission to save files from `pbs.twimg.com` and `video.twimg.com` when you click the arrow. It has no analytics or external download service.
