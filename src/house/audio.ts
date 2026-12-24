// The house's Web Audio engine (Step 3 checkpoint 6, #41; ASSETS.md, "Sound list"). Loaded only
// after the first click inside the house (sound.unlock), so nothing is fetched or played before.
// Three buses: UI (hover, focus, tap; throttled), mechanisms (synced to the animations) and
// collisions (2D landings now, 3D physics later). Mute stops loops at once.
import soundMap from '../generated/sound-map.json';
import { store } from '../state/store';

type SpriteEntry = { bus: Bus; spread?: number; takes: [number, number][] };
type FileEntry = { bus: Bus; spread?: number; loop?: boolean; files: string[] };
type Bus = 'ui' | 'mech' | 'collision' | 'ambience';
const map = soundMap as unknown as { sprite: Record<string, SpriteEntry>; files: Record<string, FileEntry> };

export type PlayOptions = { tier?: 0 | 1 | 2; delay?: number; /** with the sound before it (laptop + sticker) */ paired?: boolean; /** played this much higher or lower (the talking objects) */ rate?: number };

/** Which sound each object makes on hover, focus and tap. */
export function hoverSound(id: string): string[] {
  if (id === 'toybox') return ['toybox-lid-rattle'];
  if (id === 'nameplate') return ['nameplate-tick'];
  if (id.startsWith('block_')) return ['block-clunk'];
  if (id.startsWith('flask_')) return ['flask-blup'];
  if (id === 'controller') return ['controller-click'];
  if (id === 'mailbox') return ['mailbox-tap'];
  if (id === 'photo_prints') return ['prints-shuffle'];
  if (id === 'bridge') return ['bridge-clickclack'];
  if (id === 'folder_00_runonrise') return ['hero-folder-thump'];
  if (id === 'folder_box' || id === 'door_folder' || id.startsWith('folder_')) return ['folder-rustle'];
  if (id.startsWith('trophy') || id === 'photo_frame') return ['trophy-tink'];
  if (id === 'desk' || id.startsWith('papers_')) return ['paper-rustle'];
  if (id.startsWith('sticker_')) return ['sticker-tk'];
  if (id === 'desk_laptop') return ['laptop-tap', 'sticker-tk'];
  return [];
}

export function createEngine() {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  const ext = new Audio().canPlayType('audio/webm; codecs="opus"') ? 'webm' : 'm4a';
  const master = ctx.createGain();
  master.connect(ctx.destination);
  const buses: Record<Bus, GainNode> = { ui: ctx.createGain(), mech: ctx.createGain(), collision: ctx.createGain(), ambience: ctx.createGain() };
  buses.ui.gain.value = 0.8;
  buses.collision.gain.value = 0.9;
  for (const b of Object.values(buses)) b.connect(master);

  const buffers = new Map<string, Promise<AudioBuffer | null>>();
  const load = (file: string) => {
    let p = buffers.get(file);
    if (!p) {
      p = fetch(`/audio/${file}.${ext}`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((b) => ctx.decodeAudioData(b))
        .catch(() => null); // a missing sound never breaks the house
      buffers.set(file, p);
    }
    return p;
  };
  load('sprite');
  for (const n of ['toybox-creak-open', 'toybox-creak-close', 'toybox-close-thud']) for (const f of map.files[n]?.files ?? []) load(f);

  const last = new Map<string, number>(); // last variant played, to avoid repeats
  let lastUi = 0;
  const lastByName = new Map<string, number>();
  const loops = new Map<string, AudioBufferSourceNode>();

  const pick = (n: number, name: string, tier?: number) => {
    if (tier !== undefined && n === 6) {
      const i = tier * 2 + (last.get(name) === tier * 2 ? 1 : 0);
      last.set(name, i);
      return i;
    }
    let i = Math.floor(Math.random() * n);
    if (n > 1 && i === last.get(name)) i = (i + 1) % n;
    last.set(name, i);
    return i;
  };

  function play(name: string, opts: PlayOptions = {}) {
    if (ctx.state === 'suspended') void ctx.resume();
    const now = performance.now();
    const s = map.sprite[name];
    const f = map.files[name];
    const bus = s?.bus ?? f?.bus;
    if (!bus) return;
    if (bus === 'ui' && !opts.paired) {
      // throttled: one UI sound per 60 ms, the same one at most every 150 ms
      if (now - lastUi < 60 || now - (lastByName.get(name) ?? 0) < 150) return;
      lastUi = now;
    }
    lastByName.set(name, now);
    const spread = s?.spread ?? f?.spread ?? 0;
    const rate = (opts.rate ?? 1) * (1 + (Math.random() * 2 - 1) * spread);
    const when = ctx.currentTime + (opts.delay ?? 0) / 1000;

    if (s) {
      const [start, dur] = s.takes[pick(s.takes.length, name, opts.tier)]!;
      void load('sprite').then((buf) => {
        if (!buf || store.getState().muted) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate;
        src.connect(buses[bus]);
        src.start(Math.max(when, ctx.currentTime), start, dur);
      });
    } else if (f) {
      if (f.loop && loops.has(name)) return;
      const file = f.files[pick(f.files.length, name)]!;
      void load(file).then((buf) => {
        if (!buf || store.getState().muted) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate;
        src.loop = Boolean(f.loop);
        src.connect(buses[bus]);
        src.start(Math.max(when, ctx.currentTime));
        if (f.loop) {
          loops.get(name)?.stop();
          loops.set(name, src);
        }
      });
    }
  }

  function stop(name: string) {
    const src = loops.get(name);
    if (!src) return;
    loops.delete(name);
    try {
      src.stop();
    } catch {
      /* already stopped */
    }
  }

  // The pencil that writes the photo stories (owner, 2026-12-22, #94): one long recording, let through
  // only while the pen moves, a stroke of `ms` at a time, each a little louder or softer, faster or slower.
  let nib: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  let penUntil = 0;
  function pen(ms: number) {
    penUntil = ms > 0 ? performance.now() + ms : 0;
    if (ms <= 0 && nib) {
      nib.gain.gain.cancelScheduledValues(ctx.currentTime);
      nib.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      nib.src.stop(ctx.currentTime + 0.3);
      nib = null;
    }
    if (ms > 0 && ctx.state === 'suspended') void ctx.resume();
    void load('pencil-writing').then((buf) => {
      const left = (penUntil - performance.now()) / 1000;
      if (!buf || left <= 0 || store.getState().muted) return;
      if (!nib) {
        nib = { src: ctx.createBufferSource(), gain: ctx.createGain() };
        nib.src.buffer = buf;
        nib.src.loop = true;
        nib.gain.gain.value = 0;
        nib.src.connect(nib.gain).connect(buses.mech);
        nib.src.start(0, Math.random() * buf.duration);
      }
      const t = ctx.currentTime, g = nib.gain.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(0.65 + Math.random() * 0.35, t, 0.012);
      g.setTargetAtTime(0, t + left, 0.03);
      nib.src.playbackRate.setTargetAtTime(0.92 + Math.random() * 0.16, t, 0.03);
    });
  }

  // The island's ambience (owner, 2026-12-12): one loop at a time with its own level, faded in and
  // out, crossfaded between day and night; mute fades it out, unmute brings it back.
  let amb: { name: string; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  let want: { name: string | null; level: number } = { name: null, level: 0 };
  const fadeOut = (a: NonNullable<typeof amb>) => {
    a.gain.gain.cancelScheduledValues(ctx.currentTime);
    a.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    a.src.stop(ctx.currentTime + 1.5);
  };
  function applyAmbience() {
    const { name, level } = want;
    if (!name || level <= 0 || store.getState().muted) {
      if (amb) fadeOut(amb);
      amb = null;
      return;
    }
    if (amb?.name === name) {
      amb.gain.gain.cancelScheduledValues(ctx.currentTime);
      amb.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.35);
      return;
    }
    if (amb) fadeOut(amb);
    amb = null;
    if (ctx.state === 'suspended') void ctx.resume();
    void load(map.files[name]?.files[0] ?? name).then((buf) => {
      if (!buf || want.name !== name || amb || store.getState().muted) return;
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      src.loop = true;
      gain.gain.value = 0;
      src.connect(gain).connect(buses.ambience);
      src.start();
      gain.gain.setTargetAtTime(want.level, ctx.currentTime, 0.5);
      amb = { name, src, gain };
    });
  }

  store.subscribe((s, prev) => {
    if (s.muted && !prev.muted) {
      for (const n of [...loops.keys()]) stop(n);
      pen(0);
    }
    if (s.muted !== prev.muted) applyAmbience();
  });

  return {
    play,
    stop,
    ready: (names: string[]) => names.forEach((n) => map.files[n]?.files.forEach(load)),
    pen,
    ambience(name: string | null, level: number) {
      want = { name, level };
      applyAmbience();
    },
    hover(objectId: string) {
      hoverSound(objectId).forEach((n, i) => play(n, { paired: i > 0 }));
    },
  };
}
