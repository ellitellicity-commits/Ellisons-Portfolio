// The controller, held under its game menu (#100): its place on the screen and what is pressed on it. The menu
// (PadPopup.tsx) moves it; the flat house shows rendered pictures of it (art/scripts/render_controller_held.py, which has
// the same numbers), the 3D room holds up the real one in exactly the same place (src/room3d/controller-show.ts).
export const PAD_VIEW: [w: number, h: number] = [0.222, 0.162]; // m
export const PAD_DOWN = 56; // degrees its top is tipped toward the player
export const PAD_MID: [number, number, number] = [0, 0.024, 0.0215]; // its middle, in its own space (y up), m

/** Its left stick, away from the player (1) or toward them (-1); its nearest button, in. */
export const pad: { lean: -1 | 0 | 1; press: boolean } = { lean: 0, press: false };

export const isUpright = (vw: number, vh: number) => vw / vh <= 0.8;
/** Its picture on the screen, px: at the bottom, in the player's hands. */
export function heldPad(vw: number, vh: number) {
  const height = isUpright(vw, vh) ? Math.min(vh * 0.19, vw * 0.42) : Math.min(vh * 0.27, vw * 0.24), width = (height * PAD_VIEW[0]) / PAD_VIEW[1];
  return { left: (vw - width) / 2, top: vh - height - 6, width, height };
}
