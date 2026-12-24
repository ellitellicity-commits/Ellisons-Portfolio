// Prerender (after `vite build`): renders the plain view and /credits to real HTML with
// renderToString, inlines the boot script, writes head metadata, robots.txt and sitemap.xml.
// Previews (VERCEL_ENV !== "production") get noindex; production can be indexed.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { renderToString } from 'react-dom/server';
import { site } from '../content/site';
import type { GithubData } from '../src/content/github-types';
import { CreditsPage, PlainPage, type GeneratedImage, type PageProps } from '../src/plain/App';
import { CLIENT_UI_KEYS } from '../src/ui/strings';
import { folderDrift, houseObjects } from '../src/house/objects';
import { HOUSE_UI_KEYS, type HouseData } from '../src/house/data';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const env = process.env.VERCEL_ENV ?? 'development';
const production = env === 'production';
const siteUrl = process.env.SITE_URL?.replace(/\/$/, '') || null;

function readJson<T>(path: string, fallback: T): T {
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T) : fallback;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** JSON safe inside a <script> element. */
const jsonInScript = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

// ---------- Data ----------
const github =
  readJson<GithubData | null>(resolve(root, 'src/generated/github.json'), null) ??
  readJson<GithubData>(resolve(root, 'content/github.snapshot.json'), { login: site.meta.githubLogin, profileUrl: site.person.links.github, fetchedAt: new Date(0).toISOString(), source: 'snapshot', folders: [] });
const photos = readJson<PageProps['photos']>(resolve(root, 'src/generated/photos.json'), []);
const framed = readJson<PageProps['framed']>(resolve(root, 'src/generated/framed-photo.json'), null);
const thumbs = readJson<GeneratedImage[]>(resolve(root, 'src/generated/thumbnails.json'), []);

/** A badge shows only when its file is in public/brand/<stem>.svg or .png (#27). */
function badgeSrc(file: string): string | null {
  const stem = file.replace(/\.[a-z]+$/, '');
  for (const ext of ['.svg', '.png']) if (existsSync(resolve(root, 'public', `${stem}${ext}`))) return `/${stem}${ext}`;
  return null;
}
const badges = {
  linkedin: badgeSrc(site.badges.linkedin.file),
  github: badgeSrc(site.badges.github.file),
  mailbox: badgeSrc(site.mailboxIcon.file),
};

// The Runonrise mark, exactly as supplied (assets/brand), copied into the build.
mkdirSync(resolve(dist, 'brand'), { recursive: true });
copyFileSync(resolve(root, 'assets/brand/runonrise-mark.png'), resolve(dist, 'brand/runonrise-mark.png'));

// ---------- Build id: names every cache the service worker fills (ARCHITECTURE.md, Loading screen flow) ----------
const buildHash = createHash('sha256');
for (const f of readdirSync(resolve(dist, 'assets')).sort()) buildHash.update(f);
for (const f of ['house2d-layout.json', 'house2d-layout-desktop.json', 'house2d-layout-phone.json', 'loading-layout.json', 'sound-map.json']) {
  const p = resolve(root, 'src/generated', f);
  if (existsSync(p)) buildHash.update(readFileSync(p));
}
const buildId = buildHash.digest('hex').slice(0, 12);

// ---------- Boot script (inline, ≤ 2 KB) ----------
const bootBuild = await build({
  define: { __PF_BUILD__: JSON.stringify(buildId), __PF_PLAIN_PARAM__: String(!production) },
  entryPoints: [resolve(root, 'src/boot/boot.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2019',
  write: false,
});
const boot = bootBuild.outputFiles[0]!.text.trim();
const bootHash = createHash('sha256').update(boot).digest('base64');

// ---------- Head ----------
const uiJson = jsonInScript(Object.fromEntries(CLIENT_UI_KEYS.map((k) => [k, site.ui[k]])));
// The 3D room (Step 5, #80) adds only what its loaders need: WebAssembly (Rapier, the meshopt and
// KTX2 decoders: 'wasm-unsafe-eval', which allows compiling wasm and nothing else), and the GLB's own
// textures, which three.js reads back through blob: URLs. The KTX2 decoder's worker is its own file
// (/art/room3d/basis/ktx2-worker.js, vite.config.ts), so the page never allows eval.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'sha256-${bootHash}' 'wasm-unsafe-eval'`,
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function head({ title, path, description }: { title: string; path: string; description: string }) {
  const url = siteUrl ? `${siteUrl}${path}` : null;
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.person.name,
    ...(siteUrl ? { url: `${siteUrl}/` } : {}),
    sameAs: [site.person.links.github, site.person.links.linkedin],
    alumniOf: [
      { '@type': 'CollegeOrUniversity', name: 'York University' },
      { '@type': 'CollegeOrUniversity', name: 'Algoma University' },
    ],
  };
  return [
    `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
    `<script>${boot}</script>`,
    `<title>${esc(title)}</title>`,
    // the heading face and the reading face (src/styles/fonts.css): every view shows both at once
    `<link rel="preload" as="font" type="font/woff2" href="/fonts/bagel-fat-one.woff2" crossorigin>`,
    `<link rel="preload" as="font" type="font/woff2" href="/fonts/nunito.woff2" crossorigin>`,
    `<meta name="description" content="${esc(description)}">`,
    production ? '' : '<meta name="robots" content="noindex, nofollow">',
    url ? `<link rel="canonical" href="${esc(url)}">` : '',
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    url ? `<meta property="og:url" content="${esc(url)}">` : '',
    // what a shared link shows (scripts/compose-title.ts; owner, 2026-12-24)
    siteUrl ? `<meta property="og:image" content="${esc(siteUrl)}/thumbnail.jpg">` : '',
    siteUrl ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : '',
    siteUrl ? `<meta property="og:image:alt" content="Ellison's Portfolio in oak letters, with Pelari the mascot holding on to the S, laughing and waving">` : '',
    siteUrl ? '<meta name="twitter:card" content="summary_large_image">' : '',
    `<meta name="theme-color" content="#1E2B38">`,
    path === '/' ? `<script type="application/ld+json">${jsonInScript(person)}</script>` : '',
    `<script type="application/json" id="pf-ui">${uiJson}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');
}

const template = readFileSync(resolve(dist, 'index.html'), 'utf8');
if (!template.includes('<!--pf:head-->') || !template.includes('<!--pf:body-->')) {
  throw new Error('dist/index.html is missing the <!--pf:head--> / <!--pf:body--> markers');
}
const page = (h: string, body: string) => template.replace('<!--pf:head-->', h).replace('<!--pf:body-->', body);

const props: PageProps = { github, badges, photos, framed, thumbs, runonriseMark: '/brand/runonrise-mark.png', showPlaceholders: !production };

// ---------- The house's data (names, sign text, objects): JSON in the page, like the UI strings ----------
const layout = readJson<{ folder_tabs?: Record<string, string> } | null>(resolve(root, 'src/generated/house2d-layout.json'), null);
const houseData: HouseData = {
  name: site.person.name,
  roleLine: site.person.roleLine.value,
  aboutIntro: site.person.aboutIntro.value,
  sections: site.sections.map((x) => ({ id: x.id, title: x.title })),
  objects: houseObjects(site, github, layout?.folder_tabs),
  ui: Object.fromEntries(HOUSE_UI_KEYS.map((k) => [k, site.ui[k] ?? ''])),
};
for (const k of HOUSE_UI_KEYS) if (!site.ui[k]) throw new Error(`content/site.ts ui is missing "${k}" (used by the house)`);
const houseJson = `<script type="application/json" id="pf-house">${jsonInScript(houseData)}</script>`;
const description = site.meta.description.value;

writeFileSync(resolve(dist, 'index.html'), page(head({ title: site.meta.siteTitle, path: '/', description }), renderToString(<PlainPage {...props} />) + houseJson));

mkdirSync(resolve(dist, 'credits'), { recursive: true });
writeFileSync(
  resolve(dist, 'credits/index.html'),
  page(head({ title: `${site.ui.credits} · ${site.meta.siteTitle}`, path: '/credits/', description }), renderToString(<CreditsPage />)),
);

const notFound = `<a class="skip-link" href="#main">${esc(site.ui.skipLink!)}</a><main id="main" class="container credits" tabindex="-1"><h1 class="display">${esc(site.person.name)}</h1><p>This page is not in the house.</p><p><a href="/">${esc(site.meta.siteTitle)}</a></p></main>`;
writeFileSync(resolve(dist, '404.html'), page(head({ title: site.meta.siteTitle, path: '/404', description }), notFound));

// ---------- The service worker: keeps the house's files for this build, so the next visit skips
// the loading screen. Only same-origin art, audio and built assets; never HTML or the mailbox. ----------
writeFileSync(
  resolve(dist, 'sw.js'),
  `// Generated by scripts/prerender.tsx. Build ${buildId}.
const BUILD = ${JSON.stringify(buildId)};
const CACHE = 'pf-house2d-' + BUILD;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('pf-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
const KEPT = /^\\/(assets|art|audio|fonts|brand)\\//;
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'keep-house') return;
  const urls = (e.data.urls || []).filter((u) => {
    const x = new URL(u, self.location.origin);
    return x.origin === self.location.origin && KEPT.test(x.pathname);
  });
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(urls))
      .then(() => e.source && e.source.postMessage({ type: 'kept', view: 'house2d', build: BUILD }))
      .catch(() => {}),
  );
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !KEPT.test(u.pathname)) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((r) => r || fetch(e.request))));
});
`,
);

// ---------- robots.txt and sitemap.xml ----------
writeFileSync(
  resolve(dist, 'robots.txt'),
  production ? `User-agent: *\nAllow: /\n${siteUrl ? `Sitemap: ${siteUrl}/sitemap.xml\n` : ''}` : 'User-agent: *\nDisallow: /\n',
);
if (production && siteUrl) {
  writeFileSync(
    resolve(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}/</loc></url>\n  <url><loc>${siteUrl}/credits/</loc></url>\n</urlset>\n`,
  );
}

const warnings: string[] = [];
if (!photos.length) warnings.push('Photos section left out: no processed photos (run npm run photos).');
if (!thumbs.length) warnings.push('Hackathon thumbnails left out: no processed thumbnails (run npm run photos).');
for (const [k, v] of Object.entries(badges)) if (!v) warnings.push(`Brand badge "${k}" not shown: file not added yet (#27).`);
if (github.source === 'snapshot') warnings.push(`GitHub data from the snapshot (${github.fetchedAt}).`);
if (!layout) warnings.push('2D house layout missing: run the renders (art/scripts/render-all-2d.sh).');
for (const d of folderDrift(github, layout?.folder_tabs ?? {})) warnings.push(`Folder tab out of date, re-print and re-render the folder box: ${d}`);
for (const w of warnings) console.warn(`warning: ${w}`);
console.log(`Prerendered / , /credits/ and 404 (${production ? 'production, indexable' : `${env}, noindex`}); boot script ${boot.length} bytes; build ${buildId}.`);
