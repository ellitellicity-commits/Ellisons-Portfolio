// THE content file. The plain view, the 2D house and the 3D room all read this, and nothing else.
// Transcribed from CONTENT.md (Stage 2, owner-approved). Facts come only from the resume, public
// GitHub and owner-approved copy. Text marked "verbatim" in CONTENT.md is copied exactly.
// scripts/validate-content.ts checks this file before every build.
import type { SiteContent } from '../src/content/types';
import { soundCredits } from './sound-credits';
import { textureCredits } from './texture-credits';
import { blueprint } from './blueprint';
import { framedPhoto, photos } from './photos.config';
import { thumbnails } from './thumbnails.config';

const TEAM = 'Team: Bytes of the Round Table';

const siteData = {
  meta: {
    siteTitle: 'Ellison Naz | Portfolio',
    description: {
      value:
        'Ellison Naz: Computer Science student at York University, Co-Founder of Runonrise, PSB 2027 poster author and hackathon winner.',
      source: 'owner',
      issue: 19,
    },
    githubLogin: 'ellitellicity-commits',
  },

  person: {
    name: 'Ellison Naz',
    roleLine: {
      value:
        'Computer Science student at York University, Co-Founder and Lead Software Engineer at Runonrise (Since March 2026)',
      source: 'owner',
      issue: 19,
    },
    aboutIntro: {
      value:
        "Hi, I'm Ellison, and welcome to my cozy little home. Come on in, take a look around, and make yourself comfortable. I love good food, meeting new people, and a great laugh, so if you've got a story or a joke, I'm all ears. I hope you enjoy your stay!",
      source: 'owner',
      issue: 5,
    },
    proofLines: [
      {
        value:
          'GraphTCR-Mamba: accepted for poster presentation at the Pacific Symposium on Biocomputing (PSB 2027)',
        source: 'owner',
        issue: 19,
      },
      {
        value:
          'Gold Sponsor Challenge winner at ThunderHacks 2026, and Game Jam and CBN Note winner at ThunderHacks II 2026 (Project: RetainIQ, Team: Bytes of the Round Table)',
        source: 'owner',
        issue: 19,
      },
      {
        value:
          'Co-founded Runonrise, a B2B churn-prediction CRM used in a real client engagement (R.I.S.E CRM)',
        source: 'owner',
        issue: 19,
      },
    ],
    links: {
      github: 'https://github.com/ellitellicity-commits',
      linkedin: 'https://www.linkedin.com/in/ellison-james-naz-8a2762388/', // owner, 2026-12-12: the old address 404s
    },
  },

  // Plain view section order (DESIGN.md, Layout, Plain view).
  sections: [
    { id: 'projects', title: 'Projects' },
    { id: 'skills', title: 'Skills' },
    { id: 'experience', title: 'Experience' },
    { id: 'research', title: 'Research' },
    { id: 'hackathons', title: 'Hackathon Projects' }, // owner, 2026-12-12
    { id: 'achievements', title: 'Achievements' },
    { id: 'education', title: 'Education' },
    { id: 'photos', title: 'Photos' },
    { id: 'beginning', title: 'Where it all began' }, // the framed photo (#125)
    { id: 'github', title: 'GitHub' },
    { id: 'contact', title: 'Contact' },
    { id: 'interests', title: 'Interests' },
    { id: 'blueprint', title: 'The Blueprint' }, // the Portfolio Forge folder on the door (#125)
  ],

  projects: [
    {
      id: 'golazo26',
      title: 'Golazo26',
      subtitle: 'Live World Cup 2026 Analytics Platform',
      context: 'Personal Project',
      blockShape: 'cube',
      initial: 'G',
      repo: 'Golazo26',
      stickers: ['python', 'react'],
      chips: ['Three.js', 'XGBoost', 'Monte Carlo Simulation'],
      bullets: [
        'Architected and maintained a live World Cup 2026 analytics platform with scores, predictions, and a bracket simulator.',
        'Engineered features from multi-season historical match data and trained an XGBoost win/draw/loss predictor achieving 46.2% accuracy, well above the 33% random baseline, using a date-based split to prevent lookahead leakage.',
        'Built a Monte Carlo simulator projecting full-tournament outcomes across all 48 nations from 10,000 simulated brackets, wired to live match data during the actual 2026 FIFA World Cup.',
      ],
      links: [
        { label: 'Code', url: 'https://github.com/ellitellicity-commits/Golazo26' },
        { label: 'Demo', url: 'https://world-cup-2026-analytics-xi.vercel.app' },
      ],
      source: 'resume',
    },
    {
      id: 'vault',
      title: 'V.A.U.L.T.',
      subtitle: 'AML Risk-Review Tool for Sports Betting (Synthetic Data)',
      context: 'ThunderHacks II 2026',
      blockShape: 'brick',
      initial: 'V',
      repo: 'V.A.U.L.T',
      stickers: ['python', 'scikit-learn', 'javascript'],
      chips: ['FastAPI', 'SHAP', 'Ollama'],
      bullets: [
        'Built an AML risk queue scoring players 0 to 100, with SHAP reasons and evidence behind every flag.',
        'Surfaced the numbers and patterns behind each score, including structuring near $10,000 and linked accounts.',
        'Added voice input for case concerns beside each alert and a local Ollama fallback that runs offline.',
      ],
      links: [
        { label: 'Code', url: 'https://github.com/ellitellicity-commits/V.A.U.L.T' },
        { label: 'Devpost', url: 'https://devpost.com/software/olg-anti-money-laundering-ai-assistant-tool' },
      ],
      source: 'resume',
    },
    {
      id: 'floodnet',
      title: 'FloodNet Jamaica',
      subtitle: 'Satellite-Based Flood Monitoring System (Locally Hosted)',
      context: 'Bram-Hacks 2025',
      blockShape: 'arch',
      initial: 'F',
      stickers: ['javascript'],
      chips: ['Leaflet', 'ESA Sentinel Imagery', 'NASA GPM'],
      bullets: [
        'Integrated ESA Sentinel-1 radar and Sentinel-2 optical imagery with NASA GPM rainfall data into a single interactive map, visualizing before/after flood conditions and precipitation intensity across Jamaica.',
        'Built graceful fallback visualizations so the tool stays usable if a live satellite feed fails, delivering a working demo locally within the 24-hour Bram-Hacks 2025 competition window.',
      ],
      links: [],
      source: 'resume',
    },
    {
      id: 'pomodorocritter',
      title: 'PomodoroCritter',
      subtitle:
        'PomodoroCritter, a tiny pastel companion that levels up its mood with every focus session you complete.',
      context: null,
      blockShape: 'triangle',
      initial: 'P',
      repo: 'PomodoroCritter',
      stickers: ['java', 'javascript'],
      chips: ['HTML', 'CSS', 'Playwright'],
      bullets: [
        'A pastel Pomodoro companion. A small ninja critter reacts to your focus sessions, sleepy when idle, brightening as sessions complete, glowing once momentum builds!',
        'Session count and mood reset each day, so you always start fresh.',
        'Backend: Java, com.sun.net.httpserver.HttpServer, no external dependencies',
      ],
      links: [{ label: 'Code', url: 'https://github.com/ellitellicity-commits/PomodoroCritter' }],
      source: 'github',
    },
  ],

  // Every skill on the resume, in its wording (CONTENT.md, Skills). The laptop's eight stand alone, with no
  // line of their own (owner, 2026-12-23: "only highlight the Coursework and Extras without any descriptions").
  skills: [
    { id: 'python', label: 'Python', category: 'lang', glyph: 'brace', placement: 'folders', note: null },
    { id: 'java', label: 'Java', category: 'lang', glyph: 'brace', placement: 'folders', note: null },
    { id: 'javascript', label: 'JavaScript', category: 'lang', glyph: 'brace', placement: 'folders', note: null },
    { id: 'risc-v', label: 'RISC-V Assembly', category: 'lang', glyph: 'brace', placement: 'laptop', note: null },
    { id: 'mysql', label: 'MySQL', category: 'lang', glyph: 'cylinder', placement: 'laptop', note: null },
    { id: 'flask', label: 'Flask', category: 'tool', glyph: 'gear', placement: 'folders', note: null },
    { id: 'react', label: 'React', category: 'tool', glyph: 'gear', placement: 'folders', note: null },
    { id: 'recharts', label: 'Recharts', category: 'tool', glyph: 'gear', placement: 'laptop', note: null },
    { id: 'scikit-learn', label: 'scikit-learn', category: 'tool', glyph: 'gear', placement: 'folders', note: null },
    { id: 'pytorch', label: 'PyTorch', category: 'tool', glyph: 'gear', placement: 'laptop', note: null },
    { id: 'pytorch-geometric', label: 'PyTorch Geometric', category: 'tool', glyph: 'gear', placement: 'laptop', note: null },
    { id: 'groq-api', label: 'Groq API', category: 'tool', glyph: 'gear', placement: 'folders', note: null },
    { id: 'git', label: 'Git', category: 'tool', glyph: 'gear', placement: 'folderBox', note: null },
    { id: 'github', label: 'GitHub', category: 'tool', glyph: 'gear', placement: 'folderBox', note: null },
    { id: 'cuda', label: 'CUDA', category: 'tool', glyph: 'gear', placement: 'laptop', note: null },
    { id: 'gat', label: 'Graph Attention Networks', category: 'ml', glyph: 'graph', placement: 'laptop', note: null },
    { id: 'graph-mamba', label: 'Graph-Mamba', category: 'ml', glyph: 'graph', placement: 'folders', note: null },
    { id: 'tcr-epitope', label: 'TCR-Epitope Binding Prediction', category: 'ml', glyph: 'graph', placement: 'folders', note: null },
    { id: 'cs224w', label: 'Stanford CS224W', category: 'ml', glyph: 'graph', placement: 'laptop', note: null },
  ],

  experience: {
    hero: {
      title: 'Runonrise (R.I.S.E CRM)',
      role: 'Co-Founder and Lead Software Engineer',
      dates: 'March 2026 to Present',
      location: 'Brampton, ON',
      stickers: ['flask', 'react', 'scikit-learn', 'groq-api'],
      url: 'https://runonrise.com/',
      tabs: [
        {
          name: 'Role',
          papers: [
            'Co-founded a B2B churn-prediction CRM (Flask, React, scikit-learn, Groq API) used in a real client engagement.',
          ],
        },
        {
          name: 'Backend',
          papers: [
            'built a 0 to 100 Health engagement score (90 days of email, call, meeting and task activity, with trend) that drives the engagement-below-40% automation rule and returns null, not 0, when data is missing.',
          ],
        },
        {
          name: 'Security',
          papers: [
            'tested a CSV-import PR against live Groq, found and patched a leak sending company names to the LLM as headers; 470 backend tests pass. Capped Listener at 30 calls per user per day.',
          ],
        },
        {
          name: 'Frontend',
          papers: ['fixed a blank first-load Analytics page, led UI/UX, shipped a 75-second, 60 fps demo video.'],
        },
      ],
    },
    research: [
      {
        title: 'Research Assistant',
        org: 'Algoma University, GenTensor Lab',
        supervisor: 'Dr. Ping Luo',
        location: 'Brampton, ON',
        dates: 'May 2026 to Aug 2026',
        bullets: [
          'Diagnosed and resolved a data leakage bug that had inflated an earlier evaluation to 0.996 AUROC, restoring valid results, by auditing the full train/test split pipeline in Python for information leakage across TCR-epitope pairs.',
          'Engineered a shared Python preprocessing pipeline with BertTCR and ESM-2 sequence embeddings, unifying data across three public benchmarks (IEDB, VDJdb, McPAS-TCR) spanning nearly two orders of magnitude in scale.',
          'Co-developed GraphTCR-Mamba, a heterogeneous graph model for TCR-epitope binding prediction, achieving up to 0.993 AUROC and 0.992 AUPR across three independent benchmarks, by integrating sequence-similarity graphs and a Mamba state-space branch for global information propagation.',
        ],
      },
    ],
  },

  research: [
    {
      status: 'To Appear',
      title: 'GraphTCR-Mamba: Heterogeneous Graph Learning with Mamba for TCR-Epitope Binding Prediction',
      authors: 'Naz, E., Fan, A., Lin, W., Luo, P.',
      venue: 'Accepted for poster presentation at the Pacific Symposium on Biocomputing (PSB 2027).',
      links: [{ label: 'Manuscript repo', url: 'https://github.com/ellitellicity-commits/GraphTCR-Mamba-Manuscript' }],
    },
  ],

  // Newest first (CONTENT.md, Hackathons).
  hackathons: [
    {
      event: 'ThunderHacks II 2026',
      team: 'Bytes of the Round Table',
      result: 'Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table).',
      entries: [
        {
          id: 'ascent',
          title: 'Ascent',
          description:
            'Launch the rocket, watch the multiplier climb, and eject before it explodes. A provably fair, space-themed crash game played with play credits, built for the Canadian Bank Note sponsor challenge.',
          part: 'CBN Note',
          team: ['Ellison Naz', 'Sineru Mahamillage', 'Jacob McGuire'],
          links: [
            { label: 'Code', url: 'https://github.com/JacobMMMcguire/CBNCrashGame', credit: TEAM },
            { label: 'Devpost', url: 'https://devpost.com/software/casino-style-crash-game-ascent' },
          ],
          thumbnails: { primary: 'ascent-title', extra: ['ascent-play'] },
          source: ['github', 'devpost'],
        },
        {
          id: 'forest-you-forgot',
          title: 'Forest You Forgot',
          description:
            'A Godot game for the Algoma Game Jam, theme Four Seasons. You are a red squirrel in a city park: bury acorns to get through the winter, and every stash you forget sprouts into an oak next spring. The repo calls it "Forgotten Acorns".',
          part: 'Game Jam',
          team: null,
          links: [
            { label: 'Code', url: 'https://github.com/Sidneneyyy/Game-Jam', credit: TEAM },
            { label: 'Devpost', url: 'https://devpost.com/software/bytes-of-the-round-table' },
          ],
          thumbnails: { primary: 'forest-play', extra: ['forest-menu'] },
          source: ['github', 'devpost'],
        },
        {
          id: 'vault-entry',
          title: 'V.A.U.L.T.',
          description:
            'V.A.U.L.T. ranks unusual betting behaviour in one queue and explains every flag, with an audit trail for each decision. Synthetic data, built for ThunderHacks II 2026.',
          part: null,
          team: null,
          projectId: 'vault',
          links: [{ label: 'Devpost', url: 'https://devpost.com/software/olg-anti-money-laundering-ai-assistant-tool' }],
          thumbnails: { primary: 'vault-card', extra: [] },
          source: ['github', 'devpost'],
        },
      ],
    },
    {
      event: 'ThunderHacks 2026',
      team: null,
      result: 'Gold Sponsor Challenge Winner (Project: RetainIQ).',
      entries: [
        {
          id: 'retainiq',
          title: 'RetainIQ',
          description: 'The original (legacy) version of R.I.S.E CRM by Runonrise',
          part: null,
          team: null,
          links: [
            {
              // Labelled "sign-in only": the sign-in page loads, but the CRM behind it is no longer
              // accessible (#24). No script or test ever signs in.
              label: 'Original deployment (sign-in only)',
              url: 'https://retainiq-thunderhacks-2026.vercel.app/',
            },
          ],
          linkNote: 'The CRM behind the sign-in is not available.',
          thumbnails: { primary: 'retainiq-card', extra: [] }, // (owner, 2026-12-23)
          source: ['owner'],
        },
      ],
    },
    {
      event: 'Bram-Hacks 2025',
      team: null,
      result: null,
      entries: [
        {
          id: 'floodnet-entry',
          title: 'FloodNet Jamaica',
          description: 'Satellite-Based Flood Monitoring System (Locally Hosted)',
          part: null,
          team: null,
          projectId: 'floodnet',
          links: [],
          source: ['resume'],
        },
      ],
    },
  ],

  // `text` is verbatim from the resume, Achievements section. `engraving` is what the trophy carries,
  // approved word for word by the owner on 2026-12-04 (#33): the resume's words plus one warm line.
  // Every line starts with a capital; `engravingItalic` lists lines set in italics (the York plaque's dedication).
  achievements: [
    {
      id: 'thunderhacks-2026', trophy: 'cup', label: 'ThunderHacks 2026',
      text: 'ThunderHacks 2026: Gold Sponsor Challenge Winner (Project: RetainIQ).',
      engraving: ['ThunderHacks 2026', 'Gold Sponsor Challenge Winner', 'Project: RetainIQ', 'Struck gold.'],
    },
    {
      id: 'thunderhacks-ii-2026', trophy: 'bolt', label: 'ThunderHacks II 2026',
      text: 'ThunderHacks II 2026: Game Jam and CBN Note Sponsor Challenge Winner (Team: Bytes of the Round Table).',
      engraving: ['ThunderHacks II 2026', 'Game Jam and CBN Note Sponsor Challenge Winner', 'Team: Bytes of the Round Table', 'Lightning strikes twice.'],
    },
    {
      id: 'york', trophy: 'plaque', label: 'York University',
      text: "York University: Provost's Award (merit-based transfer scholarship).",
      engraving: ['York University', "Provost's Award", 'Merit-based transfer scholarship', 'Presented to Ellison Naz', 'In recognition of academic merit'],
      engravingItalic: [4],
    },
    {
      id: 'algoma', trophy: 'medal', label: 'Algoma University',
      text: 'Algoma University: Achievement Award for an 80%+ average across 30 credits (Fall/Winter 2025 to 2026).',
      engraving: ['Algoma University', 'Achievement Award', '80%+ average across 30 credits', 'Fall/Winter 2025 to 2026', 'Earned one term at a time.'],
    },
  ],

  education: [
    { school: 'York University Lassonde School of Engineering', degree: 'Bachelor of Science, Computer Science Honours.', dates: 'Expected Graduation: Spring/Fall 2029.' },
    { school: 'Algoma University Brampton Campus', degree: 'Bachelor of Computer Science Honours, 2024 to 2026.', dates: '', gpa: 'Cumulative GPA: 3.70 / 4.00.' },
  ],

  interests: ['Soccer', 'Volleyball', 'HCI', 'UI/UX Engineering', 'Hanging out with friends'],
  // What makes each interest special (#52): the owner's words, approved 2026-12-14, word for word
  // as in docs/content-notes.md. A placeholder note would show only on preview builds.
  interestNotes: {
    Soccer: { text: "I've come to believe soccer is really about people. I've seen the joy it brings out in them, the underdogs who refuse to quit, the fans who carry a team in their hearts. One match can turn strangers into friends, and there's a quiet beauty in that I never tire of." },
    Volleyball: { text: "Volleyball moves fast, and it rewards a team that trusts itself. I love the explosiveness of it, how one good touch can turn a whole rally around! Japanese volleyball holds a special place for me, and like soccer, it never fails to bring joy out of the people who play it and the people who watch." },
    HCI: { text: "I'll be honest: I'm still new here, and I haven't built much with it yet. But I already love what it does, turning raw code into something people can see and feel, and letting anyone shape an idea out of thin air! Some of the best roads in life start with simple curiosity." },
    'UI/UX Engineering': { text: "Over the years I've learned that what I build matters most when it reaches people, whoever they are and wherever they come from. I want to make things that tell a story you can see, or that help someone along the way, in health, in business, or in any field where a person gets to express who they are." },
    'Hanging out with friends': { text: "If life has taught me anything, it's that good friends bring out the best in you. Whether we're watching a match, out playing soccer, or just sitting with the old question of how life's been treating us, I'm always glad to see them, no matter what!" },
  },

  photos,
  framed: framedPhoto,
  blueprint,
  thumbnails,

  github: {
    featured: ['V.A.U.L.T', 'Golazo26', 'GraphTCR-Mamba-Manuscript'],
    hidden: ['ellitellicity-commits', 'Portfolio-Forge'], // this site's own hangs on the front door instead (owner, 2026-12-23, #125)
    // Unfinished repos (owner, 2026-12-04, #33): their folders show "COMING SOON!".
    comingSoon: ['Ironhold', 'Quiltify'],
    maxFolders: 11,
    folderStickers: {
      'V.A.U.L.T': ['python', 'javascript', 'scikit-learn'],
      Golazo26: ['python', 'javascript', 'react', 'scikit-learn'],
      'GraphTCR-Mamba-Manuscript': ['graph-mamba', 'tcr-epitope'],
      PomodoroCritter: ['java', 'javascript'],
    },
    folderBoxStickers: ['git', 'github'],
  },

  contact: {
    prompt: 'Would you like to send a note to the owner of this lovely home? Short and sweet.',
    fields: { name: 'Name', email: 'Email', message: 'Message' },
    maxMessage: 1000,
    button: 'Seal & send',
    success: 'Your letter is in the mailbox. Ellison will reply by email.',
    full: 'The mailbox is full for now. Try again in a few minutes.',
    // New in Step 1, approved by the owner (#30): shown when the server or network fails.
    failed: 'Error: the letter could not be sent. Please try again.',
  },

  badges: {
    linkedin: { label: 'LinkedIn', file: 'brand/linkedin-in.png', sourceUrl: 'https://brand.linkedin.com/in-logo', owner: 'LinkedIn Corporation' },
    github: { label: 'GitHub', file: 'brand/github-invertocat.svg', sourceUrl: 'https://brand.github.com/foundations/logo', owner: 'GitHub, Inc.' },
  },

  // The owner's own envelope icon beside the Contact heading and on the mailbox (#27). Not a brand logo.
  mailboxIcon: { label: 'Contact', file: 'brand/envelope-mail.svg' },

  // Fixed UI strings (CONTENT.md, UI copy). Keys marked "Step 1" are new; the owner approved them as written (#30).
  ui: {
    skipLink: 'Skip to plain view',
    'toggle.toPlain': 'Plain view',
    'toggle.toHouse': 'Back to the house',
    allSections: 'All sections',
    'achievements.engraving': 'Engraved on the trophy',
    'projects.folderLink': 'See its folder',
    'github.projectLink': 'Read about the project',
    // Owner's wording, word for word (2026-12-04, #33).
    'github.comingSoon': 'COMING SOON!',
    'github.readmeMore': 'Read the rest of the README on GitHub', // new 2026-12-12, for the owner's OK
    see3d: 'See it in 3D',
    flatHouse: 'Flat house',
    'theme.lamplit': 'Lamplit',
    'theme.daylight': 'Daylight',
    'sound.on': 'Sound on',
    'sound.off': 'Sound off',
    roomSettings: 'Room settings',
    visitHouse: 'Visit the house',
    visitAnyway: 'Visit the house anyway',
    hintBox: 'Click the toy box (or press Enter)',
    tidyUp: 'Tidy up',
    lampOn: 'Too dark? Turn on the light', // these three new 2026-12-23 (#101, the 3D room), for the owner's OK
    lampOnly: 'Turn on the light',
    lampOff: 'Turn off the light',
    putBack: 'Put it back',
    backToRoom: 'Back to the room',
    seeAll: 'See all', // approved 2026-12-12 (#50): a block or folder opens its own card alone
    readNote: 'Read the welcome note',
    // Approved by the owner as written, 2026-12-11 (#46).
    hideNote: 'Hide note',
    showNote: 'Welcome note',
    // New 2026-12-12 (#46), for the owner's OK: the note on the wall, and the keyboard-only way to pin it back.
    pinNote: 'Pin the note back on the wall',
    // New 2026-12-12 (#50), for the owner's OK: the folder carousel's arrows (their accessible names).
    'carousel.prev': 'Previous folder',
    'carousel.next': 'Next folder',
    loading: 'Loading',
    // The TV's main menu (owner, 2026-12-23, #125): the title and "Let's go!" are the owner's; the rest is new, for the owner's OK
    'tv.title': "Ellison's House",
    'tv.start': 'Press anywhere to start',
    'tv.go': "Let's go!",
    mainMenu: 'Main menu',
    // The resume without the visit (owner, 2026-12-24, #130): the button's words are the owner's, the other two are for the owner's OK
    'tv.resume': "I'm busy, just the resume",
    'tv.resumeSaid': "Days and days of work... but sure, here's the resume.",
    resume: 'Resume (PDF)',
    'label.tv': 'TV · Main menu',
    loaded: 'Loaded',
    loadFailed: "The house didn't load. Plain view has everything.",
    smoother: 'The flat house will run smoother here.',
    // The dialog's title for every destination; the leave.title.* lines say where it goes (owner, 2026-12-10).
    'leave.heading': 'Leave the site?',
    'leave.title.github': "Open Ellison's GitHub?",
    'leave.title.linkedin': 'Ride over to LinkedIn?',
    'leave.title.retainiq': "Open RetainIQ's original deployment?",
    'leave.title.runonrise': 'Open the Runonrise website?',
    'leave.title.default': 'Open {host}?', // Step 1: for links with no title of their own
    visitRunonrise: 'Visit Runonrise',
    'leave.body': 'Opens in a new tab. The room will wait for you.',
    'leave.confirm': 'Off we go!', // owner, 2026-12-10
    'leave.stay': 'Cancel', // owner, 2026-12-10
    newTabHint: '(opens in new tab)',
    coursework: 'Coursework and extras',
    thumbCredit: TEAM,
    nameplate: 'Index',
    boxEngraving: "Ellison's Toys",
    'live.boxOpen': 'Toy box open. {n} toys on the rug.',
    'live.allAway': 'All toys put away.',
    updated: 'Updated {Month Year}',
    'label.bridge': 'Toy bridge · LinkedIn',
    'label.folderBox': 'Folder box · GitHub',
    'label.mailbox': 'Mailbox · Contact',
    // Step 3 (#41): hover labels and accessible names for the 2D house, following CONTENT.md's
    // "Object · Section". The nameplate, shelf and laptop labels are CONTENT.md's own examples;
    // the rest are PROPOSED, for the owner to approve in the Step 3 PR.
    'label.toybox': 'Toy box · Open it',
    'label.toyboxClose': 'Toy box · Close it',
    showNames: 'Show names', // approved 2026-12-12 (#50) // proposed 2026-12-11 (#50), awaiting owner approval
    'label.nameplate': 'Nameplate · All sections',
    'label.block': '{title} block · Projects',
    'label.flaskPaper': 'Paper flask · Research',
    'label.flaskRa': 'Research Assistant flask · Research',
    'label.controller': 'Controller · {section}',
    'label.prints': 'Photo prints · Photos',
    'label.shelf': 'Trophy shelf · Achievements',
    'label.curtains': 'Curtains · Change the light', // new 2026-12-22 (#101), for the owner's OK
    'label.lightSwitch': 'Light switch · Ceiling light', // new 2026-12-23 (#101), for the owner's OK
    'photos.next': 'Next photo', // new 2026-12-12, for the owner's OK
    'photos.prev': 'Previous photo', // new 2026-12-12, for the owner's OK
    'photos.count': 'Photo {n} of {total}', // new 2026-12-12, for the owner's OK
    'label.welcomeNote': 'Welcome note · Read it', // new 2026-12-12 (#46), for the owner's OK
    'label.doorFolder': 'Portfolio Forge folder · The Blueprint', // these two new 2026-12-23 (#125), for the owner's OK
    'label.framedPhoto': 'Framed photo · Where it all began',
    // the blueprint (#125): drafts for the owner's OK
    'plan.start': 'Start here · The Blueprint', // over the shining folder on the door (owner's idea, 2026-12-24; wording for their OK)
    'plan.where': 'Where everything is',
    'plan.built': 'How the house was built',
    'plan.found': '{n} of {total} found',
    'plan.all': 'You found everything! Thank you for looking around.',
    'plan.tick': 'found',
    'label.trophy': '{name} trophy · Achievements',
    'label.desk': 'Desk · Education, Interests and Coursework', // owner, 2026-12-23: the desk is one object; approved the same day
    'label.papersEducation': 'Education papers · Education',
    'label.papersInterests': 'Interests papers · Interests',
    'label.laptop': 'Laptop · Coursework and extras',
    'label.stickerLaptop': '{name} · Coursework and extras',
    'label.heroFolder': 'Runonrise folder · Experience',
    'label.folder': '{name} folder · GitHub',
    // PROPOSED for #40 (CONTENT.md): the house's skip link and loading failure card.
    'house.skipLink': 'Skip to all sections',
    'house.loadFailed': "The house didn't load. Here is everything as plain text.",
    tryAgain: 'Try again',
    // What the mailbox says (owner, 2026-12-22, #100: "it talks saying hi, I'm so and so, do you want to send some
    // mail to the owner of this house?"). Its lines were approved by the owner on 2026-12-23.
    'mail.hello': "Hi! I'm Letty, and I look after the mail. Want to send a letter to the owner of this house?",
    'mail.write': 'Write a letter',
    'mail.writing': "Wonderful! Take your time. I'm all ears. Well, all envelope.",
    'mail.again': "You're back! Want to send another letter? Here's a fresh sheet.",
    'mail.fields': "Hold on, I can't deliver this yet. Something is missing. Could you check it once more?",
    // an empty box is pointed out in Letty's own way, not with the browser's bubble (owner, 2026-12-23); the first words hop
    'mail.typo': "So close! That address looks a little off. Could you check it for me?",
    'mail.note.name': 'Knock knock! Who is this letter from?',
    'mail.note.email': 'Psst! Which address should the reply go to?',
    'mail.note.typo': 'Whoops! Check this email address.',
    'mail.note.message': 'Uh oh! The page is still blank.',
    'mail.full': "Oof, I'm stuffed with letters! Could you try again in a few minutes?",
    'mail.failed': "Oh no, your letter slipped right out of my slot! Every word is safe. Want to send it again?",
    // The laptop's plant game (#97; the methods are the owner's choice, 2026-12-22). The wording is new, for the owner's OK.
    // the building blocks' intros (#100): drafts for the owner's OK
    'project.golazo': 'GOLAZO!',
    'project.all': 'All projects',
    // the papers' sheets (#100): drafts for the owner's OK
    'papers.pick': 'Pick one to read why',
    'papers.list': 'Back to the list',
    'papers.next': 'Turn the page',
    'papers.count': 'Page {n} of {total}',
    // the talking flasks (#100): approved by the owner 2026-12-23, facts from the resume and the paper
    'flask.more': 'Go on',
    'flask.again': 'Tell me again',
    'flask.wake': 'Wake it up',
    'flask.paper.1': "Eee, you picked me! I'm the paper flask, and guess what? I got accepted! I'm going to be a poster at PSB 2027!",
    'flask.paper.2': "Want to know my secret recipe? GraphTCR-Mamba! It predicts which immune cells grab onto which targets. Like finding the one key that fits. Click!",
    'flask.paper.3': "It took four authors to mix me, and Ellison is one of them! My manuscript is right there on the page. Go on, peek! I'll be here, fizzing!",
    // the Runonrise folder's and the project blocks' intros, once over (worded by the owner, 2026-12-23)
    'intro.again': 'Play the intro again?',
    'tape.pause': 'Pause', // the laptop's gliding skills (owner, 2026-12-23); it stays pressed while they stand still
    // Pelari, Runonrise's mascot (named by the owner, 2026-12-23); its lines approved the same day
    'label.pelari': 'Pelari · Say hi',
    'pelari.1': "Hi, I'm Pelari! It means runner. I never met a hill I didn't like.",
    'pelari.2': "At Runonrise we spot customers who are about to leave, before they go. So I have to be quick!",
    'pelari.3': "Ellison is a co-founder. I'm in charge of running up sails. Again? Again!",
    'flask.ra.1': "Mmf. Five more minutes. Oh, hello. I'm the Research Assistant flask. I worked all summer at the GenTensor Lab.",
    'flask.ra.2': "It started with a leak. Answers were dripping between training and test, so the scores looked far too good. Ellison followed the drip and sealed it.",
    'flask.ra.3': "Then came three public benchmarks, one small, one enormous, all poured through the same pipeline. I got dizzy just watching.",
    'flask.ra.4': "After that, we helped build GraphTCR-Mamba. The purple flask never stops talking about it. I do. Good night.",
    'plant.name': 'Planty Foods', // the owner's name for it
    'plant.health': 'Health',
    'plant.happy': 'Happiness',
    'plant.play': 'Play',
    'plant.again': 'Play again',
    'plant.stop': 'Leave game',
    'plant.wants': "It's in the mood for {thing}",
    'plant.wrong': 'Yuck, not now! It wants {thing}!',
    'plant.done': 'Full bloom in {s} seconds!',
    // its best times in a column of their own, and a funnier plant (owner, 2026-12-23); approved the same day
    'plant.scores': 'Best times',
    'plant.scores.none': 'No blooms yet',
    'plant.time': '{s} seconds',
    'plant.aside.milk': "Shaken, not stirred.",
    'plant.aside.song': "Nothing too leafy.",
    'plant.aside.coffee': "Standing still is hard work.",
    'plant.aside.story': "It's barely noon.",
    'plant.aside.sunglasses': "The sun started it.",
    'plant.aside.joke': "No corny ones.",
    'plant.aside.scarf': "Its stem is freezing.",
    'plant.thanks.milk': "Glug, glug, glug!",
    'plant.thanks.song': "Encore! Encore!",
    'plant.thanks.coffee': "It can hear colours!",
    'plant.thanks.story': "One more chapter!",
    'plant.thanks.sunglasses': "Too cool for soil!",
    'plant.thanks.joke': "It laughed its leaves off!",
    'plant.thanks.scarf': "Snug as a bud in a rug!",
    'plant.record': 'Your best yet!',
    'plant.word.milk': 'Milk',
    'plant.word.song': 'Song',
    'plant.word.coffee': 'Coffee',
    'plant.word.story': 'Story',
    'plant.word.sunglasses': 'Sunglasses',
    'plant.word.joke': 'Joke',
    'plant.word.scarf': 'Scarf',
    'plant.do.milk': 'Pour milk on it',
    'plant.do.song': 'Play it a song',
    'plant.do.coffee': 'Give it a cup of coffee',
    'plant.do.story': 'Read it a bedtime story',
    'plant.do.sunglasses': 'Put sunglasses on it',
    'plant.do.joke': 'Tell it a joke',
    'plant.do.scarf': 'Knit it a tiny scarf',
    'plant.thing.milk': 'some milk',
    'plant.thing.song': 'a song',
    'plant.thing.coffee': 'a cup of coffee',
    'plant.thing.story': 'a bedtime story',
    'plant.thing.sunglasses': 'sunglasses',
    'plant.thing.joke': 'a joke',
    'plant.thing.scarf': 'a tiny scarf',
    credits: 'Credits',
    // Step 1, approved by the owner (#30): mailbox field errors. Each starts with "Error:" (never color alone).
    'mailbox.error.name': 'Error: add your name (up to 100 characters).',
    'mailbox.error.email': 'Error: add a valid email address, so Ellison can reply.',
    'mailbox.error.message': 'Error: write a message of 1 to 1,000 characters.',
    'mailbox.error.automated': 'Error: this letter looked automated, so it was not sent.',
    'mailbox.error.tooFast': 'Error: that was very quick. Wait a moment, then send again.',
    'house.placeholder': 'The 2D house is being built. Plain view has everything.', // Step 1 placeholder, never final copy
  },

  credits: {
    statements: [
      'Every 3D model and every 2D house render is original, modelled in Blender for this site.',
      'LinkedIn and GitHub logos belong to their owners and are used unmodified to mark links to those services.',
    ],
    sounds: soundCredits, // the sounds log, generated from scripts/sounds.recipe.ts
    textures: textureCredits, // the CC0 texture inputs, generated by scripts/fetch-textures.ts (#63)
    fonts: [
      { name: 'Bagel Fat One', files: "the site's headings (a Latin WOFF2 subset), and the lettering on the toy box, its nameplate and the trophy engravings, cut in Blender", sourceUrl: 'https://github.com/google/fonts/tree/main/ofl/bagelfatone', license: 'SIL Open Font License 1.1', author: 'The Bagel Fat Project Authors', changes: 'subset to Latin for the web; otherwise none', added: '2026-12-04' },
      { name: 'Nunito', files: 'all reading text, labels and buttons (Latin WOFF2 subsets, upright and italic)', sourceUrl: 'https://github.com/google/fonts/tree/main/ofl/nunito', license: 'SIL Open Font License 1.1', author: 'The Nunito Project Authors', changes: 'subset to Latin and weights 400 to 800 for the web', added: '2026-12-11' },
      { name: 'Fredoka', files: 'card titles in the Daylight theme (a Latin WOFF2 subset)', sourceUrl: 'https://github.com/google/fonts/tree/main/ofl/fredoka', license: 'SIL Open Font License 1.1', author: 'The Fredoka Project Authors', changes: 'subset to Latin and weight 600 for the web', added: '2026-12-11' },
      { name: 'Kalam', files: 'the "COMING SOON!" note on unfinished repo folders, and the handwriting on the desk paper tabs and the Interests sheets in Blender renders', sourceUrl: 'https://github.com/google/fonts/tree/main/ofl/kalam', license: 'SIL Open Font License 1.1', author: 'Indian Type Foundry', changes: 'subset to the letters of "COMING SOON!" for the web', added: '2026-12-04' },
      { name: 'Gaegu', files: 'the handwritten photo stories (a Latin WOFF2 subset, changed and renamed "Forge Pencil")', sourceUrl: 'https://github.com/google/fonts/tree/main/ofl/gaegu', license: 'SIL Open Font License 1.1', author: 'The Gaegu Project Authors', changes: 'Bold, Latin only; every outline roughened and flecked to look like pencil on paper (art/scripts/pencil_font.py)', added: '2026-12-22' },
      { name: 'Press Start 2P', files: 'the title of the laptop\'s game and the controller\'s menu (a WOFF2 subset, renamed "Forge Arcade")', sourceUrl: 'https://github.com/google/fonts/tree/main/ofl/pressstart2p', license: 'SIL Open Font License 1.1', author: 'The Press Start 2P Project Authors', changes: 'subset to basic Latin letters and renamed', added: '2026-12-22' },
      { name: 'JetBrains Mono', files: 'repo and file names on the site (a Latin WOFF2 subset), and the repo names printed on the folder tabs in Blender renders', sourceUrl: 'https://github.com/google/fonts/tree/main/ofl/jetbrainsmono', license: 'SIL Open Font License 1.1', author: 'The JetBrains Mono Project Authors', changes: 'subset to Latin and weight 500 for the web', added: '2026-12-04' },
    ],
    libraries: [
      { name: 'React and React DOM', files: 'prerendering and the house view', sourceUrl: 'https://github.com/facebook/react', license: 'MIT', author: 'Meta Platforms, Inc. and affiliates', changes: 'none', added: '2026-12-03' },
      { name: 'zustand', files: 'view, theme and sound state', sourceUrl: 'https://github.com/pmndrs/zustand', license: 'MIT', author: 'Paul Henschel', changes: 'none', added: '2026-12-03' },
      { name: 'Zod', files: 'content and mailbox validation', sourceUrl: 'https://github.com/colinhacks/zod', license: 'MIT', author: 'Colin McDonnell', changes: 'none', added: '2026-12-03' },
      { name: 'Vite', files: 'build tool', sourceUrl: 'https://github.com/vitejs/vite', license: 'MIT', author: 'Vite contributors', changes: 'none', added: '2026-12-03' },
    ],
    images: [],
  },
} satisfies SiteContent;

/** The content, typed by the shared schema (the literal checks above are kept by `satisfies`). */
export const site: SiteContent = siteData;
