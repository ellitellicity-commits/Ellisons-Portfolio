// What the prerender writes into the page for the house (<script type="application/json"
// id="pf-house">), so the content file is never bundled into the house's JavaScript.
import type { HouseObject } from './objects';

export const HOUSE_UI_KEYS = [
  'allSections',
  'roomSettings',
  'theme.lamplit',
  'theme.daylight',
  'sound.on',
  'sound.off',
  'backToRoom',
  'seeAll',
  'label.toyboxClose',
  'showNames',
  'showNote',
  'pinNote', 'goInside', 'photos.next', 'photos.prev', 'photos.count',
  'carousel.prev',
  'carousel.next',
  'house.skipLink',
  'tidyUp',
  'putBack',
  'hintBox',
  'live.boxOpen',
  'live.allAway',
  // the 3D room (Step 5, #80)
  'see3d', 'flatHouse', 'loading', 'loaded', 'smoother',
] as const;

export type HouseData = {
  name: string;
  roleLine: string;
  aboutIntro: string;
  sections: { id: string; title: string }[];
  objects: HouseObject[];
  ui: Record<string, string>;
};

export function readHouseData(): HouseData | null {
  try {
    const el = document.getElementById('pf-house');
    return el ? (JSON.parse(el.textContent ?? '') as HouseData) : null;
  } catch {
    return null;
  }
}
