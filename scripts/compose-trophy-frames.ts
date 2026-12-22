/**
 * The moves drawn over the flat house's close-ups (Step 5, #80): encodes the frames of
 * art/scripts/render_trophy_frames.py (object 11) and render_desk_frames.py (the papers, object 12) for the
 * web and puts their rects into each artboard's layout.
 *
 *   public/art/house2d/<mood>/<artboard>/<trophies|desk>/<frame>-<width>.(avif|webp)
 *   src/generated/house2d-layout-<artboard>.json  closeups.<trophy_shelf|desk>.frames.<frame> = [x0, y0, x1, y1] (fractions)
 *
 * Each crop is feathered into the close-up at its edges, so the renders' last grain never draws a box.
 *   npx tsx scripts/compose-trophy-frames.ts [trophy_shelf|desk]     (after compose-closeups.ts, which rewrites `closeups`)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const CLOSEUP = process.argv[2] ?? 'trophy_shelf';
const FOLDER = { trophy_shelf: 'trophies', desk: 'desk' }[CLOSEUP];
if (!FOLDER) throw new Error(`no moves for ${CLOSEUP}`);
const RAW = `art/exports/house2d/raw/closeup/${CLOSEUP}`;
const WIDTHS = { desktop: [2560, 1920], phone: [1080] } as const; // as the close-up (compose-closeups.ts)

for (const artboard of ['desktop', 'phone'] as const) {
  const path = `src/generated/house2d-layout-${artboard}.json`;
  const layout = JSON.parse(readFileSync(path, 'utf8')) as { closeups?: Record<string, { frames?: Record<string, number[]>; screen?: number[][] }> };
  for (const mood of ['lamplit', 'daylight'] as const) {
    const dir = join(RAW, artboard, mood);
    if (!existsSync(join(dir, 'frames.json'))) {
      console.log(`${artboard} ${mood}: not rendered, skipped`);
      continue;
    }
    const rects = JSON.parse(readFileSync(join(dir, 'frames.json'), 'utf8')) as Record<string, [number, number, number, number]>;
    // the laptop (render_laptop_frames.py, desktop only): four crops, and the view close on it, a full frame
    const laptop = existsSync(join(dir, 'laptop.json')) ? (JSON.parse(readFileSync(join(dir, 'laptop.json'), 'utf8')) as { rect: [number, number, number, number]; quad: number[][] }) : null;
    if (laptop) {
      for (let i = 1; i <= 4; i++) rects[`desk_laptop__open_${i}`] = laptop.rect;
      rects.desk_laptop__open = [0, 0, 1, 1];
    }
    const out = join('public/art/house2d', mood, artboard, FOLDER);
    mkdirSync(out, { recursive: true });
    let bytes = 0;
    for (const [name, r] of Object.entries(rects))
      for (const width of WIDTHS[artboard]) {
        const w = Math.round((r[2] - r[0]) * width);
        const { data, info } = await sharp(join(dir, name.startsWith('desk_laptop') ? 'laptop' : 'frames', `${name}.png`)).resize({ width: w }).toColourspace('srgb').removeAlpha().raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
        const edge = Math.max(3, Math.round(width * 0.008));
        const rgba = Buffer.alloc(info.width * info.height * 4);
        for (let y = 0; y < info.height; y++)
          for (let x = 0; x < info.width; x++) {
            const i = y * info.width + x, d = Math.min(x, y, info.width - 1 - x, info.height - 1 - y);
            for (let c = 0; c < 3; c++) rgba[i * 4 + c] = data[i * info.channels + c]!;
            rgba[i * 4 + 3] = r[2] - r[0] === 1 ? 255 : Math.round(255 * Math.min(1, d / edge));
          }
        const img = sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } });
        const base = join(out, `${name}-${width}`);
        bytes += (await img.clone().avif({ quality: 62, effort: 6 }).toFile(`${base}.avif`)).size;
        await img.clone().webp({ quality: 80 }).toFile(`${base}.webp`);
      }
    const closeup = layout.closeups?.[CLOSEUP];
    if (mood === 'lamplit' && closeup && laptop) closeup.screen = laptop.quad.map((p) => p.map((v) => Math.round(v * 1e4) / 1e4));
    if (mood === 'lamplit' && closeup)
      closeup.frames = Object.fromEntries(Object.entries(rects).map(([k, r]) => [k, r.map((v) => Math.round(v * 1e4) / 1e4)]));
    console.log(`${artboard} ${mood}: ${Object.keys(rects).length} frames, ${Math.round(bytes / 1024)} KB avif, ${readdirSync(out).length} files`);
  }
  writeFileSync(path, JSON.stringify(layout));
}
