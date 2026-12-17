# Vatsal Bhavsar — Interactive 3D Portfolio

Vanilla HTML + CSS + JavaScript. Three.js and Matter.js are bundled locally in `vendor/` (no CDN, no ES modules),
so you can **double-click `index.html`** and it works, or upload the folder to any static host (e.g. `vatsal.lol/portfolio/`).

## Scroll story (one fixed WebGL canvas, DOM overlays on top)
1. Hero — a PC on a desk; the screen shows the name + a terminal
2. About — scrolling turns the screen into a portal, camera flies through
3. Journey — rotary dial (drag / arrow keys / Prev-Next), 8 detents incl. "Next"
4. Screens — 10 live animated 3D screens (the first 10 of vatsal.lol homeOrder), hover = raycast highlight, click/tap = opens the game
5. Stack — Matter.js skill pills drop when scrolled into view; grab and throw them
6. Resume — achievements, accordion resume, skills
7. Connect

## Where to edit
| What | File |
|---|---|
| Milestones, skills, games list, game URL base | `js/data.js` |
| Page copy, resume text, links | `index.html` |
| Colours / fonts / layout | `css/style.css` (tokens at the top) |
| Camera path (keyframes pinned to DOM sections) | `js/scene.js` → `setLayout()` |
| Animated screen art per game | `js/screens.js` |
| Playable mini demos (2048, Flash Memory, Draw a Circle) | `js/demos.js` |

## Real video loops on the 3D screens (optional)
Put ten 720p loops (<2MB each) at `assets/videos/<slug>.mp4` (slugs are in `js/data.js`), then set
`useVideos: true` in `VL.config`. Videos load over http(s) only; on `file://` the animated canvas screens are used.

## Fallbacks
No WebGL → clean scrolling page (everything else still works). `prefers-reduced-motion` → no smoothing, pills pre-settled.
Touch → tap a screen to open it; the physics arena only captures touches that start on a pill, so page scroll still works.

## Round 2 notes
- **Colours**: edit the tokens at the top of `css/style.css` (`--accent`, `--clay`, `--sand`, `--blue`, `--rose`). Three.js and the canvas screens read them through `VL.theme` (js/data.js). Background stays pure `#000`.
- **Screens**: edit `VL.games` in `js/data.js`. `slug` + `path` ('games' or 'pages') build the URL. A new slug gets a plain generic screen unless you add a drawer in `js/screens.js`.
- **Stack**: skills, categories and tap descriptions live in `VL.skills` / `VL.skillCats`.

## Round 3 notes
- **Colour rule (60-30-10)**: 60% pure black, 30% a dark shade of the section's colour (panels, lines, grid), 10% the bright accent (buttons, active states, highlights). The accent eases to a new colour per section — edit `VL.palette` in `js/data.js`.
- **Opening**: a game-engine style boot screen (splash, loading bar, startup log, PRESS START — Enter / Space / click, or Skip). The camera then glides into the scene. The doors are plain again and open with scroll. Edit the log lines in `engineBoot()` in js/main.js.
- **Stack logos**: official marks are inlined in `js/icons.js` (Simple Icons, CC0). Freshchat, HiBob, Tally Prime, Excel and Word have no bundled mark, so they use a letter badge — to use the real logo, add `icon` data for it in `js/icons.js` and set `icon: 'key'` on the skill in `js/data.js`.
- **Showreel**: edit `VL.reel` in `js/data.js` (YouTube Short ids). Thumbnails come from YouTube when online; the player may refuse to load from a local file, so each card also offers "Watch on YouTube".

## Round 5 notes
- Boot screen: PRESS START (or Enter/Space) opens the 3D doors and walks into About. Skip just reveals the hero. The camera-glide intro is removed.
- Palette: pure black base, 7 brighter section accents (emerald, azure, coral, teal, raspberry, lime, tangerine) in `VL.palette` (js/data.js) and the CSS tokens.
- Doors: panelled 3D doors with inset frame, rail and knobs (js/scene.js).
- Reel: ORBIT studio copy plus an animated agentic-circuit diagram (js/circuit.js).
- Journey dial: years auto-advance with a rolling number and progress bar; pauses on touch/drag, hidden tab, or reduced motion.
- Game screens and chips open vatsal.lol in a new tab (`openGame` in js/demos.js).

## Round 6 notes
- Intro / "engine boot" screen removed — the page opens straight on the hero.
- The vault doors are replaced by a PC (monitor, desk, keyboard, mouse, tower). The monitor screen shows the name and a live terminal.
- Scroll glitches the screen, dissolves it, and opens it as a glowing tunnel portal; the camera then flies through into Journey (02 onwards is unchanged).
- Where to edit: PC + portal in `js/scene.js` (section A, `SCREEN_LINES` for the terminal text, `SW/SH/MY` for the screen size/height); camera pose in `setLayout()` (`about`).
- 01 Portal is multicolour (muted emerald / azure / violet / rose / amber, no neon): `HERO_PAL` in `js/scene.js`, `--h1…--h5` on `.stage--hero, .stage--about` in `css/style.css`. Sections 02+ keep their single section colour.
- Mobile design for 01 Portal (desktop untouched): in `js/scene.js` `setLayout()` the `!wide` branch switches the PC screen to a compact large-type layout (`compact`), hides the wall sign, and auto-parks the portal under the nav on About for any phone height. CSS lives at the end of `css/style.css` (phones ≤640px, short-landscape phones, gradient nav label ≤1020px).
