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
  kind: 'layer' | 'cutout' | 'mask';
  file: string; // without the "-<width>.<ext>" suffix
  cov?: string; // the object's own coverage (hover outline)
  hit?: Rect; // the object itself without its shadow: where its button goes
};

export type Artboard = {
  size: [number, number];
  layers: Partial<Record<Mood, Record<string, LayerEntry>>>;
  quads: { wall_sign: [Pt, Pt, Pt, Pt]; welcome_note: [Pt, Pt, Pt, Pt] };
  pivots: Record<string, Pt>;
  labels: Record<string, Pt>;
  pads: Record<string, Pt>;
  engine_path: Pt[];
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
      raw.file = `/art/house2d/${mood}/${name}/${id}`;
      raw.cov = raw.cov ? `${raw.file}__cov` : undefined;
    }
  return ab;
}

/** The served widths of the renders (compose-house2d.ts). */
export const WIDTHS: Record<ArtboardName, number[]> = { desktop: [1920, 1280], phone: [1080] };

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
  door: 'ajar',
  'block_golazo26': 'rest',
  block_vault: 'rest',
  'block_floodnet-jamaica': 'rest',
  block_pomodorocritter: 'rest',
  flask_paper: 'rest',
  flask_ra: 'rest',
  controller: 'rest',
  photo_prints: 'rest',
};

export const TOY_GROUPS = new Set([
  'block_golazo26', 'block_vault', 'block_floodnet-jamaica', 'block_pomodorocritter',
  'flask_paper', 'flask_ra', 'controller', 'photo_prints',
]);
