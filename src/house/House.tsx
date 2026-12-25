// The 2D house (Step 3, #41): the room rendered in Blender, as layers, under real DOM.
// Every clickable object is a real <button> over its drawing, in one roving-tabindex list;
// the wall sign and welcome note are real text; panels show the real prerendered sections.
import { TIDY_MOVE, TIDY_STRIDE, tidyLength } from './tidy';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from 'react';
import { changeLight } from './light-fade';
import { isFlask } from './flask-pose';
import { BLOCKS, isBlock } from './blocks';
import { HERO } from './folder-place';
import { sailsDue } from './sails-due';
import type { Mark } from './SailCutscene';
import { useStore } from 'zustand';
import { store } from '../state/store';
import { openLeave } from '../ui/leave';
import type { HouseData } from './data';
import type { TrophyId } from './trophy-held';
import type { HouseObject } from './objects';
import { DEFAULT_STATE, safeRect, TOY_GROUPS, WIDTHS, type Artboard, type ArtboardName, type LayerEntry, type Mood, type Rect } from './layout';
import { flatMatrix, type Pt } from './quad';
import type { Rug } from './photo-flight';
import { DOOR } from './door';
import { find } from './found';
import { sound } from './sound';
import { flipbook, LID_FRAMES, LID_TIMES } from './motion';

type ToyMotion = typeof import('./toys-motion');
type Hands = import('../room3d/ToyPhysics').Hands;
type MovedToy = import('../room3d/ToyPhysics').MovedToy;
type Aim = import('../room3d/Room3D').Aim;
let toyMotion: ToyMotion | null = null;
const loadToyMotion = () => import('./toys-motion').then((m) => (toyMotion = m));
import './house.css';
import '../generated/signs.css';
import './signs.css';

// the folder box's close-up loads when it is first opened (#50)
const CloseUp = lazy(() => import('./CloseUp'));
const LaptopPopup = lazy(() => import('./LaptopPopup'));
const FolderPopup = lazy(() => import('./FolderPopup'));
const Steam = lazy(() => import('./Steam'));
const SailCutscene = lazy(() => import('./SailCutscene'));
const MailboxPopup = lazy(() => import('./MailboxPopup'));
const FlaskPopup = lazy(() => import('./FlaskPopup'));
const BlockPopup = lazy(() => import('./BlockPopup'));
const PaperPopup = lazy(() => import('./PaperPopup'));
const PadPopup = lazy(() => import('./PadPopup'));
const TrophyPopup = lazy(() => import('./TrophyPopup'));
const BlueprintPopup = lazy(() => import('./BlueprintPopup'));
const FramePopup = lazy(() => import('./FramePopup'));
const FolderCarousel = lazy(() => import('./FolderCarousel'));
const WelcomeNote = lazy(() => import('./WelcomeNote'));
const Outside = lazy(() => import('./Outside'));
const NameTags = lazy(() => import('./NameTags'));
// the 3D room (Step 5, #80): its button loads with the house's other small parts, and three.js,
// r3f and rapier only when the visitor chooses it
const See3D = lazy(() => import('./See3D'));
const Room3DLayer = lazy(() => import('../room3d/Room3DLayer'));

type Panel = { kind: 'index' } | { kind: 'section'; section: string; focus?: string; by: string };

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const announce = (text: string) => {
  const live = document.getElementById('live');
  if (live) live.textContent = text;
};

// ---------------------------------------------------------------- stage size
/** Room above the safe area for the top bar, and a small margin elsewhere (CSS px). */
const INSET = { top: 68, side: 8, bottom: 8 };

/**
 * Where the artboard goes on screen. It covers the whole screen like a photo (no bars), unless that
 * would crop part of the safe area (every clickable object and the wall sign, safeRect): then it
 * shrinks just enough to keep the safe area in view, and the blurred room fills the rest. It is
 * centred on the safe area, never leaving a gap at an edge it could cover. On a phone it goes to the very sides (the
 * outlines have their own margin), and what a tall one has left over is behind the hanging boards first, not under the floor.
 */
export function fitStage(size: [number, number], safe: Rect, vw: number, vh: number) {
  const [w, h] = size;
  const phone = h > w, side = phone ? 2 : INSET.side;
  const cover = Math.max(vw / w, vh / h);
  const contain = Math.min(vw / w, vh / h);
  const fitSafe = Math.min(
    (vw - 2 * side) / ((safe[2] - safe[0]) * w),
    (vh - INSET.top - INSET.bottom) / ((safe[3] - safe[1]) * h),
  );
  const scale = Math.max(contain, Math.min(cover, fitSafe));
  const W = w * scale, H = h * scale;
  const place = (view: number, size: number, center: number, lo: number, hi: number) => {
    if (size <= view) return (view - size) / 2; // smaller than the screen on this axis: centre it
    const target = lo + (view - lo - hi) / 2; // the middle of the free area, below the top bar
    return Math.min(0, Math.max(view - size, target - center * size));
  };
  const cx = (safe[0] + safe[2]) / 2, cy = (safe[1] + safe[3]) / 2;
  const left = place(vw, W, cx, side, side);
  const top = phone && H < vh ? Math.max((vh - H) / 2, Math.min(vh - H, INSET.top)) : place(vh, H, cy, INSET.top, INSET.bottom);
  return { width: W, height: H, left, top };
}

function useStage(ab: Artboard) {
  const [view, setView] = useState([window.innerWidth, window.innerHeight] as const);
  useEffect(() => {
    const on = () => setView([window.innerWidth, window.innerHeight]);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  // (worked out with the render it is for: turning the screen changes both)
  return useMemo(() => fitStage(ab.size, safeRect(ab), view[0], view[1]), [ab, view]);
}

function servedWidth(name: ArtboardName, stageWidth: number): number {
  const widths = WIDTHS[name];
  const need = stageWidth * (window.devicePixelRatio || 1);
  return widths.filter((x) => x >= need * 0.9).at(-1) ?? widths[0]!;
}

const pct = (r: Rect) => ({
  left: `${r[0] * 100}%`,
  top: `${r[1] * 100}%`,
  width: `${(r[2] - r[0]) * 100}%`,
  height: `${(r[3] - r[1]) * 100}%`,
});

/** The button over an object: its drawing's bounds, and never smaller than 44 x 44 px. A part
 *  inside a bigger object (the nameplate on the toy box, a trophy, a folder) grows upward from its
 *  own bottom edge, so its pad never spreads over the middle of the object below it: a tap on the
 *  middle of the toy box opens the box, not the index. */
function hitArea(r: Rect, sw: number, sh: number, part = false) {
  const w = Math.max(44, (r[2] - r[0]) * sw), h = Math.max(44, (r[3] - r[1]) * sh);
  const cx = ((r[0] + r[2]) / 2) * sw, cy = ((r[1] + r[3]) / 2) * sh;
  const top = part ? r[3] * sh - h : cy - h / 2;
  return { left: cx - w / 2, top, width: w, height: h };
}

/** Distance in px from a point to a polygon (0 inside it). */
function distToPoly(px: number, py: number, pts: [number, number][]): number {
  let inside = false, best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!, [xj, yj] = pts[j]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    const dx = xj - xi, dy = yj - yi, len = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - xi) * dx + (py - yi) * dy) / len));
    best = Math.min(best, Math.hypot(px - (xi + t * dx), py - (yi + t * dy)));
  }
  return inside ? 0 : best;
}
/** What only the 3D room has, as its camera sees it (no layer of the flat house's): the curtains with the window between
 *  them, and the light switch by the front door. */
const ONLY_3D: Record<string, LayerEntry> = {
  curtains: { rect: [0.2473, 0.0526, 0.3466, 0.622], z: 1, group: 'curtains', state: 'rest', file: '', shape: [0.2473, 0.0526, 0.3292, 0.1078, 0.3466, 0.521, 0.2822, 0.622] },
  light_switch: { rect: [0.0207, 0.4261, 0.045, 0.4868], z: 1, group: 'light_switch', state: 'rest', file: '', shape: [0.0207, 0.4329, 0.0386, 0.4261, 0.045, 0.4782, 0.0276, 0.4868] },
};
/** On the walls at the sides (#125): cropped by a narrow window. All sections leads to them always. */
const WALLS = new Set(['door_folder', 'photo_frame', 'tv']);
const NEAR_TAP = 24; // px: a tap this close to an object, with nothing closer, counts for it (#50)

/** A button clipped to its object's outline (hit-shapes.ts), never smaller than 44 x 44 px. */
function shapeArea(shape: number[], sw: number, sh: number) {
  const xs: number[] = [], ys: number[] = [];
  for (let i = 0; i < shape.length; i += 2) {
    xs.push(shape[i]! * sw);
    ys.push(shape[i + 1]! * sh);
  }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = Math.max(44, x1 - x0), h = Math.max(44, y1 - y0);
  const left = (x0 + x1) / 2 - w / 2, top = (y0 + y1) / 2 - h / 2;
  // under 44 px on an axis the whole box counts, so the button keeps its minimum size
  const clip = w > x1 - x0 || h > y1 - y0 ? undefined : `polygon(${xs.map((x, i) => `${(x - left).toFixed(1)}px ${(ys[i]! - top).toFixed(1)}px`).join(', ')})`;
  return { left, top, width: w, height: h, clipPath: clip };
}

/** An object's own outline in light: a strong line along it, and a faint glow round that. */
function Shine({ area: { clipPath = '', ...at }, hidden }: { area: ReturnType<typeof shapeArea>; hidden: boolean }) {
  const points = clipPath.slice(8, -1).replaceAll('px', '');
  return (
    <svg className="house-invite" aria-hidden="true" style={{ ...at, visibility: hidden ? 'hidden' : undefined }}>
      <polygon points={points} />
      <polygon points={points} />
    </svg>
  );
}

type ImgProps = { file: string; width: number; className: string; rect: Rect; z?: number; group?: string; onDone?: (file: string, ok: boolean) => void; onReady?: () => void };

/** One group's layer. A new state's picture loads and decodes out of sight while the current one
 *  stays on screen, then they swap in a single frame: a swapped src alone can paint nothing for a
 *  frame while it decodes (the toy box vanished mid-open, check 1, 2026-12-17). */
function Layer({ l, width, className, onDone, box }: { l: LayerEntry; width: number; className: string; onDone: ImgProps['onDone']; /** a toy: its resting place. It moves as one element, whatever frame it shows */ box?: LayerEntry }) {
  const [shown, setShown] = useState(l);
  const pending = l.file === shown.file ? null : l;
  if (box) {
    const [x, y, x1, y1] = box.rect, w = x1 - x, h = y1 - y;
    const within = ({ rect: r }: LayerEntry): Rect => [(r[0] - x) / w, (r[1] - y) / h, (r[2] - x) / w, (r[3] - y) / h];
    return (
      <div className="house-layer is-toy" data-group={box.group} style={{ ...pct(box.rect), zIndex: shown.z + 1 }}>
        <Img key={shown.file} file={shown.file} width={width} className="house-layer" rect={within(shown)} onDone={onDone} />
        {pending && <Img key={pending.file} file={pending.file} width={width} className="house-layer is-pending" rect={within(pending)} onReady={() => setShown(pending)} />}
      </div>
    );
  }
  return (
    <>
      <Img key={shown.file} group={shown.group} file={shown.file} width={width} className={className} rect={shown.rect} z={shown.z + 1} onDone={onDone} />
      {pending && <Img key={pending.file} file={pending.file} width={width} className={`${className} is-pending`} rect={pending.rect} z={pending.z + 1} onReady={() => setShown(pending)} />}
    </>
  );
}

function Img({ file, width, className, rect, z, group, onDone, onReady }: ImgProps) {
  return (
    <picture>
      <source type="image/avif" srcSet={`${file}-${width}.avif?v=${__ART_V__}`} />
      <img
        className={className}
        src={`${file}-${width}.webp?v=${__ART_V__}`}
        alt=""
        draggable={false}
        decoding="async"
        data-group={group}
        style={{ ...pct(rect), zIndex: z }}
        onLoad={(e) => {
          onDone?.(file, true);
          if (onReady) e.currentTarget.decode().then(onReady, onReady);
        }}
        onError={(onDone || onReady) && (() => (onDone?.(file, false), onReady?.()))}
      />
    </picture>
  );
}

/** The loader's hooks (src/plain/enhance.ts): real progress over the first view's images. */
export type LoadHooks = { onProgress?: (done: number, total: number) => void; onReady?: () => void; onError?: () => void };

/** One lap of the oval track (#76): 23 rendered points round the loop, then parked again. */
const ENGINE_LAP = [...Array.from({ length: 23 }, (_, i) => `path_${String(i + 1).padStart(2, '0')}`), 'parked'];
/** Each frame is held this long: the house's choppy, held-frame cartoon style (owner, 2026-12-12). */
const LAP_STEP = 170;
/** Each toy's landing sound on the rug (ASSETS.md, Collisions) and how many times it bounces. */
const LANDING: Record<string, [string, number]> = {
  block_golazo26: ['wood-thud', 2],
  block_vault: ['wood-thud', 2],
  'block_floodnet-jamaica': ['wood-thud', 2],
  block_pomodorocritter: ['wood-thud', 2],
  flask_paper: ['yarn-thump', 1], // DESIGN.md: nearly silent, a soft yarn thump
  flask_ra: ['yarn-thump', 1],
  controller: ['plastic-clack', 2],
  photo_prints: ['paper-slap', 1],
};
/** The mechanism sounds an object's panel opens and closes with. */
const OPENS: Record<string, [string, number][]> = {
  photo_prints: [['gallery-fanout', 0]],
  folder_00_runonrise: [['hero-folder-lift', 0]],
};
const CLOSES: Record<string, string> = { photo_prints: 'prints-shuffle', folder_00_runonrise: 'folder-drop' };
const opensWith = (id: string) => OPENS[id] ?? (/^folder_\d\d$/.test(id) ? [['folder-lift', 0] as [string, number]] : []);
const closesWith = (id: string) => CLOSES[id] ?? (/^folder_\d\d$/.test(id) ? 'folder-drop' : null);

function preload(file: string, width: number) {
  const i = new Image();
  i.src = `${file}-${width}.avif?v=${__ART_V__}`;
}

// ---------------------------------------------------------------- the house
export function House({ data, artboard, ab, hooks }: { data: HouseData; artboard: ArtboardName; ab: Artboard; hooks?: LoadHooks }) {
  const theme = useStore(store, (s) => s.theme);
  const muted = useStore(store, (s) => s.muted);
  const mood: Mood = theme;
  const stage = useStage(ab);
  /** The middle of it is past the window's edge: a narrow window crops the walls at both sides. */
  const offView = (r?: Rect) => {
    const x = stage.left + (((r?.[0] ?? 9) + (r?.[2] ?? 9)) / 2) * stage.width;
    return x < 22 || x > window.innerWidth - 22;
  };
  const switchOff = stage.left + ONLY_3D.light_switch!.rect[0] * stage.width < 0;
  const width = servedWidth(artboard, stage.width);
  const ui = data.ui;
  const t = (k: string) => ui[k] ?? k;

  const [room3d, setRoom3d] = useState<'off' | 'loading' | 'on'>('off');
  // Tidy up: the toys picked up so far, in order (the 3D room carries each as it is picked up)
  const [tidying, setTidying] = useState<string[]>([]);
  // the toys the 3D room flies with real physics (it names them), and their touchdowns' sounds
  const physical = useRef(new Set<string>());
  const landed = useCallback((g: string, n: number) => sound.play((LANDING[g] ?? ['block-clunk'])[0], { tier: n === 1 ? 1 : 0 }), []);
  // the 3D room's hand (it takes over the drags while the room is on), and where the toys it has
  // thrown or knocked off their pads are now: their buttons, labels and outlines follow them
  const hands = useRef<Hands | null>(null);
  const [moved, setMoved] = useState<Record<string, MovedToy>>({});
  // in the 3D room, what the pointer is on is the real thing there, whichever button it is over: the camera sways a
  // little with the pointer, the buttons do not (owner, 2026-12-23: "the Toy Box highlight goes around the Flask")
  const aim = useRef<Aim | null>(null);
  useEffect(() => {
    if (room3d !== 'on') setMoved({}); // the flat house draws every toy on its pad
  }, [room3d]);
  useEffect(() => {
    if (artboard === 'phone') setRoom3d('off'); // never on a phone's shape
  }, [artboard]);
  const [lid, setLid] = useState<string>('closed'); // a toy box frame: closed, open_f04 ... open
  const [toysOut, setToysOut] = useState<string[]>([]);
  const [engine, setEngine] = useState('parked');
  const [toots, setToots] = useState(0);
  const [asking, setAsking] = useState(false); // the question about LinkedIn is open
  // the toys' hover, click, focus and landing motions: the rendered frame each one shows
  const [toyAt, setToyAt] = useState<Record<string, string>>({});
  const frames = useRef<InstanceType<ToyMotion['ToyFrames']> | null>(null);
  const [dropHot, setDropHot] = useState(false);
  const boxOpen = lid !== 'closed';
  const [hot, setHot] = useState<string | null>(null);
  const [lean, setLean] = useState<string | null>(null); // the object with the keyboard's focus
  const [rattle, setRattle] = useState(0); // the inviting rattle: how many so far
  const [letters, setLetters] = useState(false); // the engraving lights up on the first open
  const [panel, setPanel] = useState<Panel | null>(null);
  const [current, setCurrent] = useState(0); // roving tabindex
  const [settingsOpen, setSettingsOpen] = useState(false);
  // The welcome note (#46; owner, 2026-12-12: it comes in, then blends into the room, and pops out
  // again when clicked): 'up', the paper over the room (it flies in on arrival), or 'wall', pinned in
  // its place in the room render. noteAnim: the move playing.
  const [note, setNote] = useState<'up' | 'wall'>('up');
  const [noteAnim, setNoteAnim] = useState<'arrive' | 'pop' | 'settle' | null>('arrive');
  const noteEl = useRef<HTMLDivElement>(null);
  const noteNow = useRef({ note: 'up', anim: 'arrive' as string | null, refocus: false });
  noteNow.current.note = note;
  noteNow.current.anim = noteAnim;
  // the art is in (the loading screen leaves): the note flies in only then
  const [ready, setReady] = useState(false);
  // the drill-in close-up showing (folder_box, desk), or none (#50); cuFrom: the room object it came from
  const [closeup, setCloseup] = useState<string | null>(null);
  const [sails, setSails] = useState<{ at: Mark; then: () => void } | null>(null);
  const [sealed, setSealed] = useState(true); // in the 3D room: the Runonrise folder has its mark
  // the folder carousel over the blurred room (#50; owner, 2026-12-12), and the folder it opened on
  const [carousel, setCarousel] = useState<string | null>(null);
  /** The sails come to the mark on this card of the carousel's. */
  const sail = (from: HTMLElement, then: () => void) => {
    const card = from.querySelector('img')!.getBoundingClientRect();
    setSails({ at: { x: card.left + card.width * 0.5005, y: card.top + card.height * 0.6055, h: card.height * 0.3128 }, then });
  };
  // the folder box stays open from one view to the other, each with its own way to show it: the real folders in 3D, the
  // carousel in the flat house
  useEffect(() => {
    if (room3d === 'on' && carousel) {
      setCarousel(null);
      setCloseup('folder_box');
    } else if (room3d === 'off' && closeup === 'folder_box' && ab?.carousels?.folder_box) {
      setCloseup(null);
      setCarousel('folder_box');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room3d]);
  const [drawn3d, setDrawn3d] = useState(false); // the 3D room's curtains are drawn (owner, 2026-12-22, #101)
  const [lamp3d, setLamp3d] = useState(false); // its ceiling light is on (owner, 2026-12-23, #101)
  const switchLamp = () => {
    sound.unlock();
    sound.play('theme-chain-tick');
    setLamp3d((l) => !l);
  };
  // the island's ambience: night (crickets, owls) or day (birds, breeze, chimes), faint through the
  // window; nothing before the first click (sound.ts)
  // (at the main menu on the TV it is quiet: that has music of its own, src/plain/enhance.ts)
  const [away, setAway] = useState(false);
  useEffect(() => {
    const home = () => setAway(false);
    addEventListener('pf:home', home);
    return () => removeEventListener('pf:home', home);
  }, []);
  const toMenu = useCallback(() => {
    setHot(null);
    setAway(true);
    dispatchEvent(new Event('pf:menu'));
  }, []);
  useEffect(() => sound.ambience(away ? null : mood === 'lamplit' ? 'ambience-night' : 'ambience-day', away ? 0 : 0.2), [mood, away]);
  const cuFrom = useRef('');
  const [mailSent, setMailSent] = useState(false); // a letter is in the mailbox: its flag stays up
  const onMailSent = useCallback(() => setMailSent(true), []);
  // "Show names": every object's label at once, for a quick skim (#50)
  const [names, setNames] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const art = useRef<HTMLDivElement>(null);
  const stageEl = useRef<HTMLDivElement>(null);
  const spilling = useRef<string[]>([]);
  const cancelLid = useRef<() => void>(() => {});
  const cancelEngine = useRef<() => void>(() => {});
  const lap = useRef<{ running: boolean; toot: boolean }>({ running: false, toot: false });
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean; over: boolean } | null>(null);
  const suppressClick = useRef(false);
  const allToys = useMemo(() => data.objects.filter((o) => o.toy).map((o) => o.group), [data.objects]);

  const layers = (ab?.layers[mood] ?? ab?.layers.lamplit ?? {}) as Record<string, LayerEntry>;
  const layersNow = useRef(layers); // (the frames below outlive a turn of the screen)
  layersNow.current = layers;
  const base = `/art/house2d/${mood}/${artboard}`;
  // toys only once they are out; the nameplate only while the lid is shut (it is on the lid's front,
  // so once the lid swings up it is no longer there, #50)
  // the close-up an object leads to: its own (the folder box), or the one it is a part of (the desk's papers)
  const cuOf = (id: string) => ab?.closeups && Object.keys(ab.closeups).find((k) => k === id || ab.closeups![k]!.parts[id]);
  // the folder box and each folder open the carousel, where there is one (it replaces their close-up)
  const carouselOf = (id: string) => ab?.carousels && Object.keys(ab.carousels).find((k) => k === id || ab.carousels![k]!.items.includes(id));
  const objects = useMemo(
    () =>
      data.objects.filter(
        // a part with a close-up (a folder, a sticker, the papers on the desk) is reached there, not in the crowded room
        // the note on the wall is a button only while it is there (not popped out)
        (o) => (!o.toy || toysOut.includes(o.group)) && !(o.id === 'nameplate' && lid !== 'closed') && !(cuOf(o.id) ? cuOf(o.id) !== o.id : o.mask && carouselOf(o.id)) && !(o.id === 'welcome_note' && note === 'up') &&
          !(WALLS.has(o.id) && offView(layers[`${o.group}__rest`]?.rect)) &&
          (!ONLY_3D[o.id] || (room3d === 'on' && !(o.id === 'light_switch' && switchOff))), // (the flat house's are a picture)
      ),
    [data.objects, toysOut, lid, ab, note, room3d, switchOff, stage],
  );

  // which state each group shows
  const stateOf = useCallback(
    (group: string): string => {
      const by = panel?.kind === 'section' ? panel.by : null;
      switch (group) {
        case 'toybox':
          return lid !== 'closed' ? lid : hot === 'toybox' || rattle % 2 ? 'hover' : 'closed';
        case 'mailbox':
          return mailSent ? 'flag_up' : 'closed'; // (its letter and its flap move in its own view, MailboxPopup.tsx)
        case 'trophy_shelf':
          return by?.startsWith('trophy_') ? `${by}_lifted` : 'rest';
        case 'papers_education':
        case 'papers_interests':
          return by === group ? 'slid' : 'rest';
        case 'desk_laptop':
          return by === 'desk_laptop' || by?.startsWith('sticker_') ? 'turned' : 'rest';
        case 'folder_box':
          return by?.startsWith('folder_0') || by?.startsWith('folder_1') ? `${by}_lifted` : 'rest';
        case 'engine':
          return engine;
        default:
          return toyAt[group] ?? DEFAULT_STATE[group] ?? 'rest';
      }
    },
    [lid, hot, panel, engine, rattle, toyAt, mailSent],
  );
  const layerOf = (group: string) => {
    const state = stateOf(group);
    const l = layers[`${group}__${state}`];
    // a lap frame with no render (inside the tunnel the hill hides the whole engine): not drawn
    if (!l && group === 'engine' && state.startsWith('path_')) return undefined;
    return l ?? layers[`${group}__${DEFAULT_STATE[group] ?? 'rest'}`];
  };

  // the drawn layers, far to near
  const groups = Object.keys(DEFAULT_STATE).filter((g) => (!TOY_GROUPS.has(g) || toysOut.includes(g)) && !(g === 'welcome_note' && note === 'up'));
  const drawn = groups.map((g) => layerOf(g)).filter((l): l is LayerEntry => Boolean(l));
  drawn.sort((a, b) => a.z - b.z);

  // the first view: the loading screen leaves once the plate and every default layer are in
  const first = useRef<{ total: number; done: Set<string>; over: boolean } | null>(null);
  if (!first.current) first.current = { total: drawn.length + 1, done: new Set(), over: false };
  const artDone = useCallback(
    (file: string, ok: boolean) => {
      const f = first.current!;
      if (f.over) return;
      if (!ok) {
        f.over = true;
        console.warn(`house art failed: ${file}`);
        hooks?.onError?.();
        return;
      }
      f.done.add(file);
      hooks?.onProgress?.(f.done.size, f.total);
      if (f.done.size >= f.total) {
        f.over = true;
        hooks?.onReady?.();
        setReady(true);
      }
    },
    [hooks],
  );

  // where each object's button sits
  const entryOf = (o: HouseObject): LayerEntry | undefined => {
    if (ONLY_3D[o.id]) return ONLY_3D[o.id];
    const e = o.mask ? layers[`mask__${o.mask}`] : layerOf(o.group);
    return e && { ...e, ...moved[o.group] };
  };
  // the button covers the object itself (hit), not its soft shadow (rect)
  const rectOf = (o: HouseObject): Rect | null => {
    const e = entryOf(o);
    return e ? (e.hit ?? e.rect) : null;
  };
  // nearer objects take the click where buttons overlap; a part (trophy, folder, sticker) sits just
  // above the object it belongs to
  const stackOf = (o: HouseObject): number => {
    const own = entryOf(o)?.z ?? 0;
    return o.mask ? Math.max(own, layerOf(o.group)?.z ?? 0) * 2 + 1 : own * 2;
  };
  // the welcome note's place on the wall (its layer; until it has one, just under the sign)
  const wallNote = (): Rect => {
    const l = layers['welcome_note__rest'];
    if (l) return l.hit ?? l.rect;
    const xs = ab!.quads.wall_sign.map((p) => p[0]), ys = ab!.quads.wall_sign.map((p) => p[1]);
    const [x0, x1, y1] = [Math.min(...xs), Math.max(...xs), Math.max(...ys)], w = x1 - x0;
    return [x0 + w * 0.3, y1 + 0.004, x1 - w * 0.3, y1 + w * 0.22];
  };
  // the welcome note hangs just under the "Ellison Naz" sign, so its label goes under the note:
  // above it, the label covered the name (owner, 2026-12-13)
  const labelBelow = (o: HouseObject) => o.id === 'welcome_note';
  const anchorOf = (o: HouseObject): Pt | null => {
    const a = ab?.labels[o.id];
    if (a && !moved[o.group]) return a;
    const r = rectOf(o);
    return r ? [(r[0] + r[2]) / 2, labelBelow(o) ? r[3] : r[1]] : null;
  };

  // ---------------------------------------------------------- actions
  const open = useCallback(
    (o: HouseObject, from: HTMLElement | null) => {
      sound.unlock();
      if (o.action.kind === 'note') {
        popNote();
        return;
      }
      settleNote(); // anything else in the room: the note goes back on the wall first
      if (o.action.kind === 'lamp') return switchLamp();
      if (o.action.kind === 'menu') return toMenu();
      if (o.action.kind === 'curtains') {
        setDrawn3d((d) => !d);
        sound.play('curtain-draw');
        return;
      }
      // (in the 3D room the real folders come out of the box instead: owner, 2026-12-22, #100)
      const car = !carousel && !closeup && room3d !== 'on' && carouselOf(o.id);
      if (car) {
        cuFrom.current = o.id;
        setCarousel(o.id);
        sound.play('folder-lift');
        return;
      }
      const cu = !carousel && !closeup && cuOf(o.id);
      if (cu) {
        // an object with a close-up cuts to it first (the folder box: its folders in a staircase)
        cuFrom.current = o.id;
        setCloseup(cu);
        sound.play('folder-lift');
        return;
      }
      // the Runonrise folder, the first time in a visit: the sails bring its mark, then it opens (in the 3D room the
      // folder does this itself, once it is in the visitor's hands: FolderPopup.tsx)
      if (o.id === HERO && carousel && from?.querySelector('img') && sailsDue()) return sail(from, () => open(o, from));
      const a = o.action;
      if (a.kind === 'box') {
        // the open box closes on a click too: any toys still out go back in first (#50)
        if (!boxOpen) openBox();
        else if (toysOut.length) tidyUp();
        else allAway();
        return;
      }
      opener.current = from;
      if (a.kind === 'index') setPanel({ kind: 'index' });
      else if (a.kind === 'section') {
        setPanel({ kind: 'section', section: a.section, focus: a.focus, by: o.id });
        for (const [n, delay] of opensWith(o.id)) sound.play(n, { delay });
      }
      else if (a.kind === 'leave') ride(a.url, from);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [boxOpen, data.objects, toysOut, ab, closeup, carousel, room3d],
  );
  /** A part of the close-up is pointed at or focused: the same answer as in the room (its sound; in 3D, its motion). */
  const partHot = useCallback((id: string | null) => {
    setHot(id);
    if (id) sound.hover(id);
  }, []);
  // the welcome note: back onto the wall, or off it again (#46)
  function settleNote() {
    const n = noteNow.current;
    if (n.note !== 'up' || n.anim === 'settle') return;
    n.refocus = Boolean(noteEl.current?.contains(document.activeElement));
    setNoteAnim('settle');
  }
  function popNote() {
    setNote('up');
    setNoteAnim('pop');
    sound.play('envelope-fold');
  }
  const noteDone = (move: string) => {
    if (move === 'settle') {
      setNote('wall');
      if (noteNow.current.refocus) requestAnimationFrame(() => buttons.current.get('welcome_note')?.focus());
    }
    setNoteAnim(null);
  };
  useEffect(() => {
    if (note !== 'up') return;
    // a touch anywhere else pins it back (a touch on the paper does too: its own click)
    const on = (e: PointerEvent) => {
      if ('loading' in document.documentElement.dataset) return; // ("Let's go!" on the main menu: nobody has seen it yet)
      if (!noteEl.current?.contains(e.target as Node)) settleNote();
    };
    document.addEventListener('pointerdown', on, true);
    return () => document.removeEventListener('pointerdown', on, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note]);

  const leaveCloseup = useCallback(() => {
    setCloseup(null);
    setCarousel(null);
    sound.play('folder-drop');
    requestAnimationFrame(() => buttons.current.get(cuFrom.current)?.focus());
  }, []);

  /** What a folder or a thing on the desk is in comes up with it, so that its own popup has its place. */
  function behind(o: HouseObject) {
    const car = room3d !== 'on' && carouselOf(o.id), cu = car ? undefined : cuOf(o.id);
    if ((car ? carousel : closeup === cu) || (!car && cu !== 'desk' && cu !== 'folder_box')) return;
    cuFrom.current = car || cu!;
    setCarousel(car ? o.id : null);
    setCloseup(cu ?? null);
  }

  /** A section from the index or the blueprint, brought up by its own object, the way a click on it does (trip.ts). */
  const openNow = useRef(open);
  openNow.current = open;
  const trip = useRef(() => {});
  useEffect(() => () => trip.current(), [room3d, artboard]);
  const go = (id: string, plan = false) => {
    const own: Record<string, string> = { experience: HERO, achievements: 'trophy_1_cup', linkedin: 'bridge' };
    const o = data.objects.find((x) => (own[id] ? x.id === own[id] : x.action.kind === 'section' && x.action.section === id));
    trip.current();
    if (o?.action.kind === 'leave') {
      setPanel(null);
      return ride(o.action.url, opener.current);
    }
    const a = o?.action.kind === 'section' ? o.action : undefined;
    const direct = () => {
      if (o) behind(o);
      setPanel({ kind: 'section', section: id, focus: a?.focus, by: o?.id ?? 'index' });
    };
    // what it is in, and what is open now
    const shown = carousel ? carouselOf(carousel) : closeup, out = toysOut.includes(o?.group ?? '');
    const within = o && (o.toy ? (out ? undefined : 'toybox') : (room3d !== 'on' && carouselOf(o.id)) || cuOf(o.id));
    const steps = [...new Set([within, o?.id])].filter((x): x is string => Boolean(x) && x !== shown);
    // (from All sections a toy comes without tipping the toy box out: owner, 2026-12-12, #50. And what this view does not show has no way to it)
    if (!o || (o.toy && !out && (!plan || boxOpen)) || (within !== shown && !objects.some((x) => x.id === steps[0]))) return direct();
    find(id);
    setPanel(null);
    if (shown && shown !== within) {
      setCloseup(null);
      setCarousel(null);
    }
    if (!steps.length) return;
    let off = false;
    trip.current = () => (off = true);
    void import('./trip').then((m) => {
      if (!off) trip.current = m.travel({ steps, press: (x, el) => openNow.current(data.objects.find((y) => y.id === x)!, el), lost: direct }, (x) => buttons.current.get(x));
    }, direct);
  };
  useEffect(() => {
    if (panel?.kind === 'section') find(panel.section);
  }, [panel]);

  const closePanel = useCallback(() => {
    if (panel?.kind === 'section' && panel.by) {
      const n = closesWith(panel.by);
      if (n) sound.play(n);
    }
    setPanel(null);
    const back = opener.current;
    opener.current = null;
    // (a folder a link led to: the focus goes to that folder)
    requestAnimationFrame(() => (back?.isConnected ? back : document.querySelector<HTMLElement>('.house-carousel-card[aria-current]'))?.focus());
  }, [panel]);

  // ---------------------------------------------------------- choreography
  const px = (p: Pt): Pt => [p[0] * stage.width, p[1] * stage.height];
  const mouth = (): Pt => px(ab?.pads.toybox_mouth ?? [0.5, 0.6]);
  /** Where the toy that is held up lies on the rug, px, if it is out of the box. */
  const liesAt = () => {
    const r = panel?.kind === 'section' && toysOut.includes(panel.by) ? toyEl(panel.by)?.getBoundingClientRect() : null;
    return r ? { x: r.left + r.width / 2, y: r.top + r.height * 0.74, h: r.height * 0.8 } : undefined;
  };
  const toyEl = (g: string) => art.current?.querySelector<HTMLElement>(`[data-group="${CSS.escape(g)}"]`) ?? null;
  const toyCenter = (g: string): Pt => {
    const r = layers[`${g}__rest`]?.rect ?? [0.5, 0.5, 0.5, 0.5];
    return [((r[0] + r[2]) / 2) * stage.width, ((r[1] + r[3]) / 2) * stage.height];
  };

  function openBox() {
    cancelLid.current();
    if (!opened.current && !reducedMotion()) setLetters(true);
    opened.current = true;
    sound.play('toybox-creak-open');
    announce(t('live.boxOpen').replace('{n}', String(allToys.length)));
    if (reducedMotion()) {
      setLid('open');
      setToysOut(allToys); // toys appear already on their pads
      return;
    }
    cancelLid.current = flipbook(LID_FRAMES, LID_TIMES, setLid);
    setTimeout(() => {
      spilling.current = allToys;
      setToysOut(allToys);
    }, 250);
  }

  function closeBox(after?: () => void) {
    cancelLid.current();
    if (reducedMotion()) {
      setLid('closed');
      after?.();
      return;
    }
    sound.play('toybox-creak-close');
    cancelLid.current = flipbook([...LID_FRAMES].reverse(), [0, 80, 170, 280, 420], setLid, () => {
      sound.play('toybox-close-thud');
      toyMotion?.jolt(toyEl('toybox'));
      after?.();
    });
  }

  // toys that just came out of the box fly to their pads
  useLayoutEffect(() => {
    const list = spilling.current;
    if (!list.length) return;
    spilling.current = [];
    const [mx, my] = mouth();
    const run = (m: ToyMotion) =>
      list.forEach((g, i) => {
        const el = toyEl(g);
        if (!el) return;
        el.style.removeProperty('opacity');
        const [cx, cy] = toyCenter(g);
        const [snd, bounces] = LANDING[g] ?? ['block-clunk', 1];
        frames.current?.lifted(g);
        // over the 3D room, a toy with a real body sounds its own touchdowns (landed, below)
        m.spill(el, mx - cx, my - cy, i * 70, bounces, (n) => !physical.current.has(g) && sound.play(snd, { tier: n === 1 ? 1 : 0 }))
          .finished.then(() => frames.current?.settled(g), () => {}); // (picked up or put away in the air: cancelled)
      });
    if (toyMotion) return run(toyMotion);
    // not here yet (a very quick first open): the toys wait out of sight, then spill
    for (const g of list) toyEl(g)?.style.setProperty('opacity', '0');
    void loadToyMotion().then(run);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toysOut]);

  function allAway() {
    announce(t('live.allAway'));
    closeBox();
    requestAnimationFrame(() => buttons.current.get('toybox')?.focus());
  }

  const tidyUp = () => {
    if (tidying.length) return; // already putting them back
    const [mx, my] = mouth();
    if (reducedMotion()) {
      setToysOut([]);
      allAway();
      return;
    }
    // one at a time, as a kid puts them back: the one nearest the box first
    // the box's front rim on screen: a little below its mouth (the top's centre), in proportion to the box
    const rimY = my + 0.155 * (buttons.current.get('toybox')?.getBoundingClientRect().width ?? 0);
    const far = (g: string) => Math.hypot(toyCenter(g)[0] - mx, toyCenter(g)[1] - my);
    const out = [...toysOut].sort((a, b) => far(a) - far(b));
    out.forEach((g, i) => {
      const el = toyEl(g);
      const [cx, cy] = toyCenter(g);
      if (el) {
        setTimeout(() => frames.current?.lifted(g), i * TIDY_STRIDE);
        for (const a of el.getAnimations()) a.cancel(); // still landing from the spill: picked up from here
        toyMotion?.putBack(el, mx - cx, rimY - cy, i * TIDY_STRIDE, TIDY_MOVE);
      }
      sound.play('tidy-thunk', { delay: i * TIDY_STRIDE + TIDY_MOVE }); // as it lands in the box
      setTimeout(() => setTidying((was) => [...was, g]), i * TIDY_STRIDE); // the 3D room picks it up too
    });
    setTimeout(() => {
      setToysOut([]);
      setTidying([]);
      allAway();
    }, tidyLength(out.length));
  };

  /** What is really under the pointer (`o`: the button it is over). From the keyboard, or in the flat house: the button's. */
  const under = (o: HouseObject | null, e: { clientX: number; clientY: number; detail?: number }) => {
    if (!aim.current || e.detail === 0) return o;
    const id = aim.current(e.clientX, e.clientY, objects.map((x) => x.id));
    return data.objects.find((x) => x.id === id) ?? null;
  };
  const point = (o: HouseObject | null) => {
    if ((o?.id ?? null) === hot) return;
    setHot(o?.id ?? null);
    if (!o) return;
    warm(o);
    sound.hover(o.id);
  };
  const aiming = useRef(0);
  const onAim = (e: React.PointerEvent) => {
    if (!aim.current || panel || closeup || carousel || (e.type === 'pointermove' && e.buttons)) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(aiming.current);
    aiming.current = requestAnimationFrame(() => pointRef.current(under(null, { clientX, clientY })));
  };
  const pointRef = useRef(point);
  pointRef.current = point;

  // drag a spilled toy back into the box (the rim lights up)
  const onToyDown = (o: HouseObject, e: React.PointerEvent<HTMLButtonElement>) => {
    suppressClick.current = false; // a drag by touch ends with no click to ignore: never the next tap
    if (aim.current) o = under(o, { clientX: e.clientX, clientY: e.clientY }) ?? o;
    if (!o.toy || e.button !== 0) return;
    if (hands.current) {
      if (hands.current.down(o.group, e.nativeEvent)) e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (drag.current) toyEl(drag.current.id)?.style.removeProperty('transform'); // a drag whose release never came
    drag.current = { id: o.group, x: e.clientX, y: e.clientY, moved: false, over: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onToyMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (hands.current) {
      if (!e.buttons) return onToyUp(e);
      const h = hands.current.move(e.nativeEvent);
      if (h.moved) setHot(null); // its label waits until it lies still
      return setDropHot(h.over);
    }
    const d = drag.current;
    if (!d || !toyMotion) return;
    if (!e.buttons) return onToyUp(e); // let go where the page never heard it (outside the window): end the drag here
    const held = d.moved;
    setDropHot(toyMotion.dragMove(d, e.nativeEvent, e.currentTarget, toyEl(d.id), layerOf('toybox')?.shape, stageEl.current?.getBoundingClientRect()));
    if (d.moved && !held) frames.current?.lifted(d.id);
  };
  /** A toy is in the box: it is no longer out, and the last one shuts the lid. */
  const putIn = (id: string) => {
    const left = toysOut.filter((g) => g !== id);
    setToysOut(left);
    if (!left.length) allAway();
  };
  const onToyUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (hands.current) {
      if (hands.current.up()) suppressClick.current = true;
      return setDropHot(false);
    }
    const d = drag.current;
    drag.current = null;
    setDropHot(false);
    e.currentTarget.style.transform = '';
    if (!d) return;
    const el = toyEl(d.id);
    if (el) el.style.transform = ''; // always, so a toy can never stay where a drag left it (stuck on the wall, #76)
    if (!d.moved) return;
    suppressClick.current = true;
    const from = `translate(${e.clientX - d.x}px, ${e.clientY - d.y}px)`;
    if (d.over) {
      const [mx, my] = mouth();
      const [cx, cy] = toyCenter(d.id);
      sound.play('tidy-thunk', { delay: 300 });
      const finish = () => putIn(d.id);
      if (el && !reducedMotion() && toyMotion) toyMotion.putAway(el, mx - cx, my - cy, 0, from).finished.then(finish, finish);
      else finish();
    } else if (el && !reducedMotion()) {
      toyMotion?.springBack(el, `${from} scale(1.05)`).finished.then(() => d.id === 'photo_prints' && frames.current?.settled(d.id), () => {});
    }
  };

  // the toys answer the pointer, the focus and their open panel (over the 3D room, the room does it)
  const flat = room3d === 'off';
  useEffect(() => {
    if (!toyMotion) return;
    frames.current ??= new toyMotion.ToyFrames((g, s) => setToyAt((was) => ({ ...was, [g]: s })), toyEl, (g) => {
      const h = layersNow.current[`${g}__rest`]?.hit, r = stageEl.current?.getBoundingClientRect();
      return h && r ? [r.left + ((h[0] + h[2]) / 2) * r.width, r.top + ((h[1] + h[3]) / 2) * r.height] : null;
    });
    const out = (g: string | null | undefined) => (flat && g && toysOut.includes(g) && !tidying.length ? g : null);
    if (!flat || !toysOut.length) return frames.current.reset();
    frames.current.hot(drag.current?.moved ? null : out(hot));
    frames.current.lean(out(lean));
    frames.current.present(out(panel?.kind === 'section' ? panel.by : null));
  }, [hot, lean, panel, toysOut, flat, tidying]);

  // the engine runs one lap of the oval, through the tunnel and over the bridge, while the leave dialog
  // asks (#76). Confirm opens LinkedIn straight from the click and the lap ends with a toot; Stay lets
  // it finish the lap and park. A second click mid-lap only asks again.
  function ride(url: string, from: HTMLElement | null) {
    const still = reducedMotion();
    find('linkedin');
    if (!still && !lap.current.running) {
      lap.current = { running: true, toot: false };
      sound.play('train-chug-loop');
      cancelEngine.current = flipbook(ENGINE_LAP, ENGINE_LAP.map((_, i) => (i + 1) * LAP_STEP), setEngine, () => {
        sound.stop('train-chug-loop');
        if (lap.current.toot) toot();
        lap.current = { running: false, toot: false };
      });
    }
    // (the question steps aside, so the lap can be seen)
    const ask = document.getElementById('leave-dialog');
    if (ask) ask.dataset.train = '';
    setAsking(true);
    openLeave(url, 'linkedin', from, () => {
      if (lap.current.running) lap.current.toot = true;
      else toot();
    }, () => {
      setAsking(false);
      delete ask?.dataset.train;
    });
  }
  function toot() {
    sound.play('train-toot');
    setToots((n) => n + 1);
  }

  // the inviting rattle, until the box is first opened: two quick lifts of the lid (2D: its hover frame)
  const opened = useRef(false);
  const cancelInvite = useRef(() => {});

  // warm the frames the house will need, as soon as its first pictures are in: a visitor who skips the island may open
  // the box in the first second (#125)
  useEffect(() => {
    if (!ready) return;
    for (const l of Object.values(layers)) if (l.group === 'toybox' || TOY_GROUPS.has(l.group)) preload(l.file, width);
    void loadToyMotion();
    const id = setTimeout(() => void loadToyMotion().then((m) => (cancelInvite.current = m.invite(setRattle, opened, () => sound.hover('toybox')))), 4000);
    return () => {
      clearTimeout(id);
      cancelInvite.current();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, width, ready]);

  // Escape closes the panel and returns focus
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || 'loading' in document.documentElement.dataset) return;
      if (document.querySelector('dialog[open]')) return; // the leave dialog handles its own
      if (panel) {
        e.preventDefault();
        closePanel();
      } else if (settingsOpen) setSettingsOpen(false);
      else if (closeup || carousel) leaveCloseup();
      else if (noteNow.current.note === 'up') settleNote();
    };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel, settingsOpen, closePanel, closeup, carousel, leaveCloseup]);

  // Arrows always work (owner, 2026-12-12: "the arrow keys don't work"): after a click on empty space
  // focus is on the page, not an object, so an arrow nobody handled is passed to whatever is showing,
  // the carousel's middle folder, the close-up's first part or the room's current object
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!/^Arrow/.test(e.key) || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (panel || settingsOpen || document.querySelector('dialog[open]')) return;
      const ae = document.activeElement;
      if (ae?.closest('input, textarea, select, [contenteditable], [role="radio"], [role="radiogroup"], [role="slider"]')) return;
      const to = carousel
        ? document.querySelector<HTMLElement>('.house-carousel-card[aria-current="true"]')
        : closeup
          ? document.querySelector<HTMLElement>('.house-closeup-part')
          : (buttons.current.get(objects[current]?.id ?? '') ?? null);
      if (!to || to === ae) return;
      e.preventDefault();
      to.focus({ preventScroll: true });
      to.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, bubbles: true, cancelable: true }));
    };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  }, [panel, settingsOpen, carousel, closeup, objects, current]);

  // roving tabindex: arrows move along the object list, Enter/Space open (native button)
  const onListKey = (e: ReactKeyboardEvent) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next = current;
    if (e.key in keys) next = (current + keys[e.key]! + objects.length) % objects.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = objects.length - 1;
    else return;
    e.preventDefault();
    setCurrent(next);
    buttons.current.get(objects[next]!.id)?.focus();
  };
  useEffect(() => {
    if (current >= objects.length) setCurrent(0);
  }, [objects.length, current]);

  // the prints as they lie now, for the photos' flight to their gallery and back (photo-flight.ts)
  const rug = useRef<() => Rug | null>(() => null);
  rug.current = () => {
    const stage = stageEl.current?.getBoundingClientRect();
    return stage && toysOut.includes('photo_prints') && !tidying.length ? { stage, artboard, live: hands.current?.prints } : null;
  };

  // preload the states an object can show next
  const warm = (o: HouseObject) => {
    if (o.id === 'photo_prints') void import('./photo-stories').then((m) => m.warm());
    for (const [id, l] of Object.entries(layers)) if (l.group === o.group && !id.startsWith('mask__')) preload(l.group === 'desk' ? l.cov! : l.file, width); // (the desk is in the plate: only its outline)
  };

  if (!ab) return <p className="house-missing">{data.name}</p>;

  const hotObject = dropHot ? (data.objects.find((o) => o.id === 'toybox') ?? null) : data.objects.find((o) => o.id === (hot ?? lean)); // (nothing pointed at: the one with the keyboard's focus)
  const hotLayer = hotObject ? (hotObject.mask ? layers[`mask__${hotObject.mask}`] : layerOf(hotObject.group)) : null;
  const ringLayer = hotLayer && !hotObject?.mask && !hotLayer.cov ? layers[`${hotObject!.group}__rest`] : hotLayer; // (a hover frame keeps the outline it has at rest)
  const outlineFile = hotObject?.mask ? ringLayer?.file : ringLayer?.cov;
  // the folder on the front door swings on its nail when it is pointed at, its ring with it (#125; as in the 3D room)
  const swings = hotObject?.id === 'door_folder' && room3d !== 'on';
  useEffect(() => {
    const own = toyEl('door_folder'), hit = layers.door_folder__rest;
    if (!swings || !own || !hit?.shape || reducedMotion()) return;
    const [x0, y0, x1, y1] = hit.rect, ys = hit.shape.filter((_, i) => i % 2), top = Math.min(...ys), nail = hit.shape[2 * ys.indexOf(top)]!;
    const frames = Array.from({ length: 25 }, (_, i) => ({ rotate: `${(2.2 * Math.sin((i / 24) * Math.PI * 5) * (1 - i / 24) ** 2).toFixed(3)}deg` }));
    const stage = art.current!, w = stage.offsetWidth, h = stage.offsetHeight;
    const swing = [own, stage.querySelector<HTMLElement>('.house-outline'), stage.parentElement!.querySelector<HTMLElement>('.house-invite')].map((el, i) => {
      if (!el) return null;
      const [l, t, r, b] = i < 2 ? [x0, y0, x1, y1] : [parseFloat(el.style.left) / w, parseFloat(el.style.top) / h, (parseFloat(el.style.left) + parseFloat(el.style.width)) / w, (parseFloat(el.style.top) + parseFloat(el.style.height)) / h];
      el.style.transformOrigin = `${(((nail - l!) / (r! - l!)) * 100).toFixed(1)}% ${(((top - t!) / (b! - t!)) * 100).toFixed(1)}%`;
      return el.animate(frames, { duration: 1700, easing: 'linear' });
    });
    return () => swing[1]?.cancel(); // (the ring goes with the pointer; the folder and its light swing out)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swings]);
  const hotAnchor = hotObject ? anchorOf(hotObject) : null;
  const [sw, sh] = [stage.width, stage.height];
  // the mailbox up close has a picture of its own: on a phone it fills the screen, wherever the room is
  const m = artboard === 'phone' ? Math.max(window.innerWidth, (window.innerHeight * 9) / 16) : 0;
  const mail = m ? { left: (window.innerWidth - m) / 2, top: (window.innerHeight - (m * 16) / 9) / 2, sw: m, sh: (m * 16) / 9 } : { left: stage.left, top: stage.top, sw, sh };
  const toPx = (q: readonly Pt[]) => q.map(([x, y]) => [x * sw, y * sh] as Pt) as unknown as [Pt, Pt, Pt, Pt];
  const sign = toPx(ab.quads.wall_sign);
  const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const SIGN_W = 640, SIGN_H = Math.max(80, (SIGN_W * dist(sign[0], sign[3])) / Math.max(1, dist(sign[0], sign[1])));
  // the popped-out note: the paper's render (tape and shadow) reaches OUT px past its box all round
  // (house.css), so it keeps OUT + 12 px from the screen's edges and the top bar
  const vw = typeof window === 'undefined' ? sw : window.innerWidth;
  const OUT = vw < 480 ? 25 : 33, M = OUT + 12;
  const BAR = 72 + OUT; // below the top bar (one row on every screen), with the tape clear of it
  const noteW = Math.min(440, vw - 2 * M);
  const noteLeft = vw / 2 - stage.left - noteW / 2;
  const toyCount = toysOut.length;
  // the toy box's label says what a click does now: open it, or close it
  const labelOf = (o: HouseObject) => (o.id === 'toybox' && boxOpen ? t('label.toyboxClose') : o.label);
  // its name stays on the screen: a thing near the edge (the phone's TV) has it moved in (about 8 px a letter)
  const hotW = Math.min(vw - 16, (hotObject ? labelOf(hotObject).length : 0) * 8 + 28);
  const hotX = hotAnchor && Math.min(Math.max(hotAnchor[0] * sw, hotW / 2 + 8 - stage.left), vw - stage.left - hotW / 2 - 8);


  useEffect(() => {
    // names over the room would hide behind the note: it goes back on the wall
    if (names) settleNote();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names]);

  // the laptop on the desk is open: its screen, where the view shows it (large enough to read), is its popup's place
  const laptopOpen = closeup === 'desk' && panel?.kind === 'section' && (panel.by === 'desk_laptop' || Boolean(panel.by?.startsWith('sticker_')));
  // a folder is out of the box: its words lie on its own sheets
  const folderOpen = panel?.kind === 'section' && (panel.section === 'github' || panel.by === HERO) && panel.focus;
  const sailSounds = { onSail: () => sound.play('sail-fwip'), onLand: () => sound.play('hero-folder-thump') };
  const mailOpen = panel?.kind === 'section' && panel.section === 'contact';
  // a flask is up in front of the visitor, talking
  const flaskOpen = panel?.kind === 'section' && isFlask(panel.by) ? panel.by : null;
  // a building block is, with its project
  const blockOpen = panel?.kind === 'section' && panel.section === 'projects' && isBlock(panel.by) ? panel.by : null;
  // the desk's papers are, up off the desk
  const papersOpen = panel?.kind === 'section' && (panel.by === 'papers_education' || panel.by === 'papers_interests') ? panel.by : null;
  // the controller is, under its game menu
  const padOpen = panel?.kind === 'section' && panel.by === 'controller';
  // a trophy is, off its shelf
  const trophies = data.objects.filter((o) => o.group === 'trophy_shelf' && o.mask);
  const trophyOpen = panel?.kind === 'section' ? trophies.find((o) => o.id === panel.by) : undefined;
  /** Where a thing on the wall is in the window now, by its outline. */
  const wallSpot = (g: string) => {
    const s = layers[`${g}__rest`]?.shape;
    if (!s) return undefined;
    const xs = s.filter((_, i) => i % 2 === 0), ys = s.filter((_, i) => i % 2), x = Math.min(...xs), y = Math.min(...ys);
    return new DOMRect(stage.left + x * stage.width, stage.top + y * stage.height, (Math.max(...xs) - x) * stage.width, (Math.max(...ys) - y) * stage.height);
  };
  // the plan of the house, and the framed photo (#125)
  const planOpen = panel?.kind === 'section' && panel.section === 'blueprint', frameOpen = panel?.kind === 'section' && panel.section === 'beginning';
  // the folder on the door shines until it has been opened once in this visit, so nobody has to search for where to start
  // (owner, 2026-12-24); a phone's picture has no door in it, so there All sections does
  const [invited, setInvited] = useState(true);
  useEffect(() => (planOpen ? () => setInvited(false) : undefined), [planOpen]);
  const invite = invited && !panel && !closeup && !carousel && !names, door = data.objects.find((o) => o.id === 'door_folder');
  const projectOf = (id: string) => {
    const a = data.objects.find((o) => o.id === id)?.action;
    return (a?.kind === 'section' && a.focus) || '';
  };
  /** A link inside a section to another entry ("See its folder", a hackathon's project) opens that one's own object. */
  const within = (e: ReactMouseEvent<HTMLElement>) => {
    const to = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')?.hash.slice(1);
    const o = to && !e.defaultPrevented && data.objects.find((x) => x.action.kind === 'section' && x.action.focus === to);
    if (!o || o.action.kind !== 'section') return;
    e.preventDefault();
    opener.current = buttons.current.get(o.id) ?? (carouselOf(o.id) ? null : opener.current);
    behind(o);
    setPanel({ kind: 'section', section: o.action.section, focus: to, by: o.id });
  };
  const display = ab?.closeups?.desk?.screen;
  const glassW = display ? (display[1]![0]! - display[0]![0]!) * sw : 0;
  const glass = display && glassW >= 720 ? { left: stage.left + display[0]![0]! * sw, top: stage.top + display[0]![1]! * sh, width: glassW } : undefined;

  return (
    <div className={`house${panel ? ' has-panel' : ''}${laptopOpen || mailOpen || folderOpen || flaskOpen || blockOpen || papersOpen || padOpen || trophyOpen || planOpen || frameOpen || panel?.kind === 'index' ? ' has-popup' : ''}${panel?.kind === 'section' && panel.section === 'photos' ? ' has-gallery' : ''}`} data-artboard={artboard} data-flask={flaskOpen ?? undefined} data-block={blockOpen ?? undefined} data-papers={papersOpen ?? undefined} data-pad={padOpen || undefined} data-trophy={trophyOpen?.id} data-index={panel?.kind === 'index' || undefined} onClick={within} onClickCapture={(e) => (sound.unlock(), (e.target as Element).closest('.btn-house') && sound.play('wood-knock', { tier: 0 }))} onKeyDownCapture={() => sound.unlock()}>
      <a
        className="skip-link house-skip"
        href="#house-index"
        onClick={(e) => {
          e.preventDefault();
          opener.current = buttons.current.get('nameplate') ?? null;
          setPanel({ kind: 'index' });
        }}
      >
        {t('house.skipLink')}
      </a>

      {/* ---------- top bar (DOM over the art) ---------- */}
      <div className="house-topbar">
        <div className="house-left">
          <button
            type="button"
            className="btn btn-house btn-small"
            data-invite={(invite && artboard === 'phone') || undefined}
            onClick={(e) => {
              opener.current = e.currentTarget;
              setPanel({ kind: 'index' });
            }}
          >
            {t('allSections')}
          </button>
          {artboard !== 'phone' && (
            <button type="button" className="btn btn-house btn-small" aria-pressed={names} onClick={() => setNames(!names)}>
              {t('showNames')}
            </button>
          )}
        </div>
        <div className="house-right">
          {artboard === 'phone' ? (
            <div className="room-settings">
              <button type="button" className="btn btn-house btn-small" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(!settingsOpen)}>
                {t('roomSettings')}
              </button>
              {settingsOpen && (
                <div className="room-settings-menu">
                  <ThemeSwitch t={t} theme={theme} />
                  <button type="button" className="btn btn-house btn-small" aria-pressed={names} onClick={() => setNames(!names)}>
                    {t('showNames')}
                  </button>
                  {/* (as the TV in the room does) */}
                  <button type="button" className="btn btn-house btn-small" onClick={() => (setSettingsOpen(false), toMenu())}>
                    {t('mainMenu')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Suspense fallback={null}>
                <See3D artboard={artboard} state={room3d} t={t} onState={setRoom3d} />
              </Suspense>
              <ThemeSwitch t={t} theme={theme} />
            </>
          )}
          <button type="button" className="btn btn-house btn-small" aria-pressed={muted} onClick={() => store.getState().setMuted(!muted)}>
            {muted ? t('sound.off') : t('sound.on')}
          </button>
        </div>
      </div>


      {/* ---------- the room ---------- */}
      <div className="house-backdrop" aria-hidden="true">
        <img src={`${base}/plate-${WIDTHS[artboard].at(-1)}.webp?v=${__ART_V__}`} alt="" />
      </div>
      <div
        className="house-stage"
        ref={stageEl}
        data-miss={(room3d === 'on' && !hot) || undefined}
        style={{ left: stage.left, top: stage.top, width: sw, height: sh, '--label-top': `${104 - stage.top}px`, '--low': `${Math.max(0, stage.top + sh - window.innerHeight)}px`, '--far': `${Math.max(0, stage.left + sw - vw)}px` } as React.CSSProperties}
        onPointerDown={onAim}
        onPointerMove={onAim}
        onPointerLeave={() => aim.current && point(null)}
        onClick={(e) => {
          // a tap that missed every button: the nearest object within NEAR_TAP px takes it
          if ((e.target as HTMLElement).closest('button, a, .house-panel, .lap-popup, .mb-popup, .fold-popup, .house-note-pop')) return;
          const s = stageEl.current?.getBoundingClientRect();
          if (!s) return;
          if (aim.current && !panel && !closeup) {
            const hit = under(null, e);
            if (hit) open(hit, buttons.current.get(hit.id) ?? null);
            return;
          }
          const x = e.clientX - s.left, y = e.clientY - s.top;
          let best: HouseObject | null = null, bestD = NEAR_TAP;
          for (const o of objects) {
            const shape = !o.mask ? entryOf(o)?.shape : undefined;
            const r = rectOf(o);
            const pts: [number, number][] = shape
              ? Array.from({ length: shape.length / 2 }, (_, i) => [shape[2 * i]! * sw, shape[2 * i + 1]! * sh])
              : r
                ? [[r[0] * sw, r[1] * sh], [r[2] * sw, r[1] * sh], [r[2] * sw, r[3] * sh], [r[0] * sw, r[3] * sh]]
                : [];
            if (!pts.length) continue;
            const d = distToPoly(x, y, pts);
            if (d < bestD) [best, bestD] = [o, d];
          }
          if (best) open(best, buttons.current.get(best.id) ?? null);
        }}
      >
        <svg width="0" height="0" className="sr-only" aria-hidden="true" focusable="false">
          <filter id="pf-ring" x="-10%" y="-10%" width="120%" height="120%">
            <feMorphology in="SourceAlpha" operator="dilate" radius="2.5" result="grown" />
            <feFlood className="house-ring-color" result="color" />
            <feComposite in="color" in2="grown" operator="in" result="ring" />
            <feComposite in="ring" in2="SourceAlpha" operator="out" />
          </filter>
        </svg>
        {room3d !== 'off' && (
          <Suspense fallback={null}>
            <Room3DLayer mood={mood} t={t} onState={setRoom3d} house={{ away, drawn: drawn3d, lamp: lamp3d, lid, hot: hot ?? lean, lean, toysOut, tidying, rattle, panel, closeup, sealed, lap: engine === 'parked' ? 0 : ENGINE_LAP.length * LAP_STEP, atTrack: engine !== 'parked' || asking, toots }} physical={physical.current} onLand={landed} aim={aim} hands={hands} onSound={sound.play}
              onMoved={(id, at) => setMoved(({ [id]: _, ...m }) => (at ? { ...m, [id]: at } : m))}
              onBoxed={(id) => {
                sound.play('tidy-thunk');
                putIn(id);
              }}
            />
          </Suspense>
        )}
                <div className={`house-art${carousel ? ' is-blurred' : ''}`} aria-hidden="true" ref={art}>
          <Img file={`${base}/plate`} width={width} className="house-layer" rect={[0, 0, 1, 1]} z={0} onDone={artDone} />
          {drawn.map((l) => (
            // one layer per group, whatever its state: the old frame stays until the new one is
            // decoded, so the toy box's lid (and every other swap) never blinks (owner, 2026-12-13:
            // "the box also keeps flickering a little bit when opening"; again 2026-12-17)
            <Layer key={artboard + l.group} l={l} width={width} className="house-layer" onDone={artDone} box={TOY_GROUPS.has(l.group) ? layers[`${l.group}__rest`] : undefined} />
          ))}
          {/* (the 3D room draws its own ring, round the real thing: room3d/things.ts) */}
          {room3d !== 'on' && ringLayer && outlineFile && <Img file={outlineFile} width={width} className="house-outline" rect={ringLayer.rect} z={500} />}
          {/* a narrow highlight crosses the brass once (400 ms), clipped to the plate's own shape */}
          {hotObject?.id === 'nameplate' && hotLayer && !reducedMotion() && (
            <div className="house-glint" style={{ ...pct(hotLayer.rect), zIndex: 501, ['--m' as string]: `url(${hotLayer.file}-${width}.webp?v=${__ART_V__})` }} />
          )}
          {/* and along the trophies on their shelf, as in the 3D room */}
          {hotObject?.id === 'trophy_shelf' && ringLayer?.cov && !reducedMotion() && (
            <div className="house-glint is-shelf" style={{ ...pct(ringLayer.rect), zIndex: 501, ['--m' as string]: `url(${ringLayer.cov}-${width}.webp?v=${__ART_V__})` }} />
          )}
          {(engine !== 'parked' || toots > 0) && ab && room3d !== 'on' && (
            <Suspense fallback={null}>
              <Steam state={engine} path={ab.engine_path} laps={ENGINE_LAP.length} toots={toots} />
            </Suspense>
          )}
          {letters && layers.toybox__closed && (
            <div className="house-letters" style={{ ...pct(layers.toybox__closed.rect), zIndex: 499, ['--m' as string]: `url(/art/house2d/masks/${artboard}/engraving.webp?v=${__ART_V__})` }} onAnimationEnd={() => setLetters(false)} />
          )}
        </div>

        {/* the name: real text laid on the rendered sign board above the bed (owner, 2026-12-12: part of
            the room, not stuck on it). The board is blank in the render; the type fills half its height. */}
        <div className={`house-sign${carousel ? ' is-blurred' : ''}`} style={{ width: SIGN_W, height: SIGN_H, transform: flatMatrix(SIGN_W, SIGN_H, sign) }}>
          <h1 className="house-sign-name" id="house-title" tabIndex={-1} style={{ fontSize: Math.round(SIGN_H * 0.5) }}>
            {data.name}
          </h1>
        </div>
        {/* the welcome note off the wall: it flies in on arrival and goes back on the wall at the
            first touch anywhere (or Escape); the note on the wall pops it out again (#46) */}
        {note === 'up' && (ready || noteAnim !== 'arrive') && (
          <Suspense fallback={null}>
            <WelcomeNote
              move={noteAnim}
              name={data.name}
              role={data.roleLine}
              intro={data.aboutIntro}
              label={t('showNote')}
              pin={t('pinNote')}
              style={{ left: noteLeft, top: BAR - stage.top, width: noteW, maxHeight: `calc(100dvh - ${BAR + 16 + OUT}px)` }}
              elRef={noteEl}
              wall={() => {
                const w = wallNote(), s = stageEl.current?.getBoundingClientRect();
                return s ? { x: w[0] * s.width + s.left, y: w[1] * s.height + s.top, w: (w[2] - w[0]) * s.width, h: (w[3] - w[1]) * s.height } : null;
              }}
              onSettle={settleNote}
              onDone={noteDone}
            />
          </Suspense>
        )}

        {/* the clickable objects: one roving-tabindex list */}
        <ul className="house-objects" aria-label={t('allSections')} onKeyDown={onListKey} hidden={Boolean(closeup || carousel)}>
          {objects.map((o, i) => {
            const r = rectOf(o);
            if (!r) return null;
            return (
              <li key={o.id}>
                <button
                  ref={(el) => {
                    if (el) buttons.current.set(o.id, el);
                    else buttons.current.delete(o.id);
                  }}
                  type="button"
                  className={`house-object${o.mask ? ' is-part' : ''}`}
                  tabIndex={i === current ? 0 : -1}
                  aria-haspopup={ONLY_3D[o.id] || o.action.kind === 'menu' || o.action.kind === 'box' || o.action.kind === 'note' ? undefined : 'dialog'}
                  aria-pressed={o.action.kind === 'curtains' ? drawn3d : o.action.kind === 'lamp' ? lamp3d : undefined}
                  aria-expanded={o.action.kind === 'box' ? boxOpen : o.action.kind === 'note' ? false : undefined}
                  style={{ ...(!o.mask && entryOf(o)?.shape ? shapeArea(entryOf(o)!.shape!, sw, sh) : hitArea(r, sw, sh, Boolean(o.mask))), zIndex: stackOf(o) }}
                  onPointerEnter={() => aim.current || point(o)}
                  onPointerLeave={() => aim.current || setHot((h) => (h === o.id ? null : h))}
                  onFocus={(e) => {
                    settleNote();
                    setCurrent(i);
                    const keys = e.currentTarget.matches(':focus-visible');
                    if (keys) setLean(o.id);
                    if (keys || !aim.current) point(o); // (in the 3D room a click's focus is not what is pointed at)
                  }}
                  onBlur={() => {
                    setHot((h) => (h === o.id ? null : h));
                    setLean(null);
                  }}
                  onPointerDown={(e) => onToyDown(o, e)}
                  onPointerMove={onToyMove}
                  onPointerUp={onToyUp}
                  onPointerCancel={onToyUp}
                  onLostPointerCapture={onToyUp}
                  onClick={(e) => {
                    if (suppressClick.current) {
                      suppressClick.current = false;
                      return;
                    }
                    const hit = under(o, e);
                    if (hit) open(hit, buttons.current.get(hit.id) ?? e.currentTarget);
                  }}
                >
                  <span className="sr-only">{labelOf(o)}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {closeup && ab?.closeups?.[closeup] && (
          <Suspense fallback={null}>
            <CloseUp
              file={`/art/house2d/${mood}/${artboard}/closeup_${closeup}`}
              width={width}
              parts={ab.closeups[closeup].parts}
              objects={data.objects}
              sw={sw}
              sh={sh}
              left={stage.left}
              top={stage.top}
              back={t('backToRoom')}
              onPick={(o, el) => open(o, el)}
              onBack={leaveCloseup}
              focusId={cuFrom.current}
              masks={ab.closeups[closeup].masks}
              maskBase={`/art/house2d/masks/${artboard}/closeup_${closeup}`}
              namesBelow={closeup === 'trophy_shelf'}
              frames={ab.closeups[closeup].frames}
              frameBase={`/art/house2d/${mood}/${artboard}/${closeup === 'trophy_shelf' ? 'trophies' : closeup}`}
              open={panel?.kind === 'section' ? (panel.by ?? null) : null}
              live={room3d === 'on'}
              onHot={partHot}
            />
          </Suspense>
        )}
        {carousel && ab?.carousels && (
          <Suspense fallback={null}>
            <FolderCarousel
              items={(ab.carousels[carouselOf(carousel)!]?.items ?? []).map((id) => data.objects.find((o) => o.id === id)).filter((o): o is HouseObject => Boolean(o))}
              dir={`/art/house2d/${mood}/folders`}
              startId={carousel}
              label={labelOf(data.objects.find((o) => o.id === 'folder_box') ?? data.objects[0]!)}
              back={t('backToRoom')}
              prev={t('carousel.prev')}
              next={t('carousel.next')}
              onPick={(o, el) => open(o, el)}
              onBack={leaveCloseup}
              onMove={() => sound.play('folder-lift')}
              t={t}
              busy={Boolean(panel)}
              sailing={Boolean(sails)}
              onReplay={(card) => sail(card, () => undefined)}
            />
          </Suspense>
        )}
        {names && !closeup && !carousel && (
          <Suspense fallback={null}>
            <NameTags objects={objects.filter((o) => !o.mask && o.id !== hotObject?.id)} anchorOf={anchorOf} labelOf={labelOf} labelBelow={labelBelow} sw={sw} sh={sh} left={stage.left} vw={vw} min={104 - stage.top}
              hot={hotAnchor && { x: hotX!, y: Math.max(hotAnchor[1] * sh, 104 - stage.top), w: hotW, below: labelBelow(hotObject!) }} />
          </Suspense>
        )}
        {invite && door && entryOf(door)?.shape && artboard !== 'phone' && (
          <>
            {/* (pointed at, it has its ring instead; in the 3D room it moves with the folder: keepsakes.ts) */}
            <Shine key={room3d} area={shapeArea(DOOR, sw, sh)} hidden={hotObject === door} />
            {hotObject !== door && anchorOf(door) && (
              <div className="house-label is-invite" aria-hidden="true" style={{ left: anchorOf(door)![0] * sw, top: anchorOf(door)![1] * sh }}>
                {t('plan.start')}
              </div>
            )}
          </>
        )}
        {hotObject && hotAnchor && !closeup && !carousel && (
          <div className={labelBelow(hotObject) ? 'house-label is-below' : 'house-label'} aria-hidden="true" style={{ left: hotX!, top: `max(${hotAnchor[1] * sh}px, var(--label-top))` }}>
            {labelOf(hotObject)}
          </div>
        )}

        {boxOpen && toyCount > 0 && (
          <div className="house-tidy">
            <button type="button" className="btn btn-house btn-small" onClick={tidyUp}>
              {t('tidyUp')}
            </button>
          </div>
        )}
      </div>

      {/* the curtains leave the 3D room dim: a way to turn on its light, and where the switch by the door is outside the
          view (a narrow window), the switch itself (owner, 2026-12-23, #101) */}
      {room3d === 'on' && (switchOff || (drawn3d && !lamp3d)) && !panel && !closeup && !carousel && (
        <div className="house-tidy house-dim">
          <button type="button" className="btn btn-house btn-small" onClick={switchLamp}>
            {t(lamp3d ? 'lampOff' : drawn3d ? 'lampOn' : 'lampOnly')}
          </button>
        </div>
      )}

      {/* each thing speaks for its own section (#100), in both views and on every screen; only All sections and the photos' gallery are the house's own */}
      {folderOpen && (
        <Suspense fallback={null}>
          <FolderPopup key={folderOpen} id={panel?.kind === 'section' ? panel.by : ''} t={t} label={labelOf(data.objects.find((o) => panel?.kind === 'section' && o.id === panel.by) ?? data.objects[0]!)} entryId={folderOpen} vw={vw} vh={typeof window === 'undefined' ? 0 : window.innerHeight} onClose={closePanel} flat={room3d !== 'on'} hero={panel?.kind === 'section' && panel.by === HERO} onSeal={setSealed} sounds={sailSounds} />
        </Suspense>
      )}
      {sails && (
        <Suspense fallback={null}>
          <SailCutscene at={sails.at} {...sailSounds} onDone={() => { setSails(null); sails.then(); }} />
        </Suspense>
      )}
      {flaskOpen && (
        <Suspense fallback={null}>
          <FlaskPopup
            key={flaskOpen}
            id={flaskOpen}
            t={t}
            label={labelOf(data.objects.find((o) => o.id === flaskOpen) ?? data.objects[0]!)}
            vw={vw}
            vh={typeof window === 'undefined' ? 0 : window.innerHeight}
            art={room3d === 'on' ? undefined : { base: `/art/house2d/${mood}/flasks`, from: liesAt() }}
            onClose={closePanel}
          />
        </Suspense>
      )}
      {blockOpen && (
        <Suspense fallback={null}>
          <BlockPopup
            id={blockOpen}
            cardId={projectOf(blockOpen)}
            t={t}
            label={labelOf(data.objects.find((o) => o.id === blockOpen) ?? data.objects[0]!)}
            vw={vw}
            vh={typeof window === 'undefined' ? 0 : window.innerHeight}
            mood={mood}
            art={room3d === 'on' ? undefined : { base: `/art/house2d/${mood}/blocks`, from: liesAt() }}
            all={BLOCKS.map(([b]) => ({ id: b, name: (data.objects.find((o) => o.id === b)?.label ?? '').replace(/ block · .*/, '') }))}
            onGo={(next) => {
              opener.current = buttons.current.get(next) ?? opener.current; // (closed, the focus is on the one last seen)
              setPanel({ kind: 'section', section: 'projects', focus: projectOf(next), by: next });
            }}
            onClose={closePanel}
          />
        </Suspense>
      )}
      {trophyOpen?.action.kind === 'section' && (
        <Suspense fallback={null}>
          <TrophyPopup
            id={trophyOpen.id as TrophyId}
            entryId={trophyOpen.action.focus ?? ''}
            title={data.sections.find((s) => s.id === 'achievements')?.title ?? ''}
            t={t}
            label={labelOf(trophyOpen)}
            vw={vw}
            vh={typeof window === 'undefined' ? 0 : window.innerHeight}
            art={room3d === 'on' ? undefined : { base: `/art/house2d/${mood}/trophies-held`, from: opener.current?.closest('.house-closeup') ? opener.current.getBoundingClientRect() : undefined }}
            all={trophies.map((o) => ({ id: o.id as TrophyId, name: (o.action.kind === 'section' && document.getElementById(o.action.focus ?? '')?.querySelector('.label')?.textContent) || o.label }))}
            onGo={(next) => {
              const o = trophies.find((x) => x.id === next);
              if (o?.action.kind !== 'section') return;
              opener.current = document.querySelector<HTMLElement>(`.house-closeup [data-id="${next}"]`) ?? opener.current; // (put back, the focus is on the one last seen)
              setPanel({ kind: 'section', section: 'achievements', focus: o.action.focus, by: next });
            }}
            onClose={closePanel}
          />
        </Suspense>
      )}
      {planOpen && (
        <Suspense fallback={null}>
          <BlueprintPopup tour={invited} t={t} title={labelOf(data.objects.find((o) => o.id === 'door_folder') ?? data.objects[0]!)} onGo={(id) => go(id, true)} onClose={closePanel} />
        </Suspense>
      )}
      {frameOpen && (
        <Suspense fallback={null}>
          <FramePopup t={t} label={labelOf(data.objects.find((o) => o.id === 'photo_frame') ?? data.objects[0]!)} from={room3d === 'on' ? undefined : wallSpot('photo_frame')} onClose={closePanel} />
        </Suspense>
      )}
      {padOpen && (
        <Suspense fallback={null}>
          <PadPopup
            title={data.sections.find((s) => s.id === 'hackathons')?.title ?? ''}
            t={t}
            label={labelOf(data.objects.find((o) => o.id === 'controller') ?? data.objects[0]!)}
            vw={vw}
            vh={typeof window === 'undefined' ? 0 : window.innerHeight}
            art={room3d === 'on' ? undefined : { base: `/art/house2d/${mood}/controller`, from: liesAt() }}
            onClose={closePanel}
          />
        </Suspense>
      )}
      {papersOpen && panel?.kind === 'section' && (
        <Suspense fallback={null}>
          <PaperPopup
            key={papersOpen}
            id={papersOpen}
            title={data.sections.find((s) => s.id === panel.section)?.title ?? ''}
            t={t}
            label={labelOf(data.objects.find((o) => o.id === papersOpen) ?? data.objects[0]!)}
            vw={vw}
            vh={typeof window === 'undefined' ? 0 : window.innerHeight}
            from={opener.current?.getBoundingClientRect()}
            onClose={closePanel}
          />
        </Suspense>
      )}
      {mailOpen && ab?.mail && (
        <Suspense fallback={null}>
          <MailboxPopup
            t={t}
            label={labelOf(data.objects.find((o) => o.id === 'mailbox') ?? data.objects[0]!)}
            art={room3d === 'on' ? undefined : { base: `/art/house2d/${mood}/${artboard}/mailbox`, width, places: ab.mail, ...mail }}
            onSent={onMailSent}
            onClose={closePanel}
          />
        </Suspense>
      )}
      {laptopOpen && (
        <Suspense fallback={null}>
          <LaptopPopup
            t={t}
            label={labelOf(data.objects.find((o) => o.id === 'desk_laptop') ?? data.objects[0]!)}
            glass={glass}
            focusId={panel?.kind === 'section' ? panel.focus : undefined}
            onClose={closePanel}
          />
        </Suspense>
      )}
      {panel && !laptopOpen && !folderOpen && !flaskOpen && !blockOpen && !papersOpen && !padOpen && !trophyOpen && !planOpen && !frameOpen && !(mailOpen && ab?.mail) && <PanelView panel={panel} data={data} t={t} rug={rug} onLift={(print) => hands.current?.lift(print)} onClose={closePanel} onChoose={go} />}
    </div>
  );
}

function ThemeSwitch({ t, theme }: { t: (k: string) => string; theme: Mood }) {
  return (
    <div className="theme-switch house-theme" role="group" aria-label="Theme">
      {(['lamplit', 'daylight'] as const).map((m) => (
        <button key={m} type="button" className="seg" aria-pressed={theme === m} onClick={() => {
            if (theme !== m) {
              // the two lamps, one after the other; the old light fades from the new (DESIGN.md, Room)
              sound.play('theme-chain-tick');
              sound.play('theme-chain-tick', { delay: 140 });
              void changeLight(theme, m, () => store.getState().setTheme(m));
            }
          }}>
          {t(`theme.${m}`)}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- panels
function PanelView({ panel, data, t, rug, onLift, onClose, onChoose }: {
  panel: Panel;
  data: HouseData;
  t: (k: string) => string;
  rug: { current: () => Rug | null };
  onLift: (print: string) => void;
  onClose: () => void;
  onChoose: (section: string) => void;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const indexFirst = useRef<HTMLAnchorElement>(null);
  const sectionId = panel.kind === 'section' ? panel.section : null;

  // The real prerendered section moves into the panel while it is open, then goes home.
  useLayoutEffect(() => {
    if (!sectionId || !slot.current) return;
    const node = document.getElementById(sectionId);
    if (!node) return;
    const home = document.createComment(`pf:${sectionId}`);
    node.before(home);
    slot.current.append(node);
    node.focus({ preventScroll: true });
    // the photos lift off the rug, one at a time, each with its story (owner, 2026-12-22, #94), loaded on demand
    let putBack: (() => void) | null = null;
    let closed = false;
    if (sectionId === 'photos')
      void import('./photo-stories').then((m) => {
        if (!closed) putBack = m.stories(node, { next: t('photos.next'), prev: t('photos.prev'), count: t('photos.count') }, () => rug.current(), { lift: onLift, turn: () => sound.play('prints-shuffle'), pen: (ms) => sound.pen(ms) });
      });
    return () => {
      closed = true;
      putBack?.();
      home.replaceWith(node);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionId]);

  useEffect(() => {
    if (panel.kind === 'index') indexFirst.current?.focus();
  }, [panel.kind]);

  const labelledBy = panel.kind === 'index' ? 'house-index-title' : `${sectionId}-title`;
  return (
    <div className={sectionId === 'photos' ? 'house-panel is-gallery' : sectionId ? 'house-panel' : 'house-panel is-plate'} role="dialog" aria-labelledby={labelledBy}>
      <div className="house-panel-bar">
        <button type="button" className="btn btn-house btn-small" onClick={onClose}>
          {t('backToRoom')}
        </button>
      </div>
      {panel.kind === 'index' ? (
        <div className="house-index" id="house-index">
          <h2 id="house-index-title" className="headline">
            {t('allSections')}
          </h2>
          <p className="house-index-about">{data.aboutIntro}</p>
          <nav aria-label={t('allSections')}>
            <ul>
              {/* the plan of the house first: it says where all the others are (#125); the resume last: four rows of three and one of two (owner, 2026-12-24) */}
              {[...data.sections].sort((a, b) => Number(b.id === 'blueprint') - Number(a.id === 'blueprint')).map((s, i) => (
                <li key={s.id}>
                  <a
                    ref={i === 0 ? indexFirst : undefined}
                    href={`#${s.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onChoose(s.id);
                    }}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
              <li>
                <a href="/Ellison_Naz_Resume.pdf" target="_blank" rel="noopener">
                  {t('resume')}
                </a>
              </li>
            </ul>
          </nav>
        </div>
      ) : (
        <div className="house-panel-body" ref={slot} />
      )}
    </div>
  );
}
