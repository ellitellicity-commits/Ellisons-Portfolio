import { describe, expect, it } from 'vitest';
import { READABLE, SHEET_W, TAB_H, SIDE_H, held, sheets, wider } from '../../src/house/folder-place';

// The words of a folder open in the 3D room lie on its two sheets (#100): the same numbers place both.
describe('the open folder', () => {
  it.each([[1920, 950], [1440, 790], [1280, 600], [1024, 768]])('fits a %i x %i window under the top bar, its sheets readable and apart', (vw, vh) => {
    const h = held(vw, vh), { files, readme } = sheets(h);
    expect(files.left).toBeGreaterThan(0);
    expect(readme.left + readme.width).toBeLessThan(vw);
    expect(files.left + files.width).toBeLessThan(readme.left);
    expect(h.y - (SIDE_H / 2 + TAB_H) * h.px).toBeGreaterThanOrEqual(73.9);
    expect(h.y + (SIDE_H / 2) * h.px).toBeLessThanOrEqual(vh);
    expect(files.width).toBeCloseTo(SHEET_W * h.px);
    expect(files.width).toBeGreaterThanOrEqual(READABLE);
    expect(vw - (readme.left + readme.width)).toBeCloseTo(files.left); // in the middle
  });
  it('keeps the name buttons on their folders in the wider view', () => {
    expect(wider({ a: [500, 500, 600, 0] }).a).toEqual([500, 500, 588, 60]);
  });
});
