// UI strings for client scripts, read from the JSON block the prerender writes into the page
// (<script type="application/json" id="pf-ui">), so the content file is never bundled into JS.
export type UiStrings = Record<string, string>;

/** The keys the client scripts use. The prerender writes exactly these. */
export const CLIENT_UI_KEYS = [
  'loading',
  'loaded',
  'loadFailed',
  'house.loadFailed',
  'tryAgain',
  'visitAnyway',
  'toggle.toPlain',
  'toggle.toHouse',
  'theme.lamplit',
  'theme.daylight',
  'sound.on',
  'sound.off',
  'tv.resumeSaid',
  'skipLink',
  'house.placeholder',
  'leave.title.github',
  'leave.title.linkedin',
  'leave.title.retainiq',
  'leave.title.runonrise',
  'leave.title.default',
] as const;

export function readUi(): UiStrings {
  try {
    return JSON.parse(document.getElementById('pf-ui')?.textContent ?? '{}') as UiStrings;
  } catch {
    return {};
  }
}
