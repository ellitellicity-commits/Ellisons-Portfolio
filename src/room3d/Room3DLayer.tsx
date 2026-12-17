// The 3D room's place in the 2D house (Step 5, #80): the canvas fills the stage box under the house's
// DOM. Kept in the room's lazy chunk so the 2D house carries only its button (house budget 80 KB).
import { useEffect } from 'react';
import Room3D from './Room3D';
import type { Mood } from './look';

const announce = (text: string) => {
  const live = document.getElementById('live');
  if (live) live.textContent = text;
};

export default function Layer({ mood, t, onState }: { mood: Mood; t: (k: string) => string; onState: (s: 'off' | 'on') => void }) {
  const html = document.documentElement;
  const preview = 'preview' in html.dataset;
  // preview builds only: ?debug=physics shows every collider and the toys on their pads
  const debug = preview && new URLSearchParams(location.search).get('debug') === 'physics';
  useEffect(() => () => void delete html.dataset.room3d, [html]);
  return (
    <div className="room3d-layer" aria-hidden="true">
      <Room3D
        mood={mood}
        debug={debug}
        onReady={(info) => {
          html.dataset.room3d = 'on';
          onState('on');
          announce(t('loaded'));
          if (preview) console.info('[room3d] ready', info);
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
