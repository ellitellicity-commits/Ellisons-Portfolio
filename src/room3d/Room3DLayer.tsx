// The 3D room's place in the 2D house (Step 5, #80): the canvas fills the stage box under the house's
// DOM. Kept in the room's lazy chunk so the 2D house carries only its button (house budget 80 KB).
import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import Room3D from './Room3D';
import type { Mood } from './look';
import type { HouseState, Room3DProps } from './Room3D';

const announce = (text: string) => {
  const live = document.getElementById('live');
  if (live) live.textContent = text;
};

/** An error while drawing the room: reported, not left to take the whole page down with it. */
class Guard extends Component<{ onError: (e: unknown) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    this.props.onError(e);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const TRIES = 2; // the room opens itself again at most this often a minute, then the flat house stays

type Panel = { kind: 'index' } | { kind: 'section'; by: string };

export default function Layer({
  mood,
  t,
  onState,
  house,
  physical,
  onLand,
  ...play
}: {
  mood: Mood;
  t: (k: string) => string;
  onState: (s: 'off' | 'loading' | 'on') => void;
  house: Omit<HouseState, 'focus'> & { panel: Panel | null };
  /** filled with the toys the room flies with real physics (their landing sounds come from here) */
  physical: Set<string>;
  onLand: (toy: string, bounce: number) => void;
} & Pick<Room3DProps, 'aim' | 'hands' | 'onMoved' | 'onBoxed' | 'onSound'>) {
  // the camera frames the object whose panel is open; the index is the nameplate's
  const { panel, ...rest } = house;
  const focus = panel ? (panel.kind === 'section' ? panel.by : 'nameplate') : null;
  const html = document.documentElement;
  const preview = 'preview' in html.dataset;
  // preview builds only: ?debug=physics shows every collider and the toys on their pads
  const debug = preview && new URLSearchParams(location.search).get('debug') === 'physics';
  useEffect(
    () => () => {
      delete html.dataset.room3d;
      physical.clear(); // the flat house sounds every landing again
    },
    [html, physical],
  );
  // A lost graphics context (a sleeping laptop, a busy graphics card) or a physics engine that gave
  // up: the flat house shows at once, with the toys where the visitor had them out, while the room
  // opens itself again. Only if it keeps failing does the visitor stay in the flat house.
  const [opening, setOpening] = useState(0);
  const failures = useRef<number[]>([]);
  const gone = useRef(false);
  useLayoutEffect(() => {
    gone.current = false;
    return () => void (gone.current = true);
  }, []);
  const failed = (e: unknown, again = false) => {
    if (gone.current) return;
    console.error('[room3d]', e);
    delete html.dataset.room3d;
    physical.clear();
    failures.current = [...failures.current.filter((t) => performance.now() - t < 60_000), performance.now()];
    if (!again || failures.current.length > TRIES) {
      onState('off');
      announce(t('smoother'));
      return;
    }
    onState('loading');
    const reopen = () => {
      if (document.hidden) return document.addEventListener('visibilitychange', reopen, { once: true });
      if (!gone.current) setOpening((n) => n + 1);
    };
    setTimeout(reopen, 300);
  };
  return (
    <div className="room3d-layer" aria-hidden="true">
      <Guard key={opening} onError={(e) => failed(e, true)}>
      <Room3D
        mood={mood}
        house={{ ...rest, focus }}
        debug={debug}
        onReady={(info) => {
          html.dataset.room3d = 'on';
          onState('on');
          announce(t('loaded'));
          if (preview) console.info('[room3d] ready', info);
        }}
        onLand={onLand}
        {...play}
        onPhysical={(ids) => {
          physical.clear();
          ids.forEach((id) => physical.add(id));
        }}
        onError={failed}
      />
      </Guard>
    </div>
  );
}
