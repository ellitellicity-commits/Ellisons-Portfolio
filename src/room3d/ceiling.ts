// The ceiling light and its switch by the front door (owner, 2026-12-23, #101): with the curtains drawn by day the room
// is shady, and whoever finds it too dark turns this on. The two red lamps stay as they are.
// Both are art/scripts/build_ceiling_light.py's; the light it gives is baked on its own (bake_lightmaps.py --ceiling)
// and added to the room's (look.ts, U.lamp).
import * as THREE from 'three';

/** Their glow is this file's, not the mood's. */
export const LAMP_MATERIALS = ['MAT_ceiling_face', 'MAT_switch_led'];
const ON_MS = 260, OFF_MS = 180;
const FACE = 7; // how bright its face is (well past white, as a lamp is)
const TILT = 0.085; // the rocker, either way, rad
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class CeilingLight {
  private readonly face: THREE.MeshStandardMaterial | null;
  private readonly led: THREE.MeshStandardMaterial | null;
  private readonly rocker: THREE.Object3D | null;
  private to = 0;
  private t = 0; // 0: off .. 1: on

  /** `light`: tells the room how far it is on, 0 .. 1. */
  constructor(root: THREE.Object3D, private readonly light: (k: number) => void) {
    const mat = (name: string) => ((root.getObjectByName(name) as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined) ?? null;
    this.face = mat('ceiling_light__face');
    this.led = mat('light_switch__led');
    this.rocker = root.getObjectByName('light_switch__rocker') ?? null;
    this.show();
  }

  /** The switch, pressed. `lit`: the light follows it, once its maps are here. */
  press(on: boolean) {
    if (this.rocker) this.rocker.rotation.z = on ? TILT : -TILT;
  }

  /** `now`: it is so already (the room is only just arriving). */
  set(on: boolean, now = false) {
    this.press(on);
    this.to = on ? 1 : 0;
    if (now || reduced()) {
      this.t = this.to;
      this.show();
    }
  }

  update(dt: number) {
    if (this.t === this.to) return;
    this.t = this.to > this.t ? Math.min(1, this.t + dt / ON_MS) : Math.max(0, this.t - dt / OFF_MS);
    this.show();
  }

  private show() {
    const k = this.t * this.t * (3 - 2 * this.t);
    if (this.face) this.face.emissiveIntensity = FACE * k;
    if (this.led) this.led.emissiveIntensity = 1.6 * (1 - k); // a small amber light shows where the switch is
    this.light(k);
  }

  /** How far it is on, 0 .. 1. */
  get on() {
    return this.t;
  }
}
