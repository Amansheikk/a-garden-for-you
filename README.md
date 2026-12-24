# A garden for you

Open **index.html** in a browser and press **Play with sound**. The file contains the entire experience, including the supplied photo, the track, the font and the artwork. There is no server or internet connection required. Anyone who gets the HTML can also extract its embedded photo and audio.

The [website preview](signature-preview.jpg) shows the full-size portrait, closing line and small Ruksana watermark in the lower-right corner. **A Garden for You.mp4** is the original 1080 × 1920 video without the watermark or buttons.

## Controls

- Tap the speaker to switch sound on or off. Select the full-screen icon where supported.
- Move the mouse or tap the screen to reveal the playback controls. A hidden tab pauses playback.
- Use **Space** or **K** to pause and resume, **M** for sound, and **F** for full screen.
- After the music finishes, the portrait continues to float. **Play again** restarts the sequence.

## What happens in the reference

I used the supplied 720 × 1280, 30 fps reel to time the scene and compared it with the [Floating Flower Garden demo by @arpita_techai](https://github.com/Argupta99/creative-code-reels/tree/main/floating-flower-garden).

| Approximate time | Action |
| --- | --- |
| 0–1.5 s | An overhead heart has a white daisy border, multicolored blooms and butterflies. The camera descends. |
| 1.5–5.5 s | The camera spirals down past clusters of roses, lilies and daisies to grass level. Petals shimmer at different times. |
| 5.5–7.4 s | The view tilts up to the butterflies, moon and stars. |
| 7.4–10.5 s | A swarm rises on the beat and thousands of blooms whirl together. |
| 10.5–14.3 s | The cloud resolves into a floating, gently moving floral portrait with closed eyes. |
| 14.3–15.6 s | The eyes open. Pink and gold butterflies continue circling. |
| 15.6 s to the end | The closing line reads *every flower led me to you*. |

The reel also contains a social caption, a typing animation in a code editor and creator marks. The site keeps the garden full screen. It uses the supplied portrait automatically and does not require the recipient to upload a photo.

## How it works

The page projects a three-dimensional meadow into a WebGL 2 sprite batch. The butterflies have two hinged wings. The camera and petal flight follow the audio clock. The main portrait uses 22,857 individual flowers sampled from the original picture. Its outline, eye positions and shoulder fade are specific to that image. The renderer switches to a lower-density Canvas 2D version if WebGL 2 is unavailable.

FFmpeg copied the original stereo AAC stream into `assets/music.m4a`. The separate MP3 fallback was transcoded from that same track. The AAC runs for about 17.97 seconds. The video export uses that AAC stream directly.

The built-in image-generation tool created [the flower and butterfly artwork](assets/garden.png). The [generation prompt](assets/artwork.md) is saved with it. The lettering uses [Cormorant Garamond](https://github.com/CatharsisFonts/Cormorant) under the [SIL Open Font License](assets/FONT-LICENSE.txt).

## Editing

Edit the files in `src/` and run `node tools/build.mjs` to rebuild the single-file website. No npm dependencies are required for that step. Each build replaces `index.html`.

- `scene.js` sets the heart outline, camera path, meadow, sky and butterfly motion.
- `portrait.js` sets the photo coordinates, colors, eyelids and spiral.
- `signature.js` draws the corner watermark and fades it in as the closing line appears.
- `renderer.js` draws the texture atlas and depth-sorted particles.
- `player.js`, `page.html` and `style.css` control playback, typography and layout.

The optional `node tools/export.cjs` command exports a new video with Playwright, Chromium and FFmpeg. It needs the Playwright package and browser installed, plus an FFmpeg build with libx264. Set `CHROME_PATH` or `FFMPEG_PATH` for custom executable paths. It leaves any existing export in place and requires a fresh output filename.
