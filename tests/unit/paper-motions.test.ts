// The paper stacks' motions (Step 5, object 12, #80): in the 3D room (desk.ts) and in the flat house's
// close-up of the desk (trophies-motion.ts).
import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FAN, PAPERS, PaperMotions, flutter } from '../../src/room3d/desk';
import { TrophyFrames } from '../../src/house/trophies-motion';
import desktop from '../../src/generated/house2d-layout-desktop.json';
import phone from '../../src/generated/house2d-layout-phone.json';

const motionPreference = (reduce: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: reduce }));
beforeEach(() => motionPreference(false));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const W = 0.21, H = 0.297;
function desk() {
  const root = new THREE.Group();
  for (const id of PAPERS) {
    const body = new THREE.Object3D();
    body.name = id;
    body.position.set(id === 'papers_education' ? 2.43 : 2.69, 0.75, -3.2);
    body.rotation.y = 0.05;
    root.add(body);
    for (const [k, name] of (id === 'papers_education' ? ['sheets'] : [1, 2, 3, 4, 5].map((n) => `sheet_${n}`)).entries()) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial());
      s.name = `${id}__${name}`;
      s.position.y = 0.003 + k * 0.0004;
      s.rotation.y = 0.01 * k;
      body.add(s);
    }
  }
  const m = new PaperMotions(root), get = (n: string) => root.getObjectByName(n) as THREE.Mesh;
  const run = (ms: number) => {
    for (let t = 0; t < ms; t += 10) m.update(10);
  };
  const names = ['papers_education__sheets', ...[1, 2, 3, 4, 5].map((n) => `papers_interests__sheet_${n}`)];
  const pose = () => names.flatMap((n) => [...get(n).position.toArray(), ...get(n).quaternion.toArray()]);
  return { m, get, run, pose };
}
const same = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 6));

describe('the papers in the 3D room', () => {
  it('slides the top sheet 3 cm toward the visitor in 250 ms, and back', () => {
    const { m, get, run, pose } = desk();
    const before = pose(), top = get('papers_education__sheets'), at = top.position.clone();
    m.present('papers_education');
    run(250);
    const by = top.position.clone().sub(at).setY(0);
    expect(by.length()).toBeCloseTo(0.03, 5);
    expect(by.z).toBeGreaterThan(0.029); // toward the room
    m.present(null);
    run(600);
    same(pose(), before);
    expect(m.busy).toBe(false);
  });
  it('fans the four sheets under the list about the clip, each its own way, never above the list', () => {
    const { m, get, run, pose } = desk();
    const before = pose(), turns = [1, 2, 3, 4].map((n) => get(`papers_interests__sheet_${n}`).rotation.y);
    const clip = () => new THREE.Vector3(0, 0, -H / 2).applyEuler(get('papers_interests__sheet_5').rotation);
    const c = clip();
    m.present('papers_interests');
    run(1000);
    [1, 2, 3, 4].forEach((n, i) => {
      const s = get(`papers_interests__sheet_${n}`);
      expect(THREE.MathUtils.radToDeg(s.rotation.y - turns[i]!)).toBeCloseTo(-FAN[i]!, 3);
      expect(s.position.y).toBeLessThan(get('papers_interests__sheet_5').position.y);
      // still held by the clip
      expect(new THREE.Vector3(0, 0, -H / 2).applyQuaternion(s.quaternion).add(s.position).setY(0).distanceTo(c.clone().setY(0))).toBeLessThan(0.006);
    });
    expect(get('papers_education__sheets').position.x).toBe(0);
    m.present(null);
    run(1000);
    same(pose(), before);
  });
  it('lifts the corner once, softly, and lays it flat again', () => {
    expect(flutter(0)).toBe(0);
    // up once, down once (owner, 2026-12-23: three quick flips looked like a glitch), and never a jump
    const path = Array.from({ length: 111 }, (_, i) => flutter(i * 10)), top = path.indexOf(Math.max(...path));
    expect(path[top]).toBeCloseTo(1, 2);
    path.forEach((v, i) => i && expect(i <= top ? v - path[i - 1]! : path[i - 1]! - v).toBeGreaterThanOrEqual(0));
    expect(Math.max(...path.map((v, i) => (i ? Math.abs(v - path[i - 1]!) : 0)))).toBeLessThan(0.06);
    expect(flutter(1100)).toBe(0);
    const { m, get, run } = desk();
    const ys = () => Array.from({ length: get('papers_education__sheets').geometry.attributes.position!.count }, (_, i) => get('papers_education__sheets').geometry.attributes.position!.getY(i));
    m.hot('papers_education');
    run(370);
    const high = Math.max(...ys());
    expect(high).toBeGreaterThan(0.004);
    // pointed at again while it is up: it goes on, it does not drop flat and start over
    m.hot(null);
    m.hot('papers_education');
    run(16);
    expect(Math.max(...ys())).toBeGreaterThan(high * 0.9);
    m.hot(null);
    run(1100);
    expect(Math.max(...ys().map(Math.abs))).toBeLessThan(1e-6);
    expect(m.busy).toBe(false);
  });
  it('under reduced motion there is no flutter, and the open stack is simply slid out', () => {
    motionPreference(true);
    const { m, get } = desk(), z = get('papers_education__sheets').position.z;
    m.hot('papers_education');
    m.present('papers_education');
    expect(m.busy).toBe(false);
    m.update(10);
    expect(get('papers_education__sheets').position.z - z).toBeCloseTo(0.03, 5);
  });
});

describe('the papers in the flat house', () => {
  const play = () => {
    vi.useFakeTimers();
    const seen: (string | null)[] = [], m = new TrophyFrames((x) => seen.push(x));
    return { m, take: () => (vi.runAllTimers(), seen.splice(0)) };
  };
  it('slides out and back', () => {
    const { m, take } = play();
    m.present('papers_interests');
    expect(take()).toEqual(['slid_1', 'slid_2', 'slid_3'].map((f) => `papers_interests__${f}`));
    m.present(null);
    expect(take()).toEqual(['papers_interests__slid_2', 'papers_interests__slid_1', null]);
  });
  it('under reduced motion only shows it slid out', () => {
    motionPreference(true);
    const { m, take } = play();
    m.present('papers_education');
    expect(take()).toEqual(['papers_education__slid_3']);
    m.present(null);
    expect(take()).toEqual([null]);
  });
  it('has every frame it plays rendered, on both artboards and in both lights', () => {
    const wanted = PAPERS.flatMap((id) => ['slid_1', 'slid_2', 'slid_3'].map((f) => `${id}__${f}`)).sort();
    for (const [name, l, w] of [['desktop', desktop, 1920], ['phone', phone, 1080]] as const) {
      const frames = (l as unknown as { closeups: Record<string, { frames?: Record<string, number[]> }> }).closeups.desk!.frames ?? {};
      expect(Object.keys(frames).filter((k) => k.startsWith('papers_')).sort()).toEqual(wanted);
      for (const mood of ['lamplit', 'daylight']) for (const f of wanted) expect(existsSync(`public/art/house2d/${mood}/${name}/desk/${f}-${w}.webp`), f).toBe(true);
    }
  });
});
