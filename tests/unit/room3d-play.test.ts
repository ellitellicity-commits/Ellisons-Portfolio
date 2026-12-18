// Drag, throw and drop in the box (Step 5, #80, object 7), run for real in Node with stand-in toys of
// the real sizes: the hand, the throw, each toy's feel, the box.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { Play, type ToyParts } from '../../src/room3d/play';
import { BEHIND_BOX, FURNITURE, RUG, WALLS, YARD } from '../../src/room3d/floor';

const DT = 1000 / 60;
const at = new THREE.Vector3(1.82, 0.012, -0.9);
const boxQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.24);
const CAM = new THREE.Vector3(1.78, 1.6, 1.95);

function toy(x: number, z: number, half: [number, number, number], kg: number, ball = false): ToyParts {
  const node = new THREE.Object3D();
  node.position.set(x, RUG.y, z);
  node.updateMatrixWorld(true);
  const d = ball ? RAPIER.ColliderDesc.ball(half[0]) : RAPIER.ColliderDesc.cuboid(...half);
  d.setTranslation(0, half[1], 0).setMass(kg).setFriction(0.85).setRestitution(0.15);
  const pts: THREE.Vector3[] = [];
  for (const a of [-1, 1]) for (const b of [0, 2]) for (const c of [-1, 1]) pts.push(new THREE.Vector3(a * half[0], b * half[1], c * half[2]));
  return { node, rest: { p: node.position.clone(), q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1) }, colliders: [d], pts, parentInv: new THREE.Matrix4() };
}

function setup() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.createCollider(RAPIER.ColliderDesc.cuboid(3, 0.05, 3).setTranslation(1.6, -0.05, -1.7).setFriction(0.85).setRestitution(0.05)); // the boards, and the rug on them
  world.createCollider(RAPIER.ColliderDesc.cuboid(1, 0.006, 0.75).setTranslation(1.55, 0.006, -0.9).setFriction(0.85).setRestitution(0.05));
  // the box's four walls and floor (COL_toybox_*)
  const box = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(at.x, at.y, at.z).setRotation(boxQ));
  for (const [x, y, z, hx, hy, hz] of [[0, 0.292, -0.211, 0.43, 0.2075, 0.009], [0, 0.292, 0.211, 0.43, 0.2075, 0.009], [-0.421, 0.292, 0, 0.009, 0.2075, 0.202], [0.421, 0.292, 0, 0.009, 0.2075, 0.202], [0, 0.043, 0, 0.446, 0.0425, 0.236]] as const)
    world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z), box);
  for (const w of [...WALLS, ...FURNITURE, BEHIND_BOX]) {
    if (w.shape.kind !== 'cuboid') continue;
    const [x, y, z, qw] = w.rotation;
    world.createCollider(RAPIER.ColliderDesc.cuboid(...w.shape.half).setTranslation(...w.position).setRotation({ x, y, z, w: qw }));
  }
  const log = { land: [] as string[], rested: [] as { id: string; moved: boolean }[], boxed: [] as string[] };
  const play = new Play(RAPIER, world, { at, q: boxQ, floorY: at.y + 0.1, rimY: at.y + 0.5, halfX: 0.41, halfZ: 0.2 }, { ...YARD, y: RUG.y }, {
    land: (id) => log.land.push(id),
    rested: (id, moved) => log.rested.push({ id, moved }),
    boxed: (id) => log.boxed.push(id),
  });
  const run = (ms: number, each?: () => void) => {
    for (let t = 0; t < ms; t += DT) {
      each?.();
      play.beforeStep(DT);
      world.step();
      play.afterStep();
    }
  };
  const aim = (x: number, y: number, z: number) => play.reach(CAM, new THREE.Vector3(x, y, z).sub(CAM).normalize(), true);
  return { world, play, run, aim, log };
}
const CUBE: [number, number, number] = [0.0655, 0.0655, 0.0655];
const upOf = (t: ToyParts) => new THREE.Vector3(0, 1, 0).applyQuaternion(t.node.quaternion).y;

beforeAll(async () => {
  await RAPIER.init();
});

/** How deep any part of the toy is in the walls of the box (m): its corners and points between them. */
function inWalls(t: ToyParts) {
  const back = boxQ.clone().invert();
  let deep = 0;
  for (let i = 0; i < 125; i++) {
    const k = [i % 5, Math.floor(i / 5) % 5, Math.floor(i / 25)].map((n) => n / 4);
    const lo = t.pts[0]!, hi = t.pts.at(-1)!;
    const p = new THREE.Vector3(lo.x + (hi.x - lo.x) * k[0]!, lo.y + (hi.y - lo.y) * k[1]!, lo.z + (hi.z - lo.z) * k[2]!);
    p.applyQuaternion(t.node.quaternion).add(t.node.position).sub(at).applyQuaternion(back);
    if (p.y > 0.4995) continue;
    const x = Math.abs(p.x), z = Math.abs(p.z);
    if (x > 0.43 || z > 0.22 || (x < 0.412 && z < 0.202)) continue;
    deep = Math.max(deep, Math.min(0.43 - x, 0.22 - z));
  }
  return deep;
}

describe('drag and throw', () => {
  it('a held toy follows the pointer low over the rug, upright', () => {
    const { play, run, aim } = setup();
    const a = toy(1.36, -0.44, CUBE, 0.425);
    play.add('block_vault', a);
    play.grab('block_vault');
    run(700, () => aim(1.0, 0.08, -0.35));
    expect(a.node.position.x).toBeCloseTo(1.0, 1);
    expect(a.node.position.z).toBeCloseTo(-0.35, 1);
    expect(a.node.position.y).toBeGreaterThan(RUG.y + 0.005);
    expect(a.node.position.y).toBeLessThan(RUG.y + 0.04); // low enough to push the pile aside
    expect(upOf(a)).toBeGreaterThan(0.99);
  });

  it('let go while moving it is thrown, lands, lies still on the rug within 3 s, and leaves no body', () => {
    const { world, play, run, aim, log } = setup();
    const before = world.bodies.len();
    const a = toy(2.2, -0.4, CUBE, 0.425);
    play.add('block_vault', a);
    play.grab('block_vault');
    let x = 2.2;
    run(250, () => aim((x -= 0.03), 0.08, -0.4));
    const from = a.node.position.x;
    play.drop();
    let ms = 0;
    run(5500, () => play.active && (ms += DT));
    expect(from - a.node.position.x).toBeGreaterThan(0.2);
    expect(a.node.position.x).toBeGreaterThan(RUG.x0);
    expect(ms).toBeLessThan(3300);
    expect(log.rested).toEqual([{ id: 'block_vault', moved: true }]);
    expect(log.land.length).toBeGreaterThan(0);
    expect(world.bodies.len()).toBe(before);
  });

  it('the Golazo26 cube rolls on like a ball, further than another block, and stops on a face', () => {
    const far = (id: string) => {
      const { play, run } = setup();
      const a = toy(2.4, -0.35, CUBE, 0.425);
      play.add(id, a);
      play.toss(id, new THREE.Vector3(-2, 0, 0));
      let turned = 0;
      const was = new THREE.Quaternion();
      run(5500, () => {
        turned += was.angleTo(a.node.quaternion);
        was.copy(a.node.quaternion);
      });
      const q = a.node.quaternion;
      const face = Math.max(...[[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => Math.abs(new THREE.Vector3(...(v as [number, number, number])).applyQuaternion(q).y)));
      return { d: 2.4 - a.node.position.x, turned, face };
    };
    const ball = far('block_golazo26'), block = far('block_vault');
    expect(ball.d).toBeGreaterThan(block.d * 1.2);
    expect(ball.turned).toBeGreaterThan(Math.PI * 2); // more than a whole turn
    expect(ball.face).toBeGreaterThan(0.99);
  });

  it('a flask rights itself like a weighted toy, however it lands', () => {
    const { play, run } = setup();
    const a = toy(2.3, -0.35, [0.0677, 0.0677, 0.0677], 0.03, true);
    play.add('flask_ra', a);
    play.toss('flask_ra', new THREE.Vector3(-1.8, 0, 0));
    let least = 1;
    run(5500, () => (least = Math.min(least, upOf(a))));
    expect(least).toBeLessThan(0.9);
    expect(upOf(a)).toBeGreaterThan(0.98);
  });

  it('the prints stay flat', () => {
    const { play, run } = setup();
    const a = toy(2.3, -0.35, [0.08, 0.005, 0.08], 0.05);
    play.add('photo_prints', a);
    play.toss('photo_prints', new THREE.Vector3(-1.6, 0, 0));
    let least = 1;
    run(4000, () => (least = Math.min(least, upOf(a))));
    expect(least).toBeGreaterThan(0.999);
    expect(2.3 - a.node.position.x).toBeGreaterThan(0.15);
  });

  it('a thrown toy knocks one that lies in its way', () => {
    const { play, run, log } = setup();
    const a = toy(2.3, -0.35, CUBE, 0.425), b = toy(1.9, -0.35, CUBE, 0.2);
    play.add('block_vault', a);
    play.add('block_pomodorocritter', b);
    play.toss('block_vault', new THREE.Vector3(-2.4, 0, 0));
    run(5500);
    expect(1.9 - b.node.position.x).toBeGreaterThan(0.02);
    expect(log.rested.filter((r) => r.moved).map((r) => r.id).sort()).toEqual(['block_pomodorocritter', 'block_vault']);
  });

  it('toys that end up leaning on each other still come to rest (they used to keep waking each other)', () => {
    for (const x of [2.3, 2.25, 2.2]) {
      const { play, run } = setup();
      play.add('flask_ra', toy(x, -0.3, [0.0677, 0.0677, 0.0677], 0.03, true));
      play.add('block_vault', toy(1.9, -0.28, CUBE, 0.425));
      play.add('flask_paper', toy(1.76, -0.28, [0.0677, 0.0677, 0.0677], 0.03, true));
      play.toss('flask_ra', new THREE.Vector3(-2, 0, 0));
      run(9000);
      expect(play.active).toBe(false);
    }
  });

  it('the prints come free from under a block and over the rug edge, where they lie after the spill', () => {
    const { play, run, aim } = setup();
    const a = toy(1.75, -0.18, [0.08, 0.005, 0.08], 0.05);
    play.add('photo_prints', a);
    play.add('block_vault', toy(1.8, -0.26, CUBE, 0.425));
    play.grab('photo_prints');
    run(500, () => aim(1.4, 0.05, -0.45));
    expect(a.node.position.x).toBeCloseTo(1.4, 1);
    expect(a.node.position.z).toBeCloseTo(-0.45, 1);
  });

  it('held at the box it goes up over the rim, never through it, and let go there it is put in', () => {
    const { play, run, aim, log } = setup();
    const a = toy(1.86, -0.33, CUBE, 0.425);
    play.add('block_vault', a);
    play.grab('block_vault');
    let through = false;
    const inv = boxQ.clone().invert();
    const check = () => {
      const p = a.node.position.clone().sub(at).applyQuaternion(inv);
      if (Math.abs(p.x) < 0.4 && p.z < 0.21 && p.z > -0.2 && a.node.position.y < at.y + 0.46) through = true;
    };
    for (let k = 0; k <= 30; k++) run(DT, () => (aim(1.84, 0.05 + (k / 30) * 0.45, -0.33 - (k / 30) * 0.57), check()));
    run(900, () => (aim(1.82, at.y + 0.5, -0.9), check()));
    expect(through).toBe(false);
    expect(play.over).toBe(true);
    expect(a.node.position.y).toBeGreaterThan(at.y + 0.5);
    expect(play.drop()).toBe(true);
    expect(log.boxed).toEqual(['block_vault']);
    expect(play.over).toBe(false);
  });

  it('a throw that lands in the box goes in; a wild one stays in the room', () => {
    const { play, run, log } = setup();
    const a = toy(1.86, -0.33, CUBE, 0.425), b = toy(1.1, -0.4, CUBE, 0.425);
    play.add('block_vault', a);
    play.add('block_golazo26', b);
    const T = 0.68;
    play.toss('block_vault', new THREE.Vector3((at.x - 1.86) / T, 0.45 / T + 0.5 * 9.81 * T, (at.z + 0.33) / T));
    play.toss('block_golazo26', new THREE.Vector3(-9, 4, 5)); // clamped to 3 m/s, kept in by the walls
    run(6000);
    expect(log.boxed).toEqual(['block_vault']);
    const p = b.node.position;
    expect(p.x > YARD.x0 && p.x < YARD.x1 && p.z > YARD.z0 && p.z < YARD.z1).toBe(true);
    expect(p.y).toBeLessThan(0.3);
  });

  it('the box is solid to a toy in the hand, from the moment it is picked up, however it is pushed', () => {
    for (const [x, z] of [[1.36, -0.44], [1.86, -0.4], [2.45, -0.6], [1.15, -0.95]] as const)
      for (const [tx, ty, tz] of [[1.82, 0.1, -0.9], [1.82, 0.3, -0.6], [1.5, 0.05, -1.6], [2.2, 0.6, -1.4]] as const) {
        const { play, run, aim } = setup();
        const a = toy(x, z, CUBE, 0.425);
        play.add('block_vault', a);
        play.grab('block_vault');
        let deep = 0;
        // at the box, off it, and at it again, fast; the lid is shut, so it may not go in either
        run(900, () => {
          play.reach(CAM, new THREE.Vector3(tx, ty, tz).sub(CAM).normalize(), false);
          deep = Math.max(deep, inWalls(a));
        });
        run(300, () => (aim(x, 0.05, 0), (deep = Math.max(deep, inWalls(a)))));
        run(600, () => (play.reach(CAM, new THREE.Vector3(tx, ty, tz).sub(CAM).normalize(), false), (deep = Math.max(deep, inWalls(a)))));
        expect(deep, `from ${x},${z} to ${tx},${ty},${tz}`).toBeLessThan(0.011); // a corner turning, for a step; the wall is 0.018
      }
  });

  it('a toy thrown at the box bounces off it', () => {
    for (const id of ['block_vault', 'block_golazo26', 'controller', 'photo_prints'])
      for (const [x, z, vx, vz] of [[1.8, -0.15, 0, -3], [1.0, -0.9, 3, 0], [2.5, -0.3, -2, -2]] as const) {
        const { play, run, log } = setup();
        const a = toy(x, z, id === 'photo_prints' ? [0.09, 0.006, 0.09] : CUBE, 0.3);
        play.add(id, a);
        play.toss(id, new THREE.Vector3(vx, 0, vz));
        let deep = 0;
        run(5500, () => log.boxed.length || (deep = Math.max(deep, inWalls(a))));
        expect(deep, `${id} from ${x},${z}`).toBeLessThan(0.015); // a corner, for the one step of the knock; the wall is 0.018
      }
  });

  it('a toy can be carried and thrown off the rug, onto the boards', () => {
    const { play, run, aim } = setup();
    const a = toy(1.0, -0.4, CUBE, 0.425);
    play.add('block_vault', a);
    play.grab('block_vault');
    run(900, () => aim(0.3, 0.08, -0.5));
    play.drop(false);
    run(2000);
    expect(a.node.position.x).toBeLessThan(RUG.x0 - 0.1);
    expect(a.node.position.y).toBeCloseTo(0, 2); // down on the boards, lower than the rug
    const b = toy(0.8, -0.5, CUBE, 0.425);
    play.add('block_golazo26', b);
    play.toss('block_golazo26', new THREE.Vector3(-1.5, 0, -1.5));
    run(5500);
    expect(b.node.position.x).toBeLessThan(RUG.x0);
  });

  it('thrown any way at all it stays in the room, outside the furniture, where it can be reached', () => {
    for (let k = 0; k < 24; k++) {
      const { play, run, log } = setup();
      const a = toy([0.4, 2.5, 1.0, 2.4][k % 4]!, [-0.3, -0.9, -1.35, -1.5][k % 4]!, CUBE, 0.425);
      play.add('block_golazo26', a);
      const t = (k / 24) * Math.PI * 2;
      play.toss('block_golazo26', new THREE.Vector3(Math.cos(t) * 3, 0, Math.sin(t) * 3));
      run(5500);
      if (log.boxed.length) continue;
      const c = new THREE.Vector3(0, CUBE[1], 0).applyQuaternion(a.node.quaternion).add(a.node.position);
      expect(c.x).toBeGreaterThan(YARD.x0);
      expect(c.x).toBeLessThan(YARD.x1);
      expect(c.z).toBeGreaterThan(YARD.z0);
      expect(c.z).toBeLessThan(YARD.z1);
      expect(c.y).toBeGreaterThan(0.05);
      expect(c.y).toBeLessThan(0.2);
      for (const f of [...FURNITURE, BEHIND_BOX]) {
        if (f.shape.kind !== 'cuboid') continue;
        const l = c.clone().sub(new THREE.Vector3(...f.position)).applyQuaternion(new THREE.Quaternion(...f.rotation).invert());
        const [hx, hy, hz] = f.shape.half;
        expect(Math.abs(l.x) < hx && Math.abs(l.y) < hy && Math.abs(l.z) < hz, `${f.name}, throw ${k}`).toBe(false);
      }
    }
  });
});
