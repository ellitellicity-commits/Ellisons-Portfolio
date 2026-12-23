import { describe, expect, it } from 'vitest';
import { IDLE } from '../../src/house/pelari-beats';

const plain = (p: string) => /^sit_(\d|blink)$/.test(p);
describe('Pelari, when nobody asks (owner, 2026-12-23: its expressions came "way too often")', () => {
  it('is calm for at least ten seconds between one expression and the next, round and round', () => {
    const gaps: number[] = [];
    let calm = 0, was = true;
    for (const [pose, ms] of [...IDLE, ...IDLE]) {
      if (plain(pose)) calm += ms;
      else {
        if (calm > 1000) gaps.push(calm);
        calm = 0;
      }
      was = plain(pose);
    }
    expect(was).toBe(true);
    expect(gaps).toHaveLength(6); // it thinks, waves, slips; twice
    for (const g of gaps) expect(g).toBeGreaterThanOrEqual(10000);
  });
  it('changes its picture no faster than it can be followed, but for a blink', () => {
    for (const [pose, ms] of IDLE) expect(ms).toBeGreaterThanOrEqual(pose === 'sit_blink' ? 120 : 250);
  });
});
