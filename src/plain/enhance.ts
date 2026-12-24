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
/** The island on the TV stays at least this long (owner, 2026-12-23, #125: about six seconds, and it can be skipped):
 *  long enough for the sun to set. Skip, a click or a key ends it as soon as the house is in. */
const MIN_SHOW = 6000;

/** Into the house: the loading screen (if the boot script showed it) lasts as long as real loading
 *  (the house's code, then the first view's images), and at least MIN_SHOW; then the camera draws back out of the TV
 *  into the room (tv.ts). */
async function enterHouse() {
  const html = document.documentElement;
  const loading = $('#loading')!;
  const line = $('#loading-progress');
  const status = $('#loading-status');
  const root = $('#house-root')!;
  const showing = 'loading' in html.dataset;
  let lastMove = Date.now();
  let over = false;
  // the line shows real progress, but fills no faster than the scene's minimum time
  let real = 0;
  let skipped = false;
  const shownFor = () => (skipped ? 1 : Math.min(1, performance.now() / MIN_SHOW));
  const draw = () => {
    if (line) line.style.transform = `scaleX(${Math.max(0.04, Math.min(real, shownFor())).toFixed(3)})`;
  };
  const progress = (f: number) => {
    real = Math.min(1, f);
    draw();
    lastMove = Date.now();
  };
  const tick = () => {
    draw();
    if (showing && !over) requestAnimationFrame(tick);
  };
  if (showing) requestAnimationFrame(tick);
  const skip = (e: Event) => {
    const key = e instanceof KeyboardEvent ? e.key : 'Enter';
    if (/^(Enter| )$/.test(key) && (e.target as Element | null)?.closest?.('#tv-sound')) return; // (that one is for the sound)
    if (e instanceof KeyboardEvent && (/^(Tab|Shift|Control|Alt|Meta|CapsLock|Arrow\w+)$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey)) return;
    skipped = true;
    loading.classList.add('is-late');
    draw();
  };
  if ('skip' in html.dataset) {
    skipped = true; // before this script was here (boot.ts)
    loading.classList.add('is-late');
  }
  // the way out of the TV, and the harp: fetched while the island shows
  const tv = showing ? import('./tv').catch(() => null) : null;
  if (showing) {
    void tv!.then((m) => !reducedMotion() && m?.ready(html.dataset.theme!));
    loading.addEventListener('click', skip);
    addEventListener('keydown', skip);
    $('#tv-sound')?.addEventListener('click', (e) => {
      const b = e.currentTarget as HTMLElement, on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      if (on) wake(); // inside the press itself, or the browser keeps it silent
      store.getState().setMuted(!on);
      if (on) void tv!.then((m) => m?.tune());
    });
  }
  const stall = setInterval(() => {
    if (Date.now() - lastMove > 15000) fail(); // progress hasn't moved for 15 s
  }, 1000);
  const done = () => {
    // loaded: wait out the rest of the scene's minimum time (or a skip), then go in
    if (showing && !over && shownFor() < 1) {
      real = 1;
      setTimeout(done, 100);
      return;
    }
    if (over) return;
    over = true;
    removeEventListener('keydown', skip);
    loading.removeEventListener('click', skip);
    clearInterval(stall);
    progress(1);
    if (status) status.textContent = ui.loaded!;
    keepHouse();
    if (!showing) return focusHouse();
    void leave();
  };
  /** Out of the TV into the room; with reduced motion one fades into the other. */
  const leave = async () => {
    const m = await tv;
    let ms = 300;
    loading.classList.add('is-late');
    if (reducedMotion()) {
      m?.playHarp();
      loading.classList.add('leaving-reduced');
    } else if (await m?.pullBack(loading, root, () => m.playHarp()).catch(() => false)) {
      ms = html.dataset.loading === 'near' ? 1150 : 350;
      loading.classList.add('is-in');
    } else {
      m?.playHarp();
      loading.classList.add('leaving');
      ms = 1000;
    }
    setTimeout(() => {
      delete html.dataset.loading;
      loading.classList.remove('leaving', 'leaving-reduced', 'is-in', 'is-late');
      loading.querySelector('.tv-room')?.remove();
      loading.querySelector('.tv-picture')?.removeAttribute('style');
      focusHouse();
    }, ms);
  };
  const fail = () => {
    if (over) return;
    over = true;
    clearInterval(stall);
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
    fail();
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
