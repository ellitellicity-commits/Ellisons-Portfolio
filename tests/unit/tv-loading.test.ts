import { existsSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import art from '../../src/generated/tv-loading.json';
import { cornersAt, landing, through, warp } from '../../src/plain/warp';

// The way out of the loading screen's TV (owner, 2026-12-23, #125): it has to end on the room exactly, on every window.
type P = readonly [number, number];
const rect = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const cover = (w: number, h: number) => {
  const pw = Math.max(w, (h * 4) / 3), ph = pw * 0.75;
  return rect((w - pw) / 2, (h - ph) / 2, pw, ph);
};
const quadOn = (s: { left: number; top: number; width: number; height: number }) => art.quad.map(([x, y]) => [s.left + x! * s.width, s.top + y! * s.height] as const);

test('a warp takes each corner where it should go', () => {
  const from = rect(0, 0, 400, 300), to: P[] = [[10, 20], [300, 5], [310, 280], [0, 240]];
  const m = warp(from, to);
  from.forEach((p, i) => through(m, p).forEach((v, k) => expect(v).toBeCloseTo(to[i]![k]!, 6)));
});

test('the picture starts filling the window and ends as the TV in the room, always shrinking', () => {
  const stage = { left: 0, top: 0, width: 1440, height: 900 }, from = cover(1440, 900), to = quadOn(stage);
  expect(cornersAt(0, from, to)).toEqual(from);
  cornersAt(1, from, to).forEach((p, i) => p.forEach((v, k) => expect(v).toBeCloseTo(to[i]![k]!, 6)));
  let last = Infinity;
  for (let u = 0; u <= 1.0001; u += 0.05) {
    const c = cornersAt(u, from, to), size = c[1]![0] - c[0]![0];
    expect(size).toBeLessThan(last);
    last = size;
  }
});

test('where the TV is in the window the move ends on the real room, else close to the TV with no edge showing', () => {
  const room = { left: 0, top: 0, width: 1440, height: 900 };
  expect(landing(room, 1440, 900)).toEqual({ stage: room, room: true });
  for (const [w, h] of [[390, 844], [320, 568], [360, 800], [430, 932], [768, 1024], [820, 1180], [600, 700]] as const) {
    // a tall window: the phone's room is another picture, 9 x 16, with no bookcase in it
    const { stage, room: whole } = landing({ left: 0, top: 0, width: (h * 9) / 16, height: h }, w, h);
    expect(whole).toBe(false);
    const [x0, y0, x1, y1] = art.region as [number, number, number, number];
    expect(stage.left + x0 * stage.width, `${w} x ${h} left`).toBeLessThanOrEqual(0);
    expect(stage.left + x1 * stage.width, `${w} x ${h} right`).toBeGreaterThanOrEqual(w);
    expect(stage.top + y0 * stage.height, `${w} x ${h} top`).toBeLessThanOrEqual(0);
    expect(stage.top + y1 * stage.height, `${w} x ${h} bottom`).toBeGreaterThanOrEqual(h);
    const tv = (art.tv[2]! - art.tv[0]!) * stage.width;
    expect(tv, `${w} x ${h} the TV`).toBeLessThanOrEqual(w * 1.05);
    expect(tv).toBeGreaterThan(w * 0.3);
  }
});

test('the loading screen stays light, and its music and fanfare are here with their credits', () => {
  const size = (f: string) => statSync(`public/art/loading/tv/${f}.webp`).size;
  expect(['day', 'dusk', 'night', 'birds', 'petals'].reduce((n, f) => n + size(f), 0)).toBeLessThan(150 * 1024);
  for (const n of ['intro-music', 'intro-powerup']) {
    for (const e of ['webm', 'm4a']) expect(existsSync(`public/audio/${n}.${e}`)).toBe(true);
    expect(readFileSync('content/sound-credits.ts', 'utf8')).toContain(`"name": "${n}"`);
  }
});
