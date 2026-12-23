/**
 * Close-ups for the 2D house's drill-in (#50): encodes each render from art/scripts/render_closeup.py
 * for the web, and puts each part's rect into the artboard's layout as `closeups`.
 *
 *   public/art/house2d/<mood>/<artboard>/closeup_<name>-<width>.(avif|webp)
 *   src/generated/house2d-layout-<artboard>.json  closeups.<name>.parts.<part> = [x0, y0, x1, y1]
 *   (thousandths of the frame; the same in both moods, from the lamplit manifest)
 *
 * The room's own data for those parts goes: their hover masks and lifted states play behind the
 * close-up, which replaces them (the room shows the object at rest).
 *
 * Run after the close-up renders, and after export_layout.py (which rewrites the layout):
 *   npx tsx scripts/compose-closeups.ts [--only trophy_shelf]   (just that one; the others, and its moves' rects, stay)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const RAW = 'art/exports/house2d/raw/closeup';
const WIDTHS = { desktop: [2560, 1920], phone: [1080] } as const; // never below 1920 (#63)
// the folder box's close-up is kept for reference only: the folder carousel replaced it (#50), so its
// part silhouettes would be layout weight the house never reads (#63)
const REFERENCE_ONLY = new Set(['folder_box']);
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1]! : null;
type Manifest = { size: [number, number]; parts: Record<string, [number, number, number, number]>; masks?: Record<string, [number, number, number, number]> };

if (!existsSync(RAW)) {
  console.log('no close-up renders yet');
  process.exit(0);
}
for (const artboard of ['desktop', 'phone'] as const) {
  const layoutPath = `src/generated/house2d-layout-${artboard}.json`;
  const layout = JSON.parse(readFileSync(layoutPath, 'utf8')) as {
    closeups?: Record<string, { parts: Record<string, number[]>; masks?: Record<string, number[]> }>;
    layers: Record<string, Record<string, unknown>>;
    shapes?: Record<string, number[]>;
  };
  if (!ONLY) layout.closeups = {};
  const closeups = (layout.closeups ??= {});
  for (const name of readdirSync(RAW)) {
    if (ONLY && name !== ONLY) continue;
    if (name === 'mailbox') continue; // its own faces and moves: compose-mailbox.ts
    for (const mood of ['lamplit', 'daylight'] as const) {
      const dir = join(RAW, name, artboard, mood);
      if (!existsSync(join(dir, 'closeup.png'))) {
        console.log(`${name} ${artboard} ${mood}: not rendered, skipped`);
        continue;
      }
      const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Manifest;
      const pub = join('public/art/house2d', mood, artboard);
      mkdirSync(pub, { recursive: true });
      for (const width of WIDTHS[artboard]) {
        // 16-bit PNG in, 8-bit for the web; quality as the room's plate (compose-house2d.ts)
        const img = sharp(join(dir, 'closeup.png')).resize({ width }).toColourspace('srgb');
        const base = join(pub, `closeup_${name}-${width}`);
        await img.clone().avif({ quality: 62, effort: 6 }).toFile(`${base}.avif`);
        await img.clone().webp({ quality: 80 }).toFile(`${base}.webp`);
      }
      if (mood === 'lamplit') {
        closeups[name] = {
          ...(ONLY ? closeups[name] : {}),
          parts: Object.fromEntries(Object.entries(m.parts).map(([k, r]) => [k, r.map((v) => Math.round(v * 1000))])),
        };
        // each part's own silhouette, for a hover and focus ring in its shape (owner, 2026-12-12):
        // the coverage render (render_closeup.py), alpha kept, at the largest served width
        if (m.masks && !REFERENCE_ONLY.has(name)) {
          const mdir = join('public/art/house2d/masks', artboard);
          mkdirSync(mdir, { recursive: true });
          const masks: Record<string, number[]> = {};
          for (const [part, r] of Object.entries(m.masks)) {
            const src = join(dir, `mask__${part}.png`);
            if (!existsSync(src)) continue;
            const w = Math.max(8, Math.round((r[2] - r[0]) * WIDTHS[artboard][0]));
            await sharp(src).resize({ width: w }).toColourspace('srgb').webp({ quality: 60, alphaQuality: 80 }).toFile(join(mdir, `closeup_${name}__${part}.webp`));
            masks[part] = r.map((v) => Math.round(v * 1000));
          }
          closeups[name].masks = masks;
        }
      }
      let dropped = 0;
      for (const part of Object.keys(m.parts))
        for (const id of [`mask__${part}`, `${name}__${part}_lifted`]) {
          if (layout.layers[mood]?.[id]) dropped++;
          delete layout.layers[mood]?.[id];
          delete layout.shapes?.[id];
        }
      if (dropped) console.log(`  ${mood}: ${dropped} room layers replaced by the close-up, dropped`);
      console.log(`${name} ${artboard} ${mood}: encoded`);
    }
  }
  writeFileSync(layoutPath, JSON.stringify(layout));
}
