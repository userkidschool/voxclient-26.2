# Vox Client v1

Made by poke (credits to Claude). A fork of the official Eaglercraft 26.2 (by o_xer) with a mods menu and a faster start.

## What is new in this version

**Faster, steadier start**
- `index.html` is about 100 KB now (it used to be 76 MB of base64 text). The loading screen shows up at once with a progress bar.
- The game files live in `payload/` as plain binary files. They download in parallel, are kept in the browser's Cache Storage (the next visit does not download anything), and are checked for the right size.
- The big Brotli-packed Wasm files are unpacked in Web Workers instead of the main thread.
- Backgrounds are ready-made (`payload/assets-<name>.epk`). Before, picking a background made the browser unzip, edit, re-zip and re-encode 7 MB on every start.
- The account pill no longer blurs the game behind it every frame, and the crash-report journal writes much less often.

**Mods menu (Right Shift)** - sidebar, search and mod cards (OneClient style). Click a card for its settings.
HUD: FPS, CPS, Keystrokes, Clock, Session timer, Network. Visual: Zoom, Color filters. Performance: Render scale. Chat: Password mask.
"Edit HUD layout" lets you drag the boxes (they snap to edges and the center). The HUD shows once you are in a world; turn on "Show HUD on menu screens" in Settings to see it everywhere.

**Password mask** - after `/login ` (also `/register`, `/l`, `/reg`, `/changepassword`, `/cp`, `/unregister`) the game's own chat box shows `*` for every letter you type. The real text is put back only when you press Enter, so the server still gets your password. Turn it on or off in Right Shift > Chat > Password mask, where the command list is editable. If an Up-arrow recalled line contains a password, a cover bar hides it. A second style, "Cover box", draws a bar over the chat bar instead.

## Hosting
Needs a web server (GitHub Pages works). Opening `index.html` by double click will not work because the game files are loaded with `fetch`.
To test locally: `python -m http.server` in this folder, then open http://localhost:8000

## Adding a background
1. Put a 1024x512 `.jpg` in `backgrounds/`.
2. Run `python tools/make_variants.py` (needs `pip install pillow`). It writes `payload/assets-<name>.epk`.
3. Add `['<name>', 'Display Name']` to the `BG` list near the bottom of `voxclient.js`, and add the file size to the `SIZES` list in `index.html` (the script prints it).

## Files
- `voxclient.js`, `voxclient.css` - everything Vox Client adds.
- `payload/` - the unchanged game files from the previous build, split out of `index.html`.
- `tools/` - helper scripts for backgrounds.

eagercraft 26.2 - Made By o_xer
