/**
 * The pictures of the blueprint and of the framed photo's view (#125), from art/scripts/render_blueprint.py and the
 * house's own renders:  npx tsx scripts/compose-blueprint.ts
 * Writes public/art/blueprint/{plan,frame}.webp, {lamplit,daylight,island}.{avif,webp} and src/generated/blueprint.json.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { stack } from './pixel-art';

const RAW = 'art/exports/blueprint', OUT = 'public/art/blueprint';
mkdirSync(OUT, { recursive: true });
const { size, pins } = JSON.parse(readFileSync(join(RAW, 'pins.json'), 'utf8')) as { size: [number, number]; pins: Record<string, [number, number]> };
writeFileSync('src/generated/blueprint.json', `${JSON.stringify({ size, pins })}\n`);
await sharp(join(RAW, 'plan.png')).resize(1300, null, { kernel: 'lanczos3' }).webp({ quality: 60, alphaQuality: 80, effort: 6 }).toFile(join(OUT, 'plan.webp'));
await sharp(join(RAW, 'frame.png')).webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(join(OUT, 'frame.webp'));
for (const [id, from] of [
  ['lamplit', 'art/exports/house2d/raw/desktop/lamplit/reference.png'],
  ['daylight', 'art/exports/house2d/raw/desktop/daylight/reference.png'],
  ['island', null],
] as const) {
  if (from && !existsSync(from)) throw new Error(`${from} is missing: render_2d.py --reference`);
  const img = sharp(from ?? (await stack('day'))).removeAlpha().resize(960, 600, { fit: 'cover' });
  await img.clone().avif({ quality: 58, effort: 6 }).toFile(join(OUT, `${id}.avif`));
  await img.clone().webp({ quality: 78, effort: 6 }).toFile(join(OUT, `${id}.webp`));
}
for (const f of ['plan.webp', 'frame.webp', 'lamplit.avif', 'daylight.avif', 'island.avif']) console.log(f, `${(statSync(join(OUT, f)).size / 1024).toFixed(0)} KB`);
console.log('BLUEPRINT DONE');
