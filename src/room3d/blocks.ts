// Step 5 (#80), object 2: what the building blocks do (DESIGN.md, Building blocks).
// On landing (approved 2026-12-17):
// - V.A.U.L.T.: the vault dial spins (one whole turn, easing out, as if knocked)
// - FloodNet Jamaica: once it is down, the wave blocks rise and fall like a tide, dying away
// On hover, focus or tap:
// - Golazo26: the inlaid ball spins on the top of the cube
// - V.A.U.L.T.: the dial spins
// - FloodNet Jamaica: the tide, once
// - PomodoroCritter: the tomato dial winds up, and stays wound until it is clicked or left
// On click: the block lifts 3 cm and turns its face toward the camera (at most 15 degrees, 300 ms)
// while its panel is open, and is set back down on close. The vault door swings open a crack, and
// the tomato dial ticks back.
// The moving parts are their own Blender objects with their origin on the turning axis. The flat
// house shows the same motions as held frames (art/scripts/render_2d.py, LAYERS).
import * as THREE from 'three';
import { CAM_POS } from './look';

type Spin = { node: THREE.Object3D; base: THREE.Quaternion; axis: THREE.Vector3; t: number; turns: number; ms: number };
type Tide = { parts: { node: THREE.Object3D; y: number; phase: number }[]; t: number; ms: number };
/** A block up in the air while its panel is open: `k` from 0 (down) to 1 (up), heading for `to`. */
type Lift = { node: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; up: THREE.Vector3; turn: THREE.Quaternion; k: number; to: 0 | 1 };
/** The tomato dial: how far it is wound (0 to 1) and where it is going. `ticks`: it goes in steps. */
type Wind = { node: THREE.Object3D; base: THREE.Quaternion; at: number; from: number; to: 0 | 1; t: number; ms: number; ticks: boolean };

const LIFT_MS = 300;
const LIFT_M = 0.03;
const TURN = THREE.MathUtils.degToRad(15);
const DOOR = THREE.MathUtils.degToRad(28); // "a crack"
const HINGE = new THREE.Vector3(-0.0615, 0, 0.0436); // the vault door's hinge, in the block's own frame
const DOOR_PARTS = ['block_vault__door', 'block_vault__dial'];
const WOUND = THREE.MathUtils.degToRad(60);
const WIND_MS = 450;
const TICKS = 6; // 10 degrees at a time, as a kitchen timer
const TICK_MS = 75;
const SLOPE = new THREE.Vector3(0, Math.SQRT1_2, -Math.SQRT1_2); // what the tomato dial turns about
/** The face each block shows when it is picked up, in its own frame: the G, the vault door, the F, the P. */
const FACE: Record<string, THREE.Vector3> = {
  block_golazo26: new THREE.Vector3(0, 0, 1),
  block_vault: new THREE.Vector3(0, 0, 1),
  'block_floodnet-jamaica': new THREE.Vector3(1, 0, 0),
  block_pomodorocritter: new THREE.Vector3(-1, 0, 0),
};

const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const UP = new THREE.Vector3(0, 1, 0);

/** The node's own axis it turns about: the thinnest side of its mesh (a dial is a flat disc). */
function discAxis(node: THREE.Object3D) {
  const mesh = (node as THREE.Mesh).isMesh ? (node as THREE.Mesh) : (node.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined);
  if (!mesh) return new THREE.Vector3(0, 0, 1);
  mesh.geometry.computeBoundingBox();
  const s = mesh.geometry.boundingBox!.getSize(new THREE.Vector3()).multiply(mesh.scale);
  const axis = s.x <= s.y && s.x <= s.z ? new THREE.Vector3(1, 0, 0) : s.y <= s.z ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  // a child mesh's own turn carried into the node's frame
  return mesh === node ? axis : axis.applyQuaternion(mesh.quaternion);
}

/** How far a block turns (about the vertical, radians) to show its face to the camera: at most 15
 *  degrees, and not at all if that face points up or down (a thrown block lying on another side). */
export function faceTurn(id: string, at: THREE.Vector3, q: THREE.Quaternion, cam: THREE.Vector3): number {
  const face = FACE[id]?.clone().applyQuaternion(q);
  if (!face || Math.hypot(face.x, face.z) < 0.5) return 0;
  const d = Math.atan2(cam.x - at.x, cam.z - at.z) - Math.atan2(face.x, face.z);
  return THREE.MathUtils.clamp(Math.atan2(Math.sin(d), Math.cos(d)), -TURN, TURN);
}

export class BlockMotions {
  private spins = new Map<string, Spin>();
  private tides = new Map<string, Tide>();
  private readonly lifts = new Map<string, Lift>();
  private wind: Wind | null = null;
  private readonly parts = new Map<string, { node: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion }>();
  private readonly q = new THREE.Quaternion();

  constructor(private readonly group: THREE.Object3D | undefined) {
    for (const name of DOOR_PARTS) {
      const node = this.part(name);
      if (node) this.parts.set(name, { node, p: node.position.clone(), q: node.quaternion.clone() });
    }
  }

  private part(name: string) {
    return this.group?.getObjectByName(name) ?? null;
  }

  /** A block touched down for the first time. */
  landed(id: string) {
    if (id === 'block_vault') this.spin('block_vault__dial', 1, 1100);
  }

  /** A block is set down on its pad. */
  rested(id: string) {
    if (id === 'block_floodnet-jamaica') this.tide(id, 2600);
  }

  /** The pointer or the focus is on this toy now (null: on none of them). */
  hot(id: string | null) {
    if (id !== 'block_pomodorocritter') this.unwind(false); // left without a click: it eases back
    if (!id || this.lifts.has(id)) return;
    if (id === 'block_golazo26') this.spin('block_golazo26__ball', 1, 900);
    else if (id === 'block_vault') this.spin('block_vault__dial', 1, 700);
    else if (id === 'block_floodnet-jamaica') this.tide(id, 1500);
    else if (id === 'block_pomodorocritter') this.windUp();
  }

  /** The toy whose panel is open (null: none): it is held up, every other block is set down. */
  present(id: string | null, still = false) {
    for (const [k, l] of this.lifts) if (k !== id) l.to = 0;
    if (id && FACE[id]) {
      const was = this.lifts.get(id);
      if (was) was.to = 1;
      else {
        const node = this.part(id);
        if (!node) return;
        this.endSpin('block_vault__dial', id === 'block_vault'); // it swings with the door now
        // up and a turn about the vertical, in the block's parent's frame
        const at = node.getWorldPosition(new THREE.Vector3());
        const world = new THREE.Quaternion().setFromAxisAngle(UP, faceTurn(id, at, node.getWorldQuaternion(new THREE.Quaternion()), CAM_POS));
        const parent = node.parent!.getWorldQuaternion(new THREE.Quaternion());
        const turn = parent.clone().invert().multiply(world).multiply(parent);
        this.lifts.set(id, { node, p: node.position.clone(), q: node.quaternion.clone(), up: UP.clone().applyQuaternion(parent.clone().invert()).multiplyScalar(LIFT_M), turn, k: 0, to: 1 });
      }
      if (id === 'block_pomodorocritter') this.unwind(true);
    }
    if (still) this.update(1e6); // reduced motion: there at once
  }

  /** Put this block down now: it is picked up, or something else moves it from here on. */
  drop(id: string) {
    const l = this.lifts.get(id);
    if (!l) return;
    l.k = 0;
    this.pose(id, l);
    this.lifts.delete(id);
  }

  /** Back to how they were made (the toys put away). */
  reset() {
    for (const id of [...this.lifts.keys()]) this.drop(id);
    for (const s of this.spins.values()) s.node.quaternion.copy(s.base);
    for (const t of this.tides.values()) for (const p of t.parts) p.node.position.y = p.y;
    if (this.wind) this.wind.node.quaternion.copy(this.wind.base);
    this.wind = null;
    this.spins.clear();
    this.tides.clear();
  }

  get busy() {
    if (this.spins.size > 0 || this.tides.size > 0) return true;
    for (const l of this.lifts.values()) if (l.k !== l.to) return true;
    return Boolean(this.wind && this.wind.at !== this.wind.to);
  }

  update(dt: number) {
    for (const [k, s] of this.spins) {
      s.t += dt;
      const a = easeOut(s.t / s.ms) * s.turns * Math.PI * 2;
      s.node.quaternion.copy(s.base).multiply(this.q.setFromAxisAngle(s.axis, a));
      if (s.t >= s.ms) {
        s.node.quaternion.copy(s.base); // a whole turn: back on its mark
        this.spins.delete(k);
      }
    }
    for (const [k, t] of this.tides) {
      t.t += dt;
      const fade = Math.max(0, 1 - t.t / t.ms);
      for (const p of t.parts) {
        // slow swells, each wave a little behind the one before, the last fading out
        const w = Math.sin(((t.t / 1000) * Math.PI * 2) / 1.1 - p.phase);
        p.node.position.y = p.y + Math.max(0, w) * 0.013 * fade;
      }
      if (t.t >= t.ms) {
        for (const p of t.parts) p.node.position.y = p.y;
        this.tides.delete(k);
      }
    }
    for (const [id, l] of this.lifts) {
      if (l.k === l.to) continue;
      const step = dt / LIFT_MS;
      l.k = l.to ? Math.min(1, l.k + step) : Math.max(0, l.k - step);
      this.pose(id, l);
      if (!l.to && l.k === 0) this.lifts.delete(id);
    }
    const w = this.wind;
    if (w && w.at !== w.to) {
      w.t += dt;
      const x = Math.min(1, w.t / w.ms);
      // ticking back, it jumps a step at a time; otherwise it turns smoothly
      w.at = x >= 1 ? w.to : w.from + (w.to - w.from) * (w.ticks ? Math.floor(x * TICKS) / TICKS : easeOut(x));
      w.node.quaternion.copy(w.base).multiply(this.q.setFromAxisAngle(SLOPE, -WOUND * w.at));
      if (w.at === 0 && w.to === 0) this.wind = null;
    }
  }

  private pose(id: string, l: Lift) {
    const k = smooth(l.k);
    l.node.position.copy(l.p).addScaledVector(l.up, k);
    l.node.quaternion.identity().slerp(l.turn, k).multiply(l.q);
    if (id === 'block_vault') {
      // the door and the dial on it, swung outward on the hinge at the door's left edge
      this.q.setFromAxisAngle(UP, -DOOR * k);
      for (const d of this.parts.values()) {
        d.node.position.copy(d.p).sub(HINGE).applyQuaternion(this.q).add(HINGE);
        d.node.quaternion.copy(this.q).multiply(d.q);
      }
    }
    l.node.updateMatrixWorld(true);
  }

  private windUp() {
    const was = this.wind;
    if (was?.to === 1) return;
    const node = was?.node ?? this.part('block_pomodorocritter__dial');
    if (!node) return;
    this.wind = { node, base: was?.base ?? node.quaternion.clone(), at: was?.at ?? 0, from: was?.at ?? 0, to: 1, t: 0, ms: WIND_MS, ticks: false };
  }

  private unwind(ticks: boolean) {
    const w = this.wind;
    if (!w || (w.to === 0 && w.ticks === ticks)) return;
    if (w.to === 0 && !ticks) return; // already ticking back
    Object.assign(w, { from: w.at, to: 0, t: 0, ms: ticks ? TICKS * TICK_MS : WIND_MS, ticks });
    if (w.at === 0) this.wind = null;
  }

  private spin(name: string, turns: number, ms: number) {
    if (this.spins.has(name)) return; // still turning: it finishes first
    const node = this.part(name);
    if (node) this.spins.set(name, { node, base: node.quaternion.clone(), axis: discAxis(node), t: 0, turns, ms });
  }

  private endSpin(name: string, really: boolean) {
    const s = really && this.spins.get(name);
    if (!s) return;
    s.node.quaternion.copy(s.base);
    this.spins.delete(name);
  }

  private tide(id: string, ms: number) {
    const block = this.part(id);
    const was = this.tides.get(id);
    if (!block || (was && was.ms - was.t > ms)) return; // a longer one is still running
    if (was) for (const p of was.parts) p.node.position.y = p.y;
    const order = ['__wave_front_low', '__wave_front', '__wave_end_a', '__wave_back', '__wave_end_b'];
    const parts = block.children
      .filter((c) => c.name.includes('__wave_'))
      .map((node) => ({ node, y: node.position.y, phase: Math.max(0, order.findIndex((o) => node.name.endsWith(o))) * 0.7 }));
    this.tides.set(id, { parts, t: 0, ms });
  }
}
