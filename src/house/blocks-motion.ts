// The building blocks' own motions in the flat house (Step 5, object 2, #80; DESIGN.md, Building
// blocks), the same as the 3D room's (src/room3d/blocks.ts): rendered frames, each held a moment, the
// house's choppy cartoon style (owner, 2026-12-12). The frames come from art/scripts/render_2d.py.
// - hover, focus or tap: the block rocks once, like a nudged ball; FloodNet Jamaica's wave blocks rise
//   and fall like a tide instead. (The vault and tomato dials turn only in the 3D room: they are a few
//   pixels wide here, and a turn cannot be seen)
// - click: the block lifts and turns toward the camera while its panel is open (the vault door opens a
//   crack), and is set back down on close
// - landing: a small wobble on its edge, and the tide runs
// Loaded on demand with the toys' other moves (toys-motion.ts).

const FLOOD = 'block_floodnet-jamaica';
const TIDE = ['tide_1', 'tide_2', 'tide_3', 'tide_4', 'tide_5', 'tide_6', 'rest'];
const TIDE_HOLD = 130; // each frame is held this long (ms)
const LIFT_HOLD = 130;
const isBlock = (id: string | null): id is string => Boolean(id?.startsWith('block_'));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class BlockFrames {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>[]>();
  private readonly at = new Map<string, string>();
  private hovered: string | null = null;
  private up: string | null = null;

  /** @param show puts a block's rendered state on screen  @param el its element, for the rocking */
  constructor(private readonly show: (id: string, state: string) => void, private readonly el: (id: string) => HTMLElement | null) {}

  private play(id: string, frames: string[], hold: number) {
    this.timers.get(id)?.forEach(clearTimeout);
    this.timers.set(id, frames.map((f, i) => setTimeout(() => this.set(id, f), i * hold)));
  }

  private set(id: string, state: string) {
    if ((this.at.get(id) ?? 'rest') === state) return;
    this.at.set(id, state);
    this.show(id, state);
  }

  /** The pointer or the focus is on this toy now (null: none). */
  hot(id: string | null) {
    if (this.hovered === id) return;
    this.hovered = id;
    // (held up, or on its way back down with the pointer still on it: it is set down first)
    if (still() || !isBlock(id) || this.up === id || this.at.get(id)?.startsWith('lift')) return;
    if (id === FLOOD) this.play(id, TIDE, TIDE_HOLD);
    else this.rock(id, 3.2);
  }

  /** The toy whose panel is open (null: none): it is held up, and the one before it is set down. */
  present(id: string | null) {
    const was = this.up;
    const now = isBlock(id) ? id : null;
    if (was === now) return;
    this.up = now;
    if (was) this.play(was, still() ? ['rest'] : ['lift', 'rest'], LIFT_HOLD);
    if (now) this.play(now, still() ? ['lifted'] : ['lift', 'lifted'], LIFT_HOLD);
  }

  /** It has come out of the box and bounced: it wobbles on its edge, and the tide runs. */
  settled(id: string) {
    if (!isBlock(id) || still() || this.up === id) return;
    this.rock(id, 2.4);
    if (id === FLOOD) this.play(id, TIDE, TIDE_HOLD);
  }

  /** Rocks on its base and comes to rest. */
  private rock(id: string, deg: number) {
    this.el(id)?.animate(
      [0, -deg, deg * 0.6, -deg * 0.3, 0].map((r) => ({ transform: `rotate(${r}deg)`, transformOrigin: '50% 78%', easing: 'ease-in-out' })),
      { duration: 460 },
    );
  }

  /** Every block at rest now (picked up, put away). */
  reset() {
    for (const t of this.timers.values()) t.forEach(clearTimeout);
    this.timers.clear();
    for (const [id, s] of this.at) if (s !== 'rest') this.show(id, 'rest');
    this.at.clear();
    this.up = null;
    this.hovered = null;
  }
}
