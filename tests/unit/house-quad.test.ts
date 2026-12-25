import { describe, expect, it } from 'vitest';
import { flatMatrix, project, type Pt } from '../../src/house/quad';
import desktop from '../../src/generated/house2d-layout-desktop.json';
import phone from '../../src/generated/house2d-layout-phone.json';

describe('quadMatrix', () => {
  it('maps the box corners onto the quad corners, perspective included', () => {
    const q: [Pt, Pt, Pt, Pt] = [[100, 50], [420, 80], [400, 210], [120, 190]];
    const [w, h] = [400, 150];
    const corners: Pt[] = [[0, 0], [w, 0], [w, h], [0, h]];
    corners.forEach(([x, y], i) => {
      const [X, Y] = project(w, h, q, x, y);
      expect(X).toBeCloseTo(q[i]![0], 3);
      expect(Y).toBeCloseTo(q[i]![1], 3);
    });
  });
});

describe('flatMatrix', () => {
  it('lays the name on both signs without perspective, which Safari may leave out: right in the middle, its ends within a hair (2026-12-25)', () => {
    for (const ab of [phone, desktop]) {
      const [W, H] = ab.size as [number, number], s = (W < H ? 390 : 1440) / W;
      const q = ab.quads.wall_sign.map(([x, y]) => [x! * W * s, y! * H * s] as Pt) as unknown as [Pt, Pt, Pt, Pt];
      const [w, h] = [640, 172], css = flatMatrix(w, h, q);
      expect(css).toMatch(/^matrix\(/); // no matrix3d
      const [a, b, c, d, e, f] = css.slice(7, -1).split(',').map(Number) as [number, number, number, number, number, number];
      // (the name takes the middle two thirds of the board)
      for (const [x, y, off] of [[w / 2, h / 2, 0.01], [w * 0.16, h / 2, 2.5], [w * 0.84, h / 2, 2.5], [w / 2, h * 0.25, 1], [w / 2, h * 0.75, 1]] as const) {
        const [X, Y] = project(w, h, q, x, y);
        expect(Math.hypot(a * x + c * y + e - X, b * x + d * y + f - Y)).toBeLessThan(off);
      }
    }
  });
});
