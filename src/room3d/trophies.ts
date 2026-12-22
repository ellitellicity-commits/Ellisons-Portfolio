// Step 5 (#80), object 11: the trophy shelf (DESIGN.md, Trophy shelf).
// - Hover, focus or tap a trophy: a light sweeps once across its brass; the medal swings on its stand,
//   the ThunderHacks II bolt rocks once on its block. On the shelf itself the light runs along all four
// - Click: the trophy lifts 1 cm and turns 15 degrees toward the visitor, and is set back down on close;
//   the shelf gives a little each time it is let go of or takes the weight again, and springs back
// The parts are their own Blender objects, the trophies children of the shelf. The flat house does the
// same with rendered frames (src/house/trophies-motion.ts).
import * as THREE from 'three';
import { sweepOverlay } from './toybox';

export const TROPHIES = ['trophy_1_cup', 'trophy_2_bolt', 'trophy_3_plaque', 'trophy_4_medal'];
const GLINT_MS = 520;
const RUN_MS = 110; // the shelf: from one trophy to the next
const LIFT_M = 0.01;
const TURN = THREE.MathUtils.degToRad(-15); // the visitor stands to their left
const LIFT_MS = 300;
const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, 1);
/** A push that dies away: `amp` at first, `period` ms a swing, gone after `ms`. */
type Sway = { amp: number; period: number; decay: number; ms: number };
const MEDAL: Sway = { amp: THREE.MathUtils.degToRad(11), period: 640, decay: 520, ms: 2200 };
const BOLT: Sway = { amp: THREE.MathUtils.degToRad(5), period: 420, decay: 230, ms: 1000 };
const DIP: Sway = { amp: 0.004, period: 260, decay: 110, ms: 520 };
const sway = (s: Sway, t: number) => (t >= s.ms ? 0 : s.amp * Math.sin((t / s.period) * 2 * Math.PI) * Math.exp(-t / s.decay) * Math.min(1, (s.ms - t) / 200));
const ease = (t: number) => 1 - (1 - t) ** 3;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A part that sways about a point of its own: how far through it is (null: at rest). */
type Hung = { node: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; pivot: THREE.Vector3; how: Sway; t: number | null };
type Trophy = { id: string; node: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; up: number; hung: Hung | null; glints: ReturnType<typeof sweepOverlay>[]; glint: number | null };

export class TrophyMotions {
  private readonly shelf: { node: THREE.Object3D; y: number } | null;
  private readonly trophies: Trophy[] = [];
  private on: string | null = null;
  private open: string | null = null;
  private dip: number | null = null;
  private readonly v = new THREE.Vector3();
  private readonly r = new THREE.Quaternion();

  constructor(group: THREE.Object3D | undefined) {
    const shelf = group?.getObjectByName('trophy_shelf');
    this.shelf = shelf ? { node: shelf, y: shelf.position.y } : null;
    for (const id of TROPHIES) {
      const node = shelf?.getObjectByName(id);
      if (!node) continue;
      const glints: Trophy['glints'] = [];
      const meshes: THREE.Mesh[] = [];
      node.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh)));
      for (const m of meshes) glints.push(sweepOverlay(m, 'brass', node));
      this.trophies.push({
        id, node, p: node.position.clone(), q: node.quaternion.clone(), up: 0, glints, glint: null,
        // the medal hangs from the top of its ribbon; the bolt stands on its foot
        hung: hang(node, `${id}__medal`, 'top', MEDAL) ?? hang(node, `${id}__bolt`, 'foot', BOLT),
      });
    }
  }

  /** The pointer or the focus is on this object now (null: on none of them). */
  hot(id: string | null) {
    const was = this.on;
    this.on = id === 'trophy_shelf' || TROPHIES.includes(id ?? '') ? id : null;
    if (!this.on || this.on === was || reduced()) return;
    this.trophies.forEach((t, i) => {
      if (this.on === 'trophy_shelf') t.glint = -i * RUN_MS;
      else if (t.id === this.on) {
        t.glint = 0;
        if (t.hung) t.hung.t = 0;
      }
    });
  }

  /** The trophy whose panel is open (null: none). */
  present(id: string | null) {
    const open = TROPHIES.includes(id ?? '') ? id : null;
    if (open === this.open) return;
    this.open = open;
    if (reduced()) for (const t of this.trophies) t.up = t.id === open ? 1 : 0;
    else if (open) this.dip = 0;
    // (set back down, the shelf gives as the trophy lands: update)
  }

  get busy() {
    return this.dip !== null || this.trophies.some((t) => t.glint !== null || t.hung?.t != null || t.up !== (t.id === this.open ? 1 : 0));
  }

  update(dt: number) {
    if (!this.shelf) return;
    if (this.dip !== null && (this.dip += dt) >= DIP.ms) this.dip = null;
    for (const t of this.trophies) {
      const to = t.id === this.open ? 1 : 0;
      if (t.up !== to) {
        t.up = to ? Math.min(1, t.up + dt / LIFT_MS) : Math.max(0, t.up - dt / LIFT_MS);
        if (!t.up) this.dip = 0;
      }
      // lifted, it slows into place; let down, it settles onto the board
      const k = ease(t.up);
      t.node.position.copy(t.p).addScaledVector(UP, LIFT_M * k);
      t.node.quaternion.copy(this.r.setFromAxisAngle(UP, TURN * k)).multiply(t.q);
      if (t.glint !== null) {
        t.glint += dt;
        const f = t.glint / GLINT_MS;
        for (const g of t.glints) {
          g.overlay.visible = f > 0 && f < 1;
          g.uniforms.uPos.value = -0.15 + 1.3 * f;
        }
        if (f >= 1) t.glint = null;
      }
      const h = t.hung;
      if (h && h.t !== null) {
        h.t += dt;
        this.r.setFromAxisAngle(FRONT, sway(h.how, h.t));
        h.node.position.copy(this.v.copy(h.p).sub(h.pivot).applyQuaternion(this.r).add(h.pivot));
        h.node.quaternion.copy(this.r).multiply(h.q);
        if (h.t >= h.how.ms) h.t = null;
      }
    }
    this.shelf.node.position.y = this.shelf.y - (this.dip === null ? 0 : sway(DIP, this.dip));
  }
}

/** A part that sways, hung from its top or standing on its foot (the point is in the trophy's own space). */
function hang(trophy: THREE.Object3D, name: string, from: 'top' | 'foot', how: Sway): Hung | null {
  const node = trophy.getObjectByName(name);
  if (!node) return null;
  trophy.updateWorldMatrix(true, true);
  const back = trophy.matrixWorld.clone().invert(), box = new THREE.Box3();
  node.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.userData.pfSweep) return;
    m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox!.clone().applyMatrix4(back.clone().multiply(m.matrixWorld)));
  });
  const c = box.getCenter(new THREE.Vector3());
  return { node, p: node.position.clone(), q: node.quaternion.clone(), pivot: new THREE.Vector3(c.x, from === 'top' ? box.max.y : box.min.y, c.z), how, t: null };
}
