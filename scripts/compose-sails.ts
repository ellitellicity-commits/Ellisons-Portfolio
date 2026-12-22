/**
 * The hero folder's cutscene: art/scripts/render_sails.py's frames (one sail each, clear ground) as AVIF and WebP.
 *   npx tsx scripts/compose-sails.ts   ->  public/art/house2d/sails/sail_<1..3>_<0 full of wind .. 2 flat>.(avif|webp)
 */
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const IN = 'art/exports/house2d/raw/sails', OUT = 'public/art/house2d/sails';
mkdirSync(OUT, { recursive: true });
let bytes = 0;
for (const i of [1, 2, 3])
  for (const pose of [0, 1, 2]) {
    const img = sharp(`${IN}/sail_${i}_${pose}.png`), f = `${OUT}/sail_${i}_${pose}`;
    bytes += (await img.clone().avif({ quality: 62 }).toFile(`${f}.avif`)).size;
    await img.clone().webp({ quality: 84, alphaQuality: 90 }).toFile(`${f}.webp`);
  }
console.log(`9 sail frames, ${Math.round(bytes / 1024)} KB as AVIF`);
