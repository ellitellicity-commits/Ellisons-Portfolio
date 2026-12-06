// The 2D house (Step 3, #41): the room rendered in Blender, as layers, under real DOM.
// Every clickable object is a real <button> over its drawing, in one roving-tabindex list;
// the wall sign and welcome note are real text; panels show the real prerendered sections.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useStore } from 'zustand';
import { store } from '../state/store';
import { openLeave } from '../ui/leave';
import type { HouseData } from './data';
import type { HouseObject } from './objects';
import { DEFAULT_STATE, TOY_GROUPS, WIDTHS, type Artboard, type ArtboardName, type LayerEntry, type Mood, type Rect } from './layout';
import { quadMatrix, type Pt } from './quad';
import { sound } from './sound';
import { easedTimes, flipbook, LID_FRAMES, LID_TIMES, putAway, spill, springBack } from './motion';
import './house.css';

type Panel = { kind: 'index' } | { kind: 'section'; section: string; focus?: string; by: string };

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const announce = (text: string) => {
  const live = document.getElementById('live');
  if (live) live.textContent = text;
};

// ---------------------------------------------------------------- stage size
function useStage(ab: Artboard) {
  const [w, h] = ab.size;
  const measure = () => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const scale = Math.min(vw / w, vh / h);
    return { width: w * scale, height: h * scale, left: (vw - w * scale) / 2, top: (vh - h * scale) / 2 };
  };
  const [box, setBox] = useState(measure);
  useEffect(() => {
    const on = () => setBox(measure());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h]);
  return box;
}

function servedWidth(name: ArtboardName, stageWidth: number): number {
  const widths = WIDTHS[name];
  const need = stageWidth * (window.devicePixelRatio || 1);
  return widths.filter((x) => x >= need * 0.9).at(-1) ?? widths[0]!;
}

const pct = (r: Rect) => ({
  left: `${r[0] * 100}%`,
  top: `${r[1] * 100}%`,
  width: `${(r[2] - r[0]) * 100}%`,
  height: `${(r[3] - r[1]) * 100}%`,
});

/** The button over an object: its drawing's bounds, and never smaller than 44 x 44 px. */
function hitArea(r: Rect, sw: number, sh: number) {
  const w = Math.max(44, (r[2] - r[0]) * sw), h = Math.max(44, (r[3] - r[1]) * sh);
  const cx = ((r[0] + r[2]) / 2) * sw, cy = ((r[1] + r[3]) / 2) * sh;
  return { left: cx - w / 2, top: cy - h / 2, width: w, height: h };
}

type ImgProps = { file: string; width: number; className: string; rect: Rect; z?: number; group?: string; onDone?: (file: string, ok: boolean) => void };
function Img({ file, width, className, rect, z, group, onDone }: ImgProps) {
  return (
    <picture>
      <source type="image/avif" srcSet={`${file}-${width}.avif`} />
      <img
        className={className}
        src={`${file}-${width}.webp`}
        alt=""
        draggable={false}
        decoding="async"
        data-group={group}
        style={{ ...pct(rect), zIndex: z }}
        onLoad={onDone && (() => onDone(file, true))}
        onError={onDone && (() => onDone(file, false))}
      />
    </picture>
  );
}

/** The loader's hooks (src/plain/enhance.ts): real progress over the first view's images. */
export type LoadHooks = { onProgress?: (done: number, total: number) => void; onReady?: () => void; onError?: () => void };

const ENGINE_RIDE = Array.from({ length: 20 }, (_, i) => `path_${String(i + 1).padStart(2, '0')}`);
const ONTO_BRIDGE = 6; // frames from parked to the top of the bridge
/** Each toy's landing sound on the rug (ASSETS.md, Collisions) and how many times it bounces. */
const LANDING: Record<string, [string, number]> = {
  block_golazo26: ['wood-thud', 2],
  block_vault: ['wood-thud', 2],
  'block_floodnet-jamaica': ['wood-thud', 2],
  block_pomodorocritter: ['wood-thud', 2],
  flask_paper: ['plastic-clack', 1],
  flask_ra: ['plastic-clack', 1],
  controller: ['plastic-clack', 2],
  photo_prints: ['paper-slap', 1],
};
/** The mechanism sounds an object's panel opens and closes with. */
const OPENS: Record<string, [string, number][]> = {
  mailbox: [['mailbox-creak-open', 0], ['letter-slide', 380]],
  photo_prints: [['gallery-fanout', 0]],
  folder_00_runonrise: [['hero-folder-lift', 0]],
};
const CLOSES: Record<string, string> = { mailbox: 'mailbox-creak-close', folder_00_runonrise: 'folder-drop' };
const opensWith = (id: string) => OPENS[id] ?? (/^folder_\d\d$/.test(id) ? [['folder-lift', 0] as [string, number]] : []);
const closesWith = (id: string) => CLOSES[id] ?? (/^folder_\d\d$/.test(id) ? 'folder-drop' : null);

function preload(file: string, width: number) {
  const i = new Image();
  i.src = `${file}-${width}.avif`;
}

// ---------------------------------------------------------------- the house
export function House({ data, artboard, ab, hooks }: { data: HouseData; artboard: ArtboardName; ab: Artboard; hooks?: LoadHooks }) {
  const theme = useStore(store, (s) => s.theme);
  const muted = useStore(store, (s) => s.muted);
  const mood: Mood = theme;
  const stage = useStage(ab ?? { size: [16, 10] } as Artboard);
  const width = servedWidth(artboard, stage.width);
  const ui = data.ui;
  const t = (k: string) => ui[k] ?? k;

  const [lid, setLid] = useState<string>('closed'); // a toy box frame: closed, open_f04 ... open
  const [toysOut, setToysOut] = useState<string[]>([]);
  const [engine, setEngine] = useState('parked');
  const [dropHot, setDropHot] = useState(false);
  const boxOpen = lid !== 'closed';
  const [hot, setHot] = useState<string | null>(null);
  const [pressed, setPressed] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [current, setCurrent] = useState(0); // roving tabindex
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const art = useRef<HTMLDivElement>(null);
  const stageEl = useRef<HTMLDivElement>(null);
  const spilling = useRef<string[]>([]);
  const cancelLid = useRef<() => void>(() => {});
  const cancelEngine = useRef<() => void>(() => {});
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean; over: boolean } | null>(null);
  const suppressClick = useRef(false);
  const allToys = useMemo(() => data.objects.filter((o) => o.toy).map((o) => o.group), [data.objects]);

  const layers = (ab?.layers[mood] ?? ab?.layers.lamplit ?? {}) as Record<string, LayerEntry>;
  const base = `/art/house2d/${mood}/${artboard}`;
  const objects = useMemo(() => data.objects.filter((o) => !o.toy || toysOut.includes(o.group)), [data.objects, toysOut]);

  // which state each group shows
  const stateOf = useCallback(
    (group: string): string => {
      const by = panel?.kind === 'section' ? panel.by : null;
      switch (group) {
        case 'toybox':
          return lid !== 'closed' ? lid : hot === 'toybox' ? 'hover' : 'closed';
        case 'mailbox':
          return by === 'mailbox' ? 'letter_out' : 'closed';
        case 'trophy_shelf':
          return by?.startsWith('trophy_') ? `${by}_lifted` : 'rest';
        case 'papers_education':
        case 'papers_interests':
          return by === group ? 'slid' : 'rest';
        case 'desk_laptop':
          return by === 'desk_laptop' || by?.startsWith('sticker_') ? 'turned' : 'rest';
        case 'folder_box':
          return by?.startsWith('folder_0') || by?.startsWith('folder_1') ? `${by}_lifted` : 'rest';
        case 'controller':
          return pressed === 'controller' ? 'pressed' : 'rest';
        case 'photo_prints':
          return by === 'photo_prints' ? 'fanned' : 'rest';
        case 'engine':
          return engine;
        default:
          return DEFAULT_STATE[group] ?? 'rest';
      }
    },
    [lid, hot, panel, pressed, engine],
  );
  const layerOf = (group: string) => {
    const state = stateOf(group);
    const l = layers[`${group}__${state}`];
    // the engine's last track positions are out through the door, so they have no render: gone
    if (!l && group === 'engine' && state.startsWith('path_')) return undefined;
    return l ?? layers[`${group}__${DEFAULT_STATE[group] ?? 'rest'}`];
  };

  // the drawn layers, far to near
  const groups = Object.keys(DEFAULT_STATE).filter((g) => !TOY_GROUPS.has(g) || toysOut.includes(g));
  const drawn = groups.map((g) => layerOf(g)).filter((l): l is LayerEntry => Boolean(l));
  drawn.sort((a, b) => a.z - b.z);

  // the first view: the loading screen leaves once the plate and every default layer are in
  const first = useRef<{ total: number; done: Set<string>; over: boolean } | null>(null);
  if (!first.current) first.current = { total: drawn.length + 1, done: new Set(), over: false };
  const artDone = useCallback(
    (file: string, ok: boolean) => {
      const f = first.current!;
      if (f.over) return;
      if (!ok) {
        f.over = true;
        console.warn(`house art failed: ${file}`);
        hooks?.onError?.();
        return;
      }
      f.done.add(file);
      hooks?.onProgress?.(f.done.size, f.total);
      if (f.done.size >= f.total) {
        f.over = true;
        hooks?.onReady?.();
      }
    },
    [hooks],
  );

  // where each object's button sits
  const entryOf = (o: HouseObject): LayerEntry | undefined => (o.mask ? layers[`mask__${o.mask}`] : layerOf(o.group));
  // the button covers the object itself (hit), not its soft shadow (rect)
  const rectOf = (o: HouseObject): Rect | null => {
    const e = entryOf(o);
    return e ? (e.hit ?? e.rect) : null;
  };
  // nearer objects take the click where buttons overlap; a part (trophy, folder, sticker) sits just
  // above the object it belongs to
  const stackOf = (o: HouseObject): number => {
    const own = entryOf(o)?.z ?? 0;
    return o.mask ? Math.max(own, layerOf(o.group)?.z ?? 0) * 2 + 1 : own * 2;
  };
  const anchorOf = (o: HouseObject): Pt | null => {
    const a = ab?.labels[o.id];
    if (a) return a;
    const r = rectOf(o);
    return r ? [(r[0] + r[2]) / 2, r[1]] : null;
  };

  // ---------------------------------------------------------- actions
  const open = useCallback(
    (o: HouseObject, from: HTMLElement | null) => {
      sound.unlock();
      const a = o.action;
      if (a.kind === 'box') {
        if (!boxOpen) openBox();
        return;
      }
      if (o.id === 'controller') {
        setPressed('controller');
        setTimeout(() => setPressed(null), 160);
      }
      opener.current = from;
      if (a.kind === 'index') setPanel({ kind: 'index' });
      else if (a.kind === 'section') {
        setPanel({ kind: 'section', section: a.section, focus: a.focus, by: o.id });
        for (const [n, delay] of opensWith(o.id)) sound.play(n, { delay });
      }
      else if (a.kind === 'leave') ride(a.url, from);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [boxOpen, data.objects, toysOut],
  );

  const closePanel = useCallback(() => {
    if (panel?.kind === 'section' && panel.by) {
      const n = closesWith(panel.by);
      if (n) sound.play(n);
    }
    setPanel(null);
    const back = opener.current;
    opener.current = null;
    requestAnimationFrame(() => back?.focus());
  }, [panel]);

  // ---------------------------------------------------------- choreography
  const px = (p: Pt): Pt => [p[0] * stage.width, p[1] * stage.height];
  const mouth = (): Pt => px(ab?.pads.toybox_mouth ?? [0.5, 0.6]);
  const toyEl = (g: string) => art.current?.querySelector<HTMLElement>(`img[data-group="${CSS.escape(g)}"]`) ?? null;
  const toyCenter = (g: string): Pt => {
    const r = layers[`${g}__rest`]?.rect ?? [0.5, 0.5, 0.5, 0.5];
    return [((r[0] + r[2]) / 2) * stage.width, ((r[1] + r[3]) / 2) * stage.height];
  };

  function openBox() {
    cancelLid.current();
    sound.play('toybox-creak-open');
    announce(t('live.boxOpen').replace('{n}', String(allToys.length)));
    if (reducedMotion()) {
      setLid('open');
      setToysOut(allToys); // toys appear already on their pads
      return;
    }
    cancelLid.current = flipbook(LID_FRAMES, LID_TIMES, setLid);
    setTimeout(() => {
      spilling.current = allToys;
      setToysOut(allToys);
    }, 250);
  }

  function closeBox(after?: () => void) {
    cancelLid.current();
    if (reducedMotion()) {
      setLid('closed');
      after?.();
      return;
    }
    sound.play('toybox-creak-close');
    cancelLid.current = flipbook([...LID_FRAMES].reverse(), [0, 80, 170, 280, 420], setLid, () => {
      sound.play('toybox-close-thud');
      after?.();
    });
  }

  // toys that just came out of the box fly to their pads
  useLayoutEffect(() => {
    const list = spilling.current;
    if (!list.length) return;
    spilling.current = [];
    const [mx, my] = mouth();
    list.forEach((g, i) => {
      const el = toyEl(g);
      if (!el) return;
      const [cx, cy] = toyCenter(g);
      const [snd, bounces] = LANDING[g] ?? ['block-clunk', 1];
      spill(el, mx - cx, my - cy, i * 70, bounces, (n) => sound.play(snd, { tier: n === 1 ? 1 : 0 }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toysOut]);

  function allAway() {
    announce(t('live.allAway'));
    closeBox();
    requestAnimationFrame(() => buttons.current.get('toybox')?.focus());
  }

  const tidyUp = () => {
    const [mx, my] = mouth();
    const out = [...toysOut];
    if (reducedMotion()) {
      setToysOut([]);
      allAway();
      return;
    }
    out.forEach((g, i) => {
      const el = toyEl(g);
      const [cx, cy] = toyCenter(g);
      if (el) putAway(el, mx - cx, my - cy, i * 120);
      sound.play('tidy-thunk', { delay: i * 120 + 380 }); // as each lands in the box, 120 ms apart
    });
    setTimeout(() => {
      setToysOut([]);
      allAway();
    }, 400 + out.length * 120);
  };

  // drag a spilled toy back into the box (the rim lights up)
  const overBox = (clientX: number, clientY: number) => {
    const r = layerOf('toybox')?.rect;
    const s = stageEl.current?.getBoundingClientRect();
    if (!r || !s) return false;
    const x = (clientX - s.left) / s.width, y = (clientY - s.top) / s.height;
    return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
  };
  const onToyDown = (o: HouseObject, e: React.PointerEvent<HTMLButtonElement>) => {
    if (!o.toy || e.button !== 0) return;
    drag.current = { id: o.group, x: e.clientX, y: e.clientY, moved: false, over: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onToyMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    const move = `translate(${dx}px, ${dy}px)`;
    const el = toyEl(d.id);
    if (el) el.style.transform = `${move} scale(1.05)`;
    e.currentTarget.style.transform = move;
    d.over = overBox(e.clientX, e.clientY);
    setDropHot(d.over);
  };
  const onToyUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    setDropHot(false);
    e.currentTarget.style.transform = '';
    if (!d?.moved) return;
    suppressClick.current = true;
    const el = toyEl(d.id);
    const from = `translate(${e.clientX - d.x}px, ${e.clientY - d.y}px)`;
    if (el) el.style.transform = '';
    if (d.over) {
      const [mx, my] = mouth();
      const [cx, cy] = toyCenter(d.id);
      sound.play('tidy-thunk', { delay: 300 });
      const finish = () => {
        const left = toysOut.filter((g) => g !== d.id);
        setToysOut(left);
        if (!left.length) allAway();
      };
      if (el && !reducedMotion()) putAway(el, mx - cx, my - cy, 0, from).finished.then(finish, finish);
      else finish();
    } else if (el && !reducedMotion()) {
      springBack(el, `${from} scale(1.05)`);
    }
  };

  // the engine rolls onto the bridge while the leave dialog asks; out through the door on Confirm
  function ride(url: string, from: HTMLElement | null) {
    const still = reducedMotion();
    cancelEngine.current();
    if (!still) {
      sound.play('train-chug-loop');
      cancelEngine.current = flipbook(ENGINE_RIDE.slice(0, ONTO_BRIDGE), easedTimes(ONTO_BRIDGE, 1200), setEngine, () => sound.stop('train-chug-loop'));
    }
    openLeave(
      url,
      'linkedin',
      from,
      () => {
        sound.play('train-toot');
        if (still) return;
        cancelEngine.current();
        sound.play('train-chug-loop');
        const rest = ENGINE_RIDE.slice(ONTO_BRIDGE - 1);
        cancelEngine.current = flipbook(rest, easedTimes(rest.length, 2200), setEngine, () => {
          sound.stop('train-chug-loop');
          setTimeout(() => setEngine('parked'), 4000); // back at the start when the visitor returns
        });
      },
      (went) => {
        if (went || still) return;
        cancelEngine.current();
        const back = [...ENGINE_RIDE.slice(0, ONTO_BRIDGE)].reverse().concat('parked');
        sound.play('train-chug-loop');
        cancelEngine.current = flipbook(back, easedTimes(back.length, 900), setEngine, () => sound.stop('train-chug-loop'));
      },
    );
  }

  // warm the frames the house will need, once it is idle
  useEffect(() => {
    const go = () => {
      for (const l of Object.values(layers)) if (l.group === 'toybox' || TOY_GROUPS.has(l.group)) preload(l.file, width);
    };
    const id = setTimeout(go, 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, width]);

  // Escape closes the panel and returns focus
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('dialog[open]')) return; // the leave dialog handles its own
      if (panel) {
        e.preventDefault();
        closePanel();
      } else if (settingsOpen) setSettingsOpen(false);
      else if (noteOpen) setNoteOpen(false);
    };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  }, [panel, settingsOpen, noteOpen, closePanel]);

  // roving tabindex: arrows move along the object list, Enter/Space open (native button)
  const onListKey = (e: ReactKeyboardEvent) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next = current;
    if (e.key in keys) next = (current + keys[e.key]! + objects.length) % objects.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = objects.length - 1;
    else return;
    e.preventDefault();
    setCurrent(next);
    buttons.current.get(objects[next]!.id)?.focus();
  };
  useEffect(() => {
    if (current >= objects.length) setCurrent(0);
  }, [objects.length, current]);

  // preload the states an object can show next
  const warm = (o: HouseObject) => {
    for (const [id, l] of Object.entries(layers)) if (l.group === o.group && !id.startsWith('mask__')) preload(l.file, width);
  };

  if (!ab) return <p className="house-missing">{data.name}</p>;

  const hotObject = dropHot ? (data.objects.find((o) => o.id === 'toybox') ?? null) : hot ? data.objects.find((o) => o.id === hot) : null;
  const hotLayer = hotObject ? (hotObject.mask ? layers[`mask__${hotObject.mask}`] : layerOf(hotObject.group)) : null;
  const outlineFile = hotObject?.mask ? hotLayer?.file : hotLayer?.cov;
  const hotAnchor = hotObject ? anchorOf(hotObject) : null;
  const [sw, sh] = [stage.width, stage.height];
  const toPx = (q: readonly Pt[]) => q.map(([x, y]) => [x * sw, y * sh] as Pt) as unknown as [Pt, Pt, Pt, Pt];
  const sign = toPx(ab.quads.wall_sign);
  const note = toPx(ab.quads.welcome_note);
  const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const SIGN_W = 640, SIGN_H = Math.max(80, (SIGN_W * dist(sign[0], sign[3])) / Math.max(1, dist(sign[0], sign[1])));
  const NOTE_W = 520, NOTE_H = Math.max(80, (NOTE_W * dist(note[0], note[3])) / Math.max(1, dist(note[0], note[1])));
  const noteScale = dist(note[0], note[1]) / NOTE_W;
  const firstSentence = data.aboutIntro.match(/^.*?[.!?](\s|$)/)?.[0]?.trim() ?? data.aboutIntro;
  const noteFits = noteScale * 17 >= 12; // under 12 px on screen: show a sentence and "Read the welcome note"
  const signScale = dist(sign[0], sign[1]) / SIGN_W;
  const signFits = signScale * 24 >= 14 && noteFits; // the role line at 14 px or more, and the note readable
  // the card hangs from the sign: centred on it, as wide as it or wider, never past the stage
  const cardW = Math.min(Math.max(dist(sign[0], sign[1]), 240), 300, sw - 24);
  const cardX = Math.min(Math.max(12, (sign[0][0] + sign[1][0]) / 2 - cardW / 2), sw - cardW - 12);
  // it grows up from just above the open toy box's lid, over the wall and the sign, never down
  // over the box (the lid opens up to there)
  const openW = Math.min(460, sw - 24);
  const BAR = artboard === 'phone' ? 128 : 72; // below the top bar (two rows on phones)
  const lidTop = layers['toybox__open']?.hit?.[1];
  const cardBottom = lidTop !== undefined ? lidTop * sh - 10 : Math.max(sign[2][1], sign[3][1]) + 160;
  const toyCount = toysOut.length;

  return (
    <div className={`house${panel ? ' has-panel' : ''}`} data-artboard={artboard} onClickCapture={() => sound.unlock()} onKeyDownCapture={() => sound.unlock()}>
      <a
        className="skip-link house-skip"
        href="#house-index"
        onClick={(e) => {
          e.preventDefault();
          opener.current = buttons.current.get('nameplate') ?? null;
          setPanel({ kind: 'index' });
        }}
      >
        {t('house.skipLink')}
      </a>

      {/* ---------- top bar (DOM over the art) ---------- */}
      <div className="house-topbar">
        <div className="house-left">
          <button
            type="button"
            className="btn btn-house btn-small"
            onClick={(e) => {
              opener.current = e.currentTarget;
              setPanel({ kind: 'index' });
            }}
          >
            {t('allSections')}
          </button>
        </div>
        <div className="house-right">
          {artboard === 'phone' ? (
            <div className="room-settings">
              <button type="button" className="btn btn-house btn-small" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(!settingsOpen)}>
                {t('roomSettings')}
              </button>
              {settingsOpen && (
                <div className="room-settings-menu">
                  <ThemeSwitch t={t} theme={theme} />
                </div>
              )}
            </div>
          ) : (
            <ThemeSwitch t={t} theme={theme} />
          )}
          <button type="button" className="btn btn-house btn-small" aria-pressed={muted} onClick={() => store.getState().setMuted(!muted)}>
            {muted ? t('sound.off') : t('sound.on')}
          </button>
        </div>
      </div>

      {/* ---------- the room ---------- */}
      <div className="house-backdrop" aria-hidden="true">
        <img src={`${base}/plate-${WIDTHS[artboard].at(-1)}.webp`} alt="" />
      </div>
      <div className="house-stage" ref={stageEl} style={{ left: stage.left, top: stage.top, width: sw, height: sh }}>
        <svg width="0" height="0" className="sr-only" aria-hidden="true" focusable="false">
          <filter id="pf-ring" x="-10%" y="-10%" width="120%" height="120%">
            <feMorphology in="SourceAlpha" operator="dilate" radius="2.5" result="grown" />
            <feFlood className="house-ring-color" result="color" />
            <feComposite in="color" in2="grown" operator="in" result="ring" />
            <feComposite in="ring" in2="SourceAlpha" operator="out" />
          </filter>
        </svg>
        <div className="house-art" aria-hidden="true" ref={art}>
          <Img file={`${base}/plate`} width={width} className="house-layer" rect={[0, 0, 1, 1]} z={0} onDone={artDone} />
          {drawn.map((l) => (
            <Img key={TOY_GROUPS.has(l.group) ? l.group : l.file} group={l.group} file={l.file} width={width} className={`house-layer${TOY_GROUPS.has(l.group) ? ' is-toy' : ''}`} rect={l.rect} z={l.z + 1} onDone={artDone} />
          ))}
          {hotLayer && outlineFile && <Img file={outlineFile} width={width} className="house-outline" rect={hotLayer.rect} z={500} />}
        </div>

        {/* wall sign and welcome note: real text, placed on the rendered boards. Where the boards are
            too small for the text to read (most screens: the role line projects to a few pixels),
            the text goes on a linen card hung from the sign instead (DESIGN.md, thirty-second rule;
            the same move as the loading sign, #43). */}
        {signFits ? (
          <div className="house-sign" style={{ width: SIGN_W, height: SIGN_H, transform: quadMatrix(SIGN_W, SIGN_H, sign) }}>
            <h1 className="house-sign-name" id="house-title" tabIndex={-1}>
              {data.name}
            </h1>
            <p className="house-sign-role">{data.roleLine}</p>
          </div>
        ) : null}
        {signFits && noteFits ? (
          <div className="house-note" style={{ width: NOTE_W, height: NOTE_H, transform: quadMatrix(NOTE_W, NOTE_H, note) }}>
            <p>{data.aboutIntro}</p>
          </div>
        ) : (
          <div className="house-sign-card" style={
              noteOpen
                ? // open: the whole About intro, wider, from under the top bar down; it covers the box
                  // only while it is open
                  { left: Math.min(Math.max(12, cardX + cardW / 2 - openW / 2), sw - openW - 12), top: BAR - stage.top, width: openW, maxHeight: `calc(100dvh - ${BAR + 16}px)` }
                : { left: cardX, bottom: sh - cardBottom, width: cardW, maxHeight: Math.max(160, cardBottom + stage.top - BAR) }
            }>
            {!signFits && (
              <>
                <h1 className="house-sign-name" id="house-title" tabIndex={-1}>
                  {data.name}
                </h1>
                <p className="house-sign-role">{data.roleLine}</p>
              </>
            )}
            <p className="house-sign-intro">
              {noteOpen ? data.aboutIntro : firstSentence}
              {!noteOpen && <span className="sr-only">{data.aboutIntro.slice(firstSentence.length)}</span>}
            </p>
            <button type="button" className="btn btn-secondary btn-small" aria-expanded={noteOpen} onClick={() => setNoteOpen(!noteOpen)}>
              {t('readNote')}
            </button>
          </div>
        )}

        {/* the clickable objects: one roving-tabindex list */}
        <ul className="house-objects" aria-label={t('allSections')} onKeyDown={onListKey}>
          {objects.map((o, i) => {
            const r = rectOf(o);
            if (!r) return null;
            return (
              <li key={o.id}>
                <button
                  ref={(el) => {
                    if (el) buttons.current.set(o.id, el);
                    else buttons.current.delete(o.id);
                  }}
                  type="button"
                  className={`house-object${o.mask ? ' is-part' : ''}`}
                  tabIndex={i === current ? 0 : -1}
                  aria-haspopup={o.action.kind === 'box' ? undefined : 'dialog'}
                  aria-expanded={o.action.kind === 'box' ? boxOpen : undefined}
                  style={{ ...hitArea(r, sw, sh), zIndex: stackOf(o) }}
                  onPointerEnter={() => {
                    setHot(o.id);
                    warm(o);
                    sound.hover(o.id);
                  }}
                  onPointerLeave={() => setHot((h) => (h === o.id ? null : h))}
                  onFocus={() => {
                    setCurrent(i);
                    setHot(o.id);
                    warm(o);
                    sound.hover(o.id);
                  }}
                  onBlur={() => setHot((h) => (h === o.id ? null : h))}
                  onPointerDown={(e) => onToyDown(o, e)}
                  onPointerMove={onToyMove}
                  onPointerUp={onToyUp}
                  onPointerCancel={onToyUp}
                  onClick={(e) => {
                    if (suppressClick.current) {
                      suppressClick.current = false;
                      return;
                    }
                    open(o, e.currentTarget);
                  }}
                >
                  <span className="sr-only">{o.label}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {hotObject && hotAnchor && (
          <div className="house-label" aria-hidden="true" style={{ left: hotAnchor[0] * sw, top: hotAnchor[1] * sh }}>
            {hotObject.label}
          </div>
        )}

        {boxOpen && toyCount > 0 && (
          <div className="house-tidy">
            <button type="button" className="btn btn-house btn-small" onClick={tidyUp}>
              {t('tidyUp')}
            </button>
          </div>
        )}
      </div>

      {panel && <PanelView panel={panel} data={data} t={t} onClose={closePanel} onChoose={(id) => {
        const obj = data.objects.find((o) => o.action.kind === 'section' && o.action.section === id);
        if (obj?.toy && !toysOut.includes(obj.group)) openBox(); // the box opens first if the toy is inside
        setPanel({ kind: 'section', section: id, by: obj?.id ?? 'index' });
      }} />}
    </div>
  );
}

function ThemeSwitch({ t, theme }: { t: (k: string) => string; theme: Mood }) {
  return (
    <div className="theme-switch house-theme" role="group" aria-label="Theme">
      {(['lamplit', 'daylight'] as const).map((m) => (
        <button key={m} type="button" className="seg" aria-pressed={theme === m} onClick={() => {
            if (theme !== m) sound.play('theme-chain-tick');
            store.getState().setTheme(m);
          }}>
          {t(`theme.${m}`)}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- panels
function PanelView({ panel, data, t, onClose, onChoose }: {
  panel: Panel;
  data: HouseData;
  t: (k: string) => string;
  onClose: () => void;
  onChoose: (section: string) => void;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const indexFirst = useRef<HTMLAnchorElement>(null);
  const sectionId = panel.kind === 'section' ? panel.section : null;
  const focusId = panel.kind === 'section' ? panel.focus : undefined;

  // The real prerendered section moves into the panel while it is open, then goes home.
  useLayoutEffect(() => {
    if (!sectionId || !slot.current) return;
    const node = document.getElementById(sectionId);
    if (!node) return;
    const home = document.createComment(`pf:${sectionId}`);
    node.before(home);
    slot.current.append(node);
    node.focus({ preventScroll: true });
    if (focusId) {
      const target = document.getElementById(focusId);
      if (target) {
        target.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
        target.dataset.highlight = 'true';
        setTimeout(() => delete target.dataset.highlight, 2400);
      }
    }
    return () => {
      home.replaceWith(node);
    };
  }, [sectionId, focusId]);

  useEffect(() => {
    if (panel.kind === 'index') indexFirst.current?.focus();
  }, [panel.kind]);

  const labelledBy = panel.kind === 'index' ? 'house-index-title' : `${sectionId}-title`;
  return (
    <div className="house-panel" role="dialog" aria-labelledby={labelledBy}>
      <div className="house-panel-bar">
        <button type="button" className="btn btn-secondary btn-small" onClick={onClose}>
          {t('backToRoom')}
        </button>
      </div>
      {panel.kind === 'index' ? (
        <div className="house-index" id="house-index">
          <h2 id="house-index-title" className="headline">
            {t('allSections')}
          </h2>
          <p className="house-index-about">{data.aboutIntro}</p>
          <nav aria-label={t('allSections')}>
            <ul>
              {data.sections.map((s, i) => (
                <li key={s.id}>
                  <a
                    ref={i === 0 ? indexFirst : undefined}
                    href={`#${s.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onChoose(s.id);
                    }}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      ) : (
        <div className="house-panel-body" ref={slot} />
      )}
    </div>
  );
}
