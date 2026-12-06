/**
 * Toy glyphs for panels, the plain view and the index (ASSETS.md, "Other renders"; Step 3, #41),
 * and the sticker art (each skill sticker without its label).
 * Input: art/exports/glyphs/raw/<section>.png (384 px masters from art/scripts/render_glyphs.py).
 * Output: public/art/glyphs/<section>-96 and -192, AVIF and PNG with alpha, trimmed to the
 * object and centred on a square so every glyph sits the same way.
 *
 *   npx tsx scripts/compose-glyphs.ts
 */
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const RAW = 'art/exports/glyphs/raw';
const OUT = 'public/art/glyphs';
mkdirSync(OUT, { recursive: true });

for (const file of readdirSync(RAW).filter((f) => f.endsWith('.png'))) {
  const section = file.replace(/\.png$/, '');
  const trimmed = await sharp(join(RAW, file)).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  const side = Math.max(trimmed.info.width, trimmed.info.height);
  const square = await sharp(trimmed.data)
    .extend({
      top: Math.floor((side - trimmed.info.height) / 2), bottom: Math.ceil((side - trimmed.info.height) / 2),
      left: Math.floor((side - trimmed.info.width) / 2), right: Math.ceil((side - trimmed.info.width) / 2),
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png().toBuffer();
  for (const size of [96, 192]) {
    const img = sharp(square).resize(size, size, { kernel: 'lanczos3' });
    await img.clone().avif({ quality: 60, effort: 6 }).toFile(join(OUT, `${section}-${size}.avif`));
    await img.clone().png({ compressionLevel: 9, palette: true }).toFile(join(OUT, `${section}-${size}.png`));
  }
  console.log('glyph', section);
}

// Sticker art (checkpoint 3): each skill sticker without its label, which is always DOM text.
// Two heights for the panels' sticker rows: 48 and 96 px, AVIF and PNG with alpha.
const SRAW = 'art/exports/stickers/raw';
const SOUT = 'public/art/stickers';
mkdirSync(SOUT, { recursive: true });
for (const file of readdirSync(SRAW).filter((f) => f.endsWith('.png'))) {
  const id = file.replace(/\.png$/, '');
  const trimmed = await sharp(join(SRAW, file)).trim({ threshold: 1 }).png().toBuffer();
  for (const h of [48, 96]) {
    const img = sharp(trimmed).resize(null, h, { kernel: 'lanczos3' });
    await img.clone().avif({ quality: 60, effort: 6 }).toFile(join(SOUT, `${id}-${h}.avif`));
    await img.clone().png({ compressionLevel: 9, palette: true }).toFile(join(SOUT, `${id}-${h}.png`));
  }
  console.log('sticker', id);
}
