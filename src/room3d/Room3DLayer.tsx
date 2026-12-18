// The 3D room's place in the 2D house (Step 5, #80): the canvas fills the stage box under the house's
// DOM. Kept in the room's lazy chunk so the 2D house carries only its button (house budget 80 KB).
import { useEffect } from 'react';
import Room3D from './Room3D';
import type { Mood } from './look';
import type { HouseState, Room3DProps } from './Room3D';

const announce = (text: string) => {
  const live = document.getElementById('live');
  if (live) live.textContent = text;
};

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
  onState: (s: 'off' | 'on') => void;
  house: Omit<HouseState, 'focus'> & { panel: Panel | null };
  /** filled with the toys the room flies with real physics (their landing sounds come from here) */
  physical: Set<string>;
  onLand: (toy: string, bounce: number) => void;
} & Pick<Room3DProps, 'hands' | 'onMoved' | 'onBoxed' | 'onSound'>) {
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
  return (
    <div className="room3d-layer" aria-hidden="true">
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
        onError={(e) => {
          console.error('[room3d]', e);
          onState('off');
          announce(t('smoother'));
        }}
      />
    </div>
  );
}
