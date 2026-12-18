// Tidy up in the 3D room (owner, 2026-12-17): each toy goes back as a kid puts it back. Picked up
// (it lifts and tips a little), carried over the box on an arc, dropped in. It then lies in the box,
// still seen through the open top, until the lid shuts over it. Any toy, with a body or without
// (the spill's bodies are let go first). The beat is the 2D house's (src/house/tidy.ts).
import * as THREE from 'three';
import { TIDY_MOVE } from '../house/tidy';

type Item = {
  node: THREE.Object3D;
  p0: THREE.Vector3;
  q0: THREE.Quaternion;
  lift: THREE.Vector3;
  over: THREE.Vector3;
  rest: THREE.Vector3;
  qRest: THREE.Quaternion;
  tip: THREE.Vector3; // the axis it tips about while carried
  t: number;
  /** let go over the box (the hand's drop, a throw that went in): it only falls, from p0 */
  fall?: number;
};

const FALL_MS = 240;
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);

export type BoxInside = { at: THREE.Vector3; floorY: number; rimY: number; halfX: number; halfZ: number };

export class Carry {
  private readonly items = new Map<string, Item>();
  /** the toys lying in the box (seen until the lid shuts) */
  readonly inBox = new Set<string>();
  private n = 0;
  private readonly v = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();
  private readonly s = new THREE.Vector3();

  constructor(private readonly box: BoxInside) {}

  get busy() {
    return this.items.size > 0;
  }

  carrying(id: string) {
    return this.items.has(id);
  }

  /** Pick up this toy now and put it in the box. */
  start(id: string, node: THREE.Object3D) {
    if (this.items.has(id) || this.inBox.has(id)) return;
    node.updateWorldMatrix(true, false);
    const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion();
    node.matrixWorld.decompose(p0, q0, this.s);
    // where it lies in the box: spread along the floor, a different spot and turn for each
    const k = this.n++;
    const { at, floorY, rimY, halfX, halfZ } = this.box;
    const rest = new THREE.Vector3(at.x + (((k * 0.37 + 0.5) % 1) * 2 - 1) * halfX * 0.6, floorY, at.z + (((k * 0.61 + 0.3) % 1) * 2 - 1) * halfZ * 0.4);
    // upright as on its pad, turned about the vertical
    const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.5 + k * 1.3);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q0);
    const qUpright = up.y > 0.95 ? q0.clone() : new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(0, 1, 0)).multiply(q0);
    const qRest = yaw.multiply(qUpright);
    const across = new THREE.Vector3(rest.x - p0.x, 0, rest.z - p0.z);
    const tip = new THREE.Vector3(0, 1, 0).cross(across.lengthSq() > 1e-6 ? across.normalize() : new THREE.Vector3(1, 0, 0)).normalize();
    this.items.set(id, {
      node,
      p0,
      q0,
      lift: p0.clone().add(new THREE.Vector3(0, 0.09, 0)),
      over: new THREE.Vector3(rest.x, rimY + 0.12, rest.z),
      rest,
      qRest,
      tip,
      t: 0,
    });
  }

  /** Let go over the box, or thrown in: it falls from where it is. `done` as it lands. */
  drop(id: string, node: THREE.Object3D, done: () => void) {
    this.start(id, node);
    const it = this.items.get(id);
    if (!it) return done();
    this.done.set(id, done);
    const { at, rimY, halfX, halfZ } = this.box;
    // let go before it got there: carried in on the arc, as Tidy up does
    if (Math.abs(it.p0.x - at.x) > halfX || Math.abs(it.p0.z - at.z) > halfZ + 0.06 || it.p0.y < rimY - 0.3) return;
    // straight down, as near where it was let go as the box's walls allow
    it.rest.x = THREE.MathUtils.clamp(it.p0.x, at.x - halfX * 0.7, at.x + halfX * 0.7);
    it.rest.z = THREE.MathUtils.clamp(it.p0.z, at.z - halfZ * 0.45, at.z + halfZ * 0.45);
    it.qRest.slerp(it.q0, 0.5);
    it.fall = FALL_MS;
  }
  private readonly done = new Map<string, () => void>();

  /** Out of the box again (the next spill places it). */
  forget(id: string) {
    this.items.delete(id);
    this.done.delete(id);
    this.inBox.delete(id);
  }

  reset() {
    this.items.clear();
    this.inBox.clear();
    this.n = 0;
  }

  update(dt: number) {
    for (const [id, it] of this.items) {
      it.t += dt;
      const f = Math.min(1, it.t / (it.fall ?? TIDY_MOVE));
      let tipBy = 0;
      if (it.fall) {
        this.v.lerpVectors(it.p0, it.rest, f * f);
        this.q.slerpQuaternions(it.q0, it.qRest, smooth(f));
      } else if (f < 0.2) {
        // picked up
        const u = easeOut(f / 0.2);
        this.v.lerpVectors(it.p0, it.lift, u);
        this.q.copy(it.q0);
        tipBy = -0.12 * u;
      } else if (f < 0.72) {
        // carried over the box, on an arc, turning as it goes
        const u = smooth((f - 0.2) / 0.52);
        const top = Math.max(it.lift.y, it.over.y) + 0.12;
        const a = it.lift, c = it.over;
        const mid = this.s.set((a.x + c.x) / 2, top, (a.z + c.z) / 2);
        // a quadratic curve from the lift, over the top, to above its spot
        this.v.set(
          (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mid.x + u * u * c.x,
          (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * mid.y + u * u * c.y,
          (1 - u) * (1 - u) * a.z + 2 * (1 - u) * u * mid.z + u * u * c.z,
        );
        this.q.slerpQuaternions(it.q0, it.qRest, u);
        tipBy = -0.12 + 0.2 * Math.sin(u * Math.PI);
      } else {
        // let go: it falls in
        const u = (f - 0.72) / 0.28;
        this.v.lerpVectors(it.over, it.rest, u * u);
        this.q.copy(it.qRest);
        tipBy = 0.08 * (1 - u);
      }
      if (tipBy) this.q.premultiply(new THREE.Quaternion().setFromAxisAngle(it.tip, tipBy));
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
