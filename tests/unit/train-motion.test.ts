import { describe, expect, it } from 'vitest';
import { along } from '../../src/room3d/train';

describe("the toy engine's lap (#76, #80)", () => {
  it('starts and ends where it is parked, always forwards, gaining speed and losing it again', () => {
    expect(along(0)).toBe(0);
    expect(along(1)).toBe(1);
    const steps = Array.from({ length: 100 }, (_, i) => along((i + 1) / 100) - along(i / 100));
    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(steps[0]!).toBeLessThan(steps[50]! / 5);
    expect(steps[99]!).toBeLessThan(steps[50]! / 5);
    expect(along(0.5)).toBeCloseTo(0.5);
    expect(Math.max(...steps.slice(1).map((s, i) => Math.abs(s - steps[i]!)))).toBeLessThan(0.002); // no jerk
  });
});
