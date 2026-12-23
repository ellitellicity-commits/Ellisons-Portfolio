/**
 * The plant game's sprites (#97): art/exports/plant-game/raw/*.png (art/scripts/render_plant_game.py)
 * to public/art/game/<name>.avif and .webp. The pot, the plant and what it wears stay in their one
 * shared frame (480 x 600), so they stack; the seven things are 192 x 192, the meadow 1536 x 656.
 *
 *   npx tsx scripts/compose-plant-game.ts
 */
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp, { type Sharp } from 'sharp';
import { FACES } from '../src/house/plant-game';

const RAW = 'art/exports/plant-game/raw', OUT = 'public/art/game';
mkdirSync(OUT, { recursive: true });
let total = 0;

// The cover, an old arcade game's title screen: the same renders, brought down to 124 x 110 big pixels, each
// sprite with hard edges and the dark outline old games drew, then 28 colours in all. The page draws it larger
// with `image-rendering: pixelated`.
{
  const W = 124, H = 110;
  const load = (name: string) => sharp(join(RAW, `${name}.png`)).toColourspace('srgb');
  const sprite = async (names: string[], h: number, left: number, top: number) => {
    const parts = await Promise.all(names.map((n) => load(n).resize(null, h, { kernel: 'lanczos3' }).ensureAlpha().png().toBuffer()));
    const one = parts.length > 1 ? await sharp(parts[0]!).composite(parts.slice(1).map((input) => ({ input }))).png().toBuffer() : parts[0]!;
    const { data, info } = await sharp(one).extend({ top: 1, bottom: 1, left: 1, right: 1, background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer({ resolveWithObject: true });
    const w = info.width, solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < info.height && data[(y * w + x) * 4 + 3]! > 120;
    const out = Buffer.alloc(data.length);
    for (let y = 0; y < info.height; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (solid(x, y)) data.copy(out, i, i, i + 3);
        else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) out.set([26, 24, 40], i);
        else continue;
        out[i + 3] = 255;
      }
    return { input: await sharp(out, { raw: { width: w, height: info.height, channels: 4 } }).png().toBuffer(), left: left - 1, top: top - 1 };
  };
  const field = await load('meadow').resize(null, H, { kernel: 'lanczos3' }).png().toBuffer();
  const wide = (await sharp(field).metadata()).width!;
  const back = await sharp(field).extract({ left: Math.round((wide - W) / 2), top: 0, width: W, height: H }).png().toBuffer();
  const ph = 66;
  const all = await Promise.all([
    sprite(['milk'], 30, 4, 50), sprite(['coffee'], 29, 92, 50), sprite(['joke'], 24, 10, 26), sprite(['song'], 24, 91, 25),
    sprite(['pot', 'plant_5', 'face_5_happy', 'wear_scarf', 'wear_sunglasses'], ph, Math.round(W / 2 - (ph * 0.8) / 2), 23),
  ]);
  const flat = await sharp(back).composite(all).modulate({ saturation: 1.45, brightness: 1.05 }).removeAlpha().png().toBuffer();
  const pixels = await sharp(flat).png({ palette: true, colours: 28, dither: 0 }).toBuffer();
  await sharp(pixels).webp({ lossless: true }).toFile(join(OUT, 'cover.webp')); // (smaller than AVIF for so few colours)

  // and the same in parts, for the cover that plays by itself (owner, 2026-12-23: "make the UI Thumbnail of the game
  // animated"): the field alone, the plant from sprout to bloom in one strip, and the five things in another
  const old = (img: Sharp) => img.modulate({ saturation: 1.45, brightness: 1.05 }).png().toBuffer().then((b: Buffer) => sharp(b).png({ palette: true, colours: 40, dither: 0 }).toBuffer());
  const keep = async (name: string, png: Buffer) => sharp(png).webp({ lossless: true }).toFile(join(OUT, `${name}.webp`));
  await keep('cover_field', await old(sharp(back).removeAlpha()));
  const strip = async (cells: Buffer[], w: number, h: number) => {
    const at = await Promise.all(cells.map(async (input, i) => {
      const m = await sharp(input).metadata();
      return { input, left: i * w + Math.floor((w - m.width!) / 2), top: h - m.height! };
    }));
    return old(sharp({ create: { width: w * cells.length, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(at));
  };
  const cell = (names: string[], h: number) => sprite(names, h, 0, 0).then((s) => s.input);
  const grown = await Promise.all([0, 1, 2, 3, 4].map((i) => cell(['pot', `plant_${i}`, `face_${i < 4 ? 'pot' : i}_${i % 2 ? 'happy' : 'ask'}`], ph)));
  await keep('cover_plant', await strip([...grown, await cell(['pot', 'plant_5', 'face_5_wow', 'wear_scarf', 'wear_sunglasses'], ph)], 56, 68));
  await keep('cover_things', await strip(await Promise.all(['milk', 'song', 'coffee', 'scarf', 'sunglasses'].map((n) => cell([n], 28))), 30, 30));
}

const faces = new Set(Object.entries(FACES).flatMap(([at, looks]) => looks.map((l) => `face_${at}_${l}`))); // (Blender makes them all)
for (const file of readdirSync(RAW).filter((f) => f.endsWith('.png'))) {
  const name = file.replace(/\.png$/, '');
  if (name.startsWith('face_') && !faces.has(name)) continue;
  const { width, height } = await sharp(join(RAW, file)).metadata();
  const img = sharp(join(RAW, file)).toColourspace('srgb').resize(name === 'meadow' ? 1536 : height! > width! ? 480 : 192, null, { kernel: 'lanczos3' });
  await img.clone().avif({ quality: 58, effort: 6 }).toFile(join(OUT, `${name}.avif`));
  await img.clone().webp({ quality: 82, effort: 6 }).toFile(join(OUT, `${name}.webp`));
  total += statSync(join(OUT, `${name}.avif`)).size;
}
console.log(`plant game: ${Math.round(total / 1024)} KB of AVIF in ${OUT}`);
