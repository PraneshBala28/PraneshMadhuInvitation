# Pranesh and Madhu invitation: an interactive cover experience

Open [index.html](index.html) directly in a modern browser, then tap **Open invitation** (or the cover) to open it and play [song/song.mp3](song/song.mp3). No server, build, packages, or internet connection is needed.

## Publishing it online

The invitation is a plain static site (HTML, CSS, JS, images, one MP3), so any static host works. The steps below use **GitHub Pages**, since the project already lives on GitHub.

1. On GitHub, open the repository's **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Under **Branch**, choose `main` and folder `/ (root)`, then **Save**.
4. GitHub builds and publishes the site at `https://<your-username>.github.io/<repository-name>/` within a minute or two. The **Pages** settings page shows the live URL once it's ready, and re-publishes automatically on every push to `main`.

An included [.nojekyll](.nojekyll) file tells GitHub Pages to serve every file exactly as committed, skipping its default Jekyll build step (not needed for a plain static site like this one).

On a static host like this, the Music button automatically plays the committed [song/song.mp3](song/song.mp3) and loops it; the optional local-folder discovery server below is for local development only, since static hosts can't run it. To change the hosted music, replace `song/song.mp3` (or edit `localSongFiles` in [music.js](music.js) for other filenames), commit, and push — the live site updates automatically.

Other static hosts (Netlify, Vercel, Cloudflare Pages, any plain web server) work the same way: upload the project folder as-is and open `index.html` through the hosted URL.

## Background music

### Direct HTML playback (no server)

1. Keep your MP3 at [song/song.mp3](song/song.mp3). To change the music, replace that file while keeping its name, then refresh.
2. Open [index.html](index.html) directly and tap **Open invitation** or the cover. Music starts with that tap and loops continuously. The **Play music/Pause music** buttons also let you start or pause it independently.
3. For other filenames or multiple songs, edit `localSongFiles` near the top of [music.js](music.js), for example `["welcome.mp3", "celebration.mp3"]`. Put those files directly in [song/](song/) and refresh. They play in the listed order and repeat the whole playlist; spaces and Unicode filenames are supported.

Some embedded previews restrict direct local media loading. If playback fails, the button changes to **Choose music**: select your song (or multiple songs) from the file picker. It uses local browser object URLs, not an upload or server, and loops the selected music. Cancelling leaves the selection unchanged. Selected-file access lasts for this page visit; after refreshing, a restricted preview may require choosing again.

Every refresh starts silent until you open the invitation or tap Music. Opening starts playback immediately within that gesture, before the animation, to satisfy browser sound restrictions. If sound is blocked, tap Music again as prompted. Playback continues throughout the invitation sequence. Reopening the intro never restarts a playing song or overrides a manual pause; Escape dismisses the intro without starting music. Keep the entire project folder together when moving or sharing it. Browsers can play a known local audio file but cannot automatically discover arbitrary new filenames in a folder.

### Optional automatic folder discovery (local development only)

For automatic discovery of any filename while working locally, run `python3 scripts/serve.py` and open `http://127.0.0.1:8080` (use `--port 8081` if needed). This optional Python standard-library server needs no extra packages. The HTTP version scans [song/](song/) and repeats songs in case-insensitive filename order instead of using `localSongFiles`. If you open before discovery finishes, it starts the listed song without waiting and keeps that playlist for the visit. If the folder was empty, add a song and tap Music again; refresh after changing an existing playlist. Static hosts such as GitHub Pages don't run this server, so published sites always use `localSongFiles` from [music.js](music.js) instead; this is detected automatically.

MP3 is recommended for the widest browser support. M4A, AAC, OGG/OGA, Opus, WAV, FLAC, and WebM are also discovered by the server; decoding depends on the browser.

The server discovers files on request and supports media byte-range requests. Hidden files, subfolders, symlinks, and non-audio files are ignored. It listens only on your own computer (`127.0.0.1`); public static hosting uses the listed songs without requiring this endpoint.

A generic static server does not provide the optional HTTP mode's `api/songs` endpoint. Direct HTML playback does not use this endpoint at all. Missing songs, empty folders, discovery failures, unsupported/corrupt audio, and blocked playback show a clear message.

Server tests: `python3 -B -m unittest discover -s scripts -p 'test_serve.py'`.

## What is included

- Faithful PNG renders of all three pages of [PraneshMadhuInvitation.pdf](PraneshMadhuInvitation.pdf), in [assets](assets/).
- An introduction using the actual [illustrated invitation cover](assets/wrapper-front.png) on every load and refresh. Tapping it begins by turning the cover over. The former temple-door and Sketchfab introductions have been removed; the supplied temple image files remain untouched.
- The original [banana-leaf cutout](assets/banana-leaves.png) over a slightly deeper sandalwood background, shared by the introduction and simulation. The background kolam has been removed; the supplied source image remains untouched. Leaves stay behind the paper and cannot intercept taps.
- Stronger contact and cast shadows, closely stacked paper faces, and a fading lift-shadow layer. The folded tabs and pocket stay outside the inner card without exaggerated air gaps. Only the shadow layer's opacity animates, avoiding per-frame box-shadow interpolation and preserving the paper's 3D transforms.
- Gentle 1.4-second paper/camera transitions with soft starts and stops. Actions wait for the actual animations to finish, including reading-page fades, instead of guessing with timers. A consistent perspective projection avoids a snap when returning to the straight-on resting angle. Manual zoom responds in 220 ms; dragging tracks the pointer immediately. Reduced-motion mode skips animations and waits.
- A full-viewport invitation with compact controls, without a title panel, step list, or surrounding dashboard.
- A straight-on camera and maximum fully-visible cover/card framing. The cover stays a folded pocket: only its top flap opens, and the card slides out through the top before being centered.
- The card opens into a spread, then the camera zooms to the English upper half. The next action pans down to the Tamil lower half without turning the paper.
- Reading views gently fade the neighbouring half as the camera moves, avoiding an extra white strip or a sudden pop when motion stops. Both halves are visible in the open spread.
- The family-details back follows. The final action alone changes to perspective, turns the card face up, reinserts it, closes the top flap, and returns to a straight-on cover view.
- Playback with longer pauses for reading, previous/next controls, 75–250% zoom, drag-to-pan while zoomed, and a clearly bordered Fit button. Minus/plus buttons adjust zoom in 5% steps; the slider and two-finger pinch allow finer 1% adjustments. Pinching zooms the invitation around the fingers, not the surrounding controls; lifting one finger lets the other continue panning. Reading views start at 100% Fit on phones and desktops. Moving between English and Tamil preserves manually chosen zoom. Fit always maximizes the current complete panel or spread without cropping it.
- A simple tap/click anywhere in the simulation advances exactly like Next, without a visible tap hint. Drags over 8 pixels, long presses over 550 ms, cancelled gestures, multi-touch, and taps during animation do not advance it. Controls remain independent. Pinch/drag transforms track fingers immediately; browser-level zoom remains available outside the simulation.
- The original PDF remains available; Read artwork and its separate viewer have been removed. Full extracted print sheets are still preserved in [assets](assets/).
- Shared bottom-right Play music/Pause music controls retain a musical-note icon and a visible label on every screen size. They use the [song folder](song/) and a looping audio playlist. Sound starts with the first opening tap unless you have already used the music controls.
- Responsive portrait/landscape layouts, keyboard controls, and reduced-motion support. Left/right arrows navigate when focus is not on another interactive control. Enter/Space advance the focused simulation. Escape dismisses the cover introduction.

Every refresh starts again at the cover introduction and the closed invitation. No browser storage is read or written; old visit preferences are ignored. **Invitation cover** can also replay the introduction without resetting your current reading position.

## Construction assumptions

The artwork suggests one top-opening, double-sided card:

| Physical face | PDF artwork |
| --- | --- |
| Invitation front | Page 1, lower half |
| Invitation back | Page 1, upper half |
| Inside upper leaf | Page 2, upper half (English) |
| Inside lower leaf | Page 2, lower half (Tamil) |
| Outer wrapper | Page 3, cut and folded at the visible panel boundaries |

The wrapper has a central temple panel, a short top flap, a long bottom flap, and two narrow side tabs. The long flap's inverted illustration becomes upright when folded. The reverse stock is assumed to be unprinted ivory. The lower panel and side tabs stay folded as a pocket throughout extraction and reinsertion; they never unwrap.

From the back, the depth order is the temple panel, inner card, side tabs, illustrated back pocket, then the closed top flap. The card slides at its pocket depth until it clears the mouth; only then is it brought forward. Both side folds remain outside the card rather than slipping behind it. The illustrated back pocket stays outside throughout.

The inner card turns end over end to read its back. This preserves the supplied outside sheet's panel orientation rather than silently mirroring or rotating the family artwork.

Simulation textures remove outer printer margins, including the 38-pixel white strips formerly visible at the top/bottom. Inner panels use source bounds `(66, 66, 1534, 1200)` and `(66, 1200, 1534, 2334)`, giving 1468 × 1134 faces. The model's card proportions match those images without stretching. Complete page renders are preserved separately. Proportions follow the PDF and its visible outline, but fold coordinates are visually inferred. Paper thickness and clearance are exaggerated slightly to avoid overlapping rendered surfaces. This is a visual preview, **not a manufacturing dieline or a verified duplex-imposition proof**.

## Re-extracting the images on macOS

The renderer uses built-in PDFKit and ImageIO. The crop script uses Pillow.
The default source is [PraneshMadhuInvitation.pdf](PraneshMadhuInvitation.pdf); an alternate PDF and output folder can be passed as the renderer's first and second arguments.

```sh
swift scripts/render-pdf.swift
python3 scripts/prepare-panels.py
```

Page 1 and page 2 render at 1600 × 2400; page 3 renders at 1800 × 2400. Rendering and simulation happen locally; the PDF is not uploaded anywhere.
