/**
 * The island as pixel art, for the TV on the bookcase (owner, 2026-12-23, #125: "showing the outside, but as a 2D
 * pixelated art"). Nothing is drawn by hand: each picture is the loading scene's own Blender render
 * (art/exports/loading/raw, raw_night), cut to the screen's shape, made small and given a short palette.
 *
 *   npx tsx scripts/pixel-island.ts
 *
 * Writes art/textures/tv/island_{day,night}.png (the TV's picture in the room renders, each pixel 6 x 6, gitignored).
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { PIXELS, pixelate, stack } from './pixel-art';

const OUT = 'art/textures/tv';
mkdirSync(OUT, { recursive: true });
for (const time of ['day', 'night'] as const) {
  const small = await pixelate(await stack(time), PIXELS.tv);
  await sharp(small).resize(PIXELS.tv.w * 6, PIXELS.tv.h * 6, { kernel: 'nearest' }).png().toFile(join(OUT, `island_${time}.png`));
}
console.log('PIXEL ISLAND DONE');
