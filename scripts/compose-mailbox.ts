/**
 * The mailbox face to face (#100): encodes art/scripts/render_mailbox_frames.py's view, moves and faces for the web
 * and puts their places into each artboard's layout.
 *
 *   public/art/house2d/<mood>/<artboard>/mailbox/<frame>-<width>.(avif|webp)
 *   src/generated/house2d-layout-<artboard>.json  mail = { body, face } (fractions, x0 y0 x1 y1)
 *
 * Each crop is feathered into the view at its edges, so the renders' last grain never draws a box.
 *   npx tsx scripts/compose-mailbox.ts     (after export_layout.py, which rewrites the layout)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

type Rect = [number, number, number, number];
const WIDTHS = { desktop: [2560, 1920], phone: [1080] } as const; // as the close-ups (compose-closeups.ts)

for (const artboard of ['desktop', 'phone'] as const) {
  const path = `src/generated/house2d-layout-${artboard}.json`;
  const layout = JSON.parse(readFileSync(path, 'utf8')) as { mail?: { body: number[]; face: number[] } };
  for (const mood of ['lamplit', 'daylight'] as const) {
    const dir = join('art/exports/house2d/raw/closeup/mailbox', artboard, mood);
    if (!existsSync(join(dir, 'frames.json'))) {
      console.log(`${artboard} ${mood}: not rendered, skipped`);
      continue;
    }
    const rects = JSON.parse(readFileSync(join(dir, 'frames.json'), 'utf8')) as Record<string, Rect>;
    const out = join('public/art/house2d', mood, artboard, 'mailbox');
    mkdirSync(out, { recursive: true });
    let bytes = 0;
    const jobs = [['closeup', [0, 0, 1, 1] as Rect] as const, ...Object.entries(rects)].flatMap(([name, r]) => WIDTHS[artboard].map((width) => async () => {
      const src = name === 'closeup' ? join(dir, 'closeup.png') : join(dir, 'frames', `${name}.png`);
      const { data, info } = await sharp(src).resize({ width: Math.round((r[2] - r[0]) * width) }).toColourspace('srgb').removeAlpha().raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
      const edge = Math.max(3, Math.round(width * 0.008)), whole = r[2] - r[0] === 1;
      const rgba = Buffer.alloc(info.width * info.height * 4);
      for (let y = 0; y < info.height; y++)
        for (let x = 0; x < info.width; x++) {
          const i = y * info.width + x, d = Math.min(x, y, info.width - 1 - x, info.height - 1 - y);
          for (let c = 0; c < 3; c++) rgba[i * 4 + c] = data[i * info.channels + c]!;
          rgba[i * 4 + 3] = whole ? 255 : Math.round(255 * Math.min(1, d / edge));
        }
      const img = sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } });
      const base = join(out, `${name}-${width}`);
      bytes += (await img.clone().avif({ quality: 62, effort: 5 }).toFile(`${base}.avif`)).size;
      await img.clone().webp({ quality: 80 }).toFile(`${base}.webp`);
    }));
    while (jobs.length) await Promise.all(jobs.splice(0, 4).map((j) => j()));
    if (mood === 'lamplit') layout.mail = { body: rects.sent!.map((v) => Math.round(v * 1e4) / 1e4), face: rects.talk_1!.map((v) => Math.round(v * 1e4) / 1e4) };
    console.log(`${artboard} ${mood}: ${Object.keys(rects).length + 1} pictures, ${Math.round(bytes / 1024)} KB avif`);
  }
  writeFileSync(path, JSON.stringify(layout));
}
