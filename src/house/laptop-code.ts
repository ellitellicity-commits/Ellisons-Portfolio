// What the laptop's screen types (Step 5, #80, object 13): src/main/java/pomodorocritter/PomodoroTimer.java
// from the public repo ellitellicity-commits/PomodoroCritter, at f50107c, as it is there (only the spaces at
// the ends of lines are left out). Real code, never made up (DESIGN.md, The screen).
export const CODE_FILE = 'PomodoroTimer.java';
export const CODE = `package pomodorocritter;

public class PomodoroTimer {
    public enum Mode { FOCUS, BREAK }

    private int remainingSeconds; // Total Seconds for the Timer
    private int initialSeconds; // Holds the Original Time set by the User
    private boolean isRunning; // Timer Running State
    private Mode mode; // FOCUS or BREAK - same countdown mechanism drives both

    public PomodoroTimer(int startingSeconds) {
        this.remainingSeconds = startingSeconds;
        this.initialSeconds = startingSeconds;
        this.isRunning = false;
        this.mode = Mode.FOCUS;
    }

    // Part 1: Simple Functions
    public void start() {
        this.isRunning = true;
    }

    public void pause() {
        this.isRunning = false;
    }

    public void reset() {
        this.remainingSeconds = initialSeconds;
    }

    public void tick() {
        if (this.isRunning == true && this.remainingSeconds > 0) {
            this.remainingSeconds -= 1;
        }
    }

    public boolean isComplete() {
        return this.remainingSeconds == 0; // Once seconds hit 00:00!
    }

    public int getRemainingSeconds() {
        return this.remainingSeconds;
    }

    public boolean isRunning() {
        return this.isRunning;
    }

    public Mode getMode() {
        return this.mode;
    }

    public void setMode(Mode mode) {
        this.mode = mode;
    }

    // Part 2: Dynamic Sessions and Reset + Start
    public void resetTo(int seconds) {
        this.remainingSeconds = seconds;

    }
}
`;

export const STEP_MS = 26; // a letter
/** How many characters are there `ms` into the typing: a steady hand that rests at the end of each line. */
export function typedAt(ms: number, code = CODE): number {
  let left = ms / STEP_MS, i = 0;
  while (i < code.length) {
    // the editor sets a new line's indent by itself; a line's end takes as long as five letters
    if (code[i] === '\n') {
      left -= 5;
      if (left < 0) return i;
      i++;
      while (code[i] === ' ') i++;
      continue;
    }
    if (--left < 0) return i;
    i++;
  }
  return code.length;
}
