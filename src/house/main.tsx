// The 2D house entry, loaded only when the house view is shown (src/plain/enhance.ts).
// No visible plain view (#40): the plain HTML stays underneath, hidden, and the house's own
// "Skip to all sections" and "All sections" lead to everything.
import { createRoot } from 'react-dom/client';
import { readHouseData } from './data';
import { House, type LoadHooks } from './House';
import { loadArtboard } from './layout';

export async function mountHouse(root: HTMLElement, hooks?: LoadHooks): Promise<boolean> {
  const data = readHouseData();
  const artboard = document.documentElement.dataset.phone === 'true' ? 'phone' : 'desktop';
  const ab = data ? await loadArtboard(artboard) : undefined;
  if (!data || !ab) return false; // no data or no renders: the loader fails over
  createRoot(root).render(<House data={data} artboard={artboard} ab={ab} hooks={hooks} />);
  return true;
}
