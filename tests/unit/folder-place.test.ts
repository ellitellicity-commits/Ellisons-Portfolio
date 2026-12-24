import { describe, expect, it } from 'vitest';
import { FOLDERS, READABLE, SHEET_W, TAB_H, SIDE_H, floating, held, sheets } from '../../src/house/folder-place';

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
});

describe('the folders floating over their box (owner, 2026-12-23)', () => {
  it.each([[1920, 950], [1440, 860], [1280, 600], [1024, 768], [820, 1180]])('in a %i x %i window: each whole, big enough to press, apart from the others, the box in view under them', (vw, vh) => {
    const { cols, at } = floating(vw, vh);
    expect(at).toHaveLength(FOLDERS);
    // a short last row is in the middle
    const last = at.slice(Math.floor((FOLDERS - 1) / cols) * cols);
    expect((last[0]!.x + last.at(-1)!.x) / 2).toBeCloseTo(vw / 2);
    for (const f of at) {
      expect(f.w).toBeGreaterThanOrEqual(96);
      expect(f.x - f.w / 2).toBeGreaterThan(0);
      expect(f.x + f.w / 2).toBeLessThan(vw);
      expect(f.y - f.h / 2).toBeGreaterThanOrEqual(125); // under the top bar and the way back
      expect(f.y + f.h / 2).toBeLessThanOrEqual(vh * 0.8);
    }
    for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) expect(Math.abs(a.x - b.x) >= a.w || Math.abs(a.y - b.y) >= a.h + 12).toBe(true);
    // in rows: never a staircase
    for (const [i, f] of at.entries()) expect(f.y).toBeCloseTo(at[i - (i % cols)]!.y);
  });
});
