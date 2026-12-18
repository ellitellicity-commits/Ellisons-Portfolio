// The toy pile's physics (Step 5, #80, object 6), run for real in Node: the committed layout, a floor
// the rug's height, and a toy-sized ball pushed through it.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { Pile, type PileData, type Pusher } from '../../src/room3d/pile';

const json = JSON.parse(readFileSync('public/art/room3d/pile-instances.json', 'utf8')) as Pick<PileData, 'types' | 'pieces'>;
const DT = 1000 / 60;

function setup(cap = 64, only?: string) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.05, 2).setTranslation(1.55, -0.038, -0.9).setFriction(0.85).setRestitution(0.05));
  const sounds: string[] = [];
  const pieces = structuredClone(only ? json.pieces.filter((p) => p.type === only).slice(0, 1) : json.pieces);
  const pile = new Pile(RAPIER, world, { types: json.types, pieces, meshes: new Map() }, cap, (n) => sounds.push(n));
  const run = (ms: number, pushers: () => Pusher[] = () => [], each?: () => void) => {
    for (let t = 0; t < ms; t += DT) {
      pile.beforeStep(DT, pushers());
      world.step();
      pile.afterStep();
      each?.();
    }
  };
  return { world, pile, run, sounds };
}
const moved = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);

beforeAll(async () => {
  await RAPIER.init();
});

describe('the toy pile', () => {
  it('costs nothing at rest: no bodies until a toy comes close', () => {
    const { pile, run } = setup();
    run(200);
    expect(pile.bodies).toBe(0);
    expect(pile.active).toBe(false);
  });

  it('is pushed aside by a toy, stays where it was pushed, and goes back to no bodies', () => {
    const { world, pile, run, sounds } = setup();
    const before = pile.report();
    // a toy-sized ball rolled through the dense back of the rug
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicVelocityBased().setTranslation(1.0, 0.08, -1.3));
    world.createCollider(RAPIER.ColliderDesc.ball(0.065), body);
    body.setLinvel({ x: 1, y: 0, z: 0 }, true);
    let most = 0;
    const at = () => [{ p: new THREE.Vector3().copy(body.translation()), v: new THREE.Vector3(1, 0, 0), r: 0.065 }];
    run(1000, at, () => (most = Math.max(most, pile.bodies)));
    world.removeRigidBody(body);
    run(6000, () => [], () => (most = Math.max(most, pile.bodies)));
    const after = pile.report();
    const pushed = after.filter((p, i) => moved(p.p, before[i]!.p) > 0.01);
    expect(pushed.length).toBeGreaterThan(8);
    expect(most).toBeLessThanOrEqual(64);
    expect(pile.bodies).toBe(0);
    expect(pile.active).toBe(false);
    // nothing fell through the rug or flew off
    for (const p of after) {
      expect(p.p[1]).toBeGreaterThan(0.005);
      expect(p.p[1]).toBeLessThan(0.08);
    }
    expect(sounds.length).toBeGreaterThan(0);
  });

  it('never has more bodies than its pool, and none at all under reduced motion', () => {
    for (const cap of [16, 0]) {
      const { pile, run } = setup(cap);
      let most = 0;
      run(300, () => [{ p: new THREE.Vector3(1.4, 0.06, -1.3), v: new THREE.Vector3(3, 0, 0), r: 0.3 }], () => (most = Math.max(most, pile.bodies)));
      expect(most).toBeLessThanOrEqual(cap);
    }
  });

  it('a spinning top stands up and spins, then falls over', () => {
    const { pile, run } = setup(64, 'pile_spinning_top');
    const up = () => new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().fromArray(pile.report()[0]!.q)).y;
    pile.knock('top');
    let best = 0;
    run(1200, undefined, () => (best = Math.max(best, up())));
    expect(best).toBeGreaterThan(0.98);
    expect(pile.report()[0]!.spin).toBeGreaterThan(5);
    run(5000);
    expect(up()).toBeLessThan(0.95);
    expect(pile.active).toBe(false);
  });

  it('the marble and the bouncy ball roll away, and the car rolls a short way along its wheels', () => {
    const far: Record<string, number> = {};
    for (const [type, kind] of [['pile_marble', 'ball'], ['pile_bouncy_ball', 'ball'], ['pile_wooden_car', 'car'], ['pile_brick_2x2', 'brick']] as const) {
      const { pile, run } = setup(64, type);
      const a = pile.report()[0]!.p;
      const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(new THREE.Quaternion().fromArray(pile.report()[0]!.q));
      pile.knock(kind, kind === 'car' ? fwd.multiplyScalar(0.6) : undefined);
      run(6000);
      far[type] = moved(pile.report()[0]!.p, a);
      expect(pile.active).toBe(false);
    }
    expect(far.pile_marble).toBeGreaterThan(0.4);
    expect(far.pile_bouncy_ball).toBeGreaterThan(0.4);
    expect(far.pile_wooden_car).toBeGreaterThan(0.12);
    expect(far.pile_wooden_car).toBeLessThan(far.pile_marble!);
    expect(far.pile_brick_2x2).toBeLessThan(0.1);
  });

  it('a die tumbles and lands flat on a number', () => {
    const { pile, run } = setup(64, 'pile_die');
    pile.knock('die');
    let high = 0;
    run(5000, undefined, () => (high = Math.max(high, pile.report()[0]!.p[1]!)));
    expect(high).toBeGreaterThan(0.027); // it hopped
    const q = new THREE.Quaternion().fromArray(pile.report()[0]!.q);
    const flat = Math.max(...[[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => Math.abs(new THREE.Vector3(...(a as [number, number, number])).applyQuaternion(q).y)));
    expect(flat).toBeGreaterThan(0.995);
  });

  it('a peg doll is knocked up on end, then tips over', () => {
    const { pile, run } = setup(64, 'pile_peg_doll');
    const up = () => Math.abs(new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().fromArray(pile.report()[0]!.q)).y);
    expect(up()).toBeLessThan(0.2);
    pile.knock('doll');
    let best = 0;
    run(5000, undefined, () => (best = Math.max(best, up())));
    expect(best).toBeGreaterThan(0.8);
    expect(up()).toBeLessThan(0.3);
  });
});
