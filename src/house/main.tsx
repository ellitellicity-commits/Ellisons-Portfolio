// The 2D house: PLACEHOLDER ONLY (Step 1). No art, no WebGL, no three.js, no audio.
// It shows the house top bar over the wall sign (the plain view's first screen), so the
// routing, toggle, theme and mute behave as they will once the Blender renders arrive.
import { createRoot } from 'react-dom/client';
import { useStore } from 'zustand';
import { store } from '../state/store';
import { readUi } from '../ui/strings';

const ui = readUi();

function HouseTopBar({ onPlain }: { onPlain: () => void }) {
  const theme = useStore(store, (s) => s.theme);
  const muted = useStore(store, (s) => s.muted);
  return (
    <div className="house-topbar">
      <div className="house-left">
        {/* Always visible, never in a menu (DESIGN.md, View toggle). */}
        <button type="button" className="btn btn-secondary btn-small" aria-pressed="false" onClick={onPlain}>
          {ui['toggle.toPlain']}
        </button>
      </div>
      <div className="house-right">
        <div className="theme-switch" role="group" aria-label="Theme">
          {(['lamplit', 'daylight'] as const).map((t) => (
            <button key={t} type="button" className="seg" aria-pressed={theme === t} onClick={() => store.getState().setTheme(t)}>
              {ui[`theme.${t}`]}
            </button>
          ))}
        </div>
        {/* Mute is visible from the first frame; no sound exists yet, and none plays before the first click. */}
        <button type="button" className="btn btn-secondary btn-small" aria-pressed={muted} onClick={() => store.getState().setMuted(!muted)}>
          {muted ? ui['sound.off'] : ui['sound.on']}
        </button>
      </div>
    </div>
  );
}

function HousePlaceholder({ onPlain }: { onPlain: () => void }) {
  return (
    <>
      <HouseTopBar onPlain={onPlain} />
      <div className="house-placeholder" role="note">
        <p>{ui['house.placeholder']}</p>
      </div>
    </>
  );
}

export function mountHouse(root: HTMLElement, onPlain: () => void) {
  createRoot(root).render(<HousePlaceholder onPlain={onPlain} />);
}
