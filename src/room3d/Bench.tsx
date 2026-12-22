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
import { CAM_FWD, CAM_POS, loadRoom, warmUp, type AgxPass, type LoadedRoom, type Mood } from './look';
import { ToyBox } from './toybox';
import { PAPERS, PaperMotions } from './desk';
import { LAPTOP, LaptopMotion } from './laptop';
import { TROPHIES, TrophyMotions } from './trophies';
import { PHYSICS_GROUPS, ToyPhysics, type Hands } from './ToyPhysics';
import type { Pile } from './pile';
import { TIDY_STRIDE, tidyLength } from '../house/tidy';
import type { ColliderSpec } from './colliders';
import { ToyFrames } from '../house/toys-motion';
import { TrophyFrames } from '../house/trophies-motion';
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
type Layer2D = { rect: [number, number, number, number]; /** the object itself, without its shadow */ hit?: [number, number, number, number]; file: string };
/** The object's rendered frames, by state (the layout JSON, as src/house/layout.ts reads it). */
async function frames2d(group: string, mood: Mood): Promise<Record<string, Layer2D>> {
  const ab = (await import('../generated/house2d-layout-desktop.json')).default as unknown as { layers: Record<string, Record<string, Pick<Layer2D, 'rect' | 'hit'>>> };
  const out: Record<string, Layer2D> = {};
  for (const [id, l] of Object.entries(ab.layers[mood] ?? {}))
    if (id.startsWith(`${group}__`)) out[id.slice(group.length + 2)] = { rect: l.rect, hit: l.hit, file: `/art/house2d/${mood}/desktop/${id}` };
  return out;
}

type Action = { id: string; label: string; hint: string };
type Part = { nodes: string[]; /** each one that moves by itself */ ids: string[]; look: [number, number, number]; /** the flat house's close-up, and its frames' folder */ closeup: string; folder: string };
type BenchObject = { title: string; groups: string[]; group2d?: string; /** toys shown together in the flat view, moved by the house's own code */ flat?: string[]; actions: Action[]; note?: string; /** only these nodes of its groups, from the side their flat close-up is seen from */ part?: Part; /** the box open and the toys on their pads from the start */ out?: boolean };

// the room's floor, at the height of the rug's top, with no room drawn round it (the room's walls are
// there too, floor.ts)
const cuboid = (name: string, position: [number, number, number], half: [number, number, number]): ColliderSpec => ({
  name, asset: 'bench', body: 'static', material: 'rug', shape: { kind: 'cuboid', half }, position, rotation: [0, 0, 0, 1], friction: 0.85, restitution: 0.15,
});
const GROUND: ColliderSpec[] = [
  cuboid('bench_floor', [1.55, -0.038, -0.9], [2.5, 0.05, 2.5]),
];

/** The photo prints in the gallery's order, the top one first. */
const PRINTS = ['thunderhacks-ii-1', 'thunderhacks-ii-2', 'beach', 'research-assistant-1', 'bram-hacks-2025'];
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
    note: 'The rug is not drawn: the blocks land at its height, as in the room.',
  },
  'blocks-touch': {
    title: 'Building blocks: hover and click',
    groups: ['toybox', 'toy-blocks'],
    flat: ['block_golazo26', 'block_vault', 'block_floodnet-jamaica', 'block_pomodorocritter'],
    out: true,
    actions: [
      { id: 'hover:block_golazo26', label: 'Golazo26: hover', hint: 'The inlaid ball spins once (flat house: the cube rocks once, like a nudged ball)' },
      { id: 'click:block_golazo26', label: 'Golazo26: click, click again to close', hint: 'The cube lifts 3 cm and turns its G toward you, and is set back down on close' },
      { id: 'hover:block_vault', label: 'V.A.U.L.T.: hover', hint: 'The vault dial spins once (flat house: the block rocks once; the dial is too small there to see it turn)' },
      { id: 'click:block_vault', label: 'V.A.U.L.T.: click, click again to close', hint: 'It lifts and turns, and the brass vault door swings open a crack' },
      { id: 'hover:block_floodnet-jamaica', label: 'FloodNet Jamaica: hover', hint: 'The wave blocks rise and fall, one after another, like a tide' },
      { id: 'click:block_floodnet-jamaica', label: 'FloodNet Jamaica: click, click again to close', hint: 'It lifts and turns its F toward you, waves and all' },
      { id: 'hover:block_pomodorocritter', label: 'PomodoroCritter: hover', hint: 'The tomato dial winds up, and eases back when the pointer leaves (flat house: the block rocks once)' },
      { id: 'click:block_pomodorocritter', label: 'PomodoroCritter: click, click again to close', hint: 'The wound dial ticks back while the block lifts and turns' },
    ],
    note: 'You can also point at a block to hover it, and click it as in the room. The rug is not drawn.',
  },
  flasks: {
    title: 'Crocheted flasks',
    groups: ['toybox', 'toy-flasks'],
    actions: [
      { id: 'spill', label: 'Open and spill', hint: 'The flasks leave the box on a soft half tumble, flop down without bouncing, rock side to side like weighted toys, then blink once' },
      { id: 'putback', label: 'Put back', hint: 'As Tidy up: one at a time, then the lid shuts' },
      { id: 'again', label: 'Spill again', hint: 'Put back, then spill' },
    ],
    note: 'The rug is not drawn: the flasks land at its height, as in the room.',
  },
  'flasks-touch': {
    title: 'Crocheted flasks: hover, click and focus',
    groups: ['toybox', 'toy-flasks'],
    flat: ['flask_paper', 'flask_ra'],
    out: true,
    actions: [
      { id: 'hover:flask_ra', label: 'Green flask: hover', hint: 'It jiggles like something soft and heavy, and its stitched eyes blink' },
      { id: 'click:flask_ra', label: 'Green flask: click, click again to close', hint: 'A tiny squash, and it springs back up' },
      { id: 'focus:flask_ra', label: 'Green flask: keyboard focus', hint: 'It leans toward you while the focus is on it (two seconds here)' },
      { id: 'hover:flask_paper', label: 'Plum flask: hover', hint: 'The same, for the paper' },
      { id: 'click:flask_paper', label: 'Plum flask: click, click again to close', hint: 'The same, for the paper' },
      { id: 'focus:flask_paper', label: 'Plum flask: keyboard focus', hint: 'The same, for the paper' },
    ],
    note: 'You can also point at a flask to hover it, and click it as in the room. The rug is not drawn.',
  },
  controller: {
    title: 'Controller',
    groups: ['toybox', 'toy-controller'],
    actions: [
      { id: 'spill', label: 'Open and spill', hint: 'The controller tumbles out end over end, clatters on the rug, rocks on its grips, then gives a short rumble' },
      { id: 'putback', label: 'Put back', hint: 'As Tidy up, then the lid shuts' },
      { id: 'again', label: 'Spill again', hint: 'Put back, then spill' },
    ],
    note: 'The rug is not drawn: the controller lands at its height, as in the room.',
  },
  'controller-touch': {
    title: 'Controller: hover, click and focus',
    groups: ['toybox', 'toy-controller'],
    flat: ['controller'],
    out: true,
    actions: [
      { id: 'hover:controller', label: 'Hover', hint: 'A short shake, the status light blinks twice and stays lit, and both sticks lean toward your pointer. Better by hand: move the pointer around on the controller' },
      { id: 'click:controller', label: 'Click, click again to close', hint: 'The nearest face button presses in' },
      { id: 'focus:controller', label: 'Keyboard focus', hint: 'No pointer to follow, so the sticks make one small circle' },
    ],
    note: 'Point at the controller and move around on it: the sticks follow. The rug is not drawn.',
  },
  prints: {
    title: 'Photo prints',
    groups: ['toybox', 'toy-prints'],
    actions: [
      { id: 'spill', label: 'Open and spill', hint: 'The prints fly out as one neat stack, turning flat in the air, slap down and fan out into their places' },
      { id: 'putback', label: 'Put back', hint: 'As Tidy up, then the lid shuts' },
      { id: 'again', label: 'Spill again', hint: 'Put back, then spill' },
    ],
    note: 'The rug is not drawn: the prints land at its height, as in the room.',
  },
  'prints-touch': {
    title: 'Photo prints: hover, click and focus',
    groups: ['toybox', 'toy-prints'],
    flat: ['photo_prints'],
    out: true,
    actions: [
      { id: 'hover:photo_prints', label: 'Hover or keyboard focus', hint: 'The top two prints shuffle past each other, and the top one curls up at its near corner while you point at it (flat house: the shuffle only)' },
      { id: 'click:photo_prints', label: 'Click, click again to close', hint: 'The top one is lifted off (in the house, up into the gallery: try that there) and the others square up into a neat stack; closed, it is back and they fan out again' },
      { id: 'next:photo_prints', label: 'Gallery: Next photo', hint: 'While it is open: the one that was up goes back under the stack, and the next one leaves it (3D only)' },
      { id: 'prev:photo_prints', label: 'Gallery: Previous photo', hint: 'While it is open: the same, the other way round (3D only)' },
    ],
    note: 'You can also point at the prints to hover them, and click them as in the room. The rug is not drawn.',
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
  pile: {
    title: 'Toy pile',
    groups: ['toybox', 'toy-blocks', 'pile'],
    out: true,
    actions: [
      { id: 'knock:spinning_top', label: 'Spinning top', hint: 'Knocked, it stands up and spins, totters and falls over' },
      { id: 'knock:marble', label: 'Marble', hint: 'Rolls away' },
      { id: 'knock:bouncy_ball', label: 'Bouncy ball', hint: 'Rolls away, and bounces off what it meets' },
      { id: 'knock:wooden_car', label: 'Wooden car', hint: 'Rolls a short way, along its own wheels' },
      { id: 'knock:die', label: 'Die', hint: 'Hops, tumbles and lands on a number' },
      { id: 'knock:peg_doll', label: 'Peg doll', hint: 'Knocked up on its end, then tips over' },
      { id: 'plough', label: 'Throw a block through', hint: 'The Golazo26 block rolls through the pile and pushes it aside; it stays pushed' },
    ],
    note: 'You can also pick up any block and drag it through the pile. The rug is not drawn.',
  },
  throw: {
    title: 'Drag and throw',
    groups: ['toybox', 'toy-blocks', 'toy-flasks', 'toy-controller', 'toy-prints', 'pile'],
    out: true,
    actions: [
      { id: 'throw:block_golazo26', label: 'Golazo26', hint: 'The cube rolls on like a ball' },
      { id: 'throw:block_vault', label: 'V.A.U.L.T.', hint: 'Tumbles and knocks down; the dial spins' },
      { id: 'throw:flask_ra', label: 'Flask', hint: 'Soft: it flops, then rights itself like a weighted toy' },
      { id: 'throw:controller', label: 'Controller', hint: 'Clatters; a click if it lands on its buttons' },
      { id: 'throw:photo_prints', label: 'Photo prints', hint: 'Squared up into one stack, slides flat and fans out again' },
      { id: 'basket', label: 'Throw one into the box', hint: 'It goes in, and the box gives a small hop' },
      { id: 'putback', label: 'Put back', hint: 'As Tidy up, from wherever the toys are, then the lid shuts' },
      { id: 'again', label: 'Spill again', hint: 'Put back, then spill' },
    ],
    note: 'Better by hand: press a toy, drag it and let go to throw it. Held over the open box, the rim glows; let go and it drops in. The rug is not drawn.',
  },
};

const TROPHY_NAMES = ['ThunderHacks 2026', 'ThunderHacks II 2026', 'York University', 'Algoma University'];
OBJECTS.trophies = {
  title: 'Trophy shelf',
  groups: ['extras', 'trophies'],
  part: { nodes: ['trophy_shelf'], ids: TROPHIES, look: [0, -0.07, -1], closeup: 'trophy_shelf', folder: 'trophies' },
  actions: [
    { id: 'hover:trophy_shelf', label: 'The whole shelf: hover', hint: 'As from across the room: the light runs along all four (3D only)' },
    ...TROPHIES.flatMap((id, i) => [
      { id: `hover:${id}`, label: `${TROPHY_NAMES[i]}: hover`, hint: ['A light sweeps across the cup', 'The light sweeps, and the bolt rocks on its block', 'The light sweeps across the plaque', 'The light sweeps, and the medal swings on its ribbon'][i]! },
      { id: `click:${id}`, label: `${TROPHY_NAMES[i]}: click, click again to close`, hint: 'It lifts 1 cm and turns 15 degrees toward you, and the shelf gives a little; closed, it is set back down' },
    ]),
  ],
  note: 'You can also point at a trophy to hover it, and click it as in the room. The wall is not drawn.',
};

OBJECTS.papers = {
  title: 'Paper stacks',
  groups: ['extras', 'desk'],
  part: { nodes: PAPERS, ids: PAPERS, look: [0, -1.27, -1], closeup: 'desk', folder: 'desk' },
  actions: PAPERS.flatMap((id, i) => [
    { id: `hover:${id}`, label: `${['Education', 'Interests'][i]}: hover`, hint: 'The near corner of the top sheet flutters (3D only)' },
    { id: `click:${id}`, label: `${['Education', 'Interests'][i]}: click, click again to close`, hint: ['The top sheet slides 3 cm toward you from under the clip; closed, it slides back', 'The top sheet slides out and the four under it fan about the clip; closed, they all go back'][i]! },
  ]),
  note: 'You can also point at a stack to hover it, and click it as in the room. The desk is not drawn in 3D.',
};

const LAPTOP_IDS = [LAPTOP];
OBJECTS.laptop = {
  title: 'Laptop and stickers',
  groups: ['extras', 'desk'],
  part: { nodes: LAPTOP_IDS, ids: LAPTOP_IDS, look: [0, -0.9, -1], closeup: 'desk', folder: 'desk' },
  actions: [
    { id: `hover:sticker_cuda`, label: 'CUDA sticker: hover', hint: 'It peels up at its near corner, and lies flat again (3D only)' },
    { id: `hover:sticker_gat`, label: 'Graph Attention Networks sticker: hover', hint: 'The same, on a wide one' },
    { id: `click:${LAPTOP}`, label: 'Laptop: click, click again to close', hint: 'It turns 10 degrees toward you and opens; closed, it shuts and turns back' },
  ],
  note: 'The live screen comes on in the room itself: open the desk there, then the laptop.',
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
        const part = obj.part?.nodes.map((n) => r.room.root.getObjectByName(n)).filter((o): o is THREE.Object3D => Boolean(o));
        if (part) for (const g of obj.groups) for (const c of r.room.groups.get(g)?.children ?? []) c.visible = part.includes(c);
        // frame it from the house camera's direction, a little above
        const box = new THREE.Box3();
        for (const g of part ?? obj.groups.map((n) => r.room.groups.get(n)))
          g?.traverse((o) => {
            if ((o as THREE.Mesh).isMesh && !o.name.startsWith('COL_')) box.expandByObject(o);
          });
        const c = box.getCenter(new THREE.Vector3());
        const radius = box.getSize(new THREE.Vector3()).length() / 2;
        const dir = (obj.part ? new THREE.Vector3(...obj.part.look) : new THREE.Vector3(...CAM_FWD).setY(-0.35)).normalize();
        const cam = camera as THREE.PerspectiveCamera;
        cam.fov = 30;
        cam.near = 0.01;
        cam.far = 50;
        cam.updateProjectionMatrix();
        const dist = radius / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * (part ? 0.8 : 1.15);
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
        if (!part) scene.add(floor, shadow); // (the shelf hangs on its wall)
        if (part) controls.minDistance = 0.25;
        // the pile and the throw start after a spill: the toys out, at rest on their pads
        if (obj.out) setToysOut(PHYSICS_GROUPS.flatMap((g) => (obj.groups.includes(g) ? (r.room.groups.get(g)?.children ?? []) : [])).map((c) => c.name).filter((n) => !/^(LBL|PAD)_/.test(n)));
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
  // what the house would pass on: the hovered toy, and the toy whose panel is open
  const [hot, setHot] = useState<string | null>(null);
  const [up, setUp] = useState<string | null>(null);
  // the trophies and the papers have their own: point at one, click it, or use the buttons
  const [trophies, setTrophies] = useState<TrophyMotions | PaperMotions | LaptopMotion | null>(null);
  useEffect(() => {
    if (loaded && obj.part) setTrophies(new (obj.part.ids === PAPERS ? PaperMotions : obj.part.ids === LAPTOP_IDS ? LaptopMotion : TrophyMotions)(loaded.room.groups.get('extras')));
  }, [loaded, obj.part]);
  useEffect(() => trophies?.hot(hot), [trophies, hot]);
  useEffect(() => trophies?.present(up), [trophies, up]);
  useEffect(() => {
    if (!trophies || !loaded) return;
    const el = gl.domElement, cast = new THREE.Raycaster();
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      cast.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      let o: THREE.Object3D | null = cast.intersectObjects(obj.part!.nodes.map((n) => loaded.room.root.getObjectByName(n)!), true)[0]?.object ?? null;
      const sticker = o && /^desk_laptop__(sticker_.+)$/.exec(o.name)?.[1];
      if (sticker) return sticker;
      while (o && !obj.part!.ids.includes(o.name)) o = o.parent;
      return o?.name ?? null;
    };
    let from: [number, number] | null = null;
    const move = (e: PointerEvent) => void (!e.buttons && setHot(at(e)));
    const down = (e: PointerEvent) => void (from = [e.clientX, e.clientY]);
    const click = (e: PointerEvent) => {
      const id = from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 5 ? at(e) : null;
      if (id) setUp((was) => (was ? (was === id || obj.part!.ids === LAPTOP_IDS ? null : id) : id));
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', click);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', click);
    };
  }, [trophies, loaded, gl, camera]);
  useEffect(() => {
    const [what, which] = cmd?.id.split(':') ?? [];
    if (!trophies || !which || !loaded) return;
    setHot(null);
    // close up on that trophy, a little from the side the room is on (Reset view, or the whole shelf, goes back)
    if (!obj.part!.ids.includes(which) || obj.part!.ids !== TROPHIES) {
      camera.position.copy(home.current!.pos);
      controls.target.copy(home.current!.target);
    } else {
      const at = new THREE.Box3().setFromObject(loaded.room.root.getObjectByName(which)!).getCenter(new THREE.Vector3());
      controls.target.copy(at);
      camera.position.copy(at).add(new THREE.Vector3(-0.12, 0.06, 0.62));
    }
    const timers = [window.setTimeout(() => setHot(which), 30), window.setTimeout(() => setHot(null), 1400 / speed)];
    if (what === 'click') timers.push(window.setTimeout(() => setUp((was) => (was === which ? null : which)), 600));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trophies, cmd]);
  const open = useRef(false);
  const hands = useRef<Hands | null>(null);
  const shown = useRef(0); // which photo is up in the gallery
  const [toysOut, setToysOut] = useState<string[]>([]);
  const physical = useRef<string[]>([]);
  const [tidying, setTidying] = useState<string[]>([]);
  const [lidShown, setLidShown] = useState('closed');
  const [lean, setLean] = useState<string | null>(null);
  // the pile and the throw start after a spill: the box open, the toys on their pads
  useEffect(() => {
    if (!box || !obj.out) return;
    box.setLid('closed', 'open_f04');
    open.current = true;
    setLidShown('open');
  }, [box, obj.out]);
  const shut = () => {
    if (open.current) box?.setLid('open', 'open_f12');
    open.current = false;
    window.setTimeout(() => setLidShown('closed'), 450 / speed);
  };

  // a toy under the pointer is picked up; anywhere else turns the view
  useEffect(() => {
    if (!loaded) return;
    const el = gl.domElement;
    const cast = new THREE.Raycaster();
    const toyAt = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      cast.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      const toys = PHYSICS_GROUPS.flatMap((g) => loaded.room.groups.get(g)?.children ?? []).filter((c) => c.visible);
      let o: THREE.Object3D | null = cast.intersectObjects(toys, true).find((h) => !h.object.name.startsWith('COL_'))?.object ?? null;
      while (o && !toys.includes(o)) o = o.parent;
      return o?.name ?? null;
    };
    let pressed: string | null = null;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pressed = toyAt(e);
      if (!pressed || !hands.current?.down(pressed, e)) return;
      controls.enabled = false;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!controls.enabled) hands.current?.move(e);
      else if (obj.flat && !e.buttons) setHot(toyAt(e));
    };
    const up = () => {
      if (controls.enabled) return;
      const dragged = hands.current?.up();
      controls.enabled = true;
      if (obj.flat && !dragged) setUp((was) => (was === pressed ? null : pressed)); // a click: its panel opens, or shuts
    };
    el.addEventListener('pointerdown', down, true);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down, true);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [loaded, gl, camera, controls]);
  useEffect(() => {
    if (!box || !cmd || obj.part) return; // (the trophies: above)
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
    const where = (id: string) => loaded!.room.root.getObjectByName(id)!.getWorldPosition(new THREE.Vector3());
    const [what, which] = cmd.id.split(':') as [string, string | undefined];
    if ((what === 'hover' || what === 'click' || what === 'focus') && which) {
      // close up on that toy, from the house camera's side (Reset view goes back)
      const at = where(which).add(new THREE.Vector3(0, 0.06, 0));
      const dir = at.clone().sub(CAM_POS).normalize();
      controls.target.copy(at);
      controls.minDistance = 0.2;
      camera.position.copy(at).addScaledVector(dir, -0.85);
    }
    if (what === 'hover' && which) {
      setHot(null);
      later(30, () => setHot(which));
      later(1400, () => setHot(null));
    } else if (what === 'focus' && which) {
      setHot(which); // the focus is a hover too, as in the house
      setLean(which);
      later(2000, () => {
        setHot(null);
        setLean(null);
      });
    } else if (what === 'click' && which) {
      setHot(which); // as the pointer is on it when it is clicked
      later(up === which ? 0 : 600, () => setUp((was) => (was === which ? null : which)));
      if (which === 'photo_prints' && up !== which) later(700, () => hands.current?.lift(PRINTS[(shown.current = 0)]!));
      later(700, () => setHot(null));
    } else if (what === 'next' || what === 'prev') hands.current?.lift(PRINTS[(shown.current = (shown.current + (what === 'next' ? 1 : PRINTS.length - 1)) % PRINTS.length)]!);
    else if (what === 'knock') {
      // close up on that piece, then knocked away from its neighbours, toward open rug
      const pile = (window as unknown as { __pile?: Pile | null }).__pile;
      const pc = pile?.report().filter((x) => x.type === `pile_${which}`).sort((a, b) => b.p[2]! - a.p[2]!)[0]; // the nearest: the box hides none of it
      if (!pile || !pc) return;
      const at = new THREE.Vector3().fromArray(pc.p);
      const dir = new THREE.Vector3(at.z < -0.65 ? 0.9 : 0, -0.6, -1).normalize(); // beside the box: from its open side
      controls.target.copy(at);
      controls.minDistance = 0.15;
      camera.position.copy(at).addScaledVector(dir, -0.75);
      const v = new THREE.Vector3();
      for (const o of pile.report()) {
        const d = at.clone().sub(new THREE.Vector3().fromArray(o.p)).setY(0);
        if (d.length() > 0.001 && d.length() < 0.12) v.addScaledVector(d, 1 / d.lengthSq());
      }
      if (v.length() < 0.01) v.set(0, 0, -1);
      v.setLength(0.6);
      if (which === 'wooden_car') v.set(1, 0, 0).applyQuaternion(new THREE.Quaternion().fromArray(pc.q)).setY(0).setLength(0.6);
      later(350, () => pile.knock(pc.i, v));
    } else if (what === 'throw' && which) {
      // toward the middle of the rug, from wherever it lies
      const p = where(which);
      const v = new THREE.Vector3(1.5 - p.x, 0, -0.5 - p.z);
      if (v.length() < 0.3) v.set(-1, 0, 0.1);
      hands.current?.toss(which, v.setLength(which === 'photo_prints' ? 1.4 : 2));
    } else if (what === 'plough') {
      const p = where('block_golazo26');
      hands.current?.toss('block_golazo26', new THREE.Vector3(1.22 - p.x, 0, -1.4 - p.z).setLength(3));
    } else if (what === 'basket') {
      // the toy nearest the box, thrown on an arc that comes down in the middle of it
      const at = where('toybox');
      const id = [...toysOut].sort((a, b) => where(a).distanceTo(at) - where(b).distanceTo(at))[0];
      if (!id) return;
      const T = 0.68, d = at.clone().setY(at.y + 0.45).sub(where(id)).divideScalar(T);
      d.y += 0.5 * 9.81 * T;
      hands.current?.toss(id, d);
    }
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
    trophies?.update(Math.min(100, dt * 1000) * speed);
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
  const later0 = (f: () => void) => void window.setTimeout(f, 350 / speed);
  return (
    <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} paused>
      <ToyPhysics
        room={loaded.room}
        toysOut={toysOut}
        tidying={tidying}
        hot={hot}
        lean={lean}
        open={up}
        lid={lidShown}
        speed={speed}
        onPhysical={(ids) => (physical.current = ids)}
        box={box}
        hands={hands}
        onBoxed={(id) => {
          const left = toysOut.filter((t) => t !== id);
          setToysOut(left);
          if (!left.length) later0(shut);
        }}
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

/** Several toys in the flat house, where they lie there, moved by the house's own code
 *  (src/house/blocks-motion.ts): point at one, click it, or use the buttons. */
function FlatToys({ ids, mood, cmd }: { ids: string[]; mood: Mood; cmd: Cmd | null }) {
  const [layers, setLayers] = useState<Record<string, Record<string, Layer2D>> | null>(null);
  const [at, setAt] = useState<Record<string, string>>({});
  const els = useRef(new Map<string, HTMLDivElement>());
  const open = useRef<string | null>(null);
  const made = useRef(layers);
  made.current = layers;
  const frames = useMemo(() => new ToyFrames((id, state) => setAt((was) => ({ ...was, [id]: state })), (id) => els.current.get(id) ?? null, (id) => {
    const l = made.current?.[id]?.rest, r = els.current.get(id)?.getBoundingClientRect();
    if (!l || !r) return null;
    const [x, y, x1, y1] = l.rect, h = l.hit ?? l.rect;
    return [r.left + (((h[0] + h[2]) / 2 - x) / (x1 - x)) * r.width, r.top + (((h[1] + h[3]) / 2 - y) / (y1 - y)) * r.height];
  }), []);
  useEffect(() => () => frames.reset(), [frames]);
  useEffect(() => void Promise.all(ids.map((id) => frames2d(id, mood))).then((all) => setLayers(Object.fromEntries(ids.map((id, i) => [id, all[i]!])))), [ids, mood]);
  const click = (id: string) => frames.present((open.current = open.current === id ? null : id));
  useEffect(() => {
    const [what, which] = cmd?.id.split(':') ?? [];
    if (!which) return;
    if (what === 'next' || what === 'prev') return;
    const timers: number[] = [];
    frames.hot(null);
    frames.hot(which);
    if (what === 'click') timers.push(window.setTimeout(() => click(which), open.current === which ? 0 : 600));
    if (what === 'focus') frames.lean(which);
    timers.push(window.setTimeout(() => {
      frames.hot(null);
      frames.lean(null);
    }, what === 'focus' ? 2000 : 1400));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd]);
  if (!layers) return <p className="bench-busy">Loading the frames</p>;
  const rects = ids.flatMap((id) => Object.values(layers[id]!).map((l) => l.rect));
  const u = [Math.min(...rects.map((r) => r[0])), Math.min(...rects.map((r) => r[1])), Math.max(...rects.map((r) => r[2])), Math.max(...rects.map((r) => r[3]))] as const;
  const within = (r: readonly number[], b: readonly number[]) => ({
    left: `${((r[0]! - b[0]!) / (b[2]! - b[0]!)) * 100}%`, top: `${((r[1]! - b[1]!) / (b[3]! - b[1]!)) * 100}%`,
    width: `${((r[2]! - r[0]!) / (b[2]! - b[0]!)) * 100}%`, height: `${((r[3]! - r[1]!) / (b[3]! - b[1]!)) * 100}%`,
  });
  return (
    <div className="bench-2d bench-toys" style={{ aspectRatio: `${(u[2] - u[0]) * 16} / ${(u[3] - u[1]) * 10}` }}>
      {ids.map((id) => (
        <div key={id} style={{ position: 'absolute', ...within(layers[id]!.rest!.rect, u) }} ref={(el) => void (el ? els.current.set(id, el) : els.current.delete(id))}>
          {Object.entries(layers[id]!).map(([state, l]) => (
            <img key={l.file} src={`${l.file}-2560.webp?v=${__ART_V__}`} alt="" draggable={false} style={{ ...within(l.rect, layers[id]!.rest!.rect), maxWidth: 'none', opacity: state === (at[id] ?? 'rest') ? 1 : 0 }} />
          ))}
          <button type="button" className="bench-hit" aria-label={id} onPointerEnter={() => frames.hot(id)} onPointerLeave={() => frames.hot(null)} onClick={() => click(id)} />
        </div>
      ))}
    </div>
  );
}

/** The flat house's close-up of the shelf or the desk, moved by the house's own code (src/house/trophies-motion.ts). */
function FlatShelf({ part, mood, cmd }: { part: Part; mood: Mood; cmd: Cmd | null }) {
  type Shelf = { parts: Record<string, number[]>; frames?: Record<string, number[]> };
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [frame, setFrame] = useState<string | null>(null);
  const open = useRef<string | null>(null);
  const motion = useMemo(() => new TrophyFrames(setFrame), []);
  useEffect(() => () => motion.dispose(), [motion]);
  useEffect(() => void import('../generated/house2d-layout-desktop.json').then((m) => setShelf((m.default as unknown as { closeups: Record<string, Shelf> }).closeups[part.closeup]!)), [part]);
  const click = (id: string) => motion.present((open.current = open.current === id ? null : id));
  useEffect(() => {
    const [what, which] = cmd?.id.split(':') ?? [];
    if (!which || !part.ids.includes(which)) return;
    motion.hot(null);
    motion.hot(which);
    const timers = [window.setTimeout(() => motion.hot(null), 1400)];
    if (what === 'click') timers.push(window.setTimeout(() => click(which), open.current === which ? 0 : 600));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd]);
  if (!shelf) return <p className="bench-busy">Loading the frames</p>;
  const box = (r: number[], of: number) => ({ left: `${(r[0]! / of) * 100}%`, top: `${(r[1]! / of) * 100}%`, width: `${((r[2]! - r[0]!) / of) * 100}%`, height: `${((r[3]! - r[1]!) / of) * 100}%` });
  const dir = `/art/house2d/${mood}/desktop`;
  return (
    <div className="bench-2d bench-toys" style={{ aspectRatio: '16 / 10' }}>
      <img src={`${dir}/closeup_${part.closeup}-1920.webp?v=${__ART_V__}`} alt="" draggable={false} style={{ inset: 0, width: '100%' }} />
      {Object.entries(shelf.frames ?? {}).map(([id, r]) => (
        <img key={id} src={`${dir}/${part.folder}/${id}-1920.webp?v=${__ART_V__}`} alt="" draggable={false} style={{ ...box(r, 1), maxWidth: 'none', opacity: frame === id ? 1 : 0 }} />
      ))}
      {Object.entries(shelf.parts).filter(([id]) => part.ids.includes(id)).map(([id, r]) => (
        <div key={id} style={{ position: 'absolute', ...box(r, 1000) }}>
          <button type="button" className="bench-hit" style={{ inset: 0 }} aria-label={id} onPointerEnter={() => motion.hot(id)} onPointerLeave={() => motion.hot(null)} onClick={() => click(id)} />
        </div>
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
        ) : obj.part ? (
          <FlatShelf part={obj.part} mood={mood} cmd={cmd} />
        ) : obj.flat ? (
          <FlatToys ids={obj.flat} mood={mood} cmd={cmd} />
        ) : (
          <Stage2D obj={obj} mood={mood} speed={speed} cmd={cmd} onFrame={setFrame} />
        )}
        {busy && <p className="bench-busy">{busy}</p>}
      </div>
      <main className="bench-panel">
        <p className="bench-kicker">Workbench, test builds only</p>
        <h1>{obj.title}</h1>
        {(obj.group2d || obj.flat || obj.part) && (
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
        {view === '2d' && !obj.flat && !obj.part && (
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
