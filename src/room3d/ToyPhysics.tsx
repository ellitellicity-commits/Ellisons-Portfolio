// The toys' physics (Step 5, #80): inside <Physics>, shared by the 3D room and the workbench.
// - every static collider of the loaded groups in one fixed body
// - the toy box's lid as a kinematic body that follows the lid's animation
// - the spill (spill.ts): every toy leaves the box with a real body, each with its own feel
// <Physics> stays paused: this steps the world itself, only while something moves, so an idle room
// costs nothing, and at the workbench's slow motion (the world gets that much less time a frame).
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RigidBody, CuboidCollider, BallCollider, CapsuleCollider, CylinderCollider, ConvexHullCollider, useRapier, useBeforePhysicsStep, useAfterPhysicsStep } from '@react-three/rapier';
import type RAPIER from '@dimforge/rapier3d-compat';
import { colliderSpec, type ColliderSpec } from './colliders';
import type { ColliderNode, LoadedRoom } from './look';
import { BLOCK_FEEL, Spill, type Feel, type ToyBodySource } from './spill';
import { ToyMotions } from './landings';
import { Carry } from './carry';

/** The toy groups whose toys have real bodies (objects 2 to 5, #80). */
export const PHYSICS_GROUPS = ['toy-blocks', 'toy-flasks', 'toy-controller', 'toy-prints'];

/** Each toy's own feel, all from the same box (owner, 2026-12-17: "NOT the exact same physics"). */
function feelOf(id: string, damping?: { linear?: number; angular?: number }): Feel {
  // crocheted flasks (DESIGN.md: light, restitution 0.05, damping 0.6 and 0.8 "so it flops instead
  // of bouncing"): a soft half tumble, then they rock side to side on their round bottoms like a
  // weighted toy
  if (id.startsWith('flask_'))
    return {
      turns: [0.35, 0.6],
      spin: 'tumble',
      landed: { linear: damping?.linear ?? 0.6, angular: damping?.angular ?? 0.8 },
      wobble: { ms: 1150, amp: [0.11, 0.17], cycles: 3, decay: 2.4, axis: 'side', roll: 0.06 },
      glideMs: 420,
    };
  // the controller (hard plastic, restitution 0.2): a full tumble, a clatter, a quick rock on its grips
  if (id === 'controller') return { turns: [0.7, 1.0], spin: 'tumble', wobble: { ms: 420, amp: [0.035, 0.06], cycles: 3, decay: 4, axis: 'travel' }, glideMs: 300 };
  // the photo prints: one stack flying flat, turning about the vertical; paper slaps down and lies still
  if (id === 'photo_prints') return { turns: [0.3, 0.45], spin: 'yaw', landed: { linear: 2, angular: 4 }, wobble: null, glideMs: 320 };
  return BLOCK_FEEL;
}
/** Every toy group: the toys start inside the closed box, as in the 2D house. */
export const TOY_GROUPS = ['toy-blocks', 'toy-flasks', 'toy-controller', 'toy-prints'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function ToyPhysics({
  room,
  toysOut,
  tidying = [],
  lid: lidFrame,
  showAll = false,
  speed = 1,
  drive = true,
  onLand,
  onPhysical,
  extraStatics,
}: {
  room: LoadedRoom;
  /** the toys out of the box (their 2D group names) */
  toysOut: string[];
  /** Tidy up: the toys picked up so far (each is carried into the box as it joins) */
  tidying?: string[];
  /** the lid's frame ('closed' ... 'open'): toys put away are seen in the box until it shuts */
  lid: string;
  /** ?debug=physics: every toy shown on its pad */
  showAll?: boolean;
  /** 1, or the workbench's slow motion (0.5, 0.25) */
  speed?: number;
  /** false while <Physics> runs on its own (?debug=physics) */
  drive?: boolean;
  onLand?: (toy: string, bounce: number) => void;
  onPhysical?: (ids: string[]) => void;
  /** fixed colliders besides the loaded groups' own (the workbench's floor and rug walls) */
  extraStatics?: ColliderSpec[];
}) {
  const { world, rapier, step } = useRapier();
  const statics = useMemo(() => {
    room.root.updateMatrixWorld(true);
    return [...room.colliders.filter((c) => (c.userData.body ?? 'static') === 'static').map((c) => colliderSpec(c)), ...(extraStatics ?? [])];
  }, [room, extraStatics]);

  // ---- the lid: a kinematic body that follows the animated lid
  const lid = useMemo(() => {
    const cols = room.colliders.filter((c) => c.userData.body === 'kinematic');
    return cols.map((c) => {
      c.updateWorldMatrix(true, false);
      const spec = colliderSpec(c, c.matrixWorld);
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      c.matrixWorld.decompose(p, q, sc);
      // where the lid is now: a body made at the origin would sweep the room on its first step
      const body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z).setRotation(q));
      if (spec.shape.kind === 'cuboid') {
        world.createCollider(
          rapier.ColliderDesc.cuboid(...spec.shape.half).setTranslation(...spec.position).setFriction(spec.friction).setRestitution(spec.restitution),
          body,
        );
      }
      return { node: c, body, collider: body.collider(0) };
    });
  }, [room, world, rapier]);
  useEffect(() => () => lid.forEach((l) => world.getRigidBody(l.body.handle) && world.removeRigidBody(l.body)), [lid, world]);

  // ---- the toys with bodies
  const onLandRef = useRef(onLand);
  onLandRef.current = onLand;
  const motions = useMemo(() => new ToyMotions(room.groups), [room]);
  const spill = useMemo(() => {
    const sources = new Map<string, ToyBodySource>();
    // each toy's colliders: its own, or its parts' (each print of the stack has its own)
    const toyNodes = new Set(PHYSICS_GROUPS.flatMap((g) => room.groups.get(g)?.children ?? []));
    const colsBy = new Map<THREE.Object3D, ColliderNode[]>();
    for (const c of room.colliders) {
      if (c.userData.body !== 'dynamic') continue;
      let n = c.parent;
      while (n && !toyNodes.has(n)) n = n.parent;
      if (n) colsBy.set(n, [...(colsBy.get(n) ?? []), c]);
    }
    // the prints fly as one squared-up stack: their colliders are taken so
    for (const id of colsBy.keys()) motions.stack(id.name, true);
    for (const node of toyNodes) {
      const colliders = colsBy.get(node);
      if (!colliders?.length) continue;
      const extraBoxes = node.children.filter((c) => /__wave_/.test(c.name));
      const first = colliderSpec(colliders[0]!);
      sources.set(node.name, { node, colliders, extraBoxes, feel: feelOf(node.name, { linear: first.linearDamping, angular: first.angularDamping }) });
    }
    const box = room.root.getObjectByName('toybox');
    const at = box ? box.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(1.82, 0.012, -0.9);
    // the inside of the box (COL_toybox_*): floor about 10 cm up, 41 x 20 cm half-sizes
    const made = new Spill(rapier as typeof RAPIER, world, sources, { at, floorY: at.y + 0.1, rimY: at.y + 0.5, halfX: 0.41, halfZ: 0.2 }, {
      land: (id, n) => {
        motions.landed(id, n);
        onLandRef.current?.(id, n);
      },
      rested: (id) => motions.rested(id),
    });
    for (const id of colsBy.keys()) motions.stack(id.name, false); // fanned on their pad, as made
    return made;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, world, rapier]);
  useEffect(() => {
    if ('preview' in document.documentElement.dataset) (window as unknown as { __spill?: Spill }).__spill = spill; // test builds: for probes
    onPhysical?.(spill.ids());
    return () => spill.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spill]);

  // ---- every toy: its pad pose (as loaded), and the carry back into the box
  const toys = useMemo(() => {
    const map = new Map<string, { node: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }>();
    for (const g of TOY_GROUPS)
      for (const node of room.groups.get(g)?.children ?? [])
        if (!/^(LBL|PAD)_/.test(node.name)) map.set(node.name, { node, p: node.position.clone(), q: node.quaternion.clone(), s: node.scale.clone() });
    return map;
  }, [room]);
  const carry = useMemo(() => {
    const box = room.root.getObjectByName('toybox');
    const at = box ? box.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(1.82, 0.012, -0.9);
    return new Carry({ at, floorY: at.y + 0.1, rimY: at.y + 0.5, halfX: 0.41, halfZ: 0.2 });
  }, [room]);
  const onPad = (id: string) => {
    const t = toys.get(id);
    if (!t) return;
    motions.stop(id);
    t.node.position.copy(t.p);
    t.node.quaternion.copy(t.q);
    t.node.scale.copy(t.s);
    t.node.updateMatrixWorld(true);
  };
  const pickUp = (id: string) => {
    const t = toys.get(id);
    if (!t || carry.carrying(id) || carry.inBox.has(id)) return;
    if (spill.has(id)) spill.release([id]); // its body let go, where it is
    motions.stop(id);
    if (reduced()) return; // no carry: it is simply gone
    carry.start(id, t.node);
  };

  // toys that come out now leave the box; toys picked up (Tidy up) or gone back are carried in. At
  // mount, toys already out stay on their pads (the room opened after the spill). Before the next
  // frame is drawn (a layout effect): a toy just out is never seen for a frame on its pad first
  const was = useRef<string[] | null>(null);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = toysOut;
    if (!before) return;
    const out = toysOut.filter((t) => !before.includes(t));
    const back = before.filter((t) => !toysOut.includes(t));
    for (const id of back) pickUp(id); // (put back some other way than Tidy up: carried in now)
    if (!toysOut.length) motions.reset();
    if (out.length) {
      for (const id of out) carry.forget(id);
      const flying = reduced() ? [] : out.filter((t) => spill.has(t));
      for (const id of out) if (!flying.includes(id)) onPad(id); // reduced motion: on its pad
      for (const id of flying) motions.launched(id);
      if (flying.length) spill.launch(flying);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toysOut, spill, motions, carry]);
  useEffect(() => {
    for (const id of tidying) pickUp(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tidying]);

  // the world steps while the toys move, or the lid does (it pushes them)
  const lidWas = useRef(new THREE.Matrix4());
  useFrame((_, dt) => {
    if (motions.busy) motions.update(Math.min(dt, 0.1) * 1000 * speed);
    if (carry.busy) carry.update(Math.min(dt, 0.1) * 1000 * speed);
    // who is seen: the toys out (once they leave the box: none hangs still in it, waiting its
    // turn), those being carried, and those lying in the box until it shuts
    for (const [id, t] of toys) t.node.visible = showAll || (toysOut.includes(id) && !spill.waiting(id)) || carry.carrying(id) || (carry.inBox.has(id) && lidFrame !== 'closed');
    if (!drive) return;
    let lidMoved = false;
    for (const l of lid) {
      l.node.updateWorldMatrix(true, false);
      if (!l.node.matrixWorld.equals(lidWas.current)) lidMoved = true;
      lidWas.current.copy(l.node.matrixWorld);
    }
    // the swinging lid passes through the toys (it would bat them across the room); it is solid
    // only while it is still, open or shut
    for (const l of lid) if (l.collider.isEnabled() === lidMoved) l.collider.setEnabled(!lidMoved);
    if (spill.active || lidMoved) step(Math.min(dt, 0.1) * speed);
  });

  const lidM = useRef({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() });
  useBeforePhysicsStep(() => {
    for (const l of lid) {
      l.node.updateWorldMatrix(true, false);
      l.node.matrixWorld.decompose(lidM.current.p, lidM.current.q, lidM.current.s);
      l.body.setNextKinematicTranslation(lidM.current.p);
      l.body.setNextKinematicRotation(lidM.current.q);
    }
    spill.beforeStep(1000 / 60);
  });
  useAfterPhysicsStep(() => spill.afterStep());

  return (
    <RigidBody type="fixed" colliders={false}>
      {statics.map((s) => (
        <SpecCollider key={s.name} spec={s} />
      ))}
    </RigidBody>
  );
}

function SpecCollider({ spec }: { spec: ColliderSpec }) {
  const common = { position: spec.position, quaternion: spec.rotation, friction: spec.friction, restitution: spec.restitution, name: spec.name } as const;
  const sh = spec.shape;
  switch (sh.kind) {
    case 'cuboid':
      return <CuboidCollider args={sh.half} {...common} />;
    case 'ball':
      return <BallCollider args={[sh.radius]} {...common} />;
    case 'capsule':
      return <CapsuleCollider args={[sh.halfHeight, sh.radius]} {...common} />;
    case 'cylinder':
      return <CylinderCollider args={[sh.halfHeight, sh.radius]} {...common} />;
    case 'hull':
      return <ConvexHullCollider args={[sh.points]} {...common} />;
  }
}
