// Types for the one content file (content/site.ts). Mirrors CONTENT.md.

export type Status = 'final' | 'placeholder';
export type Source = 'resume' | 'owner' | 'devpost' | 'github' | 'design';
export type Url = `https://${string}`;

export type Fact<T = string> = { value: T; source: Source; status?: Status; issue?: number };

export type SkillId = string;

export type Skill = {
  id: SkillId;
  label: string;
  category: 'lang' | 'tool' | 'ml';
  glyph: 'brace' | 'cylinder' | 'gear' | 'graph';
  placement: 'folders' | 'folderBox' | 'laptop';
  note: string | null;
};

export type ProjectLink = { label: 'Code' | 'Demo' | 'Devpost'; url: Url };

export type Project = {
  id: string;
  title: string;
  subtitle: string;
  context: string | null;
  blockShape: 'cube' | 'brick' | 'arch' | 'triangle' | 'cylinder';
  initial: string;
  stickers: SkillId[];
  chips: string[];
  bullets: string[];
  links: ProjectLink[];
  /** The public repo this project's folder is, by its GitHub name. The card and the folder link to each other when the folder exists. */
  repo?: string;
  source: Source;
  status?: Status;
  issue?: number;
};

export type HeroFolderContent = {
  title: 'Runonrise (R.I.S.E CRM)';
  role: string;
  dates: string;
  location: string;
  stickers: SkillId[];
  url: 'https://runonrise.com/';
  tabs: { name: 'Role' | 'Backend' | 'Security' | 'Frontend'; papers: string[] }[];
};

export type ResearchRole = {
  title: string;
  org: string;
  supervisor: string;
  location: string;
  dates: string;
  bullets: string[];
};

export type Publication = {
  status: string;
  title: string;
  authors: string;
  venue: string;
  links: { label: string; url: Url }[];
};

export type ThumbnailId = 'ascent-title' | 'ascent-play' | 'forest-play' | 'forest-menu' | 'vault-card' | 'retainiq-card';

export type HackathonLinkLabel = 'Code' | 'Devpost' | 'Original deployment (sign-in only)';

export type HackathonEntry = {
  id: string;
  title: string;
  description: string;
  part: string | null;
  team: string[] | null;
  projectId?: string;
  links: { label: HackathonLinkLabel; url: Url; credit?: string }[];
  linkNote?: string;
  thumbnails?: { primary: ThumbnailId; extra: ThumbnailId[] };
  source: Source[];
};

export type Hackathon = {
  event: string;
  team: string | null;
  result: string | null;
  entries: HackathonEntry[];
};

export type Achievement = {
  id: string;
  text: string;
  trophy: 'cup' | 'bolt' | 'plaque' | 'medal';
  label: string;
  /** Owner-approved engraving, one entry per line (#33). The first line is the label; every line starts with a capital. */
  engraving: string[];
  /** Indexes of engraving lines set in italics (#33). */
  engravingItalic?: number[];
};

export type Education = { school: string; degree: string; dates: string; gpa?: string };

export type CreditRow = {
  name: string;
  files: string;
  sourceUrl: Url;
  license: string;
  author: string;
  changes: string;
  added: string;
};

export type BrandBadge = {
  label: string;
  file: `brand/${string}`;
  sourceUrl: Url;
  owner: string;
};

export type Redaction =
  | { kind: 'rect'; x: number; y: number; w: number; h: number }
  | { kind: 'polygon'; points: [number, number][] };

export type PhotoEntry = {
  file: string;
  caption: string | null;
  /** What was happening, and why it mattered (#94): told beside the photo in the gallery. */
  title: string;
  story: string;
  alt: string;
  redact: { required: boolean; regions: Redaction[] };
};

/** The framed photo on the wall (#125): shown whole, with the words on the plaque under it. */
export type FramedPhoto = { file: string; id: string; alt: string; plaque: string };

export type ThumbnailEntry = {
  id: ThumbnailId;
  entry: 'ascent' | 'forest-you-forgot' | 'vault' | 'retainiq';
  role: 'primary' | 'extra';
  alt: string;
  credit: 'Team: Bytes of the Round Table' | null;
};

export type SectionId =
  | 'projects'
  | 'skills'
  | 'experience'
  | 'research'
  | 'hackathons'
  | 'achievements'
  | 'education'
  | 'photos'
  | 'beginning'
  | 'github'
  | 'contact'
  | 'interests'
  | 'blueprint';

/** The blueprint in the Portfolio Forge folder (#125): where everything is in the house, and how the house was built. */
export type Blueprint = {
  intro: string;
  /** Each place in the house: the section it holds (`linkedin`: the profile), and the words that say where it is. */
  guide: { to: SectionId | 'linkedin'; where: string }[];
  /** The drawing's title block, as on a real plan. */
  sheet: { label: string; value: string; url?: string }[];
  built: { title: string; text: string }[];
  pictures: { id: string; alt: string; caption: string }[];
};

export type SiteContent = {
  meta: {
    siteTitle: 'Ellison Naz | Portfolio';
    description: Fact;
    githubLogin: 'ellitellicity-commits';
  };
  person: {
    name: 'Ellison Naz';
    roleLine: Fact;
    aboutIntro: Fact;
    proofLines: [Fact, Fact, Fact];
    links: { github: Url; linkedin: Url };
  };
  sections: { id: SectionId; title: string }[];
  projects: Project[];
  skills: Skill[];
  experience: { hero: HeroFolderContent; research: ResearchRole[] };
  research: Publication[];
  hackathons: Hackathon[];
  achievements: Achievement[];
  education: Education[];
  interests: [string, string, string, string, string];
  /** A short line per interest, keyed by its name (#52). */
  interestNotes?: Record<string, { text: string; status?: Status; issue?: number }>;
  photos: PhotoEntry[];
  framed: FramedPhoto;
  blueprint: Blueprint;
  thumbnails: ThumbnailEntry[];
  github: {
    featured: string[];
    hidden: string[];
    /** Repos the owner marks as unfinished: their folder shows "COMING SOON!" instead of the README and tree (#33). */
    comingSoon: string[];
    maxFolders: 11;
    folderStickers: Record<string, SkillId[]>;
    folderBoxStickers: SkillId[];
  };
  contact: {
    prompt: string;
    fields: { name: string; email: string; message: string };
    maxMessage: 1000;
    button: string;
    success: string;
    full: string;
    failed: string;
  };
  badges: Record<'linkedin' | 'github', BrandBadge>;
  /** The owner's own envelope icon (#27), not a brand logo. */
  mailboxIcon: { label: string; file: `brand/${string}` };
  ui: Record<string, string>;
  credits: {
    statements: string[];
    sounds: CreditRow[];
    textures: CreditRow[];
    fonts: CreditRow[];
    libraries: CreditRow[];
    images: CreditRow[];
  };
};
