// Shape of src/generated/github.json and content/github.snapshot.json (folder box data).

export type GithubNode = { name: string; tabs: GithubNode[]; papers: string[]; truncated: boolean };

/** A README, reduced to a safe fixed vocabulary at build time (scripts/readme-blocks.ts). */
export type ReadmeInline = { t: 'text' | 'b' | 'i' | 'code' | 'a'; v: string; href?: string };
export type ReadmeBlock =
  | { k: 'h'; level: 4 | 5 | 6; c: ReadmeInline[] }
  | { k: 'p' | 'quote'; c: ReadmeInline[] }
  | { k: 'ul' | 'ol'; items: ReadmeInline[][] }
  | { k: 'code'; v: string }
  | { k: 'hr' };

export type GithubFolder = {
  name: string;
  url: string;
  description: string | null;
  languages: string[];
  readmeExcerpt: string | null;
  /** The README itself, the folder card's highlight (owner, 2026-12-12); null when there is none. */
  readme?: { blocks: ReadmeBlock[]; more: boolean } | null;
  pushedAt: string;
  stickers: string[];
  tree: GithubNode;
};

export type GithubData = {
  login: string;
  profileUrl: string;
  fetchedAt: string;
  source: 'live' | 'snapshot';
  folders: GithubFolder[];
};
