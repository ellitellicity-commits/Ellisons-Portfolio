// The crocheted flasks' hover, click and focus motions (Step 5, object 3, #80), in the 3D room
// (flasks.ts) and in the flat house (flasks-motion.ts): soft, on the rug, and always back to rest.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FlaskMotions, JIGGLE_MS, SQUASH_MS, jiggleAt, squashAt } from '../../src/room3d/flasks';
import { FlaskFrames } from '../../src/house/flasks-motion';
import { dragMove, type DragState } from '../../src/house/toys-motion';
import { CAM_POS } from '../../src/room3d/look';
import desktop from '../../src/generated/house2d-layout-desktop.json';
import phone from '../../src/generated/house2d-layout-phone.json';

const ID = 'flask_ra';
function room() {
  const group = new THREE.Group();
  for (const [name, at, yaw] of [['flask_paper', [2.42, 0.012, -1.02], 0.66], [ID, [2.16, 0.012, -0.25], 0.87]] as const) {
    const o = new THREE.Object3D();
    o.name = name;
    o.position.fromArray(at);
    o.rotation.y = yaw;
    group.add(o);
  }
  group.updateMatrixWorld(true);
  const node = group.getObjectByName(ID)!;
  const pose = () => [...node.position.toArray(), ...node.quaternion.toArray(), ...node.scale.toArray()];
  /** the rim of its base, in the room */
  const rim = () => Array.from({ length: 36 }, (_, i) => new THREE.Vector3(0.055 * Math.cos((i * Math.PI) / 18), 0, 0.055 * Math.sin((i * Math.PI) / 18)).applyMatrix4(node.matrixWorld));
  return { m: new FlaskMotions(group), node, pose, rim };
}
const run = (m: FlaskMotions, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += 16) {
    m.update(16);
    each?.();
  }
};
const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(b[i], `${i}`).toBeCloseTo(v, 6));

describe('the flasks in the 3D room', () => {
  it('jiggle and squash are small, and end exactly at rest', () => {
    const most = (f: (t: number) => number, end: number) => Math.max(...Array.from({ length: end }, (_, t) => Math.abs(f(t))));
    expect(most(jiggleAt, JIGGLE_MS)).toBeGreaterThan(0.03);
    expect(most(jiggleAt, JIGGLE_MS)).toBeLessThan(0.08);
    expect(most(squashAt, SQUASH_MS)).toBeGreaterThan(0.1);
    expect(most(squashAt, SQUASH_MS)).toBeLessThan(0.2);
    for (const v of [jiggleAt(0), jiggleAt(JIGGLE_MS), squashAt(0), squashAt(SQUASH_MS)]) expect(v).toBeCloseTo(0, 9);
  });

  it('hovered or clicked it stretches about its base, keeps its volume, and comes back to rest', () => {
    for (const act of [(m: FlaskMotions) => m.hot(ID), (m: FlaskMotions) => m.present(ID)]) {
      const { m, node, pose } = room(), was = pose();
      act(m);
      let most = 0;
      run(m, 1000, () => {
        most = Math.max(most, Math.abs(node.scale.y - 1));
        expect(node.scale.x * node.scale.y * node.scale.z).toBeCloseTo(1, 6);
        expect(node.position.y).toBeCloseTo(0.012, 6);
      });
      expect(most).toBeGreaterThan(0.03);
      expect(m.busy).toBe(false);
      near(was, pose());
    }
  });

  it('focused by keyboard it leans toward the camera, never into the rug, and stands up again after', () => {
    const { m, node, pose, rim } = room(), was = pose();
    m.hot(ID);
    m.lean(ID);
    run(m, 1000, () => expect(Math.min(...rim().map((p) => p.y))).toBeGreaterThan(0.012 - 0.0005));
    expect(m.busy).toBe(false);
    const top = new THREE.Vector3(0, 1, 0).applyQuaternion(node.quaternion), cam = CAM_POS.clone().sub(node.position).setY(0).normalize();
    expect(THREE.MathUtils.radToDeg(Math.acos(top.y))).toBeCloseTo(9, 3);
    expect(top.clone().setY(0).normalize().dot(cam)).toBeGreaterThan(0.99);
    m.lean(null);
    m.hot(null);
    run(m, 1000);
    near(was, pose());
  });

  it('picked up or put away in the middle of it all: as it lay, at once', () => {
    for (const end of [(m: FlaskMotions) => m.drop(ID), (m: FlaskMotions) => m.reset()]) {
      const { m, pose } = room(), was = pose();
      m.hot(ID);
      m.lean(ID);
      m.present(ID);
      run(m, 100);
      end(m);
      near(was, pose());
      expect(m.busy).toBe(false);
    }
  });

  it('reduced motion: a click does not squash it', () => {
    const { m } = room();
    m.present(ID, true);
    expect(m.busy).toBe(false);
  });
});

describe('the flasks in the flat house', () => {
  const make = (reduced = false) => {
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
    const seen: string[] = [], moves: number[] = [];
    const f = new FlaskFrames((id, s) => void seen.push(`${id}__${s}`), () => ({ animate: (_: unknown, o: { duration: number }) => void moves.push(o.duration) }) as unknown as HTMLElement);
    return { f, seen, moves };
  };
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('blinks on hover; focused by keyboard it blinks, then leans until the focus leaves', () => {
    const { f, seen, moves } = make();
    f.hot(ID);
    vi.advanceTimersByTime(500);
    expect(seen.splice(0)).toEqual([`${ID}__blink`, `${ID}__rest`]);
    f.hot(null);
    f.hot(ID);
    f.lean(ID);
    vi.advanceTimersByTime(500);
    expect(seen.at(-1)).toBe(`${ID}__lean`);
    f.hot(null);
    f.lean(null);
    vi.advanceTimersByTime(500);
    expect(seen.at(-1)).toBe(`${ID}__rest`);
    expect(moves).toHaveLength(2);
  });

  it('left in the middle of a blink, or put away leaning, it ends at rest', () => {
    const { f, seen } = make();
    f.hot(ID);
    f.lean(ID);
    vi.advanceTimersByTime(100);
    f.lean(null);
    f.hot(null);
    vi.advanceTimersByTime(500);
    expect(seen.at(-1)).toBe(`${ID}__rest`);
    f.lean(ID);
    f.reset();
    expect(seen.at(-1)).toBe(`${ID}__rest`);
  });

  it('reduced motion: nothing moves', () => {
    const { f, seen, moves } = make(true);
    f.hot(ID);
    f.lean(ID);
    f.present(ID);
    f.settled(ID);
    vi.advanceTimersByTime(2000);
    expect([...seen, ...moves]).toEqual([]);
  });

  it('its frames are rendered, for both moods and both artboards', () => {
    for (const layout of [desktop, phone] as unknown as { layers: Record<string, Record<string, object>> }[])
      for (const [mood, layers] of Object.entries(layout.layers)) for (const id of ['flask_ra', 'flask_paper']) for (const s of ['blink', 'lean']) expect(layers[`${id}__${s}`], `${mood} ${id} ${s}`).toBeDefined();
  });
});

describe('dropping a toy in the box (#85)', () => {
  const box = [0.4, 0.4, 0.6, 0.4, 0.65, 0.8, 0.35, 0.8]; // wider at the bottom
  const stage = { left: 0, top: 0, width: 1000, height: 1000 } as DOMRect;
  const el = () => ({ style: {}, getAnimations: () => [] }) as unknown as HTMLElement;
  const over = (from: [number, number], to: [number, number]) => {
    const d: DragState = { id: 'block_golazo26', x: from[0], y: from[1], moved: false, over: false };
    return dragMove(d, { clientX: to[0], clientY: to[1] } as PointerEvent, el(), el(), box, stage);
  };
  it('counts over the box as drawn, and only once the toy has been carried', () => {
    expect(over([100, 900], [500, 600])).toBe(true);
    expect(over([100, 900], [360, 500])).toBe(false); // in its frame, beside its slanted side
    expect(over([380, 780], [395, 770])).toBe(false); // nudged where it lies in front of the box
    expect(over([380, 780], [320, 780])).toBe(false); // away from the box
  });
});
