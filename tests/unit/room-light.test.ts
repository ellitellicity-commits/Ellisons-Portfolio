import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Manifest } from '../../src/room3d/look';

// The papers on the desk stayed at full daylight in a room gone dark behind its curtains, and looked lit from inside
// (owner, 2026-12-23): the number that dims them had been lost on its way into the manifest.
const { places, ceiling, drawn } = JSON.parse(readFileSync('public/art/room3d/manifest.json', 'utf8')) as Manifest;

test('what lies in the 3D room dims with the spot it lies on when the curtains are drawn', () => {
  expect(Object.keys(places).sort()).toEqual(['case', 'desk', 'door', 'folder_box', 'front', 'rug', 'shelf', 'wall']);
  for (const p of Object.values(places)) {
    expect(p.drawn.daylight).toBeGreaterThan(0.02);
    expect(p.drawn.daylight).toBeLessThan(0.5);
    expect(p.drawn.lamplit).toBeLessThan(1);
    expect(p.lamp.every((v) => v > 0)).toBe(true);
  }
  expect(places.desk.drawn.daylight).toBeLessThan(places.rug.drawn.daylight); // (the desk is in the far corner)
});

test('every map that is fetched later is listed, for the walls and the furniture', () => {
  for (const later of [drawn, ceiling]) for (const kind of [later.lightmaps, later.glossmaps]) expect(new Set(Object.values(kind).map((m) => m.set))).toEqual(new Set(['shell', 'props']));
});
