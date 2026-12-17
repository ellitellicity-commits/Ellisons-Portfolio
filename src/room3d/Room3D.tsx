// The 3D room (Step 5, #80). Loaded only after the visitor chooses "See it in 3D", never on phones.
// The canvas fills the 2D house's stage box and starts at the 2D house's own camera
// (CAM_house2d_desktop), so the room lines up with the house's DOM over it: the wall sign's text,
// the object buttons, the hover labels and the keyboard list all keep working on top of it.
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics, RigidBody, CuboidCollider, BallCollider, CapsuleCollider, CylinderCollider, ConvexHullCollider } from '@react-three/rapier';
import { CAM_ASPECT, CAM_FWD, CAM_HFOV, CAM_POS, loadRoom, type AgxPass, type LoadedRoom, type Mood } from './look';
import { colliderSpec, type ColliderSpec } from './colliders';

/** The toys start inside the closed box, as in the 2D house: hidden until the spill. */
const TOY_GROUPS = ['toy-blocks', 'toy-flasks', 'toy-controller', 'toy-prints'];
/** Pointer parallax: the camera swings up to this far about a point on the back wall, so the wall
 *  (and the DOM text laid on it) stays put while the near things shift (DESIGN.md: ±2°). */
const PARALLAX_DEG = 2;
const PIVOT_DIST = 2.6;

export type Room3DProps = {
  mood: Mood;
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

function Scene({ mood, debug, onProgress, onReady, onError }: Room3DProps) {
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
        scene.background = new THREE.Color(0x0b0b10);
        for (const g of TOY_GROUPS) {
          const grp = r.room.groups.get(g);
          if (grp) grp.visible = Boolean(debug);
        }
        scene.add(r.room.root);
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

  // ---- the camera: the 2D house camera, the stage's own aspect, and a little pointer parallax
  const pivot = useMemo(() => CAM_POS.clone().addScaledVector(CAM_FWD, PIVOT_DIST), []);
  const pointer = useRef({ x: 0, y: 0 });
  const swing = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const on = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener('pointermove', on, { passive: true });
    return () => removeEventListener('pointermove', on);
  }, []);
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

  const off = useMemo(() => CAM_POS.clone().sub(pivot), [pivot]);
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), e: new THREE.Euler(0, 0, 0, 'YXZ'), q: new THREE.Quaternion() }), []);
  useFrame((_, dt) => {
    if (!loaded) return;
    const k = 1 - Math.exp(-dt * 4);
    swing.current.x += (pointer.current.x - swing.current.x) * k;
    swing.current.y += (pointer.current.y - swing.current.y) * k;
    const yaw = THREE.MathUtils.degToRad(-swing.current.x * PARALLAX_DEG);
    const pitch = THREE.MathUtils.degToRad(-swing.current.y * PARALLAX_DEG * 0.5);
    tmp.q.setFromEuler(tmp.e.set(pitch, yaw, 0));
    camera.position.copy(pivot).add(tmp.v.copy(off).applyQuaternion(tmp.q));
    camera.lookAt(pivot);
    loaded.agx.render(gl, scene, camera);
  }, 1);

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
