# Product

<!-- impeccable:product-schema 1 -->

Captured 2026-12-02 with the impeccable `teach` (init) flow from the owner's written brief, two planning sketches (`Ellison_Portfolio_Ideas_1.JPG`, `Ellison_Portfolio_Ideas_2.JPG` in "Portfolio Pictures"), and one structured question round. Visual decisions live in [DESIGN.md](DESIGN.md), not here.

## Platform

web

## Stack

Proposed in Stage 2 (ARCHITECTURE.md) and decided by the owner there. The owner's suggested direction: Vite, React, TypeScript, three, @react-three/fiber, drei, @react-three/rapier, Howler or Web Audio, zustand, Vercel (serverless function for the contact form), Playwright smoke tests.

## Users

- **Recruiters and employers** looking to fill part-time roles. They skim for about 30 seconds and must be able to find who Ellison is, what Ellison has built, and how to get in touch, without playing with anything.
- **Professors** receiving research outreach. They want the publication, the lab role, and the technical substance of the research quickly, and a way to reply.

Both audiences arrive from a link (resume, email, LinkedIn) and often on a laptop during a work day. Some arrive on phones.

## Product Purpose

A personal portfolio for Ellison Naz, a Computer Science student (York University Lassonde, expected 2029; Algoma University 2024 to 2026) working across ML research and full-stack products. Success means a recruiter or professor leaves with an accurate picture of the work and either gets in touch or follows through to GitHub or LinkedIn.

## Positioning

The portfolio is itself a crafted interactive piece: a small 3D bedroom diorama, modelled entirely in Blender for this site, where a wooden toy box opens, toys spill onto a messy rug with real physics and sound, and each toy or room object (shelf trophies, desk papers, mailbox, folder box) is a section of the portfolio. It demonstrates 3D, physics, audio and product care directly instead of claiming them. A fast, plain 2D version carries exactly the same content for skimmers, phones, weak devices, search engines and assistive technology.

## Operating Context

- Entry points: a link on the resume, LinkedIn or an outreach email.
- The visitor either explores the 3D room or takes the quick plain version. Both must be one click from the first screen.
- Outbound destinations: GitHub (account and individual repos), LinkedIn. Leaving always asks first and opens a new tab.
- Contact happens through a form (the "mailbox letter") sent by a serverless function. No email address or phone number is displayed.

## Capabilities and Constraints

- Two renderings, one content source: the 3D experience and the plain version read the same content file.
- The plain version is real, crawlable HTML.
- GitHub data is real and public only (account, public repos, their folders and files), fetched at build time and cached.
- Sound and physics are core to the 3D experience, never required to read the content.
- Every 3D object, including the room itself, is an original Blender model made for this project; no stock models. Until the models exist, primitives stand in.
- Section mapping: Projects (blocks, skills as tags), Research (flasks), Experience (Runonrise hero folder + flasks), Hackathons (controller), Achievements (shelf trophies), Education and Interests (desk papers), Photos (prints), GitHub (folder box), LinkedIn (bridge), Contact (mailbox), a full index on the toy box nameplate.
- Runonrise repos (`Runonrise` org) are all private, so the Runonrise hero folder is curated from resume facts, not repo data.
- Undecided (tracked as GitHub issues #3 to #11): About intro and Interests copy (owner to write), featured repo order, toy box label, Skills presentation, site name and domain, Runonrise link and logo use, heading font, remaining design defaults. Final stack and copy come in Stage 2.

## Brand Commitments

- Personality: playful, warm, crafted, curious. A credible engineer, not childish.
- Rejected: generic AI or SaaS look, gradient washes, emoji.
- Visual references are binding and listed in [REFERENCES.md](REFERENCES.md) (Bedroom, ToyBox, BuildingBlocks, FlaskToys, GamecubeController, Mailbox, PhotoPrints, ToyBridges, Folder_Storage, MixedToyPile). The images are never committed. Toys must be generic: no Thomas, Nintendo/GameCube, LEGO, maker or retailer marks.
- Headings use a puffy, toy-like display font with small per-letter hover bounces; body text stays plainly readable.
- Runonrise (co-founded by Ellison) appears as the hero folder with its own dawn palette; its logo only with explicit approval.
- Planning sketches (Aug 10 and Oct to Dec) are owner intent: the bridge's "drive away" exit to LinkedIn, the mailbox prompt "Would you like to send an email to the owner of this lovely home? (short and sweet)", the "Are you sure you would like to be redirected to Ellison's GitHub?" step, and freezing the scene while the visitor is away.

## Evidence on Hand

- **Resume (sole source for resume facts):** `content/Ellison_Naz_Resume_NEW.pdf`, copied from `~/Downloads/Ellison_Naz_Resume_NEW.pdf` (sha256 `b440c6b5…6f53`). Kept out of git because it contains a phone number and personal email; facts get transcribed into CONTENT.md.
- **GitHub:** account `ellitellicity-commits`, 12 public repos as of 2026-12-02 (private repos are never shown; the profile README repo is hidden).
- **Achievements (exact resume wording, the four shelf trophies):** "ThunderHacks 2026: Gold Sponsor Challenge Winner (Project: RetainIQ)."; "ThunderHacks II 2026: Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table)."; "York University: Provost's Award (merit-based transfer scholarship)."; "Algoma University: Achievement Award for an 80%+ average across 30 credits (Fall/Winter 2025 to 2026)."
- **Event photos:** `~/Desktop/Portfolio Pictures/` (ThunderHacks II, Bram-Hacks 2025, research assistant, beach). Three carry GPS location data and must be stripped before use.
- **Research figures:** `GraphTCR-Mamba-Manuscript/figures/` (separate repo, ignored here; usable as site images only with the owner's go-ahead).
- **Absent and never to be fabricated:** testimonials, employer names beyond the resume, metrics beyond the resume, awards not on the resume, interests, a phone number.

## Product Principles

1. **Thirty seconds is enough.** Every fact a skimmer needs is reachable in one click, in plain text, without loading 3D.
2. **Play proves craft.** The toy room exists to demonstrate engineering and care. It never hides content or gates it behind a puzzle.
3. **One truth, two renderings.** Content lives once and both versions read it; neither drifts.
4. **Honest by default.** Only facts from the resume and GitHub. Anything unverified is marked until confirmed.
5. **Leave gently.** Visitors are asked before leaving, and the room waits for them.

## Accessibility & Inclusion

WCAG 2.2 AA: 4.5:1 text contrast, full keyboard access to every toy, `prefers-reduced-motion` skips the spill, a skip link to the plain version, sound only after the first click with a persistent visible mute.
