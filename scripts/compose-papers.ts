/**
 * The papers' popup (#100): art/scripts/render_paper_props.py's pictures for the web, once for both moods and both views.
 *   npx tsx scripts/compose-papers.ts   ->  public/art/house2d/papers/<name>.webp
 */
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const IN = 'art/exports/house2d/raw/papers', OUT = 'public/art/house2d/papers';
mkdirSync(OUT, { recursive: true });
let bytes = 0;
for (const f of readdirSync(IN).filter((n) => n.endsWith('.png'))) {
  const { size } = await sharp(`${IN}/${f}`).webp({ quality: 82, alphaQuality: 90 }).toFile(`${OUT}/${f.replace('.png', '.webp')}`);
  bytes += size;
}
console.log(`papers: ${Math.round(bytes / 1024)} KB`);
