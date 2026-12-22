/**
 * The plant game's sprites (#97): art/exports/plant-game/raw/*.png (art/scripts/render_plant_game.py)
 * to public/art/game/<name>.avif and .webp. The pot, the plant and what it wears stay in their one
 * shared frame (480 x 600), so they stack; the seven things are 192 x 192.
 *
 *   npx tsx scripts/compose-plant-game.ts
 */
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const RAW = 'art/exports/plant-game/raw', OUT = 'public/art/game';
mkdirSync(OUT, { recursive: true });
let total = 0;
for (const file of readdirSync(RAW).filter((f) => f.endsWith('.png'))) {
  const name = file.replace(/\.png$/, '');
  const { width, height } = await sharp(join(RAW, file)).metadata();
  const img = sharp(join(RAW, file)).toColourspace('srgb').resize(height! > width! ? 480 : 192, null, { kernel: 'lanczos3' });
  await img.clone().avif({ quality: 58, effort: 6 }).toFile(join(OUT, `${name}.avif`));
  await img.clone().webp({ quality: 82, effort: 6 }).toFile(join(OUT, `${name}.webp`));
  total += statSync(join(OUT, `${name}.avif`)).size;
}
console.log(`plant game: ${Math.round(total / 1024)} KB of AVIF in ${OUT}`);
