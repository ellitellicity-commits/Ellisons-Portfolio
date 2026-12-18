// The workbench (Step 5, #80): one object on its own, for the owner's per-object review (owner,
// 2026-12-17: "first show me how it moves on its own, just as the model itself without the room").
// Test builds only (html[data-preview]), at /?bench=<object>. Never on the live site.
//
// - 3D model: only that object's GLB, with its baked light, on a plain stage. Drag to turn it,
//   scroll to come closer, a button per motion, and slow motion (1/2, 1/4) to see every frame.
// - Flat house frames: the same object's rendered 2D frames on the same plain stage, played with
//   the house's own timings, or stepped one frame at a time.
// After the owner approves a motion here, a short check in the full room follows (the fit with the
// flat house, the focus shot, collisions with the furniture).
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CAM_FWD, loadRoom, warmUp, type AgxPass, type LoadedRoom, type Mood } from './look';
import { ToyBox } from './toybox';
import { PHYSICS_GROUPS, ToyPhysics } from './ToyPhysics';
import { TIDY_STRIDE, tidyLength } from '../house/tidy';
import type { ColliderSpec } from './colliders';
import './bench.css';

// The house's own timings (src/house/motion.ts, House.tsx), copied rather than imported: sharing
// those modules split the house's code into one more chunk and grew it (#82)
const LID_FRAMES = ['closed', 'open_f04', 'open_f08', 'open_f12', 'open'];
const LID_TIMES = [0, 90, 200, 340, 600];
const CLOSE_TIMES = [0, 80, 170, 280, 420];
function flipbook(frames: string[], times: number[], show: (f: string) => void) {
  const timers = frames.map((f, i) => setTimeout(() => show(f), times[i]));
  return () => timers.forEach(clearTimeout);
}
type Layer2D = { rect: [number, number, number, number]; file: string };
/** The object's rendered frames, by state (the layout JSON, as src/house/layout.ts reads it). */
async function frames2d(group: string, mood: Mood): Promise<Record<string, Layer2D>> {
  const ab = (await import('../generated/house2d-layout-desktop.json')).default as unknown as { layers: Record<string, Record<string, { rect: Layer2D['rect'] }>> };
  const out: Record<string, Layer2D> = {};
  for (const [id, l] of Object.entries(ab.layers[mood] ?? {}))
    if (id.startsWith(`${group}__`)) out[id.slice(group.length + 2)] = { rect: l.rect, file: `/art/house2d/${mood}/desktop/${id}` };
  return out;
}

type Action = { id: string; label: string; hint: string };
type BenchObject = { title: string; groups: string[]; group2d?: string; actions: Action[]; note?: string };

// the room's floor under the rug and the rug's soft walls (room-shell.glb's COL_rug_*), so toys land
// and stay on a rug-sized patch with no room drawn round them
const cuboid = (name: string, position: [number, number, number], half: [number, number, number]): ColliderSpec => ({
  name, asset: 'bench', body: 'static', material: 'rug', shape: { kind: 'cuboid', half }, position, rotation: [0, 0, 0, 1], friction: 0.85, restitution: 0.15,
});
const GROUND: ColliderSpec[] = [
  cuboid('bench_floor', [1.55, -0.038, -0.9], [2.5, 0.05, 2.5]),
  cuboid('bench_rug_wall_1', [0.525, 0.137, -0.9], [0.025, 0.125, 0.8]),
  cuboid('bench_rug_wall_2', [2.575, 0.137, -0.9], [0.025, 0.125, 0.8]),
  cuboid('bench_rug_wall_3', [1.55, 0.137, -0.125], [1, 0.125, 0.025]),
  cuboid('bench_rug_wall_4', [1.55, 0.137, -1.675], [1, 0.125, 0.025]),
];

const OBJECTS: Record<string, BenchObject> = {
  toybox: {
    title: 'Toy box and nameplate',
    groups: ['toybox'],
    group2d: 'toybox',
    actions: [
      { id: 'hover', label: 'Hover', hint: 'The lid lifts slightly and settles' },
      { id: 'open', label: 'Open', hint: 'The lid swings open, the brass stays unfold' },
      { id: 'first', label: 'Open as a first visit', hint: 'Open, and the letters light up left to right' },
      { id: 'close', label: 'Close', hint: 'The lid comes down, the box jolts' },
      { id: 'rattle', label: 'Inviting rattle', hint: 'Two quick lifts, as at 8, 28 and 48 seconds' },
      { id: 'glint', label: 'Nameplate glint', hint: 'A highlight crosses the brass once' },
    ],
  },
  blocks: {
    title: 'The spill, with the building blocks',
    groups: ['toybox', 'toy-blocks'],
    actions: [
      { id: 'spill', label: 'Open and spill', hint: 'The lid opens; at 250 ms the blocks leave the box on real arcs, tumble, bounce and settle on their pads' },
      { id: 'putback', label: 'Put back', hint: 'As Tidy up: one at a time, as a kid puts them back, then the lid shuts' },
      { id: 'again', label: 'Spill again', hint: 'Put back, then spill' },
    ],
    note: 'The rug is not drawn: the blocks land on its floor and its soft walls, where the room has them.',
  },
  flasks: {
    title: 'Crocheted flasks',
    groups: ['toybox', 'toy-flasks'],
    actions: [
      { id: 'spill', label: 'Open and spill', hint: 'The flasks leave the box on a soft half tumble, flop down without bouncing, rock side to side like weighted toys, then blink once' },
      { id: 'putback', label: 'Put back', hint: 'As Tidy up: one at a time, then the lid shuts' },
      { id: 'again', label: 'Spill again', hint: 'Put back, then spill' },
    ],
    note: 'The rug is not drawn: the flasks land on its floor and its soft walls, where the room has them.',
  },
  controller: {
    title: 'Controller',
    groups: ['toybox', 'toy-controller'],
    actions: [
      { id: 'spill', label: 'Open and spill', hint: 'The controller tumbles out end over end, clatters on the rug, rocks on its grips, then gives a short rumble' },
      { id: 'putback', label: 'Put back', hint: 'As Tidy up, then the lid shuts' },
      { id: 'again', label: 'Spill again', hint: 'Put back, then spill' },
    ],
    note: 'The rug is not drawn: the controller lands on its floor and its soft walls, where the room has them.',
  },
  prints: {
    title: 'Photo prints',
    groups: ['toybox', 'toy-prints'],
    actions: [
      { id: 'spill', label: 'Open and spill', hint: 'The prints fly out as one neat stack, turning flat in the air, slap down and fan out into their places' },
      { id: 'putback', label: 'Put back', hint: 'As Tidy up, then the lid shuts' },
      { id: 'again', label: 'Spill again', hint: 'Put back, then spill' },
    ],
    note: 'The rug is not drawn: the prints land on its floor and its soft walls, where the room has them.',
  },
  spill: {
    title: 'The whole spill',
    groups: ['toybox', 'toy-blocks', 'toy-flasks', 'toy-controller', 'toy-prints'],
    actions: [
      { id: 'spill', label: 'Open and spill', hint: 'Every toy leaves the box, each with its own feel, and they bump into each other on the way' },
      { id: 'putback', label: 'Put back', hint: 'As Tidy up: one at a time, nearest the box first, then the lid shuts' },
      { id: 'again', label: 'Spill again', hint: 'Put back, then spill' },
    ],
    note: 'All eight toys together, as in the room. The rug is not drawn.',
  },
};

const SPEEDS = [1, 0.5, 0.25];
const BG = new THREE.Color().setRGB(0.32, 0.3, 0.28, THREE.SRGBColorSpace); // a plain warm grey stage

// ---------------------------------------------------------------- the 3D stage
type Cmd = { id: string; n: number };

function Stage3D({ obj, mood, speed, turn, cmd, resetN, onBusy }: { obj: BenchObject; mood: Mood; speed: number; turn: boolean; cmd: Cmd | null; resetN: number; onBusy: (s: string) => void }) {
  const { gl, scene, camera } = useThree();
  const [loaded, setLoaded] = useState<{ room: LoadedRoom; agx: AgxPass } | null>(null);
  const controls = useMemo(() => new OrbitControls(camera, gl.domElement), [camera, gl]);
  const home = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    let live = true;
    let got: { room: LoadedRoom; agx: AgxPass } | null = null;
    onBusy('Loading the model');
    loadRoom(gl, undefined, { only: obj.groups })
      .then((r) => {
        if (!live) return r.room.dispose();
        got = r;
        scene.background = BG;
        scene.add(r.room.root);
        r.room.root.updateMatrixWorld(true);
        // the toys start inside the closed box
        for (const g of PHYSICS_GROUPS) for (const c of r.room.groups.get(g)?.children ?? []) if (!/^(LBL|PAD)_/.test(c.name)) c.visible = false;
        // frame it from the house camera's direction, a little above
        const box = new THREE.Box3();
        for (const g of obj.groups)
          r.room.groups.get(g)?.traverse((o) => {
            if ((o as THREE.Mesh).isMesh && !o.name.startsWith('COL_')) box.expandByObject(o);
          });
        const c = box.getCenter(new THREE.Vector3());
        const radius = box.getSize(new THREE.Vector3()).length() / 2;
        const dir = new THREE.Vector3(...CAM_FWD).setY(-0.35).normalize();
        const cam = camera as THREE.PerspectiveCamera;
        cam.fov = 30;
        cam.near = 0.01;
        cam.far = 50;
        cam.updateProjectionMatrix();
        const dist = radius / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.15;
        home.current = { pos: c.clone().addScaledVector(dir, -dist), target: c };
        camera.position.copy(home.current.pos);
        controls.target.copy(c);
        controls.enableDamping = true;
        controls.minDistance = radius * 0.8;
        controls.maxDistance = radius * 8;
        controls.update();
        // the floor it stands on, and a soft contact shadow under it
        const floor = new THREE.Mesh(new THREE.CircleGeometry(radius * 6, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.26, 0.245, 0.23, THREE.SRGBColorSpace) }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(c.x, box.min.y - 0.0005, c.z);
        floor.name = 'bench:floor';
        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
        shadow.rotation.x = -Math.PI / 2;
        const size = box.getSize(new THREE.Vector3());
        shadow.scale.set(size.x * 1.6, size.z * 1.6, 1);
        shadow.position.set(c.x, box.min.y, c.z);
        shadow.name = 'bench:shadow';
        scene.add(floor, shadow);
        r.room.setMood(mood); // its light now: it picks the shaders the warm-up compiles
        setLoaded(r);
        onBusy('');
      })
      .catch((e) => onBusy(`Could not load the model: ${String(e)}`));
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
  useEffect(() => () => controls.dispose(), [controls]);
  useEffect(() => loaded?.room.setMood(mood), [loaded, mood]);
  useEffect(() => {
    controls.autoRotate = turn;
    controls.autoRotateSpeed = 1.2;
  }, [controls, turn]);
  useEffect(() => {
    if (!home.current || !resetN) return;
    camera.position.copy(home.current.pos);
    controls.target.copy(home.current.target);
    controls.update();
  }, [resetN, camera, controls]);

  // the object's own controller, the same one the room uses
  const [box, setBox] = useState<ToyBox | null>(null);
  useEffect(() => {
    const g = loaded?.room.groups.get('toybox');
    if (!g) return;
    const b = new ToyBox(g, loaded!.room.clips.get('toybox') ?? []);
    // the toys hidden in the box and the box's own overlays (the letters' sweep), drawn once off
    // screen now, as the room does: no stall as the lid opens and the toys first come out
    warmUp(gl, scene, camera, loaded!.agx.target, loaded!.room, PHYSICS_GROUPS);
    setBox(b);
    return () => b.dispose();
  }, [loaded]);
  useEffect(() => {
    if (box) box.speed = speed;
  }, [box, speed]);
  const open = useRef(false);
  const [toysOut, setToysOut] = useState<string[]>([]);
  const physical = useRef<string[]>([]);
  const [tidying, setTidying] = useState<string[]>([]);
  const [lidShown, setLidShown] = useState('closed');
  useEffect(() => {
    if (!box || !cmd) return;
    const later = (ms: number, f: () => void) => window.setTimeout(f, ms / speed);
    const spill = () => {
      if (!open.current) box.setLid('closed', 'open_f04');
      open.current = true;
      setLidShown('open');
      later(250, () => setToysOut(physical.current)); // as the 2D house: 250 ms into the swing
    };
    // as Tidy up in the house: one at a time, the one nearest the box first, then the lid shuts
    const putBack = () => {
      const at = loaded?.room.root.getObjectByName('toybox')?.getWorldPosition(new THREE.Vector3());
      const far = (id: string) => (at ? loaded!.room.root.getObjectByName(id)!.getWorldPosition(new THREE.Vector3()).distanceTo(at) : 0);
      const order = [...toysOut].sort((a, b) => far(a) - far(b));
      order.forEach((id, i) => later(i * TIDY_STRIDE, () => setTidying((was) => [...was, id])));
      later(tidyLength(order.length), () => {
        setToysOut([]);
        setTidying([]);
        if (open.current) box.setLid('open', 'open_f12');
        open.current = false;
        later(450, () => setLidShown('closed'));
      });
      return tidyLength(order.length) + 450;
    };
    if (cmd.id === 'spill') spill();
    else if (cmd.id === 'putback') putBack();
    else if (cmd.id === 'again') later(putBack() + 500, spill);
    const openIt = () => {
      if (!open.current) box.setLid('closed', 'open_f04');
      open.current = true;
    };
    if (cmd.id === 'hover') {
      box.setHot(null);
      box.setHot('toybox');
    } else if (cmd.id === 'open') openIt();
    else if (cmd.id === 'first') {
      box.firstOpenAgain();
      if (open.current) {
        box.setLid('open', 'open_f12');
        open.current = false;
        window.setTimeout(openIt, 700 / speed);
      } else openIt();
    } else if (cmd.id === 'close') {
      if (open.current) box.setLid('open', 'open_f12');
      open.current = false;
    } else if (cmd.id === 'rattle') box.lift(2);
    else if (cmd.id === 'glint') box.setHot('nameplate');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd]);

  useFrame((_, dt) => {
    if (!loaded) return;
    controls.update();
    box?.update(Math.min(100, dt * 1000));
    loaded.agx.render(gl, scene, camera);
  }, 1);
  const { size, viewport } = useThree();
  const hasToys = obj.groups.some((g) => PHYSICS_GROUPS.includes(g));
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.aspect = size.width / Math.max(1, size.height);
    cam.updateProjectionMatrix();
    loaded?.agx.setSize(size.width * viewport.dpr, size.height * viewport.dpr);
  }, [camera, size, viewport.dpr, loaded]);
  if (!loaded || !hasToys) return null;
  return (
    <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} paused>
      <ToyPhysics
        room={loaded.room}
        toysOut={toysOut}
        tidying={tidying}
        lid={lidShown}
        speed={speed}
        onPhysical={(ids) => (physical.current = ids)}
        extraStatics={GROUND}
      />
    </Physics>
  );
}

/** A soft round contact shadow (the object has no floor of its own here). */
function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  r.addColorStop(0, 'rgba(0,0,0,0.55)');
  r.addColorStop(0.6, 'rgba(0,0,0,0.25)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- the flat house's frames

function Stage2D({ obj, mood, speed, cmd, onFrame }: { obj: BenchObject; mood: Mood; speed: number; cmd: Cmd | null; onFrame: (f: string) => void }) {
  const [layers, setLayers] = useState<Record<string, Layer2D> | null>(null);
  const [frame, setFrame] = useState('closed');
  const cancel = useRef(() => {});
  useEffect(() => {
    if (obj.group2d) void frames2d(obj.group2d, mood).then(setLayers);
  }, [mood, obj.group2d]);
  useEffect(() => onFrame(frame), [frame, onFrame]);
  useEffect(() => {
    if (!cmd) return;
    cancel.current();
    const scaled = (t: number[]) => t.map((x) => x / speed);
    if (cmd.id === 'open' || cmd.id === 'first') cancel.current = flipbook(LID_FRAMES, scaled(LID_TIMES), setFrame);
    else if (cmd.id === 'close') cancel.current = flipbook([...LID_FRAMES].reverse(), scaled(CLOSE_TIMES), setFrame);
    else if (cmd.id === 'hover' || cmd.id === 'rattle') {
      const steps = cmd.id === 'rattle' ? [0, 120, 240, 360] : [0, 300];
      cancel.current = flipbook(steps.map((_, i) => (i % 2 ? 'closed' : 'hover')), scaled(steps), setFrame);
    } else if (cmd.id === 'prev' || cmd.id === 'next') {
      const order = ['closed', 'hover', ...LID_FRAMES.slice(1)];
      setFrame((f) => order[(order.indexOf(f) + (cmd.id === 'next' ? 1 : order.length - 1)) % order.length]!);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd]);
  if (!layers) return <p className="bench-busy">Loading the frames</p>;
  // every frame shares one box: the union of their rects, fitted to the stage
  const rects = Object.values(layers).map((l) => l.rect);
  const u = [Math.min(...rects.map((r) => r[0])), Math.min(...rects.map((r) => r[1])), Math.max(...rects.map((r) => r[2])), Math.max(...rects.map((r) => r[3]))];
  const l = layers[frame] ?? layers.closed;
  return (
    <div className="bench-2d" style={{ aspectRatio: `${(u[2]! - u[0]!) * 16} / ${(u[3]! - u[1]!) * 10}` }}>
      {Object.values(layers).map((x) => (
        <picture key={x.file}>
          <source type="image/avif" srcSet={`${x.file}-2560.avif?v=${__ART_V__}`} />
          <img
            src={`${x.file}-2560.webp?v=${__ART_V__}`}
            alt=""
            draggable={false}
            style={{
              left: `${((x.rect[0] - u[0]!) / (u[2]! - u[0]!)) * 100}%`,
              top: `${((x.rect[1] - u[1]!) / (u[3]! - u[1]!)) * 100}%`,
              width: `${((x.rect[2] - x.rect[0]) / (u[2]! - u[0]!)) * 100}%`,
              height: `${((x.rect[3] - x.rect[1]) / (u[3]! - u[1]!)) * 100}%`,
              opacity: x === l ? 1 : 0, // every frame stays decoded; only the current one shows
            }}
          />
        </picture>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the page
function Bench({ id }: { id: string }) {
  const obj = OBJECTS[id];
  const [view, setView] = useState<'3d' | '2d'>('3d');
  const [mood, setMood] = useState<Mood>('lamplit');
  const [speed, setSpeed] = useState(1);
  const [turn, setTurn] = useState(false);
  const [cmd, setCmd] = useState<Cmd | null>(null);
  const [resetN, setResetN] = useState(0);
  const [busy, setBusy] = useState('');
  const [frame, setFrame] = useState('');
  const n = useRef(0);
  const run = (cid: string) => setCmd({ id: cid, n: ++n.current });
  useEffect(() => {
    document.title = `Workbench: ${obj?.title ?? id}`;
  }, [obj, id]);
  if (!obj) {
    return (
      <div className="bench">
        <main className="bench-panel">
          <h1>Workbench</h1>
          <p>No object called “{id}” yet. Ready: {Object.keys(OBJECTS).join(', ')}.</p>
        </main>
      </div>
    );
  }
  return (
    <div className="bench">
      <div className="bench-stage">
        {view === '3d' ? (
          <Canvas dpr={[1, 2]} flat gl={{ antialias: false }} camera={{ fov: 30 }}>
            <Stage3D obj={obj} mood={mood} speed={speed} turn={turn} cmd={cmd} resetN={resetN} onBusy={setBusy} />
          </Canvas>
        ) : (
          <Stage2D obj={obj} mood={mood} speed={speed} cmd={cmd} onFrame={setFrame} />
        )}
        {busy && <p className="bench-busy">{busy}</p>}
      </div>
      <main className="bench-panel">
        <p className="bench-kicker">Workbench, test builds only</p>
        <h1>{obj.title}</h1>
        {obj.group2d && (
          <div className="bench-row" role="group" aria-label="View">
            <button type="button" aria-pressed={view === '3d'} onClick={() => setView('3d')}>3D model</button>
            <button type="button" aria-pressed={view === '2d'} onClick={() => setView('2d')}>Flat house frames</button>
          </div>
        )}
        {obj.note && <p className="bench-note">{obj.note}</p>}
        <h2>Motions</h2>
        <ul className="bench-actions">
          {obj.actions.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => run(a.id)}>{a.label}</button>
              <span>{a.hint}</span>
            </li>
          ))}
        </ul>
        {view === '2d' && (
          <>
            <h2>Frame by frame</h2>
            <div className="bench-row">
              <button type="button" onClick={() => run('prev')}>Previous frame</button>
              <button type="button" onClick={() => run('next')}>Next frame</button>
            </div>
            <p className="bench-note" aria-live="polite">Showing: {frame}</p>
          </>
        )}
        <h2>Speed</h2>
        <div className="bench-row" role="group" aria-label="Speed">
          {SPEEDS.map((s) => (
            <button type="button" key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>
              {s === 1 ? 'Real time' : s === 0.5 ? 'Half speed' : 'Quarter speed'}
            </button>
          ))}
        </div>
        <h2>Light</h2>
        <div className="bench-row" role="group" aria-label="Light">
          <button type="button" aria-pressed={mood === 'lamplit'} onClick={() => setMood('lamplit')}>Lamplit</button>
          <button type="button" aria-pressed={mood === 'daylight'} onClick={() => setMood('daylight')}>Daylight</button>
        </div>
        {view === '3d' && (
          <>
            <h2>View</h2>
            <div className="bench-row">
              <button type="button" aria-pressed={turn} onClick={() => setTurn((t) => !t)}>Turntable</button>
              <button type="button" onClick={() => setResetN((k) => k + 1)}>Reset view</button>
            </div>
            <p className="bench-note">Drag to turn it, scroll to come closer. Its light is the light it has in the room.</p>
          </>
        )}
        <p className="bench-note"><a href="/">Back to the house</a></p>
      </main>
    </div>
  );
}

export function mountBench(id: string) {
  const host = document.createElement('div');
  host.id = 'bench-root';
  document.body.append(host);
  createRoot(host).render(
    <StrictMode>
      <Bench id={id} />
    </StrictMode>,
  );
}
