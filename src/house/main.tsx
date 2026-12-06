// The 2D house entry, loaded only when the house view is shown (src/plain/enhance.ts).
// No visible plain view (#40): the plain HTML stays underneath, hidden, and the house's own
// "Skip to all sections" and "All sections" lead to everything.
import { createRoot } from 'react-dom/client';
import { readHouseData } from './data';
import { House } from './House';

export function mountHouse(root: HTMLElement): boolean {
  const data = readHouseData();
  if (!data) return false;
  const artboard = document.documentElement.dataset.phone === 'true' ? 'phone' : 'desktop';
  createRoot(root).render(<House data={data} artboard={artboard} />);
  return true;
}
