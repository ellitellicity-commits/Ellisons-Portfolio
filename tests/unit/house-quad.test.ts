import { describe, expect, it } from 'vitest';
import { project, type Pt } from '../../src/house/quad';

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
