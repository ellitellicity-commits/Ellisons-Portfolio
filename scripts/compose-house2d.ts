/**
 * Turns the raw 2D house renders into layers with alpha (ASSETS.md, "Render passes for the 2D
 * art"; Step 3, #41). Input: art/exports/house2d/raw/<artboard>/<mood>/ from
 * art/scripts/render_2d.py. sharp comes from the photo pipeline (#39).
 *
 * For each layer: W is the plate's scene plus the layer's objects, C the objects' own coverage.
 *   shadow = 1 - lum(W) / lum(plate)        (with/without difference, phone test #33)
 *   alpha  = C + (1 - C) * shadow
 *   color  = (W - plate * (1 - alpha)) / alpha
 * so the layer over the plate gives back W. All in display values (sRGB), which is how the
 * browser composites. A layer with a "base" (the engine's frames, #76: rendered with the bridge in the
 * scene) takes that render, e.g. plate__bridge.png, as its plate: it is drawn over the plate and the
 * bridge's own layer, which together give back that base.
 *
 *   npx tsx scripts/compose-house2d.ts <artboard> <mood> [--check] [--only <id>,<id>...]
 *
 * Writes PNG layers, masks and layers.json to art/exports/house2d/<artboard>/<mood>/ (gitignored).
 * --only composes just those layers (`plate`: the room behind them) and leaves every other file, and the rest of layers.json, as it is.
 * --check stacks the plate and the default layers and compares the result with reference.png.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

type Rect = [number, number, number, number];
interface Entry { group: string; state: string; rect: Rect; depth: number; kind?: string; base?: string }
interface Manifest { artboard: string; mood: string; size: [number, number]; layers: Record<string, Entry>; masks: Record<string, Entry> }
interface Img { data: Float32Array; width: number; height: number }

const SHADOW_FLOOR = 0.01; // differences below this are render noise, not shadow
const EDGE_FEATHER = 24; // px: shadows fade out toward the edge of the rendered region

const [artboard = 'phone', mood = 'lamplit'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const CHECK = process.argv.includes('--check');
const ONLY = process.argv.includes('--only') ? new Set(process.argv[process.argv.indexOf('--only') + 1]!.split(',')) : null;
const RAW = join('art/exports/house2d/raw', artboard, mood);
const OUT = join('art/exports/house2d', artboard, mood);
mkdirSync(OUT, { recursive: true });
const manifest: Manifest = JSON.parse(readFileSync(join(RAW, 'manifest.json'), 'utf8'));

async function load(path: string): Promise<Img> {
  // toColourspace('rgb16') keeps all 16 bits; without it sharp hands back 8-bit values.
  const { data, info } = await sharp(path).ensureAlpha().toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer({ resolveWithObject: true });
  if (info.channels !== 4) throw new Error(`${path}: expected RGBA, got ${info.channels} channels`);
  const u16 = new Uint16Array(data.buffer, data.byteOffset, data.byteLength / 2);
  const f = new Float32Array(u16.length);
  for (let i = 0; i < u16.length; i++) f[i] = u16[i]! / 65535;
  return { data: f, width: info.width, height: info.height };
}

function crop(img: Img, [x0, y0, x1, y1]: Rect): Img {
  const w = x1 - x0, h = y1 - y0;
  const out = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const src = ((y0 + y) * img.width + x0) * 4;
    out.set(img.data.subarray(src, src + w * 4), y * w * 4);
  }
  return { data: out, width: w, height: h };
}

const lum = (d: Float32Array, i: number) => 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;

/** The shadow without its render noise: the middle value of the 5 x 5 pixels round each one. A lone
 *  noisy pixel of the rug is nothing on the rug, but a dark speck on the white toy box drawn under it. */
function cleanShadow(W: Img, P: Img): Float32Array {
  const { width: w, height: h } = W;
  const raw = new Float32Array(w * h), out = new Float32Array(w * h), near = new Float32Array(25);
  for (let i = 0; i < raw.length; i++) raw[i] = 1 - lum(W.data, i * 4) / Math.max(1e-4, lum(P.data, i * 4));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      for (let dy = -2, n = 0; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) near[n++] = raw[Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))]!;
      out[y * w + x] = near.sort()[12]!;
    }
  return out;
}

/** RGBA (straight alpha) layer from W, C and the plate crop. A cut-out (the door, drawn in front
 *  of the engine) is already in the plate, so it is just W where C covers, with no shadow. */
function makeLayer(W: Img, C: Img, P: Img, cutout = false, clean = false): Img {
  const { width: w, height: h } = W;
  const smooth = clean ? cleanShadow(W, P) : null;
  const out = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const cov = C.data[i + 3]!;
      const edge = Math.min(1, Math.min(x, y, w - 1 - x, h - 1 - y) / EDGE_FEATHER);
      let sh = cutout ? 0 : smooth ? smooth[y * w + x]! : 1 - lum(W.data, i) / Math.max(1e-4, lum(P.data, i));
      sh = sh < SHADOW_FLOOR ? 0 : Math.min(1, sh) * edge;
      const a = cov + (1 - cov) * sh;
      if (a <= 1 / 512) continue;
      for (let c = 0; c < 3; c++) {
        const pre = W.data[i + c]! - P.data[i + c]! * (1 - a);
        out[i + c] = Math.min(1, Math.max(0, pre / a));
      }
      out[i + 3] = a;
    }
  }
  return { data: out, width: w, height: h };
}

/** Bounding box of pixels with alpha, relative to the image. */
function trimBox(img: Img): Rect | null {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++)
      if (img.data[(y * img.width + x) * 4 + 3]! > 1 / 255) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
}

async function save(img: Img, path: string) {
  const u8 = Buffer.alloc(img.data.length);
  for (let i = 0; i < img.data.length; i++) u8[i] = Math.round(Math.min(1, Math.max(0, img.data[i]!)) * 255);
  await sharp(u8, { raw: { width: img.width, height: img.height, channels: 4 } }).png().toFile(path);
}

const plate = await load(join(RAW, 'plate.png'));
const out: Record<string, { rect: Rect; hit?: Rect; depth: number; group: string; state: string; file: string; cov?: string; kind?: string }> = {};
// The button over an object covers the object itself, not its soft shadow: coverage over half.
function hitBox(C: Img, off: Rect): Rect | null {
  let x0 = C.width, y0 = C.height, x1 = -1, y1 = -1;
  for (let y = 0; y < C.height; y++)
    for (let x = 0; x < C.width; x++)
      if (C.data[(y * C.width + x) * 4 + 3]! > 0.5) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
  return x1 < 0 ? null : [off[0] + x0, off[1] + y0, off[0] + x1 + 1, off[1] + y1 + 1];
}

// the toys' moving frames (Step 5, #80); the art approved before them stays as it is
const CLEAN = /^(block_.*__(lift|lifted|tide_\d)|flask_.*__(blink|lean)|controller__\w+|photo_prints__(stack|fan_\d|shuffle_\d))$/;
const bases = new Map<string, Img>([['plate', plate]]);
for (const [id, e] of Object.entries(manifest.layers)) {
  if (ONLY && !ONLY.has(id)) continue;
  const W = await load(join(RAW, `${id}__W.png`));
  const C = await load(join(RAW, `${id}__C.png`));
  const base = e.base ?? 'plate';
  if (!bases.has(base)) bases.set(base, await load(join(RAW, `${base}.png`)));
  const layer = makeLayer(W, C, crop(bases.get(base)!, e.rect), e.kind === 'cutout', CLEAN.test(id));
  const t = trimBox(layer);
  if (!t) continue;
  const trimmed = crop(layer, t);
  const rect: Rect = [e.rect[0] + t[0], e.rect[1] + t[1], e.rect[0] + t[2], e.rect[1] + t[3]];
  await save(trimmed, join(OUT, `${id}.png`));
  // The object's own coverage, without its shadow, on the same rect: the hover outline traces it.
  const cov = crop(C, t);
  for (let i = 0; i < cov.data.length; i += 4) cov.data[i] = cov.data[i + 1] = cov.data[i + 2] = 1;
  await save(cov, join(OUT, `${id}__cov.png`));
  const hit = hitBox(C, e.rect) ?? rect;
  out[id] = { rect, hit, depth: e.depth, group: e.group, state: e.state, file: `${id}.png`, cov: `${id}__cov.png`, kind: e.kind ?? 'layer' };
}
for (const [id, e] of Object.entries(manifest.masks)) {
  if (ONLY && !ONLY.has(id)) continue;
  const C = await load(join(RAW, `mask__${id}.png`));
  for (let i = 0; i < C.data.length; i += 4) C.data[i] = C.data[i + 1] = C.data[i + 2] = 1;
  const t = trimBox(C);
  if (!t) continue;
  await save(crop(C, t), join(OUT, `mask__${id}.png`));
  out[`mask__${id}`] = { rect: [e.rect[0] + t[0], e.rect[1] + t[1], e.rect[0] + t[2], e.rect[1] + t[3]], depth: e.depth, group: e.group, state: e.state, file: `mask__${id}.png` };
}
if (!ONLY || ONLY.has('plate')) await save(plate, join(OUT, 'plate.png'));
const others = ONLY ? (JSON.parse(readFileSync(join(OUT, 'layers.json'), 'utf8')) as { layers: typeof out }).layers : {};
writeFileSync(join(OUT, 'layers.json'), JSON.stringify({ artboard, mood, size: manifest.size, layers: { ...others, ...out } }, null, 1));
console.log(`composed ${Object.keys(out).length} layers and masks into ${OUT}`);

// What the page loads: AVIF (WebP fallback) at the served widths. Desktop is rendered 2560 wide and
// served at 2560 (sharp screens) and 1920; the phone at its full 1080 x 1920. Never below 1920 x 1080
// (owner, 2026-12-12, #63). Rects in the layout are fractions of the artboard, so every width uses
// the same layout.
const WIDTHS = artboard === 'desktop' ? [2560, 1920] : [1080];
const PUB = join('public/art/house2d', mood, artboard);
mkdirSync(PUB, { recursive: true });
const DEFAULT_STATE: Record<string, string> = { toybox: 'closed', mailbox: 'closed', folder_box: 'rest', trophy_shelf: 'rest', papers_education: 'rest', papers_interests: 'rest', desk_laptop: 'rest', bridge: 'rest', engine: 'parked', door: 'ajar' };
const firstView = new Set(['plate', ...Object.entries(out).filter(([id, l]) => !id.startsWith('mask__') && DEFAULT_STATE[l.group] === l.state).map(([id]) => id)]);
const firstViewBytes: Record<number, number> = {};
const files: (readonly [string, string])[] = ONLY && !ONLY.has('plate') ? [] : [['plate', 'plate.png']];
// the toys' hover frames (Step 5, #80) keep the outline they have at rest: no outline file of their own
const NO_OUTLINE = /^(block_.*__tide_\d|flask_.*__blink|controller__(lit|stick_\d)|photo_prints__(stack|fan_\d|shuffle_\d))$/;
for (const [id, l] of Object.entries(out)) {
  files.push([id, l.file]);
  if (l.cov && !NO_OUTLINE.test(id)) files.push([`${id}__cov`, l.cov]);
}
for (const [id, file] of files) {
  const src = join(OUT, file);
  const meta = await sharp(src).metadata();
  for (const width of WIDTHS) {
    const w = Math.max(1, Math.round((meta.width! * width) / manifest.size[0]));
    const img = sharp(src).resize(w, null, { kernel: 'lanczos3' });
    const base = join(PUB, `${id}-${width}`);
    await img.clone().avif({ quality: id === 'plate' ? 62 : 66, effort: 6 }).toFile(`${base}.avif`);
    await img.clone().webp({ quality: 80, alphaQuality: 90 }).toFile(`${base}.webp`);
    if (firstView.has(id)) firstViewBytes[width] = (firstViewBytes[width] ?? 0) + statSync(`${base}.avif`).size;
  }
}
const BUDGET = artboard === 'desktop' ? 400 * 1024 : 260 * 1024; // phone was 220 KB; lighter compression (#63)
for (const [width, bytes] of Object.entries(firstViewBytes))
  console.log(`first view ${artboard} ${mood} at ${width}: ${(bytes / 1024).toFixed(0)} KB AVIF (budget ${BUDGET / 1024} KB) ${bytes <= BUDGET ? 'OK' : 'OVER'}`);

if (CHECK && existsSync(join(RAW, 'reference.png'))) {
  // The default view: every set piece in its rest state, toys still in the box. Far to near.
  const stack = Object.entries(out)
    .filter(([id, l]) => !id.startsWith('mask__') && DEFAULT_STATE[l.group] === l.state)
    .sort((a, b) => b[1].depth - a[1].depth);
  const comp = { data: Float32Array.from(plate.data), width: plate.width, height: plate.height };
  for (const [id, l] of stack) {
    const L = await load(join(OUT, l.file));
    const [x0, y0] = l.rect;
    for (let y = 0; y < L.height; y++)
      for (let x = 0; x < L.width; x++) {
        const s = (y * L.width + x) * 4, d = ((y0 + y) * comp.width + x0 + x) * 4, a = L.data[s + 3]!;
        for (let c = 0; c < 3; c++) comp.data[d + c] = L.data[s + c]! * a + comp.data[d + c]! * (1 - a);
      }
    console.log('  stacked', id);
  }
  const ref = await load(join(RAW, 'reference.png'));
  let sum = 0, big = 0;
  const diff = { data: new Float32Array(comp.data.length), width: comp.width, height: comp.height };
  for (let i = 0; i < comp.data.length; i += 4) {
    const d = (Math.abs(comp.data[i]! - ref.data[i]!) + Math.abs(comp.data[i + 1]! - ref.data[i + 1]!) + Math.abs(comp.data[i + 2]! - ref.data[i + 2]!)) / 3;
    sum += d; if (d > 0.04) big++;
    diff.data[i] = diff.data[i + 1] = diff.data[i + 2] = Math.min(1, d * 8); diff.data[i + 3] = 1;
  }
  const n = comp.data.length / 4;
  await save(comp, join(OUT, 'check_composite.png'));
  await save(diff, join(OUT, 'check_diff_x8.png'));
  console.log(`check: mean difference ${(sum / n * 255).toFixed(2)} / 255; pixels off by more than 10/255: ${(big / n * 100).toFixed(2)}%`);
}
