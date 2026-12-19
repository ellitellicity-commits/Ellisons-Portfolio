// The controller's hover, click and focus motions (Step 5, object 4, #80), in the 3D room
// (controller.ts) and in the flat house (controller-motion.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ControllerMotions } from '../../src/room3d/controller';
import { ToyMotions } from '../../src/room3d/landings';
import { ControllerFrames, stickFrame } from '../../src/house/controller-motion';
import { CAM_POS } from '../../src/room3d/look';
import desktop from '../../src/generated/house2d-layout-desktop.json';
import phone from '../../src/generated/house2d-layout-phone.json';

const ID = 'controller';
function room() {
  const group = new THREE.Group(), body = new THREE.Object3D(), mat = new THREE.MeshStandardMaterial({ emissive: 0xf2b36b });
  body.name = ID;
  body.position.set(1.12, 0.012, -0.74);
  body.rotation.y = 0.66;
  group.add(body);
  for (const [name, at, tip] of [['stick_L', [-0.0263, 0.0513, 0.0219], 0.28], ['stick_R', [0.0263, 0.0513, 0.0219], 0.28], ['button_south', [0.0513, 0.0507, 0.0035], 0.03], ['light', [0, 0.0541, -0.024], 0.2]] as const) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), mat);
    o.name = `controller__${name}`;
    o.position.fromArray(at);
    o.rotation.x = tip;
    body.add(o);
  }
  group.updateMatrixWorld(true);
  const part = (n: string) => group.getObjectByName(`controller__${n}`)!;
  /** which way a stick points in the room */
  const way = (n: string) => new THREE.Vector3(0, 1, 0).applyQuaternion(part(n).getWorldQuaternion(new THREE.Quaternion()));
  const pose = () => {
    const out: number[] = [mat.emissiveIntensity];
    group.traverse((o) => out.push(...o.position.toArray(), ...o.quaternion.toArray()));
    return out;
  };
  return { group, mat, part, way, pose, m: new ControllerMotions(group) };
}
const run = (m: { update: (dt: number) => void }, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += 16) {
    m.update(16);
    each?.();
  }
};
const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(b[i], `${i}`).toBeCloseTo(v, 6));
const rayTo = (x: number, y: number, z: number) => new THREE.Ray(CAM_POS.clone(), new THREE.Vector3(x, y, z).sub(CAM_POS).normalize());
const angle = (a: THREE.Vector3, b: THREE.Vector3) => THREE.MathUtils.radToDeg(a.angleTo(b));

describe('the controller in the 3D room', () => {
  it('its sticks lean toward the pointer, at most 12 degrees, follow it, and ease back when it leaves', () => {
    const { m, way, pose } = room(), was = pose(), up = way('stick_L');
    m.hot(ID);
    for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]] as const) {
      m.aim(rayTo(1.12 + dx, 0.072, -0.74 + dz));
      run(m, 500, () => expect(angle(way('stick_L'), up)).toBeLessThan(12.01));
      const lean = way('stick_L').sub(up).setY(0).normalize();
      expect(angle(way('stick_L'), up)).toBeGreaterThan(11);
      expect(lean.dot(new THREE.Vector3(dx, 0, dz).normalize())).toBeGreaterThan(0.95);
    }
    m.hot(null);
    run(m, 250);
    expect(angle(way('stick_L'), up)).toBeLessThan(1);
    run(m, 600);
    expect(m.busy).toBe(false);
    near(was, pose());
  });

  it('a pointer above the horizon still leans them that way', () => {
    const { m, way } = room(), up = way('stick_R');
    m.hot(ID);
    m.aim(new THREE.Ray(CAM_POS.clone(), new THREE.Vector3(0.3, 0.2, -1).normalize()));
    run(m, 500);
    expect(way('stick_R').z).toBeLessThan(up.z);
    expect(angle(way('stick_R'), up)).toBeLessThan(12.01);
  });

  it('its light blinks twice, stays lit while it is pointed at, and goes out after', () => {
    const { m, mat } = room(), seen: boolean[] = [];
    m.hot(ID);
    run(m, 800, () => seen.at(-1) !== mat.emissiveIntensity > 1 && seen.push(mat.emissiveIntensity > 1));
    expect(seen).toEqual([true, false, true]);
    m.hot(null);
    run(m, 100);
    expect(mat.emissiveIntensity).toBe(1);
  });

  it('focused by keyboard the sticks go once round and stand up again', () => {
    const { m, way } = room(), up = way('stick_L'), quarters = new Set<string>();
    m.hot(ID);
    m.lean(ID);
    expect(m.following).toBe(false);
    run(m, 640, () => {
      const d = way('stick_L').sub(up);
      if (Math.hypot(d.x, d.z) > 0.08) quarters.add(`${Math.sign(d.x)} ${Math.sign(d.z)}`);
    });
    expect(quarters.size).toBe(4);
    run(m, 800);
    expect(angle(way('stick_L'), up)).toBeLessThan(0.1);
  });

  it('a click presses the button 4 mm in, and it comes back out', () => {
    const { m, part } = room(), b = part('button_south'), was = b.position.clone();
    m.present(ID);
    run(m, 100);
    expect(b.position.distanceTo(was)).toBeCloseTo(0.004, 6);
    expect(b.position.y).toBeLessThan(was.y);
    run(m, 400);
    expect(b.position.distanceTo(was)).toBeCloseTo(0, 9);
    m.present(null);
    m.present(ID, true); // reduced motion
    expect(m.busy).toBe(false);
  });

  it('it shakes as the pointer arrives; left or picked up in the middle of it, it lies just where it did', () => {
    for (const end of ['leave', 'drop', 'reset'] as const) {
      const { group, pose } = room(), was = pose(), m = new ToyMotions(new Map([['toy-controller', group]]));
      m.hot(ID);
      run(m, 48);
      expect(pose().slice(1)).not.toEqual(was.slice(1));
      if (end === 'drop') m.drop(ID);
      if (end === 'reset') m.reset();
      m.hot(null);
      run(m, 1200);
      near(was, pose());
      expect(m.busy).toBe(false);
    }
  });
});

describe('the controller in the flat house', () => {
  const make = (reduced = false) => {
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
    const seen: string[] = [];
    let shakes = 0;
    const el = { animate: () => void shakes++ } as unknown as HTMLElement;
    return { f: new ControllerFrames((_, s) => void seen.push(s), () => el, () => [50, 30]), seen, shakes: () => shakes };
  };
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('picks the frame that leans toward the pointer', () => {
    expect([[50, 0], [40, -20], [0, -50], [-40, -20], [-50, 0], [-40, 20], [0, 50], [40, 20], [3, 3]].map(([x, y]) => stickFrame(x!, y!))).toEqual(['stick_0', 'stick_1', 'stick_2', 'stick_3', 'stick_4', 'stick_5', 'stick_6', 'stick_7', 'lit']);
  });

  it('hover: a shake, two blinks, then lit until it is left', () => {
    const { f, seen, shakes } = make();
    f.hot(ID);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual(['lit', 'rest', 'lit']);
    expect(shakes()).toBe(1);
    f.hot(null);
    vi.advanceTimersByTime(500);
    expect(seen.at(-1)).toBe('rest');
  });

  it('keyboard focus: the sticks go once round; a click presses the button; closed and left, it rests', () => {
    const { f, seen } = make();
    f.hot(ID);
    f.lean(ID);
    vi.advanceTimersByTime(1500);
    expect(new Set(seen.filter((s) => s.startsWith('stick'))).size).toBe(8);
    expect(seen.at(-1)).toBe('lit');
    f.present(ID);
    f.hot(null);
    f.lean(null);
    f.reset();
    expect(seen.at(-1)).toBe('rest');
    f.present(ID);
    vi.advanceTimersByTime(50);
    expect(seen.at(-1)).toBe('pressed');
    vi.advanceTimersByTime(500);
    expect(seen.at(-1)).toBe('rest');
  });

  it('opening the panel takes the focus off it: the press still plays to its end', () => {
    const { f, seen } = make();
    f.hot(ID);
    f.lean(ID);
    vi.advanceTimersByTime(1500);
    f.present(ID);
    f.hot(null);
    f.lean(null);
    vi.advanceTimersByTime(100);
    expect(seen.at(-1)).toBe('pressed');
    vi.advanceTimersByTime(300);
    expect(seen.at(-1)).toBe('rest');
  });

  it('reduced motion: nothing moves', () => {
    const { f, seen, shakes } = make(true);
    f.hot(ID);
    f.lean(ID);
    f.present(ID);
    f.settled(ID);
    vi.advanceTimersByTime(2000);
    expect([...seen, shakes()]).toEqual([0]);
  });

  it('its frames are rendered, for both moods and both artboards', () => {
    for (const layout of [desktop, phone] as unknown as { layers: Record<string, Record<string, object>> }[])
      for (const [mood, layers] of Object.entries(layout.layers)) for (const s of ['rest', 'pressed', 'lit', ...Array.from({ length: 8 }, (_, k) => `stick_${k}`)]) expect(layers[`controller__${s}`], `${mood} ${s}`).toBeDefined();
  });
});
