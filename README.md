# Vox Client 2

Made by poke (credits to Claude). A fork of the official Eaglercraft 26.2 (by o_xer) with a mods menu and a faster start.
"The only client you ever need."

## What is in this version

**Faster, steadier start**
- `index.html` is about 100 KB (it used to be 76 MB of base64 text). The loading screen shows up at once with a progress bar.
- The game files live in `payload/` as plain binary files. They download in parallel and are kept in the browser's Cache Storage, so the next visit downloads nothing. Each file is cached on its own, so changing one file does not make you download the rest again.
- The big Brotli-packed Wasm files are unpacked in Web Workers, one at a time, after the first paint.
- Backgrounds are ready-made (`payload/assets-<name>.epk`), nothing is rebuilt at start.
- The game asks the browser for the fast graphics card on laptops with two.

**Mods menu (Right Shift)** - glass style, sidebar, search, mod cards. Click a card for its settings.
- HUD: FPS, CPS, Keystrokes, Clock, Session timer, Network. "Edit HUD layout" lets you drag them.
- Visual: Zoom, Fullbright, Color filters. Performance: Render scale. Chat: Password mask.
- **Zoom** - hold the key, scroll the wheel to zoom more or less. It does not zoom while chat or a menu is open, so typing the zoom letter in chat is fine. "Crisp pixels" keeps the picture sharp when zoomed.
- **Fullbright** - lifts dark areas (caves, night). One switch to turn it on or off, with a strength slider.
- **Password mask** - after `/login ` (also `/register`, `/l`, `/reg`, `/changepassword`, `/cp`, `/unregister`) the game's own chat box shows `*` for every letter. The real text is put back only when you press Enter. Tab and the cursor keys are ignored while you type the password, so nothing gets pasted into it.

**Backgrounds** (account pill > Backgrounds)
- Pick one of the built-in ones.
- **Upload picture** - any image, wrapped around you like the built-in ones.
- **Upload panorama (6 files)** - pick `panorama_0.png` to `panorama_5.png` from any Minecraft version (1.12.2, 26.3, ...). They are in `assets/minecraft/textures/gui/title/background` of that version's resource files. Give it a name such as "Classic 1.12.2".
- Your own backgrounds are built once in your browser and stay on your computer (up to 6).

## Bans and /voxadmin
`banned.json` (next to `index.html`) has three lists:
- `"banned"` - usernames nobody may use. If anyone, on any computer, tries to create a singleplayer world or join a server with one of these names, Vox Client shows **"This account is banned from Vox Client"** and the world or connection is blocked. They can change their username in Edit Profile and play as someone else.
- `"banned_browsers"` - names from the list above that **also** block the browser that used them. That browser is marked with a Ban ID (cookie, localStorage, IndexedDB and Cache Storage), so a new username does not help there, and the whole client is blocked on it. The player sees their Ban ID.
- `"unbanned"` - Ban IDs that have been released. Add a player's Ban ID here and their browser is freed on the next load.

In game, type `/voxadmin` in chat and press Enter, then enter the admin PIN. Add a name (tick the box to also block the browser), unban names, release Ban IDs, then press Copy or Download, put the result in `banned.json` in this repo and commit it. Until you commit, a change only applies on the computer you used.

The PIN is not stored anywhere, only a salted slow hash of it (`ADMIN_HASH` in `voxclient.js`). To change the PIN run `python tools/make_admin_hash.py` and paste the three lines it prints.

Honest limits: all of this runs inside the web page. Clearing all site data, a private window, a different browser, or a copy of the site hosted somewhere else with the checks removed gets around it. A four-digit PIN can be guessed by anyone who downloads the script, so use a longer passphrase if you want the panel to stay private. For bans that hold, ban on the Eaglercraft server itself.

## Hosting
Needs a web server (GitHub Pages works). Opening `index.html` by double click will not work.
To test locally: `python -m http.server` in this folder, then open http://localhost:8000

## Changing things
- Line under the logo: edit `TEXT` in `tools/title_text.py`, then run `python tools/make_variants.py` (needs `pip install pillow`) and commit the `payload/*.epk` files.
- New built-in background: put a 1024x512 `.jpg` in `backgrounds/`, run `python tools/make_variants.py`, add it to `BG0` in `voxclient.js`, and add the new file to the `MAN` list in `index.html`.

## What this build cannot do
Anything that needs the game's own code (auto totem, hit registration, lower hands/shield/fire, a real FOV zoom, hiding the crosshair, faster world saving) is compiled into the game and cannot be changed from the page.

eagercraft 26.2 - Made By o_xer
