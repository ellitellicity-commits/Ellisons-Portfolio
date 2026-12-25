// The 2D house layout, exported from Blender by art/scripts/export_layout.py: every layer's rect
// (fractions of the artboard), z-order, state and file, plus the sign quads, label anchors,
// landing pads and the engine's path, per artboard (desktop 16:10, phone 9:16).
import type { Pt } from './quad';

export type Rect = [number, number, number, number]; // x0, y0, x1, y1 as fractions
export type Mood = 'lamplit' | 'daylight';
export type ArtboardName = 'desktop' | 'phone';

export type LayerEntry = {
  rect: Rect;
  z: number;
  group: string;
  state: string;
  kind?: 'layer' | 'cutout' | 'mask'; // left out for a plain layer
  file: string; // without the "-<width>.<ext>" suffix
  cov?: string; // the object's own coverage (hover outline)
  hit?: Rect; // the object itself without its shadow: where its button goes
  /** Its outline, padded, as x0, y0, x1, y1 ... fractions (scripts/hit-shapes.ts): taps count only
   *  there, so a long slanted object (the bridge) never covers the floor around it. */
  shape?: number[];
};

export type Artboard = {
  size: [number, number];
  layers: Partial<Record<Mood, Record<string, LayerEntry>>>;
  quads: { wall_sign: [Pt, Pt, Pt, Pt]; welcome_note: [Pt, Pt, Pt, Pt] };
  pivots: Record<string, Pt>;
  labels: Record<string, Pt>;
  pads: Record<string, Pt>;
  engine_path: Pt[];
  /** Tap outlines per layer id in thousandths, shared by both moods (scripts/hit-shapes.ts). */
  shapes?: Record<string, number[]>;
  /** The mailbox face to face (scripts/compose-mailbox.ts): where its moves and its faces go, in fractions. */
  mail?: { body: number[]; face: number[] };
  /** Drill-in close-ups (scripts/compose-closeups.ts): per object, its parts' rects in thousandths. */
  closeups?: Record<string, { parts: Record<string, number[]>; masks?: Record<string, number[]>; /** moves drawn over it, crops in fractions (compose-trophy-frames.ts) */ /** the open laptop's display in its own view, corners in fractions (compose-trophy-frames.ts) */ screen?: number[][]; frames?: Record<string, number[]> }>;
  /** The folder carousel (scripts/compose-folder-cards.ts): the folders' ids, front of the box to back. */
  carousels?: Record<string, { items: string[] }>;
};

export type HouseLayout = {
  artboards: Partial<Record<ArtboardName, Artboard>>;
  folder_tabs?: Record<string, string>;
};

/**
 * One artboard's layout (house2d-layout-<artboard>.json, written by export_layout.py), loaded on
 * its own so a phone never downloads the desktop layout. The JSON stores no file paths (they
 * follow from artboard, mood and id, and the paths alone were a third of its size): they are
 * filled in here. A stored cov of 1 means the layer has an outline. Undefined when there are no
 * renders yet.
 */
export async function loadArtboard(name: ArtboardName): Promise<Artboard | undefined> {
  let ab: Artboard;
  try {
    const mod = name === 'phone' ? await import('../generated/house2d-layout-phone.json') : await import('../generated/house2d-layout-desktop.json');
    ab = mod.default as unknown as Artboard;
  } catch {
    return undefined;
  }
  if (!ab?.layers) return undefined;
  for (const [mood, layers] of Object.entries(ab.layers))
    for (const [id, l] of Object.entries(layers ?? {})) {
      const raw = l as LayerEntry & { cov?: string | number };
      const [group, state] = id.split('__') as [string, string];
      raw.group ??= group; // left out of the layout when the name already says it (hit-shapes.ts)
      raw.state ??= state;
      raw.file = `/art/house2d/${mood}/${name}/${id}`;
      raw.cov = raw.cov ? `${raw.file}__cov` : undefined;
      const shape = (ab.shapes?.[id] ?? (/^(block_|flask_|controller$|photo_)/.test(group) ? ab.shapes?.[`${group}__rest`] : undefined))?.map((v) => v / 1000);
      if (shape) {
        raw.shape = shape;
        raw.hit ??= (layers?.[`${group}__rest`] as LayerEntry | undefined)?.hit ?? shapeBox(shape, ab.size);
      }
    }
  return ab;
}

/** Padding hit-shapes.ts adds around an outline, as a fraction of the artboard's width. */
const SHAPE_PAD = 0.012;
/** The object's own box from its padded outline: the outline's bounds, less the padding. */
function shapeBox(shape: number[], [w, h]: [number, number]): Rect {
  const xs = shape.filter((_, i) => i % 2 === 0), ys = shape.filter((_, i) => i % 2 === 1);
  const px = SHAPE_PAD, py = (SHAPE_PAD * w) / h;
  return [Math.min(...xs) + px, Math.min(...ys) + py, Math.max(...xs) - px, Math.max(...ys) - py];
}

/** The served widths of the renders (compose-house2d.ts). */
export const WIDTHS: Record<ArtboardName, number[]> = { desktop: [2560, 1920], phone: [1080] }; // never below 1920 (#63)

/** The default view: every set piece at rest, toys in the box. */
export const DEFAULT_STATE: Record<string, string> = {
  toybox: 'closed',
  mailbox: 'closed',
  folder_box: 'rest',
  trophy_shelf: 'rest',
  papers_education: 'rest',
  papers_interests: 'rest',
  desk_laptop: 'rest',
  bridge: 'rest',
  engine: 'parked',
  'block_golazo26': 'rest',
  block_vault: 'rest',
  'block_floodnet-jamaica': 'rest',
  block_pomodorocritter: 'rest',
  flask_paper: 'rest',
  flask_ra: 'rest',
  controller: 'rest',
  photo_prints: 'rest',
  welcome_note: 'rest',
  door_folder: 'rest',
  photo_frame: 'rest',
  tv: 'rest',
};
/** On the walls at the sides (#125): a narrow window may crop them, rather than shrink the whole room to keep them in. (The
 *  phone's own picture is made to hold them: owner, 2026-12-25.) */
const MAY_CROP = new Set(['door_folder', 'photo_frame', 'tv']);

export const TOY_GROUPS = new Set([
  'block_golazo26', 'block_vault', 'block_floodnet-jamaica', 'block_pomodorocritter',
  'flask_paper', 'flask_ra', 'controller', 'photo_prints',
]);

/**
 * The part of the artboard that must always be on screen: every clickable object at rest (and the
 * toy box open, the toys where they land), plus the wall sign. The stage covers the screen and
 * crops the rest of the room as needed (useStage in House.tsx).
 */
export function safeRect(ab: Artboard): Rect {
  const layers = ab.layers.lamplit ?? Object.values(ab.layers)[0] ?? {};
  const upright = ab.size[1] > ab.size[0];
  const ids = Object.entries(DEFAULT_STATE)
    .filter(([g]) => upright || !MAY_CROP.has(g))
    .map(([g, st]) => `${g}__${st}`)
    .concat('toybox__open');
  const r: Rect = [1, 1, 0, 0];
  const add = (x0: number, y0: number, x1: number, y1: number) => {
    r[0] = Math.min(r[0], x0); r[1] = Math.min(r[1], y0);
    r[2] = Math.max(r[2], x1); r[3] = Math.max(r[3], y1);
  };
  for (const id of ids) {
    const l = layers[id];
    const h = l?.hit ?? l?.rect;
    if (h) add(...h);
  }
  const sx = ab.quads.wall_sign.map((p) => p[0]), sy = ab.quads.wall_sign.map((p) => p[1]);
  add(Math.min(...sx), Math.min(...sy), Math.max(...sx), Math.max(...sy));
  return r[2] > r[0] ? r : [0, 0, 1, 1];
}
