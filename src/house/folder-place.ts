// The folder that opens in the visitor's hands in the 3D room (#100): its measures (art/scripts/build_open_folder.py,
// metres) and where it is held on the screen, so the words (FolderPopup.tsx) lie exactly on its sheets (room3d/folders.ts).
export const SIDE_W = 0.27, SIDE_H = 0.31, TAB_H = 0.02, SHEET_W = 0.238, SHEET_H = 0.284;
const TOP = 74, REST = 14; // px kept free above it (the top bar) and below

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
export const HERO = 'folder_00_runonrise';
export const liftMs = (hero: boolean) => (hero ? 550 : 240);
/** The supplied mark on the Runonrise folder's shut cover, px (build_hero_folder.py, MARK_H). */
export const markOn = (h: Held) => ({ x: h.x, y: h.y, h: 0.17 * h.px });
/** The 3D view of the box is a little wider than the flat one its buttons were measured in (room3d/camera.ts, SHOTS.folder_box). */
export const WIDER = 0.88;
export const wider = (rects: Record<string, number[]>) => Object.fromEntries(Object.entries(rects).map(([id, r]) => [id, r.map((v) => 500 + (v - 500) * WIDER)]));
/** Narrower than this, a sheet is no longer comfortable to read: the popup fills the window instead. */
export const READABLE = 300;
