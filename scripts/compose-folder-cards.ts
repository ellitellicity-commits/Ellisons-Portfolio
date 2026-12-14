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
  for (const f of m.folders) {
    const img = sharp(join(dir, `${f}.png`)).resize({ width: 640 }).toColourspace('srgb');
    const base = join(pub, `${f}-640`);
    const a = await img.clone().avif({ quality: 55, effort: 6 }).toFile(`${base}.avif`);
    await img.clone().webp({ quality: 80, alphaQuality: 90 }).toFile(`${base}.webp`);
    bytes += a.size;
  }
  console.log(`folders ${mood}: ${m.folders.length} cards, ${(bytes / 1024).toFixed(1)} KB (AVIF)`);
  items ??= m.folders;
}
if (items)
  for (const artboard of ['desktop', 'phone'] as const) {
    const path = `src/generated/house2d-layout-${artboard}.json`;
    const layout = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    layout.carousels = { folder_box: { items } };
    writeFileSync(path, JSON.stringify(layout));
  }
