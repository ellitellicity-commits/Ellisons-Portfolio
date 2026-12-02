# Content: Portfolio Forge

The plan for the **one content file** that the 2D house, the plain view and the 3D room all read, and every approved item that goes in it. Stage 3 transcribes this page into `content/site.ts`.

Status: **Stage 2 proposal for owner review** ([#16](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/16)).

**Sources, and nothing else:** `content/Ellison_Naz_Resume_NEW.pdf` (read only, never committed; it holds a phone number and a personal email, neither of which appears here), [docs/content-notes.md](docs/content-notes.md) (owner-approved copy), public GitHub (`ellitellicity-commits`), and final UI copy in [DESIGN.md](DESIGN.md). Text marked "verbatim" is copied exactly. Nothing is invented: anything missing is a marked placeholder with its issue.

Markers used below:
- **`[PLACEHOLDER #n]`**: missing; the owner supplies it in issue #n. Never filled in by guessing.
- **`[PROPOSED #n]`**: drafted only from resume wording, waiting for owner approval in issue #n.
- Placeholder and proposed items show in development and preview builds, and are **left out of production builds** until resolved.

---

## The content file

### Format

- **One TypeScript module, `content/site.ts`**, exporting `site` with `satisfies SiteContent`. TypeScript gives types in the editor and lets the file carry comments like the Runonrise `TODO(owner)`.
- A **zod schema** (`src/content/schema.ts`) mirrors the types and runs in `scripts/validate-content.ts` before every build (`prebuild`). An invalid file fails the build with the rule and the field.
- Generated data sits beside it, never edited by hand: `src/generated/github.json` (folder box, from GitHub at build time), `src/generated/photos.json` (from the photo pipeline).
- The photo config (`content/photos.config.ts`) follows the `PhotoEntry` shape in docs/content-notes.md and is imported by `site.ts`.
- Copy is plain text. No HTML or markdown in strings; components add italics, links and lists.

### TypeScript types

```ts
type Status = 'final' | 'proposed' | 'placeholder';      // proposed/placeholder: left out of production
type Source = 'resume' | 'owner' | 'github' | 'design';  // where a fact comes from
type Url = `https://${string}`;

type Fact<T = string> = { value: T; source: Source; status?: Status; issue?: number };

type SiteContent = {
  meta: {
    siteTitle: 'Ellison Naz | Portfolio';
    description: Fact;                       // [PROPOSED #19]
    githubLogin: 'ellitellicity-commits';
  };
  person: {
    name: 'Ellison Naz';
    roleLine: Fact;                          // wall sign + plain view; [PROPOSED #19]
    aboutIntro: Fact;                        // verbatim, owner (#5)
    proofLines: Fact[];                      // exactly 3; [PROPOSED #19]
    links: { github: Url; linkedin: Url };
  };
  projects: Project[];                       // building blocks, in order
  skills: Skill[];
  experience: { hero: HeroFolderContent; research: ResearchRole[] };
  research: Publication[];
  hackathons: Hackathon[];
  achievements: Achievement[];               // exactly 4
  education: Education[];
  interests: [string, string, string, string, string];   // exactly 5, in order
  photos: PhotoEntry[];                      // exactly 5, from photos.config.ts
  github: { featured: string[]; hidden: string[]; maxFolders: 12; folderStickers: Record<string, SkillId[]> };
  contact: { prompt: string; fields: { name: string; email: string; message: string }; maxMessage: 1000 };
  ui: Record<string, string>;                // every fixed UI string (see "UI copy")
  credits: { sounds: CreditRow[]; textures: CreditRow[]; fonts: CreditRow[]; libraries: CreditRow[] };
};

type Project = {
  id: string; title: string; subtitle: string; context: string;   // e.g. "ThunderHacks II 2026"
  blockShape: 'cube' | 'brick' | 'arch' | 'triangle' | 'cylinder';
  initial: string;                           // engraved on the block
  stickers: SkillId[];                       // resume skills in the project's stack line, ≤ 4
  chips: string[];                           // the rest of the stack line
  bullets: string[];                         // verbatim, 2 or 3
  links: { label: 'Code' | 'Demo'; url: Url }[];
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
  url: null;                                 // TODO(owner): public Runonrise link, none yet. Do not invent one. (#14)
  tabs: { name: 'Role' | 'Backend' | 'Security' | 'Frontend'; papers: string[] }[];
};

type ResearchRole = { title: string; org: string; supervisor: string; location: string; dates: string; bullets: string[] };
type Publication = { title: string; authors: string; status: string; venue: string; links: { label: string; url: Url }[] };
type Hackathon = { event: string; project: string | null; result: string | null; status?: Status; issue?: number };
type Achievement = { id: string; text: string; trophy: 'cup' | 'star' | 'plaque' | 'medal'; label: string };
type Education = { school: string; degree: string; dates: string; gpa?: string };
type CreditRow = { name: string; files: string; sourceUrl: Url; license: string; author: string; changes: string; added: string };
```

### Validation rules (fail the build)

| Rule | Check |
|---|---|
| **Alt text required** | every photo and every content image has a non-empty `alt` (at least 10 characters) |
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
| **Links** | `https://` only; host on an allowlist (`github.com`, `linkedin.com`, `world-cup-2026-analytics-xi.vercel.app`); a new host needs a reviewed change to the allowlist |
| **Runonrise link** | `url` stays `null` until #14 is resolved; no outbound link or "Visit" button while null |
| **Puffy headings** | section titles are six words or fewer |
| **Production** | `proposed` and `placeholder` items are excluded from production builds and listed as build warnings |

---

## Person and first screen

| Field | Value | Source | Status |
|---|---|---|---|
| Name | Ellison Naz | design ([#9](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/9)); the resume says "Ellison James Naz" | final |
| Site title | Ellison Naz \| Portfolio | design (#9) | final |
| Role line (wall sign, plain view) | Computer Science student at York University, and Co-Founder and Lead Software Engineer at Runonrise | built from resume wording | **[PROPOSED #19](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/19)** |
| Meta description | Ellison Naz: Computer Science student at York University, co-founder of Runonrise, and ML researcher. Projects, research, hackathons and contact. | built from resume wording | **[PROPOSED #19](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/19)** |
| GitHub | https://github.com/ellitellicity-commits | resume, GitHub | final |
| LinkedIn | https://linkedin.com/in/ellison-naz-8a2762388 | resume | final |

### About intro (verbatim, owner, [#5](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/5))

> Hi, I'm Ellison, and welcome to my cozy little home. Come on in, take a look around, and make yourself comfortable. I love good food, meeting new people, and a great laugh, so if you've got a story or a joke, I'm all ears. I hope you enjoy your stay!

Appears on the wall sign's welcome note (2D house and 3D room), at the top of the plain view, and at the top of the nameplate index.

### Proof lines (three, plain view first screen) **[PROPOSED #19](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/19)**

1. GraphTCR-Mamba: accepted for poster presentation at the Pacific Symposium on Biocomputing (PSB 2027)
2. Sponsor challenge winner at ThunderHacks 2026 and ThunderHacks II 2026
3. Co-founded Runonrise (R.I.S.E CRM), a B2B churn-prediction CRM used in a real client engagement

---

## Projects (building blocks)

Three projects are on the resume, so there are three blocks. DESIGN.md allows 4 to 6; more only if the owner picks them in **[#20](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/20)** (placeholder: `[PLACEHOLDER #20] additional blocks`). Bullets verbatim from the resume.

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
- **Links:** Code https://github.com/ellitellicity-commits/V.A.U.L.T

### 3. FloodNet Jamaica (block: arch, initial "F")
- **Subtitle:** Satellite-Based Flood Monitoring System (Locally Hosted)
- **Context:** Bram-Hacks 2025
- **Stickers:** JavaScript · **Chips:** Leaflet, ESA Sentinel Imagery, NASA GPM
- **Bullets:**
  - Integrated ESA Sentinel-1 radar and Sentinel-2 optical imagery with NASA GPM rainfall data into a single interactive map, visualizing before/after flood conditions and precipitation intensity across Jamaica.
  - Built graceful fallback visualizations so the tool stays usable if a live satellite feed fails, delivering a working demo locally within the 24-hour Bram-Hacks 2025 competition window.
- **Links:** none (locally hosted; no public repo)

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
| Portfolio-Forge | JavaScript (revisit when the new build lands; it will be TypeScript) |
| Folder box side | Git, GitHub |
| EECS-GeneralLabs, Quiltify, Ellisons-Old-Portfolio, Bug-Finder-Sheet, Ironhold, aws-clf-study-guide | none |

### Coursework and extras (the desk laptop)

Panel title: "Coursework and extras". One line each, resume facts only.

| Sticker | Note |
|---|---|
| RISC-V Assembly | Listed under Languages & Databases on the resume |
| MySQL | JOINs, Subqueries, Normalization |
| CUDA | Listed under Frameworks & Tools on the resume |
| Stanford CS224W | Listed under ML & Research on the resume |
| PyTorch | Listed under Frameworks & Tools on the resume |
| PyTorch Geometric | Listed under Frameworks & Tools on the resume |
| Graph Attention Networks | Listed under ML & Research on the resume |
| Recharts | Listed under Frameworks & Tools on the resume |

(The resume gives detail only for MySQL. The other notes say where the skill is listed rather than invent context. The owner can add a line per skill later.)

---

## Experience

### Runonrise hero folder (curated, [#3](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/3))

- **Title:** Runonrise (R.I.S.E CRM)
- **Role:** Co-Founder and Lead Software Engineer
- **Dates:** March 2026 to Present
- **Location:** Brampton, ON
- **Stickers:** Flask, React, scikit-learn, Groq API
- **Link:** `null`, `TODO(owner): public Runonrise link, none yet. Do not invent one.` **[PLACEHOLDER #14](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/14)**. No outbound link or "Visit" button while null.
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

## Hackathons and game jam (controller)

| Event | Project | Result (verbatim) | Status |
|---|---|---|---|
| Bram-Hacks 2025 | FloodNet Jamaica | none on the resume | final |
| ThunderHacks 2026 | RetainIQ | Gold Sponsor Challenge Winner (Project: RetainIQ). | final; RetainIQ description and link **[PLACEHOLDER #20](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/20)** |
| ThunderHacks II 2026 | V.A.U.L.T. | none stated for this project | final |
| ThunderHacks II 2026 (game jam) | **[PLACEHOLDER #20](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/20)**: the game jam entry is not named on the resume | Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table). | result final, entry placeholder |

The site never states which project won the ThunderHacks II challenge until the owner says so.

---

## Achievements (four trophies, verbatim)

| # | Trophy | Engraved label | Text |
|---|---|---|---|
| 1 | two-handled brass cup | ThunderHacks 2026 | ThunderHacks 2026: Gold Sponsor Challenge Winner (Project: RetainIQ). |
| 2 | brass star on a walnut block | ThunderHacks II 2026 | ThunderHacks II 2026: Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table). |
| 3 | walnut plaque with a brass plate | York University | York University: Provost's Award (merit-based transfer scholarship). |
| 4 | medal on a small stand | Algoma University | Algoma University: Achievement Award for an 80%+ average across 30 credits (Fall/Winter 2025 to 2026). |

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

Exactly five, from docs/content-notes.md. Captions in italics, never ending with a period; only three have one.

| # | File | Visible caption | Alt text | Redaction |
|---|---|---|---|---|
| 1 | `Ellison_ThunderhacksII_1.JPG` (landscape 4:3) | none | Three people smiling with their arms around each other in a bright hall with brick walls. One holds a paper plate of food; another wears a purple ThunderHacks II T-shirt and points at the person in the middle. | **required**: lanyard badge, rect `x 0.645, y 0.740, w 0.040, h 0.110` |
| 2 | `Ellison_ThunderhacksII_2.jpg` (landscape, 1284 × 945) | Demoing V.A.U.L.T at ThunderHacks II, 2026 | A presenter holding a microphone points at a projected dashboard that lists flagged players, with alerts such as deposits kept just under the $10,000 reporting threshold. Two people stand to the right beside a colorful banner. | **required**: browser tab strip, address and bookmarks bars, polygon `(0.000, 0.070) (0.470, 0.108) (0.470, 0.192) (0.000, 0.158)` |
| 3 | `Ellison_OnThe_Beach.jpeg` (portrait 3:4) | At White Beach, Boracay Island, Philippines (Summer 2026) | Ellison smiling on a sandy beach, both hands resting on a bamboo stick, with shallow waves and a cloudy sky behind. | none |
| 4 | `Ellison_Bramhacks_2025.JPG` (portrait 2:3) | none | A photo-booth print from Bram-Hacks 2025: three people holding takeout food containers, one giving a thumbs-up, inside a frame with the Bram-Hacks 2025 logo and the event sponsors' logos. | none (sponsor logos stay) |
| 5 | `Ellison_ResearchAssistant_1.jpg` (landscape 4:3) | With Dr. Ping Luo (Left), Dr. Sheng Huang (Middle, visiting Algoma) and Ellison (Right) | Three people standing together in a seminar room in front of a screen showing a research slide: Dr. Ping Luo on the left, Dr. Sheng Huang in the middle and Ellison on the right. | none |

Held back (never in the repo, the build or this file's data): two photos named in docs/content-notes.md. The validator blocks their names.

---

## GitHub (folder box)

- **Account:** `ellitellicity-commits`
- **Featured, in order (after the hero):** V.A.U.L.T, Golazo26, GraphTCR-Mamba-Manuscript ([#6](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/6))
- **Hidden:** `ellitellicity-commits` (the profile README repo)
- **Max folders:** 12 (the hero + 11 public repos as of 2026-12-02)
- Repo names, descriptions, languages, README excerpts, folders and files come from GitHub at build time (see [ARCHITECTURE.md](ARCHITECTURE.md#folder-box-data-github)), never from this file.

---

## Contact (mailbox, from DESIGN.md)

- **Prompt:** Would you like to send a note to the owner of this lovely home? Short and sweet.
- **Fields:** Name, Email, Message (max 1,000 characters), plus a hidden honeypot
- **Button:** Seal & send
- **Success:** Your letter is in the mailbox. Ellison will reply by email.
- **Rate limited:** The mailbox is full for now. Try again in a few minutes.
- **Errors:** "Error:" followed by the problem, under the field

No email address or phone number is shown anywhere.

---

## UI copy (fixed strings, from DESIGN.md)

| Key | Text |
|---|---|
| `skipLink` | Skip to plain view |
| `toggle.toPlain` / `toggle.toHouse` | Plain view / Back to the house |
| `allSections` | All sections |
| `see3d` / `flatHouse` | See it in 3D / Flat house |
| `theme` | Lamplit / Daylight |
| `sound` | Sound on / Sound off |
| `roomSettings` (phones) | Room settings |
| `visitHouse` | Visit the house |
| `visitAnyway` (weak devices) | Visit the house anyway |
| `hintBox` | Click the toy box (or press Enter) |
| `tidyUp` / `putBack` | Tidy up / Put it back |
| `backToRoom` (phones) | Back to the room |
| `readNote` (phones) | Read the welcome note |
| `sign` (loading) | Ellison's House, 1.3KM Away |
| `loading` / `loaded` | Loading / Loaded |
| `loadFailed` | The house didn't load. Plain view has everything. |
| `smoother` | The flat house will run smoother here. |
| `leave.title.github` | Open Ellison's GitHub? |
| `leave.title.linkedin` | Ride over to LinkedIn? |
| `leave.body` | Opens in a new tab. The room will wait for you. |
| `leave.confirm` / `leave.stay` | Open in new tab / Stay here |
| `newTabHint` (no JS) | (opens in new tab) |
| `coursework` | Coursework and extras |
| `nameplate` | Index |
| `boxEngraving` | ELLISON'S TOYS |
| `live.boxOpen` | Toy box open. {n} toys on the rug. |
| `live.allAway` | All toys put away. |
| `updated` | Updated {Month Year} |

Hover labels follow "Object · Section", e.g. "Building blocks · Projects", "Trophy shelf · Achievements", "Nameplate · All sections", "Laptop · Coursework and extras"; stickers "Python · used in 2 projects".

---

## Credits

`credits.sounds`, `credits.textures`, `credits.fonts` and `credits.libraries` follow the log template in [ASSETS.md](ASSETS.md#sounds-log-template-for-the-credits-page). Fonts at launch: Bagel Fat One, Nunito, Fredoka, JetBrains Mono (all SIL OFL 1.1). The credits page also says that every 3D model and every 2D house render is original, modelled in Blender for this site.

## Open placeholders

| What | Issue |
|---|---|
| Runonrise public link | [#14](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/14) |
| Role line, meta description, three proof lines | [#19](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/19) |
| Extra project blocks, the game jam entry, RetainIQ details | [#20](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/20) |
