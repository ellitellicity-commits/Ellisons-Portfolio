// Build-time folder box data (ARCHITECTURE.md, Folder box data). Public data only.
//   npm run github:fetch      live fetch -> src/generated/github.json; falls back to the snapshot
//   npm run github:snapshot   live fetch -> also refreshes content/github.snapshot.json
// GitHub never fails the build: on any problem the snapshot is used and a warning printed.
// GITHUB_TOKEN (optional, fine-grained, public repos read-only) raises the rate limit; it is never printed.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { site } from '../content/site';
import type { GithubData, GithubFolder, GithubNode } from '../src/content/github-types';
import { readmeBlocks } from './readme-blocks';

const root = resolve(import.meta.dirname, '..');
const OUT = resolve(root, 'src/generated/github.json');
const SNAPSHOT = resolve(root, 'content/github.snapshot.json');
const LAYOUT = resolve(root, 'src/generated/house2d-layout.json'); // the names printed on the folders' tabs
const API = 'https://api.github.com';
const login = site.meta.githubLogin;
const MAX_TABS = 24;
const MAX_PAPERS = 40;
const MAX_DEPTH = 3;
const UNSAFE = [/^\.env/i, /\.pem$/i, /\.key$/i, /^id_/i, /secret/i];

let requests = 0;
async function gh<T>(path: string): Promise<T> {
  requests++;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'portfolio-forge-build',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`${API}${path}`, { headers, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`GitHub ${res.status} for ${path.replace(/\?.*/, '')}`);
  return (await res.json()) as T;
}

type Repo = { name: string; html_url: string; description: string | null; fork: boolean; archived: boolean; private: boolean; pushed_at: string; default_branch: string };
type TreeItem = { path: string; type: 'blob' | 'tree' | 'commit' };

/** Plain text, no em dashes, no addresses: GitHub text is shown on the site, so it follows the copy rules. */
export function cleanText(s: string | null): string | null {
  if (!s) return null;
  const t = s.replace(/—/g, ' - ').replace(/\s+/g, ' ').trim();
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/.test(t) || /(?:\+?\d[ .\-()]{0,3}){10,}/.test(t)) return null;
  return t || null;
}

/** Markdown to plain text, at most 280 characters. */
export function readmeExcerpt(md: string): string | null {
  const text = md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/[*_`>|]/g, ' ')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  const cut = text.length > 280 ? `${text.slice(0, 279).replace(/\s+\S*$/, '')}…` : text;
  return cleanText(cut);
}

function safe(name: string): boolean {
  return !UNSAFE.some((r) => r.test(name));
}

/** Directory tree: tabs (directories) to 3 levels, ≤ 24 tabs and ≤ 40 papers per level. */
export function buildTree(name: string, items: TreeItem[], truncatedByApi = false): GithubNode {
  const rootNode: GithubNode = { name, tabs: [], papers: [], truncated: truncatedByApi };
  const index = new Map<string, GithubNode>([['', rootNode]]);
  const sorted = [...items].sort((a, b) => a.path.localeCompare(b.path));
  for (const item of sorted) {
    const parts = item.path.split('/');
    if (parts.some((p) => !safe(p))) continue;
    const parentPath = parts.slice(0, -1).join('/');
    const parent = index.get(parentPath);
    if (!parent) continue; // parent cut by a limit or deeper than MAX_DEPTH
    const leaf = parts[parts.length - 1]!;
    if (item.type === 'tree') {
      if (parts.length > MAX_DEPTH) continue;
      if (parent.tabs.length >= MAX_TABS) {
        parent.truncated = true;
        continue;
      }
      const node: GithubNode = { name: leaf, tabs: [], papers: [], truncated: false };
      parent.tabs.push(node);
      index.set(item.path, node);
    } else if (item.type === 'blob') {
      if (parent.papers.length >= MAX_PAPERS) {
        parent.truncated = true;
        continue;
      }
      parent.papers.push(leaf);
    }
  }
  return rootNode;
}

async function fetchLive(): Promise<GithubData> {
  await gh(`/users/${login}`);
  const repos = await gh<Repo[]>(`/users/${login}/repos?type=owner&sort=pushed&per_page=100`);
  const visible = repos.filter((r) => !r.private && !r.fork && !r.archived && !site.github.hidden.includes(r.name));
  const featured = site.github.featured
    .map((n) => visible.find((r) => r.name === n))
    .filter((r): r is Repo => Boolean(r));
  // Those with a folder in the box come first: a newer repo waits until the box is printed again, or it would take the place
  // of one whose folder is there and would then open empty (2026-12-25).
  const hung = existsSync(LAYOUT) ? Object.values((JSON.parse(readFileSync(LAYOUT, 'utf8')) as { folder_tabs?: Record<string, string> }).folder_tabs ?? {}) : [];
  const inBox = (r: Repo) => Number(hung.includes(r.name));
  const rest = visible
    .filter((r) => !site.github.featured.includes(r.name))
    .sort((a, b) => inBox(b) - inBox(a) || b.pushed_at.localeCompare(a.pushed_at));
  const waiting = visible.filter((r) => hung.length > 0 && !inBox(r)).map((r) => r.name);
  if (waiting.length > 0) console.warn(`warning: no folder in the box yet for ${waiting.join(', ')}.`);
  const chosen = [...featured, ...rest].slice(0, site.github.maxFolders - 1); // the hero takes one slot

  const folders: GithubFolder[] = [];
  for (const r of chosen) {
    const repo = await gh<Repo>(`/repos/${login}/${r.name}`);
    const tree = await gh<{ tree: TreeItem[]; truncated: boolean }>(
      `/repos/${login}/${r.name}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`,
    ).catch(() => ({ tree: [] as TreeItem[], truncated: false }));
    const langs = await gh<Record<string, number>>(`/repos/${login}/${r.name}/languages`).catch(() => ({}));
    const readme = await gh<{ content: string; encoding: string }>(`/repos/${login}/${r.name}/readme`).catch(() => null);
    const readmeText = readme?.encoding === 'base64' ? Buffer.from(readme.content, 'base64').toString('utf8') : '';
    folders.push({
      name: r.name,
      url: r.html_url,
      description: cleanText(r.description),
      languages: Object.entries(langs).sort((a, b) => b[1] - a[1]).map(([l]) => l),
      readmeExcerpt: readmeText ? readmeExcerpt(readmeText) : null,
      readme: readmeText ? readmeBlocks(readmeText, r.name, r.html_url) : null,
      pushedAt: r.pushed_at,
      stickers: site.github.folderStickers[r.name as keyof typeof site.github.folderStickers] ?? [],
      tree: buildTree(r.name, tree.tree, tree.truncated),
    });
  }
  return { login, profileUrl: `https://github.com/${login}`, fetchedAt: new Date().toISOString(), source: 'live', folders };
}

function looksValid(d: GithubData): boolean {
  return Array.isArray(d.folders) && d.folders.length > 0 && d.folders.every((f) => typeof f.name === 'string' && f.url.startsWith('https://github.com/'));
}

function write(path: string, data: GithubData) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

async function main() {
  const wantSnapshot = process.argv.includes('--snapshot');
  try {
    const data = await fetchLive();
    if (!looksValid(data)) throw new Error('GitHub returned no usable repos');
    write(OUT, data);
    if (wantSnapshot) write(SNAPSHOT, { ...data, source: 'snapshot' });
    console.log(`GitHub: ${data.folders.length} folders fetched live (${requests} requests)${wantSnapshot ? ', snapshot refreshed' : ''}.`);
  } catch (e) {
    if (wantSnapshot) {
      console.error(`GitHub snapshot not refreshed: ${(e as Error).message}`);
      process.exit(1);
    }
    if (!existsSync(SNAPSHOT)) {
      console.error(`GitHub unreachable (${(e as Error).message}) and no snapshot at content/github.snapshot.json.`);
      process.exit(1);
    }
    const snap = JSON.parse(readFileSync(SNAPSHOT, 'utf8')) as GithubData;
    write(OUT, { ...snap, source: 'snapshot' });
    console.warn(`warning: GitHub unavailable (${(e as Error).message}); using the snapshot from ${snap.fetchedAt}.`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
