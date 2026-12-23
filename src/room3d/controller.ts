// Step 5 (#80), object 4: what the controller does (DESIGN.md, Controller).
// - Hover or tap: its status light blinks twice and stays lit, and both sticks lean toward the
//   pointer (12 degrees at most) and follow it; they ease back when it leaves. (The short shake at the
//   start is landings.ts's, the same as on landing)
// - Keyboard focus: there is no pointer to follow, so the sticks make one small circle
// - Click: the nearest face button presses in
// The moving parts are their own Blender objects with their origin on the pivot. The flat house does the
// same with held frames (src/house/controller-motion.ts).
import * as THREE from 'three';

export const LEAN = THREE.MathUtils.degToRad(12);
const REACH = 0.06; // m: the pointer this far from a stick leans it all the way
const FOLLOW_MS = 55; // how fast a stick follows
const BACK_MS = 80; // and eases back (all but still after 250 ms)
const CIRCLE_MS = 640;
const BLINK = [120, 240]; // lit, dark until here, then lit for good
export const LIT = 45; // x the trace its material glows with at rest (more, and the amber washes out to white)
export const PRESS_M = 0.004;
const PRESS = [60, 200, 320]; // down, held until, up again (ms)
const UP = new THREE.Vector3(0, 1, 0);

type Stick = { node: THREE.Object3D; q: THREE.Quaternion; /** its lean now, in the room: x, z, up to 1 long */ at: THREE.Vector2 };

export class ControllerMotions {
  private readonly body: THREE.Object3D | null;
  private readonly sticks: Stick[] = [];
  private readonly button: { node: THREE.Object3D; p: THREE.Vector3; down: THREE.Vector3 } | null = null;
  private light: THREE.MeshStandardMaterial | null = null;
  private hovered = false;
  private keys = false;
  private open = false;
  /** where the pointer meets the controller's height in the room */
  private readonly target = new THREE.Vector3();
  private aimed = false;
  private circle: number | null = null;
  private blink = 0;
  private press: number | null = null;
  private readonly v = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly r = new THREE.Quaternion();

  constructor(group: THREE.Object3D | undefined) {
    this.body = group?.getObjectByName('controller') ?? null;
    for (const side of ['L', 'R']) {
      const node = this.body?.getObjectByName(`controller__stick_${side}`);
      if (node) this.sticks.push({ node, q: node.quaternion.clone(), at: new THREE.Vector2() });
    }
    const b = this.body?.getObjectByName('controller__button_south');
    if (b) this.button = { node: b, p: b.position.clone(), down: UP.clone().applyQuaternion(b.quaternion).multiplyScalar(-PRESS_M) };
    this.body?.getObjectByName('controller__light')?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) this.light = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
    });
  }

  /** The pointer or the focus is on this toy now (null: on none of them). */
  hot(id: string | null) {
    const on = id === 'controller' && Boolean(this.body);
    if (on === this.hovered) return;
    this.hovered = on;
    this.blink = 0;
    this.aimed = false;
    if (!on) this.circle = null;
  }

  /** The keyboard's focus is on this toy now (null: on none of them). */
  lean(id: string | null) {
    const on = id === 'controller' && Boolean(this.body);
    if (on === this.keys) return;
    this.keys = on;
    this.circle = on ? 0 : null;
  }

  /** The toy whose panel is open (null: none). */
  present(id: string | null, still = false) {
    const on = id === 'controller';
    if (on === this.open) return;
    this.open = on;
    if (on && !still && this.button) this.press = 0;
  }

  /** It follows the pointer now: tell it where that is (`aim`). */
  get following() {
    return this.hovered && !this.keys;
  }

  aim(ray: THREE.Ray) {
    if (!this.body) return;
    this.body.getWorldPosition(this.v);
    const t = (this.v.y + 0.06 - ray.origin.y) / ray.direction.y;
    // (a pointer above the horizon never meets the rug: far off that way)
    ray.at(t > 0 && t < 20 ? t : 20, this.target);
    this.aimed = true;
  }

  get busy() {
    return this.hovered || this.circle !== null || this.press !== null || this.sticks.some((s) => s.at.x !== 0 || s.at.y !== 0);
  }

  update(dt: number) {
    this.blink += dt;
    if (this.light) this.light.emissiveIntensity = this.hovered && (this.blink < BLINK[0]! || this.blink >= BLINK[1]!) ? LIT : 1;
    if (this.circle !== null && (this.circle += dt) >= CIRCLE_MS) this.circle = null;
    const k = 1 - Math.exp(-dt / (this.hovered ? FOLLOW_MS : BACK_MS));
    for (const s of this.sticks) {
      let x = 0, z = 0;
      if (this.circle !== null) {
        const a = (this.circle / CIRCLE_MS) * Math.PI * 2;
        [x, z] = [Math.sin(a) * 0.9, Math.cos(a) * 0.9];
      } else if (this.following && this.aimed) {
        s.node.getWorldPosition(this.v);
        [x, z] = [(this.target.x - this.v.x) / REACH, (this.target.z - this.v.z) / REACH];
        const far = Math.hypot(x, z);
        if (far > 1) [x, z] = [x / far, z / far];
      }
      s.at.x += (x - s.at.x) * k;
      s.at.y += (z - s.at.y) * k;
      if (!x && !z && s.at.length() < 0.004) s.at.set(0, 0);
      this.pose(s);
    }
    const b = this.button;
    if (b && this.press !== null) {
      this.press += dt;
      const [down, held, up] = PRESS as [number, number, number];
      const t = this.press;
      const d = t < down ? t / down : t < held ? 1 : Math.max(0, 1 - (t - held) / (up - held));
      b.node.position.copy(b.p).addScaledVector(b.down, d);
      if (t >= up) this.press = null;
    }
  }

  private pose(s: Stick) {
    const far = s.at.length();
    if (!far) return void s.node.quaternion.copy(s.q);
    // tipped toward (x, z) in the room: turned about the level line across that way, in the body's frame
    this.v.set(s.at.y / far, 0, -s.at.x / far).applyQuaternion(this.body!.getWorldQuaternion(this.q).invert());
    s.node.quaternion.copy(this.r.setFromAxisAngle(this.v, LEAN * far)).multiply(s.q);
  }

  /** As it was made, now (put away). */
  reset() {
    this.hovered = this.keys = this.open = this.aimed = false;
    this.circle = this.press = null;
    for (const s of this.sticks) {
      s.at.set(0, 0);
      this.pose(s);
    }
    this.button?.node.position.copy(this.button.p);
    if (this.light) this.light.emissiveIntensity = 1;
  }
}
