// The crocheted flasks' own motions in the flat house (Step 5, object 3, #80; DESIGN.md, Crocheted
// flasks), the same as the 3D room's (src/room3d/flasks.ts). Soft toys: the jiggle, the squash and the
// wobble stretch or rock the whole layer about its base; the blink and the lean are rendered frames
// (art/scripts/render_2d.py).
// - hover, focus or tap: it jiggles, and its stitched eyes blink
// - click: a tiny squash
// - keyboard focus: it leans toward you while the focus is on it
// - landing: it rocks side to side like a weighted toy, then blinks once
// Loaded on demand with the toys' other moves (toys-motion.ts).

const isFlask = (id: string | null): id is string => Boolean(id?.startsWith('flask_'));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FOOT = '50% 74%'; // the middle of its base, in its picture
const BLINK_HOLD = 130;

/** Stretches about the base, [height, width] each. */
const JIGGLE = [[1, 1], [1.055, 0.975], [0.955, 1.024], [1.03, 0.986], [0.982, 1.01], [1.008, 0.996], [1, 1]];
const SQUASH = [[1, 1], [0.86, 1.075], [1.045, 0.98], [0.985, 1.008], [1, 1]];
const ROCK = [0, -6, 4.5, -3, 1.8, -0.8, 0];

export class FlaskFrames {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>[]>();
  private readonly at = new Map<string, string>();
  private hovered: string | null = null;
  private leaning: string | null = null;
  private open: string | null = null;

  /** @param show puts a flask's rendered state on screen  @param el its element, for the stretching */
  constructor(private readonly show: (id: string, state: string) => void, private readonly el: (id: string) => HTMLElement | null) {}

  private set(id: string, state: string) {
    if ((this.at.get(id) ?? 'rest') === state) return;
    this.at.set(id, state);
    this.show(id, state);
  }

  private posture(id: string) {
    this.set(id, this.leaning === id ? 'lean' : 'rest');
  }

  private blink(id: string, delay: number) {
    this.timers.get(id)?.forEach(clearTimeout);
    this.timers.set(id, [setTimeout(() => this.set(id, 'blink'), delay), setTimeout(() => {
      this.timers.delete(id);
      this.posture(id);
    }, delay + BLINK_HOLD)]);
  }

  private move(id: string, transforms: string[], duration: number) {
    this.el(id)?.animate(transforms.map((transform) => ({ transform, transformOrigin: FOOT, easing: 'ease-in-out' })), { duration });
  }

  /** The pointer or the focus is on this toy now (null: none). */
  hot(id: string | null) {
    if (this.hovered === id) return;
    this.hovered = id;
    if (still() || !isFlask(id) || this.open === id) return;
    this.move(id, JIGGLE.map(([y, x]) => `scale(${x}, ${y})`), 700);
    this.blink(id, 60);
  }

  /** The keyboard's focus is on this toy now (null: none). */
  lean(id: string | null) {
    const now = isFlask(id) && !still() ? id : null;
    const was = this.leaning;
    if (was === now) return;
    this.leaning = now;
    // (one that is blinking takes its new posture as its eyes open)
    for (const f of [was, now]) if (f && !this.timers.has(f)) this.posture(f);
  }

  /** The toy whose panel is open (null: none). */
  present(id: string | null) {
    if (this.open === id) return;
    this.open = id;
    if (isFlask(id) && !still()) this.move(id, SQUASH.map(([y, x]) => `scale(${x}, ${y})`), 480);
  }

  /** It has come out of the box: it rocks like a weighted toy, then blinks. */
  settled(id: string) {
    if (!isFlask(id) || still()) return;
    this.move(id, ROCK.map((r) => `rotate(${r}deg)`), 1100);
    this.blink(id, 1150);
  }

  /** Both at rest now (put away). */
  reset() {
    for (const t of this.timers.values()) t.forEach(clearTimeout);
    this.timers.clear();
    for (const [id, s] of this.at) if (s !== 'rest') this.show(id, 'rest');
    this.at.clear();
    this.hovered = this.leaning = this.open = null;
  }
}
