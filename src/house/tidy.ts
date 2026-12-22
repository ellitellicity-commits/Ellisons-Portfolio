// Tidy up (owner, 2026-12-17): the toys go back as a kid puts them back, one at a time, the one
// nearest the box first. Each is picked up, carried over the box and dropped in; the next is picked
// up as the one before drops. Shared by the 2D house and the 3D room so both keep the same beat.
export const TIDY_STRIDE = 400; // ms from one pick-up to the next
export const TIDY_MOVE = 700; // ms from a toy's pick-up to its landing in the box (the thunk)
/** When the last toy is in: the lid closes after this many ms from the start. */
export const tidyLength = (n: number) => (n ? (n - 1) * TIDY_STRIDE + TIDY_MOVE + 150 : 0);
/** The photos' flight between the rug and their gallery (DESIGN.md, Photo prints), as both views keep it. */
export const FLIGHT_MS = 400;
