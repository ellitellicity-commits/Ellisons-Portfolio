// The leave dialog ("Ride over to LinkedIn?"), shared by the plain HTML's links and the house's
// objects. Leaving always asks first and opens a new tab (noopener, noreferrer), never an iframe.
import { readUi } from './strings';

const ui = readUi();
let leaveUrl = '';
let opener: HTMLElement | null = null;
let onGo: (() => void) | null = null;
let wired = false;

function dialog() {
  return document.getElementById('leave-dialog') as HTMLDialogElement | null;
}

function wire() {
  const d = dialog();
  if (wired || !d) return;
  wired = true;
  document.getElementById('leave-go')?.addEventListener('click', (e) => {
    e.preventDefault();
    // Opened from the confirm click itself (a user gesture), never an iframe.
    window.open(leaveUrl, '_blank', 'noopener,noreferrer');
    onGo?.();
    d.close('go');
  });
  d.addEventListener('close', () => {
    opener?.focus();
    opener = null;
    onGo = null;
  });
}

/** kind: a key of leave.title.* ("linkedin", "github", ...) or "default". */
export function openLeave(url: string, kind: string, from: HTMLElement | null, then?: () => void): boolean {
  const d = dialog();
  if (!d) return false;
  wire();
  leaveUrl = url;
  opener = from;
  onGo = then ?? null;
  const own = kind === 'default' ? undefined : ui[`leave.title.${kind}`];
  document.getElementById('leave-title')!.textContent = own ?? ui['leave.title.default']!.replace('{host}', new URL(url).hostname);
  document.getElementById('leave-url')!.textContent = url;
  d.showModal();
  document.getElementById('leave-stay')?.focus();
  return true;
}
