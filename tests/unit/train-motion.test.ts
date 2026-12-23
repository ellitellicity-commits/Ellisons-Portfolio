import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { along, TrainMotion } from '../../src/room3d/train';

describe("the toy engine's lap (#76, #80)", () => {
  it('starts and ends where it is parked, always forwards, gaining speed and losing it again', () => {
    expect(along(0)).toBe(0);
    expect(along(1)).toBe(1);
    const steps = Array.from({ length: 100 }, (_, i) => along((i + 1) / 100) - along(i / 100));
    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(steps[0]!).toBeLessThan(steps[50]! / 5);
    expect(steps[99]!).toBeLessThan(steps[50]! / 5);
    expect(along(0.5)).toBeCloseTo(0.5);
    expect(Math.max(...steps.slice(1).map((s, i) => Math.abs(s - steps[i]!)))).toBeLessThan(0.002); // no jerk
  });
  it('leaves nothing of the spare engine behind in the room: it is all on the track, unseen until it drives', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) });
    const named = (n: string, mesh = false) => Object.assign(mesh ? new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()) : new THREE.Group(), { name: n });
    const bridge = named('bridge'), fine = named('engine-fine');
    bridge.add(named('bridge__engine'), named('bridge__flag'));
    fine.add(...['body', 'rod', 'puff', 'axle_1', 'axle_2', 'axle_3'].map((n) => named(`engine__${n}`, true)));
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const train = new TrainMotion(bridge, fine, [0, 1, 2, 3, 4].map((i) => ({ p: [Math.cos(i * 1.57), 0, 1.2 * Math.sin(i * 1.57)] })));
    expect(fine.children.map((c) => c.name)).toEqual([]);
    // on a slow computer, a few pictures a lap: it goes by the flag between two of them, and the flag swings all the same
    const flag = bridge.getObjectByName('bridge__flag')!;
    for (let start = 0; start < 100; start += 10) {
      let far = 0;
      train.lap(4000);
      train.update(start);
      for (let i = 0; i < 70; i++) {
        train.update(100);
        far = Math.max(far, Math.abs(flag.quaternion.y));
      }
      expect(far, `first picture after ${start} ms`).toBeGreaterThan(0.05);
    }
    vi.unstubAllGlobals();
  });
});
