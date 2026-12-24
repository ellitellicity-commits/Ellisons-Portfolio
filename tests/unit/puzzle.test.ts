import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { H, LETTERS, W, cut } from '../../src/plain/puzzle-cut';
import { BUMPS, SWAPS, WHOLE, middle, plan, type Key } from '../../src/plain/puzzle-plan';

const { of, pieces } = cut(), home = (i: number) => middle(pieces[i]!);
const at = (way: Key[], t: number) => way.find((k) => k.t === t)!;
describe.each([['a wide window', 256, 144], ['a phone', 89, 192], ['a square one', 256, 192]])('the puzzle in %s', (_, vw, vh) => {
  const { ways, beats } = plan(pieces, vw, vh);
  it('brings every piece home, in time, each step after the one before', () => {
    expect(ways).toHaveLength(pieces.length);
    ways.forEach((way, i) => {
      way.slice(1).forEach((k, n) => expect(k.t).toBeGreaterThan(way[n]!.t));
      expect(way[0]!.t).toBeGreaterThanOrEqual(0);
      const last = way.at(-1)!;
      expect([last.x, last.y, last.a, last.s]).toEqual([...home(i), 0, 1]);
      expect(last.t).toBeLessThan(WHOLE);
    });
    expect(beats.filter((b) => b.what === 'home')).toHaveLength(pieces.length);
  });
  it('lets pairs bump: both there at the same moment, touching, then thrown apart', () => {
    for (const { a, b, t } of BUMPS) {
      const gap = (time: number) => Math.hypot(at(ways[a]!, time).x - at(ways[b]!, time).x, at(ways[a]!, time).y - at(ways[b]!, time).y);
      expect(gap(t)).toBeGreaterThan(20);
      expect(gap(t)).toBeLessThan(70);
      expect(gap(t + 430)).toBeCloseTo(gap(t) + 60);
      expect(beats.some((x) => x.what === 'bump' && x.t === t)).toBe(true);
    }
  });
  it("puts pairs in each other's place first", () => {
    for (const [a, b] of SWAPS) for (const [i, other] of [[a, b], [b, a]] as const) expect(ways[i]!.filter((k) => k.x === home(other)[0] && k.y === home(other)[1]).length).toBeGreaterThan(1);
  });
  it('uses every piece for one thing only', () => {
    const all = [...BUMPS.flatMap((p) => [p.a, p.b]), ...SWAPS.flat()];
    expect(new Set(all).size).toBe(all.length);
  });
});
it('the stylesheet waits exactly as long', () => {
  expect(readFileSync('src/styles/loading.css', 'utf8')).toContain(`--whole: ${WHOLE / 1000}s;`);
});

describe('the cut', () => {
  const size = pieces.map((_, i) => of.reduce((n, p) => n + (p === i ? 1 : 0), 0));
  it('leaves no pixel over, and every piece in one', () => {
    expect(pieces).toHaveLength(LETTERS.length);
    expect(size.reduce((a, b) => a + b)).toBe(W * H);
    pieces.forEach((q, i) => {
      const next = [of.indexOf(i)], seen = new Set(next);
      while (next.length) {
        const k = next.pop()!, x = k % W;
        for (const j of [x ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (of[j] === i && !seen.has(j)) seen.add(j), next.push(j);
      }
      expect(seen.size, `${LETTERS[i]} ${q.w} x ${q.h}`).toBe(size[i]);
    });
  });
  it('has pieces of very different sizes, and hardly two the same shape (owner, 2026-12-24)', () => {
    expect(Math.max(...size) / Math.min(...size)).toBeGreaterThan(8);
    expect(new Set(pieces.map((q, i) => `${q.w} ${q.h} ${size[i]}`)).size).toBeGreaterThan(pieces.length - 3);
  });
});
