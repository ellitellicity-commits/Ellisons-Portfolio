import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomLife, shake } from '../../src/room3d/room-life';

// DESIGN.md, "Room (not clickable)": the small things the room does by itself (#80, object 18).
const room = () => {
  const root = new THREE.Group();
  const add = (name: string, parent: THREE.Object3D, at: [number, number, number], mesh = false) => {
    const o = mesh ? new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.74, 0.2, 1, 8, 1)) : new THREE.Group();
    o.name = name;
    o.position.set(...at);
    parent.add(o);
    return o;
  };
  const sign = add('wall_sign', root, [1.35, 0, -3.488]);
  return { root, sign, note: add('welcome_note', sign, [0, 1.3, 0]), chair: add('desk_chair', root, [2.68, 0.4, -2.88]), plant: add('plant', root, [0.4, 0.37, -3.17], true) as THREE.Mesh, toy: add('block_vault', root, [1, 0.05, -1.2]) };
};
const camera = new THREE.PerspectiveCamera();
const run = (life: RoomLife, ms: number, idle = true, each?: () => void) => {
  for (let t = 0; t < ms; t += 16) {
    life.update(16, idle, camera, {} as Element);
    each?.();
  }
};
let still = false;
beforeEach(() => {
  still = false;
  vi.stubGlobal('matchMedia', () => ({ matches: still }));
  vi.stubGlobal('document', { querySelector: () => null });
});
afterEach(() => vi.unstubAllGlobals());

describe('the room itself', () => {
  it('swings the sign once on arrival, at most 2 degrees about its nail, and leaves it as it hung', () => {
    const { root, sign } = room(), life = new RoomLife(root), nail = new THREE.Vector3(1.35, 1.737, -3.475);
    const held = sign.worldToLocal(nail.clone());
    let most = 0, slip = 0;
    run(life, 4000, true, () => {
      most = Math.max(most, 2 * Math.acos(Math.min(1, sign.quaternion.w)));
      sign.updateMatrixWorld(true);
      slip = Math.max(slip, sign.localToWorld(held.clone()).distanceTo(nail));
    });
    expect(THREE.MathUtils.radToDeg(most)).toBeGreaterThan(1);
    expect(THREE.MathUtils.radToDeg(most)).toBeLessThanOrEqual(2);
    expect(slip).toBeLessThan(1e-6);
    expect(sign.quaternion.w).toBeCloseTo(1, 8);
    expect(sign.position.toArray()).toEqual([1.35, 0, -3.488]);
  });
  it('shakes the leaves for a landing, never the pot, and they come back to rest', () => {
    const { root, plant } = room(), life = new RoomLife(root);
    const at = () => Float32Array.from(plant.geometry.getAttribute('position').array), rest = at();
    life.landed('block_vault');
    run(life, 120);
    const now = at();
    const moved = (low: boolean) => Math.max(...rest.map((_, i) => (i % 3 === 0 && rest[i + 1]! + 0.37 < 0.2 === low ? Math.hypot(now[i]! - rest[i]!, now[i + 2]! - rest[i + 2]!) : 0)));
    expect(moved(false)).toBeGreaterThan(0.001);
    expect(moved(true)).toBe(0);
    run(life, 1000);
    at().forEach((v, i) => expect(v).toBeCloseTo(rest[i]!, 6));
  });
  it('shakes more the nearer a toy lands', () => {
    expect(shake(0.5)).toBe(1);
    expect(shake(2)).toBeGreaterThan(shake(3));
    expect(shake(9)).toBe(0.2);
  });
  it('flutters the note and turns the chair now and then, only while nothing is open', () => {
    const { root, note, chair } = room(), life = new RoomLife(root);
    run(life, 2700);
    life.soon();
    run(life, 3000, false);
    expect(note.quaternion.w).toBe(1);
    expect(chair.quaternion.w).toBe(1);
    let [n, c] = [0, 0];
    run(life, 6000, true, () => {
      n = Math.max(n, Math.abs(note.quaternion.z));
      c = Math.max(c, Math.abs(chair.quaternion.y));
    });
    expect(n).toBeGreaterThan(0.004);
    expect(c).toBeGreaterThan(0.02);
    expect(chair.quaternion.w).toBeCloseTo(1, 6);
  });
  it('does nothing under reduced motion', () => {
    still = true;
    const { root, sign, plant } = room(), life = new RoomLife(root), rest = Float32Array.from(plant.geometry.getAttribute('position').array);
    life.landed('block_vault');
    life.soon();
    run(life, 3000);
    expect(sign.quaternion.w).toBe(1);
    expect(Float32Array.from(plant.geometry.getAttribute('position').array)).toEqual(rest);
  });
});
