// Shape of src/generated/github.json and content/github.snapshot.json (folder box data).

export type GithubNode = { name: string; tabs: GithubNode[]; papers: string[]; truncated: boolean };

export type GithubFolder = {
  name: string;
  url: string;
  description: string | null;
  languages: string[];
  readmeExcerpt: string | null;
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
