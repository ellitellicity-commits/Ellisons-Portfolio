import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUMPS, SWAPS, WHOLE, home, plan, type Key } from '../../src/plain/puzzle-plan';

const at = (way: Key[], t: number) => way.find((k) => k.t === t)!;
describe.each([['a wide window', 256, 144], ['a phone', 89, 192], ['a square one', 256, 192]])('the puzzle in %s', (_, vw, vh) => {
  const { ways, beats } = plan(vw, vh);
  it('brings all 48 pieces home, in time, each step after the one before', () => {
    expect(ways).toHaveLength(48);
    ways.forEach((way, i) => {
      way.slice(1).forEach((k, n) => expect(k.t).toBeGreaterThan(way[n]!.t));
      expect(way[0]!.t).toBeGreaterThanOrEqual(0);
      const last = way.at(-1)!;
      expect([last.x, last.y, last.a, last.s]).toEqual([...home(i), 0, 1]);
      expect(last.t).toBeLessThan(WHOLE);
    });
    expect(beats.filter((b) => b.what === 'home')).toHaveLength(48);
  });
  it('lets pairs bump: both there at the same moment, touching, then thrown apart', () => {
    for (const { a, b, t } of BUMPS) {
      const gap = (time: number) => Math.hypot(at(ways[a]!, time).x - at(ways[b]!, time).x, at(ways[a]!, time).y - at(ways[b]!, time).y);
      expect(gap(t)).toBeCloseTo(32);
      expect(gap(t + 430)).toBeGreaterThan(80);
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
