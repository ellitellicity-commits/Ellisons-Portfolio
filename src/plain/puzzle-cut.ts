// How the island is cut (owner, 2026-12-24, #125: "play around with the sizes, and shapes"): 38 pieces of every size and shape,
// drawn here in blocks of 16 x 16 of the island's pixels, one letter to a piece; then every edge two of them share gets a
// tab, large or small, round, square, pointed or a dovetail, into the one or the other.
const MAP = `
AAAABBCCCDDDDEEE
AAAABBCCCDDFFEEE
AAGGBBHHCDDFFEEE
JJGGGKHHLLFFFMEE
JJJGNKKmLLOOMMMl
kPPNNNKQQLOORMSS
TPPPNUUQQVVORRSS
TTPWWUUQXVVVRYYS
TTZWWWUXXaanbYYY
TZZZddeXfaabbbgY
TTZddeeeffhhbggg
TTTdiiefffhhhjjj`.trim().split('\n').join('');
export const W = 256, H = 192;
const U = 16, COLS = W / U, ROWS = H / U;
export const LETTERS = [...new Set(MAP)].join('');
/** Its number, by the letter it has above. */
export const piece = (letter: string) => LETTERS.indexOf(letter);
export type Piece = { x: number; y: number; w: number; h: number };

/** Half as wide as this, that far from the edge. */
const TABS = [
  [2, 2, 4, 5, 5, 5, 4, 2], // round
  [2, 2, 5, 5, 5, 5], // square
  [2, 2, 3, 4, 5, 6, 6], // a dovetail
  [2, 2, 6, 5, 4, 3, 2, 1], // an arrow
  [5, 5, 7, 8, 8, 6], // wide and flat
];
const SMALL = [[2, 1, 2, 3, 2], [1, 1, 3, 3], [1, 2, 3, 3]];

/** Whose each of the island's pixels is, and the box round each piece. */
export function cut(): { of: Uint8Array; pieces: Piece[] } {
  const of = new Uint8Array(W * H), unit = (c: number, r: number) => piece(MAP[r * COLS + c]!);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) of[y * W + x] = unit(Math.floor(x / U), Math.floor(y / U));
  const size = new Uint16Array(LETTERS.length), seen = new Uint16Array(W * H), next = new Uint16Array(W * H);
  for (const p of of) size[p]!++;
  let mark = 0;
  /** still one piece, and no part of it hangs by a corner */
  const whole = (p: number) => {
    let n = 1, k = 0;
    mark++;
    seen[(next[0] = of.indexOf(p))] = mark;
    while (k < n) {
      const i = next[k++]!, x = i % W;
      for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (of[j] === p && seen[j] !== mark) (seen[j] = mark), (next[n++] = j);
    }
    return n === size[p];
  };
  /** A tab into `from`, for `to`, out of the edge that runs through (x, y); false if there is no room for it. */
  const tab = (x: number, y: number, down: boolean, side: number, shape: readonly number[], to: number, from: number) => {
    const at: number[] = [];
    shape.forEach((half, deep) => {
      for (let t = -half; t < half; t++) {
        const d = side > 0 ? deep : -deep - 1, px = down ? x + d : x + t, py = down ? y + t : y + d;
        at.push(px < 0 || py < 0 || px >= W || py >= H ? -1 : py * W + px);
      }
    });
    if (at.some((i) => of[i] !== from)) return false;
    const give = (a: number, b: number) => {
      for (const i of at) of[i] = b;
      size[a]! -= at.length;
      size[b]! += at.length;
    };
    give(from, to);
    if (whole(from)) return true;
    give(to, from);
    return false;
  };
  let n = 0;
  for (const down of [true, false]) {
    const lines = down ? COLS : ROWS, along = down ? ROWS : COLS;
    for (let l = 1; l < lines; l++) for (let s = 0; s < along; ) {
      const two = (k: number) => (k >= along ? '' : down ? `${unit(l - 1, k)} ${unit(l, k)}` : `${unit(k, l - 1)} ${unit(k, l)}`);
      const [a, b] = two(s).split(' ').map(Number) as [number, number];
      let e = s + 1;
      while (two(e) === two(s)) e++;
      if (a !== b) {
        n++;
        const long = e - s, mid = ((s + e) * U) / 2 + (long > 1 ? ((n * 5) % 7) - 3 : 0), shapes = long > 1 ? TABS : SMALL;
        // the one way or the other, and one kind or the next, until there is room for it
        for (let k = 0; k < shapes.length * 2; k++) {
          const into = (n + k) % 2 ? 1 : -1, shape = shapes[(n * 3 + (k >> 1)) % shapes.length]!;
          if (tab(down ? l * U : mid, down ? mid : l * U, down, into, shape, into > 0 ? a : b, into > 0 ? b : a)) break;
        }
      }
      s = e;
    }
  }
  const box = [...LETTERS].map(() => [W, H, 0, 0] as [number, number, number, number]);
  of.forEach((p, i) => {
    const x = i % W, y = Math.floor(i / W), q = box[p]!;
    box[p] = [Math.min(q[0], x), Math.min(q[1], y), Math.max(q[2], x + 1), Math.max(q[3], y + 1)];
  });
  return { of, pieces: box.map(([x, y, x1, y1]) => ({ x, y, w: x1 - x, h: y1 - y })) };
}
