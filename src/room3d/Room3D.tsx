// The 3D room (Step 5, #80). Loaded only after the visitor chooses "See it in 3D", never on phones.
// The canvas fills the 2D house's stage box and starts at the 2D house's own camera
// (CAM_house2d_desktop), so the room lines up with the house's DOM over it: the wall sign's text,
// the object buttons, the hover labels and the keyboard list all keep working on top of it.
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { BASE, CAM_POS, loadRoom, warmUp, type AgxPass, type LoadedRoom, type Mood } from './look';
import { CameraRig, SHOTS } from './camera';
import { ToyBox } from './toybox';
import { ControllerShow } from './controller-show';
import { PAPERS, PaperMotions } from './desk';
import { KEEPSAKES, Keepsakes } from './keepsakes';
import { isLaptop, LaptopMotion } from './laptop';
import { FolderMotion, isFolder } from './folders';
import { MailboxMotion } from './mailbox';
import { TrainMotion } from './train';
import { RoomLife } from './room-life';
import { CeilingLight } from './ceiling';
import { Breeze, Curtains } from './window';
import { Ring, Things } from './things';
import { Pace, Still } from './pace';
import { FlaskTalk } from './flask-talk';
import { BlockShow } from './block-show';
import { Haze, type Held } from './held';
import { TROPHIES, TrophyMotions } from './trophies';
import { TrophyShow } from './trophy-show';
import { TOY_GROUPS, ToyPhysics, type Hands, type MovedToy } from './ToyPhysics';


/** What the 2D house tells the room: the same state drives both views. */
export type HouseState = {
  /** the toy box's lid frame: 'closed', 'open_f04' ... 'open' */
  lid: string;
  /** the hovered or focused object */
  hot: string | null;
  /** the object with the keyboard's focus */
  lean: string | null;
  /** the toys out of the box (their 2D groups: block_golazo26, flask_paper ...) */
  toysOut: string[];
  /** Tidy up: the toys picked up so far, in order */
  tidying: string[];
  /** the object whose panel is open (the camera frames it), or null */
  focus: string | null;
  /** the close-up the visitor is in (trophy_shelf): the camera goes there itself */
  closeup: string | null;
  /** the sails have brought the Runonrise folder's mark (true whenever they are not playing) */
  sealed: boolean;
  /** the toy engine is on its lap: how long the whole of it takes, ms (0: parked) */
  lap: number;
  /** the visitor is at the track: from the click until the lap and the question are both over */
  atTrack: boolean;
  /** how many times it has tooted */
  toots: number;
  /** the curtains are drawn over the window */
  drawn: boolean;
  /** the ceiling light is on */
  lamp: boolean;
  /** the inviting rattle: odd while the lid is lifted */
  rattle: number;
  /** the main menu shows over the room: it rests, and goes on where it was */
  away?: boolean;
};

/** Which of these objects is under this point of the window (null: none), by the real things in the room. */
export type Aim = (x: number, y: number, ids: string[]) => string | null;

const RING_PX = 3;
const GLANCE_MS = 2300; // the way up (0.7 s) and a look at it

export type Room3DProps = {
  mood: Mood;
  house: HouseState;
  /** dev and preview builds: show every collider (?debug=physics) */
  debug?: boolean;
  onProgress?: (f: number) => void;
  onReady?: (info: { bytes: number; pieces: number; colliders: number }) => void;
  /** `again`: the room itself is fine, opening it once more puts it right */
  onError?: (e: unknown, again?: boolean) => void;
  /** a toy touched down in the spill (its 2D group, the bounce number): the house plays its sound */
  onLand?: (toy: string, bounce: number) => void;
  /** the toys this room flies with real physics */
  onPhysical?: (ids: string[]) => void;
  /** object 7: the hand, the toys away from their pads, the toys put in the box by hand, the pile's sounds */
  hands?: { current: Hands | null };
  /** filled while the room is on */
  aim?: { current: Aim | null };
  onMoved?: (id: string, at: MovedToy | null) => void;
  onBoxed?: (id: string) => void;
  onSound?: (name: string, opts?: { tier?: 0 | 1 | 2 }) => void;
};

export default function Room3D(props: Room3DProps) {
  // Leaving the room makes the renderer drop its context half a second later, on purpose. That is not
  // a failure: reported as one, it threw out a visitor who had already opened the room again (#80).
  const here = useRef(true);
  // (a layout effect: it is marked as left the moment it goes, before the renderer lets go; turning a tablet does both at once)
  useLayoutEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  const fail = useRef(props.onError);
  fail.current = props.onError;
  return (
    <Canvas
      className="room3d-canvas"
      frameloop={props.house.away ? 'never' : 'always'}
      dpr={[1, 2]}
      resize={{ offsetSize: true }} // its own size, not the one it is seen at while the camera leaves the loading screen's TV (#125)
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
      flat
      camera={{ fov: 50, near: 0.02, far: 200, position: CAM_POS.toArray() }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          if (here.current) fail.current?.(new Error('webgl context lost'), true);
        });
      }}
    >
      <Suspense fallback={null}>
        <Scene {...props} />
      </Suspense>
    </Canvas>
  );
}

function Scene({ mood, house, debug, onProgress, onReady, onError, onLand, onPhysical, aim, ...play }: Room3DProps) {
  const { gl, scene, camera, size, viewport } = useThree();
  const [loaded, setLoaded] = useState<{ room: LoadedRoom; agx: AgxPass } | null>(null);

  // ---- load once
  useEffect(() => {
    let live = true;
    let got: { room: LoadedRoom; agx: AgxPass } | null = null;
    loadRoom(gl, onProgress)
      .then((r) => {
        if (!live) {
          r.agx.dispose();
          return r.room.dispose();
        }
        got = r;
        // the toys start inside the closed box
        for (const g of TOY_GROUPS) for (const c of r.room.groups.get(g)?.children ?? []) c.visible = false;
        scene.background = new THREE.Color(0x0b0b10);
        scene.add(r.room.root);
        // preview builds: the room for checking from the browser console
        if ('preview' in document.documentElement.dataset) (window as unknown as { __room3d: unknown }).__room3d = { scene, room: r.room, gl, agx: r.agx };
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
      // test builds: nothing may keep the old room in memory
      for (const k of ['__room3d', '__play', '__pile', '__spill']) delete (window as unknown as Record<string, unknown>)[k];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- mood: lightmaps, sheen, backdrops and the toys' cube map
  useEffect(() => {
    if (!loaded) return;
    let live = true;
    const ready = (loaded as { ready?: boolean }).ready;
    const change = () => {
      if (!live) return;
      if (ready && !matchMedia('(prefers-reduced-motion: reduce)').matches) loaded.agx.hold(gl);
      loaded.room.setMood(mood);
    };
    // (with the curtains drawn, the new light needs its own maps for that first)
    if (house.drawn && ready) void loaded.room.dim(mood).catch(() => undefined).then(change);
    else change();
    if (!(loaded as { ready?: boolean }).ready) {
      (loaded as { ready?: boolean }).ready = true;
      onReady?.({ ...loaded.room.stats, colliders: loaded.room.colliders.length });
    }
    return () => void (live = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, mood]);

  // ---- the camera: the 2D house camera with a little pointer parallax, and the focus shots
  const rig = useMemo(() => new CameraRig(), []);
  useEffect(() => {
    const on = (e: PointerEvent) => rig.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    addEventListener('pointermove', on, { passive: true });
    return () => removeEventListener('pointermove', on);
  }, [rig]);
  const full = useRef<[number, number]>([1, 1]);
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.aspect = size.width / Math.max(1, size.height);
    cam.near = 0.02;
    rig.update(cam, 0); // (the view's height follows from it)
    cam.updateProjectionMatrix();
    full.current = [size.width * viewport.dpr, size.height * viewport.dpr];
    loaded?.agx.setSize(...full.current);
  }, [camera, size, viewport.dpr, loaded, rig]);

  // every clickable object by its id, for the focus shots. Only the toy box's file carries pf_id: the photo
  // prints, the trophies and the papers are added by name, and the rest wait for the owner (#92)
  const byId = useMemo(() => {
    const m = new Map<string, THREE.Object3D>();
    loaded?.room.root.traverse((o) => {
      const id = o.userData?.pf_id ?? (o.name === 'photo_prints' || TROPHIES.includes(o.name) || PAPERS.includes(o.name) || KEEPSAKES.includes(o.name) ? o.name : undefined);
      if (typeof id === 'string' && !m.has(id)) m.set(id, o);
    });
    return m;
  }, [loaded]);
  // the first time the ceiling light comes on, a glance up at it: on most screens the ceiling is out of the view
  const [glance, setGlance] = useState(false);
  const glanced = useRef(false);
  useEffect(() => {
    if (!glance) return;
    const back = () => setGlance(false), t = setTimeout(back, GLANCE_MS);
    addEventListener('pointerdown', back);
    addEventListener('keydown', back);
    return () => {
      clearTimeout(t);
      removeEventListener('pointerdown', back);
      removeEventListener('keydown', back);
    };
  }, [glance]);
  useEffect(() => {
    if (!loaded) return;
    // the nameplate is framed with the whole lid it sits on
    const node = house.focus === 'nameplate' ? (loaded.room.root.getObjectByName('toybox__lid') ?? null) : house.focus ? (byId.get(house.focus) ?? null) : null;
    const laptop = isLaptop(house.focus) && house.closeup === 'desk' && innerWidth >= 1024;
    if (glance && !house.focus && !house.closeup && !house.atTrack) return rig.go(SHOTS.ceiling!);
    const shot = house.atTrack ? SHOTS.bridge : laptop ? SHOTS.desk_laptop : house.focus === 'mailbox' ? SHOTS.mailbox : (!node || isFolder(house.focus)) && house.closeup ? SHOTS[house.closeup] : null;
    if (shot) return rig.go(shot);
    // (the photos' gallery has no panel at the side: they are framed in the middle)
    const panelFrac = house.focus && house.focus !== 'photo_prints' && !KEEPSAKES.includes(house.focus) && innerWidth >= 1024 ? Math.min(0.45, 440 / Math.max(1, size.width)) : 0;
    // (flat on the floor: closer; a trophy or a paper: close enough to read, the paper as one leans over the desk)
    const paper = PAPERS.includes(house.focus ?? ''), keep = KEEPSAKES.includes(house.focus ?? '');
    rig.focus(node, camera as THREE.PerspectiveCamera, panelFrac, house.focus === 'photo_prints' ? 0.8 : paper ? 0.88 : keep ? 0.7 : TROPHIES.includes(house.focus ?? '') ? 0.62 : undefined, paper ? SHOTS.desk : keep ? SHOTS[house.focus!] : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [house.focus, house.closeup, house.atTrack, glance, loaded, byId]);

  // ---- object 1: the toy box and its nameplate
  const [box, setBox] = useState<ToyBox | null>(null);
  // ---- object 11: the trophies on their shelf
  const [trophies, setTrophies] = useState<TrophyMotions | null>(null);
  useEffect(() => trophies?.hot(house.hot), [trophies, house.hot]);
  useEffect(() => trophies?.present(house.focus), [trophies, house.focus]);
  // ---- object 12: the paper stacks on the desk
  const [papers, setPapers] = useState<PaperMotions | null>(null);
  useEffect(() => papers?.hot(house.hot), [papers, house.hot]);
  useEffect(() => papers?.present(house.focus), [papers, house.focus]);
  // ---- object 13: the laptop
  const [laptop, setLaptop] = useState<LaptopMotion | null>(null);
  useEffect(() => laptop?.hot(house.hot), [laptop, house.hot]);
  useEffect(() => laptop?.present(house.focus), [laptop, house.focus]);
  // ---- Step 6: the TV, the framed photo and the folder on the door
  const [keepsakes, setKeepsakes] = useState<Keepsakes | null>(null);
  useEffect(() => keepsakes?.hot(house.hot), [keepsakes, house.hot]);
  useEffect(() => keepsakes?.setMood(mood), [keepsakes, mood]);
  // ---- object 14: the mailbox and its face
  const [mailbox, setMailbox] = useState<MailboxMotion | null>(null);
  useEffect(() => mailbox?.hot(house.hot), [mailbox, house.hot]);
  // ---- object 18: the room itself
  const life = useRef<RoomLife | null>(null);
  // ---- the window: the wind outside it, and its curtains (their light is fetched when a hand comes near them)
  const breeze = useRef<Breeze | null>(null);
  const curtains = useRef<Curtains | null>(null);
  const hung = useRef(house.drawn);
  useEffect(() => void (house.hot === 'curtains' && loaded?.room.dim(mood).catch(() => undefined)), [house.hot, loaded, mood]);
  useEffect(() => {
    if (!loaded || hung.current === house.drawn) return;
    hung.current = house.drawn;
    let live = true;
    const go = () => live && curtains.current?.draw(house.drawn);
    loaded.room.dim(mood).then(go, () => undefined); // (without its light the linen stays where it is)
    return () => void (live = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [house.drawn, loaded]);
  // ---- the ceiling light and its switch (its light is fetched when the switch, or the curtains, may be used)
  const ceiling = useRef<CeilingLight | null>(null);
  const lampWas = useRef(house.lamp);
  useEffect(() => void ((house.hot === 'light_switch' || house.drawn) && loaded?.room.lamp().catch(() => undefined)), [house.hot, house.drawn, loaded]);
  useEffect(() => {
    if (!loaded || lampWas.current === house.lamp) return;
    lampWas.current = house.lamp;
    let live = true;
    ceiling.current?.press(house.lamp);
    loaded.room.lamp().then(() => {
      if (!live) return;
      ceiling.current?.set(house.lamp);
      if (house.lamp && !glanced.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) setGlance((glanced.current = true));
    }, () => undefined);
    return () => void (live = false);
  }, [house.lamp, loaded]);
  // ---- object 17: the toy engine
  const [train, setTrain] = useState<TrainMotion | null>(null);
  useEffect(() => train?.hot(house.hot), [train, house.hot]);
  useEffect(() => void (house.lap && train?.lap(house.lap)), [train, house.lap]);
  useEffect(() => train?.toot(house.toots), [train, house.toots]);
  // ---- object 3, part 2: the flasks that talk
  // (and object 2, part 2: a block held up with its project)
  const [inHand, setInHand] = useState<Held[]>([]);
  useEffect(() => inHand.forEach((h) => h.present(house.focus)), [inHand, house.focus]);
  const [haze, setHaze] = useState<Haze | null>(null);
  useEffect(() => haze?.present([...PAPERS, 'nameplate'].includes(house.focus ?? '')), [haze, house.focus]);
  // ---- object 15: the hanging folders
  const [folders, setFolders] = useState<FolderMotion | null>(null);
  useEffect(() => folders?.hot(house.hot), [folders, house.hot]);
  useEffect(() => folders?.present(house.closeup === 'folder_box', house.focus, house.sealed), [folders, house.closeup, house.focus, house.sealed]);
  useEffect(() => {
    const g = loaded?.room.groups.get('toybox');
    if (!g) return;
    const b = new ToyBox(g, loaded!.room.clips.get('toybox') ?? []);
    setTrophies(new TrophyMotions(loaded!.room.groups.get('extras')));
    setPapers(new PaperMotions(loaded!.room.groups.get('extras')));
    setLaptop(new LaptopMotion(loaded!.room.groups.get('extras')));
    setKeepsakes(new Keepsakes(loaded!.room.root));
    setMailbox(new MailboxMotion(loaded!.room.groups.get('mailbox'), loaded!.room.groups.get('mailbox-fine')));
    const { groups, root } = loaded!.room;
    life.current = new RoomLife(root);
    breeze.current = new Breeze();
    const hang = (curtains.current = new Curtains(root, loaded!.room.setDrawn));
    const above = (ceiling.current = new CeilingLight(root, loaded!.room.setLamp));
    if (lampWas.current) void loaded!.room.lamp().then(() => above.set(true, true), () => undefined);
    else above.press(false);
    // preview builds: the window and the ceiling light, for the tests
    const inspect = (window as unknown as { __room3d?: object }).__room3d;
    if (inspect) Object.assign(inspect, { full, pace, window: { get drawn() { return hang.drawn; }, get wind() { return breeze.current?.wind; }, soon: () => breeze.current?.soon() }, ceiling: { get on() { return above.on; } } });
    if (hung.current) void loaded!.room.dim(mood).then(() => hang.draw(true, true), () => undefined);
    setHaze(new Haze(scene));
    const made = (things.current = new Things(root));
    ring.current = new Ring(scene, made);
    setInHand([new FlaskTalk(groups.get('toy-flasks'), groups.get('flasks-fine'), scene), new BlockShow(groups.get('toy-blocks'), groups.get('blocks-fine'), scene), new ControllerShow(groups.get('toy-controller'), groups.get('controller-fine'), scene), new TrophyShow(groups.get('extras'), scene)]);
    void fetch(`${BASE}engine-path.json`)
      .then((r) => r.json())
      .then((path: { points: { p: number[] }[] }) => setTrain(new TrainMotion(groups.get('bridge'), groups.get('engine-fine'), path.points)))
      .catch(() => undefined); // (it stays parked)
    setFolders(new FolderMotion(loaded!.room.groups.get('folderbox'), loaded!.room.groups.get('folders-fine'), loaded!.room.groups.get('runonrise-fine')));
    warmUp(gl, scene, camera, loaded!.agx.target, loaded!.room, TOY_GROUPS);
    setBox(b);
    const w = window as unknown as { __room3d?: { box?: ToyBox } };
    if (w.__room3d) w.__room3d.box = b;
    return () => {
      b.dispose();
      ring.current?.dispose();
      made.dispose();
      ring.current = things.current = null;
    };
  }, [loaded]);
  // ---- what is pointed at, and the ring round it
  const things = useRef<Things | null>(null), ring = useRef<Ring | null>(null);
  useEffect(() => {
    if (!aim) return;
    aim.current = (x, y, ids) => (rig.away || !things.current ? null : things.current.at(x, y, ids, camera, gl.domElement.getBoundingClientRect()));
    return () => void (aim.current = null);
  }, [aim, rig, camera, gl]);
  const ringColor = useMemo(() => new THREE.Color().setStyle(getComputedStyle(document.documentElement).getPropertyValue('--focus').trim() || '#fff', THREE.LinearSRGBColorSpace), [mood]);
  const still = useMemo(() => new Still(), []), pace = useMemo(() => new Pace(), []);
  const drew = useRef(false); // the frame before this one was drawn too
  const lidWas = useRef(house.lid);
  useEffect(() => {
    box?.setLid(lidWas.current, house.lid);
    lidWas.current = house.lid;
  }, [box, house.lid]);
  useEffect(() => box?.setHot(house.hot), [box, house.hot]);
  useEffect(() => {
    if (house.rattle % 4 === 1) box?.lift(2); // one rattle = two quick lifts
  }, [box, house.rattle]);
  const awayWas = useRef(false);
  // the photos' gallery (#94): once the camera has come to rest the room behind it is a blurred still, so it
  // is not drawn again until something changes (blurring every frame of it would cost more than the room)
  const restMs = useRef(0);
  useEffect(() => void (restMs.current = 0), [house.focus, mood, size, loaded]);
  useFrame((_, dt) => {
    if (!loaded) return;
    const ms = Math.min(100, dt * 1000);
    const moving = rig.update(camera, ms);
    box?.update(ms);
    trophies?.update(ms);
    papers?.update(ms);
    laptop?.update(ms);
    keepsakes?.update(ms);
    keepsakes?.follow(camera as THREE.PerspectiveCamera, gl.domElement);
    mailbox?.update(ms, house.focus === 'mailbox');
    haze?.update(ms);
    for (const h of inHand) h.update(ms, camera as THREE.PerspectiveCamera, gl.domElement);
    train?.update(ms);
    const idle = !moving && !rig.away && !house.focus && !house.closeup && !house.atTrack && document.documentElement.dataset.room3d === 'on';
    life.current?.update(ms, idle, camera, gl.domElement);
    breeze.current?.update(dt * 1000, idle); // these two keep the clock's time, however slowly the room is drawn
    curtains.current?.update(dt * 1000);
    ceiling.current?.update(dt * 1000);
    loaded.room.near(house.focus ?? house.closeup, ms);
    loaded.agx.update(ms);
    folders?.update(ms, camera as THREE.PerspectiveCamera, gl.domElement);
    if (rig.away !== awayWas.current) {
      awayWas.current = rig.away;
      // the house's DOM over the room (the sign's text, the object buttons, labels) lines up only at home
      if (rig.away) document.documentElement.dataset.room3dAway = '';
      else delete document.documentElement.dataset.room3dAway;
    }
    restMs.current = moving || house.focus !== 'photo_prints' ? 0 : restMs.current + ms;
    if (restMs.current > 1200) return;
    const held = inHand.find((h) => h.up)?.up ?? haze?.up;
    ring.current?.round(house.focus || held ? null : house.hot);
    const marked = ring.current?.update();
    // ---- drawn only if it is not the same picture again; a little smaller while it moves, if the machine needs that
    const { agx, room } = loaded, [w, h] = full.current, small = agx.target.width < Math.round(w);
    if (still.same(scene, camera as THREE.PerspectiveCamera, dt * 1000, [w, h, room.light, agx.busy ? performance.now() : 0, held?.k ?? 0, ringColor.getHex(), marked ? 1 : 0])) {
      const settled = small && !drew.current; // (it came to rest: once more, in full)
      drew.current = false;
      if (!settled) return;
      agx.setSize(w, h);
    } else {
      if (drew.current) pace.frame(dt * 1000);
      drew.current = true;
      agx.setSize(w * pace.size, h * pace.size);
    }
    const { width, height } = gl.domElement.getBoundingClientRect();
    agx.ring(marked ? ringColor : null, RING_PX / width, RING_PX / height);
    agx.render(gl, scene, camera, held);
  }, 1);
  useEffect(() => () => void delete document.documentElement.dataset.room3dAway, []);

  if (!loaded) return null;
  return (
    <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} paused={!debug} debug={Boolean(debug)}>
      <ToyPhysics room={loaded.room} toysOut={house.toysOut} tidying={house.tidying} hot={house.hot} lean={house.lean} open={house.focus} lid={house.lid} showAll={Boolean(debug)} drive={!debug} onLand={(toy, bounce) => { if (bounce === 1) life.current?.landed(toy); onLand?.(toy, bounce); }} onPhysical={onPhysical} box={box} onError={(e) => onError?.(e, true)} {...play} />
    </Physics>
  );
}

