// Step 5 (#80), object 18: the room itself (DESIGN.md, "Room (not clickable)"). Small things, mostly rare:
// - The plant's leaves shiver when a toy lands, more the nearer it is
// - The wall sign swings once, when the visitor first arrives; the welcome note flutters on its tape now and then.
//   The sign's name is real text laid over it (the house's DOM), so it moves by the same turn
// - The desk chair turns a little, rarely, and turns back
// Nothing here while something is open, and nothing at all under reduced motion.
// (The lamps and the change of light are look.ts's AgxPass.hold and Room3D.)
import * as THREE from 'three';

const deg = THREE.MathUtils.degToRad;
const NAIL = new THREE.Vector3(1.35, 1.737, -3.475); // between the sign's two hooks
const TAPE = new THREE.Vector3(1.346, 1.44, -3.48); // the note's top edge
const POT = 0.2; // the soil: leaves start here, m
const SHIVER_MS = 900, SWING_MS = 2600, FLUTTER_MS = 1500, CHAIR_MS = 5200;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const between = (a: number, b: number) => a + Math.random() * (b - a);
/** How hard the plant shakes for a landing this far away, m. */
export const shake = (far: number) => THREE.MathUtils.clamp(1.25 - far / 3.2, 0.2, 1);

/** Turns an element of the house's DOM with the thing it lies on: by `a` about a point of the room. */
function turnWith(el: HTMLElement | null, a: number, about: THREE.Vector3, camera: THREE.Camera, view: Element) {
  if (!el) return;
  if (!a) {
    el.style.removeProperty('rotate');
    el.style.removeProperty('translate');
    return;
  }
  const p = about.clone().project(camera), r = view.getBoundingClientRect(), o = (el.offsetParent ?? view).getBoundingClientRect();
  // the middle of the turn, from the element's own corner (its transform starts there)
  const x = r.left - o.left + ((p.x + 1) / 2) * r.width - el.offsetLeft, y = r.top - o.top + ((1 - p.y) / 2) * r.height - el.offsetTop;
  const c = Math.cos(-a), s = Math.sin(-a);
  el.style.rotate = `${-a}rad`;
  el.style.translate = `${x - (c * x - s * y)}px ${y - (s * x + c * y)}px`;
}

type Part = { o: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion };
const part = (o: THREE.Object3D | undefined): Part | null => (o ? { o, p: o.position.clone(), q: o.quaternion.clone() } : null);
const Z = new THREE.Vector3(0, 0, 1);

export class RoomLife {
  private readonly sign: Part | null;
  private readonly note: Part | null;
  private readonly chair: Part | null;
  private leaves: { at: THREE.BufferAttribute; rest: Float32Array; top: number; unit: THREE.Vector3; low: number } | null = null;
  private readonly plantAt = new THREE.Vector3(0.4, 0, -3.17);
  private shiver = { t: Infinity, hard: 0 };
  private swing = 0; // ms into the arrival's swing
  private flutter = Infinity;
  private turn = Infinity;
  private turnBy = 0;
  private nextFlutter = between(9000, 16000);
  private nextTurn = between(24000, 45000);
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private moved = false;

  constructor(private readonly root: THREE.Object3D) {
    this.sign = part(root.getObjectByName('wall_sign'));
    this.note = part(root.getObjectByName('welcome_note'));
    this.chair = part(root.getObjectByName('desk_chair'));
    const plant = root.getObjectByName('plant')?.getObjectByProperty('isMesh', true) as THREE.Mesh | undefined;
    if (plant) {
      // its corners as plain numbers (the file packs them into small ones), so the leaves can bend
      const g = (plant.geometry = plant.geometry.clone()), was = g.getAttribute('position'), rest = new Float32Array(was.count * 3);
      for (let i = 0; i < was.count; i++) rest.set([was.getX(i), was.getY(i), was.getZ(i)], i * 3);
      const at = new THREE.BufferAttribute(rest.slice(), 3).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', at);
      plant.updateWorldMatrix(true, false);
      const box = new THREE.Box3().setFromBufferAttribute(at), unit = plant.getWorldScale(new THREE.Vector3()), floor = plant.getWorldPosition(new THREE.Vector3()).y;
      this.leaves = { at, rest, top: box.max.y, unit, low: (POT - floor) / unit.y };
    }
  }

  /** A toy came down there. */
  landed(toy: string) {
    if (reduced() || !this.leaves) return;
    const at = this.root.getObjectByName(toy)?.getWorldPosition(this.v);
    const hard = shake(at ? Math.hypot(at.x - this.plantAt.x, at.z - this.plantAt.z) : 2.4);
    if (this.shiver.t < SHIVER_MS && this.shiver.hard > hard) return;
    this.shiver = { t: 0, hard };
  }

  /** `idle`: the visitor is looking at the room, nothing is open. */
  update(dt: number, idle: boolean, camera: THREE.Camera, canvas: Element) {
    if (reduced()) return;
    // ---- the leaves: a quick tremble that runs up them and dies away
    const l = this.leaves;
    if (l && this.shiver.t < SHIVER_MS) {
      this.shiver.t += dt;
      const t = Math.min(1, this.shiver.t / SHIVER_MS), k = (1 - t) ** 2 * this.shiver.hard;
      const a = l.at.array as Float32Array;
      for (let i = 0; i < a.length; i += 3) {
        const [x, y, z] = [l.rest[i]!, l.rest[i + 1]!, l.rest[i + 2]!];
        const h = Math.max(0, (y - l.low) / (l.top - l.low));
        if (!h) continue;
        const each = Math.atan2(z, x) * 2; // every leaf in its own time
        a[i] = x + (Math.sin(t * 46 + each) * 0.011 * h * h * k) / l.unit.x;
        a[i + 2] = z + (Math.cos(t * 39 + each * 1.7) * 0.009 * h * h * k) / l.unit.z;
      }
      l.at.needsUpdate = true;
    }
    // ---- the sign, once, as the visitor arrives
    const arriving = this.swing < SWING_MS;
    if (arriving && idle) this.swing += dt;
    const s = Math.min(1, this.swing / SWING_MS), lean = s < 1 ? deg(2) * Math.sin(s * Math.PI * 5) * (1 - s) ** 1.5 : 0;
    // ---- the note, now and then
    if (idle && !arriving) this.nextFlutter -= dt;
    if (idle && this.nextFlutter <= 0) {
      this.nextFlutter = between(22000, 40000);
      this.flutter = 0;
    }
    if (!idle) this.flutter = Infinity;
    this.flutter += dt;
    const f = this.flutter / FLUTTER_MS, wave = f < 1 ? deg(1) * Math.sin(f * Math.PI * 6) * (1 - f) : 0;
    if (lean || wave || this.moved) {
      this.moved = Boolean(lean || wave);
      const turnAbout = (p: Part, a: number, about: THREE.Vector3) => {
        // (the point in the part's own parent)
        const c = p.o.parent!.worldToLocal(this.v.copy(about));
        this.q.setFromAxisAngle(Z, a);
        p.o.position.copy(p.p).sub(c).applyQuaternion(this.q).add(c);
        p.o.quaternion.copy(this.q).multiply(p.q);
      };
      if (this.sign) {
        // the note's tape in the sign's own space must be read with the sign at rest
        this.sign.o.position.copy(this.sign.p);
        this.sign.o.quaternion.copy(this.sign.q);
        this.sign.o.updateMatrixWorld(true);
        if (this.note) turnAbout(this.note, wave, TAPE);
        turnAbout(this.sign, lean, NAIL);
      }
      turnWith(document.querySelector('.house-sign'), lean, NAIL, camera, canvas);
    }
    // ---- the chair, rarely
    if (idle) this.nextTurn -= dt;
    if (idle && this.nextTurn <= 0) {
      this.nextTurn = between(45000, 80000);
      this.turn = 0;
      this.turnBy = deg(between(3, 5)) * (Math.random() < 0.5 ? -1 : 1);
    }
    if (this.chair && this.turn < CHAIR_MS) {
      this.turn += dt;
      const t = Math.min(1, this.turn / CHAIR_MS), ease = (x: number) => x * x * (3 - 2 * x);
      const out = t < 0.3 ? ease(t / 0.3) : t > 0.7 ? ease((1 - t) / 0.3) : 1;
      this.chair.o.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, this.turnBy * out).multiply(this.chair.q);
    }
  }

  /** For the tests: what is about to happen happens now. */
  soon() {
    this.nextFlutter = this.nextTurn = 0;
  }
}
