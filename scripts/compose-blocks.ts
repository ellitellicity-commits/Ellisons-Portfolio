/**
 * The building blocks' popups (#100): art/scripts/render_block_frames.py's and render_block_intros.py's pictures for the web.
 *   npx tsx scripts/compose-blocks.ts   ->  public/art/house2d/<mood>/blocks/<block>_<frame>.(avif|webp) and, once for
 *   both moods and both views, public/art/house2d/intros/<prop>.webp; PomodoroCritter's critter on its block,
 *   public/art/house2d/<mood>/critter/<pose>.(avif|webp)
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const IN = 'art/exports/house2d/raw', OUT = 'public/art/house2d';
const pngs = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4));
let bytes = 0;
mkdirSync(`${OUT}/intros`, { recursive: true });
for (const n of pngs(`${IN}/intros`)) {
  const { size } = await sharp(`${IN}/intros/${n}.png`).webp({ quality: 80, alphaQuality: 88 }).toFile(`${OUT}/intros/${n}.webp`);
  bytes += size;
}
console.log(`intros: ${Math.round(bytes / 1024)} KB`);
for (const mood of ['lamplit', 'daylight']) {
  bytes = 0;
  mkdirSync(`${OUT}/${mood}/blocks`, { recursive: true });
  const names = existsSync(`${IN}/blocks/${mood}`) ? pngs(`${IN}/blocks/${mood}`) : [];
  await Promise.all(names.map(async (n) => {
    const { data, info } = await sharp(`${IN}/blocks/${mood}/${n}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width < 900) // a part, laid over the first picture: its edge is feathered, so no box is ever seen
      for (let y = 0; y < info.height; y++)
        for (let x = 0; x < info.width; x++) {
          const i = (y * info.width + x) * 4 + 3;
          data[i] = Math.round(data[i]! * Math.min(1, Math.min(x, y, info.width - 1 - x, info.height - 1 - y) / 12));
        }
    const img = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }), f = `${OUT}/${mood}/blocks/${n}`;
    const { size } = await img.clone().avif({ quality: 74 }).toFile(`${f}.avif`);
    bytes += size;
    await img.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(`${f}.webp`);
  }));
  console.log(`${mood}: ${names.length} pictures, ${Math.round(bytes / 1024)} KB as AVIF`);
}
// the critter on its block (render_block_frames.py --critter): itself, cut by the block, over the shadow it throws there: how
// much darker the block is with it than without
for (const mood of ['lamplit', 'daylight']) {
  const dir = `${IN}/blocks/${mood}/critter`, to = `${OUT}/${mood}/critter`;
  if (!existsSync(dir)) continue;
  mkdirSync(to, { recursive: true });
  const poses = pngs(dir).filter((n) => n.endsWith('_alone')).map((n) => n.slice(0, -6));
  const sizes = await Promise.all(poses.map(async (pose) => {
    const raw = (what: string, blur = 0) => { const p = sharp(`${dir}/${pose}_${what}.png`).ensureAlpha(); return (blur ? p.blur(blur) : p).raw().toBuffer({ resolveWithObject: true }); };
    const [alone, both, block] = await Promise.all([raw('alone'), raw('both', 1.2), raw('block', 1.2)]), { width: W, height: H } = alone.info, a = alone.data;
    const light = (d: Buffer, i: number) => d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, own = a[i + 3]! / 255, edge = Math.min(1, Math.min(x, y, W - 1 - x, H - 1 - y) / 24);
        const wood = block.data[i + 3]! / 255, dark = wood < 0.5 ? 0 : Math.max(0, 1 - (light(both.data, i) + 1) / (light(block.data, i) + 1) - 0.02) * wood;
        const shade = Math.min(0.85, dark) * edge * (1 - own), all = own + shade;
        for (let c = 0; c < 3; c++) a[i + c] = all ? Math.round((a[i + c]! * own) / all) : 0;
        a[i + 3] = Math.round(all * 255);
      }
    const img = sharp(a, { raw: { width: W, height: H, channels: 4 } });
    await img.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(`${to}/${pose}.webp`);
    return (await img.clone().avif({ quality: 66 }).toFile(`${to}/${pose}.avif`)).size;
  }));
  console.log(`${mood}: the critter ${poses.length} ways, ${Math.round(sizes.reduce((x, y) => x + y, 0) / 1024)} KB as AVIF`);
}
