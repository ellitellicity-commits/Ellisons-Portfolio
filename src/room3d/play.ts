// Step 5 (#80), object 7: drag, throw and drop in the box (DESIGN.md, Interaction: "Drag (spilled
// toys only)", "Put back"). While a toy is in the hand, or any toy still moves after it, every toy
// out of the box has a real body, so a thrown toy knocks the others; once all lie still the bodies
// go, and the toys stay where they stopped.
//
// - Held: the toy follows the pointer by its speed, not by jumps, so it shoves what is in its way
//   (the pile, other toys) and never goes through the furniture. It hangs just over the floor, swings
//   a little into its movement, and climbs the box's front to come in over the rim.
// - Thrown: it leaves with the hand's own speed (at most 3 m/s) and a little lift. Each toy keeps its
//   own feel: the blocks tumble, the Golazo26 cube rolls on like a ball, the flasks right themselves
//   like weighted toys, the controller clatters, the prints slide flat as one stack.
// - In the box: let go over the opening, or a throw that lands in it, and it is put away.
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { letGo, setGroups, TOY, TOY_FREE } from './bodies';
import type { Pusher } from './pile';
import type { BoxInside } from './carry';

type R = typeof RAPIER;
type World = RAPIER.World;

/** What a toy is made of, as the spill made it (spill.ts, parts). */
export type ToyParts = {
  node: THREE.Object3D;
  rest: { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 };
  colliders: RAPIER.ColliderDesc[];
  /** its colliders' corners and hull points, in its own frame */
  pts: THREE.Vector3[];
  parentInv: THREE.Matrix4;
};

export type Box = BoxInside;

type Kind = 'block' | 'roller' | 'flask' | 'controller' | 'prints';
type Toy = {
  id: string;
  kind: Kind;
  parts: ToyParts;
  body: RAPIER.RigidBody;
  com: THREE.Vector3; // its centre of mass, in its own frame
  r: number; // how far it reaches from there
  low: number; // its centre of mass above its base, standing (m)
  state: 'still' | 'held' | 'free';
  t: number; // ms since it was let go or knocked
  quiet: number;
  touches: number;
  last: THREE.Vector3;
  from: { p: THREE.Vector3; q: THREE.Quaternion }; // where it lay when its body was made
  rolling: boolean;
};

const MAX_THROW = 3; // m/s (DESIGN.md)
const HOLD_GAP = 0.012; // it hangs this far over the rug: low enough to push the pile aside
const FREE_MS = 130; // picked up, it slips free of the toys it lies against or under (the prints lie under a block)
const QUIET_MS = 260;
const CAP_MS = 3000; // everything settles in 3 s
const UP = new THREE.Vector3(0, 1, 0);

const kindOf = (id: string): Kind =>
  id === 'block_golazo26' ? 'roller' : id.startsWith('block_') ? 'block' : id.startsWith('flask_') ? 'flask' : id === 'controller' ? 'controller' : 'prints';

export class Play {
  private readonly toys = new Map<string, Toy>();
  private held: Toy | null = null;
  private readonly target = new THREE.Vector3();
  private heldYaw = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();
  private readonly v = new THREE.Vector3();
  private readonly w = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  /** the held toy is over the box's opening: let go now, it drops in */
  over = false;

  constructor(
    private readonly rapier: R,
    private readonly world: World,
    private readonly box: Box,
    /** how far the hand may take a toy, and the rug's top */
    private readonly area: { x0: number; x1: number; z0: number; z1: number; y: number },
    private readonly on: {
      /** it touched something (1 the first time, 2 after) */
      land?: (id: string, n: number) => void;
      /** it lay still and something moved it */
      knocked?: (id: string) => void;
      /** it lies still; `moved`: not where it lay before */
      rested?: (id: string, moved: boolean, faceDown: boolean) => void;
      /** it is in the box: its body is gone, the box takes it from here */
      boxed?: (id: string) => void;
    } = {},
  ) {}

  get active() {
    if (this.held) return true;
    for (const t of this.toys.values()) if (t.state !== 'still') return true;
    return false;
  }
  has(id: string) {
    return this.toys.has(id);
  }
  holding(id?: string) {
    return Boolean(this.held && (!id || this.held.id === id));
  }

  /** The toys that can reach the pile now. */
  pushers(): Pusher[] {
    const out: Pusher[] = [];
    for (const t of this.toys.values()) {
      if (t.state === 'still') continue;
      const c = t.body.worldCom(), v = t.body.linvel();
      out.push({ p: new THREE.Vector3(c.x, c.y, c.z), v: new THREE.Vector3(v.x, v.y, v.z), r: t.r });
    }
    return out;
  }

  /** Test builds' probes. */
  report() {
    return [...this.toys.values()].map((t) => {
      const c = t.body.worldCom(), v = t.body.linvel();
      return { id: t.id, state: t.state, p: [c.x, c.y, c.z], speed: Math.hypot(v.x, v.y, v.z) };
    });
  }

  /** A body for this toy where it lies now, asleep until something touches it. */
  add(id: string, parts: ToyParts) {
    if (this.toys.has(id)) return;
    const kind = kindOf(id);
    parts.node.updateWorldMatrix(true, false);
    const p = new THREE.Vector3(), q = new THREE.Quaternion();
    parts.node.matrixWorld.decompose(p, q, this.v);
    const d = this.rapier.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setCcdEnabled(true).setSleeping(true);
    // paper lies flat: the stack only ever turns about the vertical
    if (kind === 'prints') d.enabledRotations(false, true, false);
    this.damp(d, kind);
    const body = this.world.createRigidBody(d);
    for (const c of parts.colliders) this.world.createCollider(c, body).setCollisionGroups(TOY);
    const lc = body.localCom();
    const com = new THREE.Vector3(lc.x, lc.y, lc.z);
    const r = Math.max(...parts.pts.map((pt) => pt.distanceTo(com)));
    const lowest = Math.min(...parts.pts.map((pt) => this.w.copy(pt).applyQuaternion(parts.rest.q).y));
    this.toys.set(id, {
      id, kind, parts, body, com, r,
      low: this.w.copy(com).applyQuaternion(parts.rest.q).y - lowest,
      state: 'still', t: 0, quiet: 0, touches: 0, last: new THREE.Vector3(), from: { p, q }, rolling: false,
    });
  }

  private damp(b: RAPIER.RigidBody | RAPIER.RigidBodyDesc, kind: Kind) {
    b.setLinearDamping(kind === 'prints' ? 2.2 : kind === 'flask' ? 0.6 : kind === 'roller' ? 0.25 : 0.3);
    b.setAngularDamping(kind === 'prints' ? 4 : kind === 'flask' ? 1.6 : kind === 'roller' ? 0.2 : 0.5);
  }

  /** The hand takes a toy (its body must be here: `add`). */
  grab(id: string) {
    const t = this.toys.get(id);
    if (!t || this.held) return false;
    this.held = t;
    this.over = false;
    t.state = 'held';
    t.rolling = false;
    t.touches = 0;
    const c = t.body.worldCom();
    this.target.set(c.x, c.y, c.z);
    // carried upright, facing as it faces now
    const r = t.body.rotation();
    this.q.set(r.x, r.y, r.z, r.w);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.q);
    const upRest = new THREE.Vector3(0, 1, 0).applyQuaternion(t.parts.rest.q);
    this.heldYaw.setFromUnitVectors(up, upRest).multiply(this.q);
    t.t = 0;
    this.solid(t, false);
    t.body.setGravityScale(0, true);
    t.body.setLinearDamping(0);
    t.body.setAngularDamping(0);
    return true;
  }

  /** Solid to the other toys, or not yet (to everything else it always is). */
  private solid(t: Toy, on: boolean) {
    setGroups(t.body, on ? TOY : TOY_FREE);
  }

  /** The pointer's ray, in the world: where the hand goes. `boxOpen`: the lid is up. */
  reach(origin: THREE.Vector3, dir: THREE.Vector3, boxOpen: boolean) {
    const t = this.held;
    if (!t) return false;
    const at = (y: number, out: THREE.Vector3) => {
      const k = dir.y < -1e-3 ? (y - origin.y) / dir.y : 50;
      return out.copy(origin).addScaledVector(dir, Math.min(50, Math.max(0, k)));
    };
    const b = this.box;
    const toBox = (p: THREE.Vector3) => p.clone().sub(b.at).applyQuaternion(this.q.copy(b.q).invert());
    const rise = b.rimY + t.low + 0.05;
    this.over = false;
    if (boxOpen) {
      // the pointer is on the opening itself
      const h = toBox(at(b.rimY, this.v));
      if (Math.abs(h.x) < b.halfX + 0.03 && Math.abs(h.z) < b.halfZ + 0.05) {
        this.over = true;
        h.x = THREE.MathUtils.clamp(h.x, -Math.max(0, b.halfX - t.r), Math.max(0, b.halfX - t.r));
        h.z = THREE.MathUtils.clamp(h.z, -Math.max(0, b.halfZ - t.r), Math.max(0, b.halfZ - t.r));
        this.target.copy(h.applyQuaternion(b.q).add(b.at)).setY(rise);
        return true;
      }
    }
    // low over the floor; on the box, or on what it hides, up along its front
    const low = this.area.y + HOLD_GAP + t.low;
    at(low, this.target);
    const g = toBox(this.target);
    const front = b.halfZ + 0.035 + t.r;
    if (Math.abs(g.x) < b.halfX + 0.035 + t.r * 0.7 && g.z < front) {
      // where the ray meets the box's front, held off by the toy's own size
      const o = toBox(origin), d = dir.clone().applyQuaternion(this.q.copy(b.q).invert());
      const k = Math.abs(d.z) > 1e-4 ? (front - o.z) / d.z : 0;
      g.copy(o).addScaledVector(d, Math.max(0, k)).setZ(front);
      this.target.copy(g.applyQuaternion(b.q).add(b.at));
      this.target.y = THREE.MathUtils.clamp(this.target.y, low, rise);
    }
    const pad = Math.min(0.12, t.r);
    this.target.x = THREE.MathUtils.clamp(this.target.x, this.area.x0 + pad, this.area.x1 - pad);
    this.target.z = THREE.MathUtils.clamp(this.target.z, this.area.z0 + pad, this.area.z1 - pad);
    return false;
  }

  /** Let go: dropped in the box, or thrown with the hand's speed. Returns whether it went in. */
  drop(throwIt = true) {
    const t = this.held;
    this.held = null;
    if (!t) return false;
    this.solid(t, true);
    t.body.setGravityScale(1, true);
    this.damp(t.body, t.kind);
    if (this.over) {
      this.over = false;
      this.intoBox(t);
      return true;
    }
    const v = t.body.linvel();
    const flat = Math.hypot(v.x, v.z);
    if (!throwIt || flat < 0.25) {
      t.body.setLinvel({ x: v.x * 0.3, y: 0, z: v.z * 0.3 }, true);
      this.free(t);
      return false;
    }
    this.hurl(t, new THREE.Vector3(v.x, 0, v.z));
    return false;
  }

  /** Throw a toy that lies on the rug (the workbench, tests). */
  toss(id: string, v: THREE.Vector3) {
    const t = this.toys.get(id);
    if (!t || t.state === 'held') return;
    this.hurl(t, v);
  }

  private hurl(t: Toy, v: THREE.Vector3) {
    const flat = Math.min(MAX_THROW, Math.hypot(v.x, v.z));
    const dir = new THREE.Vector3(v.x, 0, v.z).normalize();
    const lift = t.kind === 'prints' ? 0.25 + flat * 0.12 : 0.3 + flat * 0.38;
    t.body.setLinvel({ x: dir.x * flat, y: Math.max(v.y, lift), z: dir.z * flat }, true);
    // forward over its own path, as a thrown toy turns; the prints spin flat
    const over = new THREE.Vector3().crossVectors(UP, dir);
    const turn = (flat / t.r) * { block: 0.55, roller: 1, flask: 0.3, controller: 0.75, prints: 0 }[t.kind];
    t.body.setAngvel(t.kind === 'prints' ? { x: 0, y: flat * 2.2, z: 0 } : { x: over.x * turn, y: flat * 0.5, z: over.z * turn }, true);
    this.free(t);
    t.rolling = t.kind === 'roller' && flat > 0.5;
  }

  private free(t: Toy) {
    t.state = 'free';
    t.t = 0;
    t.quiet = 0;
    t.touches = 0;
    const v = t.body.linvel();
    t.last.set(v.x, v.y, v.z);
  }

  private intoBox(t: Toy) {
    const id = t.id;
    this.remove(id);
    this.on.boxed?.(id);
  }

  /** Whether a flat thing this wide fits where the toy lies, clear of all else (the prints' fan). */
  roomFor(id: string, centre: THREE.Vector3, half: THREE.Vector3) {
    const t = this.toys.get(id);
    if (!t) return true;
    const p = t.body.translation(), r = t.body.rotation();
    const at = this.v.copy(centre).applyQuaternion(this.q.set(r.x, r.y, r.z, r.w)).add(this.w.set(p.x, p.y + 0.018, p.z)); // (over the rug's edge)
    return !this.world.intersectionWithShape(at, this.q, new this.rapier.Cuboid(half.x, 0.004, half.z), undefined, undefined, undefined, t.body);
  }

  /** Its body goes; the toy stays where it is. */
  remove(id: string) {
    const t = this.toys.get(id);
    if (!t) return;
    if (this.held === t) {
      this.held = null;
      this.over = false;
    }
    letGo(this.world, t.body);
    this.toys.delete(id);
  }

  clear() {
    for (const id of [...this.toys.keys()]) this.remove(id);
  }

  beforeStep(dt: number) {
    for (const t of [...this.toys.values()]) {
      const b = t.body;
      if (t.state === 'still') {
        if (b.isSleeping()) continue;
        // woken: knocked by another toy, or only by lying against one that moved a hair. Those two
        // would keep waking each other for good, so it joins in only once it really moves
        const v = b.linvel(), a = b.angvel();
        // (slowly pushed along counts too: it would be drawn where it no longer is)
        const p = b.translation();
        if (Math.hypot(v.x, v.y, v.z) < 0.2 && Math.hypot(a.x, a.y, a.z) < 1.2 && t.from.p.distanceTo(this.v.set(p.x, p.y, p.z)) < 0.003) {
          if (!this.held && (t.quiet += dt) > 200) b.sleep();
          continue;
        }
        this.free(t);
        this.on.knocked?.(t.id);
      }
      if (t.state === 'held') this.carry(t, dt);
      else this.fly(t, dt);
    }
    // all still: no bodies until the next time
    if (!this.active) this.clear();
  }

  private carry(t: Toy, dt: number) {
    const b = t.body;
    if (t.t < FREE_MS && (t.t += dt) >= FREE_MS) this.solid(t, true);
    const c = b.worldCom(), lv = b.linvel();
    const goal = this.v.copy(this.target);
    // over the rim first, then across it: the toy never drags through the box's front
    if (this.over && c.y < this.box.rimY + t.low + 0.015) {
      const p = new THREE.Vector3(c.x, 0, c.z).sub(this.box.at).applyQuaternion(this.q.copy(this.box.q).invert());
      if (Math.abs(p.z) > this.box.halfZ || Math.abs(p.x) > this.box.halfX) goal.set(c.x, goal.y, c.z);
    }
    goal.sub(this.w.set(c.x, c.y, c.z)).multiplyScalar(14); // there in about 0.07 s
    if (goal.length() > 4.5) goal.setLength(4.5);
    const k = 0.45;
    const go = new THREE.Vector3(lv.x + (goal.x - lv.x) * k, lv.y + (goal.y - lv.y) * k, lv.z + (goal.z - lv.z) * k);
    const pressed = this.against(t, go);
    this.upTo(t, go, dt / 1000);
    b.setLinvel(go, true);
    // upright, leaning back from its movement as a thing held from above swings
    const flat = this.w.set(lv.x, 0, lv.z);
    const sp = flat.length();
    const want = this.q.copy(this.heldYaw);
    if (sp > 0.05 && t.kind !== 'prints') want.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3().crossVectors(UP, flat).normalize(), Math.min(0.42, sp * 0.22)));
    const r = b.rotation();
    const err = want.multiply(new THREE.Quaternion(r.x, r.y, r.z, r.w).invert());
    if (err.w < 0) err.set(-err.x, -err.y, -err.z, -err.w);
    const s = Math.sqrt(Math.max(1e-12, 1 - err.w * err.w));
    const a = 2 * Math.acos(Math.min(1, err.w)) * 11;
    // pressed on something it does not turn into it either
    if (pressed) return void b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    b.setAngvel(s > 1e-5 ? { x: (err.x / s) * a, y: (err.y / s) * a, z: (err.z / s) * a } : { x: 0, y: 0, z: 0 }, true);
  }

  /** What stands still is solid however hard the hand pushes: no speed into it, and back out of it.
   *  Returns whether the toy touches any such thing other than the floor. */
  private against(t: Toy, go: THREE.Vector3) {
    let touching = false;
    for (let i = 0; i < t.body.numColliders(); i++) {
      const mine = t.body.collider(i);
      this.world.contactPairsWith(mine, (other) => {
        if (other.parent()?.isDynamic()) return;
        this.world.contactPair(mine, other, (m, flipped) => {
          let gap = Infinity;
          for (let c = 0; c < m.numContacts(); c++) gap = Math.min(gap, m.contactDist(c));
          if (gap > 0.004) return;
          const n = m.normal(), away = flipped ? 1 : -1; // it points out of the pair's first collider
          const out = this.w.set(n.x * away, n.y * away, n.z * away);
          if (out.y < 0.8) touching = true;
          const into = go.dot(out), least = gap < -0.002 ? Math.min(0.6, -gap * 20) : 0;
          if (into < least) go.addScaledVector(out, least - into);
        });
      });
    }
    return touching;
  }

  /** It stops at what stands in its way instead of a step into it: no further than it gets in `s`. */
  private upTo(t: Toy, go: THREE.Vector3, s: number) {
    if (go.lengthSq() < 0.04) return;
    let part = 1;
    for (let i = 0; i < t.body.numColliders(); i++) {
      const c = t.body.collider(i);
      const hit = this.world.castShape(c.translation(), c.rotation(), go, c.shape, 0.001, s, false, this.rapier.QueryFilterFlags.EXCLUDE_DYNAMIC);
      // (what it touches already, the floor it was picked up from too, `against` sees to)
      if (hit && hit.time_of_impact > 1e-4) part = Math.min(part, hit.time_of_impact / s);
    }
    if (part < 1) go.multiplyScalar(Math.max(0.05, part));
  }

  private fly(t: Toy, dt: number) {
    const b = t.body;
    const c = b.worldCom(), lv = b.linvel(), av = b.angvel(), r = b.rotation();
    const v = new THREE.Vector3(lv.x, lv.y, lv.z);
    t.t += dt;
    // a touch: its velocity jumped
    if (this.w.copy(v).sub(t.last).length() > 0.45 && t.t > 60) {
      t.touches++;
      if (t.touches <= 3) this.on.land?.(t.id, t.touches);
    }
    // thrown into the box: below the rim, inside its walls
    const inBox = this.w.set(c.x, 0, c.z).sub(this.v.copy(this.box.at).setY(0)).applyQuaternion(this.q.copy(this.box.q).invert());
    if (c.y < this.box.rimY - 0.04 && Math.abs(inBox.x) < this.box.halfX && Math.abs(inBox.z) < this.box.halfZ) return this.intoBox(t);

    const rot = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    const flat = Math.hypot(v.x, v.z);
    const down = c.y < this.area.y + t.r * 1.15;
    if (t.kind === 'flask' && down) {
      // a weighted toy: heavy at the bottom, it always rights itself, rocking as it does
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rot);
      const stuck = up.y < -0.95; // dead upside down: tipped off it
      const pull = up.cross(UP).multiplyScalar((dt / 1000) * 75);
      if (stuck) pull.x += 0.4;
      b.setAngvel({ x: av.x + pull.x, y: av.y, z: av.z + pull.z }, true);
    } else if (t.rolling && down) {
      // the Golazo26 cube rolls like a ball: it keeps turning over its edges along its path,
      // slowing as a ball does on a rug, until it is too slow to get over the next one
      if (flat > 0.42 && t.t < 2400) {
        const dir = this.v.set(v.x, 0, v.z).normalize();
        const axis = new THREE.Vector3().crossVectors(UP, dir);
        const turn = flat / (t.low * 1.15);
        const k = 0.35;
        b.setAngvel({ x: av.x + (axis.x * turn - av.x) * k, y: av.y * 0.9, z: av.z + (axis.z * turn - av.z) * k }, true);
        // its edges catch on the rug: what a ball would not lose is given back
        const keep = Math.min(1.06, 1 + 0.05 * (1 - t.t / 2400));
        b.setLinvel({ x: v.x * keep, y: Math.min(v.y, 0.55), z: v.z * keep }, true);
      } else if (t.touches) t.rolling = false;
    }

    // at rest: slowed over the last part so nothing stops dead, then its body sleeps
    if (t.t > CAP_MS - 900) {
      b.setLinearDamping(4);
      b.setAngularDamping(4);
    }
    const n = b.linvel();
    t.last.set(n.x, n.y, n.z);
    const spin = Math.hypot(av.x, av.y, av.z);
    t.quiet = v.length() < 0.035 && spin < 0.35 ? t.quiet + dt : 0;
    if ((t.quiet > QUIET_MS && t.t > 120) || t.t > CAP_MS * 1.7) this.settle(t, rot);
  }

  private settle(t: Toy, rot: THREE.Quaternion) {
    t.body.sleep();
    t.state = 'still';
    this.damp(t.body, t.kind);
    const p = t.body.translation();
    this.place(t, this.v.set(p.x, p.y, p.z), rot);
    const moved = this.v.distanceTo(t.from.p) > 0.002 || rot.angleTo(t.from.q) > 0.02;
    t.from.p.copy(this.v);
    t.from.q.copy(rot);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rot).y;
    this.on.rested?.(t.id, moved, up < -0.3);
  }

  afterStep() {
    for (const t of this.toys.values()) {
      if (t.state === 'still') continue;
      const p = t.body.translation(), r = t.body.rotation();
      this.place(t, this.v.set(p.x, p.y, p.z), this.q.set(r.x, r.y, r.z, r.w));
    }
  }

  private place(t: Toy, p: THREE.Vector3, q: THREE.Quaternion) {
    const { node, rest, parentInv } = t.parts;
    this.m.compose(p, q, rest.s).premultiply(parentInv);
    this.m.decompose(node.position, node.quaternion, node.scale);
    node.updateMatrixWorld(true);
  }
}
