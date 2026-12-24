// Inline boot script (≤ 2 KB, no runtime imports after bundling). Runs in <head> before paint:
// decides the view, the phone flag and the theme, so there is no flash of the wrong view.
import { decideView } from './route';
import { HOUSE_SHIPPED } from './flags';
import { v } from '../generated/tv-loading.json';

/** The build id, set by the prerender (scripts/prerender.tsx). */
/** True on preview and dev builds (scripts/prerender.tsx): ?view=plain is honoured there only. */
declare const __PF_PLAIN_PARAM__: boolean;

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
  plainParam: __PF_PLAIN_PARAM__,
});
html.dataset.js = 'true';
html.dataset.view = route.view;
html.dataset.phone = String(route.phone);
html.dataset.weak = String(route.weak);
html.dataset.theme = read('pf:theme') === 'daylight' ? 'daylight' : 'lamplit';
html.dataset.muted = String(read('pf:muted') === 'true');
if (__PF_PLAIN_PARAM__) html.dataset.preview = ''; // preview and dev builds: the 3D room while it is built (#80)

// The loading screen (DESIGN.md, Loading screen): shown from the first paint whenever the house is
// chosen, on every visit, cached or not (owner, 2026-12-14: "it should be for everyone, no matter
// how many times someone visits"). Its pictures are preloaded first, before anything else.
if (route.view === 'house') {
  html.dataset.loading = '';
  // "Let's go!" in the first instant, before the page's own script is here to take it (enhance.ts)
  const early = (e: Event) => {
    const key = (e as KeyboardEvent).key, id = (e.target as Element).id;
    if (key ? /^(Escape|Enter| )$/.test(key) && !/^tv-/.test(id) : id === 'tv-go') html.dataset.skip = '';
  };
  addEventListener('click', early);
  addEventListener('keydown', early);
  const preload = (href: string, as: string) => {
    const k = document.createElement('link');
    k.rel = 'preload';
    k.as = as;
    k.href = href;
    if (as === 'font') k.crossOrigin = '';
    k.setAttribute('fetchpriority', 'high');
    document.head.append(k);
    return k;
  };
  // the art's fingerprint: never last build's picture
  for (const l of html.dataset.theme === 'daylight' ? ['day'] : ['day', 'dusk', 'night']) {
    const k = preload(`/art/loading/tv/${l}.webp?v=${v}`, 'image');
    if (l === 'day') k.onload = k.onerror = () => (html.dataset.tv = ''); // the puzzle starts once there is a picture on it
  }
  preload('/fonts/forge-arcade.woff2', 'font');
}
