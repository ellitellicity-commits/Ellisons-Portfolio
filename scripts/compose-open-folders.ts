/**
 * The open folders of the flat house (owner, 2026-12-25): art/scripts/render_open_folders.py's pictures for the web, once
 * for both moods.
 *   npx tsx scripts/compose-open-folders.ts   ->  public/art/house2d/folders-open/<name>.webp
 */
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const IN = 'art/exports/house2d/raw/folders-open', OUT = 'public/art/house2d/folders-open';
mkdirSync(OUT, { recursive: true });
let bytes = 0;
for (const f of readdirSync(IN).filter((n) => n.endsWith('.png'))) {
  const { size } = await sharp(`${IN}/${f}`).webp({ quality: 84, alphaQuality: 92 }).toFile(`${OUT}/${f.replace('.png', '.webp')}`);
  bytes += size;
}
console.log(`open folders: ${Math.round(bytes / 1024)} KB`);
