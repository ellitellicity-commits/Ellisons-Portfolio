// The 3D room (Step 5, #80). Loaded only after the visitor chooses "See it in 3D", never on phones.
// The canvas fills the 2D house's stage box and starts at the 2D house's own camera
// (CAM_house2d_desktop), so the room lines up with the house's DOM over it: the wall sign's text,
// the object buttons, the hover labels and the keyboard list all keep working on top of it.
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics, RigidBody, CuboidCollider, BallCollider, CapsuleCollider, CylinderCollider, ConvexHullCollider } from '@react-three/rapier';
import { CAM_ASPECT, CAM_HFOV, CAM_POS, loadRoom, type AgxPass, type LoadedRoom, type Mood } from './look';
import { CameraRig } from './camera';
import { ToyBox } from './toybox';
import { colliderSpec, type ColliderSpec } from './colliders';

/** The toys start inside the closed box, as in the 2D house: hidden until the spill. */
const TOY_GROUPS = ['toy-blocks', 'toy-flasks', 'toy-controller', 'toy-prints'];

/** What the 2D house tells the room: the same state drives both views. */
export type HouseState = {
  /** the toy box's lid frame: 'closed', 'open_f04' ... 'open' */
  lid: string;
  /** the hovered or focused object */
  hot: string | null;
  /** the toys out of the box (their 2D groups: block_golazo26, flask_paper ...) */
  toysOut: string[];
  /** the object whose panel is open (the camera frames it), or null */
  focus: string | null;
  /** the inviting rattle: odd while the lid is lifted */
  rattle: number;
};

export type Room3DProps = {
  mood: Mood;
  house: HouseState;
  /** dev and preview builds: show every collider (?debug=physics) */
  debug?: boolean;
  onProgress?: (f: number) => void;
  onReady?: (info: { bytes: number; pieces: number; colliders: number }) => void;
  onError?: (e: unknown) => void;
};

export default function Room3D(props: Room3DProps) {
  return (
    <Canvas
      className="room3d-canvas"
      dpr={[1, 2]}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
      flat
      camera={{ fov: 50, near: 0.02, far: 200, position: CAM_POS.toArray() }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          props.onError?.(new Error('webgl context lost'));
        });
      }}
    >
      <Suspense fallback={null}>
        <Scene {...props} />
      </Suspense>
    </Canvas>
  );
}

/** Everything that only shows later (the toys out of the box, the glint and letter overlays) is
 *  drawn once, off screen, at load: its shaders compile and its textures reach the GPU now, not in
 *  the middle of the lid opening (a 117 ms stall at the first open, check 1). */
function warmUp(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget, room: LoadedRoom) {
  const hidden: THREE.Object3D[] = [];
  room.root.traverse((o) => {
    if (!o.visible && (o.userData.pfSweep || TOY_GROUPS.some((g) => room.groups.get(g) === o.parent))) hidden.push(o);
  });
  for (const o of hidden) o.visible = true;
  gl.setRenderTarget(target);
  gl.render(scene, camera);
  gl.setRenderTarget(null);
  for (const o of hidden) o.visible = false;
}

function Scene({ mood, house, debug, onProgress, onReady, onError }: Room3DProps) {
  const { gl, scene, camera, size, viewport } = useThree();
  const [loaded, setLoaded] = useState<{ room: LoadedRoom; agx: AgxPass } | null>(null);

  // ---- load once
  useEffect(() => {
    let live = true;
    let got: { room: LoadedRoom; agx: AgxPass } | null = null;
    loadRoom(gl, onProgress)
      .then((r) => {
        if (!live) return r.room.dispose();
        got = r;
        // the toys start inside the closed box
        for (const g of TOY_GROUPS) for (const c of r.room.groups.get(g)?.children ?? []) c.visible = false;
        scene.background = new THREE.Color(0x0b0b10);
        scene.add(r.room.root);
        // preview builds: the room for checking from the browser console
        if ('preview' in document.documentElement.dataset) (window as unknown as { __room3d: unknown }).__room3d = { scene, room: r.room, gl };
        setLoaded(r);
      })
      .catch((e) => onError?.(e));
    return () => {
      live = false;
      if (got) {
        scene.remove(got.room.root);
        got.room.dispose();
        got.agx.dispose();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- mood: lightmaps, sheen, backdrops and the toys' cube map
  useEffect(() => {
    if (!loaded) return;
    loaded.room.setMood(mood);
    if (!(loaded as { ready?: boolean }).ready) {
      (loaded as { ready?: boolean }).ready = true;
      onReady?.({ ...loaded.room.stats, colliders: loaded.room.colliders.length });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, mood]);

  // ---- the camera: the 2D house camera with a little pointer parallax, and the focus shots
  const rig = useMemo(() => new CameraRig(), []);
  useEffect(() => {
    const on = (e: PointerEvent) => rig.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    addEventListener('pointermove', on, { passive: true });
    return () => removeEventListener('pointermove', on);
  }, [rig]);
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const vfov = (h: number, a: number) => THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(h / 2)) / a));
    // the stage keeps the render's 16:10, so this is the render's own vertical view; at any other
    // aspect the render's width is kept when wider, its height when taller (the stage covers, never bars)
    cam.fov = aspect >= CAM_ASPECT ? vfov(CAM_HFOV, aspect) : vfov(CAM_HFOV, CAM_ASPECT);
    cam.aspect = aspect;
    cam.near = 0.02;
    cam.updateProjectionMatrix();
    loaded?.agx.setSize(size.width * viewport.dpr, size.height * viewport.dpr);
  }, [camera, size, viewport.dpr, loaded]);

  // every clickable object by its id (the GLBs carry pf_id), for the focus shots
  const byId = useMemo(() => {
    const m = new Map<string, THREE.Object3D>();
    loaded?.room.root.traverse((o) => {
      const id = o.userData?.pf_id;
      if (typeof id === 'string' && !m.has(id)) m.set(id, o);
    });
    return m;
  }, [loaded]);
  useEffect(() => {
    if (!loaded) return;
    // the nameplate is framed with the whole lid it sits on
    const node = house.focus === 'nameplate' ? (loaded.room.root.getObjectByName('toybox__lid') ?? null) : house.focus ? (byId.get(house.focus) ?? null) : null;
    const panelFrac = house.focus && innerWidth >= 1024 ? Math.min(0.45, 440 / Math.max(1, size.width)) : 0;
    rig.focus(node, camera as THREE.PerspectiveCamera, panelFrac);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [house.focus, loaded, byId]);

  // ---- object 1: the toy box and its nameplate
  const [box, setBox] = useState<ToyBox | null>(null);
  useEffect(() => {
    const g = loaded?.room.groups.get('toybox');
    if (!g) return;
    const b = new ToyBox(g, loaded!.room.clips.get('toybox') ?? []);
    warmUp(gl, scene, camera, loaded!.agx.target, loaded!.room);
    setBox(b);
    const w = window as unknown as { __room3d?: { box?: ToyBox } };
    if (w.__room3d) w.__room3d.box = b;
    return () => b.dispose();
  }, [loaded]);
  const lidWas = useRef(house.lid);
  useEffect(() => {
    box?.setLid(lidWas.current, house.lid);
    lidWas.current = house.lid;
  }, [box, house.lid]);
  useEffect(() => box?.setHot(house.hot), [box, house.hot]);
  useEffect(() => {
    if (house.rattle % 4 === 1) box?.lift(2); // one rattle = two quick lifts
  }, [box, house.rattle]);
  // the toys out of the box: on their pads (the spill is object 2)
  useEffect(() => {
    if (!loaded) return;
    for (const g of TOY_GROUPS) {
      const grp = loaded.room.groups.get(g);
      if (!grp) continue;
      grp.visible = true;
      for (const child of grp.children) if (!child.name.startsWith('LBL_') && !child.name.startsWith('PAD_')) child.visible = Boolean(debug) || house.toysOut.includes(child.name);
    }
  }, [loaded, house.toysOut, debug]);

  const awayWas = useRef(false);
  useFrame((_, dt) => {
    if (!loaded) return;
    const ms = Math.min(100, dt * 1000);
    rig.update(camera, ms);
    box?.update(ms);
    if (rig.away !== awayWas.current) {
      awayWas.current = rig.away;
      // the house's DOM over the room (the sign's text, the object buttons, labels) lines up only at home
      if (rig.away) document.documentElement.dataset.room3dAway = '';
      else delete document.documentElement.dataset.room3dAway;
    }
    loaded.agx.render(gl, scene, camera);
  }, 1);
  useEffect(() => () => void delete document.documentElement.dataset.room3dAway, []);

  const specs = useMemo(() => {
    if (!loaded) return [] as ColliderSpec[];
    loaded.room.root.updateMatrixWorld(true);
    return loaded.room.colliders.map((c) => colliderSpec(c));
  }, [loaded]);

  if (!loaded) return null;
  return (
    <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} paused={!debug} debug={Boolean(debug)}>
      {/* Step 5 groundwork: every collider in place and fixed; the toys come alive one object at a time */}
      <RigidBody type="fixed" colliders={false}>
        {specs.map((s) => (
          <SpecCollider key={s.name} spec={s} />
        ))}
      </RigidBody>
    </Physics>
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
