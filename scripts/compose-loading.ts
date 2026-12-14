/**
 * Loading screen layers for the page (ASSETS.md, "Render passes for the loading scene"; Step 3,
 * #41). Input: art/exports/loading/raw/ from art/scripts/render_loading.py (3840 x 2160 masters).
 *
 *   npx tsx scripts/compose-loading.ts [--quality 50]
 *
 * Writes, per artboard (desktop 1920 x 1080; phone = the central 9:16 strip at 1080 x 1920):
 * - public/art/loading/<artboard>/back.avif/.webp (every static layer, flattened) and the moving
 *   layer (foreground) with alpha
 * - public/art/loading/<artboard>/birds.avif/.webp, the six flap frames side by side
 * - public/art/loading/<artboard>/petals.avif/.webp, the falling petal's eight tumble frames
 * - src/generated/loading-layout.json: layer order, sign panel corners, bird frame size and the
 *   falling petals' paths per artboard (fractions of the artboard)
 * and checks the totals against the budgets (desktop 120 KB, phone 70 KB, AVIF layers + birds).
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import { artVersion } from './art-version';
import { loadingCss } from './loading-css';
import { pickPetals, writePetalSheet, type PetalPath } from './loading-petals';

const RAW = 'art/exports/loading/raw';
const qi = process.argv.indexOf('--quality');
const QUALITY = qi > 0 ? Number(process.argv[qi + 1]) : 50;
const BUDGET = { desktop: 340 * 1024, phone: 300 * 1024 }; // owner, 2026-12-12 (#63): full 1920 x 1080 / 1080 x 1920, quality first

interface Manifest { size: [number, number]; layers: string[]; sign_panel: [number, number][]; bird_rect: [number, number, number, number]; petal_pool: PetalPath[]; petal_cell_m: number }
const m: Manifest = JSON.parse(readFileSync(join(RAW, 'manifest.json'), 'utf8'));
const [MW, MH] = m.size;
const STRIP_W = Math.round((MH * 9) / 16);
const STRIP_X = Math.round((MW - STRIP_W) / 2);

// Only the grass and flowers sway (DESIGN.md, Loading screen, Motion), so every other layer is
// flattened into one static "back" image: ten separate alpha layers cost three to five times the
// bytes of one flattened picture of this lacy scene, far past the budgets. The birds and the
// falling petals are sprites drawn over it (owner, 2026-12-13: petals fall from the trees).
const MOVING = ['foreground'];
const STATIC = m.layers.filter((l) => !MOVING.includes(l));
const OUT_LAYERS = ['back', ...MOVING.filter((l) => m.layers.includes(l))];
const Q0 = Number(process.env.Q0 ?? 50), Q1 = Number(process.env.Q1 ?? 45);
const ARTBOARDS = {
  // petals: how many fall, and where they may start and land (fractions of the master width): the
  // phone set stays inside what a 390 x 844 phone shows of the central strip
  desktop: { w: 1920, h: 1080, back: [1920, 1080], moving: [1920, 1080], q: [Q0, Q1], crop: { left: 0, top: 0, width: MW, height: MH }, petals: [26, 0.01, 0.99] },
  phone: { w: 1080, h: 1920, back: [1080, 1920], moving: [1080, 1920], q: [Q0, Q1], crop: { left: STRIP_X, top: 0, width: STRIP_W, height: MH }, petals: [12, 0.365, 0.635] },
} as const;

const layout: Record<string, unknown> = { generated_by: 'scripts/compose-loading.ts', layers: OUT_LAYERS, artboards: {} };

for (const [name, ab] of Object.entries(ARTBOARDS) as [keyof typeof ARTBOARDS, (typeof ARTBOARDS)[keyof typeof ARTBOARDS]][]) {
  const dir = join('public/art/loading', name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let total = 0;
  const flat: OverlayOptions[] = [];
  const crops: Record<string, Buffer> = {};
  for (const layer of m.layers) {
    crops[layer] = await sharp(join(RAW, `${layer}.png`)).extract(ab.crop).resize(ab.w, ab.h).png().toBuffer();
    flat.push({ input: crops[layer] });
  }
  const write = async (png: Buffer, file: string, [w, h]: readonly [number, number], q: number, alpha: boolean) => {
    const img = sharp(png).resize(w, h);
    await img.clone().avif({ quality: q, effort: 6 }).toFile(join(dir, `${file}.avif`));
    await img.clone().webp({ quality: q + 25, ...(alpha ? { alphaQuality: 70 } : {}) }).toFile(join(dir, `${file}.webp`));
    total += statSync(join(dir, `${file}.avif`)).size;
  };
  const back = await sharp({ create: { width: ab.w, height: ab.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } } })
    .composite(STATIC.map((l) => ({ input: crops[l]! }))).flatten().png().toBuffer();
  await write(back, 'back', ab.back, ab.q[0], false);
  for (const l of MOVING) if (crops[l]) await write(crops[l], l, ab.moving, ab.q[1], true);
  // birds: six frames side by side, at the artboard's scale
  const scale = ab.w / ab.crop.width;
  const frames: Buffer[] = [];
  for (let f = 1; f <= 6; f++) {
    const meta = await sharp(join(RAW, `bird_${f}.png`)).metadata();
    frames.push(await sharp(join(RAW, `bird_${f}.png`)).resize(Math.max(1, Math.round(meta.width! * scale))).png().toBuffer());
  }
  const fm = await sharp(frames[0]).metadata();
  await sharp({ create: { width: fm.width! * 6, height: fm.height!, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(frames.map((input, i) => ({ input, left: i * fm.width!, top: 0 })))
    .png().toBuffer()
    .then(async (sheet) => {
      await sharp(sheet).avif({ quality: QUALITY, effort: 6 }).toFile(join(dir, 'birds.avif'));
      await sharp(sheet).webp({ quality: QUALITY + 20 }).toFile(join(dir, 'birds.webp'));
    });
  total += statSync(join(dir, 'birds.avif')).size;
  await writePetalSheet(RAW, dir, QUALITY);
  total += statSync(join(dir, 'petals.avif')).size;
  const [count, xMin, xMax] = ab.petals;
  const petals = pickPetals(m.petal_pool, count, m.petal_cell_m, xMin, xMax, ab.crop.left / MW, ab.crop.width / MW);
  const toAb = ([x, y]: [number, number]): [number, number] => {
    const px = x * MW - ab.crop.left, py = y * MH - ab.crop.top;
    return [+(px / ab.crop.width).toFixed(4), +(py / ab.crop.height).toFixed(4)];
  };
  (layout.artboards as Record<string, unknown>)[name] = {
    size: [ab.w, ab.h],
    sign_panel: m.sign_panel.map(toAb),
    bird_frame: [fm.width, fm.height],
    petals,
  };
  const ok = total <= BUDGET[name];
  console.log(`${name}: back + moving layers + birds ${(total / 1024).toFixed(1)} KB (budget ${BUDGET[name] / 1024} KB) ${ok ? 'OK' : 'OVER'}`);
}
// the art's fingerprint, on every URL of it (the boot script's preloads and the stylesheet)
(layout as Record<string, unknown>).v = artVersion(...Object.keys(ARTBOARDS).map((n) => join('public/art/loading', n)));
writeFileSync('src/generated/loading-layout.json', JSON.stringify(layout, null, 1));
writeFileSync('src/generated/loading.css', loadingCss(OUT_LAYERS, layout.artboards as Parameters<typeof loadingCss>[1], layout.v as string));

