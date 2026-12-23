/**
 * The building blocks' popups (#100): art/scripts/render_block_frames.py's and render_block_intros.py's pictures for the web.
 *   npx tsx scripts/compose-blocks.ts   ->  public/art/house2d/<mood>/blocks/<block>_<frame>.(avif|webp) and, once for
 *   both moods and both views, public/art/house2d/intros/<prop>.webp
 */
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const IN = 'art/exports/house2d/raw', OUT = 'public/art/house2d';
const pngs = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4));
let bytes = 0;
mkdirSync(`${OUT}/intros`, { recursive: true });
for (const n of pngs(`${IN}/intros`)) bytes += (await sharp(`${IN}/intros/${n}.png`).webp({ quality: 80, alphaQuality: 88 }).toFile(`${OUT}/intros/${n}.webp`)).size;
console.log(`intros: ${Math.round(bytes / 1024)} KB`);
for (const mood of ['lamplit', 'daylight']) {
  bytes = 0;
  mkdirSync(`${OUT}/${mood}/blocks`, { recursive: true });
  const names = pngs(`${IN}/blocks/${mood}`);
  await Promise.all(names.map(async (n) => {
    const { data, info } = await sharp(`${IN}/blocks/${mood}/${n}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width < 900) // a part, laid over the first picture: its edge is feathered, so no box is ever seen
      for (let y = 0; y < info.height; y++)
        for (let x = 0; x < info.width; x++) {
          const i = (y * info.width + x) * 4 + 3;
          data[i] = Math.round(data[i]! * Math.min(1, Math.min(x, y, info.width - 1 - x, info.height - 1 - y) / 12));
        }
    const img = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }), f = `${OUT}/${mood}/blocks/${n}`;
    bytes += (await img.clone().avif({ quality: 60 }).toFile(`${f}.avif`)).size;
    await img.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(`${f}.webp`);
  }));
  console.log(`${mood}: ${names.length} pictures, ${Math.round(bytes / 1024)} KB as AVIF`);
}
