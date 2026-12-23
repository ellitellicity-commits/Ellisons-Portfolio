// What a visitor holds in the 3D room (#100): opened, a toy comes up off the rug and is held beside its popup's words, the
// room behind it out of focus (look.ts, AgxPass.render); closed, it goes back down to where it lay. What is held is its
// fine twin, made to be looked at closely, so the one with a body stays exactly as the physics left it. The flasks
// (flask-talk.ts) and the blocks (block-show.ts) say where they are held and what they do there.
import * as THREE from 'three';
import { FLY_MS } from '../house/flask-pose';

const NEAR = 0.4; // held this much nearer and smaller than life: the same in the view, and no furniture cuts into it
export const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), AHEAD = new THREE.Vector3(0, 0, -1);
/** Seen a little from above and turned to its page at the right, degrees; `front`: which way its own front faces. */
export const facing = (down: number, right: number, front = 0) =>
  new THREE.Quaternion().setFromAxisAngle(Y, THREE.MathUtils.degToRad(right)).multiply(new THREE.Quaternion().setFromAxisAngle(X, THREE.MathUtils.degToRad(down))).multiply(new THREE.Quaternion().setFromAxisAngle(Y, THREE.MathUtils.degToRad(front)));

/** Where it is held: the point `anchor` of the toy (its own space, m) at x, y on the screen, `px` to a metre
 *  of its own (a toy may be larger in the room: the blocks are, by half). */
export type Place = { x: number; y: number; px: number; anchor: THREE.Vector3; pose: THREE.Quaternion };
/** What it does there, about its anchor: a hop (m up), a turn on top of its pose, taller (+) or flatter (-). */
export type Act = { up?: number; turn?: THREE.Quaternion; tall?: number };
export type InHand = { id: string; copy: THREE.Group; body: THREE.Object3D; real: THREE.Object3D; lies: boolean };

export abstract class Held {
  private want: string | null = null;
  protected held: InHand | null = null;
  private t = 0; // ms into coming up
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  protected readonly bodies = new Map<string, THREE.Object3D>();

  constructor(private readonly toys: THREE.Object3D | undefined, fine: THREE.Object3D | undefined, private readonly scene: THREE.Object3D) {
    for (const o of [...(fine?.children ?? [])]) {
      o.removeFromParent();
      if (o.name.startsWith('fine_')) this.bodies.set(o.name.slice(5), o);
      else this.spare(o);
    }
  }
  /** A part of the file that is not a toy's own (the flasks' faces). */
  protected spare(_: THREE.Object3D) {}
  protected abstract place(id: string): Place;
  /** Its own moves, once a frame; `k`: how far up it is, 0 .. 1. */
  protected abstract act(h: InHand, dt: number, k: number): Act;

  /** The toy whose popup is open (null: none). */
  present(id: string | null) {
    this.want = id && this.bodies.has(id) ? id : null;
  }

  /** Lamps of its own, for what is glossy: the room's light is baked, so nothing would show in it. What is held up is
   *  drawn alone (look.ts, AgxPass.render): they light nothing else. */
  protected lamps(h: InHand, at: readonly (readonly [x: number, y: number, z: number, power: number])[]) {
    for (const [x, y, z, power] of at) {
      const lamp = new THREE.PointLight(0xfff1e0, power, 0, 0);
      lamp.position.set(x, y, z);
      h.copy.add(lamp);
    }
  }
  /** It has just been taken up. */
  protected taken(_: InHand) {}

  private take(id: string) {
    const real = this.toys?.getObjectByName(id), body = this.bodies.get(id);
    if (!real || !body) return;
    const copy = new THREE.Group();
    body.position.copy(this.place(id).anchor).negate();
    copy.add(body);
    this.scene.add(copy);
    this.held = { id, copy, body, real, lies: real.visible };
    this.taken(this.held);
    this.t = 0;
  }
  private leave() {
    const h = this.held!;
    h.copy.removeFromParent();
    if (h.lies) h.real.visible = true;
    this.held = null;
  }

  /** What is held up now, and how far. */
  get up() {
    return this.held && { front: this.held.copy, k: smooth(this.t / FLY_MS) };
  }

  update(dt: number, camera: THREE.PerspectiveCamera, canvas: Element) {
    if (this.held && this.held.id !== this.want && this.t === 0) this.leave();
    if (!this.held && this.want) this.take(this.want);
    const h = this.held;
    if (!h) return;
    const up = h.id === this.want;
    this.t = reduced() ? (up ? FLY_MS : 0) : up ? Math.min(FLY_MS, this.t + dt) : Math.max(0, this.t - dt * 1.4);
    if (h.lies) h.real.visible = this.t === 0;
    const k = smooth(this.t / FLY_MS), { up: hop = 0, turn, tall = 1 } = this.act(h, dt, k), at = this.place(h.id);

    // ---- from where it lies to where it is held: in the same place as its picture on the flat house's screen
    h.real.updateWorldMatrix(true, false);
    h.real.matrixWorld.decompose(this.p, this.q, this.s);
    camera.updateWorldMatrix(true, false);
    const view = canvas.getBoundingClientRect(), px = at.px / this.s.x; // (to a metre of the room)
    const d = view.height / (2 * px * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const seen = new THREE.Vector3((at.x - view.left - view.width / 2) / px, (view.top + view.height / 2 - at.y) / px + hop * this.s.y, -d).multiplyScalar(NEAR);
    // (it faces the eye, not the way the camera looks: held at the side, it would be seen askew)
    const b = seen.clone().applyMatrix4(camera.matrixWorld);
    const bq = camera.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromUnitVectors(AHEAD, seen.normalize()));
    if (turn) bq.multiply(turn);
    bq.multiply(at.pose);
    const a = h.lies ? at.anchor.clone().multiply(this.s).applyQuaternion(this.q).add(this.p) : b;
    h.copy.position.copy(a).lerp(b, k);
    h.copy.position.y += Math.sin(k * Math.PI) * 0.05;
    h.copy.quaternion.copy(h.lies ? this.q : bq).slerp(bq, k);
    const size = h.lies ? 1 + (NEAR - 1) * k : NEAR * Math.max(0.001, k), wide = 1 / Math.sqrt(tall); // (out of the shut box it just grows)
    h.copy.scale.set(this.s.x * size * wide, this.s.y * size * tall, this.s.z * size * wide);
  }
}

/** The room out of focus behind something that is a picture in both views (the desk's papers). */
export class Haze {
  private t = 0;
  private on = false;
  private readonly front = new THREE.Group(); // (nothing: the picture lies over the canvas)
  constructor(scene: THREE.Object3D) {
    scene.add(this.front);
  }
  present(on: boolean) {
    this.on = on;
  }
  update(dt: number) {
    this.t = reduced() ? (this.on ? FLY_MS : 0) : Math.min(FLY_MS, Math.max(0, this.t + (this.on ? dt : -dt)));
  }
  get up() {
    return this.t > 0 ? { front: this.front, k: smooth(this.t / FLY_MS) } : null;
  }
}
