import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Pace, Still } from '../../src/room3d/pace';
import { Things } from '../../src/room3d/things';
import { plainGlass } from '../../src/room3d/look';

const frames = (p: Pace, ms: number, n: number) => {
  for (let i = 0; i < n; i++) p.frame(ms);
};

describe('the room is drawn only when it changes (pace.ts)', () => {
  const camera = new THREE.PerspectiveCamera(50, 1.6);
  const make = () => {
    const scene = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    scene.add(box);
    const still = new Still();
    still.same(scene, camera, 16, []);
    return { scene, box, still };
  };
  it('the same picture is not drawn again, until it is a second old', () => {
    const { scene, still } = make();
    expect(still.same(scene, camera, 16, [])).toBe(true);
    expect(still.same(scene, camera, 1000, [])).toBe(false);
  });
  it('anything that shows is a new picture: a move, a glow, something hidden, the light', () => {
    const { scene, box, still } = make();
    const changed = (also: number[] = []) => !still.same(scene, camera, 16, also);
    box.position.x = 0.01;
    expect(changed()).toBe(true);
    expect(changed()).toBe(false);
    box.material.emissiveIntensity = 2;
    expect(changed()).toBe(true);
    box.visible = false;
    expect(changed()).toBe(true);
    expect(changed([1])).toBe(true);
    expect(changed([1])).toBe(false);
  });
});

describe('a slow machine gets a smaller picture while things move (pace.ts)', () => {
  it('stays in full while it keeps up, even with a late frame now and then', () => {
    const p = new Pace();
    for (let i = 0; i < 300; i++) p.frame(i % 9 ? 16.7 : 60);
    expect(p.size).toBe(1);
  });
  it('goes smaller while that helps', () => {
    const p = new Pace();
    for (let i = 0; i < 400; i++) p.frame(30 * p.size ** 2);
    expect(p.size).toBeLessThan(0.85);
    expect(30 * p.size ** 2).toBeLessThan(20);
  });
  it('is in full again where smaller is no faster (a browser saving power)', () => {
    const p = new Pace();
    frames(p, 33, 60);
    expect(p.size).toBe(1);
  });
});

describe('what the pointer is on (things.ts)', () => {
  const root = new THREE.Group(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 50), view = { left: 0, top: 0, width: 400, height: 400 } as DOMRect;
  const ball = (name: string, x: number, z: number, r: number) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial());
    m.name = name;
    m.position.set(x, 0, z);
    root.add(m);
    return m;
  };
  ball('toybox', 0, 0, 1);
  const flask = ball('flask_paper', 0.3, 1.5, 0.2);
  camera.position.z = 6;
  camera.updateMatrixWorld();
  root.updateMatrixWorld(true);
  const things = new Things(root), ids = ['toybox', 'flask_paper'];
  const at = (x: number, y: number) => things.at(x, y, ids, camera, view);
  it('is the nearest one, not the big one behind it', () => {
    const p = flask.position.clone().project(camera);
    expect(at((p.x + 1) * 200, 200)).toBe('flask_paper');
    expect(at(170, 200)).toBe('toybox');
  });
  it('is one a few pixels away, and nothing far from everything', () => {
    const edge = 200 + 200 * new THREE.Vector3(0, Math.sin(Math.acos(1 / 6)), 1 / 6).project(camera).y;
    expect(at(200, 400 - edge - 8)).toBe('toybox');
    expect(at(10, 10)).toBeNull();
  });
  it('is never something hidden', () => {
    flask.visible = false;
    const p = flask.position.clone().project(camera);
    expect(at((p.x + 1) * 200, 200)).toBe('toybox');
    flask.visible = true;
  });
});

it('no glass draws the room twice (look.ts)', () => {
  const pane = new THREE.MeshPhysicalMaterial({ transmission: 1, side: THREE.DoubleSide });
  plainGlass(pane);
  expect(pane.transmission).toBe(0);
  expect(pane.transparent && pane.forceSinglePass).toBe(true);
});
