// Inline boot script (≤ 2 KB, no runtime imports after bundling). Runs in <head> before paint:
// decides the view, the phone flag and the theme, so there is no flash of the wrong view.
import { decideView } from './route';
import { HOUSE_SHIPPED } from './flags';
import { v } from '../generated/tv-loading.json';

/** The build id, set by the prerender (scripts/prerender.tsx). */
/** True on preview and dev builds (scripts/prerender.tsx): ?view=plain is honoured there only. */
declare const __PF_PLAIN_PARAM__: boolean;

declare global {
  interface Window {
    pfRenew?: () => Promise<boolean>;
  }
}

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
html.dataset.muted = 'false'; // every visit opens with the sound on (owner, 2026-12-24)
if (__PF_PLAIN_PARAM__) html.dataset.preview = ''; // preview and dev builds: the 3D room while it is built (#80)

// A file of this page is gone: if that is because a new version of the site took its place since the page was opened, the page
// opens again, once, as the new one (owner, 2026-12-24: the intro came up as the plain page). True if it does.
let asked: Promise<boolean> | null = null;
const look = async () => {
  try {
    const mine = document.querySelector('script[type=module]')!.getAttribute('src')!, now = await (await fetch('/', { cache: 'no-store' })).text();
    if (!now.includes(mine) && sessionStorage.was !== mine) {
      sessionStorage.was = mine;
      location.reload();
      return true;
    }
  } catch {
    /* no network, no storage: as it was */
  }
  asked = null;
  return false;
};
window.pfRenew = () => (asked ??= look());
addEventListener('vite:preloadError', window.pfRenew);
addEventListener('error', (e) => (e.target as Element).tagName && window.pfRenew!(), true); // (a file, not a script's own mistake)

// The loading screen (DESIGN.md, Loading screen): shown from the first paint whenever the house is
// chosen, on every visit, cached or not (owner, 2026-12-14: "it should be for everyone, no matter
// how many times someone visits"). Its pictures are preloaded first, before anything else.
if (route.view === 'house') {
  html.dataset.loading = '';
  // Escape in the first instant, before the page's own script is here to take it (enhance.ts)
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') html.dataset.skip = '';
  });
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
    if (l === 'day') k.onload = k.onerror = () => (html.dataset.tv = ''); // no puzzle before there is a picture on it
  }
  preload('/fonts/forge-arcade.woff2', 'font');
}
