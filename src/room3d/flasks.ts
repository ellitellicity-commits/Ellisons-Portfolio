// Step 5 (#80), object 3: what the crocheted flasks do (DESIGN.md, Crocheted flasks).
// - Hover, focus or tap: the bulb jiggles like something soft and heavy (their eyes blink too:
//   landings.ts, beside the blink they give after landing)
// - Click: a tiny squash, and it springs back up
// - Keyboard focus: it leans toward the camera over the near edge of its base, for as long as the
//   focus is on it
// Everything turns and stretches about the base, so a flask never leaves the rug or sinks into it.
// The flat house does the same (src/house/flasks-motion.ts).
import * as THREE from 'three';
import { CAM_POS } from './look';

type Motion = {
  node: THREE.Object3D;
  /** as it lies now */
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: THREE.Vector3;
  /** toward the camera along the rug, and the line it tips about, in its parent's frame */
  toCam: THREE.Vector3;
  side: THREE.Vector3;
  /** ms into the jiggle and the squash (null: not running) */
  jiggle: number | null;
  squash: number | null;
  /** the lean, from 0 (upright) to 1, heading for `to` */
  lean: number;
  to: 0 | 1;
};

export const JIGGLE_MS = 800;
export const SQUASH_MS = 650;
const LEAN_MS = 260;
const LEAN = THREE.MathUtils.degToRad(9);
const FOOT = 0.055; // the base's radius (m): the edge it leans over
const UP = new THREE.Vector3(0, 1, 0);

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** A soft thing settling: swings of `period` ms dying away, exactly still at `end`. */
const settle = (t: number, period: number, fade: number, end: number) => Math.sin((t / period) * Math.PI * 2) * Math.exp(-t / fade) * Math.min(1, (end - t) / 120);

/** How much taller (+) or flatter (-) a flask is, `t` ms into a jiggle or a squash. */
export const jiggleAt = (t: number) => 0.075 * settle(t, 230, 260, JIGGLE_MS);
export const squashAt = (t: number) => -0.24 * settle(t, 320, 140, SQUASH_MS);

export class FlaskMotions {
  private readonly on = new Map<string, Motion>();
  private hovered: string | null = null;
  private leaning: string | null = null;
  private open: string | null = null;
  private readonly v = new THREE.Vector3();
  private readonly r = new THREE.Quaternion();

  constructor(private readonly group: THREE.Object3D | undefined) {}

  private motion(id: string): Motion | null {
    const was = this.on.get(id);
    if (was) return was;
    const node = id.startsWith('flask_') ? this.group?.getObjectByName(id) : null;
    if (!node) return null;
    const toWorld = node.parent!.getWorldQuaternion(new THREE.Quaternion());
    const toCam = CAM_POS.clone().sub(node.getWorldPosition(new THREE.Vector3())).setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(UP, toCam);
    toWorld.invert();
    const m: Motion = {
      node, p: node.position.clone(), q: node.quaternion.clone(), s: node.scale.clone(),
      toCam: toCam.applyQuaternion(toWorld), side: side.applyQuaternion(toWorld), jiggle: null, squash: null, lean: 0, to: 0,
    };
    this.on.set(id, m);
    return m;
  }

  /** The pointer or the focus is on this toy now (null: on none of them). */
  hot(id: string | null) {
    if (id === this.hovered) return;
    this.hovered = id;
    const m = id ? this.motion(id) : null;
    if (m && m.jiggle === null) m.jiggle = 0;
  }

  /** The keyboard's focus is on this toy now (null: on none of them). */
  lean(id: string | null) {
    if (id === this.leaning) return;
    const was = this.leaning && this.on.get(this.leaning);
    if (was) was.to = 0;
    this.leaning = id;
    const m = id ? this.motion(id) : null;
    if (m) m.to = 1;
  }

  /** The toy whose panel is open (null: none). */
  present(id: string | null, still = false) {
    if (id === this.open) return;
    this.open = id;
    const m = id && !still ? this.motion(id) : null;
    if (m) Object.assign(m, { squash: 0, jiggle: null });
  }

  /** As it lay, now: it is picked up, or something else moves it from here on. */
  drop(id: string) {
    const m = this.on.get(id);
    if (!m) return;
    m.node.position.copy(m.p);
    m.node.quaternion.copy(m.q);
    m.node.scale.copy(m.s);
    m.node.updateMatrixWorld(true);
    this.on.delete(id);
  }

  reset() {
    for (const id of [...this.on.keys()]) this.drop(id);
    this.hovered = this.leaning = this.open = null;
  }

  get busy() {
    for (const m of this.on.values()) if (m.jiggle !== null || m.squash !== null || m.lean !== m.to) return true;
    return false;
  }

  update(dt: number) {
    for (const [id, m] of this.on) {
      if (m.jiggle === null && m.squash === null && m.lean === m.to) continue;
      if (m.jiggle !== null && (m.jiggle += dt) >= JIGGLE_MS) m.jiggle = null;
      if (m.squash !== null && (m.squash += dt) >= SQUASH_MS) m.squash = null;
      m.lean = m.to ? Math.min(1, m.lean + dt / LEAN_MS) : Math.max(0, m.lean - dt / LEAN_MS);
      if (m.jiggle === null && m.squash === null && m.lean === 0 && m.to === 0) {
        this.drop(id);
        continue;
      }
      const tall = 1 + (m.jiggle === null ? 0 : jiggleAt(m.jiggle)) + (m.squash === null ? 0 : squashAt(m.squash));
      const wide = 1 / Math.sqrt(tall); // soft, but it keeps its volume
      m.node.scale.set(m.s.x * wide, m.s.y * tall, m.s.z * wide);
      this.r.setFromAxisAngle(m.side, LEAN * smooth(m.lean));
      this.v.copy(m.toCam).multiplyScalar(-FOOT).applyQuaternion(this.r).addScaledVector(m.toCam, FOOT);
      m.node.position.copy(m.p).add(this.v);
      m.node.quaternion.copy(this.r).multiply(m.q);
      m.node.updateMatrixWorld(true);
    }
  }
}
