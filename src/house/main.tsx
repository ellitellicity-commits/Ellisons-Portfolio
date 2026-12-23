// The 2D house entry, loaded only when the house view is shown (src/plain/enhance.ts).
// No visible plain view (#40): the plain HTML stays underneath, hidden, and the house's own
// "Skip to all sections" and "All sections" lead to everything.
import { createRoot } from 'react-dom/client';
import { readHouseData } from './data';
import { House, type LoadHooks } from './House';
import { loadArtboard, type ArtboardName } from './layout';

/** The artboard follows the screen's shape, not the device: tall screens (phones and tablets held
 *  upright) get the 9:16 phone render, wide ones (laptops, tablets and phones held sideways) the
 *  16:10 desktop render, so the room fills the screen either way. */
export function artboardFor(width: number, height: number): ArtboardName {
  return width / height < 0.8 ? 'phone' : 'desktop';
}

export async function mountHouse(root: HTMLElement, hooks?: LoadHooks): Promise<boolean> {
  const data = readHouseData();
  let artboard = artboardFor(innerWidth, innerHeight);
  const ab = data ? await loadArtboard(artboard) : undefined;
  if (!data || !ab) return false; // no data or no renders: the loader fails over
  const react = createRoot(root);
  react.render(<House data={data} artboard={artboard} ab={ab} hooks={hooks} />);
  // Turning the screen past the threshold swaps to the other render (its layout loads on demand). It is the
  // same house: a letter, a round of the game or a paper that is open stays open.
  let busy = false;
  addEventListener('resize', async () => {
    const next = artboardFor(innerWidth, innerHeight);
    if (next === artboard || busy) return;
    busy = true;
    const nextAb = await loadArtboard(next);
    busy = false;
    if (!nextAb || artboardFor(innerWidth, innerHeight) !== next) return;
    artboard = next;
    react.render(<House data={data} artboard={next} ab={nextAb} hooks={hooks} />);
  });
  return true;
}

/** Test builds: the workbench, one object on its own for review (#80), loaded as the 3D room is. */
export const mountBench = (id: string) => import('../room3d/Bench').then((m) => m.mountBench(id));
