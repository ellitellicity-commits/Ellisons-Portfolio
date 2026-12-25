// The folder that opens in the visitor's hands in the 3D room (#100): its measures (art/scripts/build_open_folder.py,
// metres) and where it is held on the screen, so the words (FolderPopup.tsx) lie exactly on its sheets (room3d/folders.ts).
export const SIDE_W = 0.27, SIDE_H = 0.31, TAB_H = 0.02, SHEET_W = 0.238, SHEET_H = 0.284;
const TOP = 74, REST = 14; // px kept free above it (the top bar) and below

/** The flat house's picture of it (art/scripts/render_open_folders.py), metres, its middle this much over the hinge's. */
export const BOOK = { w: 0.58, h: 0.35, mid: 0.01 };

/** On which of its two pictures: the book, or one side of it, upright, where two sheets do not fit. */
export const openArt = (id: string, placed = sheets(held(innerWidth, innerHeight)).files.width >= READABLE) =>
  `/art/house2d/folders-open/${id}${placed ? '' : '-tall'}.webp?v=${__ART_V__}`;

export type Held = { /** px in one metre */ px: number; /** the hinge's middle, px from the window's top left */ x: number; y: number };

/** As large as the window lets it be. */
export function held(vw: number, vh: number): Held {
  const px = Math.min((vw * 0.95) / (2 * SIDE_W), (vh - TOP - REST) / (SIDE_H + TAB_H));
  return { px, x: vw / 2, y: TOP + TAB_H * px + (vh - TOP - REST - TAB_H * px) / 2 };
}

/** The two sheets, px: the directories and files, and the README. */
export function sheets(h: Held) {
  const at = (side: -1 | 1) => ({ left: h.x + (side * SIDE_W * h.px) / 2 - (SHEET_W * h.px) / 2, top: h.y - (SHEET_H * h.px) / 2, width: SHEET_W * h.px, height: SHEET_H * h.px });
  return { files: at(-1), readme: at(1) };
}
/** Coming out of the box, ms (room3d/folders.ts): up, over to the visitor, open. The Runonrise folder is heavier. */
export const FLY_MS = 620, COVER_MS = 440;
/** The folder in the visitor's hands, as the room has it now (room3d/folders.ts writes it, the words wait for it): the one
 *  that is all the way open, the one that is out of the box, and how long that one needs to go back, ms. */
export const hand = { open: '', out: '', back: 0 };
export const HERO = 'folder_00_runonrise';
export const liftMs = (hero: boolean) => (hero ? 550 : 240);
/** The supplied mark on the Runonrise folder's shut cover, px (build_hero_folder.py, MARK_H). */
export const markOn = (h: Held) => ({ x: h.x, y: h.y, h: 0.17 * h.px });
/** A folder as it hangs in the box, metres, its tab and hooks with it (art/scripts/build_folder_box.py). */
export const HANGS_W = 0.332, HANGS_H = 0.304;
/** The GitHub folders that hang in the box behind the Runonrise one, by the names they have in the scene. (folder_04 was this
 *  site's own: it hangs on the front door instead, owner, 2026-12-23, #125.) */
export const HUNG = ['folder_01', 'folder_02', 'folder_03', 'folder_05', 'folder_06', 'folder_07', 'folder_08', 'folder_09', 'folder_10', 'folder_11'];
export const FOLDERS = HUNG.length + 1;
export type Float = { /** its middle, px from the window's top left */ x: number; y: number; w: number; h: number };
/** Where the box's folders float in front of the visitor in the 3D room, the Runonrise folder first (owner,
 *  2026-12-23: "the camera should zoom to the folder box, giving the user a clear indicator of each project, with it
 *  floating"): rows, a short last one in the middle, as large as the window lets them be, the box itself still in view under them. The room places the
 *  real folders by this (room3d/folders.ts), and the page their buttons and names (CloseUp.tsx). */
export function floating(vw: number, vh: number): { cols: number; at: Float[] } {
  const top = 126, tall = vh * 0.78 - top, wide = vw * 0.94;
  let best = { cols: 6, w: 0 };
  for (const cols of [6, 4, 3]) {
    const rows = Math.ceil(FOLDERS / cols), w = Math.min((wide / cols) * 0.88, ((tall / rows - 26) * HANGS_W) / HANGS_H);
    if (w > best.w) best = { cols, w };
  }
  const { cols, w } = best, h = (w * HANGS_H) / HANGS_W, rows = Math.ceil(FOLDERS / cols);
  const dx = Math.min(wide / cols, w * 1.22), dy = Math.min(tall / rows, h + 44), y0 = top + (tall - dy * rows) / 2;
  const inRow = (k: number) => Math.min(cols, FOLDERS - Math.floor(k / cols) * cols);
  return { cols, at: Array.from({ length: FOLDERS }, (_, k) => ({ x: vw / 2 + ((k % cols) - (inRow(k) - 1) / 2) * dx, y: y0 + Math.floor(k / cols) * dy + h / 2, w, h })) };
}
/** Narrower than this, a sheet is no longer comfortable to read: the popup fills the window instead. */
export const READABLE = 300;
