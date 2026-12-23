/**
 * The trophies held over their plaque (#100): art/scripts/render_trophy_held.py's pictures as AVIF and WebP.
 *   npx tsx scripts/compose-trophy-held.ts   ->  public/art/house2d/<mood>/trophies-held/<trophy>.(avif|webp) and
 *   public/art/house2d/trophies/plaque.webp
 */
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const IN = 'art/exports/house2d/raw/trophies-held', OUT = 'public/art/house2d';
mkdirSync(`${OUT}/trophies`, { recursive: true });
await sharp(`${IN}/plaque.png`).trim().webp({ quality: 86, alphaQuality: 90 }).toFile(`${OUT}/trophies/plaque.webp`);
for (const mood of ['lamplit', 'daylight']) {
  let bytes = 0;
  mkdirSync(`${OUT}/${mood}/trophies-held`, { recursive: true });
  for (const n of ['trophy_1_cup', 'trophy_2_bolt', 'trophy_3_plaque', 'trophy_4_medal']) {
    const img = sharp(`${IN}/${mood}/${n}.png`), f = `${OUT}/${mood}/trophies-held/${n}`;
    bytes += (await img.clone().avif({ quality: 62 }).toFile(`${f}.avif`)).size;
    await img.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(`${f}.webp`);
  }
  console.log(`${mood}: ${Math.round(bytes / 1024)} KB as AVIF`);
}
