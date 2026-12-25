# Architecture: Portfolio Forge

How the site is built. [DESIGN.md](DESIGN.md) says what it looks like and how it behaves; this file says how it works. Where they disagree, DESIGN.md wins on look and behavior, and this file wins on technology. The contradictions found in Stage 2 and how they were resolved are listed at the end.

Status: **Approved** (Stage 2, [#16](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/16); merged in PR [#23](https://github.com/ellitellicity-commits/Portfolio-Forge/pull/23)). Step 1, the scaffold and the plain view, is built and live (PR [#28](https://github.com/ellitellicity-commits/Portfolio-Forge/pull/28)). Step 2, the Blender P0 assets, is in progress ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)).

Companion docs: [ASSETS.md](ASSETS.md) (every asset, Blender rules, sounds, photos), [CONTENT.md](CONTENT.md) (the content file), [ENV.md](ENV.md) (environment variables), [CLAUDE.md](CLAUDE.md) (rules for Claude Code sessions), [PRODUCT.md](PRODUCT.md), [docs/content-notes.md](docs/content-notes.md).

---

## Blender pipeline

**Blender is the source of truth for all art.** Every 3D object, every piece of 2D house art, the loading scene and its layers, the toy glyphs and the sticker art come from one Blender file. Nothing is hand-drawn, stock, downloaded or AI-generated. three.js is only the **viewer** for the 3D room; it never creates art.

```
                     ~/Portfolio-Forge/scene.blend   (one file, gitignored, see ASSETS.md)
                       ├─ Scene "Room"        bedroom diorama, all props, toys, pile
                       ├─ Scene "House2D"     cameras for the 2D artboards (links the Room objects)
                       └─ Scene "Loading"     island path, sea, trees, flowers, birds, signpost, house exterior
                                │
            art/scripts/*.py  (bpy scripts, run inside Blender by hand or through the Blender MCP)
                                │
     ┌──────────────────────────┼───────────────────────────────┐
     ▼                          ▼                               ▼
 2D house stills           Loading scene                   3D room exports
 render_2d.py              render_loading.py               export_glb.py
 AVIF/WebP layers +        AVIF layers + bird sprite        raw GLB per group +
 layout JSON (positions,   sheet (2D/phone version);        colliders + lightmaps
 hinges, pads, labels)     tiny GLB (3D version)            + pile instance JSON
     │                          │                               │
     │                          │                     scripts/optimize-glb.ts
     │                          │                     (gltf-transform: meshopt + KTX2)
     ▼                          ▼                               ▼
 public/art/house2d/       public/art/loading/            public/art/room3d/
     └──────────────┬───────────┴───────────────┬───────────────┘
                    ▼                           ▼
           2D house (DOM + images)       3D room (three.js via r3f)
           no WebGL, no three.js         lazy-loaded, never on phones
```

What Blender makes, and how it reaches the site:

| Output | Made by | Format | Reaches the site as | Used by |
|---|---|---|---|---|
| **2D house layers** | `House2D` scene: one desktop camera (16:10) and one phone camera (9:16), each rendered per lighting mood (Room, Daylight) | AVIF with alpha (WebP fallback), per layer | `public/art/house2d/{mood}/{artboard}/*.avif` + `layout.{artboard}.json` | 2D house |
| **2D layout data** | `export_layout.py`: projects each object's bounds, hinge pivots, landing pads, label anchors and the pile's nudge pieces into artboard coordinates (0 to 1) | JSON | `src/generated/house2d-layout.json` (committed) | 2D house buttons and choreography |
| **Toy glyphs** | orthographic render of each section's object | AVIF + PNG, 96 and 192 px | `public/art/glyphs/` | plain view, panels, index |
| **Sticker art** | sticker die-cut backs and glyphs in the `Stickers` collection; atlas baked for 3D, single renders for 2D | AVIF/PNG; 1024² atlas for 3D | `public/art/stickers/` | all three views (label text is always DOM) |
| **Loading scene, 2D** | `Loading` scene, one fixed eye-level camera, rendered as layers (sky, sea, house, trees, path, grass and flowers, signpost) + bird sprite sheet | AVIF with alpha | `public/art/loading/{desktop,phone}/` | first screen of the 2D house and the 3D room |
| **Loading scene, 3D** | the same scene, decimated, exported as a tiny GLB | GLB (meshopt) + KTX2 | `public/art/loading/loading.glb` | 3D room loading only (P1) |
| **3D room** | `Room` scene, exported per group (shell, furniture, pile, toy box, each toy, set pieces, extras) with colliders and baked lightmaps | raw GLB → optimized GLB + KTX2 | `public/art/room3d/*.glb` | 3D room only (P1) |
| **Pile layout** | Geometry Nodes scatter settled by a rigid-body bake, exported as instance transforms | JSON | `public/art/room3d/pile-instances.json` | 3D room (2D uses the rendered pile layer) |

Rules:
- **Committed:** the optimized exports in `public/art/` and the generated layout JSON. Vercel builds the site from these; it never runs Blender.
- **Not committed:** `scene.blend` (gitignored, see ASSETS.md and [#17](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/17)), raw exports in `art/exports/`, reference images.
- **three.js is needed only for the 3D room.** The plain view and the 2D house load no WebGL, no three.js and no physics engine. On phones the 3D code is never downloaded.
- **Text is never baked into art** except object engravings and labels (toy box, trophies, tabs, stickers), which are always duplicated as DOM text. The signpost and the wall sign are rendered blank; their text is HTML.
- **The 2D look (decided, [#18](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/18)):** the 2D house art is still renders from the same Blender scene, **in the same look as the 3D room** (its own materials and baked light), so both are the same place. **Phone test first:** render the toy box, the rug and two toys, view them on a real phone, and check load time and look. If they are too heavy or look off, switch to a simpler stylized render (flatter shading, fewer shadows) **from the same models**. See Build order, step 3.
- Export settings, naming, render passes and the per-asset table are in [ASSETS.md](ASSETS.md).

## Stack

Each choice with a one-line reason and the simplest alternative.

| Piece | Choice | Why | Simplest alternative |
|---|---|---|---|
| Build tool | **Vite** | fast dev server, code splitting by dynamic `import()`, an SSR build for prerendering | plain ES modules with no bundler |
| UI | **React 19** | one component set renders the plain view on the server and the house panels in the browser | hand-written HTML plus small vanilla scripts |
| Language | **TypeScript** (strict) | the content file and the GitHub data are typed, so a missing alt text or a bad sticker id fails the build | JavaScript with JSDoc |
| Prerendering | **build-time `renderToString`** (`scripts/prerender.tsx`, Vite SSR build) | the plain view must be real HTML that works with no JavaScript; prerendering gives that without a server | a hand-maintained static `index.html` |
| 3D renderer | **three.js** | the standard WebGL library; loads GLB, KTX2 and meshopt; AgX tone mapping matches Blender | Babylon.js |
| 3D in React | **@react-three/fiber** | the room's objects are components that share state and panels with the rest of the UI | imperative three.js with manual wiring |
| 3D helpers | **@react-three/drei** | `useGLTF`, KTX2 loader, `PerformanceMonitor`, `AdaptiveDpr`, `Bvh`: less custom code | write those helpers by hand |
| Physics | **@react-three/rapier** (Rapier WASM) | fast, deterministic, sleeping bodies, simple collider shapes, React bindings | cannon-es (slower, no WASM) |
| State | **zustand** | one small store shared by the plain view, 2D house, 3D room and audio, without context re-render storms | React context and `useReducer` |
| Audio | **Web Audio API**, own small engine (~4 KB) | buses, voice caps, per-pair gains and impact-speed scaling need direct gain nodes | Howler.js (sprites and fallbacks built in, but no buses or per-voice control) |
| GPU detection | **detect-gpu** | benchmark-based tiers; runs only on non-phones | a WebGL2 check only |
| Offline cache | **A small hand-written service worker** (`dist/sw.js`, written by the prerender; as built in Step 3, #41, **proposed in place of Workbox, for the owner to approve**) | keeps the files a visit actually used in a cache named by build id (`pf-house2d-<build>`) so a return visit's files load from it. (It also marked `pf:cached:house2d` so the loading screen could skip; since 2026-12-14 the loading screen shows on every visit, at the owner's request, and nothing reads that mark.) No dependency, about 1 KB, and it never precaches both artboards and both moods (several MB) on a phone | Workbox via `vite-plugin-pwa` (injectManifest), the Stage 2 choice; rely on HTTP caching (then the skip can't be detected) |
| Hosting | **Vercel** (static build + one serverless function) | preview deployments per PR, environment settings, the default `*.vercel.app` URL ([#9](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/9)) | GitHub Pages (no serverless function for the mailbox) |
| Mailbox | **Vercel function** `api/mailbox.ts` + **Resend** free plan (REST, no SDK) + rate limit | sends the letter to the owner without showing any email address; decided in [#22](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/22) | a third-party form service (another account, less control) |
| Rate limit store | in-memory per instance, with Resend's own daily cap as the backstop; **Upstash Redis** (`@upstash/ratelimit`) optional later | no extra account needed now; the limits sit far below Resend's free quota | Vercel Firewall rate-limit rule |
| Validation | **zod** | one schema validates the content file at build and the mailbox input at runtime | hand-written checks |
| GLB optimizing | **@gltf-transform/cli** (+ KTX-Software `ktx`) | Blender's exporter can't write meshopt or KTX2 | Blender's Draco export with WebP textures |
| Images | **sharp** | EXIF stripping, orientation, blur regions and AVIF/JPEG output for photos and renders; WebP for the hackathon thumbnails | squoosh CLI |
| Tests | **Playwright** smoke tests, **Vitest** for pure logic | real browsers for routing, keyboard and no-JS checks; fast unit tests for the content checks and the audio math | manual checks |

Not used: a router library (one page, hash sections, plus `/credits`), a CSS framework (tokens and plain CSS from DESIGN.md), an animation library (Web Animations API and CSS), any analytics or tracking.

## The three views

| View | What it is | Code it loads |
|---|---|---|
| **Plain view** (hidden, [#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)) | the prerendered HTML itself, styled for reading; hidden while a house view shows, never offered as a view | HTML + CSS + ≤ 10 KB JS (theme). Works with no JavaScript; shown without JS and in the failure state. |
| **2D house** | a layer over the same HTML: Blender renders positioned in an artboard, real `<button>`s over each object, sections shown as panels | + house chunk ≤ 90 KB gz, render layers, audio after the first click |
| **3D room** | a WebGL canvas over the same HTML, same buttons mirrored in a hidden DOM list, same panels | + 3D chunk (three, r3f, drei, rapier) ~1.2 MB gz, GLBs. Never on phones. |

### One content file, real HTML underneath

1. `content/site.ts` is the **only** content source (see [CONTENT.md](CONTENT.md)). `src/generated/github.json` (build-time GitHub data) and `src/generated/photos.json` (photo build output) are generated from it and from GitHub.
2. `scripts/prerender.tsx` renders `<Document>` with the plain view to `dist/index.html` and `<Credits>` to `dist/credits/index.html`. Every section is a real `<section id="projects">` with headings, paragraphs, lists and `<a>` links.
3. In the browser, `src/main.tsx` hydrates the same tree. The house views do **not** render a second copy of any text: they set `data-view="house"` or `data-view="3d"` on `<html>`, mount their art layer beside the content, and the open section's own `<section>` element is styled as the panel. Closed sections stay in the DOM with `hidden`.
4. Each house object knows which section id it opens. Switching views keeps the hash (`#projects`) and moves focus to that section's heading.

### Device routing

A tiny **boot script** (inline in `<head>`, ≤ 2 KB, no imports) decides the first view before paint, so there is no flash of the wrong view:

```
view = ?view=house|3d  →  localStorage pf:view  →  default "house"
phone = (max-width: 767px)  OR  (pointer: coarse AND shorter screen side < 500px)
weak  = navigator.connection.saveData  OR  navigator.deviceMemory ≤ 2

if no JavaScript          → plain (the HTML itself; the house never appears)
if weak                   → house, phone-light (smallest layers, never 3D)  (#40)
if view == "3d" and phone → house  (never 3D on phones)
if view == "3d"           → house first, then 3D after the GPU check passes
set <html data-view=…>, set data-phone, decide whether the loading screen shows
```

- **Phones:** always the 2D house (portrait artboard); the plain HTML only without JavaScript or when the house fails. The 3D chunk, `detect-gpu`, GLB, KTX2 and HDR files are never requested: the only `import()` of the 3D chunk sits behind `!isPhone()`, and a Playwright test on a phone viewport asserts no request matches `/room3d|\.glb|\.ktx2|three|rapier/`.
- **"See it in 3D"** appears only on non-phones with WebGL2 and GPU tier ≥ 1.

### GPU tier detection and fallback

Runs only on non-phones, only when deciding whether to offer 3D, and again before downloading 3D assets. Result cached in `sessionStorage`.

| Result | Behavior |
|---|---|
| Save-Data or `deviceMemory` ≤ 2 | 2D house, phone-light ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)) |
| No WebGL2, or tier 0 | 2D house; "See it in 3D" not offered |
| Tier 1 | DPR 1, blob shadows, 30 Hz physics, 100 pile instances, pool 16, no post-processing |
| Tier 2 | DPR ≤ 1.5, 220 pile instances, pool 40 |
| Tier 3 | DPR ≤ 2, 320 pile instances, pool 64 |
| Runtime: under 45 fps for 3 s | step down one tier (drei `PerformanceMonitor`), small HUD note; below tier 1, offer "The flat house will run smoother here." |
| WebGL context lost, or the physics engine fails | the flat house shows at once, toys where they were out, and the room opens itself again (at most twice a minute); if it keeps failing, the flat house stays and says so |

### State (zustand)

One store, `src/state/store.ts`, with small slices: `view`, `theme`, `muted`, `openSection`, `toys` (each `inBox | spilling | onRug | dragging`), `boxOpen`, `audioUnlocked`, `gpuTier`, `loading` (`progress`, `status`). Persisted keys: `pf:view`, `pf:theme` (localStorage); `muted` is for the visit only. The plain view reads only `theme` and `view`.

## Loading screen flow

Exactly as DESIGN.md, Components, Loading screen.

*Changed ([#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125), 2026-12-23): the loading screen is the TV in the room.* The boot script preloads `/art/loading/tv/{day,dusk,night}.webp` (Daylight: only `day`) and the pixel font. `enhance.ts` runs the menu (it waits for Let's go!; `pf:menu` from the house opens it again, `pf:home` tells the house it is back), and imports `src/plain/tv.ts`, which fetches the corner of the room round the TV, draws the camera back (one 3 x 3 warp, `warp.ts`, moves the picture, the corner and the real `.house-stage`, and is no warp at the end) does the same backwards from the TV in the room, and plays the menu's music and the fanfare. `html[data-loading]` is empty while the island shows, `out` (or `near`, in a tall window) on the way out, and gone when the room is in. The one `AudioContext` is made by the first press that asks for sound (`src/house/ctx.ts`), so the loading screen and the house share it. In the list below, steps 3, 4, 6 and 8 and the 2D budget in step 11 are the older ones.

1. **When:** whenever a house view (2D house or 3D room) is loading and its files are not cached. Never for the plain view.
2. **Cached check:** once the house is in, the page hands the service worker the files the visit used; it keeps them in a cache named by build id (`pf-house2d-<build>`; `pf-room3d-<build>` in Step 5) so the next visit loads them from the cache. *Changed (owner, 2026-12-14: "it should be for everyone, no matter how many times someone visits"):* the loading screen is **never skipped**; it used to be when the page had written `pf:cached:<view> = <build>` and the boot script found it equal to the current build id. If a cached file later fails, the failure state still applies.
3. **Preload:** the boot script adds the loading layers as `<link rel="preload" as="image" fetchpriority="high">` in `<head>` (the desktop or the phone set, by width) only when the loading screen will show, before any house art, JavaScript beyond the boot script, or audio. The layers are CSS backgrounds, so the plain HTML never downloads them.
4. **Fixed view:** the layered stills sit in a fixed eye-level frame. Motion is CSS only (≤ 3 KB): 2 or 3 bird sprites, grass and flower sway. No camera movement. The sign text is one HTML element: "Ellison's House, 1.3KM Away".
5. **Progress:** a 2 px line grows with real progress: the house's code (a quarter), then each of the first view's images as it arrives (as built, by file count rather than bytes). A "Loading" chip in `role="status"`. No percentage, no spinner. On completion the status says "Loaded".
6. **Blur into the house:** the moment loading completes, the loading layer animates `filter: blur(0 → 12px)` and `opacity 1 → 0` over 700 ms while the house fades in below. No button. Focus moves to the wall sign `<h1>`.
7. **Reduced motion:** one flattened still, no birds or sway, a 300 ms opacity crossfade, no blur.
8. **Silent:** no audio code runs during loading. The audio unlock listener is attached only after the house shows.
9. **Failure:** if a required file fails, or progress doesn't move for 15 s, the line and label are replaced by a `role="alert"` card: "The house didn't load. Here is everything as plain text." (proposed, [#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)) with **Try again**, plus **Flat house** when the 3D room failed. The loading layer fades and the plain HTML underneath is revealed.
10. **3D room:** shows the same 2D still first (usually cached), then swaps to the realtime 3D loading scene when its few files arrive (P1).
11. **Budgets:** 2D/phone version ≤ 340 KB desktop, ≤ 300 KB phones (layers + bird sheet, every layer at full 1920 × 1080; owner, 2026-12-12, #63), ≤ 3 KB JS. 3D version ≤ 450 KB on top of the renderer core (≤ 220 KB gz), ≤ 60k triangles, ≤ 30 draw calls. A build check fails if exceeded.

## Folder box data (GitHub)

Model (from DESIGN.md): **box = the GitHub account, folder = a repo, tabs = folders in the repo, papers = files.** The Runonrise hero folder is curated from the content file, not fetched.

**Fetched at build time** by `scripts/fetch-github.ts` (runs in `prebuild`, on Vercel and locally):

1. `GET /users/ellitellicity-commits`, then `GET /users/{u}/repos?type=owner&sort=pushed&per_page=100`.
2. Keep public, non-fork, non-archived repos; drop the `hidden` list from the content file (the profile README repo, and this site's own under both its names).
3. Order: the hero, then the content file's `featured` list (V.A.U.L.T, Golazo26, GraphTCR-Mamba-Manuscript), then the rest by last push, those whose name is printed on a folder in the box first (a newer repo waits, with a warning in the build, until the box is printed again: 2026-12-25), this site's own left out (it hangs on the front door, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)). Max 11 folders.
4. Per repo: `GET /repos/{o}/{r}` (default branch), `GET /repos/{o}/{r}/git/trees/{branch}?recursive=1`, `GET /repos/{o}/{r}/languages`, `GET /repos/{o}/{r}/readme` (excerpt: markdown stripped to plain text, ≤ 280 characters).
5. Build the tree: tabs (directories) to 3 levels, ≤ 24 tabs and ≤ 40 papers per level, `truncated` when limits cut. Safety filters drop `.env*`, `*.pem`, `*.key`, `id_*`, `*secret*`. File contents are never fetched.
6. Sticker check: warn (never drop) when a folder's sticker has no matching language or dependency in that repo.
7. Write `src/generated/github.json` with `fetchedAt`.

**Caching and fallback:**
- About 46 requests per build. Unauthenticated GitHub allows 60 an hour per IP, which shared build machines can exhaust, so an optional read-only `GITHUB_TOKEN` is used when set (see [ENV.md](ENV.md)).
- A committed snapshot, `content/github.snapshot.json`, is the fallback. If GitHub is unreachable, rate-limited or returns bad data, the build **uses the snapshot and prints a warning; it never fails** because of GitHub. `npm run github:snapshot` refreshes the snapshot by hand.
- Refreshed on every deploy; optionally a weekly scheduled redeploy (Vercel deploy hook called by a GitHub Actions cron) keeps it current. The visitor's browser never calls the GitHub API.

**Leaving the site:** every external link (repo, file, LinkedIn, project demo) goes through the **leave dialog** ("are you sure?", focus starts on "Stay here") and opens a new tab with `window.open(url, '_blank', 'noopener,noreferrer')` from the confirm click. **No iframes, ever.** Without JavaScript, links are plain `<a target="_blank" rel="noopener noreferrer">` with a visible "(opens in new tab)".

## Audio engine

`src/audio/` is shared by the 2D house and the 3D room. The plain view is silent, and so is the loading screen until the visitor's first click or key, and for the rest of the visit if they turn the sound off ([#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125): the main menu's music, and a fanfare on Let's go!).

- **Unlock:** no `AudioContext`, no audio download and no sound until the **first click, tap or key press inside the house**. The listener is attached only once the house is showing. The one exception is the loading screen's **Sound on** button ([#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)).
- **Loading:** after unlock, fetch the hover and collision sprite (Opus in WebM, AAC `.m4a` fallback chosen by `canPlayType`), decode into one `AudioBuffer`, slice by a JSON map. Mechanism sounds (lid, mailbox, train, folders) are separate files fetched on first use. Phones get a smaller sprite (≤ 150 KB).
- **Buses:** `master 0.7` → `ui 0.5`, `collisions 0.6`, `pile 0.25`, `mechanisms 0.8`, each a `GainNode`. One volume slider in the HUD popover.
- **Mute toggle:** visible from the first frame, before unlock. Muted sets master gain to 0 (and skips scheduling); not persisted: every visit opens with the sound on (owner, 2026-12-24).
- **Hover, focus and tap equivalents:** `pointerenter` (after 80 ms), keyboard `focus`, and touch `pointerdown` all call the same `playHover(objectId)`. Every sound pairs with a visual change.
- **Throttling:** the same object re-triggers no sooner than 350 ms; at most 4 hover sounds per second across all objects.
- **Voice cap:** 12 voices total, 6 collisions, 3 pile. When full, the quietest (then oldest) voice is cut with a 10 ms fade.
- **Collisions by material and impact speed:** each collider has a material tag (`wood`, `yarn`, `hardPlastic`, `paper`, `brick`, `rug`, `boxInterior`). On contact start with relative normal speed `v`: silent below 0.25 m/s; `gain = clamp((v − 0.25) / 2.25, 0, 1)^0.8 × pairGain`; tier soft/medium/hard at < 0.8 / < 1.8 / ≥ 1.8 m/s; pitch ±6% (+4% under 50 g); 60 ms per-body cooldown (120 ms for pile). Pair table and pile clatter (more than 5 pile contacts in 100 ms play one clatter) as in DESIGN.md.
- **2D house:** each choreographed bounce raises the same contact event with a fixed speed (first bounce medium, second soft).
- **Mechanisms in sync:** a mechanism sound starts on the same frame as its animation and is trimmed to the same length (the lid creak is 600 ms, the mailbox flap 550 ms).
- **Visibility:** suspend the context when the tab is hidden, resume on return.
- The math (gain curve, tiers, throttle, voice stealing) is pure TypeScript with Vitest tests.

## Physics (3D room only)

The 2D house uses choreographed arcs and spring keyframes and loads no physics engine.

- **World:** Rapier via @react-three/rapier, meters, gravity −9.81, fixed 60 Hz step (30 Hz with interpolation on tier 1), auto-sleep on.
- **Toy bodies:** ≤ 16 dynamic (about 12: 4 to 6 blocks, 2 or 3 flasks, the controller, the photo stack). Mass, friction and restitution per toy from DESIGN.md.
- **Separate simple collision shapes:** every collider is authored in Blender as its own hidden object (`COL_<asset>_<n>`, custom properties `collider = cuboid | ball | capsule | cylinder | hull` and `material = wood | …`), exported in the GLB, and turned into a Rapier collider at load. Never a trimesh for a dynamic body; hulls ≤ 32 vertices.
- **Guided spill:** each toy has a landing pad. A horizontal spring toward its pad fades out after the first bounce, so toys land within about 10 cm of their pads. The room's own walls and furniture keep toys in frame (`src/room3d/floor.ts`; they may leave the rug, owner, 2026-12-17).
- **Capped brick bodies:** the pile is render-only instances at rest. Pieces near a moving toy (radius + speed × 0.1 s; checked directly, no grid) are **promoted** into a fixed pool (tier 3: 64, tier 2: 40, tier 1: 16, reduced motion: 0). When the pool is full the oldest sleeping body is demoted first; if none sleep, extra pieces get a kinematic nudge. Hard cap: 80 dynamic bodies.
- **Sleeping:** pieces sleep after 0.5 s below threshold and are **demoted** back to instances at their new transform. Spill and settle cap at 3 s; then everything sleeps and the physics step stops until the next interaction. The renderer switches to `frameloop="demand"`.
- **Putting toys back:** drag a toy over the box opening (the rim glows) and drop; the "Put it back" button in its panel; or **Tidy up**, which turns toys kinematic and arcs them back one by one, 120 ms apart. When the last toy is in, the lid closes (slow creak, soft thud). The pile is never tidied.
- **Drag:** a press-and-hold over 300 ms, or movement over 6 px, turns a click into a drag; the toy becomes kinematic on a plane 15 cm above the rug and is thrown on release (≤ 3 m/s).
- **Hidden tab:** pause the physics step and rendering; the room is exactly as left on return.

## Themes

- **Shared tokens:** `src/styles/tokens.css` holds the raw palette from DESIGN.md's front matter. `src/styles/themes.css` maps them to the semantic variables (`--bg`, `--surface`, `--text`, `--accent`, `--focus`, `--toy-*`, `--sticker-*`, …) under `[data-theme="lamplit"]` (default) and `[data-theme="daylight"]`. Components only use semantic variables.
- **Lamplit Room** (navy) is the default for every first visit, whatever the OS preference. **Daylight** (cream and orange pastel) is the switch. The choice persists in `pf:theme`; the boot script applies it before paint.
- **Runonrise scope:** `[data-scope="runonrise"]` on the hero panel and plain-view card only.
- **House lighting:** 2D: the render layers for the active mood load; the other mood loads on switch (see the Blender pipeline). 3D: Room = sconces on, exposure 1.0; Daylight = sconces off, cooler window key, exposure 1.4. Materials and lightmaps stay the same.

## Accessibility

Target WCAG 2.2 AA in all three views. The checklist (also in [CLAUDE.md](CLAUDE.md)):

- "Skip to all sections" is the first focusable element of the 2D house and the 3D room: it opens the nameplate index and focuses its first link. **All sections** is always visible in the top bar, never in a menu, never under a scrim. No plain view toggle ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)).
- Every clickable object is a real `<button>` (2D) or a button in a visually hidden mirror list (3D), with a hit area ≥ 44 × 44 px and its hover label as its accessible name.
- One roving-tabindex object list in the order given in DESIGN.md; Enter/Space opens, Escape closes and returns focus.
- Focus is always visible (`:focus-visible`, 3 px ring in `--focus`).
- Polite live region for state ("Toy box open. 9 toys on the rug."); `role="alert"` for failures.
- `prefers-reduced-motion`: no spill, throws, dolly, letter animation, birds or blur; static pile; 150 ms panel fades.
- No sound dependency; every sound has a visual change; mute visible before unlock.
- Real text: headings, the wall sign, the signpost and every label are DOM text. Works at 200% zoom.
- Every photo has alt text; decorative art has `alt=""` or `aria-hidden`.
- Contrast pairs come only from DESIGN.md's verified table; any new pair is computed before use.
- Tests: Playwright + `@axe-core/playwright` on the plain HTML and the 2D house, keyboard-only walk-through, no-JS run of the plain HTML.

## SEO and metadata

- The plain view is the crawlable page: one `<h1>` (the name), section headings, real links.
- `<title>` "Ellison Naz | Portfolio"; section deep links extend it ("Projects · Ellison Naz | Portfolio"). Meta description and Open Graph from the content file. A static Open Graph image is a Blender render of the room (1200 × 630).
- JSON-LD `Person` with name, `sameAs` (GitHub, LinkedIn) and `alumniOf`. **No phone number or email address** anywhere in metadata.
- `<link rel="canonical">` from `SITE_URL` (never hard-coded), `sitemap.xml` (`/`, `/credits`), `robots.txt`.
- **Preview deployments are noindex**, in three layers: (1) the build writes `<meta name="robots" content="noindex">` and a `Disallow: /` robots.txt when `VERCEL_ENV !== "production"`; (2) Routing Middleware (`middleware.ts`) adds `X-Robots-Tag: noindex, nofollow` to every response when `VERCEL_ENV !== "production"` (Step 1 chose this over a `vercel.json` host rule because the production host is not fixed yet); (3) Vercel's own preview protection. **Production is indexable.**

## Mailbox (contact)

`api/mailbox.ts`, a Vercel Node function. The contact form is the only way to reach the owner; no email address is shown anywhere.

- **Input:** name (≤ 100), email (valid, ≤ 200), message (1 to 1,000 characters), a hidden honeypot field, and the time the form was shown. Validated with zod.
- **Spam checks:** honeypot must be empty; at least 3 s between showing and sending; plain-text only.
- **Rate limit (decided, [#22](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/22)):** stays well under Resend's free plan (100 emails a day, 3,000 a month): **5 letters per visitor per 10 minutes** and **20 a day for the whole site** (at most ~600 a month). Defaults in code, overridable with `RATE_LIMIT_*`. Keyed by a salted hash of the IP (`RATE_LIMIT_SALT`), never the raw IP. In-memory per serverless instance for now; if Resend itself refuses (quota reached), the visitor sees the "mailbox is full" message and nothing is lost. A shared store (Upstash) can be added later without changing the API.
- **Send (decided):** Resend REST API on the **free plan**. Sender **`onboarding@resend.dev`** (Resend's shared sender, no custom domain for now); recipient **`MAILBOX_TO` = the owner's Resend account email** (the only address the shared sender can deliver to); the **visitor's email goes in Reply-To**, so the owner just presses reply. Subject "Mailbox: a letter from <name>". The API key (sending access only) already exists; Stage 3's `setup-env` collects it with a hidden prompt. A custom domain comes later. `MAILBOX_MODE=log` (previews and local) validates and logs a redacted line instead of sending.
- **Responses:** JSON `200 { ok }`, `400 { field errors }`, `429` (the UI shows "The mailbox is full for now. Try again in a few minutes."), `500`. Without JavaScript the plain view form posts normally and gets a `303` redirect to `/?mailbox=sent#contact` (or `=error`, `=full`), which the plain view shows as a message.
- **Never logged:** message bodies, email addresses, IPs, keys.

## Error states

| Where | What happens |
|---|---|
| No JavaScript | the plain view (complete). The house never appears. |
| Loading fails or stalls 15 s | the loading failure card: "The house didn't load. Here is everything as plain text." with Try again (+ Flat house for 3D); the plain HTML is revealed |
| A render layer or toy sprite fails after loading | that object's button still works and opens its section; the console warns |
| WebGL context lost, or the physics engine fails | flat house at once, then the room reopens by itself, at most twice a minute |
| 3D chunk fails | flat house |
| Audio fails to load or decode | silent; mute toggle still works; no error shown |
| Mailbox: validation | "Error:" text under each field, never color alone; nothing lost |
| Mailbox: rate limited | "The mailbox is full for now. Try again in a few minutes." |
| Mailbox: server or network | the letter stays open with a retry, text kept |
| GitHub data at build | snapshot used, build warning, `fetchedAt` shows the snapshot date |
| Content file invalid | build fails with the rule and the field |
| Unknown `?view=` | ignored, normal routing |
| 404 | a prerendered `404.html` in the plain view style with a link home |

## Performance budgets

From DESIGN.md, with the 2D art budget restated for Blender renders.

| What | Budget |
|---|---|
| Plain view JS | ≤ 10 KB gz; works with no JS; LCP ≤ 2.0 s on a mid-range phone over 4G |
| Heading font | Latin subset ≈ 35 KB, preloaded; all fonts WOFF2 subsets, `font-display: swap` |
| Boot script (inline) | ≤ 2 KB |
| Loading screen | the island's pictures ≤ 150 KB; the corner round the TV ≤ 190 KB, after them; ≤ 3 KB JS (#125) |
| 2D house JS | ≤ 90 KB gz (house layer, choreography, audio engine; raised from 80 KB for Step 5's motions, owner 2026-12-17, #82) |
| **2D house art, first view** (background plate, fixed objects, closed toy box, one mood) | **≤ 400 KB desktop, ≤ 260 KB phone** (AVIF), approved in [#18](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/18); phone raised from 220 KB for lighter compression, and desktop served at 2560 and 1920 wide, never below 1920 × 1080 (owner, 2026-12-12, [#63](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/63)) |
| 2D house art, streamed after | toys + state renders ≤ 250 KB desktop, ≤ 150 KB phone; the other mood only on theme switch |
| 2D house | LCP ≤ 2.5 s on a mid-range phone over 4G; 60 fps during the spill |
| Audio | ≤ 600 KB total, after the first gesture only; phones ≤ 150 KB sprite, rest on demand |
| Photos | desktop 1600 px, ≤ 180 KB each; phones 1080 px, AVIF ≤ 120 KB / JPEG ≤ 160 KB; only when the gallery opens |
| 3D JS chunk | ~1.2 MB gz (three, r3f, drei, rapier); renderer core ≤ 220 KB gz; only after choosing 3D |
| 3D scene | per-GLB caps in DESIGN.md (each ≤ 500 KB), lightmaps ≤ 1.25 MB, total ≤ 4.9 MB (hard cap 5 MB), first interactive view ≈ 2.8 MB |
| 3D runtime | triangles tier 3/2/1 ≤ 250k/180k/100k; ≤ 90 draw calls; render on demand when idle |

`scripts/check-budgets.ts` runs after `vite build` and fails the build when a budget is exceeded (sizes measured compressed, as transferred).

## Hosting

- **Vercel**, default `*.vercel.app` URL, no custom domain for now ([#9](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/9)). Framework preset "Vite", output `dist/`, the `api/` folder as functions.
- Every PR gets a preview deployment (noindex, see SEO). Production deploys from `main` after the owner merges.
- Environment variables live in Vercel's project settings, per environment (see [ENV.md](ENV.md)). Nothing secret is ever exposed to the browser: no `VITE_` variable holds a secret.
- Headers in `vercel.json`: long-lived immutable caching for hashed assets and `public/art/`, `X-Robots-Tag` on non-production hosts, a Content-Security-Policy (`default-src 'self'`; `connect-src 'self'`; `img-src 'self' data:`; no third-party scripts; `frame-ancestors 'none'`).

## Proposed repo structure

```
Portfolio-Forge/
├─ api/
│  └─ mailbox.ts                 serverless contact function
├─ art/                          Blender side (not served)
│  ├─ README.md                  how to run the scripts
│  ├─ scripts/                   bpy: render_2d.py, export_layout.py, render_loading.py,
│  │                             export_glb.py, export_pile.py, render_glyphs.py, save_rules.py
│  └─ exports/                   raw exports (gitignored)
├─ assets/brand/                 Runonrise mark files (as supplied)
├─ content/
│  ├─ site.ts                    THE content file (CONTENT.md)
│  ├─ photos.config.ts           photo allowlist, captions, alt, redactions
│  ├─ thumbnails.config.ts       hackathon thumbnail allowlist, alt, credit
│  ├─ github.snapshot.json       GitHub fallback (committed)
│  └─ *.pdf                      resume (gitignored, never committed)
├─ docs/                         content-notes.md, design/, licenses/ (third-party license texts)
├─ legacy/                       old prototype (kept, not built)
├─ public/
│  ├─ art/{house2d,loading,room3d,glyphs,stickers}/   Blender exports, optimized
│  ├─ audio/                     sprite + mechanism files
│  ├─ photos/                    processed photos (EXIF stripped, redacted)
│  ├─ thumbs/                    processed hackathon thumbnails (WebP, metadata stripped)
│  └─ fonts/                     WOFF2 subsets
├─ scripts/                      Node build scripts: prerender.tsx, fetch-github.ts,
│                                build-photos.ts, validate-content.ts, optimize-glb.ts,
│                                check-budgets.ts, setup-env.ts, env-push.ts, secret-scan.ts
├─ src/
│  ├─ boot/                      inline boot script (view, theme, phone, loading skip)
│  ├─ content/                   types.ts, schema.ts (zod), selectors
│  ├─ generated/                 github.json, photos.json, thumbnails.json, house2d-layout.json, manifest.json
│  ├─ plain/                     plain view sections (also the panels' content)
│  ├─ house2d/                   artboard, object buttons, choreography
│  ├─ room3d/                    r3f scene, physics, GPU tiers (lazy chunk)
│  ├─ loading/                   loading screen
│  ├─ audio/                     engine, buses, material table
│  ├─ ui/                        Button, Sticker, Panel, LeaveDialog, HoverLabel, TopBar
│  ├─ state/                     zustand store
│  ├─ styles/                    tokens.css, themes.css, base.css
│  └─ main.tsx
├─ tests/
│  ├─ e2e/                       Playwright smoke tests
│  └─ unit/                      Vitest
├─ ARCHITECTURE.md  ASSETS.md  CONTENT.md  DESIGN.md  ENV.md  PRODUCT.md  REFERENCES.md  CLAUDE.md
├─ .env.example                  names only, empty values
└─ vercel.json
```

`scene.blend` sits at the repo root (`~/Portfolio-Forge/scene.blend`) but is gitignored.

## Playwright smoke tests (Stage 3 and on)

1. Plain view with JavaScript off: every section present, links real, mailbox form posts.
2. Default landing: 2D house (once it ships), no plain view toggle, "Skip to all sections" first in tab order.
3. All sections opens the index; a section opened from it is shown by its own object's popup, and Escape returns focus to where it was.
4. Phone viewport (390 × 844): lands in the 2D house, no 3D offered, **no 3D, GLB or KTX2 request**.
5. `?view=3d` on a phone falls back to the 2D house.
6. No audio request before the first click inside the house.
7. Leave dialog: focus on "Stay here", Escape stays, confirm opens a new tab; no `<iframe>` anywhere.
8. Preview build has `noindex`; production build does not.
9. No phone number, email address, em dash or held-back photo name in the built HTML.
10. axe: no serious or critical violations in the plain view and the 2D house.

## Build order

Each step is its own stage with one issue. It may use several PRs, each on its own branch and marked "Part of #N"; the last one closes the issue. The owner merges.

| Step | What is built | What ships |
|---|---|---|
| **1. Stage 3: scaffold** | Vite + React + TS app; the content file with validation; the **complete plain view** (all sections, real content, both themes, toggle placeholder); prerender; `/credits`; GitHub fetch + snapshot; photo pipeline; mailbox function; env automation (setup-env, env:push, secret scan); Playwright smoke tests; Vercel project | **The plain view**, live on a preview URL, then production when the owner approves. It needs no art. Every visitor gets the plain view until the 2D house ships. |
| **2. Blender P0 assets** | every model visible in the 2D house (room, props, toys, pile, set pieces, stickers) and the loading scene, in `scene.blend`, with the render cameras | Nothing on the site. Review renders for the owner. |
| **3. 2D house art + release** | **phone test first:** render the toy box, the rug and two toys, view them on a real phone, check load time and look; if too heavy or off, switch to a simpler stylized render (flatter shading, fewer shadows) from the same models. Then render the 2D layers, layout JSON, toy glyphs, sticker art and loading layers from the P0 models; the 2D house layer, choreography, audio engine and sounds, loading screen, service worker | **The 2D house** as the default landing on every device (phones in portrait). No visible plain view; the plain HTML stays underneath ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)). |
| **4. The Blueprint: remaining Blender assets (P1)** | realtime versions: colliders, decimated meshes, lightmap bakes, GLB exports, KTX2, pile instance transforms, the 3D loading scene | Nothing visible yet; optimized GLBs committed behind the 3D flag. |
| **5. Bringing Items to Life: 3D room** ([#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80)) | r3f scene, Rapier physics, GPU tiers, hover labels and mirror list, a focus shot per object (the camera moves to the object's own framed angle), 3D loading scene, and the 2D motions moved here on 2026-12-16. Built one object at a time; after each, the owner sees how it acts and approves it before the next (owner, 2026-12-17) | **"See it in 3D"** on capable laptops, desktops and tablets. Never phones. |
| **6. The Icing on the Cake** ([#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)) | three PRs: the folder with the blueprint, the framed photo and the TV; the loading screen on that TV, which is also the main menu; wooden buttons and labels | all of it, in both views |

## Stage 2 cross-check: contradictions and resolutions

| # | Found | Resolution |
|---|---|---|
| 1 | DESIGN.md described the 2D house as hand-drawn flat SVG; the Stage 2 brief says Blender is the source of truth for all art, including the 2D house | DESIGN.md amended: the 2D house is still renders from the Blender scene, in the 3D room's look, with a phone test and a stylized fallback ([#18](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/18), closed) |
| 2 | DESIGN.md's 2D themes used separate drawn light layers | Each 2D layer is rendered per lighting mood; only the active mood downloads |
| 3 | 2D art budget "inline SVG ≤ 250 KB" no longer fits rendered art | New budget approved: first view ≤ 400 KB desktop / ≤ 220 KB phone ([#18](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/18)) |
| 4 | Toy glyphs were "cut from the SVG art" | Orthographic Blender renders |
| 5 | Loading scene was "a separate small Blender scene"; the brief says one .blend | A second Scene inside the same `scene.blend` |
| 6 | Sticker art was SVG; plain view stickers must be text | Sticker backs and glyphs are Blender renders; the label is always DOM text |
| 7 | Brief lists Sonniss among CC0 sources; Sonniss's license is not CC0 | Sonniss allowed by the owner; each pack's license terms checked and every sound logged ([#21](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/21), closed) |
| 8 | DESIGN.md wants 4 to 6 project blocks; the resume has 3 projects | Four blocks: the three resume projects + PomodoroCritter from its public repo ([#20](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/20), closed) |
| 9 | DESIGN.md says the role line is "final copy in CONTENT.md", but no approved copy existed | Owner wrote the role line and proof lines ([#19](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/19), closed) |
| 10 | Physics engine was "subject to Stage 2" | Rapier confirmed |
| 11 | Blender's glTF exporter can't write meshopt or KTX2, which DESIGN.md requires | Blender exports raw GLB; `gltf-transform` compresses |
| 12 | PRODUCT.md listed #15 as open and the 2D house as "flat illustrated" | PRODUCT.md updated |
| 13 | Mailbox prompt differs between the sketch (PRODUCT.md) and DESIGN.md | DESIGN.md's final copy wins ("Would you like to send a note to the owner of this lovely home? Short and sweet.") |
| 14 | Resume name is "Ellison James Naz"; DESIGN.md uses "Ellison Naz" | "Ellison Naz" on the site (DESIGN.md, [#9](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/9)) |
| 15 | Resume writes "V.A.U.L.T."; the repo and the caption use "V.A.U.L.T" | Project title uses the resume ("V.A.U.L.T."); folder uses the repo name; caption is word for word |
| 16 | Blender MCP offers model import and AI generation | Not allowed for models (every model is original); CC0 Poly Haven textures and HDRIs only as material inputs, credited |
| 17 | Devpost pages (hackathon entries) block automated reading | Entries described from the public repos; Devpost facts confirmed ([#25](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/25), closed) |
| 18 | Teammate repo READMEs say "ThunderHacks 2026"; the resume says "ThunderHacks II 2026" | The site uses the resume's name |
