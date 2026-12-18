// Put away (Step 5, #80): the toy box is solid to a toy carried in by Tidy up, dropped from the hand
// or thrown in, and inside it no toy lies in another (owner, 2026-12-17).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Carry } from '../../src/room3d/carry';
import type { Bounds } from '../../src/room3d/shadows';

const at = new THREE.Vector3(1.82, 0.012, -0.9);
const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.2445);
const back = q.clone().invert();
const BOX = { at, q, floorY: at.y + 0.1, rimY: at.y + 0.5, halfX: 0.41, halfZ: 0.2 };
// the toys' own sizes (half), width, height, depth
const TOYS: [string, number, number, number][] = [
  ['floodnet', 0.1, 0.066, 0.135], ['vault', 0.13, 0.033, 0.066], ['golazo26', 0.065, 0.065, 0.065], ['pomodoro', 0.035, 0.065, 0.066],
  ['ra', 0.098, 0.086, 0.1], ['paper', 0.098, 0.086, 0.1], ['controller', 0.08, 0.028, 0.06], ['prints', 0.09, 0.005, 0.09],
];
const bounds = (h: number[]): Bounds => ({ centre: new THREE.Vector3(0, h[1], 0), half: new THREE.Vector3(...(h as [number, number, number])) });
const make = (x: number, y: number, z: number, yaw = 0.4) => {
  const n = new THREE.Object3D();
  n.position.set(x, y, z);
  n.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  n.updateMatrixWorld(true);
  return n;
};

/** How deep any of it is in the box's walls, or in the raised lid behind it. */
function inWood(n: THREE.Object3D, h: number[]) {
  let deep = 0;
  for (let i = 0; i < 729; i++) {
    const k = [i % 9, Math.floor(i / 9) % 9, Math.floor(i / 81)].map((v) => v / 4 - 1);
    const p = new THREE.Vector3(k[0]! * h[0]!, h[1]! + k[1]! * h[1]!, k[2]! * h[2]!).applyQuaternion(n.quaternion).add(n.position).sub(at).applyQuaternion(back);
    const x = Math.abs(p.x), z = Math.abs(p.z);
    if (p.y < 0.4995 && p.y > 0.1 && x < 0.43 && z < 0.22 && !(x < 0.412 && z < 0.202)) deep = Math.max(deep, Math.min(0.43 - x, 0.22 - z));
    if (p.y > 0.5 && p.y < 0.94 && x < 0.45 && p.z < -0.24 && p.z > -0.36) deep = Math.max(deep, 0.02);
  }
  return deep;
}

describe('putting a toy in the box', () => {
  it('carries it over the rim from anywhere in the room, never through a wall or the lid', () => {
    for (const [name, ...h] of TOYS)
      for (const [x, z] of [[1.36, -0.44], [1.75, -0.42], [2.52, -0.75], [1.15, -0.95], [0.3, -0.3], [2.7, -0.2], [0.4, -2.4], [2.5, -2.2], [1.1, -1.3]] as const) {
        const c = new Carry(BOX), n = make(x, 0.012, z);
        c.start(name, n, bounds(h));
        let deep = 0;
        for (let t = 0; t < 900 && c.busy; t += 8) {
          c.update(8);
          deep = Math.max(deep, inWood(n, h));
        }
        expect(c.inBox.has(name)).toBe(true);
        expect(deep, `${name} from ${x},${z}`).toBeLessThan(0.004);
      }
  });

  it('let go beside the box, short of the opening, it still goes over the rim', () => {
    for (const y of [0.05, 0.3, 0.45]) {
      const c = new Carry(BOX), n = make(1.9, y, -0.6, 0.24), h = [0.065, 0.065, 0.065];
      let landed = 0, deep = 0;
      c.drop('golazo26', n, () => landed++, bounds(h));
      for (let t = 0; t < 900 && c.busy; t += 8) {
        c.update(8);
        if (t > 60) deep = Math.max(deep, inWood(n, h));
      }
      expect(landed).toBe(1);
      expect(deep, `let go at ${y}`).toBeLessThan(0.004);
    }
  });

  it('gives each toy its own place: all eight fit under the lid and none lies in another', () => {
    const c = new Carry(BOX), nodes = TOYS.map(([name, ...h], i) => [name, make(0.8 + i * 0.2, 0.012, -0.3), h] as const);
    for (const [name, n, h] of nodes) {
      c.start(name, n, bounds(h));
      while (c.busy) c.update(16);
    }
    const boxes = nodes.map(([, n, h]) => {
      const b = new THREE.Box3();
      for (const a of [-1, 1]) for (const e of [0, 2]) for (const d of [-1, 1]) b.expandByPoint(new THREE.Vector3(a * h[0]!, e * h[1]!, d * h[2]!).applyQuaternion(n.quaternion).add(n.position).sub(at).applyQuaternion(back));
      return b;
    });
    boxes.forEach((a, i) => {
      expect(Math.max(-a.min.x, a.max.x)).toBeLessThan(0.412);
      expect(Math.max(-a.min.z, a.max.z)).toBeLessThan(0.202);
      expect(a.max.y).toBeLessThan(0.5);
      boxes.forEach((b, j) => {
        if (j > i) expect(a.clone().expandByScalar(-0.001).intersectsBox(b), `${nodes[i]![0]} and ${nodes[j]![0]}`).toBe(false);
      });
    });
  });
});
