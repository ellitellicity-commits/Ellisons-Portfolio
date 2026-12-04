# Assets: Portfolio Forge

Every asset to build, how it is made in Blender, and how it reaches the site. Look and behavior come from [DESIGN.md](DESIGN.md); the pipeline is in [ARCHITECTURE.md](ARCHITECTURE.md#blender-pipeline).

Status: **Approved** (Stage 2, [#16](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/16); merged in PR [#23](https://github.com/ellitellicity-commits/Portfolio-Forge/pull/23)). Assets are being built in Step 2 ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)). Until then no asset is built.

**Blender is the source of truth for all art.** Every 3D object, every piece of 2D house art (as still renders), the loading scene and its layers, the toy glyphs and the sticker art come from the one Blender file. three.js only views the 3D room. Nothing is hand-drawn, stock, downloaded or AI-generated.

---

## Priorities

- **P0:** needed for the first 2D house release. The Blender **model** (final look, materials, bevels) and its **2D renders** (every state, both lighting moods, desktop and phone artboards).
- **P1:** needed for the 3D room. Realtime work on the same models: decimation to the triangle budget, collider objects, lightmap bakes, GLB export and compression, instance transforms, the 3D loading scene.

So a P0 asset is modelled once at final quality for the renders, and its P1 work (in the "Tris", "GLB" and "Collision" columns) happens later on the same model. Nothing is modelled twice.

Column notes: **Tris** = final realtime mesh after decimation (renders may use the full working mesh). **GLB** = the asset's share of its GLB file; each file's cap is from DESIGN.md's Performance Budget. **Sound** names refer to the [sound list](#sound-list).

## Asset table

### Room shell and props (decoration, never clickable, never labelled)

| Asset | Purpose | Tris | GLB (file, share) | Textures and baking | Collision | Sound | 2D equivalent | Pri. |
|---|---|---|---|---|---|---|---|---|
| Room shell: back and left walls, picture rail, skirting, oak floor | the diorama; navy and plaid set the palette | 4,000 | `room-shell.glb` ≤ 450 KB; ~150 KB | plaid wallpaper 1024² tiling, beadboard normal 512² (grooves every 9 cm), oak boards 1024²; shell + rug lightmap 2048² (UV2) | floor: static cuboid, material `wood` | none (floor contacts use `wood`) | background plate | P0 |
| Window, sash, glass, sill | cool daylight source, depth | 2,500 | room-shell, ~60 KB | glass alpha 0.05 rough; emissive daylight card | none | none | background plate | P0 |
| Door, frame, knob, hinges (ajar 15°) | "house" feel; the engine leaves through it | 2,500 | room-shell, ~60 KB | painted linen, brass knob; in shell lightmap | none | none | background plate + a **door-front occlusion layer** so the engine passes behind the door edge | P0 |
| Hallway card behind the door | dim warm depth | 50 | room-shell, ~10 KB | flat emissive | none | none | background plate | P0 |
| Rug, 2.0 × 1.5 m, 8 × 6 checks | stage for the toys | 500 | room-shell, ~40 KB | wool `--check-a/b`, short pile normal; pile contact darkening baked into the rug lightmap | static cuboid, material `rug`; invisible soft walls at its edges | none (`rug` contacts) | background plate | P0 |
| Curtains (2 panels + rod) | soft linen texture, frames the window | 4,000 | `furniture.glb` ≤ 450 KB; ~50 KB | linen 512², sculpted folds; furniture lightmap 1024² | none | none | background plate | P0 |
| Bed: frame, mattress, chambray duvet, 3 pillows | anchors the room behind the toy box | 12,000 | furniture, ~110 KB | oak, chambray, ticking stripe 512²; lightmap | none | none | background plate | P0 |
| Wall sconces ×2 (red shades, brass arms) | warm key light, red accent | 2,400 | furniture, ~30 KB | emissive inner shade; red bounce on the wall in the bake | none | none | background plate (glow only in the Room mood render) | P0 |
| Posters ×2 | personality | 600 | furniture, ~60 KB | generic art rendered in Blender (e.g. a night-sky print); a GraphTCR-Mamba figure only with the owner's OK | none | none | background plate | P0 |
| Desk (walnut top, navy legs, one drawer) | holds papers and laptop | 3,000 | furniture, ~40 KB | walnut 512²; lightmap | none | none | background plate | P0 |
| Desk chair | scale, fills the corner | 3,000 | furniture, ~40 KB | wood/fabric 512²; lightmap | none | none | background plate | P0 |
| Small clutter: books, pencil cup, cap hooks, a plant | lived-in detail, away from the rug | 6,000 total | furniture, ~80 KB | one 1024² atlas; lightmap | none | none | background plate | P0 |
| Wall sign + linen welcome note | name, role and About intro in the room | 400 | `extras.glb` ≤ 300 KB; ~25 KB | painted oak board, brass cup hooks; **rendered blank** | none | none | sign rendered blank, text is DOM; note paper rendered as a stretchable texture (CSS border image) behind DOM text | P0 |

### Clickable set pieces (fixed)

| Asset | Purpose | Clickable | Tris | GLB (file, share) | Textures and baking | Collision | Sound | 2D equivalent | Pri. |
|---|---|---|---|---|---|---|---|---|---|
| **Toy box** (cream body, engraved "Ellison's Toys", oak lid with brass stays, plinth, notched rim) | entry: holds the toys | yes | 5,800 | `toybox.glb` ≤ 350 KB; ~300 KB | body + lid 1024², brush normal, engraving as normal + AO; baked AO; lid separate object, origin on hinge | static compound: floor, four walls, rim (material `boxInterior` inside, `wood` outside); lid kinematic | `toybox-lid-rattle` (hover), `toybox-creak-open`, `toybox-creak-close`, `toybox-close-thud` | layers: body, lid (closed, hover lift 2°, open 105°), rim-lit mask for the drop target | P0 |
| **Brass nameplate** on the lid ("Index") | the full section index + About intro | yes | 700 | toybox, ~20 KB | brass 256², engraving normal | part of lid | `nameplate-tick` | own layer on the lid (follows the lid) | P0 |
| **Floating shelf** | Achievements | yes | 800 | extras, ~15 KB | oak, bevelled front edge; lightmap | none (static, not reachable by toys) | `trophy-tink` | layer | P0 |
| **Trophies ×4**: two-handled cup, star on a walnut block, walnut plaque with brass plate, medal on a stand; short engraved labels | one per achievement | yes, each | 8,000 (2,000 each) | extras, ~80 KB | brass + walnut 512² atlas; labels as engraving normal, duplicated in DOM | none | `trophy-tink` | one layer each: rest, lifted 1 cm + turned 15° | P0 |
| **Paper stacks ×2** on kraft folders ("Education", "Interests"); Interests = 5 sheets | Education, Interests | yes, each | 1,500 | extras, ~40 KB | paper `#F4EFE4`, kraft, binder clip 512²; tab labels (Kalam) and sheet headings (one interest per sheet, Kalam) printed in the render and duplicated as DOM text | none | `paper-rustle` | one layer each: rest, top sheet slid 3 cm | P0 |
| **Desk laptop** (closed, generic, no logo) covered in Coursework and extras stickers + linen label | Skills: Coursework and extras | yes | 1,200 | extras, ~30 KB | aluminium `#9AA3AD`; stickers as decals from the sticker atlas | none | `sticker-tk` + `laptop-tap` | layer: rest, turned 10° | P0 |
| **Skill stickers** (one per skill, 19) | skills; hover highlights folders | yes, each | ~20 quads | extras: 1024² atlas, ~60 KB | die-cut vinyl back in the category fill, 3 px white edge, 0.3 mm raised edge, original glyph (brace, cylinder, gear, node graph); label baked in 3D only | none | `sticker-tk` | each sticker rendered **without its label** (back + glyph, AVIF with alpha); the label is DOM text on top | P0 |
| **Mailbox** (the owner's envelope icon built as a toy ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): rounded linen body, periwinkle piping, V flap as the lid, button eyes, stitched smile, felt cheeks; red felt flag, brass pivot, short cedar post; no Gmail logo, see [Brand badges](#brand-badges)) + letter + envelope | Contact | yes | 4,000 | `mailbox.glb` ≤ 150 KB | linen and trim 512², felt sheen 0.4, cedar post; baked AO; flap and flag separate objects with hinge origins | static cuboid (`wood`) | `mailbox-tap` (hover), `mailbox-creak-open`, `mailbox-creak-close`, `letter-slide`, `envelope-fold`, `flag-clack` | layers: closed, flap open, letter out, flag up | P0 |
| **Toy bridge, track, rust trestles, faceless engine, side flag with the official LinkedIn [in] mark** (track accents in LinkedIn blue, see [Brand badges](#brand-badges)) | LinkedIn | yes | 8,000 | `bridge.glb` ≤ 200 KB | painted navy, rust, oat 512²; engine path exported as a spline (points JSON) | static (`wood`) | `bridge-clickclack` (hover), `train-chug-loop`, `train-toot` | layers: bridge + track; engine sprite moved along the projected spline (parked, rolling, leaving behind the door-front layer) | P0 |
| **Folder box** (bamboo, clear acrylic front, handle cut-outs, chrome screws; Git and GitHub stickers on the side; official Invertocat carved into the front, filled solid black, see [Brand badges](#brand-badges)) | GitHub | yes | 3,000 | `folderbox.glb` ≤ 300 KB; ~120 KB | bamboo strand grain 1024², acrylic alpha 0.25 | static (`wood`) | `folder-rustle` | layer: box back, then folder slots, then the acrylic front layer on top | P0 |
| **Standard hanging folders ×11** (six `folder-*` colors, white plastic tabs) | one per public repo | yes, each | 4,000 total | folderbox, ~80 KB | card stock 256² per color; repo names printed on the white tabs (JetBrains Mono) in the render and duplicated as DOM text; re-printed and re-rendered when the repo list or order changes | none (animated) | `folder-rustle`, `folder-lift`, `folder-drop` | 12 slots rendered (hero + 11); unused slots hidden; states: rest, lifted, open. Highlight and dim are CSS on the layer | P0 |
| **Runonrise hero folder** (same shape and white tabs, 3 mm board, glossy `rr-indigo`, foil-stamped mark) | Runonrise experience | yes | 2,500 | folderbox, ~100 KB | base `#1B158F`, roughness 0.18, leather-grain normal 0.15, clearcoat 1.0; emblem from `assets/brand/runonrise-mark.png` **unaltered** (alpha as mask, colors untouched, metallic 0.9, debossed 0.4 mm) | none (animated) | `hero-folder-thump`, `hero-folder-lift` | rest, lifted, open renders; glint pass is a CSS band over the layer | P0 |

### Spilled toys (dynamic in 3D)

| Asset | Purpose | Clickable | Tris | GLB | Textures and baking | Collision | Sound | 2D equivalent | Pri. |
|---|---|---|---|---|---|---|---|---|---|
| **Building blocks** (four, one per headline project: Golazo26, V.A.U.L.T., FloodNet Jamaica, PomodoroCritter ([#20](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/20)); cube, brick, arch, triangle; engraved initial; theme inlays: marquetry ball, brass vault door, a band of resin water around the arch's base, tomato-timer dial; 1.5 times toy scale ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33))) | Projects | yes, each | 600 each | `toy-blocks.glb` ≤ 200 KB | beech 512² atlas, darker end grain, initial as engraving normal; inlays baked from the full-detail Blender blocks into the atlas (color, normal, AO); vault dial and tomato dial kept as small separate meshes with axis origins; **baked AO only** | cuboid / cylinder / hull; arch = 2 cuboids; `wood`; 0.65 g/cm³, friction 0.6 (0.85 on rug), restitution 0.15 | `block-clunk` ×4 | one sprite each at its landing pad pose; arcs and bounces are CSS transforms; dragged state = same sprite lifted | P0 |
| **Crocheted flasks** (2 now: the paper and the RA role; bulb in a palette yarn, white neck, stitched face) | Research | yes, each | 2,000 each | `toy-flasks.glb` ≤ 200 KB | yarn stitch normal 512², sheen 0.5; baked AO | compound: sphere (bulb) + capsule (neck); `yarn`; ≈ 30 g; restitution 0.05; damping 0.6 / 0.8 | `flask-blup` ×4 | sprite each; squash is a CSS scale | P0 |
| **Controller** (generic, symmetric, smoked translucent plastic) | Hackathons and game jam | yes | 5,000 | `toy-controller.glb` ≤ 200 KB | `#6E7378`, alpha 0.88 + darker inner shell (no transmission); baked AO | 2-piece convex hull; `hardPlastic`; ≈ 200 g; friction 0.5; restitution 0.2 | `controller-click` ×3 | sprites: rest, face button pressed | P0 |
| **Photo prints stack** (5 prints, each in its photo's own aspect ratio, white border 6%, slight curl) | Photos | yes | 500 | `toy-prints.glb` ≤ 200 KB | each print uses the **processed, redacted** photo at 512 px (from the photo pipeline only), satin 0.35 | thin cuboid compound; `paper`; ≈ 50 g; friction 0.9; restitution 0 | `prints-shuffle` ×3, `gallery-fanout` | sprites: stacked, fanned | P0 |

### Decorative toy pile

| Asset | Purpose | Tris | GLB | Textures and baking | Collision | Sound | 2D equivalent | Pri. |
|---|---|---|---|---|---|---|---|---|
| **Mixed toy pile**, 14 piece types: bricks 1×1, 1×2, 2×2, 1×4, plates 1×2 and 2×2 (soft rounded studs, no lettering), wooden peg doll, marble, die, crayon, spinning top, jack, small wooden car, bouncy ball | messy, playful floor; never clickable | 250 to 600 per type; ≤ 90,000 rendered at tier 3 | `pile.glb` ≤ 250 KB + `pile-instances.json` | one 1024² atlas, `brick-*` colors; contact darkening baked into the rug lightmap | none at rest; promoted pieces: cuboid (bricks, plates, die, car), ball (marble, bouncy ball), capsule (crayon, peg doll), cylinder (top); `brick` or `wood`; 1.05 or 0.65 g/cm³ | `brick-tick` (collision tier), `pile-clatter` ×3 | rendered **pile layer** (part of the plate, per artboard); the 6 to 10 pieces nearest each landing pad rendered as separate small sprites so they can nudge 2 to 6 px | P0 (models, scatter, renders); P1 (instances JSON, colliders) |

Layout authoring: Geometry Nodes scatter with density painted on the rug and every keep-out pad masked out (footprint radius + 12 cm), settled with a rigid-body bake, max height 4 cm, denser at the edges and near the toy box.

### Loading scene (Scene "Loading" in the same .blend)

One fixed eye-level camera (`CAM_loading`, 1.65 m above the path, horizon at 45 to 50%, a central 9:16 safe area for phones). Bright daylight, always. Never aerial, never a moving camera.

| Asset | Purpose | Tris (3D version) | Textures | 2D layer | Pri. |
|---|---|---|---|---|---|
| Island terrain and sandy path, rising gently to the house | leads the eye to the house | 4,000 | sand, grass 512² | path and verges | P0 |
| Sea (a thin band at the horizon, and through gaps in the trees) | reads as an island, not a beach | 200 | flat teal, gentle normal | sea band and far island | P0 |
| Trees along both sides (2 or 3 kinds, instanced, gaps showing the sea) | frame the path | 18,000 | one 1024² atlas | back trees; front trees left; front trees right | P0 |
| Flowers and grass (instanced, sway attribute; flowers in lamp red, pastel yellow, pastel pink, chambray) | life, relates the walk to the room | 15,000 | one 512² atlas | foreground grass and flowers (CSS sway ±1°) | P0 |
| Sun, clouds, sky | big open daylight sky | 500 | sky gradient is rendered light, not UI | sky + sun + clouds | P0 |
| Birds ×3 (6-frame flap) | gentle motion, tree to tree | 600 | 256² | one bird sprite sheet (6 frames) | P0 |
| Signpost: grey pole, green cap, dark panel (`sign-panel`), green arrow tab (`sign-green`) with a dark arrow | the "Ellison's House, 1.3KM Away" sign | 800 | flat colors; **panel rendered blank** (text is HTML) | signpost layer | P0 |
| Distant house exterior: navy siding, linen trim, oak-shingle roof, the bedroom's window with curtains, no detailed door | the focal object, about 10% of the frame height | 3,000 | 512² | house and its rise | P0 |
| **3D loading version** (all of the above, decimated, instanced grass and birds animated in the vertex shader) | loading the 3D room | ≤ 60,000 total, ≤ 30 draw calls | KTX2 | n/a | P1 |

Budgets: 2D/phone version ≤ 120 KB desktop and ≤ 70 KB phone (all layers + bird sheet). 3D version ≤ 450 KB (`loading.glb` + KTX2).

### Other renders

| Asset | Purpose | Made from | Output | Pri. |
|---|---|---|---|---|
| Toy glyphs, one per section (index, projects, skills, coursework, research, experience, hackathons, photos, achievements, education, interests, GitHub, LinkedIn, contact) | section marks in panels, plain view and index | orthographic render of each object (`CAM_glyph_<section>`) | 96 and 192 px AVIF + PNG with alpha | P0 |
| Open Graph image | link previews | a render of the room from the 2D camera | 1200 × 630 JPEG | P0 |
| Favicon and app icon | browser tab | render of the toy box | 32, 180, 512 px PNG + SVG wrapper | P0 |

## Reference-to-object table

Every asset and the reference image it is built from. Reference images live in `~/Desktop/Portfolio Pictures/References/` (never committed, see [REFERENCES.md](REFERENCES.md)). **Files are matched by name stem, any extension** (for example `ToyBox` matches `ToyBox.webp`, `ToyBox.jpg` or `ToyBox.png`), so a re-saved reference keeps its row.

**Built off the reference, never a copy.** Each asset is built *off* its reference: similar in feel, proportions and materials, but an **original design** modelled in Blender for this site. No shape is traced, no texture is lifted from a reference photo, and no logo, character, lettering or trade dress from a reference appears on the site (the only marks are the Runonrise files and the official [brand badges](#brand-badges)). Colors always come from the DESIGN.md tokens, not from sampling a product.

| Asset | Reference (name stem) | Shape language | Proportions | Materials | Colors |
|---|---|---|---|---|---|
| **Toy box** (body, lid, stays, plinth, rim, engraving) | `ToyBox` | a straight-sided chest on a plinth, a notched rim, a lid that overhangs slightly, carved lettering on the front (ours: round Bagel Fat One, painted) | taken from the reference by eye: a wide, low chest; a thin lid; a low plinth band | painted wood body, oiled oak lid, brass stays | body `room-linen`, lid `room-oak`, stays `room-brass`; engraving reads "Ellison's Toys" (ours), painted `room-oak` |
| **Brass nameplate** ("Index") | `ToyBox` (the engraving style) | a small rounded-corner plate on the lid | a fraction of the lid width | brushed brass, engraved | `room-brass` |
| **Building blocks** (4 project blocks) | `BuildingBlocks` | cube, brick, arch, triangle (cylinder spare); soft bevels, visible end grain | unit-block ratios as in the reference; each block at least twice the size of any pile brick (DESIGN.md) | natural beech, darker end grain, engraved initial | `room-oak` family, no paint |
| **Mixed toy pile** (14 piece types) | `MixedToyPile` | **density and messiness only**: a low, scattered heap thicker at the edges | pieces small next to the blocks; heap at most 4 cm high | matte plastic bricks with soft rounded studs (no lettering), plus wood pieces | `brick-*` tokens (desaturated), never the reference's saturated primaries; no minifigures |
| **Crocheted flasks** (2) | `FlaskToys` | an Erlenmeyer bulb with a straight neck, a stitched face | a round bulb that dominates, a short narrow neck, as in the reference | crocheted yarn (stitch normal, soft sheen), white neck | bulb yarn in room-palette colors chosen in Blender from DESIGN.md tokens, not the reference's color set |
| **Controller** | `GamecubeController` (**material only**) + the five team screenshots (`Screenshot 0008-12-02 at …`) for the **panel's look and palette only** | a **generic** symmetric two-grip body, two identical sticks, a plus d-pad, four identical round face buttons, two shoulder buttons | fits two hands at ×1.25 toy scale | smoked translucent plastic over a darker inner shell | `#6E7378` smoke; the screenshots inform only the panel's thumbnails and layout, never the model |
| **Mailbox** (+ letter, envelope) | the owner's `envelope-mail.svg` (shape and layout); `Mailbox` for the post and flag only | the icon as a chunky rounded envelope: piping around the front and along the V flap, button eyes, a stitched smile, felt cheeks; the flap is the lid; a flag on a side pivot; on a short post | proportions from the icon (104 × 76); about 15 × 11 × 7 cm on a short post | painted linen body, glossy trim, felt cheeks and flag, brass pivot, cedar post | `room-linen` body, periwinkle `#4A69C2` trim, pastel pink cheeks, `room-lamp` flag, `room-brass` |
| **Photo prints stack** (5) | `PhotoPrints` | loose rectangular prints, slight curl, scattered at small angles | white border about 6% of the short edge; each print in its photo's own aspect ratio | satin photo paper | white border; the images are the processed approved photos only |
| **Toy bridge, track, trestles, engine** | `ToyBridges_ThomasandtheEngine_Set` (**shape language only**) | an elevated track on trestles, a gentle ramp; a simple **faceless** engine | track gauge and trestle height to suit the ×1.25 toys | painted wood | navy, rust and oat from the palette; LinkedIn blue only on the track accents and the [in] flag ([Brand badges](#brand-badges)); no characters, faces or set colors |
| **Folder box** + **standard hanging folders** (11) | `Folder_Storage` | an open-top box with handle cut-outs, a clear front panel, hanging folders with tabs sticking up | box sized to its hanging folders; tabs small against the folder width, as in the reference | bamboo strand grain, clear acrylic, chrome screws, card stock, white plastic tabs | natural bamboo; folders in the `folder-*` tokens; the Invertocat carving in solid black ([Brand badges](#brand-badges)) |
| **Runonrise hero folder** | `Folder_Storage` (folder shape) + `Runonrise_AppIcons` (the mark and the indigo tile) | the same hanging-folder shape and white tabs as the others, a slightly thicker board | same size as a standard folder | glossy board with a leather-grain normal, clearcoat, foil-stamped mark | `rr-indigo`; the mark from `assets/brand/runonrise-mark.png`, unaltered |
| **Bedroom shell** (walls, picture rail, skirting, floor, window, door, hallway card, rug) | `Bedroom` | a corner room: beadboard below a picture rail, wallpaper above, a sash window, a door ajar, a checkerboard rug | real room scale; rug 2.0 × 1.5 m, 8 × 6 checks | beadboard paint, plaid wallpaper, oak boards, wool rug | `room-paneling`, `room-plaid`, `room-plaid-thread`, `room-oak`, `--check-a/b` |
| **Bedroom props** (curtains, bed, sconces, posters, desk, chair, small clutter, wall sign, welcome note) | `Bedroom` | lined curtains, a simple wooden bed with a chambray duvet, two shaded wall sconces, a plain desk and chair | real furniture sizes | linen, oak, walnut, chambray, brass, red shades | `room-linen`, `room-chambray`, `room-lamp`, `room-brass`, `room-walnut`; posters are generic original art (not the reference's painting) |
| **Floating shelf, trophies, paper stacks, desk laptop, skill stickers** | `Bedroom` (palette and lighting only; no dedicated reference) | original designs from the DESIGN.md toy spec: a floating oak shelf, four generic trophies, kraft folders with paper, a closed generic laptop with no logo, die-cut vinyl stickers | from DESIGN.md | oak, walnut, brass, paper, kraft, aluminium, vinyl | DESIGN.md tokens (`room-brass`, `room-walnut`, `--sticker-*`) |
| **Loading scene** (terrain, path, sea, trees, flowers, sky, birds, distant house) | `LoadingScreen_Reference` (**composition only**) | an open horizon, a big sky, a sign in the foreground, one focal object in the distance | horizon at 45 to 50% of the frame, house about 10% of the frame height | daylight island: sand, grass, foliage, sea | render palette from DESIGN.md (blue sky, teal sea, warm sand, fresh greens, flowers in room accents); never the reference's night palette, desert or creature |
| **Signpost** | `Sign_Reference` (**layout only**) | a grey pole with a green cap, one dark panel, a green arrow tab at the right end | panel wide and short; text left and right on one line | painted metal | `sign-panel`, `sign-green`, `sign-arrow`; panel rendered blank (text is HTML) |
| **Toy glyphs, Open Graph image, favicon** | none (rendered from the models above) | orthographic or room-camera renders of our own models | as listed in "Other renders" | the models' own | the models' own |

## Brand badges

Decided by the owner in Step 1 ([#26](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/26)); look and rules in [DESIGN.md, Brand badges](DESIGN.md#brand-badges-linkedin-github-mailbox).

| Badge | Official file (download from the company's brand page, unmodified) | Saved as | Used on | How it is applied in Blender |
|---|---|---|---|---|
| LinkedIn **[in]** mark | [brand.linkedin.com/in-logo](https://brand.linkedin.com/in-logo) ([all downloads](https://brand.linkedin.com/downloads)) | `public/brand/linkedin-in.png`: `LI-In-Bug.png` (blue [in] with ®, 635 × 540) from [`in-logo.zip`](https://content.linkedin.com/content/dam/me/business/en-us/amp/xbu/linkedin-revised-brand-guidelines/logos/in-logo.zip); LinkedIn offers no SVG | the bridge's side flag; the plain view and 2D house LinkedIn links | an image texture on a flat flag plane (decal); the image's own colors untouched; track accents use a plain LinkedIn-blue material |
| GitHub **Invertocat** | [brand.github.com/foundations/logo](https://brand.github.com/foundations/logo) (github.com/logos redirects there) | `public/brand/github-invertocat.svg`: `SVG/GitHub_Invertocat_Black.svg` from [`GitHub_Logos.zip`](https://brand.github.com/GitHub_Logos.zip) | carved into the folder box front; the plain view and 2D house GitHub section and links | the mark's outline imported as a curve **from the official file** (never traced by hand), used as a boolean or displacement mask for a shallow carve; the carved floor gets a solid black material, the bamboo around it stays natural |
| Mailbox **envelope icon** (the owner's own, not a brand logo; [#27](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/27)) | supplied by the owner (`envelope-mail.svg`), copied as is | `public/brand/envelope-mail.svg` | the shape of the mailbox itself; beside the plain view Contact heading | the mailbox is modelled from the SVG's own coordinates (body, flap, eyes, smile, cheeks) in softened room colors (owner decision, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)); as an image (plain view, panels) the file is used unaltered |

Rules:
- **Never redraw, recolor, outline, filter or distort a mark.** No shadows, bevels, gradients or strokes added to the mark itself. Uniform scaling only. The Invertocat carve uses the official outline; its fill is solid black, one of GitHub's permitted logo colors.
- **Downloaded 2026-12-03 with the owner's OK** ([#27](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/27)); the owner accepted LinkedIn's Brand and User Agreements, which downloading the [in] logo requires (GitHub asks for no terms). Only the two files above were copied from the ZIPs, byte for byte. If a file is missing, the site shows the text label alone.
- Badges scale uniformly (`object-fit: contain`), since both marks are wider than tall and neither brand allows distortion.
- The credits page lists the LinkedIn and GitHub logos under "Logos" (owner and brand page, from `badges`) and says those logos belong to their owners. No Gmail or other Google mark is used anywhere.

## Blender workflow rules

### One source file

- **One `.blend` is the source of truth: `~/Portfolio-Forge/scene.blend`** (`/Users/eldigardonaz/Portfolio-Forge/scene.blend`).
- Scenes inside it: **`Room`** (the bedroom diorama, every prop, toy and the pile), **`House2D`** (the 2D cameras and view layers; it links the `Room` collections, never copies them; the phone artboard may move fixed objects through linked duplicates to fit portrait), **`Loading`** (the island path scene).
- **Where it lives: gitignored** (`*.blend` in `.gitignore`), decided in [#17](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/17). Only exports are committed. Why: the repo is public, GitHub's free LFS quota is 1 GB storage and 1 GB bandwidth a month, and an auto-saved .blend with textures changes constantly. **Backup:** an hourly copy on the Mac and in Google Drive (see [Backups](#backups-of-sceneblend) below); it is never committed. Git LFS stays an option if that changes.
- Blender writes `scene.blend1` backups on save (already gitignored).
- Texture inputs (CC0 only, e.g. Poly Haven, ambientCG) are packed into the .blend or kept in `art/textures/` (gitignored) and logged in the credits.

### Backups of scene.blend

Decided in [#32](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/32): no external drive and no iCloud, so the backup goes to the Mac and to the owner's Google Drive. **`scene.blend` is not saved for the first time until this backup is installed and tested.**

- **Script:** [`art/scripts/backup-scene.sh`](art/scripts/backup-scene.sh). The installed copy runs from `~/Library/Application Support/Portfolio-Forge/backup-scene.sh`, so switching git branches never removes it. After changing the script in the repo, copy it there again (`install -m 755 art/scripts/backup-scene.sh ~/Library/Application\ Support/Portfolio-Forge/`).
- **Schedule:** LaunchAgent `~/Library/LaunchAgents/com.portfolioforge.scene-backup.plist`, every hour and once at login. If the Mac is asleep on the hour, it runs when it wakes.
- **Where the copies go:** timestamped copies (`scene_YYYY-MM-DD_HH-MM-SS.blend`):
  - on the Mac, in `~/Portfolio-Forge-Backups/`, keeping the newest 10
  - in Google Drive for desktop, in `My Drive/Portfolio-Forge-Backups/`, keeping the newest 3
- **Skips unchanged files:** it compares a SHA-256 of the file with the last copy made to each place. Mac and Drive are tracked separately, so Drive catches up after being offline. If Blender saves during a copy, the copy is thrown away and retried next run.
- **When Drive can't take a copy:** Drive for desktop isn't set up or running, more than one Google account is connected, or the previous Drive copy hasn't finished uploading or failed to upload (a full Drive shows up this way, because the Drive folder reports the Mac's disk space, not Drive's). In each case the Mac copy is still made and the reason is logged. The upload check uses macOS's public cloud-file status, the same one Finder's cloud icons use.
- **Deletes only its own copies:** every copy it makes is listed in a manifest in `~/Portfolio-Forge-Backups/.backup-state/`, and pruning removes only names on that list. Copies pruned from Drive go to Drive's Trash, which empties itself after 30 days.
- **Log:** `~/Portfolio-Forge-Backups/backup.log`, one line per action, with no account details. Errors from the scheduler go to `~/Portfolio-Forge-Backups/launchd-errors.log`.
- **Restore:** quit Blender, then copy the copy you want back over the source, e.g. `cp ~/Portfolio-Forge-Backups/scene_2026-12-04_10-00-00.blend ~/Portfolio-Forge/scene.blend`. From Drive, use the file in `My Drive/Portfolio-Forge-Backups/` (or download it from drive.google.com on another machine).
- **Check it is running:** `launchctl print gui/$(id -u)/com.portfolioforge.scene-backup` (look for `last exit code = 0`) and `tail ~/Portfolio-Forge-Backups/backup.log`.
- **Turn it off:** `launchctl bootout gui/$(id -u)/com.portfolioforge.scene-backup`, then delete the plist. The copies stay.
- **Not covered:** textures kept outside the .blend in `art/textures/`. Packed textures are inside `scene.blend` and are backed up with it.
- **Tested 2026-12-03** through the scheduler with a dummy file: five versions, Mac and Drive copies made, Drive pruned to the newest 3, unchanged file skipped, "still uploading" skip seen, newest Drive copy restored byte for byte. The test files were then removed.

### Naming

| Thing | Pattern | Example |
|---|---|---|
| Collections per GLB file | `GLB_<file>` | `GLB_toybox`, `GLB_toy-blocks` |
| Objects | `<asset>` or `<asset>__<part>`, lowercase snake | `toybox__lid`, `toy_block_golazo26`, `mailbox__flag` |
| Colliders | `COL_<asset>_<n>` (hidden, in `COL_*` collections) | `COL_toy_flask_paper_1` |
| Landing pads | empty `PAD_<asset>` | `PAD_toy_controller` |
| Hover label anchors | empty `LBL_<asset>` | `LBL_trophy_algoma` |
| Hinges and pivots | empty `PIVOT_<asset>_<part>` | `PIVOT_toybox_lid` |
| Cameras | `CAM_room3d`, `CAM_house2d_desktop`, `CAM_house2d_phone`, `CAM_loading`, `CAM_glyph_<section>` | |
| Lighting | collections `LIGHT_lamplit`, `LIGHT_daylight` | |
| View layers | `VL_<layer>` | `VL_background`, `VL_obj_mailbox_open` |
| Materials | `MAT_<material>` | `MAT_oak`, `MAT_rr_indigo_gloss` |

Custom properties (exported as glTF extras): `pf_id` (matches the id in the content file), `pf_section`, `pf_clickable` (true/false), `collider` (`cuboid | ball | capsule | cylinder | hull`), `material` (sound material: `wood | yarn | hardPlastic | paper | brick | rug | boxInterior`), `mass_g`.

### Modelling

- Metric, 1 unit = 1 m, real-world size. Toys scaled **×1.25** and the scale applied. Room and furniture at real size.
- Every hard edge bevelled: about 3% of the smallest dimension, 3 segments, profile 0.5, harden normals. No razor edges.
- Origins: base center (rest contact point) for toys and props; hinge axis for lids, doors and flags.
- Materials: Principled BSDF only for anything exported. Procedural materials are baked to image textures before export.
- Color management: AgX. three.js uses `AgXToneMapping` and sRGB output to match.
- Lettering on the toy box ("Ellison's Toys", carved about 3 mm and painted `room-oak` `#B98A57`) and the "Index" nameplate (filled with dark walnut wax) is cut in Blender from **Bagel Fat One**, the site's heading font (SIL OFL 1.1), kept with its license (`art/fonts/OFL-BagelFatOne.txt`) and listed on `/credits`. The owner chose the round font and the painted fill on 2026-12-04 ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)) to make the room feel like a kid's room and the name easy to read; it replaced Libre Baskerville. Downloaded with the owner's OK from Google Fonts' repository (`github.com/google/fonts`, `ofl/bagelfatone`). The site loads its own web subset of the same font for headings.
- Two more fonts are used for printed text in the renders, each kept with its license in `art/fonts/` and listed on `/credits` (downloaded 2026-12-04 with the owner's OK from Google Fonts' repository, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)):
  - **Kalam** (`Kalam-Regular.ttf`, `OFL-Kalam.txt`): the handwriting on the desk paper tabs ("Education", "Interests") and one interest per Interests sheet. The owner chose it over Caveat (too messy) for a tidier hand.
  - **JetBrains Mono** (`JetBrainsMono[wght].ttf`, `OFL-JetBrainsMono.txt`): the repo names on the folder tabs, in the site's order (the Runonrise hero, the featured repos, then by most recent push). When the repo list or its order changes, the tab names are re-printed and the folder box layers re-rendered.
- Never use the Blender MCP's model import (`import_asset` for models) or AI generation (`generate_3d`) for anything in the scene: every model is original. CC0 textures and HDRIs (Poly Haven) as material inputs only, credited.

### Baked lighting (P1)

- Cycles, 512 samples, denoised; diffuse + indirect + AO into a second UV map named `UV_lightmap`.
- One 2048² lightmap for the shell and rug, one 1024² for furniture and props.
- The pile's resting layout is baked into the rug lightmap as contact darkening.
- Moving toys: baked AO only, plus realtime shading from one matched warm directional light and an environment map rendered from the room's center.

### Export settings (P1, 3D room)

Blender glTF 2.0 exporter, per `GLB_*` collection (`art/scripts/export_glb.py` does this):
- Format **glTF Binary (.glb)**; include the active collection only; custom properties on; cameras off; punctual lights off (lighting is baked); +Y up.
- Apply modifiers; export UVs (both maps) and normals; no vertex colors unless used; materials on; images as PNG.
- Compression **off in Blender**. Then `scripts/optimize-glb.ts` runs `gltf-transform`: `dedup`, `prune`, `weld`, `meshopt`, `ktx2` (ETC1S for color, UASTC for normals and lightmaps), and checks each file against its budget. Output: **compressed GLB** in `public/art/room3d/`.
- Animated parts (lid, doors, flag, folders) are animated in code around their pivot empties; the engine path is exported as spline points.
  - **Exception, the toy box lid** ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)): its two folding brass stays must follow the lid, so the lid and the four stay arms are baked in Blender as two clips, NLA tracks named `toybox_open` (0° to 105° over 600 ms, ease-out with a 3° overshoot, 16 frames at 24 fps) and `toybox_hover` (lifts 2° and settles, 400 ms). Export with the NLA-track animation mode so each track becomes one glTF animation; the code plays the clip instead of rotating the lid. The lid's origin is the hinge, so the 2D renders pose it the same way (closed, open).

### Render passes for the 2D art (P0)

`art/scripts/render_2d.py`, in the `House2D` scene. Look decided in [#18](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/18): **the same look as the 3D room** (same materials, same baked light).

**Phone test first (before rendering everything):** render the **toy box, the rug and two toys** at phone size, put them in a test page, and view it **on a real phone**. Check load time (against the ≤ 220 KB first-view phone budget) and look (do the materials and shadows read at that size). If it is too heavy or looks off, switch to a **simpler stylized render from the same models**: flatter shading (fewer bounces, a toon-like color ramp), fewer and softer shadows, smaller textures. Record the result in the stage's issue before continuing.

- **Cameras:** `CAM_house2d_desktop` (16:10, straight-on cutaway, rendered 2560 × 1600, served at 1920 and 1280 wide) and `CAM_house2d_phone` (9:16, rendered 1080 × 1920).
- **Lighting moods:** each layer is rendered twice, with `LIGHT_lamplit` (sconces on, exposure 1.0) and `LIGHT_daylight` (sconces off, cooler window key, +0.5 EV).
- **Layers** (view layers with holdouts, film transparent): `VL_background` (room, props, pile, no clickable objects); one `VL_obj_<id>` per clickable object and per state (toy box closed/open, mailbox flap open, flag up, letter out, folders lifted and open, trophies turned, top sheets slid, laptop turned, controller pressed, prints fanned); `VL_pile_nudge_<n>` for pieces near landing pads; `VL_door_front` (occlusion for the engine); masks for the rim-lit drop target.
- **Contact shadows:** each object layer uses a shadow catcher on the floor, so its contact shadow travels with it in the alpha.
- Cycles, 256 samples, denoised; 16-bit PNG out to `art/exports/house2d/`, then `sharp` makes AVIF (WebP fallback) into `public/art/house2d/{lamplit,daylight}/{desktop,phone}/`.
- `art/scripts/export_layout.py` writes `src/generated/house2d-layout.json`: for each object and artboard, its rect (0 to 1), z-order, hinge pivot, label anchor, landing pad, and the engine path, all projected through the camera.

### Render passes for the loading scene (P0)

`art/scripts/render_loading.py`, in the `Loading` scene:
- One master render at 3840 × 2160 per layer (so the central 9:16 crop is 1215 × 2160), transparent film per layer: sky + sun + clouds; sea band and far island; house and its rise; back trees; front trees left; front trees right; path and verges; foreground grass and flowers; signpost (blank panel).
- Bird sprite sheet: 6 frames, transparent.
- Outputs: desktop layers (1920 wide) and phone layers (the 9:16 crop at 1080 × 1920), AVIF with alpha, within 120 KB / 70 KB total. Reduced-motion still: all layers flattened into one image.

## Blender session rules

Copied into [CLAUDE.md](CLAUDE.md). Every Claude Code session that touches Blender follows these:

1. **Verify the connection first.** At the start of any Blender task, verify the Blender MCP connection on **localhost:9876** with `get_scene_info`. If it fails, stop and tell the owner; open an issue if it blocks the stage.
2. **Auto-save after every change.** After every change that creates or modifies objects, save immediately with
   `bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")`
   (or the current `.blend` path if one is already saved).
3. **Confirm each time.** Tell the owner each time the scene has been updated and saved.

## Sound list

Every sound in the house. **Sources** (decided in [#21](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/21)): Kenney audio packs (CC0), Freesound filtered to CC0, OpenGameArt filtered to CC0, the owner's own recordings, and **Sonniss** (GDC Game Audio Bundles). Sonniss is **not CC0**: it is allowed, but **each pack's license terms are checked before use** (commercial use, attribution, redistribution of files in a public repo), the terms are saved in `docs/licenses/sonniss-<pack>.txt`, and every Sonniss sound is logged like any other. **Never Artlist.** Format: Opus in WebM + AAC `.m4a` fallback, mono, 44.1 kHz, peaks at −3 dBFS, loudness matched within a family. Hover and collision sounds go in one sprite; mechanisms are separate files. P0 for all, since the 2D house uses the same sounds.

### Hover, focus and tap (UI bus, throttled)

| Sound | Trigger | Length | Variants | Character |
|---|---|---|---|---|
| `toybox-lid-rattle` | hover/focus/tap the toy box | 120 ms | 2 | tiny lid rattle |
| `nameplate-tick` | hover/focus/tap the nameplate | 60 ms | 2 | light brass tick |
| `block-clunk` | hover/focus/tap a building block | 80 to 150 ms | 4 | two hardwood blocks knocked, ±5% pitch |
| `flask-blup` | hover/focus/tap a flask | 150 to 250 ms | 4 | soft bubble with a short glug tail, ±8% pitch, quieter than blocks |
| `controller-click` | hover/focus/tap the controller; click presses a button | 50 to 90 ms | 3 | single soft plastic button, 6 dB under blocks |
| `mailbox-tap` | hover/focus/tap the mailbox | 60 ms | 2 | light padded tap on the flap |
| `prints-shuffle` | hover/focus/tap the photo prints | 200 to 300 ms | 3 | subtle paper shuffle |
| `bridge-clickclack` | hover/focus/tap the bridge | 120 ms | 2 | two quick wooden track ticks |
| `folder-rustle` | hover/focus/tap the folder box or a folder tab | 150 ms | 3 | paper rustle + light tab flick |
| `hero-folder-thump` | hover the Runonrise hero folder tab | 150 ms | 2 | deeper card thump (with the glint) |
| `trophy-tink` | hover/focus/tap the shelf or a trophy | 80 ms | 3 | soft brass tink |
| `paper-rustle` | hover/focus/tap a paper stack | 150 ms | 3 | quieter than the photo shuffle |
| `sticker-tk` | hover/focus/tap a sticker; also with the laptop | 60 ms | 3 | soft vinyl press |
| `laptop-tap` | hover/focus/tap the laptop (with `sticker-tk`) | 80 ms | 2 | soft plastic tap |
| `toggle-paper-tick` | click the Plain view / Back to the house toggle | 50 ms | 1 | light paper tick (only when sound is on) |
| `theme-chain-tick` | click the theme switch | 60 ms | 1 | light chain tick |

### Mechanisms (mechanism bus, synced to animation)

| Sound | Trigger | Length | Notes |
|---|---|---|---|
| `toybox-creak-open` | click the toy box | 600 ms | starts on the lid's first frame, same length as the swing |
| `toybox-creak-close` + `toybox-close-thud` | last toy put back | slower creak + soft thud | |
| `tidy-thunk` | each toy returning on Tidy up | 100 ms, 3 variants | soft wood thunk, 120 ms apart |
| `mailbox-creak-open` | click the mailbox | 550 ms | onset trimmed to 0 ms |
| `letter-slide` | the letter slides out | 300 ms | paper slide |
| `envelope-fold` | the letter folds on send | 400 ms | paper fold |
| `mailbox-creak-close` | flap closes after send | shorter creak | |
| `flag-clack` | the flag raises | 120 ms | felt on wood |
| `train-chug-loop` | the engine starts rolling | loop | soft chug |
| `train-toot` | confirm leaving for LinkedIn | 400 ms | short toot as the engine leaves |
| `folder-lift` | a folder lifts out (400 ms) | 400 ms | paper slide |
| `hero-folder-lift` | the hero folder lifts (550 ms) | 550 ms | heavier card |
| `folder-drop` | a folder drops back | 150 ms | soft thump |
| `gallery-fanout` | the gallery opens | 300 ms | prints fanning |

### Collisions (collision and pile buses; 3D physics and 2D landings)

Each in three tiers (soft, medium, hard), 2 variants per tier.

| Sound | Pair | Pair gain |
|---|---|---|
| `wood-knock` | wood on wood | 1.0 |
| `wood-thud` | wood on rug | 0.6 |
| `box-knock` | wood on box interior | 0.9 |
| `plastic-clack` | hard plastic on anything | 0.7 |
| `brick-tick` | brick on anything | 0.35 |
| `paper-slap` | paper on anything | 0.3 |
| `yarn-thump` | yarn on anything | 0.15 |
| `pile-clatter` (3 variants) | more than 5 pile contacts within 100 ms | scaled by count |

### Sounds log (template for the credits page)

Every file is logged when it is added, CC0 included. The log lives in the content file's `credits.sounds` list (see [CONTENT.md](CONTENT.md)) and renders on `/credits`.

| Name | File(s) in the build | Source URL | Pack (if any) | License | License terms checked | Author | Changes made | Added |
|---|---|---|---|---|---|---|---|---|
| `block-clunk` | `sprite.webm#block-clunk-1..4` | https://… | e.g. Kenney Impact Sounds | CC0 1.0 | YYYY-MM-DD, by … | … | trimmed, normalized, pitch variants | YYYY-MM-DD |

Rules: no file enters `public/audio/` without a row: **every sound is logged, whatever its source**. "Royalty-free" is not CC0: for Sonniss (and any other non-CC0 pack) the "License terms checked" column records the date and what the terms allow, and the pack's license text is saved in `docs/licenses/`. Owner recordings use "Owner recording" as the source and "CC0 (owner)" or "All rights reserved (owner)" as the license, as the owner chooses.

## Photo pipeline

`scripts/build-photos.ts`, run locally (`npm run photos`), never on Vercel. Source: `PHOTOS_SOURCE_DIR` (the owner's `~/Desktop/Portfolio Pictures/`, see [ENV.md](ENV.md)). Config: `content/photos.config.ts` (shape in [docs/content-notes.md](docs/content-notes.md)).

1. **Allowlist only:** reads exactly the five approved files (ThunderHacks II 1, ThunderHacks II 2, Beach, Bram-Hacks 2025, Research Assistant 1). Nothing else in the folder is touched.
2. **Held-back names fail the build:** if `Ellison_ThunderhacksII_Win` or `Ellison_ResearchAssistant_2` (any case, any extension) appears in the config, the output folder, the content file or the built HTML, the build fails. `.gitignore` also blocks those names.
3. **Orientation first:** EXIF orientation is applied to the pixels, so stripping can't rotate a photo.
4. **Blur regions:** applied to the full-size pixels before any resize (Gaussian, radius ≥ 2% of the width, feathered edge ~1%), from normalized regions in the config. **The build fails if a photo marked "requires redaction" has no region.** Every result is checked by eye at 200% zoom.
5. **EXIF stripped:** all metadata removed (GPS included; Beach and Research Assistant 1 carry GPS today). A check re-reads every output and fails if any EXIF, XMP or GPS remains.
6. **Uncropped, never upscaled:** desktop 1600 px long edge (ThunderHacks II 2 stays at 1284), phones 1080 px; AVIF + JPEG; ≤ 180 KB desktop, ≤ 120 KB AVIF / ≤ 160 KB JPEG on phones.
7. **Captions:** italic, never ending with a period (the build fails otherwise); only three photos have one. Alt text required on all five.
8. **Output:** `public/photos/` (committed: these are the approved, redacted, stripped files) and `src/generated/photos.json` (sizes, aspect ratios, srcsets). The unblurred originals never enter the repo.
9. The 3D photo prints use these processed outputs at 512 px, never the originals.

### Hackathon thumbnails (team screenshots)

Five screenshots of the team's own ThunderHacks II projects (Team: Bytes of the Round Table), approved by the owner on 2026-12-02 as thumbnails for the controller panel and the plain view's Hackathons section. Which image goes with which entry, and the alt text, are in [CONTENT.md](CONTENT.md#thumbnails-team-screenshots-approved-2026-12-02). The same script, `scripts/build-photos.ts` (`npm run photos`, local only), runs this as a second step. Config: `content/thumbnails.config.ts`.

```ts
type ThumbnailEntry = {
  id: 'ascent-title' | 'ascent-play' | 'forest-play' | 'forest-menu' | 'vault-card';
  file: string;                       // exact source filename, must be on the allowlist
  entry: 'ascent' | 'forest-you-forgot' | 'vault';
  role: 'primary' | 'extra';
  alt: string;                        // required (CONTENT.md)
  credit: 'Team: Bytes of the Round Table';
};
```

| Id | Source file (in `PHOTOS_SOURCE_DIR/References/`) | Source size | Role |
|---|---|---|---|
| `ascent-title` | `Screenshot 0008-12-02 at 19.02.49.png` | 572 × 314 | Ascent, primary |
| `ascent-play` | `Screenshot 0008-12-02 at 19.03.19.png` | 471 × 213 | Ascent, extra |
| `forest-menu` | `Screenshot 0008-12-02 at 19.03.47.png` | 767 × 431 | Forest You Forgot, extra |
| `forest-play` | `Screenshot 0008-12-02 at 19.04.18.png` | 754 × 423 | Forest You Forgot, primary |
| `vault-card` | `Screenshot 0008-12-02 at 19.05.31.png` | 265 × 165 | V.A.U.L.T., primary |

1. **Allowlist only:** reads exactly these five files by exact name. Nothing else in `References/` is touched (the design references there are never built).
2. **Renamed:** each output is named by its id; the "Screenshot …" source names never appear in the repo, the generated files or the built HTML (the content validator checks).
3. **Metadata stripped:** colour converted to sRGB, then every chunk removed (ICC, EXIF, XMP, PNG text). A check re-reads each output and fails if any remains.
4. **Uncropped, never resized:** every source is already small (265 to 767 px wide), so each is kept at its source size, never upscaled, never cropped, never trimmed. The page scales it down with CSS (`object-fit: contain`, `width` and `height` from `src/generated/thumbnails.json`).
5. **Compressed for the web:** WebP, quality 85. **Budget: ≤ 80 KB each, ≤ 200 KB for all five** (a test encode on 2026-12-02 gave 4 to 79 KB, 188 KB in all). The panel loads the three primaries when it opens (about 105 KB); extras load when shown.
6. **Credit:** every thumbnail shows "Team: Bytes of the Round Table" under it and has a row in `credits.images` on `/credits` (source: the team's project screenshots; changes: renamed, metadata stripped, WebP). The owner gives the teammates a heads-up before launch; not a blocker.
7. **V.A.U.L.T.:** described only from its public Devpost page and repo; nothing from any confidential brief. The card shows the challenge sponsor's name as text; no sponsor logo is added anywhere.
8. **Output:** `public/thumbs/<id>.webp` (committed: processed files only) and `src/generated/thumbnails.json` (width, height, bytes). The original screenshots never enter the repo; `.gitignore` also blocks `Screenshot *` files.
