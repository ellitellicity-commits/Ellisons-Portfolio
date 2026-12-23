// "See it in 3D" / "Flat house" (DESIGN.md, Views; Step 5, #80). Offered never on phones or weak
// devices, only with WebGL2, only on the wide render (the portrait one has no 3D camera yet), and
// on the live site since 2026-12-23 (ROOM3D_SHIPPED). A lazy part of the house, so the house's first
// download stays in its budget; ?view=3d opens the room as soon as it is here.
import { useEffect, useState } from 'react';
import { ROOM3D_SHIPPED } from '../boot/flags';
import type { ArtboardName } from './layout';

type State = 'off' | 'loading' | 'on';

function offer3d(artboard: ArtboardName): boolean {
  const h = document.documentElement.dataset;
  if (artboard !== 'desktop' || h.phone === 'true' || h.weak === 'true') return false;
  if (!ROOM3D_SHIPPED && !('preview' in h)) return false;
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}

export default function See3D({ artboard, state, t, onState }: { artboard: ArtboardName; state: State; t: (k: string) => string; onState: (s: State) => void }) {
  const [offered] = useState(() => offer3d(artboard));
  useEffect(() => {
    if (offered && new URLSearchParams(location.search).get('view') === '3d') onState('loading');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offered]);
  if (!offered) return null;
  return (
    <button type="button" className="btn btn-house btn-small" aria-busy={state === 'loading' || undefined} onClick={() => onState(state === 'off' ? 'loading' : 'off')}>
      {state === 'off' ? t('see3d') : state === 'loading' ? t('loading') : t('flatHouse')}
    </button>
  );
}
