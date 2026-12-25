// Places a flat DOM box (w x h CSS px) onto a quadrilateral seen in perspective, e.g. the wall
// sign's board in the render, so the name and role line are real text on the real board.
// Heckbert's square-to-quad projection, written as a CSS matrix3d (transform-origin 0 0).
export type Pt = readonly [number, number];

/** Corners in order: top-left, top-right, bottom-right, bottom-left (px in the stage). */
export function quadMatrix(w: number, h: number, q: readonly [Pt, Pt, Pt, Pt]): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / den;
  const k = (dx1 * sy - sx * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + k * y3, f = y0;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(8)).join(',')})`;
}

/**
 * The same place without the perspective: exact in the middle, a few per cent out at the ends. Safari's engine can draw words
 * that lie still in a matrix3d as if it had none, off their board (the phone's sign, 2026-12-25); a flat matrix it draws right.
 */
export function flatMatrix(w: number, h: number, q: readonly [Pt, Pt, Pt, Pt]): string {
  const [a, d, , g, b, e, , k, , , , , c, f] = quadMatrix(w, h, q).slice(9, -1).split(',').map(Number) as number[];
  const u = w / 2, v = h / 2, W = g! * u + k! * v + 1, x = (a! * u + b! * v + c!) / W, y = (d! * u + e! * v + f!) / W;
  const m = [(a! - x * g!) / W, (d! - y * g!) / W, (b! - x * k!) / W, (e! - y * k!) / W] as const;
  return `matrix(${[...m, x - m[0] * u - m[2] * v, y - m[1] * u - m[3] * v].map((n) => +n.toFixed(5)).join(',')})`;
}

/** Applies the matrix to a point, for tests. */
export function project(w: number, h: number, q: readonly [Pt, Pt, Pt, Pt], x: number, y: number): Pt {
  const n = quadMatrix(w, h, q).slice(9, -1).split(',').map(Number) as number[];
  const X = n[0]! * x + n[4]! * y + n[12]!;
  const Y = n[1]! * x + n[5]! * y + n[13]!;
  const W = n[3]! * x + n[7]! * y + n[15]!;
  return [X / W, Y / W];
}
