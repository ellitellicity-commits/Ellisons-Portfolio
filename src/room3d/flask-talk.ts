// Step 5 (#80), object 3, part 2: the talking flasks (#100; owner, 2026-12-22: "The Flasks actually TALK"). Opened, the
// real one comes up off the rug to the visitor and is held where its popup's words are (src/house/FlaskPopup.tsx, which
// moves its face through flask-pose.ts); closed, it goes back down to where it lay. What is held is its fine
// twin, made to be looked at closely (art/scripts/export_flasks.py), so the one with a body stays exactly as the
// physics left it.
import * as THREE from 'three';
import { BASE, flask, FLASK_FACES, FLY_MS, heldFlask, isFlask, VIEW_M, type FlaskId } from '../house/flask-pose';

const NEAR = 0.4; // held this much nearer and smaller than life: the same in the view, and no furniture cuts into it
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** As its pictures are taken (render_flask_frames.py): a little from above, turned a touch to its page. */
const POSE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(9)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(5)));

export class FlaskTalk {
  private readonly parts: THREE.Object3D[] = [];
  private readonly bodies = new Map<string, THREE.Object3D>();
  private want: FlaskId | null = null;
  private held: { id: FlaskId; copy: THREE.Object3D; real: THREE.Object3D; lies: boolean } | null = null;
  private t = 0; // ms into coming up
  private clock = 0;
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();

  constructor(private readonly toys: THREE.Object3D | undefined, fine: THREE.Object3D | undefined, private readonly scene: THREE.Object3D) {
    for (const o of [...(fine?.children ?? [])]) {
      o.removeFromParent();
      if (o.name.startsWith('fine_')) this.bodies.set(o.name.slice(5), o);
      else this.parts.push(o);
    }
  }

  /** The flask whose popup is open (null: none). */
  present(id: string | null) {
    this.want = isFlask(id) ? id : null;
  }

  private take(id: FlaskId) {
    const real = this.toys?.getObjectByName(id), body = this.bodies.get(id);
    if (!real || !body) return;
    const lies = real.visible, copy = new THREE.Group();
    copy.add(body);
    for (const p of this.parts) copy.add(p);
    this.scene.add(copy);
    this.held = { id, copy, real, lies };
    this.t = 0;
  }
  private leave() {
    const h = this.held!;
    for (const p of this.parts) p.removeFromParent();
    h.copy.removeFromParent();
    if (h.lies) h.real.visible = true;
    this.held = null;
  }

  /** What is held up now, and how far: the room behind it goes out of focus (look.ts, AgxPass.render). */
  get up() {
    return this.held && { front: this.held.copy, k: smooth(this.t / FLY_MS) };
  }

  update(dt: number, camera: THREE.PerspectiveCamera, canvas: Element) {
    if (this.held && this.held.id !== this.want && this.t === 0) this.leave();
    if (!this.held && this.want) this.take(this.want);
    const h = this.held;
    if (!h) return;
    this.clock += dt;
    const up = h.id === this.want;
    this.t = reduced() ? (up ? FLY_MS : 0) : up ? Math.min(FLY_MS, this.t + dt) : Math.max(0, this.t - dt * 1.4);
    if (h.lies) h.real.visible = this.t === 0;
    const k = smooth(this.t / FLY_MS);

    // ---- its face
    const [eyes, mouth] = FLASK_FACES[flask.face];
    for (const p of this.parts) p.visible = [eyes, mouth].includes(p.name.replace('face_', ''));
    const own = h.copy.getObjectByName(`${h.id}__eyes_fine`);
    if (own) own.visible = eyes === 'eyes';

    // ---- where it lies, and where it is held: as its picture is on the flat house's screen
    h.real.updateWorldMatrix(true, false);
    h.real.matrixWorld.decompose(this.p, this.q, this.s);
    camera.updateWorldMatrix(true, false);
    const view = canvas.getBoundingClientRect(), r = heldFlask(innerWidth, innerHeight), px = r.height / VIEW_M;
    const d = view.height / (2 * px * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const b = new THREE.Vector3((r.left + r.width / 2 - view.left - view.width / 2) / px, (view.top + view.height / 2 - r.top - r.height * BASE) / px, -d).multiplyScalar(NEAR).applyMatrix4(camera.matrixWorld);
    const bq = camera.getWorldQuaternion(new THREE.Quaternion()).multiply(POSE);
    h.copy.position.copy(h.lies ? this.p : b).lerp(b, k);
    h.copy.position.y += Math.sin(k * Math.PI) * 0.05;
    h.copy.quaternion.copy(h.lies ? this.q : bq).slerp(bq, k);
    // ---- it bounces as it talks; asleep it breathes
    const ms = flask.asleep ? 3200 : h.id === 'flask_ra' ? 900 : 420, by = flask.asleep ? -0.022 : flask.talking ? 0.018 : 0;
    const tall = reduced() ? 1 : 1 + by * k * (0.5 - 0.5 * Math.cos((this.clock / ms) * Math.PI * 2)), wide = 1 / Math.sqrt(tall);
    const size = h.lies ? 1 + (NEAR - 1) * k : NEAR * Math.max(0.001, k); // (out of the shut box it just grows)
    h.copy.scale.set(this.s.x * size * wide, this.s.y * size * tall, this.s.z * size * wide);
  }
}
