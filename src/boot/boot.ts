// Inline boot script (≤ 2 KB, no runtime imports after bundling). Runs in <head> before paint:
// decides the view, the phone flag and the theme, so there is no flash of the wrong view.
import { decideView } from './route';
import { HOUSE_SHIPPED } from './flags';

const html = document.documentElement;
const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
const route = decideView({
  param: new URLSearchParams(location.search).get('view'),
  saved: read('pf:view'),
  width: innerWidth,
  coarse: matchMedia('(pointer: coarse)').matches,
  shortSide: Math.min(screen.width, screen.height),
  saveData: Boolean(nav.connection?.saveData),
  deviceMemory: nav.deviceMemory,
  houseShipped: HOUSE_SHIPPED,
});
html.dataset.js = 'true';
html.dataset.view = route.view;
html.dataset.phone = String(route.phone);
html.dataset.weak = String(route.weak);
html.dataset.theme = read('pf:theme') === 'daylight' ? 'daylight' : 'lamplit';
html.dataset.muted = String(read('pf:muted') === 'true');
