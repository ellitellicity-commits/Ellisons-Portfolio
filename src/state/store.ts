// One small store shared by the plain view, the house views and (later) audio.
// zustand/vanilla keeps the plain view's JavaScript tiny; the house binds to it with useStore.
import { createStore } from 'zustand/vanilla';

export type View = 'plain' | 'house';
export type Theme = 'lamplit' | 'daylight';

export type PfState = {
  view: View;
  theme: Theme;
  muted: boolean;
  openSection: string | null;
  setView: (v: View) => void;
  setTheme: (t: Theme) => void;
  setMuted: (m: boolean) => void;
};

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
}

const html = () => document.documentElement;

export const store = createStore<PfState>((set) => ({
  view: (html().dataset.view as View) ?? 'plain',
  theme: (html().dataset.theme as Theme) ?? 'lamplit',
  muted: html().dataset.muted === 'true',
  openSection: null,
  setView: (view) => {
    save('pf:view', view);
    html().dataset.view = view;
    set({ view });
  },
  setTheme: (theme) => {
    save('pf:theme', theme);
    html().dataset.theme = theme;
    set({ theme });
  },
  setMuted: (muted) => {
    // for this visit only: one that was turned off once opened silent ever after (owner, 2026-12-24)
    html().dataset.muted = String(muted);
    set({ muted });
  },
}));
