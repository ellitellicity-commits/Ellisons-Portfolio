// Tidy up in the 3D room (owner, 2026-12-17): each toy goes back as a kid puts it back. Picked up
// (it lifts and tips a little), carried over the box, dropped in. It then lies in the box, still seen
// through the open top, until the lid shuts over it. Any toy, with a body or without (the spill's
// bodies are let go first). The beat is the 2D house's (src/house/tidy.ts).
// The box is solid to it (owner, 2026-12-17: "the toys sometimes go thru the box"): it is above the
// rim before any part of it crosses a wall, it comes in from the front or the sides, never through
// the raised lid, and inside each toy has its own place, so none lies in another.
import * as THREE from 'three';
import { TIDY_MOVE } from '../house/tidy';
import type { Bounds } from './shadows';

type Item = {
  node: THREE.Object3D;
  q0: THREE.Quaternion;
  qRest: THREE.Quaternion;
  /** its middle, in its own frame: the path is its middle's */
  mid: THREE.Vector3;
  path: THREE.Vector3[]; // over the floor: from where it lay to over its place, with a corner if needed
  y0: number;
  clear: number; // its middle's height when all of it is above the rim
  near: number; // how much of the path it may cover before it is that high
  rest: THREE.Vector3;
  tip: THREE.Vector3; // the axis it tips about while carried
  t: number;
  /** let go over the box (the hand's drop, a throw that went in): it only falls */
  fall?: number;
};

const FALL_MS = 240;
const RISE = 0.4; // of the carry: by then it is above the rim
const COLUMNS = [0, -1, 1]; // places side by side in the box
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);
const UP = new THREE.Vector3(0, 1, 0);
/** For a toy whose own shape is not known. */
const SOME: Bounds = { centre: new THREE.Vector3(0, 0.065, 0), half: new THREE.Vector3(0.07, 0.065, 0.07) };

/** The box's inside; `at` its middle on the floor, `q` how it is turned. */
export type BoxInside = { at: THREE.Vector3; q: THREE.Quaternion; floorY: number; rimY: number; halfX: number; halfZ: number };

export class Carry {
  private readonly items = new Map<string, Item>();
  /** the toys lying in the box (seen until the lid shuts) */
  readonly inBox = new Set<string>();
  /** each toy's place in the box: its column, and how much of its height it takes */
  private readonly places = new Map<string, { col: number; tall: number }>();
  private readonly done = new Map<string, () => void>();
  private readonly back: THREE.Quaternion;
  private readonly v = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();
  private readonly s = new THREE.Vector3();

  constructor(private readonly box: BoxInside) {
    this.back = box.q.clone().invert();
  }

  get busy() {
    return this.items.size > 0;
  }

  carrying(id: string) {
    return this.items.has(id);
  }

  private local(p: THREE.Vector3) {
    return p.clone().sub(this.box.at).applyQuaternion(this.back);
  }
  private world(x: number, z: number) {
    return new THREE.Vector3(x, 0, z).applyQuaternion(this.box.q).add(this.box.at);
  }
  private top(col: number) {
    let y = this.box.floorY;
    for (const p of this.places.values()) if (p.col === col) y += p.tall;
    return y;
  }

  /** Pick up this toy now and put it in the box. `bounds`: the box round it (shadows.ts). */
  start(id: string, node: THREE.Object3D, bounds: Bounds = SOME) {
    if (this.items.has(id) || this.inBox.has(id)) return;
    node.updateWorldMatrix(true, false);
    const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion();
    node.matrixWorld.decompose(p0, q0, this.s);
    const { rimY, halfX, halfZ } = this.box;
    const mid = bounds.centre.clone();
    const from = mid.clone().applyQuaternion(q0).add(p0);
    const here = this.local(from);
    const reach = bounds.half.length(); // however it is turned

    // its place: the lowest pile in the box, the nearest one if it is let go right over it
    const wide = (halfX * 2) / 3;
    const over = Math.abs(here.x) < halfX && Math.abs(here.z) < halfZ;
    const cost = (c: number) => this.top(c) + (over ? Math.abs(here.x - c * wide) * 0.4 : 0);
    const col = COLUMNS.reduce((a, b) => (cost(b) < cost(a) - 1e-6 ? b : a));
    const tall = bounds.half.y * 2 + 0.004;
    const rest = this.world(col * wide, 0).setY(this.top(col) + bounds.half.y);
    this.places.set(id, { col, tall });
    // upright, squared up with the box, its long side from front to back
    const square = this.box.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, bounds.half.x > bounds.half.z ? Math.PI / 2 : 0));
    const qRest = square.multiply((bounds.frame?.clone() ?? new THREE.Quaternion()).invert());

    // round to the side first if it lies behind the raised lid
    const path = [from.clone().setY(0)];
    if (here.z < -0.05 && Math.abs(here.x) > halfX) path.push(this.world(Math.sign(here.x) * (halfX + reach + 0.06), 0.02).setY(0));
    path.push(rest.clone().setY(0));
    const high = Math.max(rimY, from.z < -1.4 ? 0.62 : 0) + reach + 0.012; // (the bed is higher than the rim)
    // how far along it first comes over the box's walls
    let near = 1;
    for (let k = 0; k <= 60; k++) {
      const l = this.local(this.along(path, k / 60, new THREE.Vector3()));
      if (Math.abs(l.x) < halfX + 0.05 + reach && Math.abs(l.z) < halfZ + 0.05 + reach) {
        near = Math.max(0, k - 1) / 60;
        break;
      }
    }
    const across = path[1]!.clone().sub(path[0]!);
    const tip = new THREE.Vector3().crossVectors(UP, across.lengthSq() > 1e-6 ? across.normalize() : new THREE.Vector3(1, 0, 0)).normalize();
    this.items.set(id, { node, q0, qRest, mid, path, y0: from.y, clear: Math.max(high, from.y), near: Math.min(0.3, near), rest, tip, t: 0 });
  }

  /** Let go over the box, or thrown in: it falls from where it is. `done` as it lands. */
  drop(id: string, node: THREE.Object3D, done: () => void, bounds?: Bounds) {
    this.start(id, node, bounds);
    const it = this.items.get(id);
    if (!it) return done();
    this.done.set(id, done);
    const { rimY, halfX, halfZ } = this.box;
    const here = this.local(it.path[0]!);
    // let go before it got there: carried in over the rim, as Tidy up does
    if (Math.abs(here.x) > halfX || Math.abs(here.z) > halfZ || it.y0 < rimY - 0.3) return;
    it.fall = FALL_MS;
  }

  /** Out of the box again (the next spill places it). */
  forget(id: string) {
    this.items.delete(id);
    this.done.delete(id);
    this.inBox.delete(id);
    this.places.delete(id);
  }

  reset() {
    this.items.clear();
    this.inBox.clear();
    this.places.clear();
  }

  /** A point of the path, `h` of the way along it. */
  private along(path: THREE.Vector3[], h: number, out: THREE.Vector3) {
    if (path.length === 2) return out.lerpVectors(path[0]!, path[1]!, h);
    const a = path[0]!.distanceTo(path[1]!), b = path[1]!.distanceTo(path[2]!);
    const d = h * (a + b);
    return d < a ? out.lerpVectors(path[0]!, path[1]!, d / a) : out.lerpVectors(path[1]!, path[2]!, (d - a) / b);
  }

  update(dt: number) {
    for (const [id, it] of this.items) {
      it.t += dt;
      const f = Math.min(1, it.t / (it.fall ?? TIDY_MOVE));
      let tipBy = 0;
      if (it.fall) {
        this.along(it.path, smooth(f * 1.8), this.v).y = it.y0 + (it.rest.y - it.y0) * f * f;
        this.q.slerpQuaternions(it.q0, it.qRest, smooth(f * 1.4));
      } else if (f < 0.74) {
        // picked up and raised over the rim, then across it, turning as it goes
        const u = f / 0.74;
        const { near } = it;
        let h: number;
        if (u < RISE) h = near * (u / RISE) ** 2;
        else {
          // on at the speed it has, and to a stop over its place
          const x = (u - RISE) / (1 - RISE), go = ((2 * near) / RISE) * (1 - RISE);
          h = near + (1 - near) * x * x * (3 - 2 * x) + go * x * (1 - x) * (1 - x);
        }
        this.along(it.path, Math.min(1, h), this.v).y = it.y0 + (it.clear - it.y0) * easeOut(Math.min(1, u / RISE));
        this.q.slerpQuaternions(it.q0, it.qRest, smooth((u - 0.15) / 0.8));
        tipBy = -0.12 * Math.sin(Math.min(1, u * 1.6) * Math.PI);
      } else {
        // let go: it falls in
        const u = (f - 0.74) / 0.26;
        this.v.copy(it.rest).y = it.clear + (it.rest.y - it.clear) * u * u;
        this.q.copy(it.qRest);
      }
      if (tipBy) this.q.premultiply(new THREE.Quaternion().setFromAxisAngle(it.tip, tipBy));
      this.v.sub(this.s.copy(it.mid).applyQuaternion(this.q));
      this.place(it.node, this.v, this.q);
      if (f >= 1) {
        this.items.delete(id);
        this.inBox.add(id);
        this.done.get(id)?.();
        this.done.delete(id);
      }
    }
  }

  private place(node: THREE.Object3D, p: THREE.Vector3, q: THREE.Quaternion) {
    node.parent?.updateWorldMatrix(true, false);
    this.m.compose(p, q, this.s.set(1, 1, 1));
    if (node.parent) this.m.premultiply(node.parent.matrixWorld.clone().invert());
    this.m.decompose(node.position, node.quaternion, node.scale);
    node.updateMatrixWorld(true);
  }
}
