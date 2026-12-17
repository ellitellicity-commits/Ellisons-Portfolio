// The toy box's engraving as a mask, for the 2D house's "letters light up on first open" (DESIGN.md,
// Motion and reaction details, Toy box; Step 5, #80). Taken from the Blender render itself (the
// toy box's closed layer): the painted "Ellison's Toys" fill is warm and saturated, so keying it
// out gives the letters exactly as rendered. The oak lid has the same hue, so only small separate
// shapes are kept (each letter is its own; the lid is one big one), and specks are dropped.
//
//   npx tsx scripts/build-engraving-mask.ts
//
// Writes public/art/house2d/masks/<artboard>/engraving.webp (white letters on transparent, the size
// of the toy box's layer) for desktop and phone.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const SETS = [
  { artboard: 'desktop', width: 2560 },
  { artboard: 'phone', width: 1080 },
];
// where the front's lettering can be, as fractions of the toy box layer (checked on both artboards)
const BAND = { y0: 0.35, y1: 0.85, x0: 0.05, x1: 0.95 };

for (const { artboard, width } of SETS) {
  const src = join(root, `public/art/house2d/lamplit/${artboard}/toybox__closed-${width}.webp`);
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const out = Buffer.alloc(w * h * 4);
  let n = 0;
  for (let y = 0; y < h; y++) {
    const fy = y / h;
    for (let x = 0; x < w; x++) {
      const fx = x / w;
      const i = (y * w + x) * 4;
      if (fy < BAND.y0 || fy > BAND.y1 || fx < BAND.x0 || fx > BAND.x1 || data[i + 3]! < 200) continue;
      const r = data[i]! / 255, g = data[i + 1]! / 255, b = data[i + 2]! / 255;
      const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
      const sat = hi > 0 ? (hi - lo) / hi : 0;
      // warm and saturated: red highest, then green, then blue (the cream front is near grey)
      const a = Math.min(1, Math.max(0, (sat - 0.22) / 0.12)) * (r >= g && g >= b ? 1 : 0);
      if (a <= 0) continue;
      out[i] = out[i + 1] = out[i + 2] = 255;
      out[i + 3] = Math.round(a * 255);
      n++;
    }
  }
  // keep the letters: connected shapes no wider than 12% of the layer, larger than a speck
  const seen = new Int32Array(w * h).fill(-1);
  const on = (p: number) => out[p * 4 + 3]! >= 128;
  const stack: number[] = [];
  let kept = 0;
  for (let p0 = 0; p0 < w * h; p0++) {
    if (seen[p0] !== -1 || !on(p0)) continue;
    const pts: number[] = [];
    let minX = w, maxX = 0, minY = h, maxY = 0;
    stack.push(p0);
    seen[p0] = p0;
    while (stack.length) {
      const p = stack.pop()!;
      pts.push(p);
      const x = p % w, y = (p - x) / w;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1])
        if (q >= 0 && seen[q] === -1 && on(q)) {
          seen[q] = p0;
          stack.push(q);
        }
    }
    const letter = maxX - minX < w * 0.12 && maxX - minX > w * 0.004 && maxY - minY < h * 0.12 && maxY - minY > h * 0.012 && pts.length > 20;
    if (letter) kept++;
    // soft edges (alpha under 128) of a dropped shape go too: clear its 1 px rim
    else for (const p of pts) for (const q of [p, p - 1, p + 1, p - w, p + w]) if (q >= 0 && q < w * h) out[q * 4 + 3] = 0;
  }
  // what is left under 128 alpha and not touching a kept letter is a stray rim: drop it
  for (let p = 0; p < w * h; p++) {
    if (out[p * 4 + 3]! === 0 || on(p)) continue;
    const x = p % w;
    const near = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w].some((q) => q >= 0 && q < w * h && on(q));
    if (!near) out[p * 4 + 3] = 0;
  }
  console.log(`${artboard}: ${kept} letter shapes`);
  const dir = join(root, `public/art/house2d/masks/${artboard}`);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'engraving.webp');
  await sharp(out, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 80, alphaQuality: 90 }).toFile(file);
  console.log(`${artboard}: ${n} letter pixels -> ${file}`);
}
