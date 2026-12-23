/**
 * The controller held under its game menu (#100): art/scripts/render_controller_held.py's pictures as AVIF and WebP.
 *   npx tsx scripts/compose-controller.ts   ->  public/art/house2d/<mood>/controller/<frame>.(avif|webp)
 */
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

for (const mood of ['lamplit', 'daylight']) {
  const out = `public/art/house2d/${mood}/controller`;
  let bytes = 0;
  mkdirSync(out, { recursive: true });
  for (const f of ['rest', 'up', 'down', 'press']) {
    const img = sharp(`art/exports/house2d/raw/controller/${mood}/${f}.png`).resize(720);
    bytes += (await img.clone().avif({ quality: 62 }).toFile(`${out}/${f}.avif`)).size;
    await img.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(`${out}/${f}.webp`);
  }
  console.log(`${mood}: ${Math.round(bytes / 1024)} KB as AVIF`);
}
