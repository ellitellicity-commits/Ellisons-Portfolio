/**
 * Tap shapes for the 2D house's buttons (#50: "a lot of things are hard to reach in 2D").
 *
 * A button used to be its object's bounding box, so long, slanted objects (the bridge runs from
 * the rug to the doorway) had buttons covering half the floor. This traces each layer's own
 * coverage (the raw __C.png renders, the same ones the hover outline comes from) in horizontal
 * bands, pads it a little, and writes the outline as a polygon (fractions of the artboard) into
 * src/generated/house2d-layout-<artboard>.json under "shapes" (once per layer, shared by both
 * moods; the loader hands each layer its shape). The house clips the button to it, so a tap
 * counts where the object is, plus a small margin.
 *
 * Shapes come from the lamplit renders and apply to both moods (same geometry).
 * Run after the renders and compose:  npx tsx scripts/hit-shapes.ts
 * --toys: only trim the toys' shapes in the committed layout (the last step below), from the raw
 * renders; everything else in the layout stays as it is. With --again they are traced afresh first (a toy
 * has moved, so its neighbours' margins have too).
 * --desk: only the desk as one object (owner, 2026-12-23): its shape, its button and its hover outline, from
 * `render_2d.py --only desk`. It is a part of the plate, so it has no picture of its own.
 * --phone: only that artboard (its camera was moved: art/scripts/render-phone-2d.sh).
 * --only <id>,<id>: the outlines of just these layers, added to the committed ones (new things in the room, #125).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

type Rect = [number, number, number, number];
const BANDS = 8;
// layers that never carry a button: the engine's ride frames (it moves along engine_path)
const NOT_BUTTONS = new Set(['engine']);
const PAD = 0.012; // of the artboard's width: about 15 px on a 1280 px screen (SHAPE_PAD in src/house/layout.ts)

async function alpha(path: string) {
  const { data, info } = await sharp(path).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  return { a: data, w: info.width, h: info.height };
}

/** Left and right edges of the coverage in each band, as a closed polygon in render pixels. */
function outline(a: Buffer, w: number, h: number, off: [number, number]): [number, number][] | null {
  const rows: [number, number, number, number][] = []; // y0, y1, xmin, xmax
  for (let b = 0; b < BANDS; b++) {
    const y0 = Math.floor((b * h) / BANDS), y1 = Math.floor(((b + 1) * h) / BANDS);
    let lo = w, hi = -1;
    for (let y = y0; y < y1; y++)
      for (let x = 0; x < w; x++)
        if (a[y * w + x]! > 127) {
          if (x < lo) lo = x;
          if (x > hi) hi = x;
        }
    if (hi >= 0) rows.push([y0, y1, lo, hi + 1]);
  }
  if (!rows.length) return null;
  const left = rows.flatMap(([y0, y1, lo]) => [[lo, y0], [lo, y1]] as [number, number][]);
  const right = rows.flatMap(([y0, y1, , hi]) => [[hi, y0], [hi, y1]] as [number, number][]).reverse();
  return [...left, ...right].map(([x, y]) => [x + off[0], y + off[1]]);
}

/** Drop points on a straight line between their neighbours (bands of equal width). */
function simplify(poly: [number, number][]): [number, number][] {
  return poly.filter((p, i) => {
    const a = poly[(i + poly.length - 1) % poly.length]!, b = poly[(i + 1) % poly.length]!;
    return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 1;
  });
}

/** Push every point out from the shape's centre by pad (render px). */
function grow(poly: [number, number][], pad: number): [number, number][] {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return poly.map(([x, y]) => {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1;
    return [x + (dx / d) * pad, y + (dy / d) * pad];
  });
}

// The toys on the rug lie close together, some in front of others, so the margin round one toy's
// button covered its neighbour: a click on the middle of the V.A.U.L.T. block opened Photos (#84).
// Where another toy (or the open box) is what the visitor sees, the margin gives way to it.
const ON_RUG = ['toybox__open', 'block_golazo26__rest', 'block_vault__rest', 'block_floodnet-jamaica__rest', 'block_pomodorocritter__rest',
  'flask_paper__rest', 'flask_ra__rest', 'controller__rest', 'photo_prints__rest'];
const SAME_PLACE: Record<string, string> = { controller__rest: 'controller__pressed' }; // the same outline in another state
const TRIM_BANDS = 14;
type Entry = { rect: Rect; z: number; hit?: number[] };

async function trimToys(raw: string, [W, H]: [number, number], rects: Record<string, { rect: Rect }>, layers: Record<string, Record<string, Entry>>, shapes: Record<string, number[]>) {
  const ids = ON_RUG.filter((id) => shapes[id] && rects[id]);
  // who is seen at each pixel: the nearest toy, as the house stacks its layers
  const seen = new Int8Array(W * H).fill(-1);
  for (const id of [...ids].sort((a, b) => layers.lamplit![a]!.z - layers.lamplit![b]!.z)) {
    const { a, w, h } = await alpha(join(raw, `${id}__C.png`));
    const [x0, y0] = rects[id]!.rect;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x]! > 127) seen[(y0 + y) * W + x0 + x] = ids.indexOf(id);
  }
  for (const [me, id] of ids.entries()) {
    const was = shapes[id]!;
    const pts = Array.from({ length: was.length / 2 }, (_, i) => [(was[2 * i]! / 1e3) * W, (was[2 * i + 1]! / 1e3) * H] as [number, number]);
    const ys = pts.map((p) => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(H, Math.ceil(Math.max(...ys)));
    /** the button's left and right edge on a row */
    const span = (y: number): [number, number] | null => {
      const xs: number[] = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i]!, [bx, by] = pts[j]!;
        if (ay > y !== by > y) xs.push(((bx - ax) * (y - ay)) / (by - ay) + ax);
      }
      return xs.length ? [Math.max(0, Math.ceil(Math.min(...xs))), Math.min(W, Math.floor(Math.max(...xs)))] : null;
    };
    const other = (x: number, y: number) => seen[y * W + x]! >= 0 && seen[y * W + x] !== me;
    let taken = 0;
    for (let y = y0; y < y1; y++) {
      const sp = span(y);
      if (sp) for (let x = sp[0]; x < sp[1]; x++) if (other(x, y)) taken++;
    }
    if (!taken) continue;
    const rows: [number, number, number, number][] = [];
    for (let b = 0; b < TRIM_BANDS; b++) {
      const t0 = Math.round(y0 + ((y1 - y0) * b) / TRIM_BANDS), t1 = Math.round(y0 + ((y1 - y0) * (b + 1)) / TRIM_BANDS);
      let lo = W, hi = 0, mineLo = W, mineHi = -1;
      const blocked = new Uint8Array(W);
      for (let y = t0; y < t1; y++) {
        const sp = span(y);
        if (sp) [lo, hi] = [Math.min(lo, sp[0]), Math.max(hi, sp[1])];
        for (let x = 0; x < W; x++) {
          if (other(x, y)) blocked[x] = 1;
          else if (seen[y * W + x] === me) [mineLo, mineHi] = [Math.min(mineLo, x), Math.max(mineHi, x)];
        }
      }
      if (hi <= lo) continue;
      if (mineHi < 0) {
        // only margin on this row: its widest stretch with no other toy
        let best: [number, number] = [0, 0];
        for (let x = lo, from = lo; x <= hi; x++)
          if (x === hi || blocked[x]) {
            if (x - from > best[1] - best[0]) best = [from, x];
            from = x + 1;
          }
        if (best[1] - best[0] > PAD * W) rows.push([t0, t1, ...best]);
        continue;
      }
      // the toy itself, and its margin out to the first pixel of another toy
      let l = mineLo, r = mineHi + 1;
      while (l > lo && !blocked[l - 1]) l--;
      while (r < hi && !blocked[r]) r++;
      rows.push([t0, t1, l, r]);
    }
    const left = rows.flatMap(([a, b, l]) => [[l, a], [l, b]] as [number, number][]);
    const right = rows.flatMap(([a, b, , r]) => [[r, a], [r, b]] as [number, number][]).reverse();
    const shape = simplify([...left, ...right]).flatMap(([x, y]) => [Math.round((x / W) * 1e3), Math.round((y / H) * 1e3)]);
    // the toy's own box is read off the untrimmed outline (src/house/layout.ts): kept as it was
    const xs = was.filter((_, i) => i % 2 === 0), vs = was.filter((_, i) => i % 2 === 1), py = (PAD * W) / H;
    const hit = [Math.min(...xs) / 1e3 + PAD, Math.min(...vs) / 1e3 + py, Math.max(...xs) / 1e3 - PAD, Math.max(...vs) / 1e3 - py].map((v) => +v.toFixed(4));
    for (const name of [id, SAME_PLACE[id]]) {
      if (!name || !shapes[name]) continue;
      shapes[name] = shape;
      for (const mood of Object.values(layers)) if (mood[name]) mood[name]!.hit ??= hit;
    }
    console.log(`  trimmed ${id}`);
  }
}

for (const artboard of process.argv.includes('--phone') ? (['phone'] as const) : (['desktop', 'phone'] as const)) {
  const raw = join('art/exports/house2d/raw', artboard, 'lamplit');
  const layoutPath = `src/generated/house2d-layout-${artboard}.json`;
  if (!existsSync(join(raw, 'manifest.json')) || !existsSync(layoutPath)) {
    console.log(`${artboard}: no renders or layout, skipped`);
    continue;
  }
  const manifest = JSON.parse(readFileSync(join(raw, 'manifest.json'), 'utf8')) as { size: [number, number]; layers: Record<string, { rect: Rect }> };
  const layout = JSON.parse(readFileSync(layoutPath, 'utf8')) as { layers: Record<string, Record<string, { shape?: number[]; hit?: number[]; kind?: string; group?: string; state?: string }>>; shapes?: Record<string, number[]>; hits?: Record<string, number[]> };
  const [W, H] = manifest.size;
  const traced = async (id: string) => {
    const file = join(raw, `${id}__C.png`);
    if (!existsSync(file)) return null;
    const { a, w, h } = await alpha(file);
    const [x0, y0] = manifest.layers[id]!.rect;
    const poly = outline(a, w, h, [x0, y0]);
    // flat list x0, y0, x1, y1 ... in thousandths of the artboard (a few px: plenty for a padded
    // tap shape; whole numbers keep the layout small). The loader turns them into fractions.
    return poly && grow(simplify(poly), PAD * W).flatMap(([x, y]) => [Math.round((x / W) * 1e3), Math.round((y / H) * 1e3)]);
  };
  if (process.argv.includes('--only')) {
    for (const id of process.argv[process.argv.indexOf('--only') + 1]!.split(',')) {
      const shape = manifest.layers[id] && (await traced(id));
      if (shape) layout.shapes![id] = shape;
    }
    writeFileSync(layoutPath, JSON.stringify(layout));
    console.log(`${artboard}: outlines added`);
    continue;
  }
  if (process.argv.includes('--desk')) {
    const src = join(raw, 'desk__C.png');
    const { rect } = JSON.parse(readFileSync(join(raw, 'desk.json'), 'utf8')) as { rect: Rect };
    const { a, w, h } = await alpha(src);
    layout.shapes!.desk__rest = grow(simplify(outline(a, w, h, [rect[0], rect[1]])!), PAD * W).flatMap(([x, y]) => [Math.round((x / W) * 1e3), Math.round((y / H) * 1e3)]);
    for (const [mood, layers] of Object.entries(layout.layers)) {
      // (as near as the laptop that lies on it: the folder box and the toys stand in front)
      layers.desk__rest = { rect: rect.map((v, i) => +(v / (i % 2 ? H : W)).toFixed(4)), z: (layers.desk_laptop__rest as unknown as Entry).z, cov: 1 } as never;
      for (const width of artboard === 'desktop' ? [2560, 1920] : [1080]) {
        const cov = sharp({ create: { width: w, height: h, channels: 3, background: '#fff' } }).joinChannel(a, { raw: { width: w, height: h, channels: 1 } });
        const img = sharp(await cov.png().toBuffer()).resize(Math.round((w * width) / W), null, { kernel: 'lanczos3' });
        const base = `public/art/house2d/${mood}/${artboard}/desk__rest__cov-${width}`;
        await img.clone().avif({ quality: 66, effort: 6 }).toFile(`${base}.avif`);
        await img.clone().webp({ quality: 80, alphaQuality: 90 }).toFile(`${base}.webp`);
      }
    }
    writeFileSync(layoutPath, JSON.stringify(layout));
    console.log(`${artboard}: the desk's outline`);
    continue;
  }
  if (process.argv.includes('--toys')) {
    delete layout.shapes!.photo_prints__fanned; // (the old placeholder fan, #42)
    if (process.argv.includes('--again'))
      for (const id of ON_RUG) {
        const shape = await traced(id);
        if (!shape || !layout.shapes![id]) continue;
        for (const name of [id, SAME_PLACE[id]]) {
          if (!name || !layout.shapes![name]) continue;
          layout.shapes![name] = shape;
          for (const mood of Object.values(layout.layers)) delete mood[name]?.hit;
        }
      }
    await trimToys(raw, manifest.size, manifest.layers, layout.layers as never, layout.shapes!);
    writeFileSync(layoutPath, JSON.stringify(layout));
    continue;
  }
  const shapes: Record<string, number[]> = {};
  for (const id of Object.keys(manifest.layers)) {
    if (NOT_BUTTONS.has(id.split('__')[0]!)) continue;
    const shape = await traced(id);
    if (shape) shapes[id] = shape;
  }
  // a layer with a shape needs no separate button box: the loader takes it from the shape
  for (const layers of Object.values(layout.layers))
    for (const [id, l] of Object.entries(layers)) {
      delete l.shape;
      if (shapes[id] || NOT_BUTTONS.has(id.split('__')[0]!)) delete l.hit; // no button there: no button box
      if (l.kind === 'layer') delete l.kind; // the default: no need to ship it 88 times
      // a layer named group__state needs neither spelled out: the loader reads them from the name
      if (`${l.group}__${l.state}` === id) {
        delete l.group;
        delete l.state;
      }
    }
  delete layout.hits;
  await trimToys(raw, manifest.size, manifest.layers, layout.layers as never, shapes);
  layout.shapes = shapes;
  writeFileSync(layoutPath, JSON.stringify(layout));
  console.log(`${artboard}: ${Object.keys(shapes).length} shapes`);
}
