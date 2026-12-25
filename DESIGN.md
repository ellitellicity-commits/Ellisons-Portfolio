---
name: Portfolio Forge
description: Ellison Naz's portfolio as a house the visitor is welcomed into, a lamplit bedroom where a wooden toy box spills toys that open each section, all of it modelled in Blender: rendered as stills for the 2D house first and viewed live as a 3D room second, with a plain view for a 30-second skim.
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
  rr-obsidian: "#0B0914"
  rr-indigo: "#1B158F"
  rr-text: "#F4F3FA"
  rr-text-2: "#BFBBD3"
  rr-gold: "#FFC83D"
  rr-gold-text: "#F2C46B"
  rr-sail-amber: "#F7C13A"
  rr-sail-orange: "#FE902E"
  rr-sail-pink: "#F74B71"
  rr-sail-magenta: "#D029AA"
  rr-sail-purple: "#7F2EE2"
  rr-sail-indigo: "#4A40DF"
  rr-sail-deep: "#322BB5"
  sticker-border: "#FFFFFF"
  sign-panel: "#2F3A45"
  sign-text: "#FFFFFF"
  sign-green: "#7CC644"
  sign-arrow: "#1F2A33"
  brick-red: "#B8463A"
  brick-mustard: "#D9A43A"
  brick-chambray: "#6E93AE"
  brick-olive: "#7A8450"
  brick-cream: "#E9E2D3"
  brick-navy: "#2F4458"
  brick-charcoal: "#3A3F45"
typography:
  display:
    fontFamily: "Bagel Fat One, Nunito, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 4.5vw + 1rem, 4.25rem)"
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Bagel Fat One, Nunito, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 2vw + 1rem, 2.5rem)"
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: "0.01em"
  title:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.3
  pastel-title:
    fontFamily: "Fredoka, Nunito, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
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

## The principle: the visitor is welcomed into a house

**Neither version is a regular webpage.** Whoever arrives is welcomed into a house: Ellison's bedroom, with a toy box on the rug, a shelf, a desk, a mailbox and a folder box. Every view of the site is a way of being in that house, or of reading what is in it.

| View | What it is | Who it is for | Build order |
|---|---|---|---|
| **2D house** | the **same house** as still renders from the Blender scene, shown as a flat room: toy box, rug, shelf, desk, mailbox, bridge, folder box, the same toys, the same sounds, the same sections. Click the toy box and the toys spill onto the rug. **It is not a standard scrolling page.** | everyone by default, on any device that can show a picture | **first** |
| **Plain view** (hidden, [#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)) | the real HTML under the house: every section as headings, text and links. **Not a view visitors choose**: there is no toggle to it | search engines, link previews, screen readers (through the house's own DOM), and anyone without JavaScript or whose house fails to load | **alongside** the 2D house, as the HTML it is drawn over |
| **3D room** | the house built in Blender: a corner bedroom diorama. Click the toy box and the toys spill onto the rug with real physics | visitors on capable laptops, desktops and tablets who choose it; never phones | **second** |

- **Only two views are visible: the 2D house and the 3D room** (owner decision, [#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40), 2026-12-04). There is no "Plain view" toggle. The plain HTML stays underneath, hidden whenever the house is showing; it appears only without JavaScript, to crawlers and reader modes, or when the house fails to load. **"Skip to all sections"** is the first focusable element of both house views: it opens the nameplate index, a list of links to every section.
- **One content file, real HTML underneath.** All three views read the same content file. The page is served as real, crawlable HTML (headings, paragraphs, lists, links): the plain view *is* that HTML, and the 2D house and the 3D room are layers drawn over it that open the same sections as panels. No section exists in one view and not the others.
- **Same house, same objects.** The 2D house is rendered from the same Blender models, floor plan, materials and colors as the 3D room, so moving between them feels like the same place lit differently, not two different sites.

Companion docs: [PRODUCT.md](PRODUCT.md) (who it is for and why), [REFERENCES.md](REFERENCES.md) (every reference image and its job), [assets/brand/README.md](assets/brand/README.md) (Runonrise logo files), [docs/content-notes.md](docs/content-notes.md) (owner-approved copy: About intro, Interests, photos). Stage 2: [ARCHITECTURE.md](ARCHITECTURE.md) (stack, Blender pipeline, views, systems, build order), [ASSETS.md](ASSETS.md) (every asset, Blender rules, sounds, photos), [CONTENT.md](CONTENT.md) (the content file), [ENV.md](ENV.md) (environment variables), [CLAUDE.md](CLAUDE.md) (rules for Claude Code sessions). Status: **approved in Stage 1 (PR #2); amended in Stage 2 so that Blender is the source of truth for all art, including the 2D house, with the Stage 2 decisions folded in**. Decisions from issues #3 to #13 and #15, and the loading screen brief, are folded in; what is still open is in [Open questions](#open-questions).

## Overview

**Creative North Star: "The Lamplit Toy Box"**

It's evening in a small bedroom, shown as a corner diorama: two walls, a floor, a window, a door. Navy plaid wallpaper runs above deep navy beadboard. Two red-shaded sconces throw warm light, cream linen curtains hang at the window, and the front door is shut. An oat-and-sand checkerboard rug covers the wooden floor, messy with loose bricks and small toys, and a cream toy box engraved "Ellison's Toys" waits at its back edge. A floating wooden shelf holds four trophies; a desk holds stacks of paper. The visitor opens the box with a creak and the portfolio spills out as toys: wooden blocks for projects, crocheted flasks for research, a controller for hackathons, a pile of photo prints. A mailbox takes letters, a toy train runs a lap of its track for LinkedIn, and a bamboo folder box holds the GitHub repos. Everything is handled, heard and put away again. The room should feel like a place someone made by hand, by an engineer who sweats the details.

The world is **realistic materials with a Blender toy feel**: real wood grain, yarn, paper and plastic, but every edge softly bevelled, proportions slightly oversized, lighting warm and baked. **Every object is modelled in Blender for this project, including the room itself. Nothing is a stock model.** It is **playful in behavior, grown-up in palette**. The fun comes from physics, sound, puffy lettering and small mechanisms (a hinge, a flag, a folder lifting out of a box), never from cartoon styling, confetti, emoji or saturated candy color. The 2D house is the same room as still renders from the Blender scene, with the same objects in the same places, the same toys spilling and the same sounds. The plain view is the house's contents laid out for reading: navy paneling as the ground, linen index cards for content, puffy headings, lamp red for the single most important action.

### Principles

0. **Welcome them into a house.** No visible view is a regular webpage. The plain HTML underneath exists for crawlers, link previews, no-JavaScript visitors and the failure fallback, so the content is never trapped in the house ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)). See [the principle](#the-principle-the-visitor-is-welcomed-into-a-house).
1. **Thirty-second rule.** In the 2D house, name, role and the About intro are on the wall sign and welcome note in the first view, and **All sections** (top bar, always visible) opens the nameplate index: every section one click away as a text link, with no spill, sound or 3D required. The house is an invitation, not a gate.
2. **Every toy is a real mechanism.** Lids hinge, doors creak in time, flags pivot, folders lift. If something moves, it moves the way the physical object would.
3. **Sound is material.** Every sound comes from a material meeting another (wood, yarn, plastic, paper, brick, rug), scaled by how hard it happened. Sound is never decoration and never required.
4. **One content truth.** All three views read the same content file and sit on the same real HTML; the 2D house panels, the 3D room panels and the plain view use the same text components.
5. **Clickable things win.** Decoration (props, the toy pile) is smaller, quieter and less saturated than anything clickable, keeps clear of it, and never reacts to hover.
6. **Credible over cute.** If a choice makes it feel younger without making it feel more crafted, don't do it.
7. **Leave gently, wait patiently.** Leaving asks first ("Leave the site?") and opens a new tab; the room freezes while the visitor is away and is exactly as they left it, except that a leave transition undoes itself (the fade lifts, the folder drops back, the engine is parked) so they come back to a calm room.

**Key Characteristics:**
- Deep navy field with warm lamplight and linen surfaces; lamp red used rarely and deliberately.
- An original Blender diorama: soft-bevelled, slightly oversized wooden, textile and plastic toys under baked warm light.
- A messy rug of loose bricks and small toys with clear space around every clickable toy.
- Puffy 3D-looking headings with small per-letter bounces; calm, readable body text.
- Physics and material-aware sound as the primary delight. Small reactions on every object, and a little quiet ambient motion within the [Ambient Motion Rule](#motion-and-reaction-details-owner-2026-12-10) (owner, 2026-12-10; this replaces "no ornamental motion").
- A 2D house rendered from the same Blender room, and a plain view that reads like index cards pinned on paneling.
- Skills as stickers on the GitHub folders, plus a sticker-covered laptop for coursework and extras.
- Two themes through one token set: Lamplit Room (default) and Daylight Pastel, plus a scoped Runonrise theme for the hero folder.

## Colors

The palette is sampled from `References/Bedroom.jpg`: navy paneling and plaid, red lamp shades with brass, cream linen curtains, an oat/sand checkerboard rug, oak and walnut wood. A second theme, Daylight Pastel, uses the owner's specified pastel set. Both themes map to the same semantic CSS variables, so components never name a raw color.

Source sampling note: the photo is exposed for daylight, so raw samples read dark (paneling sampled `#334247`, lamp shade `#B70B07`, rug `#91806C` in shade). Values above keep each material's hue and set lightness for screen use and contrast.

### Theme A: Lamplit Room (recommended default)

**Strategy: Committed.** Navy paneling owns most of every screen. Linen carries reading surfaces. Lamp red is the one action color.

#### Primary
- **Lamp-Shade Red** (`room-lamp`): primary action fill (the single most important button per view: "Open the toy box", "Seal & send"), active nav marker, and links on linen. Never a background field. Hover uses `room-lamp-hover`.
- **Lamplight Amber** (`room-lamp-glow`): focus rings on navy, the 3D hover/focus outline, the box drop-zone rim, and accent text on navy (7.84:1). It is light, not paint: it appears where something is lit or selected.

#### Secondary
- **Brass Fitting** (`room-brass`): small metal details such as sconce arms, the mailbox flag pivot, the nameplate, trophies, chip borders. Never text.
- **Chambray** (`room-chambray`): the duvet blue; secondary chip fills and research-section accents.

#### Tertiary
- **Rug Oat / Rug Sand** (`room-rug-oat`, `room-rug-sand`): the checkerboard; tech-stack chips, section dividers.
- **Oak / Walnut** (`room-oak`, `room-walnut`): wood accents (toy box lid, shelf, desk, bed frame); 2D only for small rules and illustration.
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
- **Derived text tones** (confirmed, [#11](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/11)): `pastel-orange-deep` (4.90:1 on cream) for links and `pastel-blue-deep` (5.42:1) for focus rings and secondary links. The owner's palette has no text-safe accent, so these two are added.

### Scoped theme: Runonrise (hero folder only)

The Runonrise hero folder (see the folder box) carries its own small theme, taken from the Runonrise app icons (`Runonrise_AppIcons.pdf`, decided in [#3](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/3)). It applies **only** to the hero folder (2D art and 3D material) and to its panel, in both site themes, and never leaks into the rest of the site.

- **Folder color:** `rr-indigo` (`#1B158F`), sampled from the indigo app tile in the PDF.
- **Logo:** the three-sail mark, used exactly as supplied: [`assets/brand/runonrise-mark.png`](assets/brand/runonrise-mark.png) (transparent) and [`assets/brand/runonrise-app-tile-dark.png`](assets/brand/runonrise-app-tile-dark.png) (the dark tile, kept as a separate asset). It is never redrawn, recolored, outlined or restyled. The PDF holds only a raster, so these are high-res PNGs, not SVG (see the brand README).
- **The three sails (the one exception, owner and Runonrise co-founder, 2026-12-10):** for the hero folder's opening cutscene only, each of the mark's three sails is a separate Blender object, matched in shape, proportion and color to the supplied file. The sails exist only **in motion**. When they come together in front of the folder, they hand over to the supplied mark file, and wherever the mark is shown **at rest** it is always the supplied file. See [the Runonrise cutscene](#runonrise-hero-folder-the-sail-cutscene-owner-2026-12-10).
- **Sail gradient** (`rr-sail-*`, top to bottom: amber, orange, pink, magenta, purple, indigo, deep indigo) is recorded for reference only. It lives **inside the logo file** and is never rebuilt as a CSS or shader gradient anywhere else.
- **Panel:** `rr-indigo` ground, `rr-text` body (12.28:1), `rr-text-2` secondary (7.26:1), `rr-gold-text` links (8.31:1), primary button `rr-gold` fill with `rr-obsidian` text (12.77:1), focus ring `rr-gold` (8.76:1). The gold echoes the amber tip of the tallest sail. The mark sits at the panel's top left, 48px tall, with the name "Runonrise" set as text beside it.
- **Name:** "Runonrise (R.I.S.E CRM)" as text, approved for use.

### Toy-pile palette (3D decoration only)

Loose bricks use `brick-*`: the primaries of the reference pile (MixedToyPile.webp) pulled toward the room, about 20% less saturated and warmer. The pile should read as playful clutter, never as the brightest thing on screen. No pile color is used in 2D UI.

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
| `--heading` | puffy heading face on `--bg` | `room-linen` | `pastel-ink` |
| `--heading-extrude` | puffy heading extrusion | `room-paneling-deep` | `#E8B98F` |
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
| `--toy-achievements` | section key | `room-brass` | `pastel-yellow` |
| `--toy-education` | section key | `room-linen-shade` | `pastel-mint` |
| `--toy-interests` | section key | `room-olive` | `pastel-pink` |
| `--toy-photos` | section key | `room-linen-shade` | `pastel-pink` |
| `--toy-contact` | section key | `room-lamp` | `pastel-orange` |
| `--toy-github` | section key | `room-brass` | `pastel-yellow` |
| `--toy-linkedin` | section key | `room-rug-sand` | `pastel-blue` |
| `--toy-skills` | section key (laptop, stickers) | `room-chambray` | `pastel-mint` |
| `--sticker-lang` / `--on-sticker` | skill sticker: languages and databases | `room-rug-oat` / `room-paneling-deep` | `pastel-yellow` / `pastel-ink` |
| `--sticker-tool` / `--on-sticker` | skill sticker: frameworks and tools | `room-chambray` / `room-paneling-deep` | `pastel-mint` / `pastel-ink` |
| `--sticker-ml` / `--on-sticker` | skill sticker: ML and research | `room-brass` / `room-paneling-deep` | `pastel-pink` / `pastel-ink` |
| `--sticker-edge` | die-cut border on every sticker | `sticker-border` | `sticker-border` |

Section keys mark which object a section belongs to (a 6px edge on cards, a dot in nav). They never carry text, so they need no text contrast. Stickers on 3D objects are baked with the Lamplit values (the room keeps its colors in both themes).

### Verified contrast (WCAG 2.x, computed 2026-12-02)

| Pair | Ratio | Result |
|---|---|---|
| Linen on paneling (body, puffy headings) | 11.96:1 | AA pass |
| Lamplit grey on paneling (muted) | 7.95:1 | AA pass |
| Plaid shadow ink on linen (cards, hover labels) | 14.27:1 | AA pass |
| Ink muted on linen | 6.30:1 | AA pass |
| Linen on lamp red (button) | 5.43:1 | AA pass |
| Lamp red link on linen | 5.43:1 | AA pass |
| Lamplight amber on paneling | 7.84:1 | AA pass |
| Ink on oat / chambray / brass chips | 10.76 / 7.52 / 7.32 | AA pass |
| Pastel ink on cream (body, puffy headings) | 12.53:1 | AA pass |
| Pastel ink on surface (hover labels) | 13.23:1 | AA pass |
| Pastel ink muted on cream | 6.63:1 | AA pass |
| Pastel ink on orange / yellow / mint / pink | 5.88 / 9.47 / 10.19 / 9.14 | AA pass |
| Pastel ink on blue | 4.23:1 | **fail**: fill or large text only |
| Signpost text on sign panel (`sign-text` on `sign-panel`) | 11.59:1 | AA pass |
| Let's go! (`room-paneling-deep` on `pastel-yellow`) | 11.92:1 | AA pass |
| Menu buttons (`pastel-cream` on `room-paneling-deep`) | 15.77:1 | AA pass |
| Signpost arrow on green tab (`sign-arrow` on `sign-green`) | 6.97:1 | non-text pass (≥ 3:1) |
| Loading label / progress line on linen | 14.27 / 11.98 | AA pass |
| Ink / ink muted on linen shade (input wells, pressed cards; computed 2026-12-03) | 11.98 / 5.29 | AA pass |
| Orange text on cream | 2.13:1 | **fail**: banned |
| White on orange | 2.32:1 | **fail**: banned |
| Orange-deep / blue-deep on cream | 4.90 / 5.42 | AA pass |
| Runonrise text / text-2 / gold link on indigo panel | 12.28 / 7.26 / 8.31 | AA pass |
| Runonrise gold focus ring on indigo | 8.76:1 | AA pass |
| Runonrise obsidian on gold (button) | 12.77:1 | AA pass |
| Sticker ink on oat / chambray / brass (Lamplit) | 10.76 / 7.52 / 7.32 | AA pass |
| Sticker ink on yellow / mint / pink (Daylight) | 9.47 / 10.19 / 9.14 | AA pass |
| Loading screen: cream on `room-paneling-deep` / on `room-plaid` (hover); its focus ring `room-lamp-glow` on the deep panel ([#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)) | 15.77 / 8.88; 9.36 | AA pass |
| Wooden signs: carved stain `#240f04` on the darkest wood a word can lie on, Lamplit / Daylight ([#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125); `scripts/compose-signs.ts` measures it and stops under 4.5) | 5.75 / 7.75:1 | AA pass |
| Blueprint: chalk `#F3F6FA` / soft chalk `#C9D9EE` / yellow `#FFD166` on blue `#1F4E8C` | 7.67 / 5.80 / 5.76 | AA pass |
| Blueprint pins: chalk on deep blue `#173C6E` (either way round) / ink `#131C26` on yellow | 10.15 / 11.92 | AA pass |

Contrast is always measured between the letter face and the background, never the extrusion or shadow.

### Default theme: Lamplit Room. Why

1. **It is the room.** The 2D house and the 3D scene are drawn, lit and textured in these colors; the plain view and the panels in the same palette make every view feel like one place.
2. **Credibility.** Navy, linen and lamp red read crafted and grown-up for recruiters and professors. Cream, orange and pastels read younger and sit close to the common generated-portfolio look.
3. **Contrast margin.** Every Room text pair passes with room to spare. Pastel needs two added text tones, and its blue can't carry text.
4. **Pastel still earns its place** as "Daylight": the same toys with the lamps off and the sun in. The switch is remembered (`localStorage: pf:theme`). First visits get the Room regardless of OS light/dark preference (confirmed, [#11](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/11)).

### Theme scope in the house (2D and 3D)

Confirmed ([#11](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/11)): the theme switch re-skins every UI surface (plain view, HUD, panels, dialogs, hover labels, stickers in panels) and changes the house's **lighting mood** only. The room itself keeps its colors in both themes.
- **3D room:** Room = sconces on, warm exposure; Daylight = sconces off, cooler window key, +0.5 EV. Baked materials stay the same, because re-baking a second set of lightmaps doubles the texture budget. A full pastel re-bake can come later if the budget allows.
- **2D house:** the same idea in the renders. The models and materials are the same in both themes; only the Blender lighting changes. Each 2D layer is rendered once per lighting mood (Room: sconces on, warm; Daylight: sconces off, cooler window key, +0.5 EV), from the same camera. Only the active mood downloads; the other is fetched when the visitor switches theme. (Stage 2 change: separate drawn light layers only worked for flat vector art.)

### Named Rules

**The One Lamp Rule.** Lamp red (or pastel orange) fills at most one primary action per view. If two things are red, one of them is wrong.

**The Light-Not-Paint Rule.** Lamplight amber marks focus, hover and selection only. Nothing is permanently amber.

**The Fills-Not-Text Rule (Pastel).** Pastel role colors are surfaces with ink text on top. They are never the text color.

**The No-Wash Rule.** No gradient backgrounds, mesh blobs, glows or glass. Depth comes from bevel highlights, contact shadows and real material. Rendered scenes (the loading screen's daylight sky, real light in the 3D room) follow physical light, not this rule; every UI surface does. The one gradient on the site is the one inside the Runonrise logo file, which is a brand mark, not a surface treatment.

**The Quiet Clutter Rule.** Pile and prop colors stay below clickable toys in saturation and size. If a brick draws the eye before a toy does, recolor or move the brick.

## Typography

**Display / Headline Font:** Bagel Fat One (confirmed, [#10](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/10)), with Nunito / system-ui fallbacks, in both themes
**Body Font:** Nunito in both themes, with a system-ui fallback
**Title Font:** Nunito 800 (Lamplit) / Fredoka 600 (Daylight)
**Label/Mono Font:** Nunito 700 for labels; JetBrains Mono for repo names, file paths and code
**Handwriting Font:** "Forge Pencil" for the photo stories in the gallery ([#94](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/94)): Gaegu Bold with its outlines worn and flecked like pencil on paper (`art/scripts/pencil_font.py`), fetched when the photos are pointed at or opened. Kalam only for the "COMING SOON!" note on unfinished repo folders (see [Folder box data model and interaction](#folder-box-data-model-and-interaction)); a WOFF2 subset of just those glyphs, loaded only where the note appears

**Character:** headings are puffy, inflated letters that look like toys you could pick up, given a little depth by a solid extrusion. Everything you actually read (body, labels, card titles) stays in calm, rounded Nunito, so the playfulness lives in the headings and never in the reading.

All fonts are SIL Open Font License (free for web use and self-hosting), served as WOFF2 subsets (Latin + Latin-ext only), `font-display: swap`, with the heading face preloaded. Bagel Fat One's source file is 1.5 MB because it includes Korean; the Latin subset is about 30–40 KB.

### Heading font candidates (all free, SIL OFL, on Google Fonts)

A rendered comparison on both themes is at [`docs/design/font-comparison.png`](docs/design/font-comparison.png) (sample: "Ellison's Toys", "Projects · Research 0123", "Hackathons & game jam").

| | **Bagel Fat One** (chosen) | Modak | Rubik Bubbles |
|---|---|---|---|
| Designer | Kyungwon Kim, JAMO | Ek Type | NaN, Luke Prowse |
| License | SIL OFL 1.1 | SIL OFL 1.1 | SIL OFL 1.1 |
| Look | round, inflated, softly bulging letters; reads as a soft toy | the most inflated: fat balloon letters | bubbly outlined letters made of small bumps |
| Readability at headline size (28–40px) | good: counters stay open, "e", "a", "s" distinct | weak: counters close up, "Research" blurs | fair at 48px+, fuzzy below 40px; bumpy edges fight the extrusion |
| Puffy 3D feel | strong with a 4–6px extrusion | strongest on its own | built-in texture, extrusion looks noisy |
| Niche / uncommon | yes (2023, little used on portfolios) | yes | moderately (Rubik family is common) |
| Scripts | Latin, Latin-ext, Korean | Latin, Latin-ext, Devanagari | Latin, Latin-ext, Cyrillic, Hebrew |
| Weights | 1 | 1 | 1 |

**Decision: Bagel Fat One** (owner confirmed 2026-12-02, [#10](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/10)). It is the only candidate that stays puffy and clearly readable at section-title size, which matters for a 30-second skim. The loading screen uses no display word (its only text is the signpost, in Nunito). In Daylight, Fredoka (the owner's pastel font) moves to card titles so it stays in the system.

### Hierarchy
- **Display** (Bagel Fat One 400, `clamp(2.5rem, 4.5vw + 1rem, 4.25rem)`, 1.08): the name on the 2D house's wall sign and at the top of the plain view, the nameplate index title. Once per view.
- **Headline** (Bagel Fat One 400, `clamp(1.75rem, 2vw + 1rem, 2.5rem)`, 1.15): section titles (Projects, Research, Achievements…) in the plain view and on house panels (2D and 3D).
- **Title** (Nunito 800 / Fredoka 600 in Daylight, 1.25rem, 1.3): card titles such as project names, roles and repo names in 2D lists.
- **Body** (Nunito 400, 1.0625rem, 1.6): all reading text, max 68ch. Bold is 700.
- **Label** (Nunito 700, 0.8125rem, 0.02em, sentence case): chips, dates, metadata, HUD buttons, hover labels. Sticker text uses Nunito 800 at the same size (see Stickers).
- **Mono** (JetBrains Mono 500, 0.875rem): repo and file names in the folder box, tech stack in the GitHub view only.

The puffy face is never used below 24px, never for body, labels, buttons or form text, and never for anything longer than about six words.

### Puffy depth

The 3D look comes from a **solid stepped extrusion**: stacked `text-shadow` layers 1px apart down and to the right (4 layers at Headline, 6 at Display) in `--heading-extrude`, plus one 1px highlight above in `rgb(255 255 255 / .25)`. This is a solid offset, not a blur or a glow. Contrast is measured on the face color, which already passes (11.96:1 Lamplit, 12.53:1 Daylight).

### Per-letter micro-interactions

- **What:** hovering a heading makes its letters bounce in a quick ripple: each letter rises up to 3px and tilts up to ±4°, staggered 25ms, with a 280ms spring. Hovering a single letter gives that letter a small wobble (±6°, 300ms). Transforms only, so layout never shifts.
- **Equivalents:** keyboard focus on a link or button containing a heading plays the ripple once; a tap on a heading plays it once. Nothing plays on scroll, on load, or in a loop.
- **Throttle:** a heading replays no sooner than 600ms after its last ripple.
- **Real text:** server HTML always has the plain heading text (crawlable, copyable, findable). Letter splitting happens only in the browser, and only when `(hover: hover)` and motion is allowed. After splitting, the heading keeps an accessible copy (`<span class="sr-only">Projects</span>`) and the letter spans are `aria-hidden="true"`, so screen readers read the word once, never letter by letter.
- **Never blocking:** letter spans have `pointer-events: none` except while the heading itself is hovered. A ripple never moves a letter more than 3px, so nothing overlaps neighbouring text or controls. Links and buttons keep their full hit area, and clicks during a ripple work normally.
- **Reduced motion:** with `prefers-reduced-motion: reduce`, letters are never split and nothing moves. Hover gives only the normal link underline or color change.

### Named Rules

**The Sentence-Case Rule.** No all-caps tracked labels and no small mono eyebrow labels. Labels are sentence case Nunito. (The engraved toy box lettering is an object, not UI.)

**The One-Display Rule.** The display size appears once per page. Section titles use Headline.

**The Puffy-Is-For-Shouting Rule.** Bagel Fat One is for headings of six words or fewer. Everything you read for more than a second is Nunito.

## Layout

The house comes in three views (see [the principle](#the-principle-the-visitor-is-welcomed-into-a-house)). This section covers how a visitor lands in one, how they switch, and how each is laid out. Build order: **2D house first, plain view alongside it, 3D room second.**

### Views: landing and switching

- **One URL, one document.** The server sends real HTML for every section (the plain view's markup). JavaScript then draws the 2D house over it, and the 3D room only when chosen. Each section is one `<section id="…">` element; the house views reuse those same elements as their panels, so there is no second copy of any text.
- **Where a visitor lands:**

| Situation | Lands in | Also offered |
|---|---|---|
| Default (JS on, any screen) | **2D house** | "See it in 3D" if the device qualifies |
| Chose a view before (`localStorage: pf:view`) | that view | the other one |
| Link with `?view=house` or `?view=3d` | that view (3D falls back to the 2D house if unsupported) | the other one |
| No JavaScript, crawlers, reader modes | **plain HTML** (the page itself) | nothing; nothing needs JS |
| Save-Data on, or `deviceMemory` ≤ 2 (weak devices) | **2D house**, phone-light: the smallest layer sizes, sound only after the first tap ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)) | nothing extra |
| Phones (see the phone rules below) | **2D house** in its portrait layout ([#12](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/12), confirmed) | **Never 3D.** |
| The house fails to load (see Loading screen, Failure state) | **plain HTML**, revealed with a short note and **Try again** | Try again |

- **3D is opt-in, and never on phones.** The 3D room never loads on its own the first time. On laptops, desktops and tablets, "See it in 3D" appears in the house's top bar only with WebGL2 and GPU tier ≥ 1. Once a visitor chooses it, `pf:view` remembers it. On phones it is never offered, and `?view=3d` falls back to the 2D house.
- **Phones (confirmed in [#12](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/12)).** A phone is any viewport under 768 CSS px wide, or a touch-first device (`pointer: coarse`) whose shorter screen side is under 500 CSS px, so a phone turned sideways still counts. Phones land in the 2D house, never 3D. They stay light:
  - **No 3D at all:** no 3D JavaScript chunk, no GPU detection, no GLB, KTX2 or HDR files are ever requested.
  - **The lighter loading screen:** the 2D / phone version only, ≤ 300 KB (full 1080 × 1920; #63).
  - **Compressed images:** phone-sized photo variants (1080px long edge, AVIF ≤ 120 KB with a JPEG ≤ 160 KB fallback) chosen through `srcset`/`sizes`, loaded only when the gallery opens.
  - **Minimal audio, after the first tap:** nothing downloads before the first tap. Then one small phone sprite (≤ 150 KB: one variant of each hover sound, the lid creak and the landing sounds); mechanism sounds (mailbox, train, folders) are fetched only when that object is first opened. Mute is visible from the first frame.
- **No plain view toggle** ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)). The only switch is between the 2D house and the 3D room ("See it in 3D" / "Flat house"), where the device allows 3D.
- **Switching keeps your place.** The open section stays open (`#projects` and so on survive a switch), and focus moves to that section's heading in the new view. With no section open, focus goes to the new view's first heading.
- **Skip link.** "Skip to all sections" is the first focusable element in the 2D house and the 3D room, visible on focus. It opens the nameplate index (a `<nav aria-label="All sections">` of real links) and moves focus to its first link, so keyboard and screen-reader users bypass the art in one step (WCAG 2.4.1).
- **Arriving.** Before a house view appears, the visitor sees the loading screen: an island path leading to the house, on the TV in the room, which the camera draws back from when loading ends. It shows on every visit, first or fiftieth (owner, 2026-12-14; see Components, Loading screen).

### 2D house (built first)

The same bedroom as the 3D room, rendered from Blender as flat layers. Same floor plan, same objects in the same places, same toys, same sounds, same sections. It is a room you click around in, not a page you scroll.

- **Composition.** **From inside the room** (owner, Step 3, [#41](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/41)): the camera stands just inside the front of the room at eye level, so the visitor feels they are in the room, not looking at a cutaway or a room floating on its own. The room is closed on every side (walls, ceiling and floor reach past the edges of the frame). The back wall faces the visitor; on the left wall, the window at the back looking out on the island from the loading scene, and the front door, shut, at the front (a one-room cottage; the door was ajar until 2026-12-22, [#101](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/101)); on the right wall, a low bookcase. The layout matches the 3D plan: bed against the back wall between the two red sconces, desk with the trophy shelf above it to the right, rug front center, toy box at the rug's back edge, mailbox at the rug's front left, the train track's oval loop on the rug's left third with its raised span by the wall and its tunnel hill on the near side ([#76](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/76)), folder box on the floor between rug and desk. The phone camera is also inside the room: high in its front right corner, looking across it (owner, 2026-12-25: "instead of moving objects, we change the camera angle, two birds and stone kind of action"). So the open toy box no longer hides the paper flask, and the right wall is in the picture, with the TV and the framed photo. (Until then it was centred on the toy box.) `tests/e2e/phone-reach.spec.ts` keeps everything in it within reach.
- **Art style (Stage 2: Blender is the source of truth for all art).** Every piece of 2D house art is a **still render of the Blender scene** from a fixed camera inside the room (one for desktop, one for phones), exported as layers (AVIF/WebP with alpha): a background plate, one layer per clickable object and toy, extra renders for each state (lid open, door open, flag up, folder lifted), and the pile. Nothing in the house is hand-drawn, stock, clip art or an icon set. The look is the room's own Blender materials and light, so the 2D house and the 3D room are literally the same place (decided, [#18](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/18)). **Phone test (done, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)):** the toy box, the rug and two toys were rendered and viewed on a real phone; the owner approved the look and the weight (50 KB against a 220 KB budget), so the 3D room look stays and there is no stylized fallback. Rendered light follows physical light; UI surfaces still follow the No-Wash Rule. Everything slightly oversized and softly rounded, matching the ×1.25 toy scale of the 3D room. Pipeline: [ARCHITECTURE.md](ARCHITECTURE.md#blender-pipeline) and [ASSETS.md](ASSETS.md).
- **Stage.** Two artboards of the same room: a 16:10 desktop render and a **portrait 9:16 render**: shelf above the desk at the top right, bed cropped to its foot, toy box and rug in the middle, mailbox, bridge and folder box along the front. **The screen's shape picks the artboard, not the device** (2026-12-11, for every device): tall screens (narrower than 4:5: phones and tablets held upright) get the portrait render, wide ones (laptops, desktops, tablets and phones held sideways) the 16:10 render, and turning the screen swaps them. The artboard **covers the screen like a photo** (no bars), cropping the room's edges, but never the **safe area**: every clickable object at rest, the open toy box, the toys' landing spots and the wall sign. Where covering would crop the safe area, it shrinks just enough to keep it in view, below the top bar, and the blurred room fills the rest. No horizontal panning; no pinch zoom needed to reach anything.
- **Wall sign and welcome note (the thirty-second answer).** A painted wooden sign hangs on the back wall above the bed with the name in Display and the role line beneath it (exact text in [CONTENT.md](CONTENT.md), owner-approved in #19). Pinned under the sign is a linen **welcome note** carrying the **About intro**, word for word from [docs/content-notes.md](docs/content-notes.md) ("Hi, I'm Ellison, and welcome to my cozy little home. …"). All of it is real HTML text (`<h1>`, `<p>`) placed over the art, so it is readable, selectable and crawlable. On phones the note shows the first sentence with a "Read the welcome note" button that expands it in place to the full text; the full text is always in the DOM, and it is never edited or shortened. *As built (2026-12-11, [#46](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/46)):* the boards are rendered small, so where text laid on them would read under 14 px (role line) or 12 px (note), which is every common screen, the name (in Display), the role line and the note's first sentence sit on a **linen welcome card** hung from the sign (320 to 340 px wide), with **Read the welcome note** and **Hide note**. It folds away the first time the toy box opens, and a small **Welcome note** tag under the sign brings it back (focus returns to the name). On short screens (a phone held sideways, a big zoom) the card sits under the top bar at the left, over the doorway, and leaves out the first sentence where there is no room for it. The name stays the page's `<h1>` while the card is folded, and the whole About intro is always in the DOM. *As built (2026-12-12, #46, #50; owner: the card looked "plastered on"):* the card is no longer a UI box. It is a **sheet of linen paper taped to the wall**, rendered in Blender (scene `NoteArt`, `art/scripts/build_note_art.py`: chambray washi tape over the top corners, a curled corner, its own soft shadow) and drawn in nine slices so it fits any size. The text is ink on it (14.0:1, checked on the render); Read the welcome note and Hide note are ink words underlined in oak, not boxes. The **Welcome note** tag is a rendered kraft luggage tag on a twine loop (6.8:1) that swings a little on hover. The paper and tag are the same in both moods. *As built (2026-12-12, later; owner: the note still looked "plastered on"; everything should be part of the room, and the note should come in, then blend into the scene, and pop out again when clicked):* the paper card, its tag and its buttons are gone. **The name** is real text laid on the sign board above the bed, which was widened to 1.10 m (`build_wall_note.py`) so the name reads at 16 px or more on a phone; it is the page's `<h1>` and the board in the render stays blank. **The welcome note is in the room:** the note under the sign is the same taped linen paper, with "Welcome!" and the note's first sentence written on it in Kalam, rendered as its own layer. On arrival the paper flies in (choppy, six steps) with the name, role line and the whole About intro as real text, and stays until the visitor touches anything, presses Escape or moves to an object; then it shrinks back onto its place on the wall, where the render takes over. Clicking the note on the wall ("Welcome note · Read it") pops it out again; a keyboard-only "Pin the note back on the wall" appears when it is focused. Reduced motion: no flight, it simply appears and goes.
- **Top bar (DOM over the art):** left: **All sections** (always visible; opens the nameplate index). Right: **See it in 3D** (when offered; never on phones), theme switch, mute toggle. On the portrait artboard the right group collapses into one "Room settings" button; All sections and mute never collapse. The bar is always one row (tighter buttons under 480px).
- **Clickable objects.** Each is a real `<button>` positioned over its drawing, with a hit area of at least 44 × 44 px (larger invisible pads for the small trophies, stickers and paper stacks). Hover labels, keyboard order and focus behave exactly as in the 3D room (see the toy spec and Accessibility).
- **The spill.** Clicking the toy box swings the lid open (a 2D rotation about the hinge, same 600ms, same creak). Toys leave the box on **choreographed arcs** to their landing pads on the rug, each with one or two damped bounces (spring keyframes, not a physics engine), and play their material's landing sound on each bounce. Spilled toys can be dragged and dropped back into the box (the rim lights up), or put away with "Tidy up".
- **The pile.** The decorative toy pile is a static rendered layer, with the few pieces next to landing pads rendered as separate small sprites. When a toy lands within 6 cm (scene scale) of one of those pieces, that piece nudges 2 to 6px and settles (transform only). The pile has no hit targets. *As built (Step 3, #41):* in the 2D house every toy lands exactly on its pad, and the nearest pile piece to any pad is 19 to 45 cm from its centre (the keep-out clears the footprint plus 12 cm), so a landing never comes within 6 cm of a piece. The nudge can only happen in the 3D room, where landings scatter, so the 2D pile is one static layer and no separate piece sprites are rendered.
- **Panels.** Same as the 3D room: from 1024px, a 440px `--surface` panel slides in from the right; 768 to 1023px, a bottom sheet at 60% height; on phones, a full-height sheet with a visible "Back to the room" button. The room behind stays visible and dims by 25%. Inside a panel, cards stack in one column with room between them (the plain page's 2 and 3 column grids are only for the full page). A project block or a GitHub folder opens its own card alone, with **See all** (proposed string) beside Back to the room to show the whole section (#50); trophies and the other objects open the whole section, the clicked item highlighted. **Gone since 2026-12-25** (owner: "make it the same for all"): every thing has its own popup, in the flat house and the 3D room, on phones and computers; folders open in the visitor's hands everywhere (see the folder box). Only All sections (the brass plate) and the photos' gallery use this layer now.
- **Close-ups (drill-in, #50).** Where small parts crowd an object, clicking it cuts (two choppy steps) to a Blender close-up of it, rendered with its parts posed apart; the room's own buttons for those parts go. First: the **folder box**, its twelve folders raised in a staircase so each shows its own band; each band is a button (at least 44 px tall) with the folder's name on a linen tag, and opens only that folder's card. Back to the room (top left) and Escape go back, focus on the folder box; arrows move along the folders. The close-up's code and image load only when it is first opened. Second: the **desk**, a flat lay from above (on phones turned a quarter, so the desk runs up the screen): the Education and Interests papers, the laptop and each of its eight stickers are buttons (at least 44 × 44 px). The papers and the laptop stay buttons in the room and lead here, landing on whichever was clicked; the stickers are reached only here. A paper shows its name on it, the laptop's name sits above it, and a sticker's name shows on hover or focus (eight names at once would cover the stickers). Back to the room returns focus to the object the visitor came from. *As built (2026-12-12, owner):* **the folder box is a carousel, not a staircase** ("blur the screen, and then like a carousel; scroll or press left or right"): the room blurs (the one place it goes soft, by the owner's choice), one folder sits in the middle with its neighbours smaller at the sides, each a Blender render of the folder on its own (`render_folder_cards.py`) with its name as real text; the arrow buttons, the arrow keys, a scroll or a swipe move along, and a click on the middle folder opens its card. **The trophy shelf has a close-up** too ("a zoom in feature for the trophies"), face on, close enough to read the engraved plates on a desktop; each trophy opens its own achievement. **Every close-up part's hover and focus ring follows its own silhouette** (a coverage render per part), never a box.
- **Motion and performance.** Transforms and opacity only; nothing animates layout. Under reduced motion: no arcs or bounces (toys appear on their pads), the lid is simply open, panels fade in over 150ms.
- **Sound.** The same sound system, sprite and files as the 3D room (see Sound system), including first-gesture unlock and the always-visible mute toggle. Physics collisions become "landing" events, so the same material table applies.
- **First-visit hint** above the box: "Click the toy box (or press Enter)", dismissed after the first open.

### Plain view (the hidden HTML underneath)

**Hidden whenever the house is showing** ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)): visitors never switch to it. It is the real HTML under the house views, styled for reading, and it is what crawlers, link previews and reader modes read, what visitors without JavaScript see, and what is revealed when the house fails to load. It works fully without JavaScript and has no sound. The rules below style it for those cases.

- **Ground:** `--bg` with faint vertical beadboard grooves (a 1px `--bg-pattern` line every 48px at 35% opacity, desktop only). A 12px plaid band in the header (two-direction repeating stripes of `room-plaid`/`room-plaid-thread`; a pattern, not a wash).
- **Container:** 1120px max, 24px gutters (16px under 480px). Reading column 68ch.
- **First viewport (the 30-second skim):** name (Display); the About intro (final, [#5](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/5); exact text in [docs/content-notes.md](docs/content-notes.md)); the role line; then the three proof lines as one block (publication, hackathon wins, co-founded product). Both are owner-approved, word for word in [CONTENT.md](CONTENT.md) ([#19](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/19)), and each ends with a closing bracket, never a period; actions: **Visit the house** (primary; shown only when JavaScript runs) plus quiet links to Projects, Research, Contact, GitHub, LinkedIn. Everything above the fold at 1280×720 and at 390×844.
- **Section order** (follows the owner's Oct–Dec sketch, mapped to house objects): At a glance → Projects (blocks) → Skills (stickers: every skill as text, with the projects that use it) → Experience (Runonrise hero folder + research assistant role) → Research (flasks) → Hackathon Projects (controller) → Achievements (shelf trophies) → Education (desk papers) → Photos (prints) → GitHub (folder box) → Contact (mailbox) → Interests (desk papers) → footer (LinkedIn, credits).
- **Sticky top bar:** "Ellison Naz" (left), section links (desktop) / horizontal scrolling chip row (mobile), theme switch. No hamburger. No sound and no mute control. No "Back to the house" button: with JavaScript the house is drawn over this page anyway, and in the failure state the note's **Try again** reloads it.
- **Rhythm:** spacing scale 4px base. 96px between sections (64px mobile), 48px above a headline, 16px below.
- **Cards:** 1 column under 720px, 2 columns from 720px, 3 for project cards from 1024px.

### 3D room (built second)

- **Shell:** a small bedroom, about 3.2 × 3.5 m floor, 2.5 m walls, closed on every side like the 2D house (owner, Step 3, [#41](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/41)): the visitor is inside the room. Plaid wallpaper above, navy beadboard below, a picture rail between. A low bookcase stands on the right wall.
- **Left wall:** the window (back half) with linen curtains and cool daylight, and the front door (front half), shut (owner, 2026-12-22, [#101](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/101); ajar about 15° before). The window looks out on the island from the loading scene: a rendered view in the 2D house, the real thing in 3D (see "The window" below).
- **Back wall:** the bed with its headboard against the wall, flanked by the two red sconces, a poster above, and the same wooden wall sign and welcome note as the 2D house (name, role and About intro, duplicated as DOM text). To its right, the desk (paper stacks and the sticker-covered laptop) with the floating trophy shelf above it.
- **Floor:** oak boards. The checkerboard rug (2.0 × 1.5 m) is centered toward the front, messy with the toy pile.
- **Placement of clickable objects:** toy box at the rug's back edge, in front of the bed's foot. Spilled toys land on pads across the rug. Mailbox at the rug's front-left corner. The train track is an oval loop on the rug's left third, behind the mailbox ([#76](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/76)): the engine runs a lap and never leaves the room. Folder box on the floor between the rug and the desk. Trophies on the shelf, paper stacks and laptop on the desk.
- **Camera:** starts **inside the room, at the 2D house's desktop camera** (`CAM_house2d_desktop`: eye level just inside the front of the room, 22 mm lens), so switching between the 2D house and the 3D room shows the same view (owner, 2026-12-05, [#41](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/41)). Pointer parallax of ±2° only. No free orbit or zoom. Selecting an object dollies the camera to frame it (0.7s ease-in-out); Escape returns it. **Focus shots on every clickable object** (owner, 2026-12-17, Step 5): each one gets its own framed angle, left of the open panel, while the room dims by 25%. The house's DOM over the room (the sign's text, labels, outlines) steps aside while the camera is away; the name on the wall sign is the room's own lettering (`wall_sign__name__rt`), so it stays on the board.
- **Clear patches:** every clickable object owns a keep-out pad on the rug (its footprint radius + 12 cm) where no pile piece rests. From the default camera, each clickable object's silhouette sits against bare rug, wall or floor on at least two sides.
- **HUD (DOM over canvas):** the same top bar as the 2D house: **All sections** (top left, always visible), then **Flat house** (back to the 2D house), theme switch and mute toggle (top right). Bottom-center "Tidy up" (appears after the spill). First-visit hint above the box: "Click the toy box (or press Enter)", dismissed after first open.
- **Section panel:** desktop slides in from the right, 440px wide, `--surface` card, same components as the 2D house and the plain view. Tablet: bottom sheet at 60% height. The scene stays visible and dimmed by 25%. *(Replaced: every thing has its own popup, see Panels in the 2D house.)*
- **Responsive:** never on phones (see the phone rules above). Tablets and up only, by choice.

## Elevation & Depth

**2D:** a hybrid of tonal layers and toy-like bevels. Surfaces are lit from above like the room. Each card has a 1px top inner highlight (the bevel catching lamplight), a 2px bottom inner shade, and a soft contact shadow. There are no floating glows.

### Shadow Vocabulary
- **Resting** (`box-shadow: inset 0 1px 0 rgb(255 255 255 / .35), inset 0 -2px 0 rgb(19 28 38 / .10), 0 6px 14px rgb(8 12 18 / .30)`): cards and buttons at rest on navy. Pastel uses `rgb(43 42 76 / .12)` for the outer shadow.
- **Lifted** (`… 0 10px 22px rgb(8 12 18 / .38)` with `translateY(-1px)`): hover/focus on cards and buttons.
- **Pressed** (`inset 0 2px 0 rgb(19 28 38 / .14)`, no outer shadow, `translateY(1px)`): active state.

**The Sit-On-The-Rug Rule.** Things rest on surfaces. Shadows sit under objects, never around them.

### 3D materials and lighting (Blender authoring targets)

Conventions for units, naming, origins, colliders and export go in ASSETS.md (Stage 2). This section sets how the world must look.

**Everything is original.** Every mesh (room shell, furniture, props, toys, pile pieces) is modelled in Blender for this project. No stock or downloaded models. Materials are built in Blender (procedural where possible) and baked to textures. CC0 photo textures (e.g. Poly Haven, ambientCG) may be used only as inputs to those materials, and are credited.

**Scale and proportion.** Model in meters at real-world size, then scale toys **×1.25** for the oversized toy feel (the building blocks go a further ×1.5, owner decision in [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)). The room and furniture stay real size. The rug is 2.0 × 1.5 m with 25 cm checks (8 × 6). Pile pieces are 1.5–3 cm before the ×1.25 scale, always clearly smaller than the smallest clickable toy.

**Bevels.** Every hard edge is bevelled: width about 3% of the object's smallest dimension (a 5 cm block gets about 1.5 mm), 3 segments, profile 0.5, harden normals. No razor edges anywhere, including the room trim, door and window.

**Materials (Principled BSDF targets):**

| Object | Base color | Roughness | Notes |
|---|---|---|---|
| Toy box body | painted cream `#E9E2D3` | 0.45 | eggshell paint, faint brush normal, front engraved **"Ellison's Toys"** (wording confirmed in [#7](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/7)) in round **Bagel Fat One** lettering, carved about 3 mm and painted `room-oak` `#B98A57` so it reads at a glance (owner decision, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)), plinth base and notched rim as in ToyBox.webp |
| Toy box lid + nameplate | oak `#B98A57` grain; brass plate | 0.55 / 0.3 | quarter-sawn oak, clearcoat 0.1, two brass lid stays; a brass nameplate screwed to the lid top |
| Building blocks | natural beech `#C9A274` grain | 0.55 | end grain darker, varied per block, engraved project initial on one face; theme inlays (walnut and linen marquetry, brass 0.3, resin 0.05 with transmission, lacquer 0.3 with coat) per the block spec |
| Crocheted flasks | yarn colors from the palette (lamp red, chambray, oat, olive, plum) + white neck | 0.9 | stitch normal map, sheen 0.5, tiny stitched eyes and mouth (two dots and a curve), visible stitch rows |
| Controller | smoked translucent grey `#6E7378` | 0.3 | fake translucency (alpha 0.88 + darker inner shell), no real transmission; generic symmetric layout |
| Mailbox (the owner's envelope icon as a toy) | linen `#F1E9DC` body, periwinkle trim `#4A69C2` | 0.45 / 0.35 | rounded envelope body, raised piping, V flap as the lid, button eyes, stitched smile, pastel pink felt cheeks `#F2B6BF`, felt-red flag `#C8322A` with sheen 0.4, brass pivot, slim periwinkle post on a linen pebble foot with periwinkle piping ([#41](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/41)) |
| Photo prints | photo satin, white border 6% | 0.35 | the event photo as texture, slightly curled (2–3° bend) |
| Toy bridge and track | painted: navy `#2F4458`, rust trestles `#8E3B2E`, oat deck | 0.4 | generic track pieces, no logos, a simple faceless engine |
| Folder box | bamboo `#D2A86A` with fine strand grain | 0.5 | clear acrylic front (alpha 0.25, roughness 0.05), handle cut-out, chrome screws |
| Hanging folders | card stock in the six `folder-*` colors | 0.85 | white plastic tabs, matte |
| Runonrise hero folder | deep indigo `rr-indigo` `#1B158F`, glossy leather-grain laminate | 0.18 (cover), 0.12 (clearcoat) | **Same hanging-folder shape, hooks and white plastic tabs as every other folder**, so it belongs to the set. It differs only in weight and finish: 3 mm board instead of 1 mm, and it holds about twice the papers, so it sits visibly fuller. Principled BSDF: base `#1B158F`, roughness 0.18, a faint fine leather-grain normal (strength 0.15), clearcoat 1.0 with clearcoat roughness 0.05, so it reads as thick glossy plastic over leather. **Foil-stamped emblem:** the sail mark from `assets/brand/runonrise-mark.png` (its alpha as the mask, its colors untouched as base color), metallic 0.9, roughness 0.15, debossed 0.4 mm (a shallow normal and displacement edge from the alpha), centered on the front cover at 40% of its height. Edges bevelled like everything else. |
| Skill stickers | die-cut vinyl: category fill (`--sticker-*`, Lamplit values) with a white `sticker-border` edge | 0.35 | flat decals with a 0.3 mm raised edge so they catch light; slightly lifted corner on one sticker per folder; printed label text (Nunito 800) and a small original glyph; baked into an atlas, applied as decals on folder fronts, the folder box side and the laptop lid |
| Desk laptop | closed laptop, aluminium `#9AA3AD` lid | 0.3 | generic: rounded rectangle lid, no logo, no brand cut-outs; lid covered edge to edge with the "Coursework and extras" stickers; a small linen label card taped on: "Coursework and extras" |
| Wall sign | painted oak board, linen card | 0.5 | hung from two brass cup hooks, painted linen face with natural oak edges; a linen welcome note pinned below with a brass pin; **both rendered blank**: name, role and About intro are DOM text over them (see the 2D layer table) |
| Trophy shelf | oak, floating (hidden brackets) | 0.55 | 90 × 18 cm, bevelled front edge |
| Trophies (4) | brass `#C9A45C`, walnut bases | 0.25 / 0.6 | two-handled cup with a raised bolt, big bolt on a block (red enamel core, spark rays), walnut plaque with a lion medallion and brass plate, medal with a Thunderbird; carvings sit on an antiqued dark field; engravings per the trophy spec |
| Desk | walnut `#5A3820` top, painted navy legs | 0.5 | simple writing desk, one drawer |
| Paper stacks (2) | off-white paper `#F4EFE4`, a kraft folder under each | 0.8 | slightly fanned sheets, a binder clip; a handwritten-style tab label ("Education", "Interests") |
| Bed | oak frame, chambray duvet `#8FB0C6`, ticking-stripe pillows | 0.6–0.9 | sculpted cloth folds, low detail behind the toy box |
| Door | painted linen `#E9E2D3` panel door, brass knob | 0.45 | four-panel, shut (#101) |
| Window + curtains | painted frame, glass; linen curtains `#E2D6C3` | 0.45 / 0.05 / 0.85 | cool daylight beyond; curtain folds sculpted; in 3D they can be drawn (#101) |
| Rug | `--check-a`/`--check-b` wool | 0.95 | short pile normal, no sheen |
| Walls | plaid wallpaper (custom texture from the reference colors) over beadboard `#1E2B38` | 0.6 / 0.4 | satin paint on beadboard, grooves every 9 cm |
| Floor | oak boards `#9C7448` | 0.5 | satin finish, subtle board variation |
| Pile bricks | `brick-*` colors, molded plastic | 0.35 | rounded studs, no lettering on studs, soft bevels |
| Pile small toys | wood, painted plastic, glass (marbles) | per material | see the toy pile spec |

**Lighting rig.**
- Two sconces: warm 2700K point lights inside red shades (red bounce on the wall is required, as in the reference), plus emissive inner shade.
- Window key: cool 6000K area light at low intensity, so the evening feels lamplit.
- The front door is shut (#101): no light comes through the doorway, in either mood. Its trim laps over the frame and a sill closes the bottom, so no gap or see-through line shows round it, in 2D or 3D (owner, 2026-12-23; `seal_door.py`).
- Ceiling fixture: off or out of frame (Room theme).
- World: dim warm HDRI or a flat `#1A2230` world for bounce only.

**Baking.**
- The static room (shell, floor, rug, furniture, static set pieces, shelf, trophies, desk, paper stacks) gets baked **lightmaps** (diffuse + indirect + AO, Cycles, 512 samples, denoised) into a second UV channel: one 2048² map for the shell and rug, one 2048² map for furniture and props, per mood.
- ~~The toy pile's **default resting layout** is baked into the rug lightmap as soft contact darkening.~~ Changed 2026-12-17 ([#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80)): the pieces move now, and a baked shadow stayed on the rug as a dark smudge where a piece had been. The rug is baked without the pile.
- Moving toys can't use baked light, so they get **baked AO only**, plus realtime shading from one matched warm directional light and an environment map rendered from the room's center.
- A single soft contact shadow per toy and per pile piece stands in for realtime shadows, on every tier. It has the thing's own size and turn, goes where it goes, and widens and fades as it leaves the rug (`src/room3d/shadows.ts`, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80): one draw call for all of them).

**Color management.** Author in Blender with AgX. three.js renders with `AgXToneMapping` and sRGB output so the browser matches Blender renders. Exposure is set per theme (Room 1.0, Daylight 1.4).

## Shapes

- **Gently bevelled, not bubbly.** Radii: `sm` 6px (chips, inputs), `md` 12px (buttons, cards), `lg` 20px (panels, dialogs), `pill` for chips only. Radii sit closer to a routed wood edge than a pill-shaped app. The puffy headings are the only bubbly shapes.
- **Index cards:** content cards carry a 6px section-key edge on the left (the object's color), like a colored folder tab.
- **Checker and grooves** are the only patterns: checker for one divider per page, grooves for the page ground.
- **Toy glyphs:** each section gets a small picture of its object: an orthographic render of its Blender model (96px, AVIF/PNG with alpha), not an icon set. No emoji anywhere.

## Components

### Buttons
- **Shape:** gently rounded (`md`, 12px), min height 44px, padding 12px 20px, Nunito 800 1rem.
- **Primary:** `--accent` fill, `--on-accent` text, Resting shadow. One per view (One Lamp Rule).
- **Hover / Focus:** Lifted shadow, `--accent-hover`; focus ring 3px `--focus`, offset 2px, always visible on keyboard focus (`:focus-visible`).
- **Active:** Pressed state, 80ms.
- **Secondary:** transparent with 2px `--rule` border, `--text`; on cards use `--ink` and `--focus-on-surface`.
- **Quiet link:** underlined 1px, offset 3px, `--link` on surfaces / `--highlight` on ground.

### Chips (dates, metadata, project stack)
- `--chip` fill, `--on-chip` text, `pill` radius, Label type, 4px 10px. Static, never interactive. Used for dates, languages from GitHub, and project stack items that are not resume skills (e.g. FastAPI, XGBoost, Three.js, SHAP, Ollama, Leaflet).

### Stickers (skills)

Decided in [#8](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/8): **every skill on the resume is a sticker.**

- **Look:** a simple rounded die-cut vinyl sticker. Shape: a rounded rectangle (`md` radius) for most, a circle for one-word skills of five letters or fewer. A 3px white die-cut edge (`--sticker-edge`), the category fill inside, the label in Nunito 800 at Label size (`--on-sticker`), and a small original glyph on the left (a curly brace for languages, a cylinder for databases, a gear for frameworks and tools, a node graph for ML and research). No technology logos (no Python snake, React atom, PyTorch flame or GitHub cat). One flat contact shadow; no gloss gradient.
- **Categories and fills** (from the resume's own grouping): languages and databases `--sticker-lang`, frameworks and tools `--sticker-tool`, ML and research `--sticker-ml`. All pass AA (see the contrast table).
- **Readable first:** sticker text is never rotated more than ±4°, never smaller than 13px on screen, and never covered by another sticker. Long names wrap to two lines rather than shrink.
- **Where they go:** on the GitHub folders, only for skills genuinely used in that repo (evidence: the repo's languages and dependency files, or the resume for the private Runonrise work). A skill can be on many folders or one. **At most 4 stickers per folder.** Git and GitHub, which every repo uses, go once on the side of the folder box itself (the box is the GitHub account), not on every folder. Skills with no public repo go on the **desk laptop** (see the toy spec, "Coursework and extras").
- **Interaction:** hovering, focusing or tapping a sticker shows its label ("scikit-learn · used in 3 projects") and **highlights every folder that uses it**: those folders lift 1.5 cm (2D: 6px) and get the lamplight outline, every other folder dims to 60%, and a polite live region says "scikit-learn: Runonrise, V.A.U.L.T, Golazo26". Moving away restores them after 150ms. Clicking a sticker pins the highlight until Escape or another click. Each sticker is a real `<button>` with the label as its accessible name. In panels and the plain view, stickers sit in a row, are keyboard focusable, and do the same highlight on the folder list.
- **Sound:** a soft vinyl "tk" (a sticker pressed down), 60ms, 3 variants, on the UI bus, same throttle as hover sounds.
- **Plain view:** a Skills section lists every skill as real text, grouped by category, each with the projects that use it as links (e.g. "scikit-learn: Runonrise, V.A.U.L.T, Golazo26"), and the coursework group labelled "Coursework and extras". Stickers there are styled list items, never images of text.

### Cards / Index cards
- `--surface`, `--ink`, `md` radius, Resting shadow, 24px padding (16px mobile), 6px section-key edge.
- Project card: title, one-line summary, skill stickers (max 4) then stack chips, 2–3 bullets max, links ("Code", "Demo"; each leaving link goes through the leave dialog).

### Inputs (contact letter)
- The letter is a `--surface` sheet with faint ruled lines (1px `--rule` every 32px, 30% opacity). Fields are borderless wells (`--surface-pressed`, `sm` radius), labels above in Label type.
- Focus: 2px `--focus-on-surface` ring. Error: `--danger` text below the field with a text prefix ("Error:"), never color alone.

### Navigation
- Plain view sticky bar as in Layout. Current section gets a 3px `--accent` underline and `aria-current="true"`.
- House views (2D and 3D) navigate by objects and the nameplate index ("All sections"), not by a link bar.

### View switch (Flat house / See it in 3D)
- **No plain view toggle** ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)): the "Plain view" / "Back to the house" button is removed. The top left of both house views holds **All sections** instead, a secondary button (2px `--rule` border, `--text`), never hidden in a menu, never covered by a panel or dialog scrim (it stays above them at the same position).
- The only view switch is **See it in 3D** / **Flat house** (top right, where 3D is offered; never on phones). The choice is saved (`localStorage: pf:view`). The sound is a light paper tick when sound is on.

### Hover labels (every clickable object in the 2D house and 3D room)
- **What:** a small name tag anchored above the object: object name and section, e.g. "Building blocks · Projects", "Trophy shelf · Achievements", "Nameplate · All sections", "Laptop · Coursework and extras". Stickers use their own label ("Python · used in 2 projects"). `--surface` chip, `--ink` text, Label type (Nunito 800 for the name), `md` radius, Resting shadow, a 6px pointer toward the object.
- **When:** after 80ms of hover; immediately on keyboard focus (with a hint line "Enter to open"); on tap (`pointerdown`), held until the tap finishes. One hover label at a time, plus the focused one.
- **Placement:** projected from the object's bounding box top; flips below when it would leave the viewport or overlap the HUD or an open panel; never covers another clickable object's label.
- **Motion:** fades and rises 4px over 120ms; in reduced motion it simply appears.
- **The outline in the 3D room** (owner, 2026-12-23: "make sure that highlight goes perfectly around"): it is drawn round the object itself as the camera sees it (`src/room3d/things.ts`, `look.ts`), so it stays on it as the view sways, and what stands in front is never outlined. What is pointed at is the nearest real surface, not the flat house's button; up to 12 px beside a thing still counts for it. The curtains' outline is each panel's own; the window between them means them too.
- **Buttons and labels are wooden signs** (owner, 2026-12-23, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125), [#68](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/68); 2D and 3D alike): oak boards with a carved groove, modelled and rendered in Blender for both lights, their words stained dark into the wood. The words stay real text. **Every** button of the house is one (owner, 2026-12-25): also "Write a letter", "Seal & send", "Go on", "Play the intro again?", the laptop's, and "Leave the site?", which is a sheet of paper on a board of its own. Not boards, because they are part of a thing: Planty Foods' and the controller's own menus, the lines of the interests list, the numbers and tabs on the blueprint, and Runonrise's gold link in its own colours.
  - *Placed:* the top bar's boards hang by brass eyes from one walnut rail along the top of the screen; the way back hangs under All sections; the phone's Room settings hang from one another. Names and labels are smaller boards without hooks, never higher than the bar, never over one another.
  - *Small answers:* a hanging board swings from its hooks and comes to rest (0.95 s, 2 degrees at most); one that stands on its own lifts 2px; pressed, it goes in, with a soft knock when sound is on; one that is on stays let into the wood. A label drops onto its place. Reduced motion: none of these, only the light on the wood.
  - *Not wood:* what is paper or brass in the room stays so (the folders' own labels, the nameplate index, the panels, the leave dialog).
- **Decoration has no labels.** Props and pile pieces never show a hover label, cursor change or outline.

### Theme switch and mute toggle (HUD)
- **Theme switch:** a two-option segmented control, "Lamplit" / "Daylight", `aria-pressed` on each, persisted. The click sound is a light chain tick when sound is on.
- **Mute toggle:** a button with a drawn speaker glyph and visible text ("Sound on" / "Sound off"), `aria-pressed`. Turned off, it stays off for that visit; every visit opens with the sound on (owner, 2026-12-24). Visible from the first frame, before audio is unlocked. Default: sound on, but nothing plays until the first click.

### Leave dialog (GitHub, LinkedIn, any external link)
- Native `<dialog>`, `lg` radius, `--surface`. **Title: "Leave the site?"** for every destination, with a capital L (owner, 2026-12-10). Under it, the destination line that was the old per-destination title ("Open Ellison's GitHub?", "Ride over to LinkedIn?", "Open the Runonrise website?", "Open RetainIQ's original deployment?"), then the full destination URL in Mono and "Opens in a new tab. The room will wait for you."
- Actions (owner, 2026-12-10): **Off we go!** (primary) and **Cancel**. Escape = cancel. Focus starts on "Cancel", so Enter can't leave by accident.
- Opens with `window.open(url, '_blank', 'noopener,noreferrer')` from the confirm click (user gesture). The browser brings the new tab to the front, and the site stays open in its own tab. Any transition before the tab opens is at most 800ms, so it stays inside the click's user activation (WebKit allows about 1s). See [Leaving from the folder box](#leaving-from-the-folder-box-open-fade-then-the-new-tab). No iframes, ever.
- **Copy follows:** the `leave.title.*`, `leave.confirm` and `leave.stay` strings in [CONTENT.md](CONTENT.md) change to match when this is built.
- Without JS (plain view), external links are ordinary `<a target="_blank" rel="noopener noreferrer">` with a visible "(opens in new tab)" hint. Crawlers see real links.

### Brand badges (LinkedIn, GitHub, mailbox)

Decided by the owner in Step 1 ([#26](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/26)). Three objects carry a badge, so a visitor knows at a glance where each one leads: the bridge and the folder box carry an **official** brand mark, and the mailbox is shaped as the owner's own envelope icon. This replaces the Stage 1 rule that no GitHub or LinkedIn logo appears on the site. The official marks are **badges on the objects**, never the objects themselves: each object stays an original Blender model in the house palette. The owner's own envelope icon is the exception: it is not a brand mark, and the owner chose to make the mailbox itself in its shape.

| Object | Badge | Colors | Prominence |
|---|---|---|---|
| **Toy bridge and engine** (LinkedIn) | a small flag on the side of the bridge that **is** the official LinkedIn **[in]** mark, unmodified: no white cloth around it (owner, 2026-12-10) | the mark in official LinkedIn blue and white, as supplied; the track accents (rails, the flag pole cap) in LinkedIn blue | small, on the side; the bridge reads as a toy first |
| **Folder box** (GitHub) | the official **Invertocat** shape **carved into the front** of the box, unmodified in shape, the carved part filled solid black | the wood stays natural bamboo; only the carved part is colored (black) | **less prominent than the owner's name and the Runonrise hero folder**: smaller than the hero folder's emblem, never on the hero folder |
| **Mailbox** (contact) | the mailbox **is** the owner's own **envelope icon** (`envelope-mail.svg`), built as a 3D toy (owner decision, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)), with the red felt flag. No Gmail or other company logo ([#27](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/27)) | the icon's colors softened toward the room: linen body, periwinkle `#4A69C2` trim (distinct from LinkedIn blue), pastel pink cheeks; the flat icon file stays unaltered wherever it is used as an image | the whole object; it still reads as a mailbox (post and flag) |

Rules:
- **Official files only.** Each mark is **downloaded from the company's brand page, unmodified**: [LinkedIn brand: the [in] logo](https://brand.linkedin.com/in-logo) ([downloads](https://brand.linkedin.com/downloads)), [GitHub logo](https://brand.github.com/foundations/logo). The mailbox uses the owner's own envelope icon, copied as supplied. **Never redraw, recolor, outline, filter or distort a mark**; scale uniformly only. **No shadows, bevels, gradients or strokes are added to the mark itself** (the object around it is modelled and lit normally). The files were downloaded with the owner's OK, the owner accepting LinkedIn's terms ([#27](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/27)); exact files in [ASSETS.md](ASSETS.md#brand-badges).
- **Labels still name each one.** Hover, focus and tap labels: "Toy bridge · LinkedIn", "Folder box · GitHub", "Mailbox · Contact". The mailbox is a contact form, so its label says **Contact**, never "Gmail". The label text is the object's accessible name.
- **Color is never the only identifier.** Every badge sits beside text (the label, the section heading, the link text); the badge image has `alt=""` where the text beside it already names the destination.
- **Same badges in every view.** The plain view and the 2D house show the same small badges (LinkedIn on the LinkedIn link, GitHub on the GitHub section and link, the envelope icon beside the Contact heading, until 2026-12-12, when the owner asked for it to go: the Contact heading carries no icon now). The 3D room uses the same files as decals.
- **Leaving.** LinkedIn and GitHub links follow the leave-the-site rule (leave dialog, new tab, `noopener,noreferrer`, no iframes). The mailbox never leaves the site.
- **Credits.** The credits page says that the LinkedIn and GitHub logos belong to their owners and are used unmodified to mark links to those services.

### Loading screen: the path to the house

**Changed (owner, 2026-12-23, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)): the loading screen is the TV in the room.** "A short commercial break": the island below is what the TV on the bookcase shows, as **2D pixel art**, seen from so close that it fills the window. Where this and the older text under it differ, this wins.

- **The picture:** the scene's own Blender render brought down to 256 x 192 pixels in 40 colours (`scripts/compose-tv-loading.ts`; nothing is drawn by hand), a set's thin lines over it. Two birds cross, and come by again, and petals fall, a pixel at a time. In **Lamplit** the sun sets on the way (day, dusk, night, in beats) and the lamps come on, so it ends on the evening the room opens in; in **Daylight** it stays day.
- **It comes as a puzzle** (owner, 2026-12-24): 38 jigsaw pieces cut from the picture itself, of every size and shape (from a single block to a long L, crosses and steps; round, square, pointed, dovetailed and flat tabs: `src/plain/puzzle-cut.ts`). Ten lie at the edges of a dark table under **Press anywhere to start** (the whole window is that button). At the press they fly in from all sides: six pairs **bump** into each other, with a burst of square pixels, and are thrown apart; ten land **in each other's place**, shake, and slowly find the right one. After 4.3 s it is whole, the cuts fade, and the title, the sunset, the buttons and the music come (`src/plain/puzzle-plan.ts`, one plan for the picture and the sound). A click during it makes it whole at once; Let's go! (Enter, Space or Escape) goes on into the house, and Escape does so from the first screen. It waits for the press only because a browser keeps the page silent until then: where the page may play already, it comes by itself. **It comes every time the site is opened** (owner, 2026-12-24); the TV in the room leads to the main menu alone. Back from the room, and with reduced motion, it is whole already.
- **It is the house's main menu** (owner, 2026-12-23, evening). The words are real text: the title **"Ellison's House"** in Forge Arcade, its letters riding one wave (a sine, 1.1 s up or down, each letter 0.13 s after the one before; two lines in a narrow window). No description under the title ("just looks like a slap on"), and no sign over the picture (owner, 2026-12-24); the small signpost by the path is part of the art.
- **Time:** it stays until the visitor presses **Let's go!**, the one big yellow button (or Enter, Space or Escape; Tab, Shift, the arrows and a click elsewhere never leave). Pressed while the house is still loading, it goes as soon as the house is in. Once the house is in, the button hops and the loading line goes.
- **Sound:** on by default (owner, 2026-12-23). Browsers keep a page silent until its first click or key, so the first press starts the puzzle, and the menu's **arcade music** (a loop) fades in when it is together (owner, 2026-12-24: "the music should be playing after the puzzles pieces come together"). The pieces sound in the music's key (square waves and stepped noise made on the spot, nothing to download): a **crash** for a bump (a crunch, a thump, three bits flying off), two low notes for a wrong place, a click and a step up for each piece that is home, and a **ta-da** when it is whole, also when a click makes it whole at once. The music is downloaded before anything of the house (it came last, and ten seconds late on a real connection); it fades out on the way to the room, and the room's own ambience is quiet while the menu is up. The button says **Sound on** or **Sound off**, as the room's does, with a small light; every visit opens with **Sound on**, and turning it off lasts for that visit (owner, 2026-12-24). **Let's go!** plays an **8-bit power-up fanfare**, 5 seconds, whose last chord lands as the room does; muted, or not downloaded in time: silence, never late.
- **"I'm busy, just the resume"** (owner, 2026-12-24, [#130](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/130)): a small button beside the sound's. It opens the public resume in a new tab at once; it is the site's own file, so no leave dialog. What the visitor comes back to is the island saying **"Days and days of work... but sure, here's the resume."** over the buttons, until they go in: only for whoever pressed it, in the title's own pixel letters with no box round them, which fall from the sky one after the other and bounce (they wait until the visitor is back on this tab; with reduced motion they are simply there). The same file is **Resume (PDF)** in All sections and in the plain HTML.
- **Back to the menu:** the TV in the room is an object, "TV · Main menu", in the flat house and the 3D room: the camera goes into it the way it came out, and Let's go! comes back to it. The phone's room has it too since its camera was moved (2026-12-25); its Room settings keep their **Main menu** button. The 3D room rests while the menu is over it.
- **No Leave button** (owner, 2026-12-23): browsers don't let a page close a tab the visitor opened, so it could not do what it says.
- **The way out:** the camera draws back from the glass for 2.1 seconds, turning as it goes, until the TV stands on the bookcase and the room is where it always is; then the room's own buttons fade in. It ends on the real room exactly (`src/plain/tv.ts`, `warp.ts`; the corner round the TV is rendered 2.5 times as sharp, `art/scripts/render_tv_closeup.py`). In a tall window, whose room leaves the bookcase out, it ends close to the TV and the room fades in. A click or a key on the way hurries it.
- **Reduced motion:** the last picture and the title, still, and a 300 ms crossfade both ways. If the corner round the TV has not arrived, the old blur into the house.
- **Budget:** the pictures ≤ 150 KB together (100 KB as built, a third of the layers they replace); the corner round the TV ≤ 190 KB, fetched after them; the music about 350 KB and then the fanfare, about 60 KB, before the house's own files.

Owner brief, 2026-12-02. This **replaces every earlier loading screen idea** (the checkerboard-rug loader, percentages, "Unpacking the toy box", the 8-second message).

**When it shows.** Whenever a house view is loading and its files are not already cached: arriving in the 2D house, and loading the 3D room (including switching to it from the flat house). Never for the plain view, which is plain HTML. *Changed (owner, 2026-12-14: "it should be for everyone, no matter how many times someone visits"):* it shows **on every visit**, cached or not; it was skipped when the service worker already held the build's files. The cache still makes a return visit's files load faster; the 4-second minimum below keeps the scene on screen either way. No minimum display time and no artificial delay: it lasts exactly as long as real loading. *Changed (owner, 2026-12-12: "the cut scene BARELY lasts a second, which is a problem"):* it now stays **at least 4 seconds** (long enough to see the birds cross and the grass sway), its progress line fills over that time rather than jumping, a click or a key skips the rest once loading is done, and the blur into the room takes 1 s. A skip is not an audio unlock.

**Point of view.** First person at eye level (camera 1.65 m above the path, horizon at 45 to 50% of the frame height), a **fixed view**, as if standing on the path with the house ahead. **Never** an aerial, zoomed-out or sky view. No walking, no camera movement, no camera path, no parallax.

**Scene.** Bright daylight on a small, isolated island.
- A sandy path starts at the visitor's feet and leads straight ahead, rising gently, to the house in the distance at the vanishing point.
- **The house:** a simple cottage exterior that matches the bedroom inside: navy painted siding (`room-paneling`), linen trim, an oak-shingle roof, and, like the owner's own house (owner, 2026-12-04), a **front door in line with the path** (four panels in `room-lamp` red, brass knob, linen casing, a stone step where the path arrives) with the bedroom's window (same mullions, linen curtains) **to the left of the door** as seen from the path. It is the focal object, about 10% of the frame height.
- **The signpost** stands in the right foreground beside the path (see below).
- **Sakura trees** line both sides of the path (owner's choice and reference image, 2026-12-04, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): tall trees grown branch by branch (limbs that climb then spread, branches and twigs that arch over the path like a tunnel) with lacy blossom in small clusters along every twig, so the dark wood and the blue sky show through. **Petals fall from the trees to the grass** (owner, 2026-12-13, [#65](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/65)) and lie scattered on the path and in the grass, for a soft, ethereal walk. A short, fine, dense lawn fills the verges and sways gently, with only an occasional flower; it covers the island out to the shore on both sides (owner, 2026-12-13: there were bare patches on the sides). Clouds are few, wide, flat and airy. Birds fly from tree to tree.
- The sun shines high on the left; a few soft clouds; a big open sky over the top half.
- The **sea shows only at the horizon** (a thin band) **and through gaps between the trees**, so it reads as an island without becoming a beach scene.
- Palette (render only, not UI tokens): blue sky, teal sea, warm sand path, fresh greens, sakura pinks (soft pink and pinkish white blossom, dark bark). The flowers pick up the room's accents (lamp red, pastel yellow, pastel pink, chambray), so the walk and the room feel related. Always daylight, whatever the theme; the theme applies once inside.

**Signpost.** The street-sign layout from `Sign_Reference.webp` (layout only): a grey pole with a green cap and one dark panel (`sign-panel`) with a green arrow tab (`sign-green`) at its far end (as built since #65: above the right post, away from the path), carrying a dark arrow (`sign-arrow`) pointing up the path toward the house. The panel reads **exactly "Ellison's House, 1.3KM Away"** (as built: in two lines, see below), white Nunito 800 (`sign-text`, 11.59:1 on the panel), never smaller than 16px on screen. It is **static**: no countdown, no changing distance. The text is **live HTML over the art** (one element whose text is exactly that string); the render itself has a blank panel. *As built (2026-12-12, [#43](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/43)):* the sign stands 8 m from the camera, not 15, and its panel (1.5 m, plus the arrow tab at its far end, on an arm reaching out over the path's edge, with a thin linen border) is big enough for the text itself: "Ellison's House," over "1.3KM Away", two lines laid straight on the rendered panel with no box of their own, at 30% of the panel's height and never under 16px (it fits a 375 px phone). One element, exactly that string. The earlier build drew a dark HTML box twice the panel's size, which read as stuck on. *Moved beside the path (owner, 2026-12-13, [#65](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/65): "it's right above the path, should be right beside the path"):* the sign is now a trail sign on the right verge, 20 m up the path: a dark board (2.1 × 1.2 m, thin linen border) on two grey posts, the right post rising into the green arrow tab, nothing over the path. Beside the path a narrow phone has room for a board about 120 px wide, so the text runs in three lines, "Ellison's" / "House," / "1.3KM Away" (the same words, one element), at 24% of the board's height and never under 16px (it fits a 360 px phone). *The original design back, with Blender letters (owner, 2026-12-13, [#65](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/65): "revert the sign back to its original design" and make the words "actual blender letters ... instead of letters typed onto it"):* the street sign is back (grey pole, green cap, one dark panel with a thin linen border on a two-arm bracket, the square green arrow tab with its dark arrow at the far end), standing on the right verge 20 m up the path, the panel reaching away from the path, so the tab is at its right end and nothing hangs over the path. The words are **Blender text** on the panel, "Ellison's House," over "1.3KM Away", white Nunito 800, raised a few millimetres, rendered with the scene. The page keeps one element whose text is exactly "Ellison's House, 1.3KM Away" laid over the rendered words in the same two lines, unpainted (transparent), so screen readers, search and text selection still read it; it is no longer drawn by the page. The owner chose this over a three-line panel knowing the letters are small on phones (about 11 px on a 390 px phone, about 15 px on a 1440 px laptop): beside the path a phone shows only a narrow strip of verge.

**Progress cue.** A **thin 2px progress line** along the bottom edge (`room-paneling-deep` on a `room-linen-shade` track) that grows with real loader progress, and a small **"Loading"** label (Label type on a `--surface` chip, bottom left) in a polite live region (`role="status"`). Nothing more: no percentage, no tips, no spinner. When loading completes, the live region says "Loaded".

**Transition.** The moment real loading finishes, the scene **blurs and dissolves into the house**: the loading layer goes from `filter: blur(0)` to `blur(12px)` and from opacity 1 to 0 over 700ms while the room fades in beneath it. **No "Come in" button**; nothing to click. Focus then moves to the house's first heading (the wall sign).

**Sound.** The loading screen is silent unless its **Sound on** button is pressed ([#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125), above). Any other click on it doesn't unlock audio: without that button, **the first click inside the house** is the unlock gesture and starts sound.

**Controls and accessibility.** Two buttons, **Sound on** and **Skip** ([#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125), above), each at least 44 px high with a visible focus ring; no Plain view link ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)). The failure card below takes over if loading stalls. The name, the role and the sign are real text that screen readers can read; the art is decorative (`aria-hidden`).

**A new version while it opens.** If a file is gone because a newer version of the site has taken this one's place, the page opens again by itself, once, as the new one (2026-12-24; `src/boot/boot.ts`): no failure card, no plain page. **Failure state.** If a required file fails to load, or progress doesn't move for 15 seconds, the line and label are replaced by a `--surface` card announced with `role="alert"`: **"The house didn't load. Here is everything as plain text."** (proposed for [#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40); owner to approve in the Step 3 PR), with **Try again** (primary, reloads the house). The loading layer then fades out and the plain HTML underneath is revealed, so the content is always reachable. When the 3D room fails, a second button, **Flat house**, goes to the 2D house instead.

**Reduced motion.** A single **static still**: no birds, no sway, no falling petals. A simple **crossfade** (opacity only, 300ms, no blur) into the house.

**Two versions, both tiny, both loaded first:**

| Version | Used for | Made of | Budget (transferred, compressed) |
|---|---|---|---|
| **2D / phone** | arriving in the 2D house on every device; always on phones | **layered stills rendered from the same Blender scene and camera** (see the 2D art list) with light ambient motion: birds as sprites, gentle sway | desktop **≤ 340 KB** total (AVIF layers + bird sprite sheet); phones **≤ 300 KB**, every layer at the full 1920 × 1080 / 1080 × 1920 (owner, 2026-12-12, #63: "it has to be at least 1920 x 1080"); motion in CSS, ≤ 3 KB JS |
| **3D scene** | loading the 3D room (tablets and up only; never phones) | a tiny realtime version of the same scene and camera | **≤ 450 KB** (GLB + KTX2) on top of the renderer core (three + r3f, ≤ 220 KB gz, which the room needs anyway); ≤ 60k triangles, ≤ 30 draw calls |

- **Seamless start for 3D:** the 3D version first shows the 2D layered still (same camera, same render, usually cached from arrival) and swaps to realtime when its few files arrive, with no visible jump.
- **Motion:** 2D: 2 or 3 bird sprites (a 6-frame flap) glide between fixed tree positions every 6 to 10 seconds; the grass and flower layers sway with a ±1° skew on 4 to 7 second loops, out of phase; petals fall from the trees to the grass (#65): one Blender petal tumbling through eight frames is a sprite sheet, and about 26 petals on desktop (12 on phones), each sized by how far away its tree is (true perspective at 1.6 times life size: about 16 px from a near tree, 4 px from the far avenue; owner, 2026-12-13: "a lot smaller, depending on where the tree is"), each let go of blossom the camera can see, sway down their path from the render over 6 to 16 seconds with a choppy tumble (a frame held a beat, like the birds), rest flat on the grass, fade and fall again, out of step. 3D: instanced grass and flowers sway in the vertex shader; birds are vertex-animated along fixed tree-to-tree curves.
- **Phones** get the 2D version at phone sizes. The composition keeps the path, house and signpost inside a central 9:16 safe area, so phones use a portrait crop of the same render. Phones still land in the 2D house, never 3D.
- **Load priority:** the loading scene's files are preloaded in the HTML head with `fetchpriority="high"`, before any house art, any JavaScript beyond the small loader, or any audio.

### Section map: what opens what

The same object opens the same section in the 2D house and the 3D room. In the plain view, each row is a section of the page.

| Section | House object (2D and 3D) | Kind | Notes |
|---|---|---|---|
| Name, role and About intro | wooden wall sign and welcome note above the bed | fixed, not clickable | real `<h1>` and `<p>` text over the art |
| All sections (index) + About intro | brass nameplate on the toy box lid | fixed, clickable | keyboard-accessible full index |
| Projects | building blocks | spilled toy | one block per project; skill stickers on each card |
| Skills | stickers on the GitHub folders and the folder box side | fixed, hoverable | highlight every folder that uses the skill |
| Skills: Coursework and extras | sticker-covered laptop on the desk | fixed, clickable | skills with no public repo |
| Research | crocheted flasks | spilled toy | one flask per research item |
| Experience | Runonrise hero folder + flasks | folder in folder box; spilled toy | the research assistant role lives with the flasks |
| Hackathon Projects | controller | spilled toy | |
| Photos | photo prints pile | spilled toy | gallery |
| Achievements | floating shelf with four trophies | fixed, clickable | exact resume wording |
| Education | paper stack on the desk | fixed, clickable | |
| Interests | paper stack on the desk | fixed, clickable | five sheets, one per interest ([#4](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/4)) |
| GitHub | bamboo hanging-folder box | fixed, clickable | real public repo data; Runonrise hero folder first |
| LinkedIn | toy bridge and engine | fixed, clickable | runs a lap of its loop |
| Curtains (2026-12-22, #101) | the window's linen curtains, 3D room only | fixed, clickable | drawn over the window or opened again: the room's light changes with them. The front door is no longer an object |
| Ceiling light (2026-12-23, #101) | the switch left of the front door, 3D room only | fixed, clickable | the round lamp on the ceiling, on or off |
| Contact | mailbox | fixed, clickable | letter form |
| The Blueprint (2026-12-23, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)) | the Portfolio Forge folder on the front door | fixed, clickable | where everything is, and how the house was built. First in the index |
| Start here (2026-12-24, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)) | the same folder, until it has been opened once in the visit | light round its edge, a label | owner: "start glowing at first glance, so they don't have to start searching". The folder blinks (owner, 2026-12-24: once every 1.1 s, a strong line of light along its exact shape and a faint glow round that; the light goes with the folder, as it swings and as the 3D room moves with the mouse, and gives way to its ring while it is pointed at) and says "Start here · The Blueprint"; opening it ends that; the first time it is opened its 13 places light up one after the other, on the plan and in the list, in about 2.5 s, and any choice stops it. A phone's room has no door, so All sections shines there. Reduced motion: a steady light, no tour |
| Where it all began (2026-12-23, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)) | the framed photo above the bookcase | fixed, clickable | the RetainIQ photo, whole, and its plaque |

### Signature component: the toy-by-toy spec

Each object below is specified once and appears in **both house views**. The 2D house uses the same states, sounds, timings, keyboard order and panels; only the motion source differs: where the 3D room uses physics, the 2D house uses choreographed arcs and spring keyframes (see Layout, 2D house), and "lift 1 cm" becomes a few pixels of upward motion. Physics numbers below apply to the 3D room only. The fixed vs spilled split below is confirmed ([#11](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/11)).

Shared rules for all clickable objects:
- **States:** idle → hover/focus (lamplight outline, 2px screen-space; hover label; hover sound) → active (section opens) → returned (inside box, spilled toys only).
- **Keyboard:** every clickable object is an entry in one roving-tabindex object list (arrow keys move, Enter/Space opens, Escape closes and returns focus to the object). Focus plays the hover sound and shows the hover label. Order: nameplate → (spilled toys, once out) blocks → flasks → controller → photo prints → (fixed objects) trophy shelf → Education papers → Interests papers → laptop → folder box → bridge → mailbox. Stickers are reached inside the folder box and laptop panels, not in this list.
- **Touch:** `pointerdown` plays the hover sound and shows the label, `pointerup` opens. A press-and-hold over 300ms starts a drag (spilled toys only).
- **Drag (spilled toys only):** pointer movement over 6px turns a click into a drag. The toy becomes kinematic, follows the pointer on a plane 15 cm above the rug, and is thrown on release (velocity clamped to 3 m/s). Dropping it over the box opening (the rim glows lamplight while hovering) puts it away. In the flat house the drop counts over the box as drawn, once the toy has been carried at least 40px; otherwise it springs back ([#85](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/85)).
  - *As built in 3D (Step 5, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80)):* the toy in the hand keeps a real body and hangs about 1 cm over the rug, not 15 cm, so it ploughs through the loose pieces and knocks the other toys; at the box it climbs the front and goes over the rim. Picked up, it first slips free of whatever it lies under or against (130ms). Let go, it is thrown at the hand's own speed (at most 3 m/s) and everything is still again within about 5 s. Let go over the open box, or thrown in, it drops inside and the box hops. Its button, hover label and outline move to where it now lies, and Tidy up collects it from there. Under reduced motion it goes into the box or back to its pad, never thrown.
  - *Each toy its own way:* the Golazo26 cube rolls on like a ball; the other blocks tumble; a flask flops and rights itself like a weighted toy; the controller clatters, and clicks if it lands on its buttons; the prints square up in the hand, slide flat and fan out again.
- **Put back:** drag into the box, use the "Put it back" button in the toy's panel, or **Tidy up**: the toys go back **as a kid puts them back, one at a time** (owner, 2026-12-17): the one nearest the box first; each is picked up (it lifts and tips a little), carried over the box and dropped in with a soft wood thunk, and the next is picked up as the one before drops (a pick-up every 400ms, 700ms from pick-up to thunk; `src/house/tidy.ts`, shared by both views). In 3D the toys lie in the box, seen through the open top, until the lid shuts. When the last toy is in, the lid closes with a slower creak and a soft thud. Tidy up does not touch the decorative pile.
- **Reduced motion:** no spill, no throws, no camera dolly. Toys appear already on their pads, the lid is simply open, panels fade in over 150ms, and Tidy up removes toys with a short fade.

#### 1. Toy box: entry, with the nameplate index
- **Reference:** ToyBox.webp: cream painted body, engraved serif lettering, oak lid with stays, plinth base, notched rim. Front engraving reads **"Ellison's Toys"** (wording confirmed in [#7](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/7); mixed case, Bagel Fat One and the painted fill chosen by the owner in [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)), duplicated in the DOM as the box's accessible name.
- **Idle (closed):** sits at the back of the rug, lid closed. Hover: lid lifts 2° and settles; sound: a tiny lid rattle.
- **Click (box body):** lid swings open 0°→105° over 600ms with ease-out and a 3° overshoot; the **creak** starts on the same frame and matches the swing length. At 250ms, toys leave the box with an upward and forward impulse in a **guided spill**: each toy has a landing pad (a clear patch on the rug), and a gentle horizontal spring that fades out after the first bounce steers it there, so spills look natural but toys end within about 10 cm of their pads and never inside the pile. Toys settle in ≤3s; anything still moving at 3s is put to sleep.
- **Bounds** (3D room, owner, 2026-12-17, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80)): the toys and the loose pieces may leave the rug. The room itself stops them: its walls, the bed, the desk and chair, the bookcase, the curtains and the plant are solid (`src/room3d/floor.ts`), and toward the camera the floor ends where the picture does. The places no one can see (behind the toy box, behind the bookcase) are filled in, so a toy never comes to rest out of sight. Off the rug a toy lies on the boards, 12 mm lower, and its shadow with it. Tidy up brings every toy back from anywhere.
- **The box is solid** (owner, 2026-12-17): a held toy stops at its walls, a thrown one bounces off, and a toy that is put away rises above the rim before it crosses it and comes in from the front or a side, never through the raised lid. Inside, each toy has its own place. Every toy's body is the size it is drawn. The prints fan out only where there is room for the fan; against something they stay a stack.
- **Nameplate (lid top):** a brass plate with "Index" engraved. It is a separate clickable object, available whether the lid is open or closed. Click, Enter or tap opens the **index panel**: the About intro (final, [#5](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/5)) and then a list of every section as real links (`<nav aria-label="All sections">`). Choosing one opens that section directly (and opens the box first if the section's toy is still inside). Hover sound: a light brass tick.
- **The index is the nameplate itself** (2026-12-22, [#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100); no beige panel): the brass plate comes up in front of the blurred room, a screw in each corner, with the About intro and every section cut into it (three columns, two on phones, all in sight without scrolling at 1440 x 900 and 390 x 844). A light crosses the name pointed at. The same popup opens from the nameplate, "All sections" and the skip link, in the 2D house and the 3D room. Reduced motion: the plate only fades in, and no light crosses.
- **Physics:** static compound collider (floor, four walls, rim); lid is kinematic and animated, not simulated.

#### 2. Building blocks: project headlines
- **Reference:** BuildingBlocks.webp, natural beech: cubes, bricks, arches, triangles, cylinders.
- **Size** (owner, 2026-12-04, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): the blocks are 1.5 times the standard toy scale (unit-block ratios × 1.25 × 1.5; the cube is 13 cm), so the inlays read from the room camera.
- **Count:** one block per headline project: four (Golazo26, V.A.U.L.T., FloodNet Jamaica, PomodoroCritter; [#20](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/20)), each a different shape, the project's initial engraved on one face. Blocks are beech and at least twice the size of any pile brick, so they never read as part of the pile.
- **Theme inlays** (owner, 2026-12-04, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): each block carries one small inlay that tells its project's theme. Every inlay is a real separate piece set into a pocket cut in the wood, with a hairline seam around it and its own material, so it never reads as drawn or painted on. No outside logos.
  | Block | Inlay | Materials | Hover detail |
  |---|---|---|---|
  | Golazo26 (cube, sports) | a ball in marquetry on the top face: walnut pentagons in a linen disc, stitching carved between them; pitch lines (halfway line and centre circle) as linen stringing on three sides | `room-walnut`, `room-linen` | the block rocks once, like a nudged ball |
  | V.A.U.L.T. (brick, anti-fraud) | a round brass vault door on the front, proud of the wood, with two hinges, a ring groove, tick marks, a keyhole cut through and a knurled dial; the V moves to the right half | `room-brass` | the dial clicks round one notch |
  | FloodNet Jamaica (arch, flood monitoring) | **separate flood-wave blocks** (owner, 2026-12-04, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): five loose wave-shaped toy blocks stand around the arch block like floodwater rising round it: a long deep wave and a lower light wave in front, a taller wave behind, one at each end. Each is a thick wooden profile with a rolling crest and a separate cream foam cap; they are their own objects (they tumble with the block in the spill). The arch block itself is plain wood with its engraved mark; the earlier inlaid water band and tide marks are kept hidden in `ARCHIVE_floodnet_inlay` | glossy lacquer in three blues: deep `#3D6A96`, mid `#6E93AE` (`room-chambray`), light `#9DBBD0`; foam caps in linen | the wave blocks rock gently on hover |
  | PomodoroCritter (triangle, study timer) | a lobed tomato-timer dial in red lacquer on the slope, minute ticks carved round its rim, a green calyx and stem on top; a linen index pointer inlaid above it | `room-lamp`, `folder-olive`, `room-linen` | the dial ticks one notch |

  The moving parts (vault dial, tomato dial with its calyx) are separate objects with their origin on the turning axis. The 2D renders use the full detail; the 3D room's `toy-blocks.glb` uses a simplified block with the inlays baked into its color, normal and AO maps, keeping only the two dials as small meshes, within the 600-triangle budget per block.
- **Hover/focus/tap:** **blocky wood clunk**, two hardwood blocks knocked, 80–150ms, 4 round-robin variants, ±5% pitch.
- **Click:** opens Projects with that project's card expanded first. Skills appear as chips on each card.
- **Block and folder** (owner, 2026-12-04, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): the block is the project's story; its repo is also a folder in the folder box. When a project has a public repo (`repo` in the content file: Golazo26, V.A.U.L.T, PomodoroCritter), its card links to that folder ("See its folder") and the folder links back ("Read about the project"), in every view. FloodNet Jamaica has no public repo, so its card has no folder link. In the house, "See its folder" opens the folder box with that folder lifted.
- **Physics:** dynamic; colliders are cuboid, cylinder or convex hull (triangle prism, arch as 2 cuboids); density 0.65 g/cm³; friction 0.6 (0.85 on rug); restitution 0.15.

#### 3. Crocheted flasks: research (and research experience)
- **Reference:** FlaskToys.jpg: Erlenmeyer-shaped amigurumi, colored bulb, white neck, stitched face.
- **Count:** one flask per research item (the GraphTCR-Mamba paper, the GenTensor Lab research assistant role, and optionally one per pipeline story; exact list in CONTENT.md).
- **Built** ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): two amigurumi Erlenmeyer flasks about 16 cm tall: a flat magic-ring base, a round bulb that dominates, a straight neck and a soft lip, with every crochet round a real ridge in the geometry and single-crochet V stitches in the yarn shading. The lower bulb is the colored "liquid" (plum `folder-plum` for the GraphTCR-Mamba paper, olive `folder-olive` for the GenTensor Lab role), white `room-linen` yarn above. Each has an embroidered face in dark thread (two eyes, a smile) with blush cheeks in `pastel-pink`, and a few white French-knot bubbles in the liquid. The paper flask sits on the rug to the right of the toy box, the RA flask at the front between the brick and the arch, both turned to face the camera. The 3D export drops the subdivision and carries the stitches as a normal map, within 2,000 triangles each.
- **Hover/focus/tap:** **cute bubbly sound**, a soft bubble "blup" with a short glug tail, 150–250ms, 4 variants, ±8% pitch. Quieter than the blocks.
- **Click:** opens Research. A tiny squash (95% height for 120ms) on click.
- **Physics:** dynamic; compound collider (sphere for bulb, capsule for neck); light (≈30 g); restitution 0.05; linear damping 0.6, angular damping 0.8, so it flops instead of bouncing. Collisions are nearly silent (soft yarn thump).

#### 4. Controller: hackathons and game jam
- **Reference:** GamecubeController.jpg, for **material only** (smoked translucent plastic). The shape must be generic: symmetric two-grip body, two identical round thumbsticks, a plus-shaped d-pad, four identical round face buttons with no letters or colors, two shoulder buttons. No asymmetric button cluster, no kidney buttons, no yellow stick, no logo.
- **Hover/focus/tap:** **soft plastic click**, a single button press, 50–90ms, 3 variants, mixed 6 dB under the blocks.
- **Click:** one face button depresses (60ms); opens Hackathon Projects.
- **Panel content** (exact entries in [CONTENT.md](CONTENT.md)): ThunderHacks II 2026 (Team: Bytes of the Round Table) with three entries, **Ascent** (CBN Crash Game), **Forest You Forgot** (the Game Jam entry; repo "Forgotten Acorns") and **V.A.U.L.T.**, under the resume's wording "Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table)"; ThunderHacks 2026 with **RetainIQ** ("The original (legacy) version of R.I.S.E CRM by Runonrise"), linked as **"Original deployment (sign-in only)"** with the note "The CRM behind the sign-in is not available." ([#24](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/24)): it goes through the leave dialog like every outbound link, opens in a new tab and is never embedded; Bram-Hacks 2025 with FloodNet Jamaica. Teammates' repos are linked with the team credited.
- **Thumbnails** (owner, 2026-12-02): five team screenshots, processed for the web ([ASSETS.md](ASSETS.md#hackathon-thumbnails-team-screenshots)). One primary per entry (Ascent title card, Forest You Forgot gameplay, V.A.U.L.T. card); Ascent's gameplay and Forest You Forgot's title screen are second images, shown smaller after the primary. Always **uncropped** (`object-fit: contain`, own aspect ratio), with alt text and the credit "Team: Bytes of the Round Table" (`--ink-muted`, Body small) under each; clicking one opens it full size in the gallery lightbox. The plain view shows the same images inline. RetainIQ and FloodNet Jamaica have none.
- **Physics:** dynamic; 2-piece convex hull; ≈200 g; friction 0.5; restitution 0.2. Hard-plastic collision tier.
- **Built** ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): a symmetric two-grip shell about 19 cm wide (×1.25 toy scale), modelled from one smooth outline, domed on top, grips that hang slightly lower so it rests on them. Two identical sticks (a post and a dished cap with a knurled rim) sit in raised collars, a plus-shaped d-pad on the left and four identical round face buttons in a diamond on the right, each in a molded well cut into the shell, and two shoulder buttons that follow the shell from a slim lip on the top edge over it and down the back face (reshaped 2026-12-18, owner: they should lie downwards, not sit on top as two bars; `build_controller_shoulders.py`, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80)). No letters, colors or logo. Smoked plastic `#6E7378` at alpha 0.88 over a darker inner shell and a dim circuit board, with a slightly darker edge where the plastic is thickest. Buttons are separate meshes with their origins on their axes, so the 60ms press is a move along the axis.

#### 5. Envelope mailbox with red flag: contact letter
- **Shape (owner decision, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)):** the mailbox **is the owner's own envelope icon** (`envelope-mail.svg`) built as a 3D toy, replacing the cedar cabin mailbox: a chunky, rounded envelope body with raised piping around its front and along the V flap, two button eyes, a stitched smile and felt cheeks, all following the icon's own layout. It stands on a slim periwinkle post with a small rounded cup under the envelope and a soft linen pebble foot ringed with periwinkle piping (owner request, [#41](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/41), replacing the cedar post and crossed feet from the old mailbox), and keeps the red felt flag on a brass pivot, so it still reads as a mailbox. Mailbox.jpg now informs only the post and the flag.
- **Colors (owner decision):** the icon's colors softened toward the lamplit room: a linen body (`room-linen`), a softer periwinkle trim `#4A69C2` for the piping, eyes and smile (kept apart from the LinkedIn blue on the bridge nearby), pastel pink felt cheeks `#F2B6BF`, the red felt flag `#C8322A`, brass pivot, cedar post.
- **Placement:** fixed on the rug's front-left corner, with a clear patch.
- **Badge:** the object itself is the owner's envelope icon (no Gmail or other company logo); the flat icon file is no longer shown beside the Contact heading (owner, 2026-12-12). Hover label "Mailbox · Contact" (it is a contact form). See [Brand badges](#brand-badges-linkedin-github-mailbox).
- **Hover/focus/tap:** a light padded tap on the flap, 60ms.
- **Click:** the **V flap lifts open** (0°→110° about its top edge, 550ms) with a soft hinge **creak synchronized** to it (sample trimmed so its onset is at 0ms and its length matches the swing). A letter slides up out of the pocket under the flap (300ms) and the camera frames it. Copy on the letter: "Would you like to send a note to the owner of this lovely home? Short and sweet." Fields: name, email, message (max 1,000 characters), hidden honeypot.
- **Send:** "Seal & send" (primary). On success the letter folds into an envelope (400ms), slides into the pocket, the flap closes (creak, shorter), and the **flag raises** 0°→90° with a felt-on-wood clack: mail is out. Text confirms: "Your letter is in the mailbox. Ellison will reply by email." On error the letter stays open with the message and nothing is lost. Rate-limit message: "The mailbox is full for now. Try again in a few minutes."
- **An empty box** (owner, 2026-12-23: "don't make it a default pop up"): in the house the browser's own bubble never shows. Each box that is empty or wrong shakes once and gets a red note of Letty's under it, its first words hopping in letter by letter in Bagel Fat One; the focus goes to the first, Letty worries, and nothing is sent. A note goes as soon as its box is put right. For assistive technology it is the box's error, starting with "Error:". Contrast: `#FFFAF0` on `#B3261E` 6.3:1, `#FFE14D` 5.0:1. Reduced motion: no shake, no hopping. Without JavaScript the browser's own check still works.
- **Physics:** static; flap and flag are animated, not simulated.
- **Built** ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): about 22 cm tall, turned 20° toward the camera. The body is the icon's rounded rectangle (15 × 11 × 7 cm, generously bevelled); the piping, eyes, smile and cheeks are raised geometry placed from the SVG's own coordinates. The flap is a padded plate with its own V piping; its origin is on the hinge along the top front edge (open = 110°). Under it, a real pocket is cut into the body with a darker lining, and a letter waits inside; the sealed envelope is a hidden part for the send animation. The flag's origin is on its pivot (up = 90°). `art/scripts/build_envelope_mailbox.py` rebuilds it. The earlier cedar cabin mailbox is kept, hidden, in `ARCHIVE_mailbox_cedar`.
- **As built, it talks** (Step 5, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), [#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100); owner, 2026-12-22: "It has facial expressions too ... it talks saying hi, I'm so and so, do you want to send some mail to the owner of this house?"). Its own popup, `src/house/MailboxPopup.tsx`; no panel at the side.
  - **The view** goes face to face with it, square to its front: on wide screens it stands on the left with its words and the letter beside it; on phones it stands on top, the letter under it, so its face is always in sight. The flat house's picture and the 3D camera use the same place and lens (`CAM_closeup_mailbox_*`, `SHOTS.mailbox`). The front door behind it is shut ([#101](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/101)).
  - **Its face:** up close it has eyebrows and a light in its eyes; from across the room it keeps the icon's plain face. It blinks every few seconds, talks (two mouths), looks at the letter while it is written in, worries (tilted brows, a wavy mouth) when something is missing or the letter could not go, and beams once it is sent. Parts: `art/scripts/build_mailbox_face.py`.
  - **Its voice:** what it says writes itself out in a speech bubble (27 ms a letter, a breath at commas and stops) while it babbles made-up syllables, no real words, synthesized for this site (`scripts/synth-voice.py`, `src/house/voice.ts`); the flasks will share it at other pitches. All of the line is there for assistive technology from the start.
  - **The letter:** it says hello once a visit, with **Write a letter** ready from the first moment (focused, so Enter is enough); after that it goes straight to the letter. The flap opens (0.34 s), the letter slides up and comes to the visitor (ready at about 1 s): the section's own form, moved here, so what is written stays if they leave and come back. **Seal & send:** the letter folds and goes back in, the flap shuts, the flag goes up (1.2 s) and stays up in the room.
  - **3D:** the real mailbox moves (`src/room3d/mailbox.ts`), a finer copy made to be looked at closely (`art/scripts/export_mailbox.py`).
  - **Reduced motion:** the whole line at once, no babble, no blinking; the flap, letter and flag change at once.
  - Contrast: ink `#1C2233` on the bubble `#FFFAF0` 15:1; white on **Write a letter** and **Seal & send** `#3A55A8` 6.9:1.

#### 6. Photo prints pile: event photos

*Moved (owner, 2026-12-12: "photos are impossible to reach"):* the prints lie at the front of the rug, in front of the blocks, at 1.3× their size, where nothing covers them on either camera.
- **Reference:** PhotoPrints.webp: white-bordered prints scattered on wood.
- **Placement:** a stack of **5 prints** (the approved photos) spills as one compound body and fans out slightly on its pad. Each print is cut to its photo's own shape (three landscape, two portrait), so no photo is cropped to fit a print.
- **Hover/focus/tap:** **subtle paper shuffle**, 200–300ms, 3 variants, quiet.
- **Click:** *since 2026-12-22 ([#94](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/94)) each photo lifts off the rug and its story writes itself in beside it; see [Motion and reaction details](#motion-and-reaction-details-owner-2026-12-10), Photo prints. Before that:* opens the gallery, a 2D lightbox over the dimmed scene. Prints are laid out at ±2° rotation (0° in reduced motion). *As built (owner, 2026-12-12):* the panel shows the photos as **a pile of prints** to shuffle through (see the 2026-12-12 decisions log); every photo now has its caption (owner, 2026-12-12), which replaces the three-caption rule below. **Visible captions only on three photos** (final, [#15](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/15)): ThunderHacks II 2, Beach and Research Assistant 1, word for word from [docs/content-notes.md](docs/content-notes.md), **in italics, never ending with a period** (a `<figcaption>` styled `font-style: italic`, Body size, `--ink-muted`). ThunderHacks II 1 and Bram-Hacks 2025 have **no visible caption**. All five keep their alt text. Arrow keys move, Escape closes, each image has written alt text. Opening plays a fan-out sound.
- **Uncropped, everywhere:** the whole frame is always shown, in the prints, the lightbox (`object-fit: contain`, never `cover`, no zoom-to-fill) and the plain view's photo list (each image keeps its own aspect ratio). The Bram-Hacks photo keeps its photo-booth border.
- **Which photos** (owner selection, [#15](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/15)): ThunderHacks II 1, ThunderHacks II 2, Beach, Bram-Hacks 2025, Research Assistant 1. **Held back:** ThunderHacks II Win and Research Assistant 2. Held-back files are never copied into the repo or the build: `.gitignore` blocks their names in any format or size, and the photo build step reads an **allowlist** of the five approved files and fails if a held-back name appears. Captions and alt text are final in [docs/content-notes.md](docs/content-notes.md).
- **Redactions (default in the photo build):** ThunderHacks II 1: the lanyard name badge is blurred so no name is legible. ThunderHacks II 2: the projected browser's tab strip, address bar and bookmarks bar are blurred so no tab titles, usernames or local addresses are legible; the dashboard stays visible. Bram-Hacks 2025: unchanged (the sponsor logos stay). Blur regions are defined **by position in the photo build config** (normalized to the oriented image, so they survive resizing), applied to the full-size pixels before any resize, with a Gaussian radius of at least 2% of the image width and a feathered edge (about 1% of the width) so it never reads as a hard box, and checked by eye at 200% zoom. Each photo entry says whether it **requires** redaction; **the build fails if a photo that requires a blur has no region.** The unblurred originals never enter the repo or the build. Starting regions are in [docs/content-notes.md](docs/content-notes.md).
- **Images:** all EXIF and location data stripped at import (of the five, Beach and Research Assistant 1 carry GPS today); orientation is applied to the pixels first, so stripping can't rotate a photo. Desktop: 1600px long edge (never upscaled; ThunderHacks II 2 stays at its 1284px source), AVIF + JPEG fallback, ≤ 180 KB each. Phones: 1080px variants (see the phone rules). Loaded only when the gallery opens. Only photos where everyone shown is comfortable being online.
- **Physics:** dynamic thin cuboid; ≈50 g; friction 0.9; restitution 0; paper collision tier (soft slap).
- **Built** ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): five prints, 12.5 cm on the long edge (×1.25), each cut to its own photo's ratio (ThunderHacks II 1, Research Assistant 1: 4:3; ThunderHacks II 2: 1284:945; Beach: 3:4; Bram-Hacks 2025: 2:3), a white satin border 6% of the short edge, 0.4 mm paper with a duller back, and a 2.5° curl. Fanned on the rug's right side, ThunderHacks II 1 on top. Each print's image area has its own material (`MAT_print_<photo>`) whose image is left empty: it is filled only from the photo pipeline's processed, redacted 512 px files once that pipeline runs, never from the originals.

#### 7. Toy bridge: LinkedIn
- **Reference:** ToyBridges set, **shape language only**: elevated track on rust trestles, a tunnel hill. No Thomas characters, faces, logos or set-specific pieces.
- **Placement:** fixed: an oval loop of track on the rug's left third (owner, 2026-12-16, [#76](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/76): "like a classic motorized track set", instead of a track out the door). The far side, by the wall, is the raised span; the near side runs through a tunnel hill. A simple faceless toy engine is parked just out of the tunnel's front mouth, facing the room.
- **Badge:** a small flag on the side of the bridge with the official LinkedIn [in] mark, unmodified, in official blue and white; track accents in LinkedIn blue. Hover label "Toy bridge · LinkedIn". See [Brand badges](#brand-badges-linkedin-github-mailbox).
- **The flag is the logo itself** (owner, 2026-12-10): the flag is a stiff panel cut to the [in] mark's own rounded-square outline, with the official file on its face, on the navy pole. It is not a picture on a white cloth. Nothing about the mark changes: uniform scale only. It never bends or flutters. When it moves (see [Motion and reaction details](#motion-and-reaction-details-owner-2026-12-10)), it swings as one rigid piece about its pole. **Built** (2026-12-16, [#76](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/76), `art/scripts/build_flag_panel.py`): a 2.5 mm panel cut to the outline measured from the official file (the rounded square, 5.4 cm, corners as in the file), the file on its front, the mark's own blue `#2867B2` on its back and edges. The file's ® ring is left off (owner, 2026-12-16, [#78](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/78)): it was a small separate disc floating beside the square, and the owner chose the square alone. The panel flies from the pole hinged on its left edge as the camera sees it. Its origin is on the pole's axis, for the swing. The cloth flag's mesh stays in the file as `bridge__flag_cloth_v1`.
- **Hover/focus/tap:** wooden track click-clack (two quick ticks), 120ms.
- **Click:** the engine runs one lap of the loop (soft chug loop), round the front curve, up over the bridge and through the tunnel, while the leave dialog opens ("Ride over to LinkedIn?"). **Confirm:** the new tab opens immediately (inside the click gesture) and the engine finishes its lap with a short toot. **Stay:** it finishes the lap and parks. A click during a lap only asks again. *2D:* the lap is 23 rendered points round the loop plus the parked frame, each held 170 ms (about 4 s, the house's choppy held-frame style); inside the tunnel the hill hides the engine. Reduced motion: no lap.
- **Physics:** static; engine is animated along a spline.
- **Rebuilt as a loop** ([#76](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/76), `art/scripts/build_train_track.py`): 2.32 m of the same track (the as-built cross-section below) in 12 pieces with hairline seams, an oval with straights along the room's depth (x 0.66 and 0.96 m) and 15 cm curves, clear of the mailbox, the controller and the bed's foot. The raised span, its girders, trestles and flag are unchanged, moved 21 cm toward the front, and the track keeps their ramps' exact heights. The tunnel hill is half an ellipsoid (22 × 23 cm, 17 cm high) in sage toy paint `MAT_toy_paint_sage`, cut flat at both mouths, with an arched bore 6.8 cm wide and 10.9 cm high and oat portal arches; one small toy tree (beech trunk, dark sage cone) stands on its shoulder. `bridge__engine_path` is the closed loop, starting where the engine is parked and running clockwise seen from above. The toy pile is cleared from inside the oval and 3.5 cm around the track and the hill (90 pieces, kept in the unlinked collection `ARCHIVE_pile_cleared`). The old track and path stay in the file as `bridge_track_v1` and `bridge__engine_path_v1`. The as-built text below describes the first version.
- **Built** ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): about 1.8 m of generic wooden track (5 cm wide, ×1.25), swept as 20 cm pieces with two grooves painted LinkedIn blue `#2867B2` (the blue of the supplied [in] file) as the rails, on an oat deck. It starts at the rug's back-left corner, ramps up onto a 35 cm level span about 9 cm high, ramps down, curves left off the rug and runs out through the ajar door. The raised section sits between navy side girders with round cut-outs, on rust trestles with splayed legs, cap beams and feet. A white cloth flag on a navy pole (blue cap) on the camera side of the span carries the official [in] mark, unaltered and uniformly scaled, printed on the front only. The engine is a simple faceless toy: charcoal chassis, navy boiler and cab with real window openings, a plain charcoal smokebox front with a boss (no face), brass bands, dome, buffers and magnet coupling, an oat roof and beech wheels that sit in the grooves. It is parked at the start of the track. Its path is the curve `bridge__engine_path` (the track centreline), exported as points.

#### 8. Bamboo hanging-folder box: GitHub (and Runonrise experience)
- **Reference:** Folder_Storage.jpg: bamboo sides with handle cut-outs, clear acrylic front, colored hanging folders, white tabs.
- **Meaning:** box = the GitHub account; each hanging folder = a public repo; tabs sticking out of a folder = that repo's directories; papers inside = the repo's files. The **Runonrise hero folder** sits first and holds the Runonrise experience (see the data model below).
- **Placement:** fixed on the floor between the rug and the desk. Up to 11 folders (this site's own hangs on the front door: owner, 2026-12-23, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)): the Runonrise hero, then repos cycling the six `folder-*` colors, with names printed on the white tabs. Skill stickers (max 4) on each folder's front; Git and GitHub stickers on the box's bamboo side.
- **Badge:** the official Invertocat shape carved into the front of the box, unmodified, filled solid black; the bamboo stays natural. It stays less prominent than the owner's name and the Runonrise hero folder. Hover label "Folder box · GitHub". See [Brand badges](#brand-badges-linkedin-github-mailbox).
- **Hover/focus/tap:** paper rustle plus a light tab flick, 150ms. Hovering the hero folder's tab adds a slow specular glint across its glossy cover and foil emblem (3D: a light sweep in the scene; 2D: a narrow linen highlight band that crosses the cover once in 500ms, clipped to the folder and passing over the mark without changing it at rest) and a deeper card thump.
- **Click (box):** camera frames the box front. Tabs become focusable (arrow keys move across folders), and each tab's label shows the name in Mono.
- **Drill-in:** see "Folder box data model and interaction" below.
- **Physics:** static; folders animate.

#### 9. Floating shelf with four trophies: Achievements
- **Placement:** a floating oak shelf on the back wall above the desk, holding four generic trophies, one per achievement. Clicking the shelf or any trophy opens Achievements with that trophy's entry highlighted.
- **Content (exact wording from `content/Ellison_Naz_Resume_NEW.pdf`, Achievements section):**
  1. **ThunderHacks 2026:** Gold Sponsor Challenge Winner (Project: RetainIQ).
  2. **ThunderHacks II 2026:** Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table).
  3. **York University:** Provost's Award (merit-based transfer scholarship).
  4. **Algoma University:** Achievement Award for an 80%+ average across 30 credits (Fall/Winter 2025 to 2026).
- **Trophy forms:** (1) two-handled brass cup with a raised lightning bolt; (2) a big brass lightning bolt on a walnut block, tilted, with a red enamel core and spark rays (it replaced the star: two ThunderHacks wins, two bolts, the second with more punch); (3) walnut plaque with a lion's head medallion and a large brass plate; (4) medal on a small stand, carrying a Thunderbird. The lion and the Thunderbird nod to York's Lions and Algoma's Thunderbirds; both are our own simple shapes, never the universities' logos, and the Thunderbird is a plain respectful silhouette that imitates no Indigenous art style (owner decisions, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)).
- **Engravings** (owner-approved word for word, 2026-12-04, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): the resume's words plus one warm line each, cut in Bagel Fat One and filled with dark walnut wax. Every line is also real text in the Achievements panel and the plain view (`engraving` in the content file).

| Trophy | Carving | Engraving (line by line; every line starts with a capital) |
|---|---|---|
| ThunderHacks 2026 (cup) | a raised lightning bolt on the bowl | ThunderHacks 2026 / Gold Sponsor Challenge Winner / Project: RetainIQ / Struck gold. |
| ThunderHacks II 2026 (bolt) | the trophy *is* a big tilted bolt: red enamel core, brass spark rays | ThunderHacks II 2026 / Game Jam and CBN Note Sponsor Challenge Winner / Team: Bytes of the Round Table / Lightning strikes twice. |
| York University (plaque) | a lion's head medallion on an antiqued field | York University / Provost's Award / Merit-based transfer scholarship / Presented to Ellison Naz / *In recognition of academic merit* (italic) |
| Algoma University (medal) | a Thunderbird silhouette on an antiqued field | Algoma University / Achievement Award / 80%+ average across 30 credits / Fall/Winter 2025 to 2026 / Earned one term at a time. |

- **Hover/focus/tap:** a soft brass "tink", 80ms, 3 variants. Each trophy is its own entry in the object list so keyboard users can step through them.
- **Click:** the trophy lifts 1 cm and turns 15° toward the camera (300ms) while the panel opens.
- **Physics:** static.

#### 10. Paper stacks on the desk: Education and Interests
- **Placement:** two stacks on the desk, each on a kraft folder with a tab label ("Education", "Interests"), to the left of the laptop.
- **Education content (from the resume):** York University Lassonde School of Engineering, Bachelor of Science, Computer Science Honours, expected graduation Spring/Fall 2029; Algoma University Brampton Campus, Bachelor of Computer Science Honours, 2024 to 2026; cumulative GPA 3.70 / 4.00. Final copy in CONTENT.md.
- **Interests content** (final, [#4](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/4)): exactly five, in this order, **one per sheet** in the stack: Soccer, Volleyball, HCI, UI/UX Engineering, Hanging out with friends. Nothing else is added (no descriptions). The panel and the plain view list the same five as a plain list. See [docs/content-notes.md](docs/content-notes.md).
- **Hover/focus/tap:** paper rustle, 150ms, quieter than the photo shuffle.
- **Click:** the top sheet slides 3 cm toward the camera (250ms) while the panel opens. In the Interests stack, each of the five sheets carries one interest as its handwritten-style heading (duplicated as DOM text).
- **Physics:** static.

#### 11. Sticker-covered laptop on the desk: Coursework and extras
- **Why the laptop, not the toy box lid:** the lid already carries the nameplate (the index) and swings open, so stickers there would compete with the site's main entry and turn away from the camera whenever the box is open. A laptop lid covered in stickers is something engineers really have, so it reads as credible, not cute (Principle 6). It sits on the desk beside the Education papers, where coursework belongs, and it is fixed and visible whether the box is open or closed. *Desk papers (2026-12-12, owner: "the papers are VERY empty! For Education, list all the Education with the appropriate school logos"):* the top Education sheet is printed (`build_education_print.py`): "Education", then each school with its faculty or campus, degree and dates, word for word from the content file, each beside an emblem. **No university logos** (owner: "don't use them, but it should be close"; York's brand policy needs permission for students and alumni): York's emblem is a red shield carrying the lion's head from the York plaque, Algoma's a green shield carrying the Thunderbird from the Algoma medal, both our own shapes ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)). The top Interests sheet is a handwritten list in Kalam (`build_interests_print.py`): "Interests" over every interest, each with an inked tick box.
- **Look:** a closed, generic laptop (no logo) on the desk, its lid covered with the Coursework and extras stickers, plus a small taped linen label "Coursework and extras". Stickers overlap slightly at their edges but every label stays fully readable.
- **Content:** the skills with no public repo to sit on (see the sticker mapping in the folder box data model).
- **Hover/focus/tap:** the vinyl sticker "tk" plus a soft plastic tap, 80ms.
- **Click:** the laptop turns 10° toward the camera (250ms) and the panel opens: "Coursework and extras", the stickers alone, gliding by (owner, 2026-12-23; see the laptop's popup).
- **The screen** (owner, 2026-12-10): when clicked, the laptop also **opens** and its screen comes on. At rest it stays **closed**, so the sticker-covered lid faces the room and recruiters see the skills at a glance. Opening turns the lid's stickers away, but the same stickers are in the panel's row, so nothing is lost. On close, the lid shuts and the laptop turns back. The screen is split in two:
  - **Left half: live Java typing.** Real code typed out character by character in a small editor, from a public repo (PomodoroCritter's Java backend, [CONTENT.md](CONTENT.md)), never made-up code. Decorative: `aria-hidden`, no sound. Under reduced motion it shows the code already typed.
  - **Right half: the plant game.** Grow a plant as fast as you can using bizarre methods (pour milk on it, for example). It starts only when the visitor presses **Play**, so it never gets in the way of the content. Rounds are short, the best time is kept in `localStorage` (`pf:plant-best`), every method is a real button (keyboard playable, at least 44 × 44 px), every sound has a visual change, and mute is respected. Every piece of game art (pot, plant growth stages, the milk carton and each other method) is rendered from Blender. The full method list and rules come in the game's own issue (owner to choose the methods).
  - **Where it shows:** on desktop and tablet, the view frames the open laptop so its screen is large enough to play, as a DOM layer fitted to the screen area, with the sticker panel beside it. On phones the two halves stack inside the panel (typing above, game below). In the 3D room the same DOM screen is placed over the laptop's screen. Real text everywhere, readable at 200% zoom.
  - **Plain HTML:** the game and the typing are a toy, not content, so the plain view needs nothing new. The stickers and their lines are already in the plain view (open question below).
- **Physics:** static.
- **Built** ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): all 19 skill stickers are modelled once in a hidden `STICKER_library` collection (for the atlas): a white die-cut vinyl base with a raised edge, the category fill inset slightly lower, and a raised original glyph in `--on-sticker` ink (a curly brace, a cylinder for MySQL, a gear, a three-node graph). Circles for one-word labels of five letters or fewer, rounded rectangles otherwise, with long labels split over two lines. The eight Coursework and extras stickers cover the laptop lid at ×1.22, overlapping only at their white edges and turned no more than ±4°, with one corner peeling up slightly on Recharts, plus a linen card taped on with two strips of matte tape and "Coursework and extras" written in Kalam. **The label text is not printed yet:** it waits for the Nunito font ([#34](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/34)); the atlas is rendered once the labels are in. `art/scripts/build_laptop_stickers.py` rebuilds the stickers. *As built (2026-12-12, [#34](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/34); owner: "a lot of them are very empty"):* the eight laptop stickers carry their names now, in Nunito 800 ink beside the glyph (under it on a circle), from a static 800 instance of the variable font (`art/fonts/Nunito-ExtraBold-instance.ttf`, made with fontTools; Blender reads a variable font at one weight only).

#### 12. The Portfolio Forge folder on the front door: the blueprint
- **Why** (owner, 2026-12-23, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125): "You have to scavenge for everything"; "an animated and interactive README that almost acts as a room guide ... kind of like a construction blueprint that looks nice"): one place that shows where everything is and goes there.
- **Look:** a blueprint-blue folder with the site's own pictures clipped to it, on string from a nail in the door. `art/scripts/build_keepsakes.py`.
- **Hover/focus/tap:** it swings on its nail and comes to rest (1.7 s; 2.2° in the flat house, 3.2° in 3D). Reduced motion: still.
- **Click:** a blueprint unrolls (620 ms) and the plan draws itself across it. The plan is the Blender room from straight above, every line taken from the models (`art/scripts/render_blueprint.py`): move something in the scene and it moves on the plan. Thirteen numbers on it, thirteen rows beside it, each marking the other; either goes to that place the way a click on the thing itself does (owner, 2026-12-24: "with the actual new transitions it has, not the old popups"; `src/house/trip.ts`): the toy box opens and spills before its toy comes up, the desk and the trophy shelf come close first, GitHub is the folder box, Experience its Runonrise folder. Any press or key on the way calls it off. From All sections it is the same, except that toys still come without tipping the box out (#50). LinkedIn asks first, as always. What a visitor has opened is ticked, "n of 13 found", kept in their own browser only (`pf:found`).
- **The second sheet,** "How the house was built": its title in the middle, four facts, each heading standing on its own line, three pictures of the house, and the title block (Ellison's House, an interactive portfolio).
- **For assistive technology** the list is the whole of it: the numbers on the drawing are for the pointer only.

#### 13. The framed photo on the right wall: Where it all began
- **Look:** a thin dark frame, a wide white mat and a small brass plaque, after the owner's reference. The photo is **whole, never cropped** (owner, 2026-12-23).
- **Click:** it comes off the wall (from where it hangs) to the middle of the window, the light runs over its glass once, and the plaque under it has all its words, word for word from docs/content-notes.md. Nobody in it is named.

#### 14. The TV on the bookcase
- A small walnut and cream set with rabbit ears. It shows the island outside in pixel art, made from the loading scene's own render (`scripts/pixel-island.ts`): by day in daylight, by night in lamplight. Not clickable.

On a narrow window the side walls are cropped rather than the room shrunk, and their buttons go with them; on a phone the right wall is in the picture, whole (owner, 2026-12-25), and the front door is not. **All sections** leads to both sections everywhere.

### Motion and reaction details (owner, 2026-12-10)

The owner approved every planned motion and every new idea on the December 10 list, including the ambient ones, plus the refinements below. Each item lists the view(s) it plays in. **Both** = 2D house and 3D room. **3D** = the 3D room only, because it bends or changes the shape of something; the 2D house moves only flat layers (position, rotation, scale, opacity), so it gets one only if that item later gets its own rendered sprites. *(2D: …)* notes the extra layer or render the 2D house needs. *(planned)* = already in the toy spec above.

**Rules every animation follows:**
- Off under `prefers-reduced-motion` (the object simply ends in its final state).
- Under 0.8s, skippable, and never blocks a click. **One exception:** the Runonrise sail cutscene (below) is longer, plays once per visit, and any click or key skips it.
- Holds 60 fps on a mid-range phone in the 2D house: transforms and opacity only.
- Every extra 2D layer or render named below counts against the 2D art budget (Performance Budget).
- Sound follows the Sound system: nothing before the first click, and every sound has a visual change. A motion that plays before the first click plays silently.
- Items driven by real collisions (bumps, throws, rolling, pile reactions) are built in Step 5 ([#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80)). This list is the physics spec ([#36](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/36), closed 2026-12-17); the numbers in the toy spec are starting points, tuned by feel with the owner one object at a time.

**The Ambient Motion Rule** (replaces "no decorative motion"): motion nobody triggered (the inviting rattle, the wind outside the window, the chair, the wall sign's first swing) is allowed only if it is small, slow and rare. It plays at most once every 20s, never while a panel or dialog is open, never loops, is never bigger or louder than a clickable toy's reaction, and is off under reduced motion. Decoration still never reacts to hover (Principle 5). It may react to toy impacts.

#### Toy box and nameplate
- Hover: the lid lifts 2° and settles, with a small rattle *(planned)*. Both.
- Click: the lid swings open with a creak and a 3° overshoot; toys spill in a burst *(planned)*. Both.
- The rim glows lamplight under a dragged toy. Both.
- After Tidy up, the lid closes with a slow creak *(planned)*. Both.
- The box jolts slightly when the lid slams shut. Both.
- The box gives a small hop when a toy is dropped in. Both.
- The brass stays fold and unfold with the lid. 3D *(2D: the stays are already in the lid-open render)*.
- The brass nameplate catches a glint on hover: a narrow highlight crosses it once in 400ms, clipped to the plate. Both.
- On first open, the "Ellison's Toys" letters light up one by one, left to right. Both *(2D: one rendered mask of the engraving, swept by a highlight)*.
- *(Ambient)* If nobody has opened the box after 8s, it rattles once to invite a click, at most three times in all, 20s apart, never after the first open. Silent until the first click. Both.

#### Building blocks (Golazo26, V.A.U.L.T., FloodNet Jamaica, PomodoroCritter)
- Spill, bounce, land, throw, drag; wave blocks rock on hover *(planned)*. Both (throws: 3D).
- Click: the block lifts and turns toward the camera (at most 15°, 300ms) while the panel opens, and sets back down on close. Both.
- Landing: the block wobbles on its edge before settling. Both.
- Golazo26: the inlaid ball spins on hover (3D; the 2D hover stays the single rock). When thrown, the cube rolls like a ball (3D, physics).
- V.A.U.L.T.: the vault dial spins on hover and on landing. Both *(2D: the dial is its own layer)*. On click, the vault door swings open a crack. Both *(2D: one "door ajar" render)*.
- FloodNet Jamaica: on hover and after landing, the wave blocks rise and fall like a tide and the foam caps bob. Both *(2D: each wave block and cap is its own layer)*.
- PomodoroCritter: the tomato dial winds up on hover and ticks back on click. Both *(2D: the dial is its own layer)*.
- Tidy up: like every toy, the blocks are put back one at a time, as a kid puts them back (owner, 2026-12-17; this replaces the earlier tower idea, where the blocks hopped into a tower that dropped into the box in one move). Both.
- *As built (Step 5, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80)):* a clicked block lifts 3 cm and turns the face that tells its project (the G, the vault door, the F, the P) toward the camera, 15° at most, in 300 ms; the vault door opens 28° on its left hinge with the dial on it. In 3D, hovering spins the ball and the vault dial one whole turn, runs the tide once, and winds the tomato dial 60°, which stays wound until it is clicked (it ticks back in six steps) or left (it eases back). A block picked up or knocked while it is held up goes back to the rug first. In the flat house these are held frames: half way up, up, and six frames of tide. **The two dials turn only in 3D:** in the flat house they are so small that a turned vault dial changes no pixel anyone could see (measured 2026-12-18), so those blocks rock once on hover, as the Golazo26 block does.
- **Each project has its own intro** (owner, 2026-12-22, [#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100): "For the Projects, have a cool and fun intro depending on each of the objects (projects) themes!"). A clicked block comes up off the rug and is held at the left, the room behind it out of focus, with the project's own card on a page in its colour at the right. No panel at the side.
  - **Golazo26:** a football is kicked in from the corner and thumps the G; the block rocks back, GOLAZO! pops up letter by letter, and felt confetti falls.
  - **V.A.U.L.T.:** the dial turns one way and the other, the door swings open, and brass coins tumble out. The door stays open.
  - **FloodNet Jamaica:** rain; three rows of wooden sea come up over the foot of the window and the block floats on them while a satellite passes and sees it; the sea goes down again, and the block's own tide goes on quietly.
  - **PomodoroCritter:** a small ninja critter (our own) naps on the block's slope, its feet against the tomato dial, while the dial ticks back. It rings: the critter jumps, with stars, slides down over the dial and off the low end, and hangs there by its paws while the block tips under it. It scrambles up again, slips back once, gets there, is proud, yawns and sleeps (owner, 2026-12-23: "it should actually be on the block, and it should SLIP off the block, while trying to come back onto it and sleep again!"). About every 16 s it nods off the slope by itself; once the visitor has clicked or pressed a key it gets back on and sleeps on for good, so it never moves beside someone who is reading. It is heard (owner, 2026-12-23): a small held scream as it slides, and huffs, a slip and a ta-da on the way up, on the beats of the climb (`scripts/synth-critter.py`). Its pictures are made on the block itself, with the shadow it throws on the wood, in both lights (`src/house/critter.ts`). Reduced motion: it sleeps there, still.
  - **Nobody waits for it:** the card is there from the first moment. An intro lasts at most 3.6 s, plays once in a visit, and any key or click ends it. Reduced motion: the block is simply there and nothing flies.
  - **The four projects' names stand under the page**, the open one in its colour: each is one click away, also when "Projects" is chosen in All sections (which opens the first).
  - The 3D room holds up the real block (its close-up twin, `blocks-fine.glb`, in the room's light), the flat house and phones show Blender pictures of the same pose (`src/house/block-intro.ts` keeps both to one clock). What flies is rendered once and shared by both.

#### Crocheted flasks
- Tiny squash on click; flops instead of bouncing. Both.
- The bulb jiggles on hover. Both *(2D: a squash and stretch of the whole layer)*.
- The stitched face blinks on hover and once after landing. Both *(2D: one "eyes closed" sprite per flask)*.
- Leans toward the camera on keyboard focus. Both.
- Wobbles side to side after landing, like a weighted toy. Both.
- *As built in 3D (Step 5, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80); owner, 2026-12-17: every toy comes from the box, each with its own physics, not the blocks'):* a soft half tumble out of the box (0.35 to 0.6 of a turn), damping 0.6 and 0.8 from the first touch so it flops over instead of bouncing, then it rights itself and rocks side to side as the camera sees it, rolling on its round bottom like a weighted toy (about 1.1 s), and blinks once. Its landing sound is the soft yarn thump (both views).
- *As built, hover, click and focus (Step 5, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), 2026-12-18):* the jiggle (about 6% taller and flatter, dying away in 0.8 s) and the squash (about 14%, springing back in 0.65 s) stretch the whole flask about its base and keep its volume. On keyboard focus it tips 9° toward the camera over the near edge of its base, for as long as the focus is on it; pointing at it does not make it lean. In the flat house the blink and the lean are rendered frames, and the jiggle, the squash and the rocking after it lands move the whole picture. Reduced motion: none of them.
- **The flasks talk** (owner, 2026-12-22, [#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100): "The Flasks actually TALK this time ... no real words"). Opened, a flask comes up in front of the visitor (560 ms) and the room behind it goes out of focus. It tells what is inside it a line at a time, babbling in its own voice (`voice.ts`, the mailbox's), its stitched mouth moving, every line written in a bubble in its yarn's colour. The entry's own words lie on a page beside it from the first moment, so nobody has to wait for the story. **Paper flask:** high and quick, so excited that balls of wool bubble out of its neck; it squints with joy on its first and last line. **Research assistant flask:** low and slow, asleep with knitted z's rising until it is opened; it yawns, tells its story and dozes off again; "Wake it up" starts it over. A click while one talks writes out the rest of its line. In the 3D room it is the real flask, picked up off the rug and put back where it lay (`src/room3d/flask-talk.ts`, its close-up model `flasks-fine.glb`); in the flat house, rendered pictures in the same place (`render_flask_frames.py`). Reduced motion: no flight, bouncing, bubbles or z's, and each line is there at once.

#### Controller
- A face button presses in on click. Both *(2D: the button is its own layer)*.
- **The sticks lean toward the cursor** (owner refinement): while hovered, each stick leans up to 12° toward the pointer and follows it, then eases back over 250ms on leave. On touch, they lean toward the tap point. On keyboard focus, they make one small circle. Both *(2D: each stick cap is its own layer and shifts 1 to 3px toward the pointer)*.
- A short vibration shake (±1px, 150ms) at the start of hover and on landing. Both.
- A small status light on the top edge of the shell blinks on hover. Both *(2D: a lit-light sprite; the light is a new small part on the Blender model)*.
- If it lands face down, a hard-plastic button click plays. 3D (2D landings are always face up).
- *As built in 3D (Step 5, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80)):* a full tumble out of the box (0.7 to 1 turn), a hard-plastic clatter (restitution 0.2), a quick rock on its grips (about 0.4 s), then the short rumble (about 1 mm, 150 ms). It is always set down face up on its pad, so the face-down click does not come up.
- *As built, hover, click and focus (Step 5, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), 2026-12-18):* the status light is a small amber pill (Lamplight Amber) in the ridge at the top of the shell, `controller__light`, all but dark at rest; it blinks twice and stays lit while the controller is pointed at or focused. The button nearest the camera goes 4 mm in and comes back out (about 0.3 s). On keyboard focus the sticks go once round in 0.65 s, then stand up. In the flat house these are rendered frames: the light lit, the button in, and both sticks leaning one of eight ways, the one nearest the pointer; the shake moves the whole picture. Reduced motion: none of them.
- **Its popup is a game's menu** (2026-12-22, [#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100); no beige panel): opened, the controller comes up into the player's hands at the bottom of the view with its light on, and a screen switches on above it (`src/house/PadPopup.tsx`, `pad.ts`; 3D: `src/room3d/controller-show.ts`). At the left are the three hackathons with their results and all five projects; at the right is the picked project's own card with the team's pictures. All of it is there at once, nothing to press first.
  - The up and down keys (or a click) go through the projects, round and round. The real left stick leans with every move, and the button nearest the player goes in when the card is pressed. A short tick with every move.
  - Titles in Forge Arcade, everything that is read in Nunito. Every project has its own colours: Ascent violet, Forest You Forgot forest and autumn, V.A.U.L.T. navy, RetainIQ gold, FloodNet Jamaica sea.
  - "V.A.U.L.T." and "FloodNet Jamaica" under their hackathon entries bring up that project's block.
  - On phones the names stand in rows over the card, with the hackathon and its result at its top.
  - Reduced motion: no switching on, no flight, the controller keeps still.

#### Photo prints
- Spills as one stack and fans out. Both.
- Click: the top photo lifts off the rug toward the visitor, with the fan-out sound, and the room goes out of focus behind it ([#94](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/94); before 2026-12-22: all five flew into a pile in the side panel). Both.
- On hover, the top two prints shuffle a few pixels past each other. Both *(2D: the top two prints are their own layers)*.
- The top print lifts and curls at a corner. 3D.
- When the gallery closes, the prints slide back into a neat stack, then fan again. Both.
- *As built in 3D (Step 5, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80)):* the five prints are squared up into one stack, a single body of their five paper colliders (50 g). It flies out flat, turning about the vertical (about a third of a turn), slaps down without bouncing, and the prints slide out into their fanned places, the bottom one first (420 ms).
- *As built, hover and click (Step 5, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), 2026-12-22):* on hover, focus or tap the top two slide 8 mm past each other and back (0.34 s), and in 3D the top print's near right corner curls up, with a soft shadow under it, for as long as it is pointed at. On a click a copy of each photo, white border and all, flies from its own print into the gallery's pile (400 ms in all, the top one first); the prints square up into a neat stack, which stays on the rug while the gallery is open. On close the photos fly back down onto the stack, wherever it is and while the camera glides home, and it fans out again. In 3D the camera leans in over the stack, and Next and Previous shuffle it as real cards: the card slides out toward the viewer, over the open floor, and goes under or on top. In the flat house the stack, the fan and the shuffle are rendered frames. Opened from All sections with the toys in the box, the gallery simply appears. Reduced motion: none of them.
- *Owner's review (2026-12-22):* the V.A.U.L.T. block lay across the prints; it now lies on the open rug behind them, about 8 cm clear of everything, its face to the camera (`art/scripts/move_vault.py`). The gallery has the photos in the order the prints are stacked, the top one first.
- *As built, the gallery (owner, 2026-12-22, [#94](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/94); replaces the pile in the side panel and the shuffling stack above):* no panel. On a click the top photo lifts off its own print, turns to face the visitor and comes to rest beside the middle of the screen (0.56 s), while the room blurs (7 px, as behind the folder carousel) and dims. A sheet of paper slides in beside it (under it on tablets and phones) and its title and story write themselves in with a pencil that is heard on the paper (`pencil-writing`, only while the pen moves): about 18 ms a letter, each sentence at its own random pace (0.8 to 1.6 times that), a breath at commas and full stops, never twice the same; the story in Forge Pencil; the caption stands below. Any click, Enter or Space writes the rest at once; a click on the photo then turns to the next. Next and Previous (buttons, arrow keys, swipe) drop the photo back under the stack (0.4 s) as another one comes up out of the blur, turning as they pass. On close it flies back down, the blur clears and the prints fan out. The top bar stays in reach. In 3D the photo that is up has really left the stack, the camera leans in, and once it is at rest the blurred room is not drawn again until something changes. The photo in the air is a sharp copy of the site's own image in both views: the 3D print's texture is only 512 px. The story is real text in the page's own Photos section, also on the plain page, and complete for assistive technology from the start: the writing uses the CSS highlight API, which touches no text. Reduced motion: the room only dims, and each photo and its whole story simply appear.

#### Mailbox
- The flap opens with a synced creak; the letter slides up; after sending, the letter folds and slides in, the flap closes and the flag raises. Both.
- The flap padding pulses on hover. Both.
- The envelope face blinks on hover (3D) and smiles wider after a letter is sent (both). *As built:* see [the talking mailbox](#5-envelope-mailbox-with-red-flag-contact-letter).
- The flag wobbles when a toy bumps the mailbox. 3D (physics).
- If the visitor closes the letter without sending, the flap closes (a shorter creak). Both.

#### Toy bridge and engine (LinkedIn)
- The engine runs a lap of the loop, through the tunnel and over the bridge, whatever the visitor answers ([#76](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/76)). Both.
- The wheels turn while it moves (Both, *2D: wheel sprites spin*); the side rods move with them (3D).
- The engine rocks on its springs on hover. Both.
- A puff of steam on the toot: a soft cotton-wool puff modelled in Blender that rises and fades. Both.
- **The flag** (the [in] mark itself, see the bridge spec) swings once as one rigid piece about its pole as the engine passes, up to ±8°. It never bends or flutters, so the mark is never distorted. Both.
- The track's level span dips slightly as the engine crosses. Both *(2D: the level span is its own layer)*.
- When the visitor comes back to the tab, the engine is parked again. Both.
- **Built in the 3D room** (2026-12-22, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), `src/room3d/train.ts`; `art/scripts/build_engine_motion.py`, `export_engine.py`): on a click the view goes down to the track (`SHOTS.bridge`) and "Ride over to LinkedIn?" sits at the side, the room behind it only lightly dimmed, so the whole lap is seen. The engine follows the track's own centre line, gaining speed and losing it again, tilting on the ramps; each axle turns exactly as far as it goes, the brass side rods with them, a quarter turn apart. Cotton-wool puffs leave the chimney every 11.5 cm, stay where they came out, rise and thin out; the toot is two big ones. The flag swings about its pole, at most 8 degrees, as the engine passes it. On hover the engine rocks on its springs. Its shadow is its own and goes with it: the track's light is baked without the engine (`bake_lightmaps.py --hide`). **Flat house:** the same puffs, rendered from the same piece, at every other frame of the lap, and the question sits at the side there too, over a lighter backdrop. The flag's swing is 3D only: 8 degrees moves less than a pixel of it in the flat view. The dip of the level span is not built: 1 mm, too small to see.

#### Folder box and folders (GitHub)
- The view frames the box; folders lift out; the hero folder glints on hover; tabs flick on hover *(planned)*. Both.
- When the box opens, the folders ripple one after another (30ms apart). Both.
- **In the 3D room (owner, 2026-12-22, [#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100); the flat house keeps its carousel):** the view goes close to the box itself and the real folders come up out of it one after the other and **float over it in level rows** (six, four or three to a row, as the window allows), facing the visitor and bobbing a few pixels, each with its name on a paper label on its front (owner, 2026-12-23: no staircase, "a clear indicator of each project, with it floating"; `floating()` in `src/house/folder-place.ts` places the folders and their buttons alike). Arrow keys move along and between the rows. Hover or focus brings one a little nearer. While one is open the others wait in the box. A click takes it out: it lifts (240 ms), flies to the visitor turning once (620 ms) and opens like a book (440 ms). Its words are the section's own entry, lying on its two sheets: the name, stickers and languages on the left with every directory as a small folder tab that opens on the files inside; the README on the right, on sunny yellow paper under a brass clip. **Put it back** (or Escape) shuts it and it goes back the way it came. No panel at the side. In a very small window the sheets fill it, one under the other. Reduced motion: it is simply open, then back. **Built** ([#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), `src/room3d/folders.ts`, `src/house/FolderPopup.tsx`, `art/scripts/build_open_folder.py`, `export_folders.py`). An open folder is held nearer and smaller than life (0.4), so it looks the same and no furniture cuts into it.
- While "Leave the site?" is open, the chosen folder tilts toward the camera. Both.
- On close, the folders drop back into place. Both.

#### Leaving from the folder box: open, fade, then the new tab
Owner, 2026-12-10. On **Off we go!** for a GitHub (or Runonrise) link:
1. **0 to 600ms:** the chosen folder opens wide toward the camera and the screen fades to `room-paneling` navy (paper slide sound).
2. **At 600ms:** the new tab opens with `window.open(url, '_blank', 'noopener,noreferrer')`. This still happens inside the click's user activation; the whole transition never goes past 800ms, because browsers (Safari first) block new tabs opened too long after a click.
3. **If the tab was blocked:** `noopener` returns no window to check, so the page watches for losing focus instead. If it is still visible and focused 1s after step 2, the faded screen shows a real link, **"Open the link"** (`<a target="_blank" rel="noopener noreferrer">`), and **Cancel**, so the visitor can always finish with one more click.
4. **Coming back:** when the tab becomes visible again, the fade lifts (300ms), the folder closes and drops back, and focus returns to the button that opened the dialog.
5. **Reduced motion:** no folder motion and no fade; the tab opens straight from the click.

The bridge keeps its own exit (the engine runs its lap, and the tab opens straight from the click).

#### Runonrise hero folder: the sail cutscene (owner, 2026-12-10)
- **Pieces:** the mark's three sails, each a separate Blender object (`folderbox__rr_sail_1` to `_3`), matched in shape, proportion and color to the supplied mark file (see [Scoped theme: Runonrise](#scoped-theme-runonrise-hero-folder-only)). In 2D they are three flat sprites rendered from Blender, so the whole cutscene uses position, rotation, scale and opacity only. That makes it **Both**.
- **When:** the first time per visit that the visitor opens the hero folder (drill-in step 2). The cutscene plays here, on opening, rather than between "Off we go!" and the new tab, because a long animation there would get the tab blocked. "Visit Runonrise" then uses the normal short leave transition above.
- **Sequence (first built at about 1.6s; 2.5s with the mascot, below):** the room dims; the three sails sweep in on curved paths toward the folder, one after another, each with a soft sail-cloth "fwip"; in front of the folder they slide into the mark's exact arrangement; on the last beat the Blender sails cross-fade into the **supplied mark file**, which settles onto the folder's emblem with a card thump; the folder lifts and the panel opens with the mark at its top left as usual.
- **Rules:** any click, key or Escape skips to the end; it never blocks a click; later opens in the same visit use the normal 550ms lift (the once-per-visit flag is kept in `sessionStorage`); under reduced motion there is no cutscene and the mark simply fades in. The mark at rest is always the supplied file.
- **Built** (2026-12-22, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), [#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100)): the sails are cloth, cut to the supplied mark's outline row by row and carrying its own pixels as their colour (`art/scripts/build_sails.py`); each is rendered full of wind, half, and flat (`render_sails.py`, `scripts/compose-sails.ts`), the flat one identical to the file. One cutscene serves both views (`src/house/SailCutscene.tsx`): three sails, 780 ms each, 210 ms apart, the hand-over at 1240 ms, all of it 1650 ms. **Flat house:** they land on the carousel's Runonrise folder, then its card opens as before. **3D room:** the folder comes out of the box (550 ms, heavier than the others), turns once and is held shut with a bare cover; the sails bring its mark; it opens on two indigo sheets edged in brass, the mark, name, role, dates, stickers and **Visit Runonrise** (gold) on the left, Role, Backend, Security and Frontend on the right, four white tabs at its side (`build_hero_folder.py`, `export_hero.py`). Later in the visit the mark is already there and it simply opens.
- **Pelari, the mascot, and the glow (owner, 2026-12-23: "it needs more glow emphasis, and its OWN MASCOT, based on Runonrise's name, colour schematics and idea"):** a little runner, for *run on, rise*: indigo `rr-sail-indigo` body, orange running shoes, and one gold sail for a crest. It is a character of its own, not a redraw of the mark: one sail, plain colours, never the mark's gradient or its three. Eight Blender poses (`art/scripts/build_rise.py`, `render_rise.py`, `scripts/compose-rise.ts`, `src/house/Rise.tsx`; 77 KB, fetched only here). It runs in on a trail of light, up the first sail's slope, hops from tip to tip as each sail lands, and leaps; the supplied file comes in the glow of that leap (1700 ms), it lands beside it and waves (2500 ms in all, once per visit, any click or key skips it). Behind the mark, never on it: one soft light, gold over pink over indigo, that swells once and goes with the dark; no flashing. From then on it stands on the open folder's edge in 3D and on the folder in the flat carousel, and waves now and then. There it is a button (`src/house/Pelari.tsx`): it says hello by itself once a visit, and a click makes it hop and say its next line in a small gold-rimmed bubble, letter by letter in its own high babble. The bubble goes after 4 seconds. Reduced motion: no hop, the words at once. **Its name is Pelari** (the owner's choice, 2026-12-23); visitors learn it from Pelari itself.

#### Trophy shelf
- **In the flat house too** (owner, 2026-12-25: "make it the same for all"): a folder picked in the carousel comes to the visitor and opens like a book, the same folder with the same words on its two sheets. There it is a picture of the real one in its own colour (`art/scripts/render_open_folders.py`, `public/art/house2d/folders-open/`, about 270 KB for all, one fetched at a time while its card is in front). On a narrow window it is one side of the folder, upright, its sheets one under the other. Closed, the visitor is back at that folder in the carousel, also when a link had led to it.
- **Pelari's words never lie over a board** (owner, 2026-12-25): on an upright phone the folder in the carousel sits low and small enough for three lines over its head, under the way back; on a phone on its side they are at its other side. On a window under 490 px high there is no room for Pelari.
- **"Play the intro again?"** (owner, 2026-12-23: "name it 'Play the intro again?' And it kind of pops up too"): the Runonrise folder's sails and the four project blocks' intros still play by themselves once a visit; once one is over, this button pops up (0.46 s, grows a little past its size and settles) and plays it again. Under the block; across from the way back on a phone; over the count in the flat house's carousel; in the 3D room **inside the open Runonrise folder, on its left page beside "Visit Runonrise"** (owner, 2026-12-23), where the folder shuts first. It is a wooden board, as every button (owner, 2026-12-25; until then each had a colour of its own). It is never there while an intro plays, nor under reduced motion, where there is none. PomodoroCritter's waits until the critter is asleep again. `src/house/Replay.tsx`.
- **Pelari sits on the folder** (owner, 2026-12-23: "can he sit down on the folder for Runonrise? ... it should look more native"): after the opening it sits on the folder's top edge, in both views, its legs over the front, lit as the room is and throwing its own shadow on the folder; no glow of its own there. When nobody asks it swings its legs, blinks, thinks with a hand at its chin, waves, and now and then slips and catches itself, calm for about 12 s between one and the next (owner, 2026-12-23: they came "way too often"). While it talks it never slips. It is first seen when it runs in with the sails, never before. Reduced motion: it sits still.
- **Every folder has a logo, and Runonrise's shines** (owner, 2026-12-23, [#122](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/122): "each have their own appropriate logo as well, so Runonrise or the Runonrise Folder should be differentiated even more, maybe like a glow or shiny folder"). The eleven repo folders each wear a round linen patch, a stitched rim in a colour of its own and a felt picture after the project's own words: a vault door (V.A.U.L.T), a football (Golazo26), a graph whose path is a mamba (GraphTCR-Mamba-Manuscript), a house being built (Portfolio-Forge), a chip with a spark (EECS-GeneralLabs), a quilt with a coin (Quiltify), the critter asleep (PomodoroCritter), a ladybird under a glass (Bug-Finder-Sheet), a keep (Ironhold), a worn portfolio case (Ellisons-Old-Portfolio), a cloud with the summer sun over a book (aws-clf-study-guide). All our own, modelled in Blender (`art/scripts/build_folder_logos.py`); never another company's mark. The Runonrise folder wears no patch: it keeps the supplied mark, in its own colours, and is the only one with a light behind it (gold over pink over indigo, a slow swell, no flashing) and a gleam that goes over its glossy cover every 5.2 s, in both views (`src/room3d/hero-shine.ts`, `house.css`). Reduced motion: the light is still and nothing goes over it.
- **Edge cases** (2026-12-23): in a low window Pelari's words are beside it instead of over its head, and on a short phone the carousel sits lower, so its words clear the buttons at the top. The folder box stays open when the view changes: the carousel becomes the floating folders and back (the flat house's old staircase of folders is never shown for it). The names lie over the floating folders' lower edge, under the patches.
- On click, the trophy lifts 1 cm and turns 15°. On close, it sets back down. Both.
- A light sweeps across the brass on hover (a highlight clipped to the trophy). Both.
- The medal swings on its stand. Both *(2D: the medal is its own layer)*.
- The ThunderHacks II bolt rocks once on its walnut block (the list said "the star spins a quarter turn", but the bolt replaced the star in [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)). Both.
- The shelf gives a slight dip and spring as a trophy lifts off and sets down. Both *(2D: the shelf is its own layer)*.
- *As built (Step 5, object 11, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), 2026-12-22):* pointed at from across the room, the light runs along all four trophies. A click takes the visitor to the shelf: the flat house cuts to the rendered close-up, the 3D camera goes to that render's own place and lens (0.7 s, a cut under reduced motion), so the same four buttons lie on the real trophies. There, hover, focus or tap sweeps the light once across that trophy (520 ms), swings the medal (up to 11° in 3D, 9° in the flat frames, dying away) or rocks the bolt once (up to 5°). A click lifts the trophy 1 cm and turns it 15° in about 300 ms while the shelf gives 2 to 3 mm and springs back; closing sets it down the same way. In 3D the camera also comes close enough to read the engraving; one step back is the shelf, the next is the room. Flat house: 18 rendered crops per mood and artboard, fetched only with the close-up (`art/scripts/render_trophy_frames.py`). Reduced motion: no light, no swing; the open trophy simply stands lifted.
- **A trophy's popup** (2026-12-22, [#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100); no beige panel): the trophy picked comes up off the shelf to the visitor in a warm light, over a brass plaque with a screw in each corner (`src/house/TrophyPopup.tsx`, `trophy-held.ts`; 3D: `src/room3d/trophy-show.ts`). Cut into the plaque are the trophy's own engraving and, under a line, the resume's exact words. The names of all four stand under it, each a click away.
  - The first trophy taken down in a visit gets confetti, once. A light runs over the brass (flat house); in 3D the real one turns slowly from side to side.
  - Reduced motion: the trophy is simply there, no confetti, no turning.

#### Paper stacks (Education, Interests)
- On click, the top sheet slides toward the camera *(planned)*. On close, it slides back. Both.
- The near corner lifts once, softly, on hover, its shadow growing lighter as it rises (owner, 2026-12-23: three quick flips over a black shadow looked like a glitch). 3D. *(2D: the gleam over the papers is faint, so the words are never washed out.)*
- The Interests sheets fan out to show all five headings. Both *(2D: five sheet layers)*.
- **As built** ([#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), object 12): in 3D, clicking the desk moves the camera over it, to the place and lens of the flat house's close-up, and the papers there are full models with their print sharp enough to read (`desk.glb`, `src/room3d/desk.ts`). The top sheet slides 3 cm out from under the clip in 250 ms; opened, the camera leans in until the page can be read beside the panel. The top Interests sheet is the owner's handwritten list and already names all five, so the four sheets fanning out under it (up to about 4 degrees each way about the clip) are blank: no heading is cut off by the sheet above. On hover or focus the near corner lifts once and settles, in 1.1 s (three quick flips until 2026-12-23). The flat house plays the slide and the fan as three rendered frames per stack (`art/scripts/render_desk_frames.py`). Reduced motion: no flutter, and the open stack simply lies slid out.
- **The papers come up to the reader** (owner, 2026-12-22, [#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100): "there should be a special page for each interest too! In the Front is the list of interests, in the back you'll put the explanation of the interests"). Opened, the kraft folder comes up off the desk with its sheets under the clip, the desk behind it out of focus; no panel at the side (`src/house/PaperPopup.tsx`).
  - **Interests:** the front sheet is the list, each with a small picture; behind it a sheet for each interest, in its own colour, with its illustration and the owner's words. The sheets turn over the clip (520 ms). "Turn the page", "Back to the list" and the arrow keys move through them.
  - **Education:** both schools are on the one sheet, each with its crest and a small picture (a cap, a pile of books). Nothing about them is on a second page: a recruiter sees both at once.
  - **Illustrations**, all from Blender (`build_paper_props.py`): a football in a scarf before its goal; a volleyball over the net; a hand that touches a light; a page being put together from blocks, with a pencil; three friends and their ball. They hop when their page comes up and tilt when pointed at in the list.
  - Reduced motion: the folder is simply there and pages change at once.

#### Laptop and stickers
- On click, the laptop turns 10° toward the camera *(planned)* and opens, and the screen comes on (see the laptop spec). On close, it shuts and turns back. Both *(2D: an "open" render with the screen area left for the DOM layer)*.
- Stickers peel up at a corner on hover. 3D.
- In the panel, the stickers light up one by one when it opens. Both.
- **As built** ([#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), object 13): the laptop has an inside, modelled in Blender (`art/scripts/refine_laptop.py`): a 62-key keyboard, a trackpad and a 16:10 display. Its keys are glossy and printed with real letters, numbers and symbols, its deck and glass shine (owner, 2026-12-22). It turns 9 degrees in 250 ms, square to the room, while the lid rises 120 degrees, open in 0.7 s, and the view moves straight in on it: the display is an upright rectangle taking 60% of the width, the keyboard under it, so its text is never slanted or blurred. The flat house's picture and the 3D camera use the same place and lens. In 3D a sticker peels up at its near corner while it is pointed at, showing its white back. Reduced motion: open or shut at once, the code already typed, no peel, no lighting up.
- **The laptop's own popup** ([#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100), owner, 2026-12-22: "COMPLETELY remove the background popups ... each and every section their own unique popups"): no panel at the side. `src/house/LaptopPopup.tsx` lies on the display (960 x 600 of its own pixels, never shown under 0.75 of that, so its smallest text stays at 12 px or more) with three things on it: PomodoroCritter's own `PomodoroTimer.java`, as published, being typed; the game's cover; and the coursework, the real section's own part, its stickers lighting up one by one. On windows where the display would be smaller, and on phones, the same popup fills the window.
- **Small and low windows** (checked 2026-12-23 at 320 x 640 to 1920 x 1080): the Education and Interests sheets never let one line lie over another; under 650 px of height (a phone on its side) the sheet comes alone, wide, and scrolls. When the laptop's popup fills the window, the sound button stays above it.
- **The 3D room is live** (owner, 2026-12-23: "I don't see why we should wait"): "See it in 3D" is offered to every visitor on a computer with WebGL2, never on phones or weak devices.
- **The desk on a phone** (owner, 2026-12-23: "you have to turn your phone horizontally for the table"): its close-up faces a phone held upright: the papers side by side, the laptop under them, the books and pencils along the far edge (`pose_desk_phone`, `build_closeups.py`). Only that picture is arranged so; the room and the desktop's desk are as they were.
- **Turning the screen** (2026-12-23): the house swaps to the render for the new shape and keeps everything as it was: an open popup, a round of the game, a half-written letter, the toys on the rug. Only the 3D room gives way to the flat house when the screen takes a phone's shape.
- **The skills glide by** (owner, 2026-12-23: "in a trading market, you see scores passing by you in a linear flat direction that seems like a circle"): on the laptop, Coursework and extras is one strip, the eight stickers alone, moving left at 48 px a second and round again with no end in sight; they fade at both edges. A sticker clicked on the lid starts in the middle, lit. The strip stops while it is pointed at, and **Pause** stops it for good (WCAG 2.2.2). To assistive technology it is a plain list of eight. Reduced motion: all eight stand still.
- **The desk is one object** (owner, 2026-12-23: "make the Table the entire highlight object, so it is more convenient to reach the other three"): in the room, in both views, the desk with its chair and all that lies on it has one outline and one button, which leads to its close-up. The papers, the laptop and its stickers are buttons there, no longer in the room. The flat house's outline is rendered too (`render_2d.py --only desk`, then `scripts/hit-shapes.ts --desk`).
- **The plant game, as built: "Planty Foods"** (the owner's name; [#97](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/97); methods and rule chosen by the owner, 2026-12-22). Its cover is an old arcade game's title screen: the Blender renders brought down to 124 x 110 pixels in 28 colours, the title in Forge Arcade. **Play** gives it the whole screen for a round: a green and blue meadow with a beam of light on the plant. The plant asks for five of the seven, in a new order each round: milk, a song, coffee, a bedtime story, sunglasses, a joke, a tiny scarf. What it wants shows as a picture and in words. The right thing tips over the plant and grows it a stage (sprout to full bloom); a wrong one makes it droop, grey, for a second. **Health** starts at 40 (12 up for a right thing, 10 down for a wrong one, never under 10); **Happiness** starts at 60 (30 up, 30 down, and 5 down for each second it waits); under 25 it sulks. Full bloom fills both. Neither ends the round. The time to full bloom is the score, and the best one stays on the device (`pf:plant-best`). Pointed at or focused, each thing glows in its own colour, and so does the plant. In bloom it wears the sunglasses and the scarf if it was given them. The eighth button is the clock and **Stop**; Escape also ends the round, and only the round. Arrow keys move over the buttons. Its pictures load only when Play is pointed at or pressed, and the clock waits for them. Reduced motion: the stages change at once, no tipping, no leaning, no lifting. It holds no content, so the plain HTML has nothing to match. Rules `src/house/plant-game.ts`, screen `src/house/PlantGame.tsx`, art `art/scripts/build_plant_game.py`. Contrast on the popup: linen `#F3ECDF` on `#10151C` and `#1F2833` above 12:1; white on the buttons `#22303D` above 12:1; ink `#14181F` on Play `#FFE14D` above 13:1.
  - **Reworked 2026-12-23** (owner: "make the UI Thumbnail of the game animated", "the best scores should be a separate column on the right", "a little too boxy", "the 'It's in the mood for a...' should be animated, funny"): the cover plays by itself in big pixels, a ten-second loop: five things hop over to the plant and it grows, blooms and dances (reduced motion: in bloom, still). The game is exactly as large as the code beside it; the **five best times** have a column of their own at its right, also during a round (`pf:plant-scores`; an older `pf:plant-best` still counts), the newest one lit. The wish is a speech bubble: the seven pictures spin by like a fruit machine for 460 ms, then one lands and wags, with a dry remark under it; what it says to the right thing is that thing's own. The things lie on the soil like seeds, no longer in boxes. Contrast: ink `#14181F` on the seeds' tints and the cream bubble above 12:1; `#9C2F14` on `#FFFAF0` 7.2:1; ink on the lit time `#FFE14D` above 13:1.
  - **Finished 2026-12-23** (owner: "don't leave the game until the user clicks the button to leave the game", "an expressive face", "make sure everything is properly fitted"): full bloom stays. The bars slide away, the sunflower dances with the time and "Your best yet!" in its bubble, and the seven things give way to **Play again** and **Leave game**, which leads back to the playing cover (the old bloomed cover is gone). Escape leaves the game too, wherever the focus is, and never closes the laptop during a round. The plant has a **face**, seven of them modelled in Blender: on the pot until it flowers, then on the smooth middle of the flower. It asks, blinks, gapes while the wish spins, laughs at the right thing, squints with its tongue out at a wrong one, cries while it sulks, and has stars in its eyes in bloom (`lookOf` in `plant-game.ts`). Reduced motion: no blink, no dance. The tiles are rounded, not egg-shaped, so a picture or word never crosses an edge; a browser test measures every one.

#### Toy pile (decoration; reacts to toys, never to hover)
- Pieces are pushed aside by toys in the 3D room. 3D. (The planned 2D nudge never triggers: see the 2D house's pile note.)
- A spinning top spins after being hit; the marble and the bouncy ball roll away; the small wooden car rolls a short way; a die tumbles and lands on a number; a peg doll tips over. 3D (physics).
- *As built in 3D (Step 5, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80)):* a top stands up, spins and wanders in a small circle, kicks off what it touches, then totters and falls (about 2 s); the car rolls along its own wheels only; the peg dolls lie on their sides, so a knock sends one up on end before it tips over. Pieces that move push their neighbours. What was pushed stays pushed.

#### Room (not clickable)
- The sconces click off and on with the theme switch, and the light shifts from lamplight to daylight (a 600ms cross-fade between the theme renders in 2D; a lighting blend in 3D). Both.
- ~~The door swings wider as the engine passes, then drifts back.~~ Dropped with [#76](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/76): the engine no longer passes the door.
- *(Ambient)* A breath of wind outside the window, now and then (#101, see "The window"). 3D. (It replaces the curtains' draft from the door, which is shut.)
- The plant's leaves shiver when a toy lands nearby. 3D *(2D: the plant layer sways as one piece)*.
- *(Ambient)* The desk chair turns slightly, rarely. 3D.
- *(Ambient)* The wall sign swings once on first arrival; the sign art and its DOM text move together about the nail (±2°) so the text stays real and readable. Both.
- *(Ambient)* The welcome note flutters on its pin. 3D *(2D: the note and its DOM text rock ±1° as one piece)*.
- **Built** (2026-12-22, [#80](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/80), `src/room3d/room-life.ts`, `src/house/light-fade.ts`): the theme switch clicks twice, 140 ms apart, one for each lamp. In the 3D room the old light stays and the new one comes up over it in 600 ms, the left lamp's half of the room first. In the flat house the new light's pictures are fetched first, then the browser fades from one view to the other (a view transition; browsers without it switch at once). The bedside plant's leaves tremble for 0.9 s when a toy lands, harder the nearer it is, its pot still. The sign swings once on arrival (at most 2 degrees about its nail, 2.6 s) and its real text turns with it. The note flutters 1 degree every 22 to 40 s and the chair turns 3 to 5 degrees and back every 45 to 80 s, only while nothing is open. These small moves are 3D only: the flat house was finished by the owner on 2026-12-14. The curtains come with [#101](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/101). Reduced motion: none of it, and the light changes at once.

#### Camera and view changes
- The camera moves to frame a clicked object, and back on Escape; it shifts slightly with the mouse (±2°, 3D only); the room dims 25% when a panel opens *(planned)*.
- Switching to 3D: the 2D still fades into the live 3D room. Switching back: the camera returns to its start, then fades to the flat house.
- A short fade-in when the house shows without the loading screen (never in the 2D house since 2026-12-14: the loading screen shows on every visit).

#### Loading scene
- Birds fly, trees sway, petals fall from the trees to the grass; a thin progress line fills; blur and fade into the house *(planned)*.
- Clouds drift slowly. Light sparkles softly on the sea (slow and low in contrast, never a flash). Grass and flowers ripple in waves (2D: the grass layers sway with a small shear). The signpost text fades in.
- Every new loading layer counts against the loading scene budget.

#### On-screen interface
- Heading letters bounce on hover; hover labels fade in and rise 4px; panels slide in *(planned)*.
- The mute icon animates its sound waves on and off.
- The theme switch gains a small glyph that turns from a lamp to a sun (the glyphs are rendered from Blender: the sconce and the loading scene's sun).
- The "Tidy up" button pops in after the spill.
- The first-visit hint bounces once, then settles.

### The mixed toy pile (decoration)

- **Reference:** MixedToyPile.webp: a dense scatter of small studded bricks in many colors, two minifigures. Used for **density and messiness only**.
- **Contents (all original Blender models):** about 70% bricks (1×1, 1×2, 2×2, 1×4 bricks and plates with soft rounded studs, no lettering) and about 30% small toys: wooden peg dolls (instead of minifigures), marbles, dice, crayons, a spinning top, jacks, a small wooden car, a bouncy ball.
- **Spread:** messy across the **whole** rug, denser at the edges and near the toy box (as if spilled before), thinning toward the camera. Max pile height 4 cm so it never hides a toy from the default camera.
- **Clear patches:** none inside any keep-out pad (footprint radius + 12 cm) around every clickable object and every spilled toy's landing pad. Pads read as bare rug.
- **Layout authoring:** scattered in Blender (Geometry Nodes, density painted on the rug, pads masked out), settled with a Blender rigid-body bake, then exported as instance transforms (JSON) plus the baked contact darkening in the rug lightmap.
- **Rendering:** one `InstancedMesh` per piece type (about 12–16 types). Instance count by GPU tier: tier 3: 320, tier 2: 220, tier 1: 100 (largest pieces kept).
- **Physics (capped bodies):**
  - At rest, pile pieces are render-only instances with **no physics bodies**.
  - When a moving toy (spill, throw, drag, tidy) comes within its radius + speed × 0.1 s of a piece, that piece is **promoted** to a dynamic body from a fixed pool. A 10 cm uniform grid makes the lookup cheap. *(As built, 2026-12-17: every piece is checked directly; at 186 pieces that costs nothing measurable, so there is no grid.)*
  - **Pool cap:** tier 3: 64, tier 2: 40, tier 1: 16, reduced motion: 0. When the pool is full, the oldest sleeping body is demoted first. If none are asleep, extra pieces get a small kinematic nudge instead of simulation.
  - Promoted pieces use simple colliders (cuboid for bricks, ball for marbles, capsule for crayons) and density 1.05 g/cm³ (plastic) or 0.65 (wood).
  - Pieces auto-sleep after 0.5 s below threshold and are **demoted** back to instances with their new transform. The pile stays where it was pushed for the rest of the visit.
  - Total dynamic bodies never exceed 16 toys + the pool (max 80).
- **Interaction:** none. Pile pieces aren't raycast targets (pointer events pass through to the rug and toys), show no hover label, outline or cursor, and are hidden from assistive technology. Dragging a toy through the pile pushes pieces aside.
- **Sound:** a separate "pile" bus (see Sound system), so spill landings sound like a clatter, not a hailstorm.
- **Reduced motion:** the pile is fully static.
- **Built** ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): the 14 piece types are modelled in a hidden `PILE_library` collection (bricks and plates with hollow undersides and soft rounded studs, no lettering; a faceless peg doll; a glass marble with a twisted color ribbon; a die with real pip dimples; a crayon with a paper band; a wooden spinning top; a jack; a small wooden car; a marbled bouncy ball), all at ×1.25. The `GLB_pile` layout has 276 pieces (about 70% bricks and plates; 14 were cleared from around the FloodNet wave blocks) scattered by density (thicker at the rug's edges and around the toy box, thinner toward the camera), dropped and settled with a rigid-body simulation, then filtered: nothing off the rug, nothing over 4 cm, nothing under the bed's foot, and nothing within 12 cm of any clickable object's footprint or of the bridge track. Crayons and peg dolls are laid on their sides after the settle. Pieces share their library meshes, with per-piece colors from the `brick-*` palette.

### Room props

Decoration never competes with clickable objects: props are lower-contrast, never outlined, never labelled, never hover-reactive, and kept out of keep-out pads. Triangle budgets are for the final in-game mesh (after decimation), not the Blender working mesh.

| Prop | Purpose | Tris (approx.) | Clickable? |
|---|---|---|---|
| Room shell (four walls and a ceiling for the in-room camera, floor, picture rail, skirting, beadboard via normal map; budget re-checked in Step 4) | defines the room; navy and plaid set the palette | 4,000 | no |
| Window + sash + glass + sill | cool daylight source, depth | 2,500 | no |
| Curtains (2 panels + rod) | soft cream texture, frames the window | 4,000 | no |
| Door + frame + knob + hinges (shut, #101) | "house" feel | 2,500 | no (the train is) |
| Hallway card behind door | not seen since the door is shut (#101) | 50 | no |
| Bed (frame, mattress, duvet, 3 pillows) | anchors the room; backdrop for the toy box | 12,000 | no |
| Wall sconces ×2 (red shades, brass arms) | key warm light, red accent | 2,400 | no |
| Poster / framed print ×2 | personality (owner, 2026-12-04, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): **space** (the owner loved space as a kid: an original toy astronaut waving mid-bounce over a cratered moon, a ringed planet, stars) in the larger walnut frame, and the **sunrise print** in the smaller oak frame (unchanged). The space poster is an original Blender scene rendered to its print texture by `art/scripts/build_posters.py`; the owner's reference sets the mood only | 600 | no |
| Floating shelf | holds the trophies | 800 | yes (Achievements) |
| Trophies ×4 | the achievements | 8,000 | yes (Achievements) |
| Desk (+ one drawer) | holds the paper stacks and laptop | 3,000 | no (the papers and laptop are) |
| Paper stacks ×2 + kraft folders | Education, Interests | 1,500 | yes |
| Desk laptop (closed) | Coursework and extras sticker sheet | 1,200 | yes |
| Skill stickers (decals, one atlas) | skills on folders, folder box side and laptop | ~20 quads + atlas 1024² | yes (hover/tap/focus) |
| Wall sign + linen card | name and role in the room | 400 | no (DOM text) |
| Desk chair | scale reference, fills the corner | 3,000 | no |
| Rug (plane + bevelled edge) | stage for the toys; checker pattern | 500 | no |
| Small clutter: books on the desk, pencil cup, cap hooks, a plant | lived-in detail, far from the rug | 6,000 total | no |
| Toy pile (12–16 piece types, instanced) | messy, playful floor | 250–600 per type; ≤ 90,000 rendered at tier 3 | no |

Section toys and set pieces (for comparison): toy box + nameplate 6,500; blocks 6 × 600; flasks 3 × 2,000; controller 5,000; mailbox 4,000; photo stack 500; bridge + engine 8,000; folder box with 12 folders (Runonrise hero included) 9,500.

**Blender asset list** (everything above is modelled in Blender; this is the checklist): room shell, window and curtains, door and hallway card, bed, sconces ×2, posters ×2, wall sign, desk, desk chair, small clutter, floating shelf, trophies ×4, paper stacks ×2, **desk laptop**, rug, toy pile pieces (12–16 types), toy box with nameplate, building blocks, crocheted flasks, controller, photo prints, mailbox, bridge and engine, folder box, standard hanging folders, **Runonrise hero folder (glossy indigo, foil emblem)**, **skill sticker decals and atlas**.

**Loading scene (a second Scene, "Loading", inside the same `scene.blend`, same conventions; see [ASSETS.md](ASSETS.md)):** one **fixed eye-level camera** (1.65 m, horizon at 45 to 50%, a central 9:16 safe area for phones); the **island path**; the **sea at the horizon**; **sakura trees** along both sides (gaps that show the sea), petals drifting and fallen; **flowers and grass** (instanced, with a sway attribute); **sun and clouds**; **animated birds** (2 or 3, tree-to-tree); a **signpost with arrow** (its words are Blender letters, #65); a **simple distant house exterior** that matches the bedroom (navy siding, linen trim, oak shingles; a red front door in line with the path, the bedroom window with curtains to its left). Rendered once to the 2D layered stills and exported as the tiny 3D scene version.

### 2D house art list

Every item is a still render of the original Blender models (Stage 2: Blender is the source of truth for all art), following the art style in Layout. Each clickable item is its own render layer with an id and a position exported from Blender, so it can animate and sit under its `<button>`. "Draw" below means "render". Each layer is rendered per lighting mood (Room, Daylight) and per artboard (desktop 16:10, phone 9:16). The full per-asset list with budgets is in [ASSETS.md](ASSETS.md).

| Art | Layer | States to draw | Notes |
|---|---|---|---|
| Back wall (plaid above, beadboard below, picture rail) and left wall panel | background | Room / Daylight renders | part of the background plate |
| Window + curtains, front door (shut) | background | Room / Daylight renders | the curtains are clickable in 3D only (#101; the train runs a loop on the rug, #76) |
| Floor boards, rug (8 × 6 checker) | background | – | rug drawn in shallow oblique |
| Bed, sconces ×2 with glow pools, posters ×2 | background | glow on (Room) / off (Daylight) | glow comes from the Room lighting render |
| Wall sign + welcome note | background | note collapsed / expanded (phones) | sign and note are rendered blank; name, role and About intro are DOM text; the note's paper is a rendered texture used as a stretchable CSS border image so it can grow |
| Desk, chair, small clutter | background | – | |
| Toy pile | pile layer | rest; nudge offsets for pieces near landing pads | static, no hit targets |
| Toy box (body, lid, nameplate) | object | closed, lid hover lift, open, rim lit (drop target) | lid is its own group with the hinge as origin |
| Building blocks (4 shapes) | toy | in box (hidden), arc, rest, hover, dragged | engraved initial per block |
| Crocheted flasks (2–3) | toy | rest, hover, squash on click | stitch rows as line texture |
| Controller | toy | rest, hover, button pressed | generic, symmetric |
| Photo prints stack | toy | stacked, fanned | 5 prints, each in its photo's own aspect ratio (3 landscape, 2 portrait) |
| Mailbox | object | closed, flap open, flag up, letter out | |
| Bridge, track, engine | object | parked, running its lap (through the tunnel) | engine faceless |
| Folder box + standard folders ×11 | object | rest, folder lifted, folder open, highlighted, dimmed | six `folder-*` colors, white tabs |
| Runonrise hero folder | object | rest, lifted, open, glint pass | `rr-indigo`, same shape and white tabs, drawn thicker; `runonrise-mark.png` placed as is on the cover |
| Floating shelf + trophies ×4 | object | rest, lifted + turned (per trophy) | labels duplicated in DOM |
| Paper stacks ×2 | object | rest, top sheet slid | Interests: five sheets, one per interest |
| Desk laptop | object | rest, turned toward the visitor | lid covered in Coursework and extras stickers |
| Skill stickers (one per skill) | sticker | rest, hover/focus label, pressed | rounded die-cut, white edge, category fill, Nunito 800 label, original glyph; reused on folders, laptop, panels and plain view |
| Toy glyphs (96px, one per section) | UI | – | cut from the art above |
| **Loading scene: layered stills** (rendered from the Blender loading scene, same camera) | loading | static; reduced-motion still = all layers flattened | layers: sky + sun + clouds; sea band and far island; house and its rise; back trees; front trees left and right; path and verges (with fallen petals); foreground grass and flowers (sway); drifting petals; signpost with its words as Blender letters (#65). AVIF with alpha, desktop and phone sizes |
| **Loading scene: bird sprites** | loading | 6-frame flap, glide | 2 or 3 birds; one small sprite sheet |

### Folder box data model and interaction

**Source and freshness.** Real data, public only, fetched at **build time** and cached. Specified in [ARCHITECTURE.md](ARCHITECTURE.md#folder-box-data-github):

1. A build script calls the GitHub REST API for `ellitellicity-commits`: `GET /users/{u}` (account), `GET /users/{u}/repos?type=owner&sort=pushed` (repos), and per included repo `GET /repos/{o}/{r}` (default branch), `GET /repos/{o}/{r}/git/trees/{branch}?recursive=1` (tree), `GET /repos/{o}/{r}/languages`, `GET /repos/{o}/{r}/readme` (excerpt).
2. Output is written to a generated JSON file that all three views read. A committed snapshot is the fallback when the API is unreachable or rate-limited (60 requests/hour unauthenticated; an optional read-only `GITHUB_TOKEN` raises it).
3. Refreshed on every deploy, and optionally by a scheduled redeploy (weekly) so the box stays current without client-side API calls.
4. Never fetched from the visitor's browser: no rate limits, no token exposure, works offline once loaded.

**Order and inclusion.**
1. **Runonrise hero folder**, always first.
2. **Featured repos**, in this order (confirmed, [#6](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/6)): **V.A.U.L.T, Golazo26, GraphTCR-Mamba-Manuscript**. The order lives in the content file's `featured` list.
3. The remaining public repos by last push.
- Public, non-fork, non-archived repos only. Private repos never appear (the token, if any, has public read only).
- **Hidden:** only the profile README repo `ellitellicity-commits`. The content file keeps a `hidden` list (empty apart from that) so the owner can hide more later without a code change.
- Max 11 folders including the hero. As of 2026-12-23 that is exactly the hero plus the 10 other public repos; this site's own repo is on the front door instead ([#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)).

**Coming soon folders** (owner, 2026-12-04, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)). Repos the owner marks as unfinished, listed by name in the content file's `comingSoon` list (now **Ironhold** and **Quiltify**), never guessed from repo size. They keep their place in the box, their printed tab, name, description, languages and "Open repo on GitHub" link. What changes is inside:
- **No tabs or papers.** The README excerpt and the folders-and-files tree are not shown; the folder opens empty except for a handwritten note: **"COMING SOON!"** (owner's wording, word for word).
- **The writing animation (2D house and 3D room panels):** when the folder opens, "COMING SOON!" writes itself in **Kalam**, letter by letter, left to right, as if by pencil: each letter is revealed by a `clip-path` wipe in its own writing direction (90ms per letter, 40ms overlap, about 1 s in all), a 120ms pause at the space, and the "!" finishes with its dot last. Each letter carries a fixed, slight handwritten tilt (±2°, set once, not animated). A small pencil sprite (the clutter pencil from the desk's pencil cup, rendered in Blender, `CAM_glyph_pencil`) rides along the top of the stroke and lifts away at the end. It plays each time the folder opens, never in a loop.
- **Color:** `--ink` on `--surface`, an already verified pair; at Title size or larger.
- **Real text:** the note is real DOM text in the Kalam subset (zoomable, copyable). As with letter micro-interactions, letter spans are `aria-hidden="true"` and a `sr-only` copy reads "Coming soon" once.
- **Reduced motion:** the note is shown already written; no wipe, no pencil.
- **Plain view:** the folder entry shows the same "COMING SOON!" in Kalam, static, in place of the README excerpt and the folders-and-files list. Works with no JavaScript.
- **Renders:** nothing changes in the Blender folders (the tab still prints the repo name); the note exists only in the panel and the plain view.
- When a repo is finished, the owner removes it from `comingSoon` and the next build shows its README and tree as usual.

**The Runonrise hero folder** (decided in [#3](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/3)). All Runonrise repos (`Runonrise/R.I.S.E-CRM-*`) are private, so the hero is a **curated folder** built from the resume, not repo data. It holds the Runonrise experience: name "Runonrise (R.I.S.E CRM)", role ("Co-Founder and Lead Software Engineer"), dates ("March 2026 to Present"), stickers, and the Backend, Security and Frontend bullets. Tabs are Role, Backend, Security, Frontend; papers are the bullets.
- **It blends in:** the same hanging-folder shape, hooks and white plastic tabs as every other folder, in the same box. What sets it apart is weight and finish: **thick** (3 mm board, about twice the papers, visibly fuller) and **shiny** (glossy indigo, `rr-indigo`, matching the indigo app tile in the PDF), and it always sits **first**.
- **The emblem:** the Runonrise three-sail mark, **foil-stamped** on the front cover in its **original gradient** (amber, orange, pink, magenta, purple, indigo), from [`assets/brand/runonrise-mark.png`](assets/brand/runonrise-mark.png). Never redrawn, recolored or restyled.
- **3D material:** see the materials table (glossy plastic over a faint leather grain, clearcoat 1.0, foil emblem at metallic 0.9 and debossed 0.4 mm, using the mark's own colors).
- **2D equivalent:** a still render of the same Blender hero folder (glossy indigo, foil emblem from the mark's own pixels), in the rest, lifted and open states. The hover glint pass is a narrow linen highlight band (CSS, clipped to the folder) that crosses the cover once in 500ms; nothing filters or alters the mark.
- **Panel:** the scoped Runonrise theme (indigo panel, mark top left, gold primary).
- **Link:** https://runonrise.com/ (owner, [#14](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/14)). The panel shows a **"Visit Runonrise"** button (secondary, in the scoped Runonrise theme); like every outbound link it opens the leave dialog ("Open the Runonrise website?") and then a new tab, never an iframe. The plain view's Experience entry has the same link with "(opens in new tab)".

**Skill stickers on folders** (decided in [#8](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/8); mapping confirmed in [#13](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/13), checked against each public repo's languages and dependency files on 2026-12-02). Max 4 per folder. Sticker names are the resume's Skills wording.

| Folder | Stickers | Evidence |
|---|---|---|
| Runonrise (hero) | Flask, React, scikit-learn, Groq API | resume, Runonrise line (repos are private) |
| V.A.U.L.T | Python, JavaScript, scikit-learn | `.py` backend, `requirements.txt` (scikit-learn), `.js` |
| Golazo26 | Python, JavaScript, React, scikit-learn | `requirements.txt` (scikit-learn), `frontend/package.json` (react), `.py`, `.jsx` |
| GraphTCR-Mamba-Manuscript | Graph-Mamba, TCR-Epitope Binding Prediction | the manuscript text |
| PomodoroCritter | Java, JavaScript | 8 `.java` files under `src/main/java`, `.js` |
| Portfolio-Forge | JavaScript | current prototype in `legacy/`; revisit when the new build lands |
| Folder box side (all repos) | Git, GitHub | every repo |
| EECS-GeneralLabs, Quiltify, Ellisons-Old-Portfolio, Bug-Finder-Sheet, Ironhold, aws-clf-study-guide | none | README or HTML only; no resume skill shows in them |

**Coursework and extras (the desk laptop):** RISC-V Assembly, MySQL, CUDA, Stanford CS224W (as the owner listed), plus PyTorch, PyTorch Geometric, Graph Attention Networks and Recharts, which are on the resume but not visible in any public repo. **Java** goes on the PomodoroCritter folder (it is written in Java), not the laptop. The laptop extras stay there until a public repo shows them. All confirmed in [#13](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/13).

At build time, a check warns (never silently drops) when a sticker on a repo folder has no matching language or dependency in that repo.

**Shape** (TypeScript, illustrative):

```ts
type GitHubBox = {
  account: { login: string; profileUrl: string; publicRepoCount: number };
  fetchedAt: string;                       // ISO date, shown as "Updated Dec 2026"
  folders: Folder[];                       // ≤ 12; hero first, then featured, then by push
};

type Folder = HeroFolder | RepoFolder;

type HeroFolder = {
  kind: 'hero';
  id: 'runonrise';
  title: string;                           // "Runonrise (R.I.S.E CRM)"
  role: string; dates: string;             // exact resume wording
  stickers: SkillId[];                     // ≤ 4
  theme: 'runonrise';                      // rr-indigo cover, foil emblem
  emblem: { mark: 'assets/brand/runonrise-mark.png'; tile: 'assets/brand/runonrise-app-tile-dark.png' };
  thickness: 'hero';                       // 3 mm board, about 2x the papers
  url: 'https://runonrise.com/';           // owner (#14)
  tabs: { name: string; papers: { title: string; body: string }[] }[]; // Role, Backend, Security, Frontend
};

type RepoFolder = {
  kind: 'repo';
  name: string; url: string; description: string | null;
  color: 'slate' | 'olive' | 'blush' | 'terracotta' | 'steel' | 'plum';
  featured: boolean;
  stickers: SkillId[];                     // ≤ 4, from the content file, checked against languages
  thickness: 'standard';
  defaultBranch: string; pushedAt: string; stars: number;
  languages: { name: string; share: number }[];   // top 3
  readmeExcerpt: string | null;            // plain text, ≤ 280 chars, markdown stripped
  tabs: DirTab[];                          // top-level directories, ≤ 24
  papers: FilePaper[];                     // top-level files, ≤ 40
  truncated: boolean;                      // true if limits cut anything
};

type DirTab = {
  name: string; path: string; url: string;
  tabs: DirTab[];                          // depth limit 3 levels total
  papers: FilePaper[];
  truncated: boolean;
};

type FilePaper = { name: string; path: string; url: string; size: number; ext: string };

type SkillId = string;                     // e.g. 'python', 'scikit-learn'
type Skill = {
  id: SkillId;
  label: string;                           // resume wording, e.g. "PyTorch Geometric"
  category: 'lang' | 'tool' | 'ml';        // sticker fill
  glyph: 'brace' | 'cylinder' | 'gear' | 'graph';
  placement: 'folders' | 'folderBox' | 'laptop'; // laptop = "Coursework and extras"
  note: string | null;                     // laptop panel line, resume facts only
};
// "Used in" lists are derived from the folders' stickers, never typed by hand.
```

**Safety filters at build:** drop any path matching `.env*`, `*.pem`, `*.key`, `id_*`, `*secret*` even if public (defense in depth). File contents are never fetched or shown, only names, sizes and links. README text is stripped to plain text and rendered as text, never as HTML.

**Drilling in (2D house and 3D room; 2D uses the same steps with drawn folders):**
1. **Box:** click frames the box; arrow keys or hover move along tabs.
2. **Folder:** select → the folder lifts 15 cm out of the box (400ms, paper slide sound; the hero folder lifts slower, 550ms, with a heavier card sound; the first time per visit, the [sail cutscene](#runonrise-hero-folder-the-sail-cutscene-owner-2026-12-10) plays first) and opens toward the camera. Its front shows name, description, languages and the README excerpt (the hero shows role, dates and stack). Its **tabs** stick up along the top edge; its **papers** fan inside.
3. **Tab (directory):** select → that directory's contents slide forward as a new set of papers and sub-tabs. A breadcrumb in the panel shows `ellitellicity-commits / repo / dir / subdir`.
4. **Paper (file):** select → a small card with name, path, size and **View on GitHub**. (Hero papers show the bullet text instead.)
5. **Leaving:** "Open repo on GitHub" and "View on GitHub" both go through the leave dialog ("Leave the site?") to a new tab. While the dialog is open, the chosen folder tilts toward the camera. On **Off we go!**, the folder opens, the screen fades, and then the new tab opens: see [Leaving from the folder box](#leaving-from-the-folder-box-open-fade-then-the-new-tab).
6. **Back:** Escape or the breadcrumb goes up one level. At the top, the folder drops back into the box (soft thump).

**Plain view equivalent:** a GitHub section listing the folders as cards, the hero card first in its Runonrise theme with the mark. Each card shows its skill stickers as text items. Each repo expands into a nested `<details>` tree of directories and files with real links (crawlable, keyboard-native), plus "Updated <date>" from `fetchedAt`. The same Runonrise content also appears in the Experience section.

### Sound system

The 2D house and the 3D room share this whole system and the same files. In the 2D house, each choreographed bounce or landing raises the same material contact event, with a fixed impact speed per bounce (first bounce "medium", second "soft"). The plain view is silent.

- **Unlock:** no audio context, no audio download, nothing plays until the first user gesture (click, tap or key press). The mute toggle is visible before that.
- **Buses and defaults:** master 0.7; UI/hover bus 0.5; collisions 0.6; pile 0.25; mechanisms (lid, doors, train) 0.8. One global volume slider in the HUD popover beside mute.
- **Voice cap:** at most 12 simultaneous voices total, 6 collision voices and 3 pile voices; when full, the quietest or oldest voice is cut.
- **Hover throttle:** the same object re-triggers no sooner than 350ms; across all objects at most 4 hover sounds per second. Focus from keyboard follows the same rules.
- **Collisions (material and impact speed):** each collider carries a material tag: `wood`, `yarn`, `hardPlastic`, `paper`, `brick`, `rug`, `boxInterior`. On contact start, take the relative normal speed *v*:
  - below 0.25 m/s: silent;
  - gain = clamp((v − 0.25) / 2.25, 0, 1)^0.8 × the pair's gain;
  - sample tier soft / medium / hard at v < 0.8 / < 1.8 / ≥ 1.8 m/s;
  - pitch ±6% random, +4% for bodies under 50 g;
  - per-body cooldown 60ms (120ms for pile pieces).
  - Pair table (louder material wins the sample, gains multiply): wood–wood knock 1.0, wood–rug muffled thud 0.6, wood–boxInterior hollow knock 0.9, hardPlastic–any clack 0.7, brick–any small tick 0.35, paper–any slap 0.3, yarn–any soft thump 0.15.
  - **Pile clatter:** when more than 5 pile contacts start within 100ms, play one "clatter" sample (3 variants) scaled by the count instead of individual ticks.
- **Formats:** Opus in WebM with an AAC `.m4a` fallback, mono, 44.1 kHz, peaks at −3 dBFS, loudness normalized across a family so variants match. Hover and collision sounds go in one sprite; mechanisms are separate files.
- **Sources (CC0 first):** Kenney audio packs (Impact Sounds, Interface Sounds, UI Audio; CC0), Freesound.org filtered to **CC0 license only**, OpenGameArt CC0 filter, the owner's own recordings (knocking real blocks, shuffling prints, a real brick pile), and **Sonniss** GDC bundles (not CC0: each pack's license terms checked and saved in the repo; [#21](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/21)). Never Artlist. Every file is listed in the sounds log and on the credits page with source URL and license, CC0 included.
- **Visibility:** audio suspends when the tab is hidden and resumes on return.
- **Never sound-only:** every sound pairs with a visual change.

### Physics system

3D room only. The 2D house uses choreographed motion (see Layout, 2D house) and loads no physics engine.

- Engine: Rapier (via @react-three/rapier, confirmed in [ARCHITECTURE.md](ARCHITECTURE.md)). Units meters, gravity −9.81, fixed 60 Hz step, auto-sleep on.
- **Section toys:** ≤ 16 dynamic bodies (expected about 8: 4 blocks, 2 flasks, 1 controller, 1 photo stack).
- **Pile pool:** ≤ 64 promoted bodies (by tier, see the pile spec). Hard ceiling 80 dynamic bodies total.
- Colliders are simple shapes authored separately in Blender (cuboid, ball, capsule, cylinder, convex hull ≤ 32 vertices). Never trimesh for dynamic bodies.
- Spill and settle cap at 3s. After that all dynamic bodies sleep, pile pieces are demoted, and physics stops ticking until the next interaction.
- Tier 1 GPUs keep physics but use a 30 Hz step with interpolation.

## Do's and Don'ts

### Do:
- **Do** treat the 2D house and the 3D room as the same house: same objects, same places, same toys, sounds and sections.
- **Do** keep **All sections** and the mute toggle visible on every house screen, including panels and dialogs.
- **Do** keep the loading screen an eye-level view of the path and the house, on the TV in the room: never aerial, no countdown, no "Come in" button, and no sound unless **Sound on** is pressed ([#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)).
- **Do** build the 2D house first, the plain view alongside it, and the 3D room second.
- **Do** use `room-lamp` / `pastel-orange` for one primary action per view only.
- **Do** model every object in Blender for this project, bevel every edge (about 3% of the smallest dimension, 3 segments), and scale toys ×1.25.
- **Do** keep a clear patch of bare rug around every clickable object and landing pad.
- **Do** give every clickable object and every sticker a hover label with focus and tap equivalents; give decoration none.
- **Do** put a skill sticker only on folders whose repo really uses that skill, at most 4 per folder.
- **Do** use the Runonrise mark files exactly as supplied.
- **Do** keep heading text real in the DOM, and skip letter animation under reduced motion.
- **Do** match every moving mechanism to a sound that starts on the same frame and lasts the same length.
- **Do** scale collision sound by material and impact speed, with throttles and voice caps.
- **Do** ask before leaving and open external links in a new tab with `noopener,noreferrer`.
- **Do** freeze rendering and suspend audio while the tab is hidden; the room waits exactly as left.
- **Do** strip EXIF and GPS from every photo before it enters the repo.
- **Do** credit every texture input, sound and font on the credits page, CC0 included.
- **Do** use the resume's exact wording for achievements and mark anything not traceable to the resume PDF or GitHub as unverified until the owner confirms it.

### Don't:
- **Don't** make the 2D house a scrolling page with illustrations. It is a room you click around in; the only conventional layout is the hidden HTML underneath.
- **Don't** use stock, downloaded or AI-generated 3D models, or stock illustrations and icon sets in the 2D house. All art comes from the one Blender scene.
- **Don't** use gradient washes, mesh blobs, glassmorphism, neon glows or emoji. (The only gradient is inside the Runonrise logo file.)
- **Don't** redraw, recolor, outline, filter or distort the Runonrise mark, or invent a Runonrise URL. (The three Blender sails of the hero folder's cutscene are the one owner-approved exception; they exist only in motion and hand over to the supplied file.)
- **Don't** put technology logos on skill stickers; use the skill name and an original glyph.
- **Don't** use orange or blue pastel as text color, or white on orange.
- **Don't** set body text, labels, buttons or form text in the puffy heading font.
- **Don't** reproduce brand marks: no Thomas & Friends, Nintendo/GameCube, LEGO (no stud lettering, no minifigures), maker or retailer logos. The only logos on the site are Runonrise's (approved by its co-founder, the owner) and the two official brand badges (LinkedIn [in], GitHub Invertocat), used unmodified exactly as in [Brand badges](#brand-badges-linkedin-github-mailbox). Never imitate a company's palette across a whole object.
- **Don't** copy the GameCube's asymmetric face-button layout or yellow C-stick; the controller is generic.
- **Don't** let pile pieces or props be brighter, bigger or more animated than the clickable toys, or let them react to hover.
- **Don't** display a phone number or email address anywhere, including structured data and page metadata.
- **Don't** embed external sites in iframes.
- **Don't** play any sound before the first click, or autoplay music. *(Owner, 2026-12-12: the island's ambience does loop, after the first click only, outside in full and faintly in the room; mute stops it. See the 2026-12-12 decisions log.)*
- **Don't** put content in any view (2D house, 3D room) that isn't also in the plain view and the HTML.
- **Don't** use all-caps tracked labels or small mono eyebrows.
- **Don't** use realtime shadows or real transmission on tier 1 devices.
- **Don't** invent metrics, awards, testimonials, employers or interests.

## Accessibility

- **Target:** WCAG 2.2 AA across all three views. Contrast table above; any new pair must be computed before use.
- **The house views are the path for everyone** ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)), so they must be fully usable by keyboard and screen reader. Panels are the real HTML sections, so a screen reader reads the same text the plain HTML holds. The plain HTML remains the guarantee without JavaScript and when the house fails.
- **Skip link:** the first focusable element in the 2D house and the 3D room is "Skip to all sections", visible on focus. It opens the nameplate index and focuses its first link.
- **Keyboard map (2D house and 3D room):** Tab: skip link → top bar (All sections, See it in 3D / Flat house, theme, mute) → toy box → object list (one tab stop, arrow keys inside, order given in the toy spec) → Tidy up. Enter/Space activates; Escape closes a panel or dialog and returns focus to the object that opened it. In the 2D house the objects are real buttons in the DOM in this order.
- **Stickers:** every sticker is a button with its label as the accessible name; the folder highlight is announced in a polite live region and never relies on color or motion alone (highlighted folders also gain "uses Python" in their accessible description).
- **Nameplate index:** reachable as the first entry of the object list, also from a HUD shortcut link "All sections". The index is a real `<nav>` list of links; every section is reachable from it in two key presses.
- **Hover labels:** shown on hover, keyboard focus and tap. The same text is the object's accessible name.
- **Screen readers:** in the 3D room, a visually hidden DOM list mirrors the clickable objects (in the 2D house the objects are already DOM buttons) (`role="list"`, each a button with name and section, e.g. "Building blocks, Projects, 5 projects"). Opening an object moves focus to the panel heading. A polite live region announces state ("Toy box open. 9 toys on the rug.", "All toys put away."). The decorative pile and props are not exposed.
- **Headings:** real text in the server HTML; letter spans, when present, are `aria-hidden` with a screen-reader copy of the word.
- **Loading screen:** a polite "Loading" status; the name, role and sign as real text; **Sound on** and **Skip** as the only buttons; an `alert` on failure, with Try again (see Components, Loading screen).
- **Reduced motion** (`prefers-reduced-motion: reduce`): loading screen is a static still with a plain crossfade; spill skipped (toys on their pads), no throws, no camera dolly, no lid swing (lid simply open), static pile, no letter animation, panels fade 150ms, gallery prints unrotated. Sound still works after the first click.
- **No sound dependency:** every audio cue has a visual counterpart; the plain view is silent.
- **Touch targets:** at least 44 × 44 px for every control and every clickable object in the 2D house; clickable 3D objects get invisible hit volumes at least 44 px on screen (trophies, paper stacks and stickers included).
- **Text:** works at 200% zoom and with user font-size changes; at 200% the 2D house artboard scales down and its text (wall sign, labels, panels) stays real text at full size. No text baked into images, except engravings, tab labels and sticker labels on objects, which are always duplicated in DOM labels.
- **Images:** every photo and every hackathon thumbnail has written alt text; decorative toy glyphs have empty alt.
- **Motion safety:** camera moves under 0.8s, no rotation over 15°, no flashing. Object animations stay under 0.8s; the one exception is the Runonrise sail cutscene (about 2.5s, once per visit, skipped by any click or key, absent under reduced motion). The plant game is timed by design; it is optional, and no content depends on it.

## Performance Budget

The room, furniture, props and pile are split into several GLBs. **Revised by the owner 2026-12-15** (Step 4, [#44](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/44)): the 3D room should look like art, smooth and clean, never fuzzy or pixelated, so its budgets follow the look instead of the look following them (the old guide was 4.9 MB, with every GLB under 500 KB). The 3D room is the opt-in second view on tablets and desktops (never phones), loaded only after the 2D house is already on screen, so its weight never delays the first view. Each cap below is the measured Step 4 size plus about 10%.

| GLB / asset | Contents | Budget |
|---|---|---|
| `room-shell.glb` | walls, floor, trim, window, door, rug (main sheet 4096², floor and rug sheet 4096²) | ≤ 4.2 MB |
| `furniture.glb` | bed, desk, chair, sconces, curtains, posters, small clutter (sheet 4096²) | ≤ 3.1 MB |
| `pile.glb` | all pile piece types (one texture atlas) + instance transforms | ≤ 330 KB |
| `toybox.glb` | toy box, lid, nameplate | ≤ 460 KB |
| `toy-blocks.glb`, `toy-flasks.glb`, `toy-controller.glb`, `toy-prints.glb` | spilled toys (2048² sheets: seen up close after a click) | ≤ 810 KB / 1.43 MB / 460 KB / 200 KB |
| `mailbox.glb`, `bridge.glb`, `folderbox.glb` | fixed clickable set pieces | ≤ 150 / 460 / 360 KB |
| `engine-fine.glb` | the toy engine in plain colours, to run its lap: body, three axles, a side rod, a puff of steam | ≤ 120 KB |
| `runonrise-fine.glb` | the Runonrise folder, hanging and opening, with the supplied mark (UASTC, never quantised) | ≤ 220 KB |
| `folders-fine.glb` | the hanging folders in plain colours, to lift out, and the one that opens, with its sheets and clip; since #122 the eleven patches too (394 KB, was 171) | ≤ 420 KB |
| `mailbox-fine.glb` | the mailbox close enough to look in the eye, with the parts of its faces | ≤ 190 KB |
| `flasks-fine.glb` | both flasks held up, every stitch, with the parts of their faces | ≤ 1.6 MB |
| `blocks-fine.glb` | the four project blocks held up, their moving parts apart | ≤ 700 KB |
| `extras.glb` | shelf, four trophies, paper stacks, desk laptop, wall sign, sticker decals | ≤ 850 KB |
| `trophies.glb` | the four trophies close enough to read: the full models with their engraved words (no baked maps, lit by the room) | ≤ 520 KB |
| `desk.glb` | the desk's papers, laptop lid with its stickers, and pencil cup, close enough to read: print drawn by Blender into one image each (lit by the room) | ≤ 600 KB |
| `outside.glb` | the island seen through the window: 72k triangles, its light in both moods and its sway in every corner of the mesh, no textures (#101) | ≤ 700 KB |
| Drawn-curtain maps | a second set of light and sheen maps, fetched only when the curtains are drawn (#101) | as the first set, on demand |
| Ceiling-light maps, `lights.glb` | the ceiling light's own light and sheen, one set for both moods, fetched when the switch or the curtains are used (#101); the lamp and the switch | on demand; ≤ 40 KB |
| Lightmaps + sheen maps (KTX2, UASTC: [#75](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/75)) | light: shell + rug 2048², furniture + props 2048²; sheen: 1024² each; per mood (denoised) | ≤ 10.4 MB both moods (≤ 5.3 MB per mood) |
| Audio | sprite + mechanism files | ≤ 600 KB |
| **Total 3D scene** | | **≤ 21.5 MB** (owner chose UASTC lightmaps 2026-12-16, #75; was 15.5 MB) |

- **Slightly over is fine** (owner, 2026-12-16, [#78](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/78)): after the train loop (#76) the lightmaps + sheen maps are 11,123 KB of the 10,600 KB guide, the scene 22,066 KB of 22,000 KB, and `bridge.glb` 504 of 460 KB. The owner accepted these as they are; the guide stays where it is, and `scripts/optimize-glb.ts` keeps flagging anything over it, so a larger jump still comes back to the owner.
- **No normal maps on the lightmapped groups** (owner, 2026-12-15): their light is baked, so a normal map would only bend the brass reflections; dropping them saved 3.2 MB with no visible change. The toys keep theirs.
- **Load order:** the loading scene first (see its budget), then the first interactive view (closed box) = room-shell, furniture, pile, toybox and the active mood's lightmaps and sheen maps ≈ 12 MB, streamed while the 2D house stays usable. Toys, set pieces, extras and audio stream in behind it; the other mood's lightmaps load on the theme switch. Gallery photos load only when the gallery opens and don't count toward the scene; hackathon thumbnails (WebP, ≤ 80 KB each, ≤ 200 KB for all five) load only when the controller panel opens.
- **Step 5 to-do (found in the Step 4 preview):** 322k triangles on screen at the 2D camera (over the tier 3 line below; the pile and the realtime furniture are the levers); three.js ignores `material.envMapIntensity` for `scene.environment`, so set `envMap` per material; light the toys with a cube map captured from the lightmapped room, boosted to match the lightmapped room (the preview: x6 lamplit, x3.2 daylight; 2026-12-16 the toys then measure 0.8 to 1.1 of the 2D renders' brightness in both moods, so lamplit is warmer, not darker), with half its colour (captured from the room's middle it sees mostly the orange floor, while the toys sit on the white rug), and half its reflection on painted and wooden toys, boosted like the light only where matte (roughness 0.5 and up: the 2D blocks' pale satin comes from the full-strength lamps; boosted on glossy photo prints it washes them white); a light softening pass after the tone map (the preview: 4 bilinear taps at 0.6 px, mixed in at 0.35; owner 2026-12-16: "sharp, with a subtle softness"), which takes the last single-pixel shimmer off fine detail; reflections on lightmapped surfaces only where they are metal; anisotropic filtering on every texture; device pixel ratio up to 2.
- **Compression:** Meshopt geometry, KTX2 textures (ETC1S at top quality for colour, normals and ORM; UASTC for the brand sheets, the lightmaps and the sheen maps, #75). Toy sheets 2048², pile atlas 1024².
- **Triangles on screen:** tier 3 ≤ 250k, tier 2 ≤ 180k, tier 1 ≤ 100k (the pile instance count is the main lever).
- **Draw calls:** ≤ 90 (static room merged by material; one call per pile piece type).
- **Plain HTML:** works with no JavaScript at all; the theme switch adds ≤ 10 KB JS gzipped. LCP ≤ 2.0s on a mid-range phone over 4G. The heading font subset is preloaded (≈35 KB).
- **2D house** (on top of the plain view's HTML): ≤ 90 KB JS gzipped (house layer, choreography, sound engine; 80 KB until Step 5, #82), rendered art layers (AVIF) ≤ 400 KB for the first view on desktop and ≤ 260 KB on phones (220 KB until #63), never below 1920 × 1080 (budgets in [ARCHITECTURE.md](ARCHITECTURE.md#performance-budgets); Stage 2 replaced the earlier inline SVG budget), LCP ≤ 2.5s on a mid-range phone over 4G, 60 fps during the spill on a mid-range phone. Audio (≤ 600 KB) downloads only after the first gesture (phones: ≤ 150 KB sprite, rest on demand). No physics engine, no WebGL.
- **3D JS chunk** (three, r3f, rapier wasm): lazy-loaded only after the visitor chooses 3D, about 1.2 MB gz, never on the 2D house or plain path.
- **GPU tier detection** (e.g. `detect-gpu`) runs only on non-phones, only to decide whether to offer "See it in 3D", and again before downloading 3D assets:
  - **Save-Data on, or `deviceMemory` ≤ 2:** the 2D house, phone-light (smallest layers, sound only after the first tap) ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)).
  - **No WebGL2 or tier 0:** 2D house; "See it in 3D" not offered.
  - **Tier 1:** DPR 1, no realtime shadows (blob shadows), 30 Hz physics, 100 pile instances, pile pool 16, no post-processing.
  - **Tier 2:** DPR ≤ 1.5, 220 pile instances, pool 40. **Tier 3:** DPR ≤ 2, 320 pile instances, pool 64.
- **Runtime guard:** if average frame rate stays under 45 fps for 3s, step down one tier automatically (drei `PerformanceMonitor`) and say so in a small HUD note. Below tier 1, offer the flat house: "The flat house will run smoother here."
- **Idle cost** (built 2026-12-23, `src/room3d/pace.ts`): the room is drawn only when its picture changes, and once a second at rest; pause entirely when the tab is hidden.
- **What made it choppy** (owner, 2026-12-23): clear glass (the marbles, the folder box's front) was drawn with `transmission`, which draws the whole room a second time in every frame: 17.4 ms a frame of the 16.7 there are, on an M4 at 2880 x 1800. Never use it: `plainGlass` (`look.ts`) makes such glass simply see-through (7.2 ms). The ceiling light and the curtains cost no more than the rest. On a machine that still falls behind, the picture gets a little smaller while things move, and is in full again at rest.
- **Loading screen:** loads before everything else: the island's pictures ≤ 150 KB together, the corner round the TV ≤ 190 KB after them. See Components, Loading screen.

## Honesty, Privacy and Credits

- **Facts:** only from `content/Ellison_Naz_Resume_NEW.pdf` and public GitHub. CONTENT.md tags every claim with its source; anything else is marked `[UNVERIFIED]` and hidden in production builds until confirmed.
- **Wording:** keep the resume's exact claims, e.g. "Accepted for poster presentation at the Pacific Symposium on Biocomputing (PSB 2027)" and the four achievements quoted in the trophy spec. No inflation.
- **Personal data:** no phone number anywhere; no email address displayed (contact form only); the resume PDF is not served by the site and is not committed. The one exception is the **public resume** (`public/Ellison_Naz_Resume.pdf`; owner, 2026-12-24): its top line has only the location, LinkedIn and GitHub, and a unit test holds it to the version that was checked.
- **Photos:** EXIF and location data stripped; uncropped; people shown must be comfortable being online. Five approved, two held back and blocked from the repo and build ([#15](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/15)). Captions are the owner's final wording (only three photos have one); alt text never identifies people from their faces, only from the owner's word. Badges and screen contents that show names, usernames or local addresses are blurred by default.
- **Reference images:** never committed (the repo is public). They're listed in [REFERENCES.md](REFERENCES.md) and kept locally; a repo-local copy goes in the gitignored `references/` folder.
- **Brands:** no logos or trade dress from the reference products (Thomas & Friends, GameCube, LEGO minifigures and stud marks, AJB Joinery, Stanley, etc.). References inform material, form and density only. Runonrise is the owner's own company: its name and logo are approved ([#3](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/3)) and appear only on the hero folder, its panel and the Experience entry, from the files in `assets/brand/`. Its source PDF is not committed. The LinkedIn and GitHub marks appear only as the small badges in [Brand badges](#brand-badges-linkedin-github-mailbox), from the official files, unmodified ([#26](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/26)).
- **Links:** no invented URLs. Every outbound link comes from the resume, public GitHub or the owner (Runonrise: https://runonrise.com/, [#14](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/14)).
- **Credits page** (`/credits`): every texture input, HDRI, sound, font and library with author, source URL and license, plus a line that every 3D model and every 2D house render is original, modelled in Blender for this site, and the line "LinkedIn and GitHub logos belong to their owners and are used unmodified to mark links to those services."

## Site identity and hosting

Decided in [#9](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/9):
- **Site title:** "Ellison Naz | Portfolio" (the `<title>` of the home page, the Open Graph title and the credits page header). Section deep links may extend it, e.g. "Projects · Ellison Naz | Portfolio". "Portfolio Forge" stays the repository and design-system name only.
- **Domain:** no custom domain for now. The site lives on its default Vercel URL (`*.vercel.app`). A custom domain can be added later without design changes; the canonical URL comes from configuration, never hard-coded.
- **Indexing:** **preview deployments are `noindex`**: the build adds `<meta name="robots" content="noindex">` and an `X-Robots-Tag: noindex` header whenever the deployment is not production (Vercel's own preview protection is a second layer, not the only one). **Production can be indexed**: real HTML, a `sitemap.xml`, a `robots.txt` that allows crawling, and `<link rel="canonical">` to the production URL.
- **Metadata:** no phone number or email address in titles, descriptions, Open Graph tags or structured data.

## Decisions log (Stage 1, 2026-12-02)

| Issue | Decision |
|---|---|
| [#3](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/3) | Runonrise hero folder from the resume; name and logo approved; mark extracted to `assets/brand/`; glossy indigo folder with a foil emblem, same shape and tabs as the rest; link is a placeholder |
| [#6](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/6) | Featured: V.A.U.L.T, Golazo26, GraphTCR-Mamba-Manuscript; hidden: the profile README repo only |
| [#7](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/7) | Toy box engraving "ELLISON'S TOYS" (Step 2, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33): set as "Ellison's Toys" in Bagel Fat One, painted `room-oak`) |
| [#8](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/8) | Skills become stickers on folders (max 4), plus a "Coursework and extras" laptop; plain view lists every skill with its projects |
| [#9](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/9) | "Ellison Naz \| Portfolio" on the default Vercel URL; previews noindex, production indexable |
| [#10](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/10) | Bagel Fat One for headings in both themes; Fredoka for Daylight card titles; Nunito body |
| [#11](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/11) | All remaining defaults confirmed: Lamplit default, lighting-only theme switch, derived pastel tones, fixed vs spilled objects, photo consent rule, North Star "The Lamplit Toy Box". Its line "phones get the plain version by default" is **superseded by #12**: phones land in the 2D house, never 3D |
| [#12](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/12) | Phones land in the 2D house (portrait), never 3D, Plain view toggle visible; no 3D downloads, compressed images, minimal audio after the first tap |
| [#13](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/13) | Sticker mapping confirmed: Java on PomodoroCritter; PyTorch, PyTorch Geometric, Graph Attention Networks and Recharts on the laptop for now; Git and GitHub once on the folder box side |
| [#4](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/4) | Interests: Soccer, Volleyball, HCI, UI/UX Engineering, Hanging out with friends; one per sheet; nothing added |
| [#5](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/5) | About intro approved word for word; on the wall sign's welcome note, the plain view's top and the nameplate index |
| [#15](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/15) | Photos approved: ThunderHacks II 1 and 2, Beach, Bram-Hacks 2025, Research Assistant 1. Held back: ThunderHacks II Win, Research Assistant 2. Visible captions (italic, no trailing period) only on ThunderHacks II 2, Beach and Research Assistant 1; alt text on all five. Redaction defaults: blur the badge in ThunderHacks II 1 and the browser tabs/address/bookmarks in ThunderHacks II 2; the build fails if a required blur is missing |
| owner brief (loading screen) | A fixed, first-person, eye-level view of an island path with the house ahead and a static sign reading "Ellison's House, 1.3KM Away"; birds and gentle sway; silent; thin progress line and "Loading" status; blurs and dissolves into the house when real loading ends; skipped when cached; 2D/phone version ≤ 120 KB (phones ≤ 70 KB), 3D version ≤ 450 KB |
| owner brief | Neither version is a regular webpage: 2D house first, plain view alongside, 3D room second, one content file and real HTML under all three |

## Decisions log (Stage 2, 2026-12-02)

| Issue | Decision |
|---|---|
| Stage 2 brief | **Blender is the source of truth for all art**, including the 2D house (still renders), the loading scene and its layers, toy glyphs and sticker art; three.js only views the 3D room |
| [#17](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/17) | `scene.blend` is gitignored; only its exports are committed; the owner's machine backup covers it |
| [#18](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/18) | 2D house renders use the same look as the 3D room; phone test first (toy box, rug, two toys), with a simpler stylized render from the same models as the fallback; 2D first-view budget ≤ 400 KB desktop / ≤ 220 KB phone |
| [#19](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/19) | Role line and three proof lines approved word for word (each ends with a closing bracket, never a period); meta description built from them |
| [#20](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/20) | Four project blocks: Golazo26, V.A.U.L.T., FloodNet Jamaica, PomodoroCritter (from its public repo); not Ironhold or Quiltify. Hackathons: Ascent and Forest You Forgot for ThunderHacks II, RetainIQ described for ThunderHacks 2026 |
| [#21](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/21) | Sonniss allowed as a sound source; each pack's license checked; every sound logged |
| [#14](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/14) | Runonrise links to https://runonrise.com/ with a "Visit Runonrise" button on the hero folder's panel and a plain view link; leave dialog, new tab, no iframe; URL checked by status only |
| [#24](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/24) | RetainIQ links to https://retainiq-thunderhacks-2026.vercel.app/ as "Original deployment (sign-in only)", with the note "The CRM behind the sign-in is not available."; leave dialog, new tab, no iframe; URL checked by status only, never signed in |
| [#25](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/25) | Devpost facts confirmed: Ascent (Ellison Naz, Sineru Mahamillage, Jacob McGuire) won the Canadian Bank Note Track Prize and the Game Jam entry won the Algoma University Game Jam Prize at ThunderHacks II; V.A.U.L.T. lists no prizes. The site keeps the resume's prize wording and "ThunderHacks II 2026" |
| owner (thumbnails) | The five team screenshots become hackathon thumbnails: one primary per entry, the others optional second images; uncropped, alt text, compressed WebP, credited to the team; the originals are processed by a build step and never committed; teammates get a heads-up from the owner (not a blocker). V.A.U.L.T. is described only from its public Devpost page and repo |
| owner (Game-Jam README) | The pasted prompt in the Game-Jam repo README is not acted on; the owner asks the teammates to remove it before launch (CONTENT.md, "Before launch"); the repo link stays |
| [#22](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/22) | Mailbox: Resend free plan, sender `onboarding@resend.dev`, recipient the owner's Resend account email, visitor in Reply-To, rate limited far below 100 a day / 3,000 a month; custom domain later |

## Decisions log (Step 1 scaffolding, 2026-12-03)

| Topic | Decision |
|---|---|
| Brand badges ([#26](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/26), [#27](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/27)) | LinkedIn on the bridge flag, the GitHub Invertocat carved into the folder box, a red flag plus the owner's own envelope icon on the mailbox ("Mailbox · Contact"; no Gmail logo, [#27](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/27)). Official LinkedIn and GitHub files only, used unmodified; the credits say those logos belong to their owners. The official files were downloaded with the owner's OK on 2026-12-03 (`linkedin-in.png`, `github-invertocat.svg`) |
| Landing view | `HOUSE_SHIPPED = false` (`src/boot/flags.ts`): visitors land in the plain view until the 2D house ships, then the house becomes the default. `?view=house` opens the placeholder; `?view=3d` always falls back to the house, and phones never get 3D |
| Plain view without client React | The plain view is prerendered at build time and enhanced by a small script (3.1 KB gz). React loads only with the house. UI strings for the script come from an embedded JSON block, not the content file |
| Noindex | Routing Middleware adds `X-Robots-Tag: noindex, nofollow` outside production; the prerendered pages carry a robots meta tag and a `Disallow` robots.txt outside production. Production has neither, plus a sitemap and canonical URL once `SITE_URL` is set |
| New UI strings ([#30](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/30)) | The owner approved all 12 new Step 1 strings as written (leave dialog default title, the three badge hover labels, credits, the send-failed message, the five mailbox field errors and the house placeholder line) |
| GitHub text | README excerpts and repo descriptions turn em dashes into " - " and drop any text holding an email address or phone number |
| Fonts | Not self-hosted yet; system fallbacks until the WOFF2 subsets land with the asset work |
| Photos and thumbnails | The content entries exist; the images appear once the photo pipeline (redaction, AVIF/WebP) runs in a later step. The plain view shows no Photos section until then |
| Phone first screen | To keep everything above the fold at 390×844, the phone top bar uses two rows in focus order (name with the scrolling section chips, then Back to the house with the theme switch), and the quick links scroll in one chip row beside **Visit the house**. Smoke tests measure the first screen at 1280×720 and 390×844 |
| Secret scan | A pre-commit hook and a CI job run `scripts/secret-scan.ts` (gitleaks too when it is installed). It reports only the file, line and rule |

## Decisions log (Step 3, 2026-12-04)

| Topic | Decision |
|---|---|
| No visible plain view ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)) | Visitors see only the 2D house and the 3D room. The plain HTML stays underneath, hidden; it shows without JavaScript, to crawlers and reader modes, and when the house fails to load. No toggle, no "Back to the house"; the skip link becomes "Skip to all sections" (opens the nameplate index); weak devices get the phone-light 2D house |
| The 2D house matches the 3D room exactly | Owner, 2026-12-04: the 2D house is the 3D room in 2D, the same renders, materials, lighting and layout. Only a fixed camera, pre-rendered motion and DOM text over the art differ |

## Decisions log (motion ideas, 2026-12-10)

| Topic | Decision |
|---|---|
| Motion ideas | The owner approved every planned motion and every new idea, ambient ones included. Recorded in [Motion and reaction details](#motion-and-reaction-details-owner-2026-12-10); "no ornamental motion" becomes the Ambient Motion Rule. Nothing is built yet |
| Building them | Object by object, one commit per change, and a clip or a way to try each object before the next (owner, 2026-12-10). The 2D versions of the motions still marked *(planned)* belong to Step 5 with their 3D versions (owner, 2026-12-16) |
| Controller sticks | They lean toward the cursor while hovered |
| LinkedIn flag | The flag is the [in] mark itself (a rigid panel in the mark's outline), not a picture on a white cloth; it swings as one piece and never bends |
| Leave dialog | Title "Leave the site?" (capital L); buttons "Off we go!" (primary) and "Cancel"; the old per-destination titles stay as a line under the title |
| Leaving from the folder box | The folder opens and the screen fades (600ms, at most 800ms), then the new tab opens and comes to the front while the site stays open; a fallback link appears if the browser blocked the tab; everything resets on return |
| Runonrise | A sail cutscene the first time the hero folder opens: three Blender sails fly to the folder and become the supplied mark (owner, as Runonrise co-founder, approves the sails as the one exception to the never-redraw rule) |
| Laptop | Closed at rest; opens on click; its screen shows live Java typing (real public code) beside an optional plant-growing game |

## Decisions log (2D polish, 2026-12-12)

| Topic | Decision |
|---|---|
| Going outside | **Taken out by the owner on 2026-12-22 ([#101](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/101)):** the front door is shut in both views and only a part of the room, so the attention stays on the room. The island is met on the loading screen and, in 3D, through the window. (`Outside.tsx`, its night pictures and the door sounds are kept, unused.) |
| The island at night | In Lamplit, outside is the same Blender scene rendered at night (moon, stars, lit windows, a lantern by the sign, the street lamps along the path lit; ASSETS.md). By day the same lamps stand unlit. Its images are fetched only when someone goes outside at night |
| Ambience | Owner: "When it's night it should be owls, crickets and the typical night noises, for the day time, it should be birds, slight breeze, and windchime sounds". Two original loops, one per mood, crossfaded when the mood changes; in full outside and faintly in the room (as if through the window). Nothing before the first click; mute fades it out at once. Its visual partner is the window and the island itself, which show the same time of day; it carries no information of its own |
| Photo pile | Owner chose "photo pile now, camera move in 3D". In the panel, the photos lie as a pile of prints, each leaning up to 2° (straight under reduced motion). The top print shows its caption; Next sends it to the bottom of the pile, Previous brings the bottom one up, by the buttons, the arrow keys, a swipe or a click on the top print, with "Photo n of 5" read out. Prints under the top one are hidden from assistive technology. When the panel closes, the section goes back to the plain grid untouched |
| Loading minimum | The loading scene shows for at least 4 s (owner: it "BARELY lasts a second"), any click or key skips it, and the blur into the room lasts 1 s |

### Carrying the 2D house's best ideas into the 3D room (plan, owner 2026-12-12)

Planned, not built: the 3D room is Step 5, which waits for the owner's go-ahead. Each 2D feature gets its 3D form, keeping the same content, strings, sounds and plain HTML:

- **Close-ups become camera moves.** Where the 2D house cuts to a rendered close-up (the trophy shelf, the desk papers), the 3D camera dollies to the object and back (about 600 ms, eased; a cut under reduced motion). The photos get their own close-up here: the camera leans over the prints on the rug, and the pile shuffles as real cards.
- **The photo pile** keeps its controls (Next, Previous, arrows, swipe, "Photo n of 5"), with the prints as physical cards that slide under the pile.
- **The folder carousel and the README sheets:** the folder box's folders lift out one at a time in the same order; the card beside them carries the same README sheet.
- **The welcome note** flies off the wall on arrival and pins itself back on the first touch; clicking it pops it out again.
- **Shaped hover rings:** the outline follows each object's own silhouette (an outline pass), never a box.
- **The window** (built 2026-12-22, [#101](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/101), `src/room3d/window.ts`; `art/scripts/build_outside_3d.py`, `shut_door.py`): outside it stands the real island in 3D: lawn, grass, flowers, sakura, sea and sky, day or night with the mood, so it shifts behind the frame as the camera moves. **The wind:** every 14 to 26 s, while nothing is open, one breath of 7 s runs through it and the grass and branches sway ever so slightly, then all is still; none under reduced motion. **The curtains** are a real button ("Curtains · Change the light", a pressed state for screen readers): a click draws them over the window in 1.3 s, or opens them, with the sound of heavy linen. The whole room's light goes with them, in both moods: it is baked a second time by Blender with the curtains drawn, and mixed in as they move; those maps are fetched only then. Reduced motion: they are simply drawn or open. The 2D house has no such button: its light is in the pictures. What is in no light map (papers, trophies, folders, toys) dims with the spot it lies on, measured there (`places` in the manifest): paper left at full daylight on a dark desk looked lit from inside (owner, 2026-12-23). Whatever is open keeps at least a fifth of its light, to be read.
- **The ceiling light** (owner, 2026-12-23, [#101](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/101), `src/room3d/ceiling.ts`, `art/scripts/build_ceiling_light.py`; 3D only): for whoever finds the room too dim with the curtains drawn. A slim round flush lamp (62 cm, black rim, two gold lines, lit slits in its side, a flat white face, about 4500 K) and a modern switch, one wide rocker on a slim plate with a small amber light, on the wall left of the front door. The switch is a real button ("Light switch · Ceiling light", a pressed state); while the curtains are drawn and the light is off, a button at the bottom left offers it too ("Too dark? Turn on the light"), and in a narrow window, where the switch is outside the view, that button stands in for it. The light comes on in 0.26 s and is added to the room's, in either mood; the two red lamps stay as they are. The first time in a visit the view glances up at the lamp for 2.3 s (most screens do not show the ceiling); any click or key ends that, and there is none under reduced motion.
- **Ambience:** the same two loops; in 3D the level follows how close the camera is to the window and the door.
- **The loading minimum** (4 s, skippable, 1 s blur) is shared as is.
- **Arrow keys always work,** and every flask and the Runonrise folder open their own card alone, exactly as in 2D.

## Open questions

- **Plant game:** decided 2026-12-22 ([#97](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/97)): all seven suggested methods, five asked per round, the time is the score.
- **Leave dialog:** keep the old per-destination line under "Leave the site?", or drop it? (assumed: keep it).
- These two get GitHub issues once the owner OKs opening them.

- [#29](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/29): the project is linked and the environment variables are pushed; the production `SITE_URL` is set once the first production deployment exists.

Any new question gets a GitHub issue in the "Ellison Portfolio Organization" project, with the assumption the design uses until it is answered.

Resolved in Stage 2: the Runonrise link ([#14](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/14)), the RetainIQ link ([#24](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/24)) and the Devpost facts ([#25](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/25)); see the decisions log.
