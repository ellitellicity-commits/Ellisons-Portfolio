/**
 * Adds the building blocks', the flasks' and the controller's frames (art/scripts/render_2d.py, Step 5, #80) to the
 * committed layouts, and nothing else: a fresh export_layout.py brings back entries the committed
 * layout leaves out, and the house's JS budget counts the layout (#82). Run after
 * compose-house2d.ts:  npx tsx scripts/layout-frames.ts
 *
 * A frame is drawn where its toy is, so it takes the depth its toy has at rest; its button and tap
 * outline are the resting toy's too (src/house/layout.ts). Only a lifted block and a leaning flask have an
 * outline of their own: on hover a toy keeps its silhouette.
 *
 * The controller's two older pictures (at rest, pressed) were rendered again with its status light, and
 * a new render is cropped anew: they take their new place, and keep everything else.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const FRAME = /^(block_[a-z0-9-]+|flask_[a-z]+|controller)__(?!rest$|pressed$)\w+$/;
const AGAIN = /^controller__(rest|pressed)$/;
type Layers = Record<string, { rect: number[]; z: number; cov?: 1 }>;

for (const artboard of ['desktop', 'phone']) {
  const path = `src/generated/house2d-layout-${artboard}.json`;
  const layout = JSON.parse(readFileSync(path, 'utf8')) as { size: [number, number]; layers: Record<string, Layers> };
  const [w, h] = layout.size;
  let n = 0;
  for (const [mood, layers] of Object.entries(layout.layers)) {
    const from = `art/exports/house2d/${artboard}/${mood}/layers.json`;
    if (!existsSync(from)) continue;
    const made = (JSON.parse(readFileSync(from, 'utf8')) as { layers: Record<string, { rect: number[] }> }).layers;
    for (const [id, l] of Object.entries(made)) {
      const rect = l.rect.map((v, i) => +(v / (i % 2 ? h : w)).toFixed(4));
      if (AGAIN.test(id) && layers[id]) layers[id].rect = rect;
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
