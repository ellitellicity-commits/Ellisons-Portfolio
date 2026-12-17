// Step 5 (#80), object 2: the spill, with real physics (DESIGN.md, Toy box "Click", Building blocks
// "Physics"). When the 2D house lets its toys out (250 ms into the lid's swing), each toy with a body
// here leaves the box from inside it, on a real arc:
//
// - Aimed: its launch velocity is the ballistic one that brings it down on its landing pad, and its
//   spin is the one that turns it from its tilted start in the box to its pad pose over the flight,
//   so it tumbles on the way and comes down the right way up.
// - Real: Rapier flies it, it bounces off the lid, the rim, the rug and the other toys, and it rocks
//   on landing (restitution 0.15, friction 0.85 on the rug, its own mass).
// - Guided: after its first touch, a gentle spring (DESIGN.md: "a gentle horizontal spring ...
//   steers it there") fades in and draws it onto its pad, upright and square to it, and its
//   rocking dies away. It rests exactly where the flat house draws it, so the house's buttons and
//   outlines over the room still line up. Anything still moving at 3 s is set down and put to sleep.
//
// Landing sounds come from the real touches (onLand: the toy, the bounce number).
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { colliderSpec } from './colliders';
import type { ColliderNode } from './look';

type R = typeof RAPIER;
type World = RAPIER.World;

const G = 9.81;
const STAGGER_MS = 70; // as the 2D house's spill
const SETTLE_MS = 3000; // DESIGN.md: toys settle in 3 s
const GLIDE_MS = 380; // the last glide onto its pad, once it has come to rest
const WOBBLE_MS = 700; // and its wobble on its edge
const FLIGHT_S = [0.62, 0.7, 0.66, 0.74, 0.68, 0.72, 0.64, 0.7]; // a little different for each toy

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export type ToyBodySource = {
  /** the toy's node (its 2D group's name: block_vault ...), at rest on its pad when loaded */
  node: THREE.Object3D;
  /** its COL_ colliders (children of the node) */
  colliders: ColliderNode[];
  /** extra simple boxes for parts with no collider of their own (the flood-wave blocks) */
  extraBoxes?: THREE.Object3D[];
};

type Toy = {
  id: string;
  node: THREE.Object3D;
  parentInv: THREE.Matrix4;
  rest: { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 };
  body: RAPIER.RigidBody | null;
  colliders: RAPIER.ColliderDesc[];
  mass: number;
  size: number; // its largest half-extent (m)
  pts: THREE.Vector3[]; // its colliders' corners and hull points, in its own frame
  footprint: number; // half its base's width (m): where its edge is when it rocks
  t: number; // ms since launch, or -1
  delay: number;
  flight: number; // ms: its planned flight
  touched: number; // ms since launch when it first touched down, or -1
  ease: { p: THREE.Vector3; q: THREE.Quaternion; t: number; axis: THREE.Vector3; amp: number } | null; // its last glide onto its pad
  bounces: number;
  lastVy: number;
  done: boolean;
};

export class Spill {
  private readonly toys = new Map<string, Toy>();
  private readonly v = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();
  /** true while any toy here moves: the physics world steps only then */
  active = false;

  constructor(
    private readonly rapier: R,
    private readonly world: World,
    sources: Map<string, ToyBodySource>,
    /** the box: its world position and the inside's floor height, to start the toys in */
    private readonly box: { at: THREE.Vector3; floorY: number; rimY: number; halfX: number; halfZ: number },
    private readonly on: { land?: (id: string, bounce: number) => void; rested?: (id: string) => void } = {},
  ) {
    for (const [id, s] of sources) {
      s.node.updateWorldMatrix(true, true);
      const frame = s.node.matrixWorld.clone();
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      frame.decompose(p, q, sc);
      const descs: RAPIER.ColliderDesc[] = [];
      let mass = 0;
      let size = 0.05;
      const pts: THREE.Vector3[] = [];
      const corners = (h: [number, number, number], pos: THREE.Vector3, rot: THREE.Quaternion) => {
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) pts.push(new THREE.Vector3(sx * h[0], sy * h[1], sz * h[2]).applyQuaternion(rot).add(pos));
      };
      for (const c of s.colliders) {
        const spec = colliderSpec(c, frame);
        const sh = spec.shape;
        let d: RAPIER.ColliderDesc | null = null;
        if (sh.kind === 'cuboid') d = rapier.ColliderDesc.cuboid(...sh.half);
        else if (sh.kind === 'ball') d = rapier.ColliderDesc.ball(sh.radius);
        else if (sh.kind === 'capsule') d = rapier.ColliderDesc.capsule(sh.halfHeight, sh.radius);
        else if (sh.kind === 'cylinder') d = rapier.ColliderDesc.cylinder(sh.halfHeight, sh.radius);
        else d = rapier.ColliderDesc.convexHull(sh.points);
        if (!d) continue;
        const kg = (spec.massG ?? 200) / 1000;
        mass += kg;
        d.setTranslation(...spec.position)
          .setRotation({ x: spec.rotation[0], y: spec.rotation[1], z: spec.rotation[2], w: spec.rotation[3] })
          .setFriction(spec.frictionRug ?? spec.friction)
          .setRestitution(spec.restitution)
          .setMass(kg);
        descs.push(d);
        // its size: the largest half-extent of its shape, from the toy's origin
        const sp = new THREE.Vector3(...spec.position), sq = new THREE.Quaternion(...spec.rotation);
        if (sh.kind === 'cuboid') corners(sh.half, sp, sq);
        else if (sh.kind === 'hull') for (let k = 0; k < sh.points.length; k += 3) pts.push(new THREE.Vector3(sh.points[k]!, sh.points[k + 1]!, sh.points[k + 2]!).applyQuaternion(sq).add(sp));
        else {
          const r = sh.radius, hh = 'halfHeight' in sh ? sh.halfHeight + r : r;
          corners([r, hh, r], sp, sq);
        }
        if (sh.kind === 'cuboid') size = Math.max(size, ...sh.half);
        else if (sh.kind === 'hull') for (let k = 0; k < sh.points.length; k += 3) size = Math.max(size, Math.hypot(sh.points[k]!, sh.points[k + 1]! , sh.points[k + 2]!));
        else size = Math.max(size, sh.radius + ('halfHeight' in sh ? sh.halfHeight : 0));
      }
      // parts that tumble with the toy but have no collider of their own: a box each, light
      for (const part of s.extraBoxes ?? []) {
        const b = new THREE.Box3().setFromObject(part);
        const inv = frame.clone().invert();
        const local = b.clone().applyMatrix4(inv);
        const c = local.getCenter(new THREE.Vector3());
        const h = local.getSize(new THREE.Vector3()).multiplyScalar(0.5);
        size = Math.max(size, local.min.length(), local.max.length());
        corners([Math.max(0.004, h.x), Math.max(0.004, h.y), Math.max(0.004, h.z)], c, new THREE.Quaternion());
        descs.push(rapier.ColliderDesc.cuboid(Math.max(0.004, h.x), Math.max(0.004, h.y), Math.max(0.004, h.z)).setTranslation(c.x, c.y, c.z).setFriction(0.85).setRestitution(0.15).setMass(0.03));
        mass += 0.03;
      }
      this.toys.set(id, {
        id,
        node: s.node,
        parentInv: s.node.parent ? s.node.parent.matrixWorld.clone().invert() : new THREE.Matrix4(),
        rest: { p, q, s: sc },
        body: null,
        colliders: descs,
        mass,
        size,
        pts,
        footprint: Math.min(...[0, 2].map((ax) => Math.max(...pts.map((q) => Math.abs(ax ? q.z : q.x))))) * 0.9,
        t: -1,
        delay: 0,
        flight: 0,
        touched: -1,
        ease: null,
        bounces: 0,
        lastVy: 0,
        done: true,
      });
    }
  }

  has(id: string) {
    return this.toys.has(id);
  }

  /** Test builds' probes: where each toy is, how far from its pad, and whether it still moves. */
  report() {
    return [...this.toys.values()].map((t) => {
      t.node.updateWorldMatrix(true, false);
      const p = new THREE.Vector3().setFromMatrixPosition(t.node.matrixWorld);
      return { id: t.id, x: +p.x.toFixed(3), z: +p.z.toFixed(3), y: +p.y.toFixed(3), off: +Math.hypot(p.x - t.rest.p.x, p.z - t.rest.p.z).toFixed(3), moving: !t.done, bounces: t.bounces };
    });
  }

  ids() {
    return [...this.toys.keys()];
  }

  /** The toys `ids` leave the box now, one after another (as the 2D house's 70 ms stagger). */
  launch(ids: string[]) {
    const list = ids.filter((id) => this.toys.has(id));
    const n = list.length;
    // each leaves from the side of the box nearest its pad
    const byX = [...list].sort((a, b) => this.toys.get(a)!.rest.p.x - this.toys.get(b)!.rest.p.x);
    list.forEach((id, i) => {
      const toy = this.toys.get(id)!;
      this.remove(toy);
      // where it starts: inside the box, spread along it, tilted part of a turn from its pad pose
      const along = n > 1 ? (byX.indexOf(id) / (n - 1)) * 2 - 1 : 0;
      // the body first, to know its centre of mass: the arc and the spin are the centre's
      toy.body = this.world.createRigidBody(this.rapier.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(false).setLinearDamping(0.05).setAngularDamping(0.15));
      for (const c of toy.colliders) this.world.createCollider(c, toy.body);
      const lc = toy.body.localCom();
      const com = new THREE.Vector3(lc.x, lc.y, lc.z);
      const reach = Math.max(...toy.pts.map((q) => q.distanceTo(com))); // how far it sweeps as it turns
      const targetCom = com.clone().applyQuaternion(toy.rest.q).add(toy.rest.p).add(new THREE.Vector3(0, 0.015, 0));
      // where it starts: inside the box, spread along it on the side of its pad, at the back (a
      // longer run up to the rim), tilted part of a turn from its pad pose
      const startCom = new THREE.Vector3(this.box.at.x + along * this.box.halfX * 0.6, this.box.floorY + 0.27, this.box.at.z - Math.sign(toy.rest.p.z - this.box.at.z) * (i % 2 ? 0.12 : 0.06));
      let T = 0, vel = new THREE.Vector3(), axis = new THREE.Vector3(), qStart = new THREE.Quaternion();
      const turn = Math.PI * 2 * (0.6 + 0.5 * ((i * 0.37) % 1));
      for (let pass = 0; pass < 2; pass++) {
        // the flight's length: its own, made longer (a higher arc) until it clears the rim
        T = FLIGHT_S[i % FLIGHT_S.length]!;
        for (let tries = 0; tries < 12; tries++, T += 0.03) {
          vel = targetCom.clone().sub(startCom).addScaledVector(new THREE.Vector3(0, -G, 0), -0.5 * T * T).divideScalar(T);
          if (this.clears(startCom, vel, reach * 0.7)) break;
        }
        // the tumble: a forward roll about the horizontal axis across its path, 0.6 to 1.1 turns,
        // started that much behind its pad pose so it lands square
        axis = new THREE.Vector3(0, 1, 0).cross(new THREE.Vector3(vel.x, 0, vel.z).normalize()).normalize();
        if (!Number.isFinite(axis.x) || axis.lengthSq() < 0.5) axis.set(1, 0, 0);
        qStart = new THREE.Quaternion().setFromAxisAngle(axis, -turn).multiply(toy.rest.q);
        // tilted so, it must sit wholly inside the box's walls
        const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = lo.clone().negate();
        for (const q of toy.pts) {
          const w = q.clone().sub(com).applyQuaternion(qStart);
          lo.min(w);
          hi.max(w);
        }
        const m = 0.012;
        startCom.x = THREE.MathUtils.clamp(startCom.x, this.box.at.x - this.box.halfX + m - lo.x, this.box.at.x + this.box.halfX - m - hi.x);
        startCom.z = THREE.MathUtils.clamp(startCom.z, this.box.at.z - this.box.halfZ + m - lo.z, this.box.at.z + this.box.halfZ - m - hi.z);
        startCom.y = Math.max(startCom.y, this.box.floorY + m - lo.y);
      }
      const ang = axis.clone().multiplyScalar(turn / T);
      const start = startCom.clone().sub(com.clone().applyQuaternion(qStart)); // the body's origin
      toy.body.setTranslation(start, false);
      toy.body.setRotation(qStart, false);
      toy.body.setLinvel(vel, false);
      toy.body.setAngvel(ang, false);
      // held still and out of the world until its turn: asleep, no gravity
      toy.body.setEnabled(false);
      toy.delay = i * STAGGER_MS;
      toy.t = 0;
      toy.touched = -1;
      toy.flight = T * 1000;
      toy.ease = null;
      toy.bounces = 0;
      toy.lastVy = vel.y;
      toy.done = false;
      this.place(toy, start, qStart);
    });
    this.active = list.length > 0;
  }

  /** Let go of these toys' bodies where they are (Tidy up carries them from there). */
  release(ids: string[]) {
    for (const id of ids) {
      const toy = this.toys.get(id);
      if (toy) this.remove(toy);
    }
    this.active = [...this.toys.values()].some((t) => !t.done);
  }

  /** No body, on its pad pose. */
  putAway(ids: string[]) {
    for (const id of ids) {
      const toy = this.toys.get(id);
      if (!toy) continue;
      this.remove(toy);
      this.place(toy, toy.rest.p, toy.rest.q);
    }
    this.active = [...this.toys.values()].some((t) => !t.done);
  }

  /** Before each physics step: the guidance forces. `dt` is the step's simulated ms. */
  beforeStep(dt: number) {
    if (!this.active) return;
    let any = false;
    for (const toy of this.toys.values()) {
      if (toy.done) continue;
      any = true;
      if (toy.ease) {
        this.glide(toy, dt);
        continue;
      }
      const b = toy.body!;
      toy.t += dt;
      if (toy.t < toy.delay) continue;
      if (!b.isEnabled()) b.setEnabled(true);
      const t = toy.t - toy.delay;
      // a touch: falling, then not
      const vy = b.linvel().y;
      if (toy.lastVy < -0.25 && vy > toy.lastVy + 0.4 && t > 120) {
        toy.bounces++;
        if (toy.touched < 0) toy.touched = t;
        if (toy.bounces <= 2) this.on.land?.(toy.id, toy.bounces);
      }
      toy.lastVy = vy;
      const p = b.translation(), lv = b.linvel(), av = b.angvel();
      const r = b.rotation();
      this.q.set(r.x, r.y, r.z, r.w);
      const err = toy.rest.q.clone().multiply(this.q.clone().invert());
      if (err.w < 0) err.set(-err.x, -err.y, -err.z, -err.w);
      const angle = 2 * Math.acos(Math.min(1, err.w));
      // The guidance (DESIGN.md: "a gentle horizontal spring that fades out after the first
      // bounce steers it there"): it blends the toy's velocities a little each step toward the ones
      // that carry it onto its pad and square to it. In the air it takes over gently in the last
      // part of the flight; after the first touch it holds a moment, then fades out.
      let a = 0;
      if (toy.touched < 0) a = 0.1 * smooth((t - toy.flight * 0.45) / (toy.flight * 0.35));
      else {
        const since = t - toy.touched;
        a = 0.12 * (1 - smooth((since - 450) / 450));
      }
      if (a > 0) {
        // in the air: the horizontal speed that reaches the pad when it lands; on the rug: a spring
        const left = toy.touched < 0 ? Math.max(0.08, (toy.flight - t) / 1000) : 1 / 6;
        b.setLinvel({ x: lv.x + a * ((toy.rest.p.x - p.x) / left - lv.x), y: lv.y, z: lv.z + a * ((toy.rest.p.z - p.z) / left - lv.z) }, true);
        const s = Math.sqrt(Math.max(1e-9, 1 - err.w * err.w));
        const turn = toy.touched < 0 ? 1 / Math.max(0.12, (toy.flight - t) / 1000) : 8;
        const want = angle > 1e-4 ? this.v.set(err.x / s, err.y / s, err.z / s).multiplyScalar(angle * turn) : this.v.set(0, 0, 0);
        b.setAngvel({ x: av.x + a * (want.x - av.x), y: av.y + a * (want.y - av.y), z: av.z + a * (want.z - av.z) }, true);
      }
      // at rest, or out of time: the last glide onto its pad
      const slow = Math.hypot(lv.x, lv.y, lv.z) < 0.04 && Math.hypot(av.x, av.y, av.z) < 0.3;
      if ((toy.touched >= 0 && t - toy.touched > 350 && slow) || t > SETTLE_MS - GLIDE_MS) {
        const pos = new THREE.Vector3(p.x, p.y, p.z);
        // the wobble on its edge (DESIGN.md): about the level line across the way it came, as
        // much as it was still rocking, never less than a little
        const across = new THREE.Vector3(toy.rest.p.x - this.box.at.x, 0, toy.rest.p.z - this.box.at.z).normalize();
        const axis = new THREE.Vector3(0, 1, 0).cross(across).normalize();
        const amp = THREE.MathUtils.clamp(0.07 + Math.hypot(av.x, av.y, av.z) * 0.04, 0.07, 0.12);
        this.remove(toy);
        toy.done = false;
        toy.ease = { p: pos, q: this.q.clone(), t: 0, axis, amp };
      }
    }
    this.active = any;
  }

  /** The last glide: from where it came to rest onto its pad, square to it, easing out, with the
   *  wobble on its edge dying away over it (it rocks on its bottom edge, so it never sinks). */
  private glide(toy: Toy, dt: number) {
    const e = toy.ease!;
    e.t += dt;
    const k = smooth(e.t / GLIDE_MS);
    const w = e.t / WOBBLE_MS;
    const tilt = w < 1 ? e.amp * Math.exp(-3.2 * w) * Math.sin(w * Math.PI * 2 * 2.5) : 0;
    this.q.slerpQuaternions(e.q, toy.rest.q, k);
    this.v.lerpVectors(e.p, toy.rest.p, k);
    if (tilt) {
      // about the edge it rocks on: the bottom edge on the side it leans to
      const r = new THREE.Quaternion().setFromAxisAngle(e.axis, tilt);
      const edge = new THREE.Vector3().crossVectors(e.axis, new THREE.Vector3(0, 1, 0)).multiplyScalar(Math.sign(tilt) * toy.footprint);
      const pivot = this.v.clone().add(edge);
      this.v.sub(pivot).applyQuaternion(r).add(pivot);
      this.q.premultiply(r);
    }
    this.place(toy, this.v, this.q);
    if (e.t >= Math.max(GLIDE_MS, WOBBLE_MS)) {
      toy.ease = null;
      toy.done = true;
      this.place(toy, toy.rest.p, toy.rest.q);
      this.on.rested?.(toy.id);
    }
  }

  /** After each physics step: the toys' nodes follow their bodies. */
  afterStep() {
    for (const toy of this.toys.values()) {
      if (!toy.body || toy.done) continue;
      const p = toy.body.translation(), r = toy.body.rotation();
      this.place(toy, this.v.set(p.x, p.y, p.z), this.q.set(r.x, r.y, r.z, r.w));
    }
  }

  dispose() {
    for (const toy of this.toys.values()) this.remove(toy);
  }

  /** Whether an arc from inside the box is above the rim, by most of the toy's size, where it
   *  crosses the box's walls. */
  private clears(p0: THREE.Vector3, v: THREE.Vector3, size: number) {
    const { at, rimY, halfX, halfZ } = this.box;
    for (let t = 0; t < 2; t += 0.005) {
      const dx = Math.abs(p0.x + v.x * t - at.x), dz = Math.abs(p0.z + v.z * t - at.z);
      if (dx > halfX + size || dz > halfZ + size) return true; // out past the walls
      // over a wall, however it is turned: above the rim
      if ((dx > halfX - size * 0.6 || dz > halfZ - size * 0.6) && p0.y + v.y * t - 0.5 * G * t * t < rimY + size * 0.6 + 0.01) return false;
    }
    return true;
  }

  private remove(toy: Toy) {
    if (toy.body) this.world.removeRigidBody(toy.body);
    toy.body = null;
    toy.done = true;
    toy.ease = null;
    toy.t = -1;
  }

  private place(toy: Toy, p: THREE.Vector3, q: THREE.Quaternion) {
    this.m.compose(p, q, toy.rest.s).premultiply(toy.parentInv);
    this.m.decompose(toy.node.position, toy.node.quaternion, toy.node.scale);
    toy.node.updateMatrixWorld(true);
  }
}
