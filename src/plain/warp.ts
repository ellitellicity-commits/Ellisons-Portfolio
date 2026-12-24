// The geometry of the way out of the loading screen's TV (tv.ts, #125).
import art from '../generated/tv-loading.json';

type P = readonly [number, number];
type M = number[]; // a 3 x 3 warp, row by row

/** The warp that takes four points to four others. */
export function warp(from: readonly P[], to: readonly P[]): M {
  const rows: number[][] = [];
  from.forEach(([x, y], i) => {
    const [u, v] = to[i]!;
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(rows[r]![c]!) > Math.abs(rows[p]![c]!)) p = r;
    [rows[c], rows[p]] = [rows[p]!, rows[c]!];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = rows[r]![c]! / rows[c]![c]!;
      for (let k = c; k < 9; k++) rows[r]![k]! -= f * rows[c]![k]!;
    }
  }
  return [...rows.map((r, i) => r[8]! / r[i]!), 1];
}
export const through = (m: M, [x, y]: P): P => {
  const w = m[6]! * x + m[7]! * y + m[8]!;
  return [(m[0]! * x + m[1]! * y + m[2]!) / w, (m[3]! * x + m[4]! * y + m[5]!) / w];
};
export const css = (m: M) => `matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, m[8]].map((v) => +v!.toFixed(9)).join()})`;
export const box = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

type Stage = { left: number; top: number; width: number; height: number };

/** Where the room lies when the move ends: where it is, if the TV is in the window there; else (a phone held upright,
 *  whose room leaves the bookcase out) close enough to the TV to see all of it, and the room fades in after. */
export function landing(stage: Stage | null, w: number, h: number): { stage: Stage; room: boolean } {
  const [x0, y0, x1, y1] = art.tv as [number, number, number, number];
  if (stage && Math.abs(stage.width / stage.height - art.room[0]! / art.room[1]!) < 0.02) {
    const l = stage.left + x0 * stage.width, r = stage.left + x1 * stage.width, t = stage.top + y0 * stage.height, b = stage.top + y1 * stage.height;
    if (l > 0 && t > 0 && r < w && b < h) return { stage, room: true };
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, tall = art.room[1]! / art.room[0]!;
  const [, top, , bottom] = art.region as [number, number, number, number];
  // as wide as the window lets it be, but never so small that the corner of the room stops short of the window's edges
  const fit = Math.min((0.8 * w) / (x1 - x0), (0.5 * h) / ((y1 - y0) * tall));
  const width = Math.max(fit, (0.53 * h) / ((cy - top) * tall), (0.53 * h) / ((bottom - cy) * tall));
  return { stage: { width, height: width * tall, left: w / 2 - cx * width, top: h / 2 - cy * width * tall }, room: false };
}

/** The four corners of the TV's picture, `u` of the way out (0: it fills the window, 1: it is a TV in a room). The size
 *  shrinks by the same share each moment, as it does when a camera draws back at an even pace. */
export function cornersAt(u: number, from: readonly P[], to: readonly P[]): P[] {
  const ratio = (to[1]![0] - to[0]![0]) / (from[1]![0] - from[0]![0]);
  const k = (1 - Math.exp(Math.log(ratio) * u)) / (1 - ratio);
  return from.map((p, i) => [p[0] + (to[i]![0] - p[0]) * k, p[1] + (to[i]![1] - p[1]) * k] as const);
}
