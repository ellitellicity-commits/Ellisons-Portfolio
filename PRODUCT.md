# Product

<!-- impeccable:product-schema 1 -->

Captured 2026-12-02 with the impeccable `teach` (init) flow from the owner's written brief, two planning sketches (`Ellison_Portfolio_Ideas_1.JPG`, `Ellison_Portfolio_Ideas_2.JPG` in "Portfolio Pictures"), and one structured question round. Visual decisions live in [DESIGN.md](DESIGN.md), not here.

## The principle: the visitor is welcomed into a house

Neither version is a regular webpage. Whoever arrives is welcomed into a house.

- **3D room:** a corner bedroom made in Blender. Click the toy box and the toys spill onto the rug.
- **2D house:** the **same house** as still renders from the same Blender scene, shown as a flat room (toy box, rug, shelf, desk), with the same toys, the same sounds and the same sections. It is not a standard scrolling page.
- **Plain view (hidden):** the real HTML underneath the house, never offered as a view ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)). Crawlers, link previews and visitors without JavaScript read it, and it is revealed if the house fails to load. Skimmers use the wall sign and the **All sections** index inside the house.
- **One content file** feeds all three views, with real, crawlable HTML underneath.
- **Build order:** 2D house first (with the plain HTML underneath it), 3D room second.

## Platform

web

## Stack

Proposed in Stage 2 in [ARCHITECTURE.md](ARCHITECTURE.md), for the owner to approve: Vite, React, TypeScript (prerendered plain view), three.js with @react-three/fiber, drei and @react-three/rapier (3D room only), zustand, a small Web Audio engine, Vercel with a serverless mailbox function (Resend, rate limited), Playwright smoke tests. **Blender is the source of truth for all art**; three.js only views the 3D room.

## Users

- **Recruiters and employers** looking to fill part-time roles. They skim for about 30 seconds and must be able to find who Ellison is, what Ellison has built, and how to get in touch, without playing with anything.
- **Professors** receiving research outreach. They want the publication, the lab role, and the technical substance of the research quickly, and a way to reply.

Both audiences arrive from a link (resume, email, LinkedIn) and often on a laptop during a work day. Some arrive on phones.

## Product Purpose

A personal portfolio for Ellison Naz, a Computer Science student (York University Lassonde, expected 2029; Algoma University 2024 to 2026) working across ML research and full-stack products. Success means a recruiter or professor leaves with an accurate picture of the work and either gets in touch or follows through to GitHub or LinkedIn.

## Positioning

The portfolio is itself a crafted interactive piece: a house the visitor is welcomed into. In Ellison's bedroom a wooden toy box opens, toys spill onto a messy rug with sound, and each toy or room object (shelf trophies, desk papers, sticker-covered laptop, mailbox, folder box) is a section of the portfolio. Everything in the house is modelled in Blender: it comes first as a 2D room made of still renders, then as the same 3D diorama with real physics. It demonstrates illustration, interaction, audio, 3D and product care directly instead of claiming them. Underneath, the same content is real, crawlable HTML in a conventional layout, for search engines, link previews and visitors without JavaScript; skimmers use the wall sign and the All sections index ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)).

## Operating Context

- Entry points: a link on the resume, LinkedIn or an outreach email.
- The visitor lands in the 2D house, on every device; without JavaScript they get the plain HTML. There is no plain view toggle ([#40](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/40)); every section is one click away through **All sections**. The 3D room is offered on capable laptops, desktops and tablets and chosen, never forced. Phones always land in the 2D house and never load 3D (#12).
- Outbound destinations: GitHub (account and individual repos), LinkedIn. Leaving always asks first and opens a new tab.
- Contact happens through a form (the "mailbox letter") sent by a serverless function. No email address or phone number is displayed.

## Capabilities and Constraints

- Two visible views, one content source: the 2D house and the 3D room read the same content file as the plain HTML underneath.
- The page is real, crawlable HTML (the plain view); the house views are layers over it that open the same sections.
- GitHub data is real and public only (account, public repos, their folders and files), fetched at build time and cached.
- Sound and physics are core to the 3D experience, never required to read the content.
- Every 3D object, including the room itself, is an original Blender model made for this project; no stock models. Until the models exist, primitives stand in.
- Section mapping: Projects (blocks), Skills (stickers on the GitHub folders, max 4 per folder, plus a "Coursework and extras" laptop on the desk), Research (flasks), Experience (Runonrise hero folder + flasks), Hackathons (controller), Achievements (shelf trophies), Education and Interests (desk papers), Photos (prints), GitHub (folder box), LinkedIn (bridge), Contact (mailbox), a full index on the toy box nameplate.
- Runonrise repos (`Runonrise` org) are all private, so the Runonrise hero folder is curated from resume facts, not repo data. Its name and logo are approved (#3); it has no public link yet, so the link is a marked placeholder.
- Site: "Ellison Naz | Portfolio" on the default Vercel URL (`*.vercel.app`), no custom domain for now; preview deployments are noindex, production is indexable (#9).
- Owner-approved copy (About intro, Interests, photos and captions) is in [docs/content-notes.md](docs/content-notes.md); [CONTENT.md](CONTENT.md) carries it into the content file with the resume facts.
- Stage 2 decisions (#17 to #22) are folded into DESIGN.md's decisions log. Runonrise link (#14, https://runonrise.com/), RetainIQ link (#24) and the Devpost facts (#25) are resolved; hackathon thumbnails are approved (team screenshots, credited). No open questions.

## Brand Commitments

- Personality: playful, warm, crafted, curious. A credible engineer, not childish.
- Rejected: generic AI or SaaS look, gradient washes, emoji.
- Visual references are binding and listed in [REFERENCES.md](REFERENCES.md) (Bedroom, ToyBox, BuildingBlocks, FlaskToys, GamecubeController, Mailbox, PhotoPrints, ToyBridges, Folder_Storage, MixedToyPile). The images are never committed. Toys must be generic: no Thomas, Nintendo/GameCube, LEGO, maker or retailer marks.
- Headings use a puffy, toy-like display font with small per-letter hover bounces; body text stays plainly readable.
- Runonrise (co-founded by Ellison) appears as the hero folder: same shape as the other folders, but thick, glossy deep indigo, with its three-sail logo foil-stamped in the original gradient. The logo files in `assets/brand/` are used exactly as supplied.
- Planning sketches (Aug 10 and Oct to Dec) are owner intent: the bridge's "drive away" exit to LinkedIn, the mailbox prompt "Would you like to send an email to the owner of this lovely home? (short and sweet)", the "Are you sure you would like to be redirected to Ellison's GitHub?" step, and freezing the scene while the visitor is away.

## Evidence on Hand

- **Resume (sole source for resume facts):** `content/Ellison_Naz_Resume_NEW.pdf`, copied from `~/Downloads/Ellison_Naz_Resume_NEW.pdf` (sha256 `b440c6b5…6f53`). Kept out of git because it contains a phone number and personal email; facts get transcribed into CONTENT.md.
- **GitHub:** account `ellitellicity-commits`, 12 public repos as of 2026-12-02 (private repos are never shown; the profile README repo is hidden). Featured after Runonrise: V.A.U.L.T, Golazo26, GraphTCR-Mamba-Manuscript (#6).
- **Runonrise logo:** `Runonrise_AppIcons.pdf` (owner's file, raster only, not committed); the mark and the dark app tile are extracted to `assets/brand/` without changes.
- **Achievements (exact resume wording, the four shelf trophies):** "ThunderHacks 2026: Gold Sponsor Challenge Winner (Project: RetainIQ)."; "ThunderHacks II 2026: Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table)."; "York University: Provost's Award (merit-based transfer scholarship)."; "Algoma University: Achievement Award for an 80%+ average across 30 credits (Fall/Winter 2025 to 2026)."
- **Event photos:** `~/Desktop/Portfolio Pictures/` (never committed). Approved for the site: ThunderHacks II 1 and 2, Beach, Bram-Hacks 2025, Research Assistant 1. Held back and blocked from the repo and build: ThunderHacks II Win, Research Assistant 2 (#15). All EXIF and location data is stripped before use (two of the approved five carry GPS).
- **About intro and Interests:** written by the owner (#5, #4), used word for word from docs/content-notes.md.
- **Research figures:** `GraphTCR-Mamba-Manuscript/figures/` (separate repo, ignored here; usable as site images only with the owner's go-ahead).
- **Absent and never to be fabricated:** testimonials, employer names beyond the resume, metrics beyond the resume, awards not on the resume, interests beyond the owner's five, captions or names the owner hasn't confirmed, a phone number.

## Product Principles

0. **Welcome them into a house.** No visible view is a regular webpage. The plain HTML underneath keeps the content reachable for crawlers, no-JS visitors and when the house fails.
1. **Thirty seconds is enough.** Name, role and the About intro are on the house's wall sign and welcome note, and every section is one click away through **All sections**, as plain text links, without a spill, sound or 3D.
2. **Play proves craft.** The toy room exists to demonstrate engineering and care. It never hides content or gates it behind a puzzle.
3. **One truth, every view.** Content lives once and the 2D house, the 3D room and the plain HTML all read it; none drifts.
4. **Honest by default.** Only facts from the resume and GitHub. Anything unverified is marked until confirmed.
5. **Leave gently.** Visitors are asked before leaving, and the room waits for them.

## Accessibility & Inclusion

WCAG 2.2 AA in all three views: 4.5:1 text contrast, full keyboard access to every toy and sticker, `prefers-reduced-motion` skips the spill, a "Skip to all sections" link and an always-visible All sections button, sound only after the first click with a persistent visible mute.
