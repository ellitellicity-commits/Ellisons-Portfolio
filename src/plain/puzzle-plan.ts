// Where every piece of the puzzle goes, and when (puzzle.ts plays it; #125). In the island's own pixels, 256 x 192.
import { H, W, piece as p, type Piece } from './puzzle-cut';

/** The puzzle is whole after this long, in ms (--whole in loading.css is the same). */
export const WHOLE = 4300;
const IN = 'cubic-bezier(0.5, 0, 0.9, 0.7)', OUT = 'cubic-bezier(0.2, 0.8, 0.3, 1)', SOFT = 'cubic-bezier(0.45, 0, 0.3, 1)', SNAP = 'cubic-bezier(0.25, 0.85, 0.35, 1.06)';

/** Where a piece is at `t`: its middle, how it is turned, how near it is; `e` is the way to the next one. */
export type Key = { t: number; x: number; y: number; a: number; s: number; e?: string };
export type Beat = { t: number; what: 'bump' | 'wrong' | 'home'; x: number; y: number };

/** Two that meet on the way in: where, when, and from which side the first one comes (the other from across). The middle of
 *  the picture is all a phone sees of it, so most of them meet there. */
export const BUMPS = [
  { a: p('Z'), b: p('b'), x: 122, y: 128, from: [-1, 0.15], t: 900 },
  { a: p('C'), b: p('U'), x: 108, y: 84, from: [-0.1, -1], t: 1150 },
  { a: p('A'), b: p('M'), x: 112, y: 58, from: [-1, -0.3], t: 1380 },
  { a: p('Y'), b: p('Q'), x: 150, y: 112, from: [1, 0.3], t: 1600 },
  { a: p('D'), b: p('L'), x: 156, y: 52, from: [0.4, -1], t: 1830 },
  { a: p('P'), b: p('X'), x: 92, y: 118, from: [-0.7, 0.7], t: 2060 },
] as const;
/** Two that take each other's place first. */
export const SWAPS = [[p('H'), p('e')], [p('K'), p('V')], [p('N'), p('O')], [p('G'), p('W')], [p('R'), p('i')]] as const;
/** Lying in sight before it starts, at the edges of the window (fractions of it, from the middle). */
const LYING = [[-0.3, -0.47], [0.44, -0.4], [0.12, -0.48], [-0.47, -0.3], [0.34, 0.46], [-0.47, 0.3], [-0.05, 0.49], [-0.32, 0.46], [0.48, 0.02], [-0.44, 0.02]] as const;
/** How far a piece reaches from its middle, that way, near enough. */
const reach = (q: Piece, u: readonly [number, number]) => (Math.abs(u[0]) * q.w + Math.abs(u[1]) * q.h) * 0.42;
export const middle = (q: Piece) => [q.x + q.w / 2, q.y + q.h / 2] as const;

/** Every piece's way, and what happens on it, for a window that shows `vw` x `vh` of the island's pixels. */
export function plan(pieces: Piece[], vw: number, vh: number): { ways: Key[][]; beats: Beat[] } {
  const ways: Key[][] = [], beats: Beat[] = [], home = (i: number) => middle(pieces[i]!);
  /** just out of sight, that way from the middle */
  const outside = (i: number, dx: number, dy: number) => {
    const far = Math.hypot(pieces[i]!.w, pieces[i]!.h) * 0.6;
    const k = Math.min((vw / 2 + far) / Math.max(1e-3, Math.abs(dx)), (vh / 2 + far) / Math.max(1e-3, Math.abs(dy)));
    return [W / 2 + dx * k, H / 2 + dy * k] as const;
  };
  const end = (i: number, t: number) => {
    const [x, y] = home(i);
    beats.push({ t, what: 'home', x, y });
    return { t, x, y, a: 0, s: 1 };
  };
  for (const { a, b, x, y, from, t } of BUMPS) {
    const d = Math.hypot(...from), u = [from[0] / d, from[1] / d] as const;
    beats.push({ t, what: 'bump', x, y });
    [a, b].forEach((i, k) => {
      const s = k ? -1 : 1, [ox, oy] = outside(i, u[0] * s, u[1] * s), spin = s * (30 + (i % 4) * 15), r = reach(pieces[i]!, u);
      const at = (far: number) => ({ x: x + u[0] * s * far, y: y + u[1] * s * far });
      ways[i] = [
        { t: t - 620, x: ox, y: oy, a: spin * 2, s: 1.15, e: IN },
        { t, ...at(r), a: spin * 0.3, s: 1.15, e: 'linear' },
        { t: t + 70, ...at(r - 2), a: spin * 0.3, s: 1.04, e: OUT }, // (the hit holds for a moment)
        { t: t + 430, ...at(r + 30), a: -spin * 1.6, s: 1.15, e: SOFT },
        end(i, t + 1080),
      ];
    });
  }
  SWAPS.forEach(([a, b], k) => {
    const no = 2080 + k * 170; // it doesn't fit
    [a, b].forEach((i, m) => {
      const [x, y] = home(m ? a : b), [hx, hy] = home(i), t = 1000 + k * 130 + m * 90, [ox, oy] = outside(i, x - W / 2 + (m ? 40 : -40), (k % 2 ? 1 : -1) * 90);
      const shake = [3, -3, 2, 0].map((dx, j) => ({ t: no + 60 * (j + 1), x: x + dx, y, a: dx * 1.5, s: 1.06 }));
      const long = Math.hypot(hx - x, hy - y), go = no + 300;
      beats.push({ t: no + m * 5, what: 'wrong', x, y });
      ways[i] = [
        { t: t - 700, x: ox, y: oy, a: m ? 80 : -110, s: 1.15, e: SNAP },
        { t, x, y, a: 0, s: 1 },
        { t: no, x, y, a: 0, s: 1 },
        ...shake,
        // round each other, not through
        { t: go + 430, x: (x + hx) / 2 + ((hy - y) / long) * 14, y: (y + hy) / 2 - ((hx - x) / long) * 14, a: m ? 14 : -14, s: 1.14, e: OUT },
        end(i, go + 900 + m * 60),
      ];
      ways[i]!.at(-3)!.e = IN;
    });
  });
  let rest = 0;
  pieces.forEach((q, i) => {
    if (ways[i]) return;
    const t = 120 + (1 - middle(q)[1] / H) * 1000 + ((i * 7) % 5) * 70, turn = i * 2.4, spot = LYING[rest++]; // (the golden angle: from all sides)
    const [x, y] = spot ? [W / 2 + spot[0] * vw, H / 2 + spot[1] * vh] : outside(i, Math.cos(turn), Math.sin(turn));
    ways[i] = [{ t, x, y, a: ((i * 67) % 150) - 75, s: 1.1, e: SNAP }, end(i, t + 780)];
  });
  return { ways, beats: beats.sort((a, b) => a.t - b.t) };
}
