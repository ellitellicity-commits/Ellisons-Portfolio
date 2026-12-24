/**
 * Adds the building blocks', the flasks', the controller's and the photo prints' frames
 * (art/scripts/render_2d.py, Step 5, #80) to the committed layouts, and nothing else: a fresh export_layout.py brings back entries the committed
 * layout leaves out, and the house's JS budget counts the layout (#82). Run after
 * compose-house2d.ts:  npx tsx scripts/layout-frames.ts
 *
 * A frame is drawn where its toy is, so it takes the depth its toy has at rest; its button and tap
 * outline are the resting toy's too (src/house/layout.ts). Only a lifted block and a leaning flask have an
 * outline of their own: on hover a toy keeps its silhouette.
 *
 * The controller's two older pictures (at rest, pressed) were rendered again with its status light, and
 * a new render is cropped anew: they take their new place, and keep everything else. So does the V.A.U.L.T.
 * block, which was moved off the photo prints, and what stood in the light from the doorway (render-door-2d.sh, #101).
 *
 * New things in the room (Step 6, #125): --new <id>,<id> adds their layers, as near as their own depth puts them among
 * the layers already there. Their tap outlines: scripts/hit-shapes.ts --only <id>,<id>.
 *
 * The photo prints' old placeholder fan (#42) is taken out: the neat stack takes its place.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const FRAME = /^(block_[a-z0-9-]+|flask_[a-z]+|controller|photo_prints)__(?!rest$|pressed$)\w+$/;
const GONE = 'photo_prints__fanned';
const AGAIN = /^(controller__(rest|pressed)|block_vault__rest)$/;
// layers rendered again just now (render-door-2d.sh): npx tsx scripts/layout-frames.ts --again daylight:<id>,<id> lamplit:<id>
const now = new Map(process.argv.slice(2).filter((a) => a.includes(':')).map((a) => [a.split(':')[0]!, a.split(':')[1]!.split(',')]));
const fresh = new Set(process.argv.includes('--new') ? process.argv[process.argv.indexOf('--new') + 1]!.split(',') : []);
type Layers = Record<string, { rect: number[]; z: number; cov?: 1 }>;

for (const artboard of ['desktop', 'phone']) {
  const path = `src/generated/house2d-layout-${artboard}.json`;
  const layout = JSON.parse(readFileSync(path, 'utf8')) as { size: [number, number]; layers: Record<string, Layers> };
  const [w, h] = layout.size;
  let n = 0;
  for (const [mood, layers] of Object.entries(layout.layers)) {
    const from = `art/exports/house2d/${artboard}/${mood}/layers.json`;
    if (!existsSync(from)) continue;
    delete layers[GONE];
    const made = (JSON.parse(readFileSync(from, 'utf8')) as { layers: Record<string, { rect: number[]; depth: number }> }).layers;
    for (const [id, l] of Object.entries(made)) {
      const rect = l.rect.map((v, i) => +(v / (i % 2 ? h : w)).toFixed(4));
      if (id === GONE) continue; // (still in the old exports)
      if (fresh.has(id)) {
        // the nearest of the layers that lie farther away than it does
        const behind = Object.entries(made).filter(([k, m]) => layers[k] && !fresh.has(k) && m.depth > l.depth).sort((a, b) => a[1].depth - b[1].depth)[0];
        layers[id] = { rect, z: behind ? layers[behind[0]]!.z : 0, cov: 1 };
        n++;
        continue;
      }
      if ((AGAIN.test(id) || now.get(mood)?.includes(id)) && layers[id]) layers[id].rect = rect;
      const group = FRAME.exec(id)?.[1];
      if (!group) continue;
      const lifted = /__(lift(ed)?|lean)$/.test(id);
      layers[id] = { rect, z: layers[`${group}__rest`]!.z, ...(lifted ? { cov: 1 as const } : {}) };
      n++;
    }
  }
  writeFileSync(path, JSON.stringify(layout));
  console.log(`${artboard}: ${n} frames`);
}
