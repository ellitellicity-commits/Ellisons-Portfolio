/**
 * Loading screen layers for the page (ASSETS.md, "Render passes for the loading scene"; Step 3,
 * #41). Input: art/exports/loading/raw/ from art/scripts/render_loading.py (3840 x 2160 masters).
 *
 *   npx tsx scripts/compose-loading.ts [--quality 50]
 *
 * Writes, per artboard (desktop 1920 x 1080; phone = the central 9:16 strip at 1080 x 1920):
 * - public/art/loading/<artboard>/<layer>.avif and .webp (alpha), back to front
 * - public/art/loading/<artboard>/birds.avif/.webp, the six flap frames side by side
 * - public/art/loading/<artboard>/still.avif/.webp, every layer flattened (reduced motion)
 * - src/generated/loading-layout.json: layer order, sign panel corners and bird frame size per
 *   artboard (fractions of the artboard)
 * and checks the totals against the budgets (desktop 120 KB, phone 70 KB, AVIF layers + birds).
 */
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import { loadingCss } from './loading-css';

const RAW = 'art/exports/loading/raw';
const qi = process.argv.indexOf('--quality');
const QUALITY = qi > 0 ? Number(process.argv[qi + 1]) : 50;
const BUDGET = { desktop: 120 * 1024, phone: 70 * 1024 };

interface Manifest { size: [number, number]; layers: string[]; sign_panel: [number, number][]; bird_rect: [number, number, number, number] }
const m: Manifest = JSON.parse(readFileSync(join(RAW, 'manifest.json'), 'utf8'));
const [MW, MH] = m.size;
const STRIP_W = Math.round((MH * 9) / 16);
const STRIP_X = Math.round((MW - STRIP_W) / 2);

const ARTBOARDS = {
  desktop: { w: 1920, h: 1080, crop: { left: 0, top: 0, width: MW, height: MH } },
  phone: { w: 1080, h: 1920, crop: { left: STRIP_X, top: 0, width: STRIP_W, height: MH } },
} as const;

const layout: Record<string, unknown> = { generated_by: 'scripts/compose-loading.ts', layers: m.layers, artboards: {} };

for (const [name, ab] of Object.entries(ARTBOARDS) as [keyof typeof ARTBOARDS, (typeof ARTBOARDS)[keyof typeof ARTBOARDS]][]) {
  const dir = join('public/art/loading', name);
  mkdirSync(dir, { recursive: true });
  let total = 0;
  const flat: OverlayOptions[] = [];
  for (const layer of m.layers) {
    const img = sharp(join(RAW, `${layer}.png`)).extract(ab.crop).resize(ab.w, ab.h);
    const png = await img.clone().png().toBuffer();
    flat.push({ input: png });
    await sharp(png).avif({ quality: QUALITY, effort: 6 }).toFile(join(dir, `${layer}.avif`));
    await sharp(png).webp({ quality: QUALITY + 20, alphaQuality: 80 }).toFile(join(dir, `${layer}.webp`));
    total += statSync(join(dir, `${layer}.avif`)).size;
  }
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
  // reduced motion: one flattened still
  const still = await sharp({ create: { width: ab.w, height: ab.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } } })
    .composite(flat).png().toBuffer();
  await sharp(still).avif({ quality: QUALITY, effort: 6 }).toFile(join(dir, 'still.avif'));
  await sharp(still).webp({ quality: QUALITY + 20 }).toFile(join(dir, 'still.webp'));

  const toAb = ([x, y]: [number, number]): [number, number] => {
    const px = x * MW - ab.crop.left, py = y * MH - ab.crop.top;
    return [+(px / ab.crop.width).toFixed(4), +(py / ab.crop.height).toFixed(4)];
  };
  (layout.artboards as Record<string, unknown>)[name] = {
    size: [ab.w, ab.h],
    sign_panel: m.sign_panel.map(toAb),
    bird_frame: [fm.width, fm.height],
  };
  const ok = total <= BUDGET[name];
  console.log(`${name}: layers + birds ${(total / 1024).toFixed(1)} KB (budget ${BUDGET[name] / 1024} KB) ${ok ? 'OK' : 'OVER'}; still ${(statSync(join(dir, 'still.avif')).size / 1024).toFixed(1)} KB`);
}
writeFileSync('src/generated/loading-layout.json', JSON.stringify(layout, null, 1));
writeFileSync('src/generated/loading.css', loadingCss(m.layers, layout.artboards as Record<'desktop' | 'phone', { sign_panel: [number, number][]; bird_frame: [number, number]; size: [number, number] }>));

