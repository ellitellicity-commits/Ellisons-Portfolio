---
name: Portfolio Forge
description: Ellison Naz's portfolio as a lamplit bedroom where a wooden toy box spills toys that open each section, plus a plain version for a 30-second skim.
colors:
  room-paneling: "#1E2B38"
  room-paneling-deep: "#131C26"
  room-plaid: "#34465A"
  room-plaid-thread: "#9FB0BC"
  room-linen: "#F1E9DC"
  room-linen-shade: "#E2D6C3"
  room-lamp: "#B3261E"
  room-lamp-hover: "#C4382C"
  room-lamp-glow: "#F2B36B"
  room-brass: "#C9A45C"
  room-rug-oat: "#D9CBB3"
  room-rug-sand: "#BCA98D"
  room-oak: "#B98A57"
  room-walnut: "#5A3820"
  room-chambray: "#8FB0C6"
  room-olive: "#555A3E"
  room-text-muted: "#B7C2CB"
  room-ink-muted: "#4A5562"
  pastel-cream: "#FFF4E0"
  pastel-surface: "#FFFBF3"
  pastel-ink: "#2B2A4C"
  pastel-ink-muted: "#55537A"
  pastel-orange: "#FF8A5B"
  pastel-orange-deep: "#B8461C"
  pastel-yellow: "#FFD166"
  pastel-blue: "#5B8DEF"
  pastel-blue-deep: "#2F5FC4"
  pastel-mint: "#BFE8D0"
  pastel-pink: "#F9C6D5"
  folder-slate: "#4F6F8F"
  folder-olive: "#7A8450"
  folder-blush: "#E8C3B9"
  folder-terracotta: "#B8664A"
  folder-steel: "#5D7D9A"
  folder-plum: "#7D4A63"
typography:
  display:
    fontFamily: "Young Serif, Georgia, serif"
    fontSize: "clamp(2.5rem, 4.5vw + 1rem, 4.25rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Young Serif, Georgia, serif"
    fontSize: "clamp(1.75rem, 2vw + 1rem, 2.5rem)"
    fontWeight: 400
    lineHeight: 1.15
  title:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.3
  body:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.02em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
  pastel-display:
    fontFamily: "Fredoka, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 4.5vw + 1rem, 4.25rem)"
    fontWeight: 600
    lineHeight: 1.05
  pastel-headline:
    fontFamily: "Fredoka, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 2vw + 1rem, 2.5rem)"
    fontWeight: 600
    lineHeight: 1.15
rounded:
  sm: "6px"
  md: "12px"
  lg: "20px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  "8": "64px"
  "9": "96px"
---

<!-- SEED: established with the owner before implementation; re-run /impeccable document once there's code to capture the actual tokens and components. -->

# Design System: Portfolio Forge

Companion docs: [PRODUCT.md](PRODUCT.md) (who it is for and why). Coming in Stage 2: ARCHITECTURE.md, ASSETS.md, CONTENT.md, ENV.md. Status: **draft for owner review (Stage 1)**. Items marked **[DECIDE]** are listed in the last section.

## Overview

**Creative North Star: "The Lamplit Toy Box"**

It's evening in a small bedroom. Navy plaid wallpaper sits over deep navy beadboard, two red-shaded sconces throw warm light, cream linen curtains hang by the window, and an oat-and-sand checkerboard rug covers the wooden floor. A cream toy box with an oak lid waits on the rug. The visitor opens it with a creak, and the portfolio spills out as toys: wooden blocks for projects, crocheted flasks for research, a controller for hackathons, a pile of photo prints, a mailbox for writing in. Everything is handled, heard and put away again. The room should feel like a place someone made by hand, by an engineer who sweats the details.

The world is **realistic materials with a Blender toy feel**: real wood grain, real yarn, real paper, but every edge softly bevelled, proportions slightly oversized, lighting warm and baked. It is **playful in behavior, grown-up in palette**. The fun comes from physics, sound and small mechanisms (a hinge, a flag, a folder lifting out of a box), never from cartoon styling, confetti, emoji or saturated candy color. The plain version is the same room flattened into a page: navy paneling as the ground, linen index cards for content, lamp red for the single most important action.

### Principles

1. **Thirty-second rule.** A skimmer reaches name, role, best proof and contact in one viewport and one click, with no 3D required. The 3D room is an invitation, not a gate.
2. **Every toy is a real mechanism.** Lids hinge, doors creak in time, flags pivot, folders lift. If something moves, it moves the way the physical object would.
3. **Sound is material.** Every sound comes from a material meeting another (wood, yarn, plastic, paper, rug), scaled by how hard it happened. Sound is never decoration and never required.
4. **One content truth.** Both renderings read the same content file; the 3D panel and the plain page use the same text components.
5. **Credible over cute.** If a choice makes it feel younger without making it feel more crafted, don't do it.
6. **Leave gently, wait patiently.** Leaving asks first and opens a new tab; the room freezes while the visitor is away and is exactly as they left it.

**Key Characteristics:**
- Deep navy field with warm lamplight and linen surfaces; lamp red used rarely and deliberately.
- Soft-bevelled, slightly oversized wooden and textile toys under baked warm lighting.
- Physics and material-aware sound as the primary delight; no ornamental motion.
- A plain page that reads like index cards pinned on paneling.
- Two themes through one token set: Lamplit Room (default) and Daylight Pastel.

## Colors

The palette is sampled from `References/Bedroom.jpg`: navy paneling and plaid, red lamp shades with brass, cream linen curtains, an oat/sand checkerboard rug, oak and walnut wood. A second theme, Daylight Pastel, uses the owner's specified pastel set. Both themes map to the same semantic CSS variables, so components never name a raw color.

Source sampling note: the photo is exposed for daylight, so raw samples read dark (paneling sampled `#334247`, lamp shade `#B70B07`, rug `#91806C` in shade). Values above keep each material's hue and set lightness for screen use and contrast.

### Theme A: Lamplit Room (recommended default)

**Strategy: Committed.** Navy paneling owns most of every screen. Linen carries reading surfaces. Lamp red is the one action color.

#### Primary
- **Lamp-Shade Red** (`room-lamp`): primary action fill (the single most important button per view: "Open the toy box", "Seal & send"), active nav marker, and links on linen. Never a background field. Hover uses `room-lamp-hover`.
- **Lamplight Amber** (`room-lamp-glow`): focus rings on navy, the 3D hover/focus outline, the box drop-zone rim, and accent text on navy (7.84:1). It is light, not paint: it appears where something is lit or selected.

#### Secondary
- **Brass Fitting** (`room-brass`): small metal details such as sconce arms, mailbox hinge, controller sticks in 2D illustrations, chip borders. Never text.
- **Chambray** (`room-chambray`): the duvet blue; secondary chip fills and research-section accents.

#### Tertiary
- **Rug Oat / Rug Sand** (`room-rug-oat`, `room-rug-sand`): the checkerboard; tech-stack chips, loading-screen progress squares, section dividers.
- **Oak / Walnut** (`room-oak`, `room-walnut`): wood accents (toy box lid, bed frame); 2D only for small rules and illustration.
- **Chair Olive** (`room-olive`): a rare secondary in illustrations only.

#### Neutral
- **Beadboard Navy** (`room-paneling`): page ground and 3D panel ground.
- **Plaid Shadow** (`room-paneling-deep`): ink on linen, deep shadow, dialog scrim (at 70% opacity).
- **Plaid Slate** (`room-plaid`) and **Plaid Thread** (`room-plaid-thread`): borders, dividers, the header plaid band, grooves.
- **Curtain Linen** (`room-linen`): text on navy and the card surface; `room-linen-shade` for pressed cards and input wells.
- **Lamplit Grey** (`room-text-muted`): secondary text on navy. **Ink Muted** (`room-ink-muted`): secondary text on linen.

### Theme B: Daylight Pastel (switchable)

**Strategy: Full palette.** Cream ground, ink text, and five pastel role colors used as fills, never as text.

- **Cream** (`pastel-cream`) ground; **Surface** (`pastel-surface`) cards.
- **Ink** (`pastel-ink`) all text; **Ink Muted** (`pastel-ink-muted`) secondary text.
- **Orange** (`pastel-orange`): primary action fill with **ink** text (5.88:1). White on orange fails (2.32:1) and is banned.
- **Yellow, Mint, Pink** (`pastel-yellow`, `pastel-mint`, `pastel-pink`): section and chip fills with ink text (9.1 to 10.2:1).
- **Blue** (`pastel-blue`): decorative fills, large text (24px+ or 19px bold), and non-text UI only. Ink on blue is 4.23:1, which fails for body text.
- **Derived text tones [DECIDE]:** `pastel-orange-deep` (4.90:1 on cream) for links and `pastel-blue-deep` (5.42:1) for focus rings and secondary links. The owner's palette has no text-safe accent, so these two are added.

### Semantic token map (both themes)

Components use only these variables. The theme switch swaps the values.

| Variable | Role | Lamplit Room | Daylight Pastel |
|---|---|---|---|
| `--bg` | page / 3D UI ground | `room-paneling` | `pastel-cream` |
| `--bg-pattern` | grooves / plaid band lines | `room-plaid` | `pastel-pink` at 40% |
| `--surface` | cards, panels, dialogs | `room-linen` | `pastel-surface` |
| `--surface-pressed` | inputs, pressed cards | `room-linen-shade` | `pastel-cream` |
| `--text` | text on `--bg` | `room-linen` | `pastel-ink` |
| `--text-muted` | secondary on `--bg` | `room-text-muted` | `pastel-ink-muted` |
| `--ink` | text on `--surface` | `room-paneling-deep` | `pastel-ink` |
| `--ink-muted` | secondary on `--surface` | `room-ink-muted` | `pastel-ink-muted` |
| `--accent` | primary action fill | `room-lamp` | `pastel-orange` |
| `--accent-hover` | primary hover | `room-lamp-hover` | `#FF9C73` |
| `--on-accent` | text on accent | `room-linen` | `pastel-ink` |
| `--link` | links on `--surface` | `room-lamp` | `pastel-orange-deep` |
| `--highlight` | accent text on `--bg` | `room-lamp-glow` | `pastel-orange-deep` |
| `--focus` | focus ring on `--bg` | `room-lamp-glow` | `pastel-blue-deep` |
| `--focus-on-surface` | focus ring on cards | `room-paneling-deep` | `pastel-blue-deep` |
| `--rule` | borders, dividers | `room-plaid` | `#E9D9BC` |
| `--chip` / `--on-chip` | tags | `room-rug-oat` / `room-paneling-deep` | `pastel-mint` / `pastel-ink` |
| `--check-a` / `--check-b` | rug checker | `room-rug-oat` / `room-rug-sand` | `pastel-yellow` / `pastel-cream` |
| `--danger` | error text on surface | `room-lamp` | `pastel-orange-deep` |
| `--toy-projects` | section key | `room-oak` | `pastel-yellow` |
| `--toy-research` | section key | `room-chambray` | `pastel-mint` |
| `--toy-hackathons` | section key | `room-plaid-thread` | `pastel-blue` |
| `--toy-photos` | section key | `room-linen-shade` | `pastel-pink` |
| `--toy-contact` | section key | `room-lamp` | `pastel-orange` |
| `--toy-github` | section key | `room-brass` | `pastel-yellow` |
| `--toy-linkedin` | section key | `room-rug-sand` | `pastel-blue` |

Section keys mark which toy a section belongs to (a 6px edge on cards, a dot in nav). They never carry text, so they need no text contrast.

### Verified contrast (WCAG 2.x, computed 2026-12-02)

| Pair | Ratio | Result |
|---|---|---|
| Linen on paneling (body) | 11.96:1 | AA pass |
| Lamplit grey on paneling (muted) | 7.95:1 | AA pass |
| Plaid shadow ink on linen | 14.27:1 | AA pass |
| Ink muted on linen | 6.30:1 | AA pass |
| Linen on lamp red (button) | 5.43:1 | AA pass |
| Lamp red link on linen | 5.43:1 | AA pass |
| Lamplight amber on paneling | 7.84:1 | AA pass |
| Ink on oat / chambray / brass chips | 10.76 / 7.52 / 7.32 | AA pass |
| Pastel ink on cream | 12.53:1 | AA pass |
| Pastel ink muted on cream | 6.63:1 | AA pass |
| Pastel ink on orange / yellow / mint / pink | 5.88 / 9.47 / 10.19 / 9.14 | AA pass |
| Pastel ink on blue | 4.23:1 | **fail**: fill or large text only |
| Orange text on cream | 2.13:1 | **fail**: banned |
| White on orange | 2.32:1 | **fail**: banned |
| Orange-deep / blue-deep on cream | 4.90 / 5.42 | AA pass |

### Default theme: Lamplit Room. Why

1. **It is the room.** The 3D scene is lit and textured in these colors; the plain page and panels in the same palette make the 3D and 2D versions feel like one place.
2. **Credibility.** Navy, linen and lamp red read crafted and grown-up for recruiters and professors. Cream, orange and pastels read younger and sit close to the common generated-portfolio look.
3. **Contrast margin.** Every Room text pair passes with room to spare. Pastel needs two added text tones, and its blue can't carry text.
4. **Pastel still earns its place** as "Daylight": the same toys with the lamps off and the sun in. The switch is remembered (`localStorage: pf:theme`). First visits get the Room regardless of OS light/dark preference **[DECIDE]**.

### Theme scope in 3D [DECIDE]

Recommended: the theme switch re-skins every 2D surface (plain page, HUD, panels, dialogs) and changes the 3D **lighting mood** only: Room = sconces on, warm exposure; Daylight = sconces off, cooler window key, +0.5 EV. Baked materials and room colors stay the same because re-baking a second set of lightmaps doubles the texture budget. A full pastel room re-bake can come later if the budget allows.

### Named Rules

**The One Lamp Rule.** Lamp red (or pastel orange) fills at most one primary action per view. If two things are red, one of them is wrong.

**The Light-Not-Paint Rule.** Lamplight amber marks focus, hover and selection only. Nothing is permanently amber.

**The Fills-Not-Text Rule (Pastel).** Pastel role colors are surfaces with ink text on top. They are never the text color.

**The No-Wash Rule.** No gradient backgrounds, mesh blobs, glows or glass. Depth comes from bevel highlights, contact shadows and real material.

## Typography

**Display Font:** Young Serif (Room) / Fredoka (Pastel), with Georgia / system-ui fallbacks
**Body Font:** Nunito in both themes, with a system-ui fallback
**Label/Mono Font:** Nunito 700 for labels; JetBrains Mono for repo names, file paths and code

**Character:** Young Serif has the chunky, engraved weight of letters routed into a painted toy box: warm, solid, a little old-fashioned. Nunito's rounded terminals carry that softness into long reading without looking childish. In Daylight, Fredoka swaps in for display only; Nunito stays as body, so line lengths and layout don't shift when the theme changes. **[DECIDE]** Room display face.

All fonts are SIL Open Font License, self-hosted as WOFF2 subsets (Latin), `font-display: swap`, with the display face preloaded.

### Hierarchy
- **Display** (Young Serif 400 / Fredoka 600, `clamp(2.5rem, 4.5vw + 1rem, 4.25rem)`, 1.05): the name on the plain page and the loading screen. Once per page.
- **Headline** (same families, `clamp(1.75rem, 2vw + 1rem, 2.5rem)`, 1.15): section titles (Projects, Research, Hackathons…) and panel titles in 3D.
- **Title** (Nunito 800, 1.25rem, 1.3): card titles such as project names, roles and repo names in 2D lists.
- **Body** (Nunito 400, 1.0625rem, 1.6): all reading text, max 68ch. Bold is 700.
- **Label** (Nunito 700, 0.8125rem, 0.02em, sentence case): chips, dates, metadata, HUD buttons, toy name tags.
- **Mono** (JetBrains Mono 500, 0.875rem): repo and file names in the folder box, tech stack in the GitHub view only.

### Named Rules

**The Sentence-Case Rule.** No all-caps tracked labels and no small mono eyebrow labels. Labels are sentence case Nunito.

**The One-Display Rule.** The display size appears once per page. Section titles use Headline.

## Layout

### Plain version (2D)

- **Ground:** `--bg` with faint vertical beadboard grooves (a 1px `--bg-pattern` line every 48px at 35% opacity, desktop only). A 12px plaid band in the header (two-direction repeating stripes of `room-plaid`/`room-plaid-thread`; a pattern, not a wash).
- **Container:** 1120px max, 24px gutters (16px under 480px). Reading column 68ch.
- **First viewport (the 30-second skim):** name (Display); one line of role ("Computer Science student · ML research · full-stack products", final copy in CONTENT.md); three proof lines taken only from the resume (publication, hackathon wins, co-founded product); actions: **Open the toy room** (primary, shown only when 3D is supported) plus quiet links to Projects, Research, Contact, GitHub, LinkedIn. Everything above the fold at 1280×720 and at 390×844.
- **Section order (follows the owner's Oct–Dec sketch, mapped to toys):** At a glance → Projects (blocks) → Research (flasks) → Hackathons & game jam (controller) → Experience → Education & awards → Skills → Photos (prints) → GitHub (folder box) → Contact (mailbox) → About & interests → footer (LinkedIn, credits).
- **Sticky top bar:** brand name (left), section links (desktop) / horizontal scrolling chip row (mobile), theme switch. No hamburger. The plain version has no sound and no mute control.
- **Rhythm:** spacing scale 4px base. 96px between sections (64px mobile), 48px above a headline, 16px below.
- **Cards:** 1 column under 720px, 2 columns from 720px, 3 for project cards from 1024px.

### 3D experience

- **Scene:** a diorama corner of a small bedroom, two walls cut away. Back wall: plaid above, beadboard below, picture rail, two red sconces. Side wall: window with linen curtains. Floor: oak boards, checkerboard rug centered, toy box at the rug's back edge. Bed edge, mailbox and bridge track at the rug's left; folder box on the floor at right.
- **Camera:** fixed three-quarter view from about 1.3 m, looking down about 35°, FOV 35° (mild telephoto keeps toys chunky). Pointer parallax of ±2° only. No free orbit or zoom. Selecting a toy dollies the camera to frame it (0.7s ease-in-out), and Escape returns it.
- **HUD (DOM over canvas):** top-left "Quick version" link (always visible). Top-right theme switch and mute toggle. Bottom-center "Tidy up" (appears after the spill). First-visit hint above the box: "Click the toy box (or press Enter)", dismissed after first open.
- **Section panel:** desktop slides in from the right, 440px wide, `--surface` card, same components as the plain page. Tablet: bottom sheet at 60% height. The scene stays visible and dimmed by 25%.
- **Responsive:** under 768px wide, or on touch-only devices with low GPU tier, the plain version is the default with a "Try the toy room" link **[DECIDE]**.

## Elevation & Depth

**2D:** a hybrid of tonal layers and toy-like bevels. Surfaces are lit from above like the room. Each card has a 1px top inner highlight (the bevel catching lamplight), a 2px bottom inner shade, and a soft contact shadow. There are no floating glows.

### Shadow Vocabulary
- **Resting** (`box-shadow: inset 0 1px 0 rgb(255 255 255 / .35), inset 0 -2px 0 rgb(19 28 38 / .10), 0 6px 14px rgb(8 12 18 / .30)`): cards and buttons at rest on navy. Pastel uses `rgb(43 42 76 / .12)` for the outer shadow.
- **Lifted** (`… 0 10px 22px rgb(8 12 18 / .38)` with `translateY(-1px)`): hover/focus on cards and buttons.
- **Pressed** (`inset 0 2px 0 rgb(19 28 38 / .14)`, no outer shadow, `translateY(1px)`): active state.

**The Sit-On-The-Rug Rule.** Things rest on surfaces. Shadows sit under objects, never around them.

### 3D materials and lighting (Blender authoring targets)

Conventions for units, naming, origins, colliders and export go in ASSETS.md (Stage 2). This section sets how the world must look.

**Scale and proportion.** Model in meters at real-world size, then scale toys **×1.25** for the oversized toy feel. The room stays real size (about 3.2 × 3.0 m floor, 2.5 m walls). The rug is 2.0 × 1.5 m with 25 cm checks (8 × 6).

**Bevels.** Every hard edge is bevelled: width about 3% of the object's smallest dimension (a 5 cm block gets about 1.5 mm), 3 segments, profile 0.5, harden normals. No razor edges anywhere, including the room trim.

**Materials (Principled BSDF targets; textures from CC0 sources such as Poly Haven or ambientCG, credited):**

| Object | Base color | Roughness | Notes |
|---|---|---|---|
| Toy box body | painted cream `#E9E2D3` | 0.45 | eggshell paint, faint brush normal, engraved front lettering **[DECIDE: "TOYS" or "ELLISON"]**, plinth base and notched rim as in ToyBox.webp |
| Toy box lid | oak `#B98A57` grain | 0.55 | quarter-sawn oak, clearcoat 0.1, two brass lid stays |
| Building blocks | natural beech `#C9A274` grain | 0.55 | end grain darker, varied per block, engraved project initial on one face |
| Crocheted flasks | yarn colors from the palette (lamp red, chambray, oat, olive, plum) + white neck | 0.9 | stitch normal map, sheen 0.5, tiny stitched eyes and mouth (two dots and a curve), visible stitch rows |
| Controller | smoked translucent grey `#6E7378` | 0.3 | fake translucency (alpha 0.88 + darker inner shell), no real transmission; generic symmetric layout |
| Mailbox | cedar `#A0674A` with lighter streaks | 0.7 | shingled roof, hinged front door, felt-red flag `#C8322A` with sheen 0.4, brass pivot |
| Photo prints | photo satin, white border 6% | 0.35 | the event photo as texture, slightly curled (2–3° bend) |
| Toy bridge and track | painted plastic: navy `#2F4458`, rust trestles `#8E3B2E`, oat deck | 0.4 | generic wooden-style track pieces, no logos, simple engine shape with no face |
| Folder box | bamboo `#D2A86A` with fine strand grain | 0.5 | clear acrylic front (alpha 0.25, roughness 0.05), handle cut-out, chrome screws |
| Hanging folders | card stock in the six `folder-*` colors | 0.85 | white plastic tabs, matte |
| Rug | `--check-a`/`--check-b` wool | 0.95 | short pile normal, no sheen |
| Walls | plaid wallpaper (custom texture from the reference colors) over beadboard `#1E2B38` | 0.6 / 0.4 | satin paint on beadboard, grooves every 9 cm |

**Lighting rig.**
- Two sconces: warm 2700K point lights inside red shades (red bounce on the wall is required, as in the reference), plus emissive inner shade.
- Window key: cool 6000K area light at low intensity, so the evening feels lamplit.
- Ceiling globe fixture visible but off (Room theme).
- World: dim warm HDRI or a flat `#1A2230` world for bounce only.

**Baking.**
- Static room (walls, floor, rug, bed, trim, static set pieces) gets one baked **lightmap** (diffuse + indirect + AO, Cycles, 512 samples, denoised) into a second UV channel.
- Moving toys can't use baked light, so they get **baked AO only**, plus realtime shading from one matched warm directional light and an environment map rendered from the room's center.
- A single blob/contact shadow per dynamic toy (soft decal) replaces realtime shadows on tier 1.

**Color management.** Author in Blender with AgX. three.js renders with `AgXToneMapping` and sRGB output so the browser matches Blender renders. Exposure is set per theme (Room 1.0, Daylight 1.4).

## Shapes

- **Gently bevelled, not bubbly.** Radii: `sm` 6px (chips, inputs), `md` 12px (buttons, cards), `lg` 20px (panels, dialogs), `pill` for chips only. Radii sit closer to a routed wood edge than a pill-shaped app.
- **Index cards:** content cards carry a 6px section-key edge on the left (the toy's color), like a colored folder tab.
- **Checker and grooves** are the only patterns: checker for loading progress and one divider per page, grooves for the page ground.
- **Toy glyphs:** each section gets a small illustration rendered from the final Blender toy (orthographic, 96px, transparent WebP), not an icon set. Until the models exist, a simple placeholder silhouette stands in. No emoji anywhere.

## Components

### Buttons
- **Shape:** gently rounded (`md`, 12px), min height 44px, padding 12px 20px, Nunito 800 1rem.
- **Primary:** `--accent` fill, `--on-accent` text, Resting shadow. One per view (One Lamp Rule).
- **Hover / Focus:** Lifted shadow, `--accent-hover`; focus ring 3px `--focus`, offset 2px, always visible on keyboard focus (`:focus-visible`).
- **Active:** Pressed state, 80ms.
- **Secondary:** transparent with 2px `--rule` border, `--text`; on cards use `--ink` and `--focus-on-surface`.
- **Quiet link:** underlined 1px, offset 3px, `--link` on surfaces / `--highlight` on ground.

### Chips (tech stack, dates)
- `--chip` fill, `--on-chip` text, `pill` radius, Label type, 4px 10px. Static, never interactive.

### Cards / Index cards
- `--surface`, `--ink`, `md` radius, Resting shadow, 24px padding (16px mobile), 6px section-key edge.
- Project card: title, one-line summary, stack chips, 2–3 bullets max, links ("Code", "Demo"; each leaving link goes through the leave dialog).

### Inputs (contact letter)
- The letter is a `--surface` sheet with faint ruled lines (1px `--rule` every 32px, 30% opacity). Fields are borderless wells (`--surface-pressed`, `sm` radius), labels above in Label type.
- Focus: 2px `--focus-on-surface` ring. Error: `--danger` text below the field with a text prefix ("Error:"), never color alone.

### Navigation
- Plain page sticky bar as in Layout. Current section gets a 3px `--accent` underline and `aria-current="true"`.

### Theme switch and mute toggle (HUD)
- **Theme switch:** a two-option segmented control, "Lamplit" / "Daylight", `aria-pressed` on each, persisted. Optional flourish: a tiny pull-chain illustration; the click sound is a light chain tick when sound is on.
- **Mute toggle:** a button with a drawn speaker glyph and visible text ("Sound on" / "Sound off"), `aria-pressed`, persisted (`localStorage: pf:muted`). Visible from the first frame, before audio is unlocked. Default: sound on, but nothing plays until the first click.

### Leave dialog (GitHub, LinkedIn, any external link)
- Native `<dialog>`, `lg` radius, `--surface`. Title: "Open Ellison's GitHub?" (adapted per destination). Body shows the full destination URL in Mono and "Opens in a new tab. The room will wait for you."
- Actions: **Open in new tab** (primary) and **Stay here**. Escape = stay. Focus starts on "Stay here", so Enter can't leave by accident.
- Opens with `window.open(url, '_blank', 'noopener,noreferrer')` from the confirm click (user gesture). No iframes, ever.
- Without JS (plain page), external links are ordinary `<a target="_blank" rel="noopener noreferrer">` with a visible "(opens in new tab)" hint. Crawlers see real links.

### Loading screen
- `--bg` ground; the checkerboard rug (8 × 6 squares) fills square by square with real loader progress (each square ≈ 2%), plus the percentage in text: "Unpacking the toy box… 42%". No fake progress.
- "Skip to quick version" is visible from the first frame. After 8 seconds a second line offers it again: "Taking a while. The quick version has everything."

### Signature component: the toy-by-toy spec

Shared rules for all toys:
- **States:** idle → hover/focus (lamplight outline, 2px screen-space; name tag appears; hover sound) → active (section opens) → returned (inside box).
- **Keyboard:** each toy is an entry in a roving-tabindex toy list (arrow keys move, Enter/Space opens, Escape closes and returns focus to the toy). Focus plays the hover sound and shows the name tag.
- **Touch:** `pointerdown` plays the hover sound, `pointerup` opens. A press-and-hold over 300ms starts a drag.
- **Drag:** pointer movement over 6px turns a click into a drag. The toy becomes kinematic, follows the pointer on a plane 15 cm above the rug, and is thrown on release (velocity clamped to 3 m/s). Dropping it over the box opening (the rim glows lamplight while hovering) puts it away.
- **Put back:** drag into the box, use the "Put it back" button in the toy's panel, or **Tidy up** (all toys arc back one by one, 120ms apart, each with a soft wood thunk). When the last toy is in, the lid closes with a slower creak and a soft thud.
- **Reduced motion:** no spill, no throws, no camera dolly. Toys appear already arranged on the rug (a hand-placed "settled" layout), the lid is simply open, panels fade in over 150ms, and Tidy up removes toys with a short fade.

#### 1. Toy box: entry and hub
- **Reference:** ToyBox.webp: cream painted body, engraved serif lettering, oak lid with stays, plinth base, notched rim.
- **Idle (closed):** sits at the back of the rug, lid closed; a very slow 0.5% scale "breath" in the name-tag hint only (not the box). Hover: lid lifts 2° and settles; sound: a tiny lid rattle.
- **Click:** lid swings open 0°→105° over 600ms with ease-out and a 3° overshoot; the **creak** starts on the same frame and matches the swing length. At 250ms, dynamic toys spawn just inside the rim and get an upward and forward impulse (seeded per visit, so spills vary but stay in bounds). Toys settle in ≤3s; anything still moving at 3s is put to sleep.
- **Bounds:** invisible soft walls around the rug and set pieces keep toys in frame. After settling, any toy fully hidden behind a set piece is nudged 10 cm into view.
- **About plate [DECIDE]:** a brass name plate inside the open lid opens **About & interests, Experience, Education & awards, Skills** (these have no toy of their own).
- **Physics:** static compound collider (floor, four walls, rim); lid is kinematic and animated, not simulated.

#### 2. Building blocks: project headlines
- **Reference:** BuildingBlocks.webp, natural beech: cubes, bricks, arches, triangles, cylinders.
- **Count:** one block per headline project (4–6), each a different shape, the project's initial engraved on one face.
- **Hover/focus/tap:** **blocky wood clunk**, two hardwood blocks knocked, 80–150ms, 4 round-robin variants, ±5% pitch.
- **Click:** opens Projects with that project's card expanded first.
- **Physics:** dynamic; colliders are cuboid, cylinder or convex hull (triangle prism, arch as 2 cuboids); density 0.65 g/cm³; friction 0.6 (0.85 on rug); restitution 0.15.

#### 3. Crocheted flasks: research
- **Reference:** FlaskToys.jpg: Erlenmeyer-shaped amigurumi, colored bulb, white neck, stitched face.
- **Count:** one flask per research item (the GraphTCR-Mamba paper, the GenTensor Lab role, and optionally one per benchmark pipeline story; exact list in CONTENT.md).
- **Hover/focus/tap:** **cute bubbly sound**, a soft bubble "blup" with a short glug tail, 150–250ms, 4 variants, ±8% pitch. Quieter than the blocks.
- **Click:** opens Research. A tiny squash (95% height for 120ms) on click.
- **Physics:** dynamic; compound collider (sphere for bulb, capsule for neck); light (≈30 g); restitution 0.05; linear damping 0.6, angular damping 0.8, so it flops instead of bouncing. Collisions are nearly silent (soft yarn thump).

#### 4. Controller: hackathons and game jam
- **Reference:** GamecubeController.jpg, for **material only** (smoked translucent plastic). The shape must be generic: symmetric two-grip body, two identical round thumbsticks, a plus-shaped d-pad, four identical round face buttons with no letters or colors, two shoulder buttons. No asymmetric button cluster, no kidney buttons, no yellow stick, no logo.
- **Hover/focus/tap:** **soft plastic click**, a single button press, 50–90ms, 3 variants, mixed 6 dB under the blocks.
- **Click:** one face button depresses (60ms); opens Hackathons & game jam.
- **Physics:** dynamic; 2-piece convex hull; ≈200 g; friction 0.5; restitution 0.2. Hard-plastic collision tier.

#### 5. Mailbox with red flag: contact letter
- **Reference:** Mailbox.jpg: cedar box with shingle roof, red felt flag on a pivot, on a short post.
- **Placement:** static set piece on the rug's front-left corner. Not spilled; doesn't go back in the box **[DECIDE]**.
- **Hover/focus/tap:** a light wooden tap on the door, 60ms.
- **Click:** the hinged **front door swings open** (0°→95°, 550ms) with a **creak synchronized** to it (sample trimmed so its onset is at 0ms and its length matches the swing). A letter slides out (300ms) and the camera frames it. Copy on the letter: "Would you like to send a note to the owner of this lovely home? Short and sweet." Fields: name, email, message (max 1,000 characters), hidden honeypot.
- **Send:** "Seal & send" (primary). On success the letter folds into an envelope (400ms), slides into the box, the door closes (creak, shorter), and the **flag raises** 0°→90° with a felt-on-wood clack: mail is out. Text confirms: "Your letter is in the mailbox. Ellison will reply by email." On error the letter stays open with the message and nothing is lost. Rate-limit message: "The mailbox is full for now. Try again in a few minutes."
- **Physics:** static; door and flag are animated, not simulated.

#### 6. Photo prints pile: event photos
- **Reference:** PhotoPrints.webp: white-bordered prints scattered on wood.
- **Placement:** a stack of 5–8 prints spills as one compound body and fans out slightly on landing.
- **Hover/focus/tap:** **subtle paper shuffle**, 200–300ms, 3 variants, quiet.
- **Click:** opens the gallery, a 2D lightbox over the dimmed scene. Prints are laid out at ±2° rotation (0° in reduced motion) with captions (event, month and year). Arrow keys move, Escape closes, each image has written alt text. Opening plays a fan-out sound.
- **Images:** EXIF and GPS stripped at import (three source photos currently carry GPS). 1600px long edge, AVIF + JPEG fallback, ≤180 KB each. Only photos where everyone shown is comfortable being online **[DECIDE]**.
- **Physics:** dynamic thin cuboid; ≈50 g; friction 0.9; restitution 0; paper collision tier (soft slap).

#### 7. Toy bridge: LinkedIn
- **Reference:** ToyBridges set, **shape language only**: elevated track on rust trestles, a tunnel hill. No Thomas characters, faces, logos or set-specific pieces.
- **Placement:** static set piece: a short elevated track that crosses the rug's left edge and runs off the diorama, with a simple faceless toy engine parked on it.
- **Hover/focus/tap:** wooden track click-clack (two quick ticks), 120ms.
- **Click:** the engine starts rolling onto the bridge (soft chug loop) while the leave dialog opens ("Ride over to LinkedIn?"). **Confirm:** the new tab opens immediately (inside the click gesture) and the engine drives off the edge with a short toot. **Stay:** the engine rolls back and parks.
- **Physics:** static; engine is animated along a spline.

#### 8. Bamboo hanging-folder box: GitHub
- **Reference:** Folder_Storage.jpg: bamboo sides with handle cut-outs, clear acrylic front, colored hanging folders, white tabs.
- **Meaning:** box = the GitHub account; each hanging folder = a public repo; tabs sticking out of a folder = that repo's directories; papers inside = the repo's files.
- **Placement:** static set piece on the floor right of the rug. Up to 12 folders, cycling the six `folder-*` colors, with repo names printed on the tabs.
- **Hover/focus/tap:** paper rustle plus a light tab flick, 150ms.
- **Click (box):** camera frames the box front. Tabs become focusable (arrow keys move across repos), and each tab's label shows the repo name in Mono.
- **Drill-in:** see "Folder box data model and interaction" below.
- **Physics:** static; folders animate.

### Folder box data model and interaction

**Source and freshness.** Real data, public only, fetched at **build time** and cached. ARCHITECTURE.md (Stage 2) will specify this. Proposal:

1. A build script calls the GitHub REST API for `ellitellicity-commits`: `GET /users/{u}` (account), `GET /users/{u}/repos?type=owner&sort=pushed` (repos), and per included repo `GET /repos/{o}/{r}` (default branch), `GET /repos/{o}/{r}/git/trees/{branch}?recursive=1` (tree), `GET /repos/{o}/{r}/languages`, `GET /repos/{o}/{r}/readme` (excerpt).
2. Output is written to a generated JSON file the 3D scene and plain page both read. A committed snapshot is the fallback when the API is unreachable or rate-limited (60 requests/hour unauthenticated; an optional read-only `GITHUB_TOKEN` raises it).
3. Refreshed on every deploy, and optionally by a scheduled redeploy (weekly) so the box stays current without client-side API calls.
4. Never fetched from the visitor's browser: no rate limits, no token exposure, works offline once loaded.

**Inclusion rules.** Public, non-fork, non-archived repos only. Private repos never appear (the token, if any, has public read only). A curated order from the content file comes first ("featured"), then the rest by last push. The profile README repo is excluded by default **[DECIDE]**. Max 12 folders.

**Shape** (TypeScript, illustrative):

```ts
type GitHubBox = {
  account: { login: string; profileUrl: string; publicRepoCount: number };
  fetchedAt: string;                 // ISO date, shown as "Updated Dec 2026"
  folders: RepoFolder[];             // ≤ 12, featured first
};

type RepoFolder = {
  name: string; url: string; description: string | null;
  color: 'slate' | 'olive' | 'blush' | 'terracotta' | 'steel' | 'plum';
  defaultBranch: string; pushedAt: string; stars: number;
  languages: { name: string; share: number }[];   // top 3
  readmeExcerpt: string | null;      // plain text, ≤ 280 chars, markdown stripped
  tabs: DirTab[];                    // top-level directories, ≤ 24
  papers: FilePaper[];               // top-level files, ≤ 40
  truncated: boolean;                // true if limits cut anything
};

type DirTab = {
  name: string; path: string; url: string;
  tabs: DirTab[];                    // depth limit 3 levels total
  papers: FilePaper[];
  truncated: boolean;
};

type FilePaper = { name: string; path: string; url: string; size: number; ext: string };
```

**Safety filters at build:** drop any path matching `.env*`, `*.pem`, `*.key`, `id_*`, `*secret*` even if public (defense in depth). File contents are never fetched or shown, only names, sizes and links. README text is stripped to plain text and rendered as text, never as HTML.

**Drilling in (3D):**
1. **Box:** click frames the box; arrow keys or hover move along tabs.
2. **Folder (repo):** select → the folder lifts 15 cm out of the box (400ms, paper slide sound) and opens toward the camera. Its front shows repo name, description, languages and the README excerpt. Its **tabs** (directories) stick up along the top edge; its **papers** (top-level files) fan inside.
3. **Tab (directory):** select → that directory's contents slide forward as a new set of papers and sub-tabs. A breadcrumb in the panel shows `ellitellicity-commits / repo / dir / subdir`.
4. **Paper (file):** select → a small card with name, path, size and **View on GitHub**.
5. **Leaving:** "Open repo on GitHub" and "View on GitHub" both go through the leave dialog to a new tab.
6. **Back:** Escape or the breadcrumb goes up one level. At the top, the folder drops back into the box (soft thump).

**2D equivalent:** a GitHub section listing the folders as cards. Each expands into a nested `<details>` tree of directories and files with real links (crawlable, keyboard-native), plus "Updated <date>" from `fetchedAt`.

### Sound system

- **Unlock:** no audio context, no audio download, nothing plays until the first user gesture (click, tap or key press). The mute toggle is visible before that.
- **Buses and defaults:** master 0.7; UI/hover bus 0.5; collisions 0.6; mechanisms (lid, doors, train) 0.8. One global volume slider in the HUD popover beside mute.
- **Voice cap:** at most 12 simultaneous voices total and 6 collision voices; when full, the quietest or oldest voice is cut.
- **Hover throttle:** the same toy re-triggers no sooner than 350ms; across all toys at most 4 hover sounds per second. Focus from keyboard follows the same rules.
- **Collisions (material and impact speed):** each collider carries a material tag: `wood`, `yarn`, `hardPlastic`, `paper`, `rug`, `boxInterior`. On contact start, take the relative normal speed *v*:
  - below 0.25 m/s: silent;
  - gain = clamp((v − 0.25) / 2.25, 0, 1)^0.8 × the pair's gain;
  - sample tier soft / medium / hard at v < 0.8 / < 1.8 / ≥ 1.8 m/s;
  - pitch ±6% random, +4% for bodies under 50 g;
  - per-body cooldown 60ms.
  - Pair table (louder material wins the sample, gains multiply): wood–wood knock 1.0, wood–rug muffled thud 0.6, wood–boxInterior hollow knock 0.9, hardPlastic–any clack 0.7, paper–any slap 0.3, yarn–any soft thump 0.15.
- **Formats:** Opus in WebM with an AAC `.m4a` fallback, mono, 44.1 kHz, peaks at −3 dBFS, loudness normalized across a family so variants match. Hover and collision sounds go in one sprite; mechanisms are separate files.
- **Sources (CC0 first):** Kenney audio packs (Impact Sounds, Interface Sounds, UI Audio; CC0), Freesound.org filtered to **CC0 license only**, OpenGameArt CC0 filter, and the owner's own recordings (knocking real blocks, shuffling prints). Every file is listed on the credits page with source URL and license even when CC0. Avoid "royalty-free" packs with custom licenses unless the license is saved in the repo.
- **Visibility:** audio suspends when the tab is hidden and resumes on return.
- **Never sound-only:** every sound pairs with a visual change.

### Physics system

- Engine: Rapier (via @react-three/rapier, subject to Stage 2). Units meters, gravity −9.81, fixed 60 Hz step, auto-sleep on.
- Dynamic body budget: ≤ 16 (expected about 12: 4–6 blocks, 2–3 flasks, 1 controller, 1 photo stack).
- Colliders are simple shapes authored separately in Blender (cuboid, ball, capsule, cylinder, convex hull ≤ 32 vertices). Never trimesh for dynamic bodies.
- Spill and settle cap at 3s. After that all dynamic bodies sleep, and physics stops ticking until the next interaction.
- Tier 1 GPUs keep physics but use a 30 Hz step with interpolation.

## Do's and Don'ts

### Do:
- **Do** keep the plain version one click away from every screen, including the loading screen.
- **Do** use `room-lamp` / `pastel-orange` for one primary action per view only.
- **Do** bevel every edge in Blender (about 3% of the smallest dimension, 3 segments) and scale toys ×1.25.
- **Do** match every moving mechanism to a sound that starts on the same frame and lasts the same length.
- **Do** scale collision sound by material and impact speed, with throttles and a voice cap.
- **Do** ask before leaving and open external links in a new tab with `noopener,noreferrer`.
- **Do** freeze rendering and suspend audio while the tab is hidden; the room waits exactly as left.
- **Do** strip EXIF and GPS from every photo before it enters the repo.
- **Do** credit every model, texture, sound and font on the credits page, CC0 included.
- **Do** mark any fact not traceable to the resume PDF or GitHub as unverified until the owner confirms it.

### Don't:
- **Don't** use gradient washes, mesh blobs, glassmorphism, neon glows or emoji.
- **Don't** use orange or blue pastel as text color, or white on orange.
- **Don't** reproduce brand marks: no Thomas & Friends, Nintendo/GameCube, maker, retailer or platform logos, including GitHub and LinkedIn logos. Use their names as text.
- **Don't** copy the GameCube's asymmetric face-button layout or yellow C-stick; the controller is generic.
- **Don't** display a phone number or email address anywhere, including structured data and page metadata.
- **Don't** embed external sites in iframes.
- **Don't** play any sound before the first click, autoplay music, or loop ambience by default.
- **Don't** hide content inside the 3D room that isn't also in the plain version.
- **Don't** use all-caps tracked labels or small mono eyebrows.
- **Don't** use realtime shadows or real transmission on tier 1 devices.
- **Don't** invent metrics, awards, testimonials or employers.

## Accessibility

- **Target:** WCAG 2.2 AA across both versions. Contrast table above; any new pair must be computed before use.
- **Skip link:** the first focusable element on every 3D page is "Skip to quick version", visible on focus, linking to the plain version.
- **Keyboard map (3D):** Tab: skip link → HUD (quick version, theme, mute) → toy box → toy list (one tab stop, arrow keys inside) → Tidy up. Enter/Space activates; Escape closes a panel or dialog and returns focus to the toy that opened it.
- **Screen readers:** a visually hidden DOM list mirrors the toys (`role="list"`, each a button with name and section, e.g. "Building blocks, Projects, 5 projects"). Opening a toy moves focus to the panel heading. A polite live region announces state ("Toy box open. 9 toys on the rug.", "All toys put away.").
- **Reduced motion** (`prefers-reduced-motion: reduce`): spill skipped (settled layout shown), no throws, no camera dolly, no lid swing (lid simply open), panels fade 150ms, gallery prints unrotated. Sound still works after the first click.
- **No sound dependency:** every audio cue has a visual counterpart; the plain version is silent.
- **Touch targets:** at least 44 × 44 px for every 2D control; toy hit areas are at least 44 px on screen (enlarged invisible hit volumes where needed).
- **Text:** works at 200% zoom and with user font-size changes; no text baked into images, except the toy engravings, which are always duplicated in DOM labels.
- **Images:** every photo has written alt text; decorative toy glyphs have empty alt.
- **Motion safety:** camera moves under 0.8s, no rotation over 15°, no flashing.

## Performance Budget

| Item | Budget |
|---|---|
| Each GLB (Draco or Meshopt, KTX2 textures) | ≤ 500 KB |
| Whole 3D scene assets (GLBs + textures + lightmap + audio) | ≤ 5 MB |
| Room lightmap | one 2048² KTX2 (UASTC normals / ETC1S color), ≤ 1.2 MB |
| Toy textures | ≤ 1024² (toy box), ≤ 512² (all other toys) |
| Audio total | ≤ 800 KB |
| Triangles on screen | ≤ 150k |
| Draw calls | ≤ 80 (merge static room meshes) |
| Plain version: HTML + CSS + JS | ≤ 60 KB JS gzipped, LCP ≤ 2.0s on a mid-range phone over 4G |
| 3D JS chunk (three, r3f, rapier wasm) | lazy-loaded only after the 3D decision, about 1.2 MB gz, never on the plain path |

- **GPU tier detection** (e.g. `detect-gpu`) before downloading 3D assets:
  - **No WebGL2, tier 0, Save-Data on, or `deviceMemory` ≤ 2:** plain version, with a "Try the toy room anyway" link.
  - **Tier 1:** DPR 1, no realtime shadows (blob shadows), 30 Hz physics, no post-processing.
  - **Tier 2:** DPR ≤ 1.5. **Tier 3:** DPR ≤ 2.
- **Runtime guard:** if average frame rate stays under 45 fps for 3s, step down one tier automatically (drei `PerformanceMonitor`) and say so in a small HUD note.
- **Idle cost:** render on demand once physics sleeps and nothing animates; pause entirely when the tab is hidden.
- **Loading screen** shows real progress (see Components) and the quick-version link.

## Honesty, Privacy and Credits

- **Facts:** only from `content/Ellison_Naz_Resume_NEW.pdf` and public GitHub. CONTENT.md tags every claim with its source; anything else is marked `[UNVERIFIED]` and hidden in production builds until confirmed.
- **Wording:** keep the resume's exact claims, e.g. "Accepted for poster presentation at the Pacific Symposium on Biocomputing (PSB 2027)", "Gold Sponsor Challenge Winner (Project: RetainIQ)", "Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table)". No inflation.
- **Personal data:** no phone number anywhere; no email address displayed (contact form only); the resume PDF is not served by the site and is not committed.
- **Photos:** EXIF and GPS stripped; people shown must be comfortable being online.
- **Brands:** no logos or trade dress from the reference products (Thomas & Friends, GameCube, AJB Joinery, Stanley, etc.). References inform material and form only.
- **Credits page** (`/credits`): every model, texture, HDRI, sound, font and library with author, source URL and license, plus a line that the toys are original models made in Blender.

## Open Decisions [DECIDE]

1. **Default theme:** Lamplit Room as default for everyone, ignoring OS light/dark preference. (Alternative: map OS light mode to Daylight.)
2. **Theme scope in 3D:** 2D surfaces plus lighting mood only (recommended) vs. a fully re-baked pastel room.
3. **Room display font:** Young Serif + Nunito (body shared with Pastel) + JetBrains Mono.
4. **Pastel derived tones:** add `pastel-orange-deep` `#B8461C` and `pastel-blue-deep` `#2F5FC4` for text and focus; blue is fill or large-text only.
5. **About / Experience / Education / Skills in 3D:** brass name plate inside the toy box lid, and the box front engraved "ELLISON" instead of "TOYS".
6. **Set pieces vs. spilled toys:** mailbox, bridge and folder box are fixed in the room. Blocks, flasks, controller and the photo stack spill and go back in the box.
7. **One block per project and one flask per research item** (exact lists in CONTENT.md, Stage 2).
8. **GitHub inclusion:** exclude the profile README repo (`ellitellicity-commits`); featured order set by you.
9. **Phones:** under 768px wide, the plain version is the default with a "Try the toy room" link.
10. **Photos:** confirm which event photos may go online (everyone pictured is comfortable with it).
11. **North Star name:** "The Lamplit Toy Box".
