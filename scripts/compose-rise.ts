/**
 * Runonrise's mascot (art/scripts/render_rise.py), one still a pose, as AVIF and WebP.
 *   npx tsx scripts/compose-rise.ts   ->  public/art/house2d/rise/<pose>.(avif|webp)
 */
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const IN = 'art/exports/house2d/raw/rise', OUT = 'public/art/house2d/rise', PX = 384;
mkdirSync(OUT, { recursive: true });
let bytes = 0;
// the seated ones carry their shadow on the folder: it fades out before the picture ends
const fade = (v: number, from: number, to: number) => Math.max(0, Math.min(1, (v - from) / (to - from)));
const mask = Array.from({ length: PX * PX }, (_, i) => {
  const x = (i % PX) / PX, y = Math.floor(i / PX) / PX;
  return fade(x, 0.01, 0.13) * fade(1 - x, 0.01, 0.13) * fade(1 - y, 0.005, 0.05);
});
const poses = readdirSync(IN).filter((f) => f.endsWith('.png'));
for (const f of poses) {
  let img = sharp(`${IN}/${f}`).resize(PX, PX);
  if (f.startsWith('sit_')) {
    const { data } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < PX * PX; i++) if (data[i * 4 + 3]! < 235) data[i * 4 + 3] = Math.round(data[i * 4 + 3]! * mask[i]!); // (its shadow, never its own colours)
    img = sharp(data, { raw: { width: PX, height: PX, channels: 4 } });
  }
  const to = `${OUT}/${f.slice(0, -4)}`;
  bytes += (await img.clone().avif({ quality: 60 }).toFile(`${to}.avif`)).size;
  await img.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(`${to}.webp`);
}
console.log(`${poses.length} poses, ${Math.round(bytes / 1024)} KB as AVIF`);
