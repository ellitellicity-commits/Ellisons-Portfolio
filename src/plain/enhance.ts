// The plain view's only JavaScript (budget ≤ 10 KB gz). Everything here is an enhancement:
// the page is complete without it. Adds the view toggle, theme switch, leave dialog and the
// mailbox's in-page sending. The house placeholder is loaded only when the house view is chosen.
import './../styles/tokens.css';
import './../styles/themes.css';
import './../styles/base.css';
import { store, type View } from '../state/store';
import { readUi } from '../ui/strings';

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
async function enterHouse() {
  const loading = $('#loading')!;
  const status = $('#loading-status')!;
  const line = $('#loading-progress')!;
  const root = $('#house-root')!;
  loading.hidden = false;
  status.textContent = ui.loading!;
  line.style.transform = 'scaleX(0.15)';
  const stall = setTimeout(() => fail(loading), 15000);
  try {
    const mod = await import('../house/main');
    line.style.transform = 'scaleX(1)';
    if (!houseLoaded) mod.mountHouse(root, () => switchView('plain'));
    houseLoaded = true;
    clearTimeout(stall);
    status.textContent = ui.loaded!;
    root.hidden = false;
    loading.classList.add(reducedMotion() ? 'leaving-reduced' : 'leaving');
    setTimeout(() => {
      loading.hidden = true;
      loading.classList.remove('leaving', 'leaving-reduced');
    }, reducedMotion() ? 300 : 700);
    if (document.activeElement?.closest('#loading') == null) focusAfterSwitch('house');
  } catch {
    clearTimeout(stall);
    fail(loading);
  }
}

function fail(loading: HTMLElement) {
  if (loading.querySelector('[role="alert"]')) return;
  loading.querySelector('.progress')?.remove();
  loading.querySelector('#loading-status')?.remove();
  const card = document.createElement('div');
  card.className = 'card fail-card';
  card.setAttribute('role', 'alert');
  card.innerHTML = `<p></p><a class="btn btn-primary" href="#main" data-view-toggle="plain"></a>`;
  card.querySelector('p')!.textContent = ui.loadFailed!;
  card.querySelector('a')!.textContent = ui['toggle.toPlain']!;
  loading.append(card);
}

function switchView(view: View, focusTarget?: HTMLElement | null) {
  store.getState().setView(view);
  if (view === 'house') {
    void enterHouse();
  } else {
    $('#loading')!.hidden = true;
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

if (store.getState().view === 'house' && $('#loading')) void enterHouse();

// ---------- Leave dialog ----------
const dialog = $('#leave-dialog') as HTMLDialogElement | null;
let leaveUrl = '';
let opener: HTMLElement | null = null;

document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-leave]');
  if (!a || !dialog || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  leaveUrl = a.href;
  opener = a;
  const kind = a.dataset.leave ?? 'default';
  const own = kind === 'default' ? undefined : ui[`leave.title.${kind}`];
  $('#leave-title')!.textContent = own ?? ui['leave.title.default']!.replace('{host}', new URL(leaveUrl).hostname);
  $('#leave-url')!.textContent = leaveUrl;
  dialog.showModal();
  $('#leave-stay')!.focus();
});

$('#leave-go')?.addEventListener('click', (e) => {
  e.preventDefault();
  // Opened from the confirm click itself (a user gesture), never an iframe.
  window.open(leaveUrl, '_blank', 'noopener,noreferrer');
  dialog?.close('go');
});
dialog?.addEventListener('close', () => opener?.focus());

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
