// Step 5 (#80): the contact shadows under the toys and the loose pieces.
import * as THREE from 'three';
import { floorAt, RUG } from '../../src/room3d/floor';
import { describe, expect, it } from 'vitest';
import { boundsOf, ContactShadows, footprint } from '../../src/room3d/shadows';

const brick = { centre: new THREE.Vector3(0, 0.01, 0), half: new THREE.Vector3(0.04, 0.01, 0.02) };
const yaw = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);

describe('contact shadows', () => {
  it('lie under the thing, with its size and its turn', () => {
    const f = footprint(brick, new THREE.Vector3(1, 0.012, -1), yaw(0.5), 0.012);
    expect([f.x, f.z]).toEqual([expect.closeTo(1, 5), expect.closeTo(-1, 5)]);
    expect(f.a).toBeCloseTo(0.04, 5);
    expect(f.b).toBeCloseTo(0.02, 5);
    expect(f.turn).toBeCloseTo(-0.5, 5); // x to z is the other way round from a yaw
  });

  it('stood on its end, only the end is on the floor', () => {
    const up = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    const f = footprint(brick, new THREE.Vector3(0, 0.052, 0), up, 0.012);
    expect(f.a).toBeCloseTo(0.02, 5);
    expect(f.b).toBeCloseTo(0.01, 5);
  });

  it('widen and fade as it leaves the rug, and are gone high up', () => {
    const at = (y: number) => footprint(brick, new THREE.Vector3(0, y, 0), yaw(0), 0.012);
    expect(at(0.06).dark).toBeLessThan(at(0.012).dark);
    expect(at(0.06).soft).toBeGreaterThan(at(0.012).soft);
    expect(at(0.5).dark).toBe(0);
  });

  it('a block made at an angle gets a shadow its own size, not its bounding box’s', () => {
    const pts = [[-0.1, -0.03], [0.1, -0.03], [0.1, 0.03], [-0.1, 0.03]].flatMap(([x, z]) => [0, 0.1].map((y) => new THREE.Vector3(x, y, z).applyQuaternion(yaw(0.7854))));
    const f = footprint(boundsOf(pts, yaw(0)), new THREE.Vector3(0, 0.012, 0), yaw(0.3), 0.012);
    expect(f.a).toBeCloseTo(0.1, 3);
    expect(f.b).toBeCloseTo(0.03, 3);
    expect(Math.abs(Math.cos(f.turn + 0.7854 + 0.3))).toBeCloseTo(1, 3);
    expect(f.dark).toBeGreaterThan(0.7);
  });

  it('lies on the rug or on the boards, whichever is under it', () => {
    const s = new ContactShadows(2, floorAt);
    const m = new THREE.Matrix4(), at = new THREE.Vector3();
    const y = (i: number) => (s.mesh.getMatrixAt(i, m), at.setFromMatrixPosition(m).y);
    s.set(0, brick, new THREE.Vector3(1.5, 0.012, -0.4), yaw(0));
    s.set(1, brick, new THREE.Vector3(0.3, 0, -0.4), yaw(0));
    expect(y(0)).toBeCloseTo(RUG.y + 0.0008, 5);
    expect(y(1)).toBeCloseTo(0.0008, 5);
  });

  it('a thing that is not seen has none', () => {
    const s = new ContactShadows(2, () => 0.012);
    s.set(0, brick, new THREE.Vector3(0, 0.012, 0), yaw(0));
    s.set(0, null);
    expect(s.mesh.geometry.getAttribute('shape').getW(0)).toBe(0);
  });
});
