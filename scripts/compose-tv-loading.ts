/**
 * The loading screen's pictures (owner, 2026-12-23, #125): the island as 2D pixel art, the one the TV in the room shows.
 * Nothing is drawn by hand: day and night are the loading scene's Blender renders made small (scripts/pixel-art.ts), dusk
 * is the two of them mixed under a sunset's light, the birds and the petals are the scene's own, just as small.
 *
 *   npx tsx scripts/compose-tv-loading.ts
 *
 * Writes public/art/loading/tv/{day,dusk,night,birds,petals}.webp (lossless: every pixel keeps its edge),
 * room_{lamplit,daylight}.avif/.webp (the corner of the room round the TV, from art/scripts/render_tv_closeup.py, its
 * edges let into the room's own picture), src/generated/loading-tv.css and the art's fingerprint in tv-loading.json.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import { artVersion } from './art-version';
import { pixelate, stack, type Size } from './pixel-art';

const RAW = 'art/exports/loading/raw', OUT = 'public/art/loading/tv';
const SCREEN: Size = { w: 256, h: 192, cx: 0.5, colours: 40 };
const BUDGET = 150 * 1024;
mkdirSync(OUT, { recursive: true });
let total = 0;
const save = async (png: Buffer, name: string) => {
  const file = join(OUT, `${name}.webp`);
  await sharp(png).webp({ lossless: true, effort: 6 }).toFile(file);
  total += statSync(file).size;
  console.log(name, (statSync(file).size / 1024).toFixed(1), 'KB');
};

const [day, night] = await Promise.all([stack('day'), stack('night')]);
await save(await pixelate(day, SCREEN), 'day');
await save(await pixelate(night, SCREEN), 'night');

// dusk: half of each, the light gone gold low in the sky and rose above it
const px = async (b: Buffer) => sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const [a, b] = await Promise.all([px(day), px(night)]);
const { width: W, height: H } = a.info;
const mix = Buffer.alloc(W * H * 3);
const LOW = [1.36, 0.95, 0.66], HIGH = [1.22, 0.86, 1.02];
for (let y = 0; y < H; y++) {
  const f = Math.min(1, y / (H * 0.5)); // 0 at the top of the sky, 1 at the horizon and below it
  for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    const i = (y * W + x) * 3 + c;
    mix[i] = Math.min(255, (a.data[i]! * 0.52 + b.data[i]! * 0.48) * (HIGH[c]! * (1 - f) + LOW[c]! * f));
  }
}
await save(await pixelate(await sharp(mix, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer(), SCREEN), 'dusk');

/** Small sprites side by side, their edges hard: a pixel is there or it is not. */
async function sheet(name: string, n: number, w: number, h: number) {
  const parts: OverlayOptions[] = [];
  for (let i = 1; i <= n; i++) {
    const { data } = await sharp(join(RAW, `${name}_${i}.png`)).ensureAlpha().resize(w, h, { fit: 'contain', background: '#0000' }).raw().toBuffer({ resolveWithObject: true });
    for (let p = 3; p < data.length; p += 4) data[p] = data[p]! > 90 ? 255 : 0;
    parts.push({ input: await sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer(), left: (i - 1) * w, top: 0 });
  }
  return sharp({ create: { width: w * n, height: h, channels: 4, background: '#0000' } }).composite(parts).png().toBuffer();
}
await save(await sheet('bird', 6, 14, 10), 'birds');
await save(await sheet('petal', 8, 4, 4), 'petals');

// the corner of the room round the TV: its edges fade over the room's own picture, so no seam shows on the way out
const EDGE = 0.05;
let corners = 0;
for (const mood of ['lamplit', 'daylight']) {
  const from = join('art/exports/loading/tv', `${mood}.png`);
  if (!existsSync(from)) throw new Error(`${from} is missing: render_tv_closeup.py`);
  const { data, info } = await sharp(from).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  const ramp = (t: number) => { const f = Math.max(0, Math.min(1, t / EDGE)); return f * f * (3 - 2 * f); };
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const i = y * info.width + x, u = x / (info.width - 1), v = y / (info.height - 1);
    for (let c = 0; c < 3; c++) out[i * 4 + c] = data[i * 3 + c]!;
    out[i * 4 + 3] = Math.round(255 * ramp(u) * ramp(v) * ramp(1 - v)); // (its right edge is the room's own)
  }
  const img = sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
  await img.clone().avif({ quality: 52, effort: 6 }).toFile(join(OUT, `room_${mood}.avif`));
  await img.clone().webp({ quality: 78, alphaQuality: 80 }).toFile(join(OUT, `room_${mood}.webp`));
  const kb = statSync(join(OUT, `room_${mood}.avif`)).size;
  corners = Math.max(corners, kb);
  console.log(`room_${mood}`, `${info.width} x ${info.height}`, (kb / 1024).toFixed(1), 'KB');
}
if (corners > 190 * 1024) throw new Error('the corner of the room is over 190 KB');

// where each petal lets go and lands, from the scene's own (loading-layout.json: fractions of the 16:9 render)
type Petal = { x0: number; y0: number; dx: number; dy: number; s: number; sw: number; d: number; dl: number };
const { artboards } = JSON.parse(readFileSync('src/generated/loading-layout.json', 'utf8')) as { artboards: { desktop: { petals: Petal[] } } };
const inside = (x: number) => (x - 0.125) / 0.75; // the 4:3 middle of it
const petals = artboards.desktop.petals.filter((p) => inside(p.x0) > 0.03 && inside(p.x0 + p.dx) < 0.97 && inside(p.x0 + p.dx) > 0.03 && inside(p.x0) < 0.97);
const V = artVersion(OUT);
const url = (f: string) => `url(/art/loading/tv/${f}.webp?v=${V})`;
const at = (n: number, of: number) => `calc(var(--px) * ${Math.round(n * of)})`;
writeFileSync('src/generated/loading-tv.css', `/* Generated by scripts/compose-tv-loading.ts from the Blender loading scene. Do not edit. */
.tv-day, .tv-piece::before { background-image: ${url('day')}; }
:root[data-theme='lamplit'] .tv-dusk { background-image: ${url('dusk')}; }
:root[data-theme='lamplit'] .tv-night { background-image: ${url('night')}; }
.tv-bird { background-image: ${url('birds')}; }
.tv-petal { background-image: ${url('petals')}; }
${petals.map((p, i) => `.tv-petal:nth-of-type(${i + 1}) { --x: ${at(inside(p.x0), SCREEN.w)}; --y: ${at(p.y0, SCREEN.h)}; --dx: ${at(p.dx / 0.75, SCREEN.w)}; --dy: ${at(p.dy, SCREEN.h)}; --d: ${p.d}s; --dl: ${p.dl}s; }`).join('\n')}
`);
const numbers = 'src/generated/tv-loading.json';
writeFileSync(numbers, JSON.stringify({ ...(JSON.parse(readFileSync(numbers, 'utf8')) as object), petals: petals.length, v: V }, null, 1));
console.log(`TV LOADING DONE ${(total / 1024).toFixed(1)} KB of ${BUDGET / 1024} KB ${total <= BUDGET ? 'OK' : 'OVER'}`);
if (total > BUDGET) process.exit(1);
