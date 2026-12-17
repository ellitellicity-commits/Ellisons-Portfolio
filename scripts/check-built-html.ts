// Runs after prerender. Fails the build when the built pages break a content rule or a budget.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { checkHtml } from '../src/content/html-checks';

const dist = resolve(import.meta.dirname, '../dist');
const production = process.env.VERCEL_ENV === 'production';
const problems: string[] = [];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const files = walk(dist);

// ---------- Content rules on every page ----------
for (const f of files.filter((f) => f.endsWith('.html'))) {
  for (const i of checkHtml(readFileSync(f, 'utf8'), { production })) problems.push(`[${i.rule}] ${f.slice(dist.length + 1)}: ${i.detail}`);
}

// ---------- Budgets (gzip, as transferred) ----------
type Chunk = { file: string; imports?: string[]; dynamicImports?: string[]; isEntry?: boolean; isDynamicEntry?: boolean; css?: string[] };
const manifest = JSON.parse(readFileSync(join(dist, '.vite/manifest.json'), 'utf8')) as Record<string, Chunk>;
const gz = (file: string) => gzipSync(readFileSync(join(dist, file))).length;
function closure(key: string, seen = new Set<string>()): Set<string> {
  if (seen.has(key)) return seen;
  seen.add(key);
  for (const i of manifest[key]?.imports ?? []) closure(i, seen);
  return seen;
}
const entryKey = Object.keys(manifest).find((k) => manifest[k]!.isEntry)!;
const plainKeys = closure(entryKey);
const plainJs = [...plainKeys].reduce((n, k) => n + gz(manifest[k]!.file), 0);
const houseKey = Object.keys(manifest).find((k) => k.includes('house/main'));
// plus the one artboard layout the house loads with it (the larger of the two, to be safe)
const layoutJs = Math.max(0, ...Object.keys(manifest).filter((k) => /house2d-layout-(desktop|phone)/.test(k)).map((k) => gz(manifest[k]!.file)));
const houseJs = houseKey ? [...closure(houseKey)].filter((k) => !plainKeys.has(k)).reduce((n, k) => n + gz(manifest[k]!.file), 0) + layoutJs : 0;

// ---------- No 3D outside the 3D room's own lazy chunk (Step 5, #80) ----------
// three.js, r3f and rapier may only be in src/room3d's dynamic chunk and what it alone imports:
// never in the plain view's or the 2D house's static code, so phones never download them.
const roomKey = Object.keys(manifest).find((k) => k.includes('room3d/Room3DLayer'));
const houseKeys = houseKey ? closure(houseKey) : new Set<string>();
const roomKeys = roomKey ? [...closure(roomKey)].filter((k) => !houseKeys.has(k) && !plainKeys.has(k)) : [];
const roomFiles = new Set(roomKeys.map((k) => join(dist, manifest[k]!.file)));
for (const f of files.filter((f) => f.endsWith('.js') && !roomFiles.has(f) && !f.includes('/art/room3d/basis/'))) {
  const src = readFileSync(f, 'utf8');
  if (/\bTHREE\.|three\/|@react-three|rapier/i.test(src)) problems.push(`[no-3d] ${f.slice(dist.length + 1)} contains 3D code`);
}
for (const k of houseKeys) if (roomKeys.includes(k)) problems.push(`[no-3d] the 2D house statically imports ${k}`);
const roomJs = roomKeys.reduce((n, k) => n + gz(manifest[k]!.file), 0);
const index = readFileSync(join(dist, 'index.html'), 'utf8');
const boot = /<script>([\s\S]*?)<\/script>/.exec(index)?.[1] ?? '';

const fileSize = (f: string) => (existsSync(f) ? statSync(f).size : Infinity);
const budgets: [string, number, number][] = [
  ['plain view JS (gz)', plainJs, 10 * 1024],
  ['2D house JS (gz, on top of the plain view)', houseJs, 80 * 1024],
  ['inline boot script (raw)', Buffer.byteLength(boot), 2 * 1024],
  ['3D room JS (gz, lazy, never on phones)', roomJs, 1.2 * 1024 * 1024],
  // WOFF2 is already compressed: sizes as transferred (art/scripts/build_fonts.py)
  ['heading font (WOFF2)', fileSize(join(dist, 'fonts/bagel-fat-one.woff2')), 35 * 1024],
  ['preloaded fonts, heading + reading (WOFF2)', fileSize(join(dist, 'fonts/bagel-fat-one.woff2')) + fileSize(join(dist, 'fonts/nunito.woff2')), 60 * 1024],
];
// The 2D house's budget during Step 5 (#82, owner to decide): preview builds only warn when it is
// over, so each Step 5 check can still be tried; production builds still fail.
const warnOnPreview = new Set(['2D house JS (gz, on top of the plain view)']);
for (const [name, size, max] of budgets) {
  const line = `${name}: ${(size / 1024).toFixed(1)} KB of ${(max / 1024).toFixed(0)} KB`;
  if (size > max && !production && warnOnPreview.has(name)) console.warn(`[budget warning, #82] ${line}`);
  else if (size > max) problems.push(`[budget] ${line}`);
  else console.log(`budget ok, ${line}`);
}

if (problems.length) {
  for (const p of problems) console.error(p);
  console.error(`\nBuilt HTML check failed: ${problems.length} problem(s).`);
  process.exit(1);
}
console.log(`Built HTML OK (${files.filter((f) => f.endsWith('.html')).length} pages, ${production ? 'production' : 'preview/dev'}).`);
