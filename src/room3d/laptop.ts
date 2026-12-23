// Step 5 (#80), object 13: the sticker-covered laptop on the desk (DESIGN.md, Sticker-covered laptop).
// - Hover, focus or tap on a sticker: it peels up at its near corner, and lies flat again after
// - Click: the laptop turns 9 degrees toward the visitor (250 ms) and opens; closed, it shuts and turns back
// The live screen is the house's own DOM (src/house/LaptopScreen.tsx), laid over the display once the
// camera has arrived. The flat house does the same with rendered frames (src/house/trophies-motion.ts).
import * as THREE from 'three';
import { Curl } from './prints';

export const LAPTOP = 'desk_laptop';
/** The laptop, or one of the stickers on it (they open the same panel). */
export const isLaptop = (id: string | null | undefined) => id === LAPTOP || Boolean(id?.startsWith('sticker_'));
export const TURN_DEG = -9; // square to the room, so its screen is seen straight on
export const OPEN_DEG = -120; // far enough back to look down at the screen, the keyboard under it
const TURN_MS = 250;
const LID_FROM = 120, LID_MS = 560; // the lid starts up while it still turns
export const OPEN_MS = LID_FROM + LID_MS;
const PEEL_MS = 220, PEEL_M = 0.02, PEEL_TURN = 2.5;
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

type Peel = { id: string; mesh: THREE.Mesh; curl: Curl | null; k: number };

export class LaptopMotion {
  private readonly body: THREE.Object3D | undefined;
  private readonly lid: THREE.Object3D | undefined;
  private readonly bodyQ = new THREE.Quaternion();
  private readonly lidQ = new THREE.Quaternion();
  private readonly peels: Peel[] = [];
  private readonly q = new THREE.Quaternion();
  private on: string | null = null;
  private open = false;
  private t = 0;

  constructor(root: THREE.Object3D | undefined) {
    this.body = root?.getObjectByName(LAPTOP);
    this.lid = this.body?.getObjectByName(`${LAPTOP}__lid`);
    if (!this.body || !this.lid) return;
    this.bodyQ.copy(this.body.quaternion);
    this.lidQ.copy(this.lid.quaternion);
    this.lid.traverse((o) => {
      const id = /^desk_laptop__(sticker_.+)$/.exec(o.name)?.[1];
      if (id && (o as THREE.Mesh).isMesh) this.peels.push({ id, mesh: o as THREE.Mesh, curl: null, k: 0 });
    });
  }

  /** The pointer or the focus is on this object now (null: on none of them). */
  hot(id: string | null) {
    this.on = reduced() ? null : id;
    const p = this.peels.find((k) => k.id === this.on);
    if (p && !p.curl) p.curl = new Curl(p.mesh, PEEL_M, PEEL_TURN);
  }

  /** The object whose panel is open (null: none). */
  present(id: string | null) {
    this.open = isLaptop(id);
    if (reduced()) this.t = this.open ? OPEN_MS : 0;
  }

  /** Open as far as it goes: the screen can come on. */
  get ready() {
    return this.open && this.t >= OPEN_MS;
  }

  get busy() {
    return this.t !== (this.open ? OPEN_MS : 0) || this.peels.some((p) => p.k !== (p.id === this.on && !this.open ? 1 : 0));
  }

  update(dt: number) {
    if (!this.body || !this.lid) return;
    this.t = this.open ? Math.min(OPEN_MS, this.t + dt) : Math.max(0, this.t - dt);
    this.body.quaternion.copy(this.bodyQ).premultiply(this.q.setFromAxisAngle(Y, THREE.MathUtils.degToRad(TURN_DEG) * smooth(this.t / TURN_MS)));
    this.lid.quaternion.copy(this.lidQ).multiply(this.q.setFromAxisAngle(X, THREE.MathUtils.degToRad(OPEN_DEG) * smooth((this.t - LID_FROM) / LID_MS)));
    for (const p of this.peels) {
      const to = p.id === this.on && !this.open ? 1 : 0;
      if (p.k === to) continue;
      p.k = to > p.k ? Math.min(to, p.k + dt / PEEL_MS) : Math.max(to, p.k - dt / PEEL_MS);
      p.curl?.bend(smooth(p.k));
    }
  }
}
