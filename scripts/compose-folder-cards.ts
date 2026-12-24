/**
 * The folder carousel's cards (#50; owner, 2026-12-12): encodes each folder's render from
 * art/scripts/render_folder_cards.py for the web and lists the folders in each artboard's layout.
 *
 *   public/art/house2d/<mood>/folders/<folder>-640.(avif|webp)
 *   src/generated/house2d-layout-<artboard>.json  carousels.folder_box.items = [front ... back]
 *
 * Run after the renders, and after export_layout.py (which rewrites the layout):
 *   npx tsx scripts/compose-folder-cards.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const RAW = 'art/exports/house2d/raw/folders';
let items: string[] | null = null;
for (const mood of ['lamplit', 'daylight'] as const) {
  const dir = join(RAW, mood);
  if (!existsSync(join(dir, 'manifest.json'))) {
    console.log(`folders ${mood}: not rendered, skipped`);
    continue;
  }
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as { folders: string[] };
  const pub = join('public/art/house2d', mood, 'folders');
  mkdirSync(pub, { recursive: true });
  let bytes = 0;
  for (const f of m.folders.filter((f) => f !== 'folder_04')) {
    let img = sharp(join(dir, `${f}.png`)).resize({ width: 640 }).toColourspace('srgb');
    if (f === 'folder_00_runonrise') {
      // its foil mark went dark in the room's light: the supplied file lies on it, in its own colours (#120), where the sails
      // leave it (House.tsx has the same numbers)
      const h = Math.round(0.3128 * 640), mark = await sharp('assets/brand/runonrise-mark.png').resize({ height: h }).png().toBuffer({ resolveWithObject: true });
      const under = await img.png().toBuffer();
      img = sharp(await sharp(under).composite([{ input: mark.data, left: Math.round(0.5005 * 640 - mark.info.width / 2), top: Math.round(0.6055 * 640 - h / 2) }]).png().toBuffer());
    }
    const base = join(pub, `${f}-640`);
    const a = await img.clone().avif({ quality: 55, effort: 6 }).toFile(`${base}.avif`);
    await img.clone().webp({ quality: 80, alphaQuality: 90 }).toFile(`${base}.webp`);
    bytes += a.size;
  }
  console.log(`folders ${mood}: ${m.folders.length} cards, ${(bytes / 1024).toFixed(1)} KB (AVIF)`);
  items ??= m.folders.filter((f) => f !== 'folder_04'); // (this site's own hangs on the front door: #125)
}
if (items)
  for (const artboard of ['desktop', 'phone'] as const) {
    const path = `src/generated/house2d-layout-${artboard}.json`;
    const layout = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    layout.carousels = { folder_box: { items } };
    writeFileSync(path, JSON.stringify(layout));
  }
