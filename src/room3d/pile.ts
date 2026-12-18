// Step 5 (#80), object 6: the toy pile's reactions (DESIGN.md, The mixed toy pile; Toy pile in the
// motion list). Decoration: it reacts to toys, never to hover, clicks or the pointer.
//
// - At rest every piece is only an instance, with no body, so the pile costs nothing.
// - When a moving toy comes close (its radius + its speed x 0.1 s), the pieces there are promoted to
//   real bodies from a capped pool, asleep until something touches them. A piece on the move wakes
//   its neighbours the same way, so a push travels through the pile.
// - Once still they are demoted back to instances where they stopped: the pile stays pushed.
//
// Each kind answers a knock in its own way: a top stands up and spins, then topples; the marbles and
// the bouncy balls roll away; the wooden car rolls along its own wheels a short way; a die hops,
// tumbles and lands on a number; a peg doll is knocked up on end and tips over. Bricks just slide.
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { letGo } from './bodies';
import type { ContactShadows } from './shadows';

type R = typeof RAPIER;
type World = RAPIER.World;

export type PileType = { collider: string; material: string; centre: number[]; half_extents: number[]; mass_g: number };
export type PilePiece = { type: string; p: number[]; q: number[]; s: number[] };
/** What look.ts keeps of the pile: each piece, and the instanced meshes that draw its type. */
export type PileData = {
  types: Record<string, PileType>;
  pieces: PilePiece[];
  meshes: Map<string, { inst: THREE.InstancedMesh; rel: THREE.Matrix4 }[]>;
};

/** Something on the move that can reach the pile: a toy thrown, held or spilling. */
export type Pusher = { p: THREE.Vector3; v: THREE.Vector3; r: number };

type Kind = 'brick' | 'top' | 'ball' | 'car' | 'die' | 'doll';
type Piece = {
  i: number; // its place in the list
  slot: number; // its instance number within its type
  type: string;
  kind: Kind;
  t: PileType;
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: THREE.Vector3;
  reach: number; // its bounding radius (m)
  body: RAPIER.RigidBody | null;
  quiet: number; // ms it has lain still
  awake: number; // ms since it was last knocked awake
  since: number; // when it was promoted (the oldest sleeper leaves the pool first)
  last: THREE.Vector3; // its velocity one step ago: a jump in it is a touch
  rested: boolean; // it has come to rest since it was last moving
  knocked: boolean; // it has given its own answer to this knock
  spin: number; // the top: its spin left (rad/s), 0 when it is not standing
  tick: number; // ms until it may sound again
};

const KINDS: Record<string, Kind> = { pile_spinning_top: 'top', pile_marble: 'ball', pile_bouncy_ball: 'ball', pile_wooden_car: 'car', pile_die: 'die', pile_peg_doll: 'doll' };
const UP = new THREE.Vector3(0, 1, 0);
const QUIET_MS = 500; // DESIGN.md: asleep after 0.5 s below threshold
const CAP_MS = 3000; // DESIGN.md: everything settles in 3 s
const KNOCK = 0.12; // m/s: below this it was only nudged
const TOP_SPIN = 34; // rad/s

/** A top's own shape: a point, a wide rim and a thin stem (a cylinder would stand flat on its end). */
function topHull(t: PileType) {
  const [r, hh] = [t.half_extents[0]!, t.half_extents[1]!];
  const pts: number[] = [0, 0, 0];
  for (const [y, rr] of [[0.0078, r], [0.0125, r * 0.9]] as const)
    for (let k = 0; k < 10; k++) pts.push(Math.cos((k / 10) * Math.PI * 2) * rr, y, Math.sin((k / 10) * Math.PI * 2) * rr);
  for (let k = 0; k < 4; k++) pts.push(Math.cos((k / 4) * Math.PI * 2) * r * 0.14, hh * 2, Math.sin((k / 4) * Math.PI * 2) * r * 0.14);
  return new Float32Array(pts);
}

export class Pile {
  private readonly pieces: Piece[] = [];
  private readonly dirty = new Set<THREE.InstancedMesh>();
  private clock = 0;
  private touches: { at: number; v: number }[] = [];
  private clattered = -1e9;
  private readonly m = new THREE.Matrix4();
  private readonly v = new THREE.Vector3();
  private readonly w = new THREE.Vector3();
  private readonly f = new THREE.Vector3();
  /** true while any piece moves: the world steps only then */
  active = false;

  constructor(
    private readonly rapier: R,
    private readonly world: World,
    private readonly data: PileData,
    /** how many bodies at most (DESIGN.md: 64, 40 or 16 by GPU tier; 0 under reduced motion) */
    private readonly cap: number,
    private readonly onSound: (name: string, tier: 0 | 1 | 2) => void = () => {},
    /** each piece's shadow, by its number */
    private readonly shadows: ContactShadows | null = null,
  ) {
    const slots: Record<string, number> = {};
    data.pieces.forEach((pc, i) => {
      const t = data.types[pc.type];
      const slot = (slots[pc.type] = (slots[pc.type] ?? -1) + 1);
      if (!t) return;
      this.pieces.push({
        i, slot, t, type: pc.type, kind: KINDS[pc.type] ?? 'brick',
        p: new THREE.Vector3().fromArray(pc.p), q: new THREE.Quaternion().fromArray(pc.q).normalize(), s: new THREE.Vector3().fromArray(pc.s),
        reach: Math.hypot(...t.half_extents), body: null, quiet: 0, awake: 0, since: 0, last: new THREE.Vector3(), rested: false, knocked: false, spin: 0, tick: 0,
      });
    });
    for (const list of data.meshes.values())
      for (const { inst } of list) {
        inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        inst.frustumCulled = false; // its pieces move: the sphere worked out at load would go stale
      }
    for (const pc of this.pieces) this.shade(pc);
  }

  /** How many pieces have a body now. */
  get bodies() {
    return this.pieces.reduce((n, p) => n + (p.body ? 1 : 0), 0);
  }

  /** For tests and the workbench: each piece, where it is and which way is up. */
  report() {
    return this.pieces.map((pc) => ({ i: pc.i, type: pc.type, kind: pc.kind, p: pc.p.toArray(), q: pc.q.toArray(), body: Boolean(pc.body), spin: pc.spin }));
  }

  private centre(pc: Piece, out: THREE.Vector3) {
    return out.fromArray(pc.t.centre).applyQuaternion(pc.q).add(pc.p);
  }

  private promote(pc: Piece) {
    if (pc.body) return true;
    if (this.bodies >= this.cap) {
      // the pool is full: the piece asleep the longest gives up its place
      let old: Piece | null = null;
      for (const o of this.pieces) if (o.body?.isSleeping() && (!old || o.since < old.since)) old = o;
      if (!old) return false;
      this.demote(old);
    }
    const { rapier, world } = this;
    const [hx, hy, hz] = pc.t.half_extents as [number, number, number];
    const C = rapier.ColliderDesc;
    let c: RAPIER.ColliderDesc | null;
    if (pc.kind === 'top') c = C.convexHull(topHull(pc.t));
    else {
      c = pc.t.collider === 'ball' ? C.ball(Math.max(hx, hy, hz)) : pc.t.collider === 'capsule' ? C.capsule(Math.max(0.001, hy - hx), hx) : pc.t.collider === 'cylinder' ? C.cylinder(hy, hx) : C.cuboid(hx, hy, hz);
      c.setTranslation(pc.t.centre[0]!, pc.t.centre[1]!, pc.t.centre[2]!);
    }
    if (!c) return false;
    const bouncy = pc.type === 'pile_bouncy_ball';
    c.setMass(pc.t.mass_g / 1000)
      .setFriction(pc.kind === 'car' ? 0.04 : pc.kind === 'top' ? 0.12 : pc.kind === 'ball' ? 0.5 : 0.45)
      .setRestitution(bouncy ? 0.75 : pc.kind === 'top' ? 0.6 : pc.kind === 'ball' ? 0.35 : pc.kind === 'die' ? 0.3 : 0.15);
    // the car slides on its wheels: its own low friction wins over the rug's
    if (pc.kind === 'car' || pc.kind === 'top') c.setFrictionCombineRule(rapier.CoefficientCombineRule.Min);
    // a spinning top kicks off what it touches
    if (bouncy || pc.kind === 'top') c.setRestitutionCombineRule(rapier.CoefficientCombineRule.Max);
    const d = rapier.RigidBodyDesc.dynamic()
      .setTranslation(pc.p.x, pc.p.y, pc.p.z)
      .setRotation(pc.q)
      .setCcdEnabled(true)
      .setSleeping(true);
    this.damp(d, pc);
    pc.body = world.createRigidBody(d);
    world.createCollider(c, pc.body);
    pc.since = this.clock;
    pc.quiet = 0;
    pc.awake = 0;
    pc.knocked = false;
    pc.rested = false;
    pc.spin = 0;
    pc.last.set(0, 0, 0);
    return true;
  }

  private damp(b: RAPIER.RigidBody | RAPIER.RigidBodyDesc, pc: Piece) {
    b.setLinearDamping(pc.kind === 'ball' ? 0.5 : pc.kind === 'car' ? 0.9 : 0.4);
    b.setAngularDamping(pc.kind === 'ball' ? 0.5 : pc.kind === 'top' ? 0.1 : 0.6);
  }

  private demote(pc: Piece) {
    if (pc.body) letGo(this.world, pc.body);
    pc.body = null;
    pc.spin = 0;
  }

  /** Before each physics step of `dt` ms: wake what the pushers reach, and each kind's own answer. */
  beforeStep(dt: number, pushers: Pusher[]) {
    this.clock += dt;
    if (!this.cap) return;
    const near = (c: THREE.Vector3, r: number, skip?: Piece) => {
      for (const q of pushers) if (c.distanceTo(q.p) < q.r + r + q.v.length() * 0.1) return q;
      for (const o of this.movers) if (o !== skip && c.distanceTo(o.p) < o.reach + r + 0.015 + o.last.length() * 0.1) return o;
      return null;
    };
    this.movers = this.pieces.filter((pc) => pc.body && !pc.body.isSleeping() && pc.last.length() > 0.08);
    let any = false;
    for (const pc of this.pieces) {
      const c = this.centre(pc, this.v);
      if (!pc.body) {
        const by = near(c, pc.reach);
        if (by && !this.promote(pc) && 'r' in by && c.distanceTo(by.p) < by.r * 0.8) this.nudge(pc, by);
        continue;
      }
      if (pc.body.isSleeping()) {
        // never touched, or still again, and nothing near: back to an instance
        if (!near(c, pc.reach + 0.01, pc)) this.demote(pc);
        continue;
      }
      any = true;
      this.react(pc, dt);
    }
    this.active = any;
    this.sounds();
  }
  private movers: Piece[] = [];

  /** The pool is full and nothing sleeps: the piece is only slid out of the way, a little a step. */
  private nudge(pc: Piece, by: Pusher) {
    this.w.set(pc.p.x - by.p.x, 0, pc.p.z - by.p.z);
    if (this.w.lengthSq() < 1e-8) return;
    pc.p.addScaledVector(this.w.normalize(), 0.002);
    this.write(pc);
  }

  private react(pc: Piece, dt: number) {
    const b = pc.body!;
    const lv = b.linvel(), av = b.angvel(), r = b.rotation();
    const q = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    const v = new THREE.Vector3(lv.x, lv.y, lv.z);
    const speed = v.length();
    if (pc.rested) {
      // it lay still and was woken: only by a neighbour settling against it, or by a real knock?
      if (speed < 0.2) return b.sleep();
      pc.rested = pc.knocked = false;
      pc.awake = pc.quiet = 0;
      this.damp(b, pc);
    }
    pc.awake += dt;
    pc.tick -= dt;
    // a touch: its velocity jumped (gravity alone adds 0.16 m/s a step)
    const jump = this.w.copy(v).sub(pc.last).length();
    if (jump > 0.28) {
      if (pc.tick <= 0) {
        this.touches.push({ at: this.clock, v: jump });
        pc.tick = 120; // DESIGN.md: 120 ms between a pile piece's sounds
      }
      if (pc.awake > 700) {
        pc.knocked = false; // knocked again while it was still going
        pc.awake = 0;
      }
    }
    const flat = Math.hypot(v.x, v.z);
    const m = pc.t.mass_g / 1000;
    const up = this.f.copy(UP).applyQuaternion(q);

    if (!pc.knocked && flat > KNOCK) {
      pc.knocked = true;
      const k = Math.min(1, flat / 0.8); // how hard
      const across = new THREE.Vector3(v.z, 0, -v.x).normalize(); // the axis it would roll about
      if (pc.kind === 'top') pc.spin = TOP_SPIN * (0.6 + 0.4 * k);
      else if (pc.kind === 'die') {
        b.applyImpulse({ x: 0, y: m * (0.45 + 0.5 * k), z: 0 }, true);
        b.setAngvel({ x: across.x * (14 + 10 * k), y: 5 * (pc.i % 2 ? 1 : -1), z: across.z * (14 + 10 * k) }, true);
      } else if (pc.kind === 'doll' && Math.abs(up.y) < 0.6) {
        // knocked up on its end: turned about the level axis across its length, head up, with the
        // hop that takes; past upright it tips over, or it falls back
        const axis = new THREE.Vector3().crossVectors(up, UP).normalize();
        b.applyImpulse({ x: 0, y: m * (0.75 + 0.2 * k), z: 0 }, true);
        b.setAngvel({ x: axis.x * (11 + 4 * k), y: axis.y, z: axis.z * (11 + 4 * k) }, true);
      } else if (pc.kind === 'ball') {
        // rolling from the first moment, not sliding: it runs away from the knock
        const run = Math.min(1.5, flat * 1.25) / flat;
        b.setLinvel({ x: v.x * run, y: v.y, z: v.z * run }, true);
        const roll = (flat * run) / Math.max(...pc.t.half_extents);
        b.setAngvel({ x: across.x * roll, y: 0, z: across.z * roll }, true);
      }
    }

    if (pc.kind === 'top' && pc.spin > 0) {
      // standing on its point and spinning: what keeps a real top up is its spin, so the pull to
      // upright fades with it; under about a third it totters, wider and wider, and falls over
      pc.spin *= Math.exp((-dt / 1000) * 0.75);
      const left = pc.spin / TOP_SPIN;
      const a = this.clock * 0.011 + pc.i;
      const lean = left > 0.5 ? 0.09 : 0.09 + (0.5 - left) * 1.3;
      const want = new THREE.Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize();
      const pull = new THREE.Vector3().crossVectors(up, want).multiplyScalar(26);
      const spun = up.clone().multiplyScalar(pc.spin);
      b.setAngvel({ x: pull.x + spun.x, y: pull.y + spun.y, z: pull.z + spun.z }, true);
      // and it wanders over the rug in a small circle, as a top does
      const w = this.clock * 0.0045 + pc.i;
      b.setLinvel({ x: v.x * 0.94 + Math.cos(w) * 0.06 * 0.06, y: Math.min(v.y, 0.15), z: v.z * 0.94 + Math.sin(w) * 0.06 * 0.06 }, true);
      if (left < 0.24) pc.spin = 0; // it falls: the hull does the rest
    } else if (pc.kind === 'car' && up.y > 0.75) {
      // on its wheels: it rolls along its own length only, and turns into the push a little
      const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(q).setY(0).normalize();
      const along = v.x * fwd.x + v.z * fwd.z;
      const side = this.w.set(v.x - fwd.x * along, 0, v.z - fwd.z * along).multiplyScalar(0.55);
      b.setLinvel({ x: fwd.x * along + side.x, y: v.y, z: fwd.z * along + side.z }, true);
      b.setAngvel({ x: av.x, y: av.y * 0.85, z: av.z }, true);
    }

    // at rest, or out of time: slowed over the last second so nothing stops dead, then asleep
    const late = pc.awake > CAP_MS - 900;
    if (late && pc.spin <= 0) {
      b.setLinearDamping(5);
      b.setAngularDamping(5);
    }
    const still = speed < 0.03 && Math.hypot(av.x, av.y, av.z) < 0.5 && pc.spin <= 0;
    pc.quiet = still ? pc.quiet + dt : 0;
    if (pc.quiet > QUIET_MS || (pc.awake > CAP_MS * 1.5 && speed < 0.1)) {
      b.sleep();
      pc.rested = true;
    }
    const n = b.linvel();
    pc.last.set(n.x, n.y, n.z);
  }

  /** DESIGN.md: more than 5 touches within 100 ms are one clatter; otherwise small ticks. */
  private sounds() {
    this.touches = this.touches.filter((t) => this.clock - t.at < 100);
    if (!this.touches.length || this.clock - this.clattered < 220) return;
    const hard = Math.max(...this.touches.map((t) => t.v));
    const tier = hard < 0.8 ? 0 : hard < 1.8 ? 1 : 2;
    if (this.touches.length > 5) {
      this.onSound('pile-clatter', tier);
      this.clattered = this.clock;
      this.touches = [];
    } else if (this.clock - this.ticked > 45 && this.touches.some((t) => t.at === this.clock)) {
      this.onSound('brick-tick', tier);
      this.ticked = this.clock;
    }
  }
  private ticked = -1e9;

  /** After each step: the pieces on the move are drawn where their bodies are. */
  afterStep() {
    for (const pc of this.pieces) {
      if (!pc.body || pc.body.isSleeping()) continue;
      const p = pc.body.translation(), r = pc.body.rotation();
      pc.p.set(p.x, p.y, p.z);
      pc.q.set(r.x, r.y, r.z, r.w);
      this.write(pc);
    }
    for (const inst of this.dirty) inst.instanceMatrix.needsUpdate = true;
    this.dirty.clear();
  }

  private write(pc: Piece) {
    for (const { inst, rel } of this.data.meshes.get(pc.type) ?? []) {
      inst.setMatrixAt(pc.slot, this.m.compose(pc.p, pc.q, pc.s).multiply(rel));
      this.dirty.add(inst);
    }
    this.shade(pc);
  }

  private shade(pc: Piece) {
    const [c, h] = [pc.t.centre, pc.t.half_extents];
    this.shadows?.set(pc.i, { centre: this.v.set(c[0]!, c[1]!, c[2]!), half: this.f.set(h[0]!, h[1]!, h[2]!) }, pc.p, pc.q);
  }

  /** The workbench: knock a piece (its number, or the first of a kind), as a toy would. */
  knock(which: string | number, v = new THREE.Vector3(0.55, 0.1, 0.35)) {
    const pc = this.pieces.find((x) => x.i === which || x.kind === which);
    if (!pc || !this.promote(pc)) return null;
    pc.knocked = false;
    pc.awake = 0;
    pc.body!.setLinvel(v, true);
    this.active = true;
    return pc.p.clone();
  }

  dispose() {
    for (const pc of this.pieces) this.demote(pc);
  }
}
