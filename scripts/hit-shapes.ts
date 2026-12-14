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

for (const artboard of ['desktop', 'phone'] as const) {
  const raw = join('art/exports/house2d/raw', artboard, 'lamplit');
  const layoutPath = `src/generated/house2d-layout-${artboard}.json`;
  if (!existsSync(join(raw, 'manifest.json')) || !existsSync(layoutPath)) {
    console.log(`${artboard}: no renders or layout, skipped`);
    continue;
  }
  const manifest = JSON.parse(readFileSync(join(raw, 'manifest.json'), 'utf8')) as { size: [number, number]; layers: Record<string, { rect: Rect }> };
  const layout = JSON.parse(readFileSync(layoutPath, 'utf8')) as { layers: Record<string, Record<string, { shape?: number[]; hit?: number[]; kind?: string; group?: string; state?: string }>>; shapes?: Record<string, number[]>; hits?: Record<string, number[]> };
  const [W, H] = manifest.size;
  const shapes: Record<string, number[]> = {};
  for (const [id, e] of Object.entries(manifest.layers)) {
    if (NOT_BUTTONS.has(id.split('__')[0]!)) continue;
    const file = join(raw, `${id}__C.png`);
    if (!existsSync(file)) continue;
    const { a, w, h } = await alpha(file);
    const poly = outline(a, w, h, [e.rect[0], e.rect[1]]);
    if (!poly) continue;
    // flat list x0, y0, x1, y1 ... in thousandths of the artboard (a few px: plenty for a padded
    // tap shape; whole numbers keep the layout small). The loader turns them into fractions.
    shapes[id] = grow(simplify(poly), PAD * W).flatMap(([x, y]) => [Math.round((x / W) * 1e3), Math.round((y / H) * 1e3)]);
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
  layout.shapes = shapes;
  writeFileSync(layoutPath, JSON.stringify(layout));
  console.log(`${artboard}: ${Object.keys(shapes).length} shapes`);
}
