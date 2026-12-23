import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RINGS } from '../../src/house/block-intro';
import { BOX, CRITTER, critterAt, EVERY_MS, HOME, NODS_AT, tips, type Rounds } from '../../src/house/critter';

const first: Rounds = { rings: RINGS, stop: null };
const poses = (from: number, to: number, r: Rounds) => {
  const all: string[] = [];
  for (let u = from; u < to; u += 10) { const p = critterAt(u, r).pose.replace(/_\d$/, ''); if (all.at(-1) !== p) all.push(p); }
  return all;
};

describe("PomodoroCritter's critter, on its block", () => {
  it('has a picture for every pose, in both lights', () => {
    for (const c of CRITTER) for (const m of ['lamplit', 'daylight']) for (const x of ['avif', 'webp']) expect(existsSync(`public/art/house2d/${m}/critter/${c}.${x}`), `${m} ${c}`).toBe(true);
  });
  it('sleeps, is woken by the timer, slides off, hangs, climbs back (slipping once) and sleeps again', () => {
    expect(poses(0, RINGS + 7000, first)).toEqual(['sleep', 'jolt', 'slide', 'hang', 'climb', 'slide', 'climb', 'glow', 'yawn', 'sleep']);
  });
  it('nods off the slope again later, without the timer', () => {
    expect(poses(RINGS + 7000, RINGS + EVERY_MS + 7000, first)).toEqual(['sleep', 'slide', 'hang', 'climb', 'slide', 'climb', 'glow', 'yawn', 'sleep']);
    expect(poses(0, NODS_AT, { rings: null, stop: null })).toEqual(['sleep']);
  });
  it('sleeps on once the visitor has pressed something, but always gets back onto its block first', () => {
    const stop = RINGS + 1500; // (it hangs there now)
    expect(poses(stop, stop + 60000, { ...first, stop })).toEqual(['hang', 'climb', 'slide', 'climb', 'glow', 'yawn', 'sleep']);
    expect(poses(500, 60000, { ...first, stop: 500 })).toEqual(['sleep']);
  });
  it('is still under reduced motion, and the block level', () => {
    const { pose, x, y, turn, tall } = critterAt(Infinity, first);
    expect([pose, Math.abs(x), Math.abs(y), turn, tall]).toEqual(['sleep', 0, 0, 0, 1]);
    expect(tips(Infinity, first)).toBe(0);
  });
  it('tips the block while it hangs, and only then', () => {
    expect(tips(RINGS + 500, first)).toBe(0);
    expect(tips(RINGS + 1700, first)).toBeGreaterThan(3);
    expect(tips(RINGS + 4000, first)).toBe(0);
  });
  it('moves without jumps while it stays in one pose, and never far from the block', () => {
    let was = critterAt(0, first);
    for (let u = 5; u < 40000; u += 5) {
      const c = critterAt(u, first), [hx, hy] = HOME[c.pose], x = hx + c.x + BOX / 2, y = hy + c.y + BOX / 2;
      if (c.pose === was.pose) expect(Math.hypot(c.x - was.x, c.y - was.y), `${u} ${c.pose}`).toBeLessThan(0.03);
      expect(x).toBeGreaterThan(0.05);
      expect(y).toBeLessThan(1);
      was = c;
    }
  });
});
