/**
 * The talking flasks (#100): art/scripts/render_flask_frames.py's pictures as AVIF and WebP.
 *   npx tsx scripts/compose-flasks.ts   ->  public/art/house2d/<mood>/flasks/<flask>_<face>.(avif|webp) and, once for both
 *   moods, public/art/house2d/flasks/(bubble|z).webp
 * The faces are crops laid over the first picture: their edges are feathered, so no box is ever seen.
 */
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const IN = 'art/exports/house2d/raw/flasks', OUT = 'public/art/house2d';
mkdirSync(`${OUT}/flasks`, { recursive: true });
for (const n of ['bubble', 'z']) await sharp(`${IN}/lamplit/${n}.png`).resize(128).webp({ quality: 82, alphaQuality: 90 }).toFile(`${OUT}/flasks/${n}.webp`);
for (const mood of ['lamplit', 'daylight']) {
  let bytes = 0;
  mkdirSync(`${OUT}/${mood}/flasks`, { recursive: true });
  const names = readdirSync(`${IN}/${mood}`).filter((f) => /^flask_.*\.png$/.test(f)).map((f) => f.slice(0, -4));
  await Promise.all(names.map(async (n) => {
    const { data, info } = await sharp(`${IN}/${mood}/${n}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const edge = 14;
    if (!n.endsWith('_rest'))
      for (let y = 0; y < info.height; y++)
        for (let x = 0; x < info.width; x++) {
          const i = (y * info.width + x) * 4 + 3, d = Math.min(x, y, info.width - 1 - x, info.height - 1 - y);
          data[i] = Math.round(data[i]! * Math.min(1, d / edge));
        }
    const img = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }), f = `${OUT}/${mood}/flasks/${n}`;
    bytes += (await img.clone().avif({ quality: 62 }).toFile(`${f}.avif`)).size;
    await img.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(`${f}.webp`);
  }));
  console.log(`${mood}: ${names.length} pictures, ${Math.round(bytes / 1024)} KB as AVIF`);
}
