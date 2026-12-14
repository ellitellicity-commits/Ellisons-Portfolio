/**
 * The welcome note's paper and the "Welcome note" tag (art/scripts/render_note_art.py) for the page
 * (#46, #50): encodes them and checks the text's contrast on the colours the renders came out as.
 *
 *   public/art/house2d/ui/note-paper-960.(avif|webp)   drawn by CSS border-image, nine slices
 *   public/art/house2d/ui/note-tag-560.(avif|webp)
 *
 * The text (ink, room-paneling-deep) sits on the paper's middle and on the tag's kraft, right of the
 * hole. Fails if either falls under 4.5:1 (WCAG AA for body text), so a re-render that comes out
 * darker cannot ship unnoticed.
 *
 * Run after the render:  npx tsx scripts/compose-note.ts
 */
import { existsSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';

const RAW = 'art/exports/note/raw';
const PUB = 'public/art/house2d/ui';
const INK = [0x13, 0x1c, 0x26] as const; // room-paneling-deep (--ink)

const lum = ([r, g, b]: readonly number[]) => {
  const c = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c(r!) + 0.7152 * c(g!) + 0.0722 * c(b!);
};
const contrast = (a: readonly number[], b: readonly number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

/** The darkest colour over a region (fractions of the image), where text can sit. */
async function darkest(file: string, [x0, y0, x1, y1]: readonly [number, number, number, number]) {
  const img = sharp(file).toColourspace('srgb');
  const { width, height } = await img.metadata();
  const left = Math.round(x0 * width!), top = Math.round(y0 * height!);
  const { data, info } = await img
    .extract({ left, top, width: Math.round((x1 - x0) * width!), height: Math.round((y1 - y0) * height!) })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let worst: number[] = [255, 255, 255];
  for (let i = 0; i < info.width * info.height; i++) {
    const px = [data[i * 3]!, data[i * 3 + 1]!, data[i * 3 + 2]!];
    if (lum(px) < lum(worst)) worst = px;
  }
  return worst;
}

if (!existsSync(`${RAW}/paper.png`) || !existsSync(`${RAW}/tag.png`)) {
  console.log('no note renders yet: run art/scripts/render_note_art.py');
  process.exit(1);
}
mkdirSync(PUB, { recursive: true });
let failed = false;
for (const [name, width, textArea] of [
  ['paper', 960, [0.2, 0.2, 0.8, 0.8]], // the middle, under the tape and inside the curl
  ['tag', 560, [0.3, 0.32, 0.86, 0.68]], // the kraft right of the hole
] as const) {
  const src = `${RAW}/${name}.png`;
  const worst = await darkest(src, textArea);
  const ratio = contrast(INK, worst);
  console.log(`${name}: darkest under the text rgb(${worst.join(', ')}), ink contrast ${ratio.toFixed(2)}:1`);
  if (ratio < 4.5) failed = true;
  const img = sharp(src).resize({ width }).toColourspace('srgb');
  await img.clone().avif({ quality: 60, effort: 6 }).toFile(`${PUB}/note-${name}-${width}.avif`);
  await img.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(`${PUB}/note-${name}-${width}.webp`);
}
if (failed) {
  console.error('the text would fall under 4.5:1 on a render: lighten it (build_note_art.py) and re-render');
  process.exit(1);
}
