# CLAUDE.md: rules for Claude Code in Portfolio Forge

Ellison Naz's portfolio: a house the visitor is welcomed into. Visitors see two views, both reading one content file: the **2D house** (first) and the **3D room** (second; never on phones). The **plain view** is the real HTML underneath, hidden whenever the house shows: there is no toggle to it (#40).

## Read the ones your task touches

- [DESIGN.md](DESIGN.md): look, behavior, toy-by-toy spec, budgets (wins on look and behavior)
- [PRODUCT.md](PRODUCT.md): who it is for and why
- [ARCHITECTURE.md](ARCHITECTURE.md): stack, Blender pipeline, views, systems, build order (wins on technology)
- [ASSETS.md](ASSETS.md): every asset, Blender workflow, sounds, photo pipeline
- [CONTENT.md](CONTENT.md): the content file and all approved copy
- [ENV.md](ENV.md): environment variables
- [docs/content-notes.md](docs/content-notes.md): owner-approved copy, used word for word
- [REFERENCES.md](REFERENCES.md): reference images (never committed)

## Secrets

- Never print, `cat`, log, echo or commit `.env*` contents (only `.env.example`, names with empty values, is committed).
- Never ask the owner to paste a secret into chat or an issue. The owner enters secrets with `npm run setup-env` (hidden prompts).
- Never create accounts, API keys or tokens for the owner.
- No secret ever gets a `VITE_` prefix or reaches browser code.

## Workflow

- **One issue per stage**, in GitHub Project "Ellison Portfolio Organization" (project 1, owner `ellitellicity-commits`). A stage may use several PRs, each on **its own branch** (`stage-N/<name>`) and marked "Part of #N"; the last one closes the issue.
- **Merge only when the owner asks in chat for that specific PR.** Otherwise the owner merges. Don't delete branches, files or issues.
- Anything that goes wrong, blocks you or needs an owner decision becomes a GitHub issue in Project 1. Keep going on everything else, and link every issue in your report.
- Don't start the next stage until the owner approves the current one.
- **Attribution:** every commit message ends with exactly
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`
  Add no "Generated with Claude Code" line to PR descriptions, issue bodies or comments.

## Never commit

- Reference images (`references/`, `Portfolio Pictures/`), including screenshots of teammates' projects and any image taken from other people's pages.
- The resume PDF (`content/*.pdf`; it holds a phone number and a personal email).
- The held-back photos (`Ellison_ThunderhacksII_Win`, `Ellison_ResearchAssistant_2`, any format or size) or any unredacted original photo.
- `scene.blend` (gitignored; only its exports are committed).

## Content rules

- Facts come only from the resume, public GitHub and owner-approved copy. Never invent facts, metrics, links or captions. Missing items are marked placeholders with their issue.
- **No em dashes in site copy.** No phone number or email address anywhere on the site, metadata included.
- Achievements use the resume's exact wording. The About intro and Interests are word for word.
- Captions are italic and never end with a period. Every photo has alt text. Never identify people from their faces.

## Plain HTML parity

Every feature needs a plain HTML equivalent. No content exists in the 2D house or the 3D room that isn't also in the prerendered HTML (the hidden plain view). It works with no JavaScript, and it is what crawlers, link previews and no-JS visitors read and what shows if the house fails to load. Visitors are never offered a toggle to it (#40).

## Accessibility checklist (WCAG 2.2 AA)

- [ ] "Skip to all sections" is the first focusable element (it opens the nameplate index); "All sections" is always visible in the top bar. No plain view toggle (#40).
- [ ] Every clickable object is a real button (or a button in the 3D mirror list), ≥ 44 × 44 px, with its hover label as its name.
- [ ] Keyboard: one roving-tabindex object list, Enter/Space opens, Escape closes and returns focus.
- [ ] Visible focus ring on everything focusable.
- [ ] Hover, focus and tap all show the label and play the same sound.
- [ ] `prefers-reduced-motion` respected (no spill, throws, dolly, letter bounce, birds or blur).
- [ ] No sound before the first click inside the house; mute visible from the first frame; every sound has a visual change.
- [ ] Text is real DOM text (headings, sign, signpost, labels) and works at 200% zoom.
- [ ] Contrast pairs only from DESIGN.md's verified table; compute any new pair first.
- [ ] Alt text on every photo; decorative art hidden from assistive technology.
- [ ] Leaving asks first and opens a new tab (`noopener,noreferrer`); no iframes.
- [ ] axe check passes on the plain HTML and the 2D house.

## Blender

**Blender is the source of truth for all art.** Every 3D object, the 2D house art (as still renders), the loading scene and its layers, toy glyphs and sticker art come from one file: `~/Portfolio-Forge/scene.blend` (gitignored). three.js is only the viewer for the 3D room. Never hand-draw art, and never use stock, imported or AI-generated models (no `import_asset` for models, no `generate_3d`). CC0 textures and HDRIs (e.g. Poly Haven) only as material inputs, credited. Don't use the `impeccable-asset-producer` agent in this project: it makes images outside Blender.

The **Blender MCP is available in Claude Code on localhost:9876**.

Blender session rules (from ASSETS.md):
1. **Verify the connection first.** Before working through the Blender MCP, verify the connection on localhost:9876 with `get_scene_info`. Headless runs (`art/scripts/`) don't use the MCP and don't need this check.
2. **Auto-save after every change.** After every change that creates or modifies objects, save immediately with
   `bpy.ops.wm.save_as_mainfile(filepath="/Users/eldigardonaz/Portfolio-Forge/scene.blend")`
   (or the current `.blend` path if one is already saved).
3. **Confirm each time.** Tell the owner each time the scene has been updated and saved.

Naming, export settings, render passes and budgets: [ASSETS.md](ASSETS.md#blender-workflow-rules).
