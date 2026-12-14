// Used by scripts/compose-loading.ts and scripts/compose-outside-night.ts.
/**
 * Falling petals on the loading screen and outside (owner, 2026-12-13: "they should be falling down
 * from the Sakura Trees and to the grass, not static"). art/scripts/render_loading.py renders one
 * sakura petal tumbling through eight frames (petal_1..8.png) and a pool of paths, each from
 * blossom the camera can see to the ground straight below it, a little downwind. Here the frames
 * become one small sprite sheet, and a spread of those paths is picked per artboard: the CSS
 * (scripts/loading-css.ts) drops a petal along each, choppy like the birds' flap.
 */
import { join } from 'node:path';
import sharp from 'sharp';

export const PETAL_FRAMES = 8;
const PETAL_SCALE = 1.6; // times a real sakura petal's size, at its own depth
const CELL = 48; // px per frame: petals show at up to about 20 CSS px, sharp at 2x

export interface PetalPath { from: [number, number]; to: [number, number]; depth: number; fall_m: number; sway: number; speed: number }
/** One falling petal on an artboard: fractions of the artboard (x of its width, y and s of its
 *  height; sw of its width), seconds for d and dl. */
export interface Petal { x0: number; y0: number; dx: number; dy: number; s: number; sw: number; d: number; dl: number }

/** The eight frames side by side, CELL px each (AVIF + WebP). */
export async function writePetalSheet(raw: string, dir: string, quality: number): Promise<void> {
  const cells = await Promise.all(
    Array.from({ length: PETAL_FRAMES }, (_, i) => sharp(join(raw, `petal_${i + 1}.png`)).resize(CELL, CELL).png().toBuffer()),
  );
  const sheet = await sharp({ create: { width: CELL * PETAL_FRAMES, height: CELL, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(cells.map((input, i) => ({ input, left: i * CELL, top: 0 })))
    .png()
    .toBuffer();
  await sharp(sheet).avif({ quality, effort: 6 }).toFile(join(dir, 'petals.avif'));
  await sharp(sheet).webp({ quality: quality + 25, alphaQuality: 80 }).toFile(join(dir, 'petals.webp'));
}

/**
 * Picks up to `count` paths whose start and landing both fall inside [xMin, xMax] of the master
 * frame's width, spread out (no two starting close together), and maps them onto the artboard
 * (`left` and `width`: the artboard's crop of the master width, as fractions). Deterministic: the
 * pool comes in a fixed order from the render, and delays are spread by the golden ratio, so some
 * petals are already falling when the scene appears and they never fall in step.
 */
export function pickPetals(pool: PetalPath[], count: number, cellM: number, xMin: number, xMax: number, left: number, width: number): Petal[] {
  const VFOV2 = 20.25 / 28; // frame height / depth, CAM_loading (28 mm lens, 36 mm sensor, 16:9)
  const chosen: PetalPath[] = [];
  for (const minGap of [0.07, 0.05, 0.035, 0]) {
    for (const p of pool) {
      if (chosen.length >= count) break;
      if (chosen.includes(p)) continue;
      const inside = (x: number) => x > xMin && x < xMax;
      if (!inside(p.from[0]) || !inside(p.to[0])) continue;
      const near = chosen.some((c) => Math.hypot((c.from[0] - p.from[0]) / width, (c.from[1] - p.from[1]) * 0.6) < minGap);
      if (!near) chosen.push(p);
    }
  }
  const r4 = (v: number) => +v.toFixed(4);
  return chosen.map((p, i) => {
    const fall = Math.min(16, Math.max(6, p.fall_m / p.speed)); // seconds in the air
    const d = fall / 0.78; // the fall is 78% of the loop: then it rests on the grass and fades
    return {
      x0: r4((p.from[0] - left) / width),
      y0: r4(p.from[1]),
      dx: r4((p.to[0] - p.from[0]) / width),
      dy: r4(p.to[1] - p.from[1]),
      // sized by how far away its tree is (owner, 2026-12-13: "the petals should also be a lot
      // smaller, depending on where the tree is"): true perspective at 1.6 times life size, so a
      // petal from a near tree (8 m) is a cell of about 16 px on an 810 px screen and one from the
      // far avenue (45 m) about 4 px, never less
      s: r4(Math.min(0.02, Math.max(0.005, (PETAL_SCALE * cellM) / (p.depth * VFOV2)))),
      sw: r4(p.sway / width),
      d: +d.toFixed(2),
      dl: -+(((i * 0.618034) % 1) * d).toFixed(2),
    };
  });
}
