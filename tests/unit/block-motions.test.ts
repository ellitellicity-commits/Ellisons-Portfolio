// The building blocks' hover and click motions (Step 5, object 2, #80), in the 3D room (blocks.ts)
// and in the flat house (blocks-motion.ts): both end where they started, however they are interrupted.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { BlockMotions, faceTurn } from '../../src/room3d/blocks';
import { BlockFrames } from '../../src/house/blocks-motion';
import { CAM_POS } from '../../src/room3d/look';
import desktop from '../../src/generated/house2d-layout-desktop.json';
import phone from '../../src/generated/house2d-layout-phone.json';

const deg = THREE.MathUtils.degToRad;
/** The blocks as the room loads them: where each lies, and its moving parts. */
function room() {
  const group = new THREE.Group();
  const add = (name: string, at: number[], yaw = 0, parent: THREE.Object3D = group) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.2));
    o.name = name;
    o.position.fromArray(at);
    o.rotation.y = yaw;
    parent.add(o);
    return o;
  };
  const g = add('block_golazo26', [1.36, 0.012, -0.44], 0.524);
  add('block_golazo26__ball', [0, 0.087, 0], 0, g);
  const v = add('block_vault', [1.86, 0.012, -0.33], 0.908);
  add('block_vault__dial', [-0.045, 0.022, 0.046], 0, v);
  add('block_vault__door', [-0.046, 0.022, 0.043], 0, v);
  const f = add('block_floodnet-jamaica', [2.4, 0.012, -0.47], -0.628);
  for (const w of ['back', 'end_a', 'end_b', 'front', 'front_low']) add(`block_floodnet-jamaica__wave_${w}`, [0, 0.02, 0], 0, f);
  const p = add('block_pomodorocritter', [1.1, 0.012, -0.27], 3.089);
  add('block_pomodorocritter__dial', [0, 0.041, -0.003], 0, p);
  group.updateMatrixWorld(true);
  const poses = () => {
    const out: Record<string, number[]> = {};
    group.traverse((o) => void (o.name && (out[o.name] = [...o.position.toArray(), ...o.quaternion.toArray()])));
    return out;
  };
  return { group, poses, at: (n: string) => group.getObjectByName(n)! };
}
const run = (m: BlockMotions, ms: number) => {
  for (let t = 0; t < ms; t += 16) m.update(16);
};
const same = (a: Record<string, number[]>, b: Record<string, number[]>) => {
  for (const k of Object.keys(a)) a[k]!.forEach((v, i) => expect(b[k]![i], `${k} ${i}`).toBeCloseTo(v, 6));
};
const IDS = ['block_golazo26', 'block_vault', 'block_floodnet-jamaica', 'block_pomodorocritter'];

describe('the blocks in the 3D room', () => {
  it('each moves its own part on hover and comes back to rest', () => {
    const parts: Record<string, string> = { block_golazo26: 'block_golazo26__ball', block_vault: 'block_vault__dial', 'block_floodnet-jamaica': 'block_floodnet-jamaica__wave_front', block_pomodorocritter: 'block_pomodorocritter__dial' };
    for (const id of IDS) {
      const r = room(), m = new BlockMotions(r.group), was = r.poses();
      m.hot(id);
      run(m, 250);
      const now = r.poses();
      for (const k of Object.keys(was)) if (k !== parts[id] && !k.includes('__wave_')) expect(now[k], `${id} moves only its part`).toEqual(was[k]);
      expect(now[parts[id]!], id).not.toEqual(was[parts[id]!]);
      m.hot(null);
      run(m, 2000);
      expect(m.busy, id).toBe(false);
      same(was, r.poses());
    }
  });

  it('a clicked block lifts 3 cm in 300 ms, turns at most 15 degrees toward the camera, and is set back down', () => {
    for (const id of IDS) {
      const r = room(), m = new BlockMotions(r.group), was = r.poses(), node = r.at(id), q = node.quaternion.clone();
      m.hot(id);
      m.present(id);
      run(m, 320);
      expect(node.position.y - was[id]![1]!).toBeCloseTo(0.03, 5);
      expect(node.quaternion.angleTo(q)).toBeLessThanOrEqual(deg(15) + 1e-6);
      expect(node.quaternion.angleTo(q)).toBeGreaterThan(deg(5));
      expect(Math.abs(faceTurn(id, node.position, node.quaternion, CAM_POS))).toBeLessThan(Math.abs(faceTurn(id, node.position, q, CAM_POS)) + 1e-6);
      m.hot(null);
      m.present(null);
      run(m, 2000);
      expect(m.busy).toBe(false);
      same(was, r.poses());
    }
  });

  it('the vault door swings open toward the room with its dial, about its left edge', () => {
    const r = room(), m = new BlockMotions(r.group), door = r.at('block_vault__door'), dial = r.at('block_vault__dial');
    const gap = door.position.distanceTo(dial.position), z = door.position.z;
    m.present('block_vault');
    run(m, 320);
    expect(door.position.z).toBeGreaterThan(z + 0.005); // out of the block's front
    expect(door.quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(deg(28), 4);
    expect(door.position.distanceTo(dial.position)).toBeCloseTo(gap, 6);
  });

  it('picked up, put away or under reduced motion: nothing is left half way', () => {
    const r = room(), m = new BlockMotions(r.group), was = r.poses();
    m.hot('block_vault');
    m.present('block_vault');
    run(m, 100);
    m.drop('block_vault');
    same(was, r.poses());
    for (const id of IDS) {
      m.hot(id);
      m.present(id);
      run(m, 100);
    }
    m.reset();
    expect(m.busy).toBe(false);
    same(was, r.poses());
    m.present('block_golazo26', true); // reduced motion: there at once
    expect(r.at('block_golazo26').position.y).toBeCloseTo(0.042, 5);
  });

  it('a thrown block lying with its face down only lifts', () => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    expect(faceTurn('block_golazo26', new THREE.Vector3(1.4, 0, -0.4), q, CAM_POS)).toBe(0);
  });
});

describe('the blocks in the flat house', () => {
  const make = (reduced = false) => {
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
    const at: Record<string, string> = {}, seen: string[] = [];
    const f = new BlockFrames((id, s) => {
      at[id] = s;
      seen.push(`${id}__${s}`);
    }, () => null);
    return { f, at, seen };
  };
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('the tide runs once on hover; a click lifts the block and closing sets it down', () => {
    const { f, at, seen } = make();
    f.hot('block_floodnet-jamaica');
    vi.advanceTimersByTime(2000);
    f.present('block_floodnet-jamaica');
    f.hot(null);
    vi.advanceTimersByTime(600);
    expect(at['block_floodnet-jamaica']).toBe('lifted');
    f.present(null);
    vi.advanceTimersByTime(600);
    expect(seen.map((s) => s.split('__')[1])).toEqual(['tide_1', 'tide_2', 'tide_3', 'tide_4', 'tide_5', 'tide_6', 'rest', 'lift', 'lifted', 'lift', 'rest']);
  });

  it('one panel after another, or a quick leave, never leaves a block up or half way through a swell', () => {
    const { f, at } = make();
    for (const id of IDS) {
      f.hot(id);
      vi.advanceTimersByTime(140);
      f.present(id);
      vi.advanceTimersByTime(90);
    }
    f.hot(null);
    f.present(null);
    vi.advanceTimersByTime(3000);
    for (const id of IDS) expect(at[id] ?? 'rest', id).toBe('rest');
  });

  it('closed with the pointer still on it, the block is set down before it answers the pointer again', () => {
    const { f, at, seen } = make();
    f.present('block_floodnet-jamaica');
    vi.advanceTimersByTime(600);
    seen.length = 0;
    f.present(null);
    f.hot('block_floodnet-jamaica'); // the focus comes back to it as its panel closes
    vi.advanceTimersByTime(2000);
    expect(seen.map((s) => s.split('__')[1])).toEqual(['lift', 'rest']);
    expect(at['block_floodnet-jamaica']).toBe('rest');
  });

  it('reduced motion: no hover frames, and an open block is simply up', () => {
    const { f, seen } = make(true);
    f.hot('block_vault');
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([]);
    f.present('block_vault');
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual(['block_vault__lifted']);
  });

  it('every frame it shows is rendered, for both moods and both artboards', () => {
    const { f, seen } = make();
    for (const id of IDS) {
      f.hot(id);
      vi.advanceTimersByTime(2000);
      f.present(id);
      vi.advanceTimersByTime(2000);
    }
    for (const layout of [desktop, phone] as unknown as { layers: Record<string, Record<string, object>> }[])
      for (const [mood, layers] of Object.entries(layout.layers)) for (const s of new Set(seen)) expect(layers[s], `${mood} ${s}`).toBeDefined();
  });
});
