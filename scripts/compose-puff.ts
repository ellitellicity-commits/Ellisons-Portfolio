/** The toy engine's steam (art/scripts/render_puff.py) -> public/art/house2d/puff_<1..3>.webp (small: no AVIF needed). */
import sharp from 'sharp';

for (const i of [1, 2, 3]) {
  const { size } = await sharp(`art/exports/house2d/raw/puff/puff_${i}.png`).webp({ quality: 80, alphaQuality: 85 }).toFile(`public/art/house2d/puff_${i}.webp`);
  console.log(`puff_${i}.webp ${(size / 1024).toFixed(1)} KB`);
}
