// The photo prints' own motions in the flat house (Step 5, object 5, #80; DESIGN.md, Photo prints), the
// same as the 3D room's (src/room3d/prints.ts), as rendered frames (art/scripts/render_2d.py):
// - out of the box as one neat stack, which fans out once it lies on the rug
// - hover, focus or tap: the top two shuffle a few pixels past each other
// - click: a neat stack while their photos are in the gallery (they fly there: photo-flight.ts)
// - closed: the photos fly back down onto the stack, and it fans out again
// Loaded on demand with the toys' other moves (toys-motion.ts).
import { FLIGHT_MS } from './tidy';

const ID = 'photo_prints';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAN = ['fan_1', 'fan_2', 'rest'];

export class PrintFrames {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private at = 'rest';
  private hovered = false;
  private open = false;

  /** @param show puts its rendered state on screen */
  constructor(private readonly show: (id: string, state: string) => void) {}

  private set(state: string) {
    if (this.at === state) return;
    this.at = state;
    this.show(ID, state);
  }

  private play(frames: string[], hold: number, delay = 0) {
    this.timers.forEach(clearTimeout);
    this.timers = frames.map((f, i) => setTimeout(() => this.set(f), delay + i * hold));
  }

  /** The pointer or the focus is on this toy now (null: none). */
  hot(id: string | null) {
    const on = id === ID;
    if (on === this.hovered) return;
    this.hovered = on;
    if (on && !this.open && this.at === 'rest' && !still()) this.play(['shuffle_1', 'shuffle_2', 'shuffle_1', 'rest'], 85);
  }

  /** The toy whose panel is open (null: none). */
  present(id: string | null) {
    const on = id === ID;
    if (on === this.open) return;
    this.open = on;
    if (still()) return;
    if (on) this.gather();
    else this.play(FAN, 120, FLIGHT_MS);
  }

  /** Squared up into one stack: out of the box, in the hand, or on the way back into it. */
  gather(id = ID) {
    if (id === ID && !still()) this.play(['stack'], 0);
  }

  /** It lies still on the rug: the stack fans out. */
  settled(id: string) {
    if (id === ID && !this.open && !still()) this.play(FAN, 120);
  }

  /** At rest now (put away). */
  reset() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.hovered = this.open = false;
    this.set('rest');
  }
}
