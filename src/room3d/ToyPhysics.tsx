// The toys' physics (Step 5, #80): inside <Physics>, shared by the 3D room and the workbench.
// - every static collider of the loaded groups in one fixed body
// - the toy box's lid as a kinematic body that follows the lid's animation
// - the spill (spill.ts): every toy leaves the box with a real body, each with its own feel
// <Physics> stays paused: this steps the world itself, only while something moves, so an idle room
// costs nothing, and at the workbench's slow motion (the world gets that much less time a frame).
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RigidBody, CuboidCollider, BallCollider, CapsuleCollider, CylinderCollider, ConvexHullCollider, useRapier, useBeforePhysicsStep, useAfterPhysicsStep } from '@react-three/rapier';
import type RAPIER from '@dimforge/rapier3d-compat';
import { colliderSpec, type ColliderSpec } from './colliders';
import { CAM_FWD, CAM_POS, type ColliderNode, type LoadedRoom } from './look';
import { BLOCK_FEEL, Spill, type Feel, type ToyBodySource } from './spill';
import { ToyMotions } from './landings';
import { letGo } from './bodies';
import { Carry } from './carry';
import { Pile } from './pile';
import { Play } from './play';
import { boundsOf, ContactShadows } from './shadows';
import { BEHIND_BOX, floorAt, FURNITURE, RUG, WALLS, YARD } from './floor';
import type { ToyBox } from './toybox';

/** The hand (object 7, #80): the house's pointer events on a toy's button, or the workbench's on the
 *  toy itself. A press becomes a drag past 6 px, or held 300 ms. */
export type Hands = {
  /** false: not a toy that can be picked up now */
  down: (id: string, e: PointerEvent) => boolean;
  move: (e: PointerEvent) => { moved: boolean; over: boolean };
  /** true: it was a drag, not a click */
  up: () => boolean;
  /** the workbench: a throw, without a hand (m/s) */
  toss: (id: string, v: THREE.Vector3) => void;
  /** the photo prints' paper where it is on the screen now (px, eight numbers a print), and their stack
   *  shuffled with the gallery's pile (1: Next, -1: Previous) */
  prints: () => Record<string, number[]>;
  riffle: (dir: 1 | -1) => void;
};
/** Where a toy that no longer lies on its pad is in the picture: its outline and bounds, 0 to 1, and
 *  how near it is, as the house's layers count it (the box 61, the mailbox 84): the nearest gets the click. */
export type MovedToy = { shape: number[]; hit: [number, number, number, number]; z: number };

const DRAG_PX = 6;
const HOLD_MS = 300;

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
  hot = null,
  lean = null,
  open = null,
  lid: lidFrame,
  showAll = false,
  speed = 1,
  drive = true,
  onLand,
  onPhysical,
  extraStatics,
  box: toyBox,
  hands,
  onMoved,
  onBoxed,
  onSound,
  onError,
}: {
  room: LoadedRoom;
  /** the toys out of the box (their 2D group names) */
  toysOut: string[];
  /** Tidy up: the toys picked up so far (each is carried into the box as it joins) */
  tidying?: string[];
  /** the hovered or focused object, and the one whose panel is open: the toys answer both */
  hot?: string | null;
  /** the object with the keyboard's focus */
  lean?: string | null;
  open?: string | null;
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
  /** fixed colliders besides the loaded groups' own (the workbench's floor) */
  extraStatics?: ColliderSpec[];
  /** the toy box: its rim glows under a held toy, and it hops as one drops in */
  box?: ToyBox | null;
  /** filled with the hand while this is mounted */
  hands?: { current: Hands | null };
  /** a toy came to rest away from its pad (or is back on it: null) */
  onMoved?: (id: string, at: MovedToy | null) => void;
  /** a toy was dropped or thrown into the box */
  onBoxed?: (id: string) => void;
  /** the pile's ticks and clatter, the controller's click face down */
  onSound?: (name: string, opts?: { tier?: 0 | 1 | 2 }) => void;
  /** the physics failed (it cannot go on): the room is opened again */
  onError?: (e: unknown) => void;
}) {
  const { world, rapier, step } = useRapier();
  const { camera, gl, scene } = useThree();
  const statics = useMemo(() => {
    room.root.updateMatrixWorld(true);
    // the rug's own soft walls (COL_rug_wall_*) are left out: toys and pieces may leave the rug
    // (owner, 2026-12-17). The walls of the room and its furniture stop them instead (floor.ts)
    const all = [...room.colliders.filter((c) => (c.userData.body ?? 'static') === 'static' && !/rug_wall/.test(c.name)).map((c) => colliderSpec(c)), ...WALLS, ...(extraStatics ?? [])];
    if (room.groups.get('toybox')) all.push(BEHIND_BOX);
    if (room.groups.get('furniture')) all.push(...FURNITURE);
    // the parked engine has no collider of its own: a box round it, so no toy comes to rest inside it
    const engine = room.groups.get('bridge')?.visible ? room.root.getObjectByName('bridge__engine') : null;
    if (engine) {
      const b = new THREE.Box3().setFromObject(engine);
      const c = b.getCenter(new THREE.Vector3()), h = b.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      all.push({ name: 'engine', asset: 'bridge', body: 'static', material: 'wood', shape: { kind: 'cuboid', half: [h.x, h.y, h.z] }, position: [c.x, c.y, c.z], rotation: [0, 0, 0, 1], friction: 0.6, restitution: 0.15 });
    }
    return all;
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
  useEffect(() => () => lid.forEach((l) => letGo(world, l.body)), [lid, world]);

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
    const q = box ? box.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
    return new Carry({ at, q, floorY: at.y + 0.1, rimY: at.y + 0.5, halfX: 0.41, halfZ: 0.2 });
  }, [room]);

  // ---- objects 6 and 7: the pile's reactions, and toys in the hand, thrown and knocked
  const say = useRef({ onMoved, onBoxed, onSound, toyBox });
  say.current = { onMoved, onBoxed, onSound, toyBox };
  // the soft contact shadows: the pile's pieces first, then the toys
  const pieces = room.pile?.pieces.length ?? 0;
  const shadows = useMemo(() => new ContactShadows(pieces + toys.size, room.groups.get('room-shell') ? floorAt : () => RUG.y), [pieces, toys, room]);
  const toyBounds = useMemo(() => new Map([...toys.keys()].flatMap((id) => {
    const parts = spill.parts(id);
    return parts ? [[id, boundsOf(parts.pts, parts.rest.q)] as const] : [];
  })), [toys, spill]);
  useLayoutEffect(() => {
    scene.add(shadows.mesh);
    return () => {
      scene.remove(shadows.mesh);
      shadows.dispose();
    };
  }, [scene, shadows]);
  const pile = useMemo(
    // DESIGN.md's pool: 64 bodies, fewer on a smaller machine, none under reduced motion
    () => (room.pile ? new Pile(rapier as typeof RAPIER, world, room.pile, reduced() ? 0 : (navigator.hardwareConcurrency ?? 8) <= 4 ? 40 : 64, (name, tier) => say.current.onSound?.(name, { tier }), shadows) : null),
    [room, world, rapier, shadows],
  );
  const playRef = useRef<Play | null>(null);
  // how far the prints reach fanned out, as made, in their stack's own frame
  const fans = useMemo(() => new Map([...toys].filter(([id]) => id === 'photo_prints').map(([id, t]) => {
    t.node.updateWorldMatrix(true, true);
    const back = t.node.matrixWorld.clone().invert(), box = new THREE.Box3(), m = new THREE.Matrix4();
    t.node.traverse((o) => {
      const g = (o as THREE.Mesh).isMesh && !o.name.startsWith('COL_') ? (o as THREE.Mesh).geometry : null;
      if (!g) return;
      if (!g.boundingBox) g.computeBoundingBox();
      box.union(g.boundingBox!.clone().applyMatrix4(m.multiplyMatrices(back, o.matrixWorld)));
    });
    return [id, box] as const;
  })), [toys]);
  const play = useMemo(() => {
    const node = room.root.getObjectByName('toybox');
    const at = node ? node.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(1.82, 0.012, -0.9);
    const q = node ? node.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
    return new Play(rapier as typeof RAPIER, world, { at, q, floorY: at.y + 0.1, rimY: at.y + 0.5, halfX: 0.41, halfZ: 0.2 }, { ...YARD, y: RUG.y }, {
      land: (id, n) => {
        motions.landed(id, n);
        onLandRef.current?.(id, n);
      },
      knocked: (id) => motions.knocked(id),
      rested: (id, moved, faceDown) => {
        // the prints fan out only where there is room: against the box or a toy they stay a stack
        const fan = fans.get(id);
        const room = !fan || playRef.current!.roomFor(id, fan.getCenter(new THREE.Vector3()), fan.getSize(new THREE.Vector3()).multiplyScalar(0.5));
        if (!moved) return motions.settled(id, room);
        motions.rested(id, room);
        if (id === 'controller' && faceDown) say.current.onSound?.('controller-click'); // DESIGN.md: a button pressed by the rug
        say.current.onMoved?.(id, outline(id));
      },
      boxed: (id) => {
        const t = toys.get(id);
        if (!t) return;
        carry.drop(id, t.node, () => {
          say.current.toyBox?.hop();
          say.current.onMoved?.(id, null);
          say.current.onBoxed?.(id);
        }, toyBounds.get(id));
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, world, rapier, toys, carry, motions]);
  playRef.current = play;
  useEffect(() => {
    if ('preview' in document.documentElement.dataset) Object.assign(window, { __play: play, __pile: pile }); // test builds: for probes
    return () => {
      play.clear();
      pile?.dispose();
    };
  }, [play, pile]);

  /** Where a toy lies in the picture as the house camera sees it: the house's button, label and
   *  outline go there (the house's DOM lines up with that camera). */
  const outline = (id: string): MovedToy | null => {
    const parts = spill.parts(id);
    if (!parts) return null;
    const cam = (camera as THREE.PerspectiveCamera).clone();
    cam.position.copy(CAM_POS);
    cam.lookAt(CAM_POS.clone().add(CAM_FWD));
    cam.updateMatrixWorld(true);
    // its points are at the size it is drawn, so its own scale is left out
    const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion();
    parts.node.matrixWorld.decompose(p0, q0, new THREE.Vector3());
    const pts = parts.pts.map((p) => p.clone().applyQuaternion(q0).add(p0).project(cam)).map((p) => [p.x / 2 + 0.5, 0.5 - p.y / 2] as const);
    const hull = convexHull(pts);
    const xs = hull.map((p) => p[0]), ys = hull.map((p) => p[1]);
    return { shape: hull.flat(), hit: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], z: Math.max(45, Math.round(84 + (p0.z + 0.3) * 40)) };
  };

  // while a toy is in play, every other toy out on the rug has a body too: they can be knocked
  const outNow = useRef(toysOut);
  outNow.current = toysOut;
  const join = () => {
    for (const id of outNow.current) {
      if (play.has(id) || spill.flying(id) || carry.carrying(id) || carry.inBox.has(id)) continue;
      motions.drop(id); // held up for its panel: it lies on the rug again, as its body does
      const parts = spill.parts(id);
      if (parts) play.add(id, parts);
    }
  };
  const pointer = useRef({ x: 0, y: 0 });
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const busyTidy = useRef(false);
  busyTidy.current = tidying.length > 0;
  useEffect(() => {
    if (!hands) return;
    let press: { id: string; x: number; y: number; moved: boolean; timer: number } | null = null;
    const aim = (e: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      pointer.current = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((e.clientY - r.top) / r.height) * 2 };
    };
    const lift = () => {
      const p = press;
      if (!p || p.moved) return;
      p.moved = true;
      clearTimeout(p.timer);
      motions.stop(p.id);
      if (spill.flying(p.id)) spill.release([p.id]); // caught in the air, or before it settled
      join();
      motions.gathered(p.id);
      play.grab(p.id);
    };
    hands.current = {
      down: (id, e) => {
        if (!outNow.current.includes(id) || busyTidy.current || carry.carrying(id) || carry.inBox.has(id) || !spill.has(id) || spill.airborne(id)) return false;
        if (press) clearTimeout(press.timer);
        aim(e);
        press = { id, x: e.clientX, y: e.clientY, moved: false, timer: window.setTimeout(lift, HOLD_MS) };
        return true;
      },
      move: (e) => {
        if (!press) return { moved: false, over: false };
        aim(e);
        if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) >= DRAG_PX) lift();
        return { moved: press.moved, over: play.over };
      },
      up: () => {
        const p = press;
        press = null;
        if (!p) return false;
        clearTimeout(p.timer);
        if (!p.moved) return false;
        const into = play.drop(!reduced());
        if (!into && reduced()) {
          // no throws under reduced motion: back on its pad
          play.remove(p.id);
          onPad(p.id);
          say.current.onMoved?.(p.id, null);
        }
        return true;
      },
      toss: (id, v) => {
        motions.stop(id);
        if (spill.flying(id)) spill.release([id]);
        join();
        motions.gathered(id);
        play.toss(id, v);
      },
      prints: () => {
        const r = gl.domElement.getBoundingClientRect(), v = new THREE.Vector3();
        camera.updateMatrixWorld();
        return Object.fromEntries([...motions.prints.corners()].map(([name, at]) => [name, at.flatMap((c) => {
          v.copy(c).project(camera);
          return [r.left + (v.x / 2 + 0.5) * r.width, r.top + (0.5 - v.y / 2) * r.height];
        })]));
      },
      riffle: (dir) => motions.prints.riffle(dir),
    };
    return () => {
      if (press) clearTimeout(press.timer);
      hands.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hands, gl, camera, play, spill, motions, carry]);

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
    play.remove(id);
    motions.stop(id);
    if (reduced()) return; // no carry: it is simply gone
    carry.start(id, t.node, toyBounds.get(id));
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
    for (const id of [...back, ...out]) {
      play.remove(id);
      say.current.onMoved?.(id, null);
    }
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

  // hover, focus and tap, and the open panel: only for a toy that lies still on the rug
  const lying = (id: string | null) => (id && toysOut.includes(id) && !tidying.length && !spill.flying(id) && !carry.carrying(id) && !play.holding(id) ? id : null);
  useEffect(() => {
    if (!reduced()) motions.hot(lying(hot));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hot, motions]);
  useEffect(() => {
    motions.lean(reduced() ? null : lying(lean));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lean, motions]);
  useEffect(() => {
    motions.present(lying(open), reduced());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, motions, toysOut]);

  // where the pointer is, for the controller's sticks (a tap counts: they lean toward it)
  const eye = useRef<THREE.Vector2 | null>(null);
  useEffect(() => {
    const on = (e: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      (eye.current ??= new THREE.Vector2()).set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    };
    const types = ['pointermove', 'pointerdown'] as const;
    for (const t of types) addEventListener(t, on, { passive: true, capture: true });
    return () => types.forEach((t) => removeEventListener(t, on, { capture: true }));
  }, [gl]);

  const shade = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }), []);
  // the world steps while the toys move, or the lid does (it pushes them)
  const lidWas = useRef(new THREE.Matrix4());
  const failed = useRef(false);
  useFrame((_, dt) => {
    if (motions.controller.following && eye.current) {
      ray.setFromCamera(eye.current, camera);
      motions.controller.aim(ray.ray);
    }
    if (motions.busy) motions.update(Math.min(dt, 0.1) * 1000 * speed);
    if (carry.busy) carry.update(Math.min(dt, 0.1) * 1000 * speed);
    // who is seen: the toys out (once they leave the box: none hangs still in it, waiting its
    // turn), those being carried, and those lying in the box until it shuts
    for (const [id, t] of toys) t.node.visible = showAll || (toysOut.includes(id) && !spill.waiting(id)) || carry.carrying(id) || (carry.inBox.has(id) && lidFrame !== 'closed');
    let i = pieces;
    for (const [id, t] of toys) {
      const box = t.node.visible && !carry.inBox.has(id) ? toyBounds.get(id) : undefined;
      if (box) {
        t.node.updateWorldMatrix(true, false);
        t.node.matrixWorld.decompose(shade.p, shade.q, shade.s);
      }
      shadows.set(i++, box ?? null, shade.p, shade.q);
    }
    shadows.flush();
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
    if (play.active) join();
    if (play.holding()) {
      ray.setFromCamera(new THREE.Vector2(pointer.current.x, pointer.current.y), camera);
      play.reach(ray.ray.origin, ray.ray.direction, lidFrame !== 'closed');
    }
    toyBox?.glow(play.over);
    if (failed.current || !(spill.active || lidMoved || play.active || pile?.active)) return;
    try {
      step(Math.min(dt, 0.1) * speed);
    } catch (e) {
      // a physics engine that threw throws on every step after it: never again in this room
      failed.current = true;
      onError?.(e);
    }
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
    play.beforeStep(1000 / 60);
    if (pile && (pile.active || spill.active || play.active)) pile.beforeStep(1000 / 60, [...spill.pushers(), ...play.pushers()]);
  });
  useAfterPhysicsStep(() => {
    spill.afterStep();
    play.afterStep();
    pile?.afterStep();
  });

  return (
    <RigidBody type="fixed" colliders={false}>
      {statics.map((s) => (
        <SpecCollider key={s.name} spec={s} />
      ))}
    </RigidBody>
  );
}

/** The smallest convex outline round some points (Andrew's monotone chain). */
function convexHull(pts: (readonly [number, number])[]) {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: typeof s) => {
    const out: (readonly [number, number])[] = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out.at(-2)!, out.at(-1)!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(s), ...half(s.reverse())];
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
