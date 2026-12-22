// The trophies' own moves in the flat house (Step 5, #80, object 11; DESIGN.md, Trophy shelf), the same as
// the 3D room's (src/room3d/trophies.ts), as rendered frames laid on the shelf's close-up
// (art/scripts/render_trophy_frames.py):
// - pointed at or focused: the medal swings, the bolt rocks (the light across the brass is CloseUp.tsx's)
// - opened: the trophy lifts and turns toward the visitor while the shelf gives a little; closed: back down
// Reduced motion: the open trophy simply stands lifted.
export const LIFT = ['up_1', 'up_2', 'up_3'];
const LIFT_AT = [70, 150, 240]; // ms; the shelf dips first
const LAND_AT = [0, 80, 160];
const SWAY: Record<string, [string[], number]> = {
  trophy_2_bolt: [['sway_1', 'rest', 'sway_2', 'rest'], 85],
  trophy_4_medal: [['sway_1', 'rest', 'sway_2', 'rest', 'sway_3', 'rest'], 130],
};
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class TrophyFrames {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private open: string | null = null;
  private swaying: string | null = null;

  /** @param show the frame on the close-up now (null: none, it lies as rendered) */
  constructor(private readonly show: (frame: string | null) => void) {}

  private play(frames: [number, string | null][]) {
    this.timers.forEach(clearTimeout);
    this.timers = frames.map(([at, f]) => setTimeout(() => this.show(f), at));
  }

  /** The pointer or the focus is on this trophy now (null: none). */
  hot(id: string | null) {
    if (id === this.swaying) return;
    this.swaying = id;
    const s = id && SWAY[id];
    if (!s || this.open || still()) return;
    this.play(s[0].map((f, i) => [i * s[1], f === 'rest' ? null : `${id}__${f}`]));
  }

  /** The trophy whose panel is open (null: none). */
  present(id: string | null) {
    if (id === this.open) return;
    const was = this.open;
    this.open = id;
    if (still()) return this.play([[0, id && `${id}__up_3`]]);
    if (id) this.play([[0, 'shelf__dip'], ...LIFT.map((f, i) => [LIFT_AT[i]!, `${id}__${f}`] as [number, string])]);
    else this.play([...LAND_AT.map((at, i) => [at, i < 2 ? `${was}__${LIFT[1 - i]}` : 'shelf__dip'] as [number, string]), [240, null]]);
  }

  dispose() {
    this.timers.forEach(clearTimeout);
  }
}
