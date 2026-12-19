// The controller's own motions in the flat house (Step 5, object 4, #80; DESIGN.md, Controller), the
// same as the 3D room's (src/room3d/controller.ts), as rendered frames (art/scripts/render_2d.py):
// - hover or tap: a short shake, its status light blinks twice and stays lit, and both sticks lean
//   toward the pointer, one of eight ways, and follow it
// - keyboard focus: the sticks make one small circle instead
// - click: the nearest face button presses in
// - landing: the short shake
// Loaded on demand with the toys' other moves (toys-motion.ts).

const ID = 'controller';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const NEAR = 8; // px: right over its middle the sticks stand up
const DEPTH = 2; // the rug is seen at a slant: a pixel up the screen is this much farther than one across

/** The frame whose sticks lean toward (dx, dy) px from the controller's middle. */
export function stickFrame(dx: number, dy: number): string {
  if (Math.hypot(dx, dy) < NEAR) return 'lit';
  return `stick_${(Math.round(Math.atan2(-dy * DEPTH, dx) / (Math.PI / 4)) + 8) % 8}`;
}

// where the pointer was last, from the first time a toy is out
const pointer: { x: number; y: number; moved: (() => void) | null } = { x: NaN, y: NaN, moved: null };
let watching = false;
function watch() {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  for (const type of ['pointermove', 'pointerdown'] as const)
    addEventListener(type, (e) => {
      [pointer.x, pointer.y] = [e.clientX, e.clientY];
      pointer.moved?.();
    }, { passive: true, capture: true });
}

export class ControllerFrames {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private at = 'rest';
  private hovered = false;
  private keys = false;
  private open = false;
  /** playing a run of frames: the posture waits until it is over */
  private busy = false;
  /** the button is on its way in and out: opening the panel takes the focus and the pointer off the
   *  toy, and that must not cut the press short */
  private pressing = false;

  /** @param show puts its rendered state on screen  @param el its element, for the shake
   *  @param middle where the toy itself is on screen (its picture is cropped round its shadow, each its own way) */
  constructor(private readonly show: (id: string, state: string) => void, private readonly el: (id: string) => HTMLElement | null, private readonly middle: (id: string) => [number, number] | null) {
    watch();
  }

  private set(state: string) {
    if (this.at === state) return;
    this.at = state;
    this.show(ID, state);
  }

  private play(frames: string[], hold: number) {
    if (this.pressing) return; // (the posture after it knows what is hovered by then)
    this.timers.forEach(clearTimeout);
    this.busy = true;
    this.timers = frames.map((f, i) => setTimeout(() => this.set(f), i * hold));
    this.timers.push(setTimeout(() => {
      this.busy = this.pressing = false;
      this.posture();
    }, frames.length * hold));
  }

  private posture() {
    if (this.busy) return;
    if (!this.hovered) return this.set('rest');
    const m = this.keys || Number.isNaN(pointer.x) ? null : this.middle(ID);
    this.set(m ? stickFrame(pointer.x - m[0], pointer.y - m[1]) : 'lit');
  }

  private shake() {
    this.el(ID)?.animate([0, 1, -1, 1, -1, 0].map((x) => ({ transform: `translate(${x}px, ${-x / 2}px)` })), { duration: 150 });
  }

  /** The pointer or the focus is on this toy now (null: none). */
  hot(id: string | null) {
    const on = id === ID && !still();
    if (on === this.hovered) return;
    this.hovered = on;
    pointer.moved = on ? () => this.posture() : null;
    if (on) {
      this.shake();
      this.play(['lit', 'rest'], 120);
    } else this.play(this.at.startsWith('stick') ? ['lit'] : [], 100); // the sticks come back up first
  }

  /** The keyboard's focus is on this toy now (null: none). */
  lean(id: string | null) {
    const on = id === ID && !still();
    if (on === this.keys) return;
    this.keys = on;
    if (on) this.play(['lit', 'rest', ...[6, 7, 0, 1, 2, 3, 4, 5, 6].map((k) => `stick_${k}`)], 80);
  }

  /** The toy whose panel is open (null: none). */
  present(id: string | null) {
    const on = id === ID;
    if (on === this.open) return;
    this.open = on;
    if (!on || still()) return;
    this.play(['pressed'], 180);
    this.pressing = true;
  }

  /** It has come out of the box and lies still. */
  settled(id: string) {
    if (id === ID && !still()) this.shake();
  }

  /** At rest now (put away). */
  reset() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.busy = this.pressing = this.hovered = this.keys = this.open = false;
    pointer.moved = null;
    this.set('rest');
  }
}
