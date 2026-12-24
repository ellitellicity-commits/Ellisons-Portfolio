// The plain view's only JavaScript (budget ≤ 10 KB gz). Everything here is an enhancement:
// the page is complete without it. Adds the view toggle, theme switch, leave dialog and the
// mailbox's in-page sending. The house placeholder is loaded only when the house view is chosen.
import './../styles/tokens.css';
import './../styles/themes.css';
import './../styles/fonts.css';
import './../styles/base.css';
import './../styles/loading.css';
import '../generated/loading-tv.css';
import { store, type View } from '../state/store';
import { readUi } from '../ui/strings';
import { openLeave } from '../ui/leave';
import { wake } from '../house/ctx';

const ui = readUi();
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel);
const $$ = <T extends HTMLElement>(sel: string) => Array.from(document.querySelectorAll<T>(sel));
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- JS-only controls ----------
for (const el of $$('[data-js-only], [data-view-toggle="house"]')) el.hidden = false;
if (document.documentElement.dataset.weak === 'true') {
  for (const b of $$('.first-actions [data-view-toggle="house"]')) b.textContent = ui.visitAnyway!;
}

// ---------- Theme switch ----------
function paintTheme() {
  const t = store.getState().theme;
  for (const b of $$('[data-theme-choice]')) b.setAttribute('aria-pressed', String(b.dataset.themeChoice === t));
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-theme-choice]');
  if (b) store.getState().setTheme(b.dataset.themeChoice === 'daylight' ? 'daylight' : 'lamplit');
});
store.subscribe(paintTheme);
paintTheme();

// ---------- Views ----------
function focusAfterSwitch(view: View) {
  const id = location.hash.slice(1);
  const target = view === 'plain' ? (id && document.getElementById(id)) || $('#top') : $('#top');
  target?.focus({ preventScroll: false });
}

let houseLoaded = false;
/** The TV's main menu (owner, 2026-12-23, #125: "let the intro last for an indeterminate amount of time"): open from the first
 *  paint until "Let's go!", and again whenever the TV in the room is pressed. */
const menu = { open: false, loaded: false, going: false, /** what was pressed in the room to get here */ from: null as HTMLElement | null };
let tv: Promise<typeof import('./tv') | null> | null = null;
const theTv = () => (tv ??= import('./tv').catch(() => null));
const html = document.documentElement;

/** The puzzle (owner, 2026-12-24): it comes every time the site is opened, never on the way back from the room by the TV. Some
 *  pieces lie there until the first press, because a browser keeps the page silent until then and the pieces are heard; where
 *  the page may play already, they come by themselves. */
let begun = 0; // when it started
async function begin() {
  const m = await theTv(), loading = $('#loading')!;
  if (begun) return;
  if (!m || reducedMotion()) return start();
  m.early();
  // (its picture; without it, or after 3 s, the menu comes without a puzzle)
  await Promise.race([m.lay(loading).catch(() => undefined), new Promise((r) => setTimeout(r, 3000))]);
  if (begun) return;
  if (!$('.tv-puzzle.is-laid')) return start();
  if (await m.mayPlay()) return start();
  if (!begun) html.dataset.gate = '';
}
function start() {
  if (begun) return;
  begun = performance.now();
  const focus = document.activeElement?.id === 'tv-start';
  delete html.dataset.gate;
  void theTv().then((m) => {
    if (!m || !$('.tv-puzzle.is-laid')) $('#loading')!.classList.add('is-late');
    else if (!menu.going) m.play();
    html.dataset.play = '';
    if (focus) void whole().then(() => menu.open && !menu.going && $('#tv-go')!.focus({ preventScroll: true }));
    setMusic(!store.getState().muted, false);
  });
}
/** Whole at once, for whoever doesn't want to wait for it. */
function late(ring = false) {
  begun ||= 1;
  delete html.dataset.gate;
  html.dataset.play = '';
  $('#loading')!.classList.add('is-late');
  void theTv().then((m) => m?.hush(ring));
}

/** The puzzle is whole (loading.css). */
const whole = () => Promise.all($('.tv-puzzle')!.getAnimations().map((a) => a.finished)).catch(() => undefined);
/** The menu's music, once the island is put together. Sound is on unless the visitor turned it off (owner, 2026-12-23), but
 *  most browsers keep a page silent until its first click or key: it is ready by then, and starts with that one. */
let asked = false; // by a click or a key
function setMusic(on: boolean, press = true) {
  if (press) asked = true;
  if (on) wake(); // inside the press itself, or the browser keeps it silent
  void Promise.all([theTv(), on && whole()]).then(([m]) => m?.music(on && menu.open && !menu.going && !store.getState().muted));
}
function go() {
  if (!menu.open || menu.going) return;
  menu.going = true;
  if (!store.getState().muted) wake();
  late();
  $('#loading')!.classList.add('is-going');
  if (menu.loaded) void leave(); // (else as soon as the house is in)
}
/** Out of the TV into the room; with reduced motion one fades into the other. */
async function leave() {
  const loading = $('#loading')!, root = $('#house-root')!, m = await theTv();
  let ms = 300;
  menu.open = false;
  m?.music(false);
  m?.fanfare();
  dispatchEvent(new Event('pf:home'));
  if (reducedMotion()) {
    loading.classList.add('leaving-reduced');
  } else if (await m?.pullBack(loading, root).catch(() => false)) {
    ms = html.dataset.loading === 'near' ? 1150 : 350;
    loading.classList.add('is-in');
  } else {
    loading.classList.add('leaving');
    ms = 1000;
  }
  setTimeout(() => {
    delete html.dataset.loading;
    loading.classList.remove('leaving', 'leaving-reduced', 'is-in', 'is-late', 'is-going');
    m?.tidy(loading);
    root.inert = false;
    $('#tv-said')!.textContent = '';
    if (menu.from?.isConnected) menu.from.focus({ preventScroll: true });
    else focusHouse();
  }, ms);
}
/** From the room back into the TV. */
async function toMenu() {
  if (menu.open || 'loading' in html.dataset) return;
  const loading = $('#loading')!, root = $('#house-root')!;
  Object.assign(menu, { open: true, going: false, from: document.activeElement });
  root.inert = true;
  loading.classList.add('is-late');
  setMusic(!store.getState().muted);
  const m = await theTv();
  if (reducedMotion() || !(await m?.pushIn(loading, root, html.dataset.theme!).catch(() => false))) {
    loading.classList.add('comes');
    setTimeout(() => loading.classList.remove('comes'), 400);
  }
  html.dataset.loading = '';
  $('#tv-go')!.focus({ preventScroll: true });
}
/** What the island says to whoever took the resume alone. Its letters fall from the sky, once there is somebody to see it: the
 *  resume's tab lies over this one first. */
function say() {
  if (document.hidden) return addEventListener('visibilitychange', say, { once: true });
  if (!menu.open || menu.going) return;
  const words = ui['tv.resumeSaid']!, span = (text = '') => Object.assign(document.createElement('span'), { textContent: text }), whole = span(words);
  let n = 0;
  whole.className = 'sr-only';
  $('#tv-said')!.replaceChildren(
    whole,
    ...words.split(' ').flatMap((w) => {
      const word = span();
      word.ariaHidden = 'true';
      for (const l of w) {
        const letter = span(l);
        letter.style.setProperty('--n', `${n++}`);
        word.append(letter);
      }
      return [word, ' '];
    }),
  );
}
function wireMenu() {
  $('#loading')!.addEventListener('click', (e) => {
    if (!menu.open) return;
    const id = (e.target as Element).closest('button, a')?.id;
    if (!begun) {
      if (!store.getState().muted) setMusic(true); // (inside the press, or the browser keeps it silent)
      return start();
    }
    if (id === 'tv-go') go();
    else if (id === 'tv-resume') {
      $('#tv-said')!.replaceChildren();
      setTimeout(say, 300); // (the resume opens by itself, in its own tab)
    } else if (id === 'tv-sound') {
      // (nothing heard yet, as the browser wants it: the press is for the sound to start, not to stop)
      const { muted, setMuted } = store.getState(), on = muted || (!asked && !('music' in html.dataset));
      setMuted(!on);
      setMusic(on);
    } else if (!menu.going) {
      // a click on the island itself: during the puzzle (and not the second half of a double click) it has seen enough
      if (performance.now() - begun > 700) late(true);
      if (!store.getState().muted) setMusic(true);
    }
  });
  const paint = () => void ($('#tv-sound')!.textContent = ui[store.getState().muted ? 'sound.off' : 'sound.on']!);
  store.subscribe(paint);
  paint();
  addEventListener('keydown', (e) => {
    if (!menu.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!begun && e.key !== 'Escape') {
      if (/^(Tab|Shift)$/.test(e.key) || (e.target as Element).id === 'tv-start') return; // (on the way to the button; the button's own)
      if (!store.getState().muted) setMusic(true);
      e.preventDefault();
      return start();
    }
    if (!/^(Enter| |Escape)$/.test(e.key)) return void (menu.going || store.getState().muted || setMusic(true));
    if (e.key !== 'Escape' && (e.target as Element).closest?.('button, a')) return; // (that button's own)
    go();
  });
  addEventListener('pf:menu', () => void toMenu());
}

/** Into the house: the menu shows while the house's code and the first view's images load, and for as long as the visitor
 *  likes after that; then the camera draws back out of the TV into the room (tv.ts). */
async function enterHouse() {
  const loading = $('#loading')!;
  const line = $('#loading-progress');
  const status = $('#loading-status');
  const root = $('#house-root')!;
  const showing = 'loading' in html.dataset;
  let lastMove = Date.now();
  let over = false;
  const progress = (f: number) => {
    if (line) line.style.transform = `scaleX(${Math.max(0.04, Math.min(1, f)).toFixed(3)})`;
    lastMove = Date.now();
  };
  if (showing) {
    menu.open = true;
    root.inert = true; // (it is in place under the menu before it is seen)
    void begin();
    void theTv().then((m) => m?.ready(html.dataset.theme!));
    if ('skip' in html.dataset) go(); // pressed before this script was here (boot.ts)
  }
  const stall = setInterval(() => {
    if (Date.now() - lastMove > 15000) fail(); // progress hasn't moved for 15 s
  }, 1000);
  const done = () => {
    if (over) return;
    over = true;
    clearInterval(stall);
    progress(1);
    if (status) status.textContent = ui.loaded!;
    loading.classList.add('is-ready');
    keepHouse();
    menu.loaded = true;
    if (!showing) return focusHouse();
    if (menu.going) void leave();
  };
  const fail = () => {
    if (over) return;
    over = true;
    clearInterval(stall);
    menu.open = root.inert = false;
    late();
    void tv?.then((m) => m?.music(false));
    failOver(loading, root);
  };
  if (showing) progress(0.04);
  try {
    const mod = await import('../house/main');
    progress(0.25);
    if (houseLoaded) return done();
    const ok = await mod.mountHouse(root, {
      onProgress: (n, total) => progress(0.25 + (0.75 * n) / total),
      onReady: done,
      onError: fail,
    });
    if (!ok) throw new Error('house data or renders missing');
    houseLoaded = true;
    root.hidden = false; // under the loading screen, so the room is there as it dissolves
  } catch {
    if (!(await window.pfRenew?.())) fail(); // (boot.ts: a new version may have taken this one's place)
  }
}

function focusHouse() {
  $('#house-title')?.focus({ preventScroll: true });
}

/** A required file failed or loading stalled: say so, then reveal the plain HTML underneath. */
function failOver(loading: HTMLElement, root: HTMLElement) {
  const html = document.documentElement;
  const card = document.createElement('div');
  card.className = 'card fail-card';
  card.setAttribute('role', 'alert');
  const p = document.createElement('p');
  p.textContent = ui['house.loadFailed']!;
  const again = document.createElement('button');
  again.type = 'button';
  again.className = 'btn btn-primary';
  again.textContent = ui.tryAgain!;
  again.addEventListener('click', () => location.reload());
  card.append(p, again);
  root.hidden = true;
  html.dataset.view = 'plain'; // this visit only: the saved choice stays the house, so Try again retries it
  $('#main')?.prepend(card);
  loading.classList.add('leaving-reduced');
  setTimeout(() => {
    delete html.dataset.loading;
    loading.classList.remove('leaving-reduced');
    again.focus();
  }, 300);
}

/** Hand the files this visit used to the service worker, so the next visit loads them from the
 *  cache. The loading screen still shows on every visit (owner, 2026-12-14). */
function keepHouse() {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker
    .register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => {
      const urls = performance.getEntriesByType('resource').map((r) => r.name);
      reg.active?.postMessage({ type: 'keep-house', urls });
    })
    .catch(() => {
      /* no service worker: the loading screen shows each visit */
    });
}

function switchView(view: View, focusTarget?: HTMLElement | null) {
  store.getState().setView(view);
  if (view === 'house') {
    if (!houseLoaded) document.documentElement.dataset.loading = ''; // the path to the house shows while it loads
    void enterHouse();
  } else {
    delete document.documentElement.dataset.loading;
    $('#house-root')!.hidden = true;
    if (focusTarget) focusTarget.focus();
    else focusAfterSwitch('plain');
  }
}

document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLElement>('[data-view-toggle], [data-skip-to-plain]');
  if (!el) return;
  const want: View = el.dataset.viewToggle === 'house' ? 'house' : 'plain';
  if (el.hasAttribute('data-skip-to-plain') && store.getState().view === 'plain') return; // plain skip link
  e.preventDefault();
  // The skip link lands on the plain view's content, as its href says.
  switchView(want, el.hasAttribute('data-skip-to-plain') ? $('#main') : null);
});

// test builds: /?bench=<object> is the workbench, one object on its own for review (#80)
const bench = 'preview' in document.documentElement.dataset ? new URLSearchParams(location.search).get('bench') : null;
if (bench) {
  delete document.documentElement.dataset.loading;
  void import('../house/main').then((m) => m.mountBench(bench)); // through the house's chunk, as the 3D room loads
} else if (store.getState().view === 'house' && $('#loading')) void enterHouse();
if ($('#loading')) wireMenu();

// ---------- Leave dialog ----------
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-leave]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (openLeave(a.href, a.dataset.leave ?? 'default', a)) e.preventDefault();
});

// ---------- Mailbox ----------
const form = $('#mailbox-form') as HTMLFormElement | null;
if (form) {
  const shownAt = form.elements.namedItem('shownAt') as HTMLInputElement;
  shownAt.value = String(Date.now());
  const params = new URLSearchParams(location.search).get('mailbox');
  if (params) showStatus(params === 'sent' ? 'sent' : params === 'full' ? 'full' : 'error');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    button.disabled = true;
    try {
      const res = await fetch('/api/mailbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...data, shownAt: Number(data.shownAt) }),
      });
      if (res.ok) {
        form.reset();
        shownAt.value = String(Date.now());
        showStatus('sent');
      } else if (res.status === 400) {
        const body = (await res.json().catch(() => ({}))) as { fields?: Record<string, string> };
        const entries = Object.entries(body.fields ?? {});
        entries.forEach(([field, msg], i) => fieldError(field, msg, i === 0));
        if (!entries.length) showStatus('error');
        else tell('fields');
      } else if (res.status === 429) {
        showStatus('full');
      } else {
        showStatus('error');
      }
    } catch {
      showStatus('error'); // network: the letter stays open, text kept
    } finally {
      button.disabled = false;
    }
  });

  function showStatus(which: 'sent' | 'full' | 'error') {
    for (const p of $$('.mailbox-status')) p.classList.remove('is-shown');
    const el = $(`#mailbox-${which}`)!;
    el.classList.add('is-shown');
    el.focus();
    tell(which);
  }
  /** The house's talking mailbox answers to it (src/house/MailboxPopup.tsx). */
  function tell(what: string) {
    form!.dispatchEvent(new CustomEvent('pf:mailbox', { detail: what, bubbles: true }));
  }
  function clearErrors() {
    for (const p of $$('.mailbox-status')) p.classList.remove('is-shown');
    for (const p of $$('.field-error')) {
      p.hidden = true;
      p.textContent = '';
    }
    for (const i of $$('#mailbox-form [aria-invalid]')) i.removeAttribute('aria-invalid');
  }
  function fieldError(field: string, msg: string, focus: boolean) {
    const p = $(`#mb-${field}-error`);
    const input = field === 'form' ? p : $(`#mb-${field}`);
    if (!p || !input) return showStatus('error');
    p.textContent = msg.startsWith('Error:') ? msg : `Error: ${msg}`;
    p.hidden = false;
    if (field !== 'form') input.setAttribute('aria-invalid', 'true');
    if (focus) input.focus();
  }
}
