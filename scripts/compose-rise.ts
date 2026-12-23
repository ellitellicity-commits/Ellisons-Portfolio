/**
 * Runonrise's mascot (art/scripts/render_rise.py), one still a pose, as AVIF and WebP.
 *   npx tsx scripts/compose-rise.ts   ->  public/art/house2d/rise/<pose>.(avif|webp)
 */
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const IN = 'art/exports/house2d/raw/rise', OUT = 'public/art/house2d/rise', PX = 384;
mkdirSync(OUT, { recursive: true });
let bytes = 0;
const poses = readdirSync(IN).filter((f) => f.endsWith('.png'));
for (const f of poses) {
  const img = sharp(`${IN}/${f}`).resize(PX, PX), to = `${OUT}/${f.slice(0, -4)}`;
  bytes += (await img.clone().avif({ quality: 60 }).toFile(`${to}.avif`)).size;
  await img.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(`${to}.webp`);
}
console.log(`${poses.length} poses, ${Math.round(bytes / 1024)} KB as AVIF`);
