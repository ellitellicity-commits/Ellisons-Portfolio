// The laptop's motions (Step 5, object 13, #80): in the 3D room (laptop.ts), in the flat house's close-up of
// the desk (trophies-motion.ts), and the code its screen types (LaptopScreen.tsx).
import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { LaptopMotion, OPEN_DEG, OPEN_MS, TURN_DEG, isLaptop } from '../../src/room3d/laptop';
import { SHOTS } from '../../src/room3d/camera';
import { TrophyFrames } from '../../src/house/trophies-motion';
import { typedAt } from '../../src/house/LaptopScreen';
import { CODE } from '../../src/house/laptop-code';
import desktop from '../../src/generated/house2d-layout-desktop.json';
import phone from '../../src/generated/house2d-layout-phone.json';

const motionPreference = (reduce: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: reduce }));
beforeEach(() => motionPreference(false));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function laptop() {
  const root = new THREE.Group(), body = new THREE.Object3D(), lid = new THREE.Object3D();
  body.name = 'desk_laptop';
  body.position.set(2.99, 0.75, -3.24);
  body.rotation.y = 0.157;
  lid.name = 'desk_laptop__lid';
  lid.position.set(0, 0.0085, -0.106);
  root.add(body.add(lid));
  for (const id of ['cuda', 'gat']) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.0006, 0.05), new THREE.MeshStandardMaterial());
    s.name = `desk_laptop__sticker_${id}`;
    s.position.set(id === 'gat' ? -0.08 : 0, 0.007, 0.1);
    lid.add(s);
  }
  const m = new LaptopMotion(root);
  const run = (ms: number) => {
    for (let t = 0; t < ms; t += 10) m.update(10);
  };
  const heights = (id: string) => {
    const p = (root.getObjectByName(`desk_laptop__sticker_${id}`) as THREE.Mesh).geometry.getAttribute('position');
    return Math.max(...Array.from({ length: p.count }, (_, i) => p.getY(i)));
  };
  return { m, body, lid, run, heights };
}
const deg = THREE.MathUtils.radToDeg;

describe('the laptop in the 3D room', () => {
  it('turns 10 degrees in 250 ms, opens within 0.8 s, and shuts and turns back', () => {
    const { m, body, lid, run } = laptop(), before = [...body.quaternion.toArray(), ...lid.quaternion.toArray()];
    expect(OPEN_MS).toBeLessThan(800);
    m.present('desk_laptop');
    run(250);
    expect(deg(body.rotation.y - 0.157)).toBeCloseTo(TURN_DEG, 3);
    expect(m.ready).toBe(false);
    run(OPEN_MS);
    expect(deg(2 * Math.acos(Math.abs(lid.quaternion.w)))).toBeCloseTo(-OPEN_DEG, 3);
    // open, the lid's free edge stands up behind the keyboard
    lid.updateWorldMatrix(true, false);
    expect(new THREE.Vector3(0, 0, 0.21).applyMatrix4(lid.matrixWorld).y).toBeGreaterThan(0.75 + 0.19);
    expect(m.ready).toBe(true);
    m.present(null);
    run(OPEN_MS + 20);
    [...body.quaternion.toArray(), ...lid.quaternion.toArray()].forEach((v, i) => expect(v).toBeCloseTo(before[i]!, 6));
    expect(m.busy).toBe(false);
  });
  it('opens for any of its stickers too, and for nothing else', () => {
    expect(['desk_laptop', 'sticker_cuda'].every(isLaptop)).toBe(true);
    expect([null, undefined, 'papers_education', 'trophy_1_cup'].some(isLaptop)).toBe(false);
  });
  it('peels only the sticker pointed at, and lays it flat again', () => {
    const { m, run, heights } = laptop();
    m.hot('sticker_cuda');
    run(400);
    expect(heights('cuda')).toBeGreaterThan(0.008);
    expect(heights('gat')).toBeCloseTo(0.0003, 6);
    m.hot(null);
    run(400);
    expect(heights('cuda')).toBeCloseTo(0.0003, 6);
    expect(m.busy).toBe(false);
  });
  it('under reduced motion it is simply open or shut, and no sticker peels', () => {
    motionPreference(true);
    const { m, heights } = laptop();
    m.hot('sticker_gat');
    m.present('desk_laptop');
    m.update(10);
    expect(m.ready).toBe(true);
    expect(heights('gat')).toBeCloseTo(0.0003, 6);
  });
});

describe('the laptop in the flat house', () => {
  const layout = (l: unknown) => (l as { closeups: Record<string, { frames?: Record<string, number[]>; screen?: number[][] }> }).closeups.desk!;
  it('opens frame by frame, moves in, and comes back the same way', () => {
    vi.useFakeTimers();
    const seen: (string | null)[] = [], m = new TrophyFrames((x) => seen.push(x)), f = (n: string) => `desk_laptop__${n}`;
    m.present('sticker_gat');
    vi.runAllTimers();
    expect(seen.splice(0)).toEqual(['open_1', 'open_2', 'open_3', 'open_4', 'open'].map(f));
    m.present(null);
    vi.runAllTimers();
    expect(seen.splice(0)).toEqual([...['open_4', 'open_3', 'open_2', 'open_1'].map(f), null]);
  });
  it('has its frames rendered in both lights, and its screen where the 3D camera sees it', () => {
    const { frames = {}, screen } = layout(desktop);
    for (const n of ['open_1', 'open_2', 'open_3', 'open_4', 'open']) {
      expect(Object.keys(frames)).toContain(`desk_laptop__${n}`);
      for (const mood of ['lamplit', 'daylight']) expect(existsSync(`public/art/house2d/${mood}/desktop/desk/desk_laptop__${n}-1920.webp`), n).toBe(true);
    }
    // the display's corners through SHOTS.desk_laptop, from the model's own measures (refine_laptop.py)
    const cam = new THREE.PerspectiveCamera(deg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(SHOTS.desk_laptop!.h / 2)) / 1.6)), 1.6, 0.02, 10);
    cam.position.copy(SHOTS.desk_laptop!.pos);
    cam.lookAt(SHOTS.desk_laptop!.target);
    cam.updateMatrixWorld();
    const { m, lid, run } = laptop();
    m.present('desk_laptop');
    run(1000);
    lid.updateWorldMatrix(true, false);
    const at = (x: number, y: number) => new THREE.Vector3(x, 0, -0.106 - y + 0.212).applyMatrix4(lid.matrixWorld).project(cam);
    [[-0.142, 0.093 - 0.1775], [0.142, 0.093 - 0.1775], [0.142, 0.093], [-0.142, 0.093]].forEach(([x, y], i) => {
      const p = at(x!, y!);
      expect((p.x + 1) / 2).toBeCloseTo(screen![i]![0]!, 2);
      expect((1 - p.y) / 2).toBeCloseTo(screen![i]![1]!, 2);
    });
  });
  it('keeps the screen in the panel on phones: no frames and no display there', () => {
    const { frames = {}, screen } = layout(phone);
    expect(Object.keys(frames).filter((k) => k.startsWith('desk_laptop'))).toEqual([]);
    expect(screen).toBeUndefined();
  });
});

describe('the code on its screen', () => {
  it('is typed from the first letter to the last, never backwards', () => {
    let last = 0;
    for (let ms = 0; typedAt(ms) < CODE.length; ms += 100) {
      expect(typedAt(ms)).toBeGreaterThanOrEqual(last);
      last = typedAt(ms);
      expect(ms).toBeLessThan(90000);
    }
    expect(typedAt(0)).toBe(0);
  });
  it('is PomodoroTimer.java itself', () => {
    expect(CODE).toContain('package pomodorocritter;');
    expect(CODE).toContain('public class PomodoroTimer {');
    expect(CODE.match(/\{/g)!.length).toBe(CODE.match(/\}/g)!.length);
    expect(CODE).not.toContain('\u2014');
  });
});
