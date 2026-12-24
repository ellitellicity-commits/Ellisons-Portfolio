// npm run photos: builds the approved photos and the hackathon thumbnails (ASSETS.md, Photo pipeline).
// Runs on the owner's Mac only, never on Vercel: the originals live in PHOTOS_SOURCE_DIR, outside the repo.
// - Reads only the allowlisted files; a held-back name anywhere fails the build.
// - Orientation applied, blur regions on full-size pixels, then resize (never upscale, never crop).
// - Every output is re-read and the build fails if any metadata is left.
// Outputs: public/photos/, public/thumbs/, src/generated/{photos,framed-photo,thumbnails}.json,
// 512 px print textures for Blender in art/textures/prints/ (gitignored), and 200% redaction
// check crops in art/exports/previews/photo-check/ (gitignored) for the owner's review.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { framedPhoto, photoAllowlist, photos } from '../content/photos.config';
import { thumbnails } from '../content/thumbnails.config';
import { parseEnv } from './env.manifest';
import { decodeOriented, encodeWithin, fitLongEdge, isHeldBack, leftoverMetadata, photoId, redact, type Raw } from './photo-pipeline';
import type { Redaction, ThumbnailId } from '../src/content/types';

const root = resolve(import.meta.dirname, '..');
const KB = 1024;
const fail = (msg: string): never => {
  console.error(`photos: ${msg}`);
  process.exit(1);
};

if (process.env.VERCEL) fail('the photo build runs locally only, never on Vercel');

// ---------- One thumbnail alone: --thumb <id> --from <file> (the rest of public/ stays as it is) ----------
const one = process.argv.indexOf('--thumb') + 1;
if (one) {
  const id = process.argv[one] as ThumbnailId, from = process.argv[process.argv.indexOf('--from') + 1]!;
  if (!thumbnails.some((t) => t.id === id) || isHeldBack(from) || !existsSync(from)) fail('--thumb needs an allowlisted id and --from an existing file');
  const img = await decodeOriented(from);
  const { buf } = await encodeWithin(img, { width: img.width, height: img.height }, 'webp', 80 * KB);
  if ((await leftoverMetadata(buf)).length) fail(`${id} still carries metadata`);
  writeFileSync(join(root, `public/thumbs/${id}.webp`), buf);
  const json = join(root, 'src/generated/thumbnails.json');
  const all = (JSON.parse(readFileSync(json, 'utf8')) as { id: string }[]).filter((t) => t.id !== id);
  all.push({ id, src: `/thumbs/${id}.webp`, width: img.width, height: img.height } as { id: string });
  writeFileSync(json, `${JSON.stringify(all, null, 2)}\n`);
  console.log(`thumbs: ${id}.webp ${img.width}x${img.height} ${(buf.length / KB).toFixed(0)} KB`);
  process.exit(0);
}

// ---------- Source folder ----------
function sourceDir(): string {
  if (process.env.PHOTOS_SOURCE_DIR) return process.env.PHOTOS_SOURCE_DIR;
  const envFile = join(root, '.env.local');
  const value = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')).get('PHOTOS_SOURCE_DIR') : undefined;
  return value || fail('PHOTOS_SOURCE_DIR is not set (npm run setup-env, see ENV.md)');
}
const src = sourceDir();
if (!existsSync(src)) fail('PHOTOS_SOURCE_DIR does not exist');

// The thumbnails' source screenshots, by id (ASSETS.md table). Their names never leave this script.
const THUMB_SOURCES: Record<ThumbnailId, string> = {
  'ascent-title': 'Screenshot 0008-12-02 at 19.02.49.png',
  'ascent-play': 'Screenshot 0008-12-02 at 19.03.19.png',
  'forest-menu': 'Screenshot 0008-12-02 at 19.03.47.png',
  'forest-play': 'Screenshot 0008-12-02 at 19.04.18.png',
  'vault-card': 'Screenshot 0008-12-02 at 19.05.31.png',
  'retainiq-card': 'RetainIQ_Logo.png',
};

// ---------- Allowlist and held-back guards (before any file is opened) ----------
const configFiles = photos.map((p) => p.file);
if (configFiles.length !== 5 || configFiles.some((f) => !(photoAllowlist as readonly string[]).includes(f))) fail('photos.config must list exactly the five allowlisted files');
for (const name of [...configFiles, ...photoAllowlist, framedPhoto.file, ...Object.values(THUMB_SOURCES)]) if (isHeldBack(name)) fail('a held-back photo name is on the list');
for (const p of photos) {
  if (p.redact.required && !p.redact.regions.length) fail(`${p.file} requires a redaction region`);
  for (const r of p.redact.regions) {
    const pts = r.kind === 'rect' ? [[r.x, r.y], [r.x + r.w, r.y + r.h]] : r.points;
    if (pts.some(([x, y]) => x! < 0 || x! > 1 || y! < 0 || y! > 1)) fail(`${p.file} has a region outside 0..1`);
  }
}

const out = {
  photos: join(root, 'public/photos'),
  thumbs: join(root, 'public/thumbs'),
  prints: join(root, 'art/textures/prints'),
  check: join(root, 'art/exports/previews/photo-check'),
  photosJson: join(root, 'src/generated/photos.json'),
  thumbsJson: join(root, 'src/generated/thumbnails.json'),
};
for (const d of [out.photos, out.thumbs, out.prints, out.check]) mkdirSync(d, { recursive: true });

const written = { photos: new Set<string>(), thumbs: new Set<string>() };
async function save(dir: 'photos' | 'thumbs', name: string, buf: Buffer) {
  const left = await leftoverMetadata(buf);
  if (left.length) fail(`${name} still carries metadata: ${left.join(', ')}`);
  writeFileSync(join(out[dir], name), buf);
  written[dir].add(name);
}

// ---------- Photos ----------
const VARIANTS = [
  { edge: 1600, budget: { avif: 180 * KB, jpeg: 180 * KB } }, // desktop
  { edge: 1080, budget: { avif: 120 * KB, jpeg: 160 * KB } }, // phones
];

/** 200% crops around each region, from the redacted full-size pixels, for the eye check. */
async function checkCrops(id: string, img: Raw, regions: Redaction[]) {
  for (const [n, r] of regions.entries()) {
    const xs = r.kind === 'rect' ? [r.x, r.x + r.w] : r.points.map((p) => p[0]);
    const ys = r.kind === 'rect' ? [r.y, r.y + r.h] : r.points.map((p) => p[1]);
    const pad = 0.04;
    const left = Math.max(0, Math.floor((Math.min(...xs) - pad) * img.width));
    const top = Math.max(0, Math.floor((Math.min(...ys) - pad) * img.height));
    const right = Math.min(img.width, Math.ceil((Math.max(...xs) + pad) * img.width));
    const bottom = Math.min(img.height, Math.ceil((Math.max(...ys) + pad) * img.height));
    await sharp(img.data, { raw: { width: img.width, height: img.height, channels: 3 } })
      .extract({ left, top, width: right - left, height: bottom - top })
      .resize((right - left) * 2, (bottom - top) * 2, { kernel: 'nearest' })
      .png()
      .toFile(join(out.check, `${id}-region-${n + 1}-200pct.png`));
  }
}

type PhotoJson = { id: string; file: string; src: string; width: number; height: number; avif: string; jpeg: string };

/** One photo: the served sizes, and the picture Blender puts on the print (or in the frame). */
async function photo(p: { file: string; redact: { regions: Redaction[] } }, from: string, id: string, printEdge = 512): Promise<PhotoJson> {
  const full = await redact(await decodeOriented(from), p.redact.regions);
  await checkCrops(id, full, p.redact.regions);
  const sets = { avif: [] as string[], jpeg: [] as string[] };
  let desktop = { width: 0, height: 0, src: '' };
  for (const v of VARIANTS) {
    const size = fitLongEdge(full.width, full.height, v.edge);
    const tag = Math.max(size.width, size.height);
    for (const format of ['avif', 'jpeg'] as const) {
      const { buf, quality } = await encodeWithin(full, size, format, v.budget[format]);
      const name = `${id}-${tag}.${format === 'jpeg' ? 'jpg' : 'avif'}`;
      await save('photos', name, buf);
      sets[format].push(`/photos/${name} ${size.width}w`);
      console.log(`photos: ${name} ${size.width}x${size.height} q${quality} ${(buf.length / KB).toFixed(0)} KB`);
      if (v.edge === 1600 && format === 'jpeg') desktop = { ...size, src: `/photos/${name}` };
    }
  }
  // the picture for the 3D prints and the frame, from the processed pixels only
  const print = fitLongEdge(full.width, full.height, printEdge);
  await sharp(full.data, { raw: { width: full.width, height: full.height, channels: 3 } })
    .resize(print.width, print.height, { kernel: 'lanczos3' })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(join(out.prints, `${id}.jpg`));
  return { id, file: p.file, ...desktop, avif: sets.avif.reverse().join(', '), jpeg: sets.jpeg.reverse().join(', ') };
}

// The framed photo (#125) has a generated file of its own: src/generated/photos.json is the five prints.
// `npm run photos -- --framed` builds it alone.
const framedJson = await photo({ file: framedPhoto.file, redact: { regions: [] } }, join(src, 'References', framedPhoto.file), framedPhoto.id, 1536);
writeFileSync(join(root, 'src/generated/framed-photo.json'), `${JSON.stringify(framedJson, null, 2)}\n`);
if (process.argv.includes('--framed')) process.exit(0);

const photoJson: PhotoJson[] = [];
for (const p of photos) photoJson.push(await photo(p, join(src, p.file), photoId(p.file)));

// ---------- Hackathon thumbnails ----------
type ThumbJson = { id: string; src: string; width: number; height: number };
const thumbJson: ThumbJson[] = [];
let thumbTotal = 0;
for (const t of thumbnails) {
  const file = join(src, 'References', THUMB_SOURCES[t.id]);
  if (!existsSync(file)) fail(`thumbnail source for ${t.id} is missing`);
  const img = await decodeOriented(file);
  const { buf, quality } = await encodeWithin(img, { width: img.width, height: img.height }, 'webp', 80 * KB);
  await save('thumbs', `${t.id}.webp`, buf);
  thumbTotal += buf.length;
  thumbJson.push({ id: t.id, src: `/thumbs/${t.id}.webp`, width: img.width, height: img.height });
  console.log(`thumbs: ${t.id}.webp ${img.width}x${img.height} q${quality} ${(buf.length / KB).toFixed(0)} KB`);
}
if (thumbTotal > 200 * KB) fail(`thumbnails total ${(thumbTotal / KB).toFixed(0)} KB is over 200 KB`);

// ---------- Generated data and final checks ----------
writeFileSync(out.photosJson, `${JSON.stringify(photoJson, null, 2)}\n`);
writeFileSync(out.thumbsJson, `${JSON.stringify(thumbJson, null, 2)}\n`);

for (const dir of ['photos', 'thumbs'] as const) {
  const extra = readdirSync(out[dir]).filter((f) => !f.startsWith('.') && !written[dir].has(f));
  if (extra.length) fail(`public/${dir}/ holds files this build did not write: ${extra.join(', ')}`);
}
const generated = [...written.photos, ...written.thumbs, readFileSync(out.photosJson, 'utf8'), readFileSync(out.thumbsJson, 'utf8')].join('\n');
if (isHeldBack(generated)) fail('a held-back photo name reached the output');
if (/Screenshot/i.test(generated)) fail('a screenshot source name reached the output');

console.log(`photos: done. ${written.photos.size} photo files, ${written.thumbs.size} thumbnails (${(thumbTotal / KB).toFixed(0)} KB). Check the crops in art/exports/previews/photo-check/ at 200%.`);
