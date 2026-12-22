// The trophies' hover and click motions (Step 5, object 11, #80), in the 3D room (trophies.ts) and in the
// flat house's close-up (trophies-motion.ts), and the camera's move to the shelf (camera.ts).
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { TROPHIES, TrophyMotions } from '../../src/room3d/trophies';
import { CameraRig, SHOTS } from '../../src/room3d/camera';
import { CAM_ASPECT, CAM_HFOV, CAM_POS } from '../../src/room3d/look';
import { TrophyFrames } from '../../src/house/trophies-motion';
import desktop from '../../src/generated/house2d-layout-desktop.json';
import phone from '../../src/generated/house2d-layout-phone.json';

const motionPreference = (reduce: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: reduce }));
beforeEach(() => motionPreference(false));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const mesh = () => new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.05), new THREE.MeshStandardMaterial());
function room() {
  const group = new THREE.Group(), shelf = new THREE.Object3D();
  shelf.name = 'trophy_shelf';
  shelf.position.set(2.73, 1.3, -3.3);
  group.add(shelf);
  TROPHIES.forEach((id, i) => {
    const t = mesh();
    t.name = id;
    t.position.set(-0.4 + i * 0.27, 0.12, 0);
    shelf.add(t);
    for (const part of id === 'trophy_2_bolt' ? ['bolt'] : id === 'trophy_4_medal' ? ['medal'] : []) {
      const p = mesh();
      p.name = `${id}__${part}`;
      p.position.y = 0.15;
      t.add(p);
    }
  });
  const motions = new TrophyMotions(group), get = (n: string) => group.getObjectByName(n)!;
  const run = (ms: number, each?: () => void) => {
    for (let t = 0; t < ms; t += 10) {
      motions.update(10);
      each?.();
    }
  };
  const pose = () => ['trophy_shelf', ...TROPHIES, 'trophy_2_bolt__bolt', 'trophy_4_medal__medal'].flatMap((n) => [...get(n).position.toArray(), ...get(n).quaternion.toArray()]);
  return { motions, get, run, pose };
}
const same = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 6));
const degrees = (o: THREE.Object3D) => THREE.MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(o.quaternion.w))));

describe('the trophies in the 3D room', () => {
  it('lifts 1 cm and turns 15 degrees in 300 ms, the shelf giving a little, and is set back down', () => {
    const { motions, get, run, pose } = room();
    const before = pose(), cup = get('trophy_1_cup'), y = cup.position.y, shelfY = get('trophy_shelf').position.y;
    motions.present('trophy_1_cup');
    let low = shelfY;
    run(300, () => (low = Math.min(low, get('trophy_shelf').position.y)));
    expect(cup.position.y - y).toBeCloseTo(0.01, 5);
    expect(degrees(cup)).toBeCloseTo(15, 3);
    expect(shelfY - low).toBeGreaterThan(0.0005);
    expect(shelfY - low).toBeLessThan(0.005);
    expect(degrees(get('trophy_3_plaque'))).toBe(0);
    motions.present(null);
    run(1500);
    same(pose(), before);
    expect(motions.busy).toBe(false);
  });

  it('swings the medal and rocks the bolt once each, and both come to rest as they were', () => {
    for (const [id, part, most] of [['trophy_4_medal', 'medal', 11], ['trophy_2_bolt', 'bolt', 5]] as const) {
      const { motions, get, run, pose } = room();
      const before = pose();
      motions.hot(id);
      let far = 0;
      run(2600, () => (far = Math.max(far, degrees(get(`${id}__${part}`)))));
      expect(far).toBeGreaterThan(1.5);
      expect(far).toBeLessThanOrEqual(most);
      same(pose(), before);
      expect(motions.busy).toBe(false);
    }
  });

  it('answers only the trophies and their shelf', () => {
    const { motions } = room();
    motions.hot('toybox');
    motions.present('desk_laptop');
    expect(motions.busy).toBe(false);
    motions.hot('trophy_shelf');
    expect(motions.busy).toBe(true);
  });

  it('under reduced motion stands lifted at once, and nothing sways', () => {
    motionPreference(true);
    const { motions, get, run } = room();
    const y = get('trophy_1_cup').position.y;
    motions.hot('trophy_4_medal');
    motions.present('trophy_1_cup');
    expect(motions.busy).toBe(false);
    run(10);
    expect(get('trophy_1_cup').position.y - y).toBeCloseTo(0.01, 5);
    expect(degrees(get('trophy_4_medal__medal'))).toBe(0);
  });
});

describe('the camera at the trophy shelf', () => {
  const wide = (c: THREE.PerspectiveCamera) => THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * c.aspect));
  it('goes to the close-up render\'s own place and lens, and home again', () => {
    const rig = new CameraRig(), cam = new THREE.PerspectiveCamera(40, CAM_ASPECT), shot = SHOTS.trophy_shelf!;
    rig.update(cam, 16);
    expect(wide(cam)).toBeCloseTo(CAM_HFOV, 2);
    rig.go(shot);
    for (let t = 0; t < 800; t += 16) rig.update(cam, 16);
    expect(cam.position.distanceTo(shot.pos)).toBeLessThan(1e-4);
    expect(wide(cam)).toBeCloseTo(shot.h, 2);
    expect(rig.away).toBe(true);
    rig.go(null);
    for (let t = 0; t < 800; t += 16) rig.update(cam, 16);
    expect(cam.position.distanceTo(CAM_POS)).toBeLessThan(1e-3);
    expect(wide(cam)).toBeCloseTo(CAM_HFOV, 2);
    expect(rig.away).toBe(false);
  });
  it('cuts there under reduced motion', () => {
    motionPreference(true);
    const rig = new CameraRig(), cam = new THREE.PerspectiveCamera(40, CAM_ASPECT);
    rig.go(SHOTS.trophy_shelf!);
    rig.update(cam, 16);
    expect(cam.position.distanceTo(SHOTS.trophy_shelf!.pos)).toBeLessThan(1e-4);
  });
});

describe('the trophies in the flat house', () => {
  const play = (f: (m: TrophyFrames) => void) => {
    vi.useFakeTimers();
    const seen: (string | null)[] = [], m = new TrophyFrames((x) => seen.push(x));
    const take = () => {
      vi.runAllTimers();
      return seen.splice(0);
    };
    f(m);
    return { m, take };
  };
  it('dips the shelf, lifts the trophy, and sets it back down', () => {
    const { m, take } = play((x) => x.present('trophy_3_plaque'));
    expect(take()).toEqual(['shelf__dip', 'trophy_3_plaque__up_1', 'trophy_3_plaque__up_2', 'trophy_3_plaque__up_3']);
    m.present(null);
    expect(take()).toEqual(['trophy_3_plaque__up_2', 'trophy_3_plaque__up_1', 'shelf__dip', null]);
  });
  it('sways the medal and the bolt and leaves them at rest; the cup and the plaque have nothing that hangs', () => {
    for (const id of TROPHIES) {
      const { take } = play((x) => x.hot(id));
      const seen = take();
      if (id === 'trophy_2_bolt' || id === 'trophy_4_medal') expect(seen.at(-1)).toBeNull();
      else expect(seen).toEqual([]);
    }
  });
  it('under reduced motion only shows the open trophy lifted', () => {
    motionPreference(true);
    const { m, take } = play((x) => x.hot('trophy_4_medal'));
    expect(take()).toEqual([]);
    m.present('trophy_4_medal');
    expect(take()).toEqual(['trophy_4_medal__up_3']);
    m.present(null);
    expect(take()).toEqual([null]);
  });
  it('has every frame it plays rendered, on both artboards', () => {
    const src = readFileSync('src/house/trophies-motion.ts', 'utf8');
    const sways = { trophy_2_bolt: ['sway_1', 'sway_2'], trophy_4_medal: ['sway_1', 'sway_2', 'sway_3'] } as Record<string, string[]>;
    for (const f of new Set(Object.values(sways).flat())) expect(src).toContain(`'${f}'`);
    const wanted = ['shelf__dip', ...TROPHIES.flatMap((id) => ['up_1', 'up_2', 'up_3', ...(sways[id] ?? [])].map((f) => `${id}__${f}`))].sort();
    for (const l of [desktop, phone]) {
      const frames = (l as unknown as { closeups: Record<string, { frames?: Record<string, number[]> }> }).closeups.trophy_shelf!.frames ?? {};
      expect(Object.keys(frames).sort()).toEqual(wanted);
    }
  });
});
