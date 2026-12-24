# Content: Portfolio Forge

The plan for the **one content file** that the 2D house, the plain view and the 3D room all read, and every approved item that goes in it. Stage 3 transcribes this page into `content/site.ts`.

Status: **Approved** (Stage 2, [#16](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/16); merged in PR [#23](https://github.com/ellitellicity-commits/Portfolio-Forge/pull/23)). Step 1 transcribed it into `content/site.ts` (PR [#28](https://github.com/ellitellicity-commits/Portfolio-Forge/pull/28)).

**Sources, and nothing else:** `content/Ellison_Naz_Resume_NEW.pdf` (read only, never committed; it holds a phone number and a personal email, neither of which appears here), [docs/content-notes.md](docs/content-notes.md) (owner-approved copy), public GitHub (`ellitellicity-commits`), and final UI copy in [DESIGN.md](DESIGN.md). Text marked "verbatim" is copied exactly. Nothing is invented: anything missing is a marked placeholder with its issue.

Markers used below:
- **`[PLACEHOLDER #n]`**: missing; the owner supplies it in issue #n. Never filled in by guessing.
- Placeholder items show in development and preview builds, and are **left out of production builds** until resolved.

---

## The content file

### Format

- **One TypeScript module, `content/site.ts`**, exporting `site` with `satisfies SiteContent`. TypeScript gives types in the editor and lets the file carry comments (for example, why the RetainIQ link is labelled "sign-in only").
- A **zod schema** (`src/content/schema.ts`) mirrors the types and runs in `scripts/validate-content.ts` before every build (`prebuild`). An invalid file fails the build with the rule and the field.
- Generated data sits beside it, never edited by hand: `src/generated/github.json` (folder box, from GitHub at build time), `src/generated/photos.json` (from the photo pipeline).
- The photo config (`content/photos.config.ts`) follows the `PhotoEntry` shape in docs/content-notes.md and is imported by `site.ts`.
- Copy is plain text. No HTML or markdown in strings; components add italics, links and lists.

### TypeScript types

```ts
type Status = 'final' | 'placeholder';                   // placeholder: left out of production
type Source = 'resume' | 'owner' | 'devpost' | 'github' | 'design';  // where a fact comes from
type Url = `https://${string}`;

type Fact<T = string> = { value: T; source: Source; status?: Status; issue?: number };

type SiteContent = {
  meta: {
    siteTitle: 'Ellison Naz | Portfolio';
    description: Fact;                       // built from the approved lines (#19), ≤ 155 chars
    githubLogin: 'ellitellicity-commits';
  };
  person: {
    name: 'Ellison Naz';
    roleLine: Fact;                          // wall sign + plain view first screen (#19)
    aboutIntro: Fact;                        // verbatim, owner (#5)
    proofLines: [Fact, Fact, Fact];          // plain view first screen, as one block (#19)
    links: { github: Url; linkedin: Url };
  };
  projects: Project[];                       // building blocks, in order
  skills: Skill[];
  experience: { hero: HeroFolderContent; research: ResearchRole[] };
  research: Publication[];
  hackathons: Hackathon[];                  // controller panel
  achievements: Achievement[];               // exactly 4
  education: Education[];
  interests: [string, string, string, string, string];   // exactly 5, in order
  photos: PhotoEntry[];                      // exactly 5, from photos.config.ts
  github: { featured: string[]; hidden: string[]; comingSoon: string[]; maxFolders: 11; folderStickers: Record<string, SkillId[]> };   // comingSoon: owner-marked unfinished repos
  contact: { prompt: string; fields: { name: string; email: string; message: string }; maxMessage: 1000 };
  badges: Record<'linkedin' | 'github', BrandBadge>;   // official marks, see "Brand badges" (#26)
  mailboxIcon: { label: string; file: `brand/${string}` };   // the owner's own envelope icon (#27)
  ui: Record<string, string>;                // every fixed UI string (see "UI copy")
  credits: { sounds: CreditRow[]; textures: CreditRow[]; fonts: CreditRow[]; libraries: CreditRow[]; images: CreditRow[] };
};

type Project = {
  id: string; title: string; subtitle: string; context: string | null;   // e.g. "ThunderHacks II 2026"
  blockShape: 'cube' | 'brick' | 'arch' | 'triangle' | 'cylinder';
  initial: string;                           // engraved on the block
  stickers: SkillId[];                       // resume skills in the project's stack line, ≤ 4
  chips: string[];                           // the rest of the stack line
  bullets: string[];                         // verbatim (resume, or the repo README for GitHub-only projects), 2 or 3
  links: { label: 'Code' | 'Demo' | 'Devpost'; url: Url }[];
  source: Source; status?: Status; issue?: number;
};

type SkillId = string;
type Skill = {
  id: SkillId; label: string;                // label = resume wording
  category: 'lang' | 'tool' | 'ml';
  glyph: 'brace' | 'cylinder' | 'gear' | 'graph';
  placement: 'folders' | 'folderBox' | 'laptop';
  note: string | null;                       // laptop panel line, resume facts only
};

type HeroFolderContent = {
  title: 'Runonrise (R.I.S.E CRM)'; role: string; dates: string; location: string;
  stickers: SkillId[];
  url: 'https://runonrise.com/';             // owner (#14); shown as "Visit Runonrise", through the leave dialog
  tabs: { name: 'Role' | 'Backend' | 'Security' | 'Frontend'; papers: string[] }[];
};

type ResearchRole = { title: string; org: string; supervisor: string; location: string; dates: string; bullets: string[] };
type Publication = { title: string; authors: string; status: string; venue: string; links: { label: string; url: Url }[] };
type Hackathon = {
  event: string;                             // resume name, e.g. "ThunderHacks II 2026"
  team: string | null;                       // e.g. "Bytes of the Round Table"
  result: string | null;                     // resume wording, verbatim
  entries: HackathonEntry[];
};
type HackathonEntry = {
  id: string; title: string;                 // site title, e.g. "Forest You Forgot"
  description: string;                       // only what the public repo or Devpost shows
  part: string | null;                       // which part of the result it won, e.g. "Game Jam"
  team: string[] | null;                     // names as listed on Devpost
  projectId?: string;                        // links to a Project block (V.A.U.L.T., FloodNet Jamaica)
  links: { label: 'Code' | 'Devpost' | 'Original deployment (sign-in only)'; url: Url; credit?: string }[];   // credit: "Team: Bytes of the Round Table"
  linkNote?: string;                         // shown under the links (RetainIQ: the CRM is not available)
  thumbnails?: { primary: ThumbnailId; extra: ThumbnailId[] };   // team screenshots, see "Thumbnails"
  source: Source[];
};
type ThumbnailId = 'ascent-title' | 'ascent-play' | 'forest-play' | 'forest-menu' | 'vault-card' | 'retainiq-card';   // content/thumbnails.config.ts
type Achievement = { id: string; text: string; trophy: 'cup' | 'bolt' | 'plaque' | 'medal'; label: string; engraving: string[] };   // engraving: owner-approved lines (#33)
type Education = { school: string; degree: string; dates: string; gpa?: string };
type BrandBadge = {
  label: string;                             // the text that always sits beside the badge ("LinkedIn", "GitHub", "Contact")
  file: `brand/${string}`;                   // under public/; rendered only when the owner has added the official file (#27)
  sourceUrl: Url;                            // the company's brand page the file came from
  owner: string;                             // "LinkedIn Corporation", "GitHub, Inc.", "Google LLC"
};
type CreditRow = { name: string; files: string; sourceUrl: Url; license: string; author: string; changes: string; added: string };
```

### Validation rules (fail the build)

| Rule | Check |
|---|---|
| **Role and proof lines** | the role line and the three proof lines each **end with a closing bracket `)`** and **never with a period** |
| **Meta description** | at most 155 characters; does not end with a bracket |
| **Alt text required** | every photo, every hackathon thumbnail and every content image has a non-empty `alt` (at least 10 characters) |
| **Captions** | `null` or a string that **does not end with a period**; italics come from the component (`<figcaption>` styled italic), never from the string; exactly three photos have a caption |
| **No held-back photo names** | the strings `ThunderhacksII_Win` and `ResearchAssistant_2` (any case, `_` or `-`) appear nowhere in the content file, the photo config, the generated files or the built HTML |
| **No phone number** | no run of 10 or more digits with optional spaces, dots, dashes or brackets, and no `tel:` link, anywhere in content or built HTML |
| **No email address** | no `name@domain` and no `mailto:` in content, metadata or built HTML (contact is form only) |
| **No em dashes in site copy** | no `—` (U+2014) in any string |
| **About intro** | equals the approved text in docs/content-notes.md exactly |
| **Interests** | exactly the five approved items, in order |
| **Achievements** | exactly four, text verbatim |
| **Photos** | exactly the five allowlisted files; redaction regions present where required |
| **Stickers** | every sticker id exists in `skills`; at most 4 per folder and per project card; every skill is placed (folders, folder box or laptop) |
| **Links** | `https://` only; host on an allowlist (`github.com`, `linkedin.com`, `devpost.com`, `world-cup-2026-analytics-xi.vercel.app`, `retainiq-thunderhacks-2026.vercel.app`, `runonrise.com`); a new host needs a reviewed change to the allowlist |
| **Runonrise link** | `url` is exactly `https://runonrise.com/` (owner, #14); its button reads "Visit Runonrise" and goes through the leave dialog |
| **RetainIQ link** | label exactly "Original deployment (sign-in only)" and a non-empty `linkNote`; no script or test ever signs in or requests anything past the status of the page |
| **Thumbnails** | only the five allowlisted ids; each has alt text and the credit "Team: Bytes of the Round Table"; one primary per entry at most; the source screenshot filenames ("Screenshot …") appear nowhere in the content, the generated files or the built HTML |
| **Puffy headings** | section titles are six words or fewer |
| **Production** | `placeholder` items are excluded from production builds and listed as build warnings |

---

## Person and first screen

| Field | Value | Source | Status |
|---|---|---|---|
| Name | Ellison Naz | design ([#9](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/9)); the resume says "Ellison James Naz" | final |
| Site title | Ellison Naz \| Portfolio | design (#9) | final |
| Role line (wall sign and plain view first screen) | Computer Science student at York University, Co-Founder and Lead Software Engineer at Runonrise (Since March 2026) | owner ([#19](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/19)) | final |
| Meta description (127 characters) | Ellison Naz: Computer Science student at York University, Co-Founder of Runonrise, PSB 2027 poster author and hackathon winner. | built from the approved role and proof lines ([#19](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/19)) | final |
| GitHub | https://github.com/ellitellicity-commits | resume, GitHub | final |
| LinkedIn | https://www.linkedin.com/in/ellison-james-naz-8a2762388/ | owner, 2026-12-12 (the resume's address 404s) | final |

### About intro (verbatim, owner, [#5](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/5))

> Hi, I'm Ellison, and welcome to my cozy little home. Come on in, take a look around, and make yourself comfortable. I love good food, meeting new people, and a great laugh, so if you've got a story or a joke, I'm all ears. I hope you enjoy your stay!

Appears on the wall sign's welcome note (2D house and 3D room), at the top of the plain view, and at the top of the nameplate index.

### Proof lines (owner, [#19](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/19))

Shown as one block on the plain view's first screen, under the role line. Exact wording; each ends with a closing bracket, none with a period.

1. GraphTCR-Mamba: accepted for poster presentation at the Pacific Symposium on Biocomputing (PSB 2027)
2. Gold Sponsor Challenge winner at ThunderHacks 2026, and Game Jam and CBN Note winner at ThunderHacks II 2026 (Project: RetainIQ, Team: Bytes of the Round Table)
3. Co-founded Runonrise, a B2B churn-prediction CRM used in a real client engagement (R.I.S.E CRM)

Line 3 matches the resume ("Co-founded a B2B churn-prediction CRM (Flask, React, scikit-learn, Groq API) used in a real client engagement."), so it is not softened.

---

## Projects (building blocks)

Four headline projects, four blocks (owner, [#20](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/20)): the three resume projects, with bullets verbatim from the resume, and PomodoroCritter, described only from its public repo. A project with a public repo names it in `repo` (Golazo26, V.A.U.L.T, PomodoroCritter); its card and its folder link to each other ([#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)). Ironhold and Quiltify are not blocks.

### 1. Golazo26 (block: cube, initial "G")
- **Subtitle:** Live World Cup 2026 Analytics Platform
- **Context:** Personal Project
- **Stickers:** Python, React · **Chips:** Three.js, XGBoost, Monte Carlo Simulation
- **Bullets:**
  - Architected and maintained a live World Cup 2026 analytics platform with scores, predictions, and a bracket simulator.
  - Engineered features from multi-season historical match data and trained an XGBoost win/draw/loss predictor achieving 46.2% accuracy, well above the 33% random baseline, using a date-based split to prevent lookahead leakage.
  - Built a Monte Carlo simulator projecting full-tournament outcomes across all 48 nations from 10,000 simulated brackets, wired to live match data during the actual 2026 FIFA World Cup.
- **Links:** Code https://github.com/ellitellicity-commits/Golazo26 · Demo https://world-cup-2026-analytics-xi.vercel.app (resume and repo homepage)

### 2. V.A.U.L.T. (block: brick, initial "V")
- **Subtitle:** AML Risk-Review Tool for Sports Betting (Synthetic Data)
- **Context:** ThunderHacks II 2026
- **Stickers:** Python, scikit-learn, JavaScript · **Chips:** FastAPI, SHAP, Ollama
- **Bullets:**
  - Built an AML risk queue scoring players 0 to 100, with SHAP reasons and evidence behind every flag.
  - Surfaced the numbers and patterns behind each score, including structuring near $10,000 and linked accounts.
  - Added voice input for case concerns beside each alert and a local Ollama fallback that runs offline.
- **Links:** Code https://github.com/ellitellicity-commits/V.A.U.L.T · Devpost https://devpost.com/software/olg-anti-money-laundering-ai-assistant-tool

### 3. FloodNet Jamaica (block: arch, initial "F")
- **Subtitle:** Satellite-Based Flood Monitoring System (Locally Hosted)
- **Context:** Bram-Hacks 2025
- **Stickers:** JavaScript · **Chips:** Leaflet, ESA Sentinel Imagery, NASA GPM
- **Bullets:**
  - Integrated ESA Sentinel-1 radar and Sentinel-2 optical imagery with NASA GPM rainfall data into a single interactive map, visualizing before/after flood conditions and precipitation intensity across Jamaica.
  - Built graceful fallback visualizations so the tool stays usable if a live satellite feed fails, delivering a working demo locally within the 24-hour Bram-Hacks 2025 competition window.
- **Links:** none (locally hosted; no public repo)

### 4. PomodoroCritter (block: triangle, initial "P")
- **Subtitle (repo description):** PomodoroCritter, a tiny pastel companion that levels up its mood with every focus session you complete.
- **Context:** null (the repo doesn't say; no label shown)
- **Stickers:** Java, JavaScript (the repo's languages; Java also goes on its folder) · **Chips:** HTML, CSS, Playwright
- **Bullets (verbatim from the repo README):**
  - A pastel Pomodoro companion. A small ninja critter reacts to your focus sessions, sleepy when idle, brightening as sessions complete, glowing once momentum builds!
  - Session count and mood reset each day, so you always start fresh.
  - Backend: Java, `com.sun.net.httpserver.HttpServer`, no external dependencies
- **Links:** Code https://github.com/ellitellicity-commits/PomodoroCritter
- **Source:** github (repo description, README and languages, read 2026-12-02)

The project title follows the resume ("V.A.U.L.T."); the GitHub folder shows the repo name ("V.A.U.L.T"); the photo caption is the owner's verbatim text.

---

## Skills (stickers)

Every skill on the resume, in its wording and grouping. "Used in" lists are derived from the folder stickers at build time, never typed by hand.

| Skill | Category (sticker fill) | Glyph | Placement |
|---|---|---|---|
| Python | lang | brace | folders |
| Java | lang | brace | folders (PomodoroCritter) |
| JavaScript | lang | brace | folders |
| RISC-V Assembly | lang | brace | laptop |
| MySQL | lang | cylinder | laptop |
| Flask | tool | gear | folders (Runonrise) |
| React | tool | gear | folders |
| Recharts | tool | gear | laptop |
| scikit-learn | tool | gear | folders |
| PyTorch | tool | gear | laptop |
| PyTorch Geometric | tool | gear | laptop |
| Groq API | tool | gear | folders (Runonrise) |
| Git | tool | gear | folder box side |
| GitHub | tool | gear | folder box side |
| CUDA | tool | gear | laptop |
| Graph Attention Networks | ml | graph | laptop |
| Graph-Mamba | ml | graph | folders (GraphTCR-Mamba-Manuscript) |
| TCR-Epitope Binding Prediction | ml | graph | folders (GraphTCR-Mamba-Manuscript) |
| Stanford CS224W | ml | graph | laptop |

### Folder stickers (confirmed, [#13](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/13); at most 4 per folder)

| Folder | Stickers |
|---|---|
| Runonrise (hero) | Flask, React, scikit-learn, Groq API |
| V.A.U.L.T | Python, JavaScript, scikit-learn |
| Golazo26 | Python, JavaScript, React, scikit-learn |
| GraphTCR-Mamba-Manuscript | Graph-Mamba, TCR-Epitope Binding Prediction |
| PomodoroCritter | Java, JavaScript |
| Folder box side | Git, GitHub |
| EECS-GeneralLabs, Quiltify, Ellisons-Old-Portfolio, Bug-Finder-Sheet, Ironhold, aws-clf-study-guide | none |

### Coursework and extras (the desk laptop)

Panel title: "Coursework and extras". The eight names alone, no line for any of them (owner, 2026-12-23: "Let's keep it simple for now, and only highlight the Coursework and Extras without any descriptions"): RISC-V Assembly, MySQL, Recharts, PyTorch, PyTorch Geometric, CUDA, Graph Attention Networks, Stanford CS224W. The button that stops them: "Pause" (`tape.pause`).

---

## Experience

### Runonrise hero folder (curated, [#3](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/3))

- **Title:** Runonrise (R.I.S.E CRM)
- **Role:** Co-Founder and Lead Software Engineer
- **Dates:** March 2026 to Present
- **Location:** Brampton, ON
- **Stickers:** Flask, React, scikit-learn, Groq API
- **Link (owner, [#14](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/14) closed):** https://runonrise.com/, a **"Visit Runonrise"** button on the hero folder's panel and a link in the plain view's Experience entry. It goes through the leave dialog ("Open the Runonrise website?"), then a new tab with `noopener,noreferrer`; never an iframe. Checked 2026-12-02: HTTP 200 (status only).
- **Tabs and papers** (verbatim; the tab name is the resume's own prefix, shown as "Backend: built a …"):
  - **Role:** Co-founded a B2B churn-prediction CRM (Flask, React, scikit-learn, Groq API) used in a real client engagement.
  - **Backend:** built a 0 to 100 Health engagement score (90 days of email, call, meeting and task activity, with trend) that drives the engagement-below-40% automation rule and returns null, not 0, when data is missing.
  - **Security:** tested a CSV-import PR against live Groq, found and patched a leak sending company names to the LLM as headers; 470 backend tests pass. Capped Listener at 30 calls per user per day.
  - **Frontend:** fixed a blank first-load Analytics page, led UI/UX, shipped a 75-second, 60 fps demo video.

The same content appears in the plain view's Experience section.

### Research Assistant (lives with the flasks)

- **Title:** Research Assistant
- **Organization:** Algoma University, GenTensor Lab (Supervisor: Dr. Ping Luo)
- **Location:** Brampton, ON
- **Dates:** May 2026 to Aug 2026
- **Bullets (verbatim):**
  - Diagnosed and resolved a data leakage bug that had inflated an earlier evaluation to 0.996 AUROC, restoring valid results, by auditing the full train/test split pipeline in Python for information leakage across TCR-epitope pairs.
  - Engineered a shared Python preprocessing pipeline with BertTCR and ESM-2 sequence embeddings, unifying data across three public benchmarks (IEDB, VDJdb, McPAS-TCR) spanning nearly two orders of magnitude in scale.
  - Co-developed GraphTCR-Mamba, a heterogeneous graph model for TCR-epitope binding prediction, achieving up to 0.993 AUROC and 0.992 AUPR across three independent benchmarks, by integrating sequence-similarity graphs and a Mamba state-space branch for global information propagation.

---

## Research (crocheted flasks)

Two flasks: the publication and the research assistant role. A third flask only if the owner adds an item.

### Publication (flask 1)
- **Status:** To Appear
- **Title:** GraphTCR-Mamba: Heterogeneous Graph Learning with Mamba for TCR-Epitope Binding Prediction
- **Authors:** Naz, E., Fan, A., Lin, W., Luo, P.
- **Venue (verbatim):** Accepted for poster presentation at the Pacific Symposium on Biocomputing (PSB 2027).
- **Link:** Manuscript repo https://github.com/ellitellicity-commits/GraphTCR-Mamba-Manuscript (public)

### Research Assistant, GenTensor Lab (flask 2)
See Experience above; the flask panel shows the same entry.

---

## Hackathon Projects (controller)

Section title "Hackathon Projects" (owner, 2026-12-12; was "Hackathons & game jam"). The resume wording of each result is unchanged.

Sources: the resume (event names and the prize wording, kept verbatim), the public repos (read 2026-12-02) and the public Devpost pages (confirmed 2026-12-02, [#25](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/25) closed). Nothing else is stated. The site uses **"ThunderHacks II 2026"**, as the resume and Devpost do; the two teammate repo READMEs say "ThunderHacks 2026" and are the ones that differ.

### Bram-Hacks 2025
- **Entry:** FloodNet Jamaica (the project block; see Projects). No prize on the resume.

### ThunderHacks 2026
- **Result (resume, verbatim):** Gold Sponsor Challenge Winner (Project: RetainIQ).
- **Entry: RetainIQ**
  - **Description (owner, exact):** The original (legacy) version of R.I.S.E CRM by Runonrise
  - **Link (owner, [#24](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/24) closed):** label **"Original deployment (sign-in only)"**, URL https://retainiq-thunderhacks-2026.vercel.app/
  - **Link note (panel and plain view, under the link):** The CRM behind the sign-in is not available.
  - **Why the label:** the sign-in page loads, but the CRM behind it is no longer accessible (the team moved on from it). The label and note say so, so nobody expects a working app.
  - **Leaving:** the leave-the-site rule, like every outbound link: the leave dialog first ("Open RetainIQ's original deployment?"), then a new tab with `noopener,noreferrer`; never an iframe. In the plain view it is an ordinary link with "(opens in new tab)" and the same note.
  - **Checked:** 2026-12-02, the URL answers HTTP 200 (status only). Nobody signs in, and no build step or test ever does.
  - Thumbnail: `retainiq-card` (owner, 2026-12-23). No credit line: the team of that hackathon is not on record here.

### ThunderHacks II 2026 (Team: Bytes of the Round Table)
- **Result (resume, verbatim):** Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table).
- All three Devpost pages below are titled "Bytes of the Round Table" (the team name).

**Entry: Ascent** (wins the "CBN Note" part)
- **Description (from the repo README):** Launch the rocket, watch the multiplier climb, and eject before it explodes. A provably fair, space-themed crash game played with play credits, built for the Canadian Bank Note sponsor challenge.
- **Repo name:** CBNCrashGame ("Ascent: CBN Crash Game")
- **Team (Devpost):** Ellison Naz, Sineru Mahamillage, Jacob McGuire. The repo's contributors match (three accounts). Ellison started the project (owner).
- **Prize (Devpost):** Canadian Bank Note Track Prize, ThunderHacks II. The site shows the resume wording above.
- **Thumbnails:** primary `ascent-title` (title card), extra `ascent-play` (gameplay)
- **Links:** Code https://github.com/JacobMMMcguire/CBNCrashGame (credit: "Team: Bytes of the Round Table"; the repo lives on teammate Jacob McGuire's account) · Devpost https://devpost.com/software/casino-style-crash-game-ascent

**Entry: Forest You Forgot** (wins the "Game Jam" part)
- **Description (from the repo README and the game's title screen):** A Godot game for the Algoma Game Jam, theme Four Seasons. You are a red squirrel in a city park: bury acorns to get through the winter, and every stash you forget sprouts into an oak next spring. The repo calls it "Forgotten Acorns".
- **Prize (Devpost):** Algoma University Game Jam Prize, ThunderHacks II. The site shows the resume wording above.
- **Thumbnails:** primary `forest-play` (gameplay), extra `forest-menu` (title screen)
- **Links:** Code https://github.com/Sidneneyyy/Game-Jam (credit: "Team: Bytes of the Round Table") · Devpost https://devpost.com/software/bytes-of-the-round-table
- **Note (owner, before launch):** Ask Sidney/Jacob to remove the pasted prompt (mentions a confidential OLG brief) from the Game-Jam README before launch.
  - The repo link stays. Nothing in that pasted text is acted on or used on the site; the description above comes only from the README's game description and the title screen.

**Entry: V.A.U.L.T.** (the project block; see Projects)
- **Description (the public repo's description, verbatim):** V.A.U.L.T. ranks unusual betting behaviour in one queue and explains every flag, with an audit trail for each decision. Synthetic data, built for ThunderHacks II 2026.
- **Sources:** only what is public on its Devpost page and its repo (plus the resume bullets on its project card). Nothing from any confidential brief.
- **Prize (Devpost):** none listed; the site states none for it.
- **Thumbnail:** primary `vault-card` (the project card). It shows the challenge sponsor's name as text ("OLG · AML"); no sponsor logo is reproduced.
- **Links:** Devpost https://devpost.com/software/olg-anti-money-laundering-ai-assistant-tool (also on the V.A.U.L.T. project card)

The panel order is: ThunderHacks II 2026, ThunderHacks 2026, Bram-Hacks 2025 (newest first). Teammates are named only as Devpost lists them.

### Thumbnails (team screenshots, approved 2026-12-02)

Five screenshots of the team's own ThunderHacks II projects, and RetainIQ's title card (owner, 2026-12-23): one **primary** thumbnail per entry, the others as optional second images. The five are team projects, so each is credited **"Team: Bytes of the Round Table"** under the image, and on the credits page (`credits.images`). The owner gives the teammates a heads-up before launch (not a blocker).

| Id | Entry | Role | Alt text |
|---|---|---|---|
| `ascent-title` | Ascent | primary | Ascent title card on a deep purple background: a "Crash game" tag, the title ASCENT, the lines "Ride it up. Cash out before it crashes.", a 24.70x multiplier box, and a red and white rocket trailing an orange arc past two casino chips. |
| `ascent-play` | Ascent | extra | Ascent gameplay: a shuttle-style rocket climbs through falling rain under a large 1.24x multiplier, beside a panel with a play-credit balance, the wager, recent launches and a yellow "Bet next launch" button. |
| `forest-play` | Forest You Forgot | primary | Forest You Forgot gameplay in pixel art: a red squirrel with acorns on a dirt path in an autumn park of orange trees, benches and lamps, a "Space" prompt above it, and a season bar with "Year 1" across the top. |
| `forest-menu` | Forest You Forgot | extra | Forest You Forgot title screen in pixel art: a park with trees, lamps and a fence around a brown menu panel reading "Bury acorns. Survive the year. Every stash you forget becomes a tree.", with Play, How to play, Settings and Quit, the keyboard controls, and a red squirrel on the panel's top edge. |
| `vault-card` | V.A.U.L.T. | primary | V.A.U.L.T. project card on navy: a magnifying glass over a small red and blue node graph, beside the text "OLG · AML" and "Anti-Money Laundering". |
| `retainiq-card` | RetainIQ | primary | RetainIQ title card on near-black: a green rounded tile with a white lightning bolt beside the name RetainIQ, and under it the line "Know who's leaving, before they leave." |

- **Uncropped, everywhere:** each image keeps its own aspect ratio (`object-fit: contain`, `width` and `height` set), on the panel, in the lightbox and in the plain view.
- **Panel:** the primary thumbnail sits with its entry; a second image follows it, smaller. Either opens full size in the gallery lightbox (Escape closes and returns focus). **Plain view:** the same images inline under each entry, with their alt text and credit; works with no JavaScript.
- **No visible caption** (the credit line is not a caption). If a caption is ever added it follows the caption rules: italic, never ending with a period.
- Processed by the build step in [ASSETS.md](ASSETS.md#hackathon-thumbnails-team-screenshots): renamed to the ids above, metadata stripped, compressed for the web. The original screenshots are never committed.

---

## Achievements (four trophies, verbatim)

| # | Trophy | Engraved label | Text |
|---|---|---|---|
| 1 | two-handled brass cup | ThunderHacks 2026 | ThunderHacks 2026: Gold Sponsor Challenge Winner (Project: RetainIQ). |
| 2 | brass lightning bolt on a walnut block | ThunderHacks II 2026 | ThunderHacks II 2026: Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table). |
| 3 | walnut plaque with a brass plate | York University | York University: Provost's Award (merit-based transfer scholarship). |
| 4 | medal on a small stand | Algoma University | Algoma University: Achievement Award for an 80%+ average across 30 credits (Fall/Winter 2025 to 2026). |

**Engravings** (`engraving`, owner-approved word for word 2026-12-04, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33); also in [docs/content-notes.md](docs/content-notes.md)). Shown on the trophies and as text in the Achievements panel and the plain view under "Engraved on the trophy":

| Trophy | Carving | Engraving (line by line; every line starts with a capital) |
|---|---|---|
| ThunderHacks 2026 (cup) | a raised lightning bolt on the bowl | ThunderHacks 2026 / Gold Sponsor Challenge Winner / Project: RetainIQ / Struck gold. |
| ThunderHacks II 2026 (bolt) | the trophy *is* a big tilted bolt: red enamel core, brass spark rays | ThunderHacks II 2026 / Game Jam and CBN Note Sponsor Challenge Winner / Team: Bytes of the Round Table / Lightning strikes twice. |
| York University (plaque) | a lion's head medallion on an antiqued field | York University / Provost's Award / Merit-based transfer scholarship / Presented to Ellison Naz / *In recognition of academic merit* (italic) |
| Algoma University (medal) | a Thunderbird silhouette on an antiqued field | Algoma University / Achievement Award / 80%+ average across 30 credits / Fall/Winter 2025 to 2026 / Earned one term at a time. |

---

## Education (desk papers, verbatim)

1. **York University Lassonde School of Engineering**: Bachelor of Science, Computer Science Honours. Expected Graduation: Spring/Fall 2029.
2. **Algoma University Brampton Campus**: Bachelor of Computer Science Honours, 2024 to 2026. Cumulative GPA: 3.70 / 4.00.

---

## Interests (desk papers, owner, [#4](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/4))

Exactly five, in this order, one per sheet. Nothing added.

1. Soccer
2. Volleyball
3. HCI
4. UI/UX Engineering
5. Hanging out with friends

---

## Photos (prints, owner, [#15](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/15))

Exactly five, from docs/content-notes.md. Captions in italics, never ending with a period. Since 2026-12-22 ([#94](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/94)) each photo also has a title and a story, the owner's own account: `title` and `story` in `content/photos.config.ts`, word for word in docs/content-notes.md.

| # | File | Visible caption | Alt text | Redaction |
|---|---|---|---|---|
| 1 | `Ellison_ThunderhacksII_1.JPG` (landscape 4:3) | none | Three people smiling with their arms around each other in a bright hall with brick walls. One holds a paper plate of food; another wears a purple ThunderHacks II T-shirt and points at the person in the middle. | **required**: lanyard badge, rect `x 0.645, y 0.740, w 0.040, h 0.110` |
| 2 | `Ellison_ThunderhacksII_2.jpg` (landscape, 1284 × 945) | Demoing V.A.U.L.T at ThunderHacks II, 2026 | A presenter holding a microphone points at a projected dashboard that lists flagged players, with alerts such as deposits kept just under the $10,000 reporting threshold. Two people stand to the right beside a colorful banner. | **required**: browser tab strip, address and bookmarks bars, polygon `(0.000, 0.070) (0.470, 0.108) (0.470, 0.192) (0.000, 0.158)` |
| 3 | `Ellison_OnThe_Beach.jpeg` (portrait 3:4) | At White Beach, Boracay Island, Philippines (Summer 2026) | Ellison smiling on a sandy beach, both hands resting on a bamboo stick, with shallow waves and a cloudy sky behind. | none |
| 4 | `Ellison_Bramhacks_2025.JPG` (portrait 2:3) | none | A photo-booth print from Bram-Hacks 2025: three people holding takeout food containers, one giving a thumbs-up, inside a frame with the Bram-Hacks 2025 logo and the event sponsors' logos. | none (sponsor logos stay) |
| 5 | `Ellison_ResearchAssistant_1.jpg` (landscape 4:3) | With Dr. Ping Luo (Left), Dr. Sheng Huang (Middle, visiting Algoma) and Ellison (Right) | Three people standing together in a seminar room in front of a screen showing a research slide: Dr. Ping Luo on the left, Dr. Sheng Huang in the middle and Ellison on the right. | none |

Held back (never in the repo, the build or this file's data): two photos named in docs/content-notes.md. The validator blocks their names.

---

### The framed photo (owner, 2026-12-23, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125))

`thunderhacks-win.jpg`, uncropped, on the wall above the bookcase; its own section, "Where it all began". The plaque is the owner's, word for word in docs/content-notes.md, and the build checks it. Nobody in the photo is named, in the alt text either.

## The Blueprint (owner, 2026-12-23, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125))

`content/blueprint.ts`: where each section is in the house, how the house was built, the title block and three pictures. The build checks that every place on it is a section (or LinkedIn) and that no section is left out.

---

## GitHub (folder box)

- **Account:** `ellitellicity-commits`
- **Featured, in order (after the hero):** V.A.U.L.T, Golazo26, GraphTCR-Mamba-Manuscript ([#6](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/6))
- **Hidden:** `ellitellicity-commits` (the profile README repo); `Portfolio-Forge`, this site's own (owner, 2026-12-23, [#125](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/125)): it hangs on the front door instead, and the blueprint's title block links to its code
- **Max folders:** 11 (the hero + 10 public repos as of 2026-12-23)
- **Coming soon (owner, 2026-12-04, [#33](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/33)):** Ironhold, Quiltify. Their folders show the handwritten note "COMING SOON!" instead of the README excerpt and file tree (see [DESIGN.md](DESIGN.md#folder-box-data-model-and-interaction)). The owner edits this list by hand.
- Repo names, descriptions, languages, README excerpts, folders and files come from GitHub at build time (see [ARCHITECTURE.md](ARCHITECTURE.md#folder-box-data-github)), never from this file.

---

## Contact (mailbox, from DESIGN.md)

- **Prompt:** Would you like to send a note to the owner of this lovely home? Short and sweet.
- **Fields:** Name, Email, Message (max 1,000 characters), plus a hidden honeypot
- **Button:** Seal & send
- **Success:** Your letter is in the mailbox. Ellison will reply by email.
- **Rate limited:** The mailbox is full for now. Try again in a few minutes.
- **What the mailbox says** (`ui['mail.*']`, [#100](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/100); lines approved by the owner 2026-12-23):
  (reworded 2026-12-23, after the owner's "it should be saying 'Want to send a letter'")
  - a box left empty or wrong, since 2026-12-23 (owner: "don't make it a default pop up, let's add our own textbox and letters that give it a spark"; wording approved by the owner the same day), a note under the box itself: "Knock knock! Who is this letter from?", "Psst! Which address should the reply go to?", "Whoops! Check this email address.", "Uh oh! The page is still blank."; Letty adds "So close! That address looks a little off. Could you check it for me?" when only the address is wrong
  - hello, once a visit: "Hi! I'm Letty, and I look after the mail. Want to send a letter to the owner of this house?" with the button "Write a letter"
  - as the letter opens: "Wonderful! Take your time. I'm all ears. Well, all envelope."; on a later visit to it: "You're back! Want to send another letter? Here's a fresh sheet."
  - something missing: "Hold on, I can't deliver this yet. Something is missing. Could you check it once more?"
  - not sent: "Oh no, your letter slipped right out of my slot! Every word is safe. Want to send it again?"; full: "Oof, I'm stuffed with letters! Could you try again in a few minutes?" (the approved messages stand on the letter itself)
  - sent: the approved success line above
- **Errors:** "Error:" followed by the problem, under the field

- **After an intro** (`ui['intro.again']`, worded by the owner 2026-12-23): "Play the intro again?", on the Runonrise folder and the four project blocks
- **What Pelari, Runonrise's mascot, says** (`ui['pelari.*']`, approved by the owner 2026-12-23): button "Pelari · Say hi"; "Hi, I'm Pelari! It means runner. I never met a hill I didn't like." / "At Runonrise we spot customers who are about to leave, before they go. So I have to be quick!" / "Ellison is a co-founder. I'm in charge of running up sails. Again? Again!"
- **What the flasks say** (`ui['flask.*']`, reworded 2026-12-23 so each has a voice of its own; approved by the owner 2026-12-23; facts from the resume and the paper only):
  - the paper flask (purple; it is thrilled with itself): "Eee, you picked me! I'm the paper flask, and guess what? I got accepted! I'm going to be a poster at PSB 2027!" / "Want to know my secret recipe? GraphTCR-Mamba! It predicts which immune cells grab onto which targets. Like finding the one key that fits. Click!" / "It took four authors to mix me, and Ellison is one of them! My manuscript is right there on the page. Go on, peek! I'll be here, fizzing!"
  - the research assistant flask (green; half asleep and dry): "Mmf. Five more minutes. Oh, hello. I'm the Research Assistant flask. I worked all summer at the GenTensor Lab." / "It started with a leak. Answers were dripping between training and test, so the scores looked far too good. Ellison followed the drip and sealed it." / "Then came three public benchmarks, one small, one enormous, all poured through the same pipeline. I got dizzy just watching." / "After that, we helped build GraphTCR-Mamba. The purple flask never stops talking about it. I do. Good night."

No email address or phone number is shown anywhere.

---

## UI copy (fixed strings, from DESIGN.md)

| Key | Text |
|---|---|
| `skipLink` | Skip to all sections (proposed for #40; owner to approve in the Step 3 PR) |
| `allSections` | All sections |
| `see3d` / `flatHouse` | See it in 3D / Flat house |
| `theme` | Lamplit / Daylight |
| `sound` | Sound on / Sound off |
| `roomSettings` (phones) | Room settings |
| `hintBox` | Click the toy box (or press Enter) |
| `tidyUp` / `putBack` | Tidy up / Put it back |
| `backToRoom` (phones) | Back to the room |
| `readNote` (phones) | Read the welcome note |
| `showNames` | Show names (owner, 2026-12-12, #50) |
| `label.toyboxClose` | Toy box · Close it (owner, 2026-12-12, #50) |
| `seeAll` | See all (a project block or folder opens its own card alone; owner, 2026-12-12, #50) |
| `label.welcomeNote` | Welcome note · Read it (the note on the wall; new 2026-12-12, #46, **for the owner's OK**) |
| `pinNote` | Pin the note back on the wall (keyboard only, shown when focused; new 2026-12-12, #46, **for the owner's OK**) |
| `carousel.prev` / `carousel.next` | Previous folder / Next folder (the carousel's arrows, their accessible names; new 2026-12-12, #50, **for the owner's OK**) |
| `label.desk` | Desk · Education, Interests and Coursework (the desk is one object, in both views; approved by the owner 2026-12-23) |
| `label.lightSwitch` | Light switch · Ceiling light (the 3D room's switch by the front door; new 2026-12-23, #101, **for the owner's OK**) |
| `lampOn`, `lampOnly`, `lampOff` | Too dark? Turn on the light / Turn on the light / Turn off the light (the 3D room; new 2026-12-23, #101, **for the owner's OK**) |
| `label.curtains` | Curtains · Change the light (the 3D room's curtains; new 2026-12-22, #101, **for the owner's OK**) |
| `photos.prev` / `photos.next` | Previous photo / Next photo (the photo pile's buttons; new 2026-12-12, **for the owner's OK**) |
| `plant.*` | The laptop's plant game ([#97](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/97); the methods are the owner's choice, the wording is new 2026-12-22; the plant's remarks, thanks, "Yuck" line and score column approved by the owner 2026-12-23, the rest **for the owner's OK**): "Planty Foods" (the owner's name for it), Health, Happiness, Play, Play again, Leave game (it was Stop until 2026-12-23; approved by the owner); "It's in the mood for {thing}", "Yuck, not now! It wants {thing}!", "Full bloom in {s} seconds!", "{s} seconds", "Best times", "No blooms yet", "Your best yet!"; and each method's word, button name and thing, and since 2026-12-23 what the plant adds to each wish ("It's in the mood for some milk. Shaken, not stirred.") and says when it gets it ("Too cool for soil!") (`content/site.ts`) |
| `photos.count` | Photo {n} of {total} (under the pile, read out as it changes; new 2026-12-12, **for the owner's OK**) |
| `sign` (loading) | Ellison's House, 1.3KM Away |
| `tv.title`, `tv.go` | Ellison's House / Let's go! (the main menu; the owner's words, 2026-12-23, #125) |
| `tv.leave`, `tv.bye`, `tv.byeHint`, `tv.on` | Leave / Thanks for stopping by! / You can close this tab now. / Turn the TV back on (new 2026-12-23, #125, **for the owner's OK**) |
| `label.tv`, `mainMenu` | TV · Main menu / Main menu (new 2026-12-23, #125, **for the owner's OK**) |
| `loading` / `loaded` | Loading / Loaded |
| `loadFailed` / `tryAgain` | The house didn't load. Here is everything as plain text. / Try again (proposed for #40; owner to approve in the Step 3 PR) |
| `smoother` | The flat house will run smoother here. |
| `leave.heading` | Leave the site? (the dialog's title for every destination; owner, 2026-12-10) |
| `leave.title.github` | Open Ellison's GitHub? (the destination line under the title) |
| `leave.title.linkedin` | Ride over to LinkedIn? |
| `leave.title.retainiq` | Open RetainIQ's original deployment? |
| `leave.title.runonrise` | Open the Runonrise website? |
| `visitRunonrise` | Visit Runonrise |
| `leave.body` | Opens in a new tab. The room will wait for you. |
| `leave.confirm` / `leave.stay` | Off we go! / Cancel (owner, 2026-12-10) |
| `newTabHint` (no JS) | (opens in new tab) |
| `coursework` | Coursework and extras |
| `thumbCredit` | Team: Bytes of the Round Table |
| `nameplate` | Index |
| `boxEngraving` | Ellison's Toys |
| `live.boxOpen` | Toy box open. {n} toys on the rug. |
| `live.allAway` | All toys put away. |
| `updated` | Updated {Month Year} |
| `github.comingSoon` | COMING SOON! |

Hover labels follow "Object · Section", e.g. "Building blocks · Projects", "Trophy shelf · Achievements", "Nameplate · All sections", "Laptop · Coursework and extras"; stickers "Python · used in 2 projects". The three badged objects: "Toy bridge · LinkedIn", "Folder box · GitHub", "Mailbox · Contact" (the mailbox is a contact form, so its label says Contact, never Gmail).

---

## Brand badges (owner, Step 1, [#26](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/26))

Two small official marks plus the owner's own envelope icon, all used unmodified (look and rules in [DESIGN.md](DESIGN.md#brand-badges-linkedin-github-mailbox), files in [ASSETS.md](ASSETS.md#brand-badges)). Each always sits beside text that names the destination, so color is never the only identifier and the image itself has `alt=""`.

| Key | Label (text beside it) | File | Official source (download from the company's brand page, unmodified) | Owner |
|---|---|---|---|---|
| `linkedin` | LinkedIn | `brand/linkedin-in.png` | https://brand.linkedin.com/in-logo | LinkedIn Corporation |
| `github` | GitHub | `brand/github-invertocat.svg` | https://brand.github.com/foundations/logo | GitHub, Inc. |
| `mailboxIcon` | Contact | `brand/envelope-mail.svg` | the owner's own icon (not a brand logo) | Ellison Naz |

- **Plain view and 2D house:** the same small badges: LinkedIn beside the LinkedIn link, GitHub beside the GitHub heading and link, the envelope icon beside the Contact heading.
- **Until a file is added** ([#27](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/27)), the build renders the text label alone; it never draws a substitute.
- LinkedIn and GitHub links follow the leave-the-site rule. The mailbox never leaves the site.
- No Gmail logo: the owner dropped it in [#27](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/27). The mailbox sends through Resend, so its label says Contact.

## Credits

`credits.sounds`, `credits.textures`, `credits.fonts`, `credits.libraries` and `credits.images` follow the log template in [ASSETS.md](ASSETS.md#sounds-log-template-for-the-credits-page). Fonts at launch: Bagel Fat One, Nunito, Fredoka, JetBrains Mono (all SIL OFL 1.1). The credits page also says that every 3D model and every 2D house render is original, modelled in Blender for this site. `credits.images` lists the five hackathon thumbnails, each credited "Team: Bytes of the Round Table" (screenshots of the team's own projects), and the credits page lists the two brand logos under "Logos" (from `badges`). The credits page carries the line: "LinkedIn and GitHub logos belong to their owners and are used unmodified to mark links to those services."

## Open placeholders

None. Resolved 2026-12-02: Runonrise link ([#14](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/14)), RetainIQ link ([#24](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/24)), Devpost facts ([#25](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/25)). The placeholder rules above stay, for any future missing item.

## Before launch (owner)

- Ask Sidney/Jacob to remove the pasted prompt (mentions a confidential OLG brief) from the Game-Jam README before launch.
- Give the teammates a heads-up that the five project screenshots appear as thumbnails, credited to the team (not a blocker).
