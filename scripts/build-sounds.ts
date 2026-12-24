/**
 * Builds every sound in the house from scripts/sounds.recipe.ts (ASSETS.md, "Sound list"; #41).
 *   - hover, focus, tap and collision sounds: one sprite, public/audio/sprite.webm (Opus) + .m4a (AAC)
 *   - mechanisms: separate files, public/audio/<name>[-n].webm + .m4a
 *   - src/generated/sound-map.json: where each variant sits, its bus, spread and loop
 *   - content/sound-credits.ts: the sounds log rows for /credits (every sound, CC0 included)
 * Each take: leading silence removed, trimmed, faded out, mono 44.1 kHz, level matched to its
 * bus's target (plus the sound's own gain and collision tier), and never peaking above -3 dBFS.
 * Needs ffmpeg with libopus. Sources: art/sounds/src/<pack>/ (gitignored; CC0 but the day's wind
 * chime, Pixabay Content License, docs/licenses/).
 *
 *   npx tsx scripts/build-sounds.ts
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PACKS, SOUNDS, type Bus, type Take } from './sounds.recipe';

const SRC = 'art/sounds/src';
const OUT = 'public/audio';
const RATE = 44100;
const GAP = 0.05; // silence between sprite entries
const PEAK = -4.5; // dBFS ceiling before encoding (AAC overshoots by up to 1.4 dB; at most -3 dBFS after)
const TARGET: Record<Bus, number> = { ui: -22, mech: -20, collision: -21, ambience: -24 }; // mean level, dBFS
const TIER = [-8, -8, -4, -4, 0, 0]; // collision takes come soft, soft, medium, medium, hard, hard
const ADDED = '2026-12-05';
const MIXED_ADDED = '2026-12-14'; // the day's recorded wind chime (owner)

const tmp = mkdtempSync(join(tmpdir(), 'pf-sounds-'));
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (/\.(webm|m4a)$/.test(f)) rmSync(join(OUT, f));

const ff = (args: string[]) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
function levels(file: string): { mean: number; peak: number } {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const err = r.stderr ?? '';
  return {
    mean: Number(/mean_volume: (-?[\d.]+) dB/.exec(err)?.[1] ?? -99),
    peak: Number(/max_volume: (-?[\d.]+) dB/.exec(err)?.[1] ?? -99),
  };
}
const duration = (file: string) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());

/** One take, cut and shaped, as a mono 44.1 kHz WAV (before levelling). */
function cut(t: Take, out: string) {
  const pitch = t.pitch ?? 1;
  const fade = Math.min(0.06, t.dur * 0.35);
  const af = [
    'aformat=channel_layouts=mono',
    'silenceremove=start_periods=1:start_threshold=-50dB',
    `atrim=start=${t.start ?? 0}:duration=${(t.dur * pitch).toFixed(4)}`,
    'asetpts=PTS-STARTPTS',
    ...(pitch !== 1 ? [`asetrate=${Math.round(RATE * pitch)}`] : []),
    `aresample=${RATE}`,
    ...(t.highpass ? [`highpass=f=${t.highpass}`, `highpass=f=${t.highpass}`] : []),
    ...(t.lowpass ? [`lowpass=f=${t.lowpass}`] : []),
    `afade=t=in:d=0.003`,
    `afade=t=out:st=${Math.max(0, t.dur - fade).toFixed(4)}:d=${fade.toFixed(4)}`,
  ].join(',');
  ff(['-i', join(SRC, t.pack, t.file), '-af', af, '-ac', '1', '-ar', String(RATE), '-c:a', 'pcm_s16le', out]);
}

/** Level a cut take: mean to the target, peak capped at -3 dBFS. */
function level(inp: string, out: string, targetMean: number) {
  const { mean, peak } = levels(inp);
  const gain = Math.min(targetMean - mean, PEAK - peak);
  ff(['-i', inp, '-af', `volume=${gain.toFixed(2)}dB`, '-c:a', 'pcm_s16le', out]);
}

function encode(wav: string, base: string, kbps = 32) {
  ff(['-i', wav, '-c:a', 'libopus', '-b:a', `${kbps}k`, '-application', 'audio', join(OUT, `${base}.webm`)]);
  ff(['-i', wav, '-c:a', 'aac', '-b:a', `${kbps + 16}k`, '-movflags', '+faststart', join(OUT, `${base}.m4a`)]);
}

type SpriteEntry = { bus: Bus; spread?: number; takes: [number, number][] };
type FileEntry = { bus: Bus; spread?: number; loop?: boolean; files: string[] };
const sprite: Record<string, SpriteEntry> = {};
const files: Record<string, FileEntry> = {};
const spriteParts: string[] = [];
let at = 0;
const silence = join(tmp, 'gap.wav');
ff(['-f', 'lavfi', '-i', `anullsrc=r=${RATE}:cl=mono`, '-t', String(GAP), '-c:a', 'pcm_s16le', silence]);

const credits: { name: string; files: string; sourceUrl: string; license: string; author: string; changes: string; added: string }[] = [];

for (const s of SOUNDS) {
  const packs = new Set(s.takes.map((t) => t.pack));
  if (packs.size !== 1) throw new Error(`${s.name}: takes from more than one pack`);
  const pack = PACKS[[...packs][0]!];
  if (s.bus === 'ambience') {
    // a seamless loop made whole (scripts/synth-ambience.py): levelled as it is, never cut or faded
    const t = s.takes[0]!;
    const lev = join(tmp, `${s.name}.wav`);
    level(join(SRC, t.pack, t.file), lev, TARGET.ambience + (s.gain ?? 0));
    encode(lev, s.name, s.kbps);
    files[s.name] = { bus: s.bus, loop: true, files: [s.name] };
    credits.push({ name: s.name, files: `${s.name}.webm (and .m4a)`, sourceUrl: pack.url, license: pack.license, author: pack.author, changes: s.changes, added: s.added ?? ADDED });
    for (const m of s.mixedIn ?? []) {
      const mp = PACKS[m.pack];
      credits.push({ name: `${s.name}: ${mp.name.toLowerCase()}`, files: `${s.name}.webm (and .m4a)`, sourceUrl: mp.url, license: mp.license, author: mp.author, changes: m.changes, added: MIXED_ADDED });
    }
    console.log('sound', s.name, 'loop');
    continue;
  }
  if (s.blend) {
    // a seamless loop out of one recording: a little more than it needs, the extra blended into its start
    const t = s.takes[0]!, b = s.blend;
    const raw = join(tmp, `${s.name}-raw.wav`), loop = join(tmp, `${s.name}-loop.wav`), lev = join(tmp, `${s.name}.wav`);
    cut({ ...t, start: (t.start ?? 0) - 0.1, dur: t.dur + b + 0.2 }, raw); // (its own fades fall outside the loop)
    ff(['-i', raw, '-filter_complex', `[0]asplit[x][y];[x]atrim=${0.1 + b}:${0.1 + t.dur + b},asetpts=PTS-STARTPTS[body];[y]atrim=0.1:${0.1 + b},asetpts=PTS-STARTPTS[head];[body][head]acrossfade=d=${b}:c1=qsin:c2=qsin[out]`, '-map', '[out]', '-c:a', 'pcm_s16le', loop]);
    level(loop, lev, TARGET[s.bus] + (s.gain ?? 0));
    encode(lev, s.name);
    files[s.name] = { bus: s.bus, loop: true, files: [s.name] };
    credits.push({ name: s.name, files: `${s.name}.webm (and .m4a)`, sourceUrl: pack.url, license: pack.license, author: pack.author, changes: s.changes, added: s.added ?? ADDED });
    console.log('sound', s.name, 'loop');
    continue;
  }
  const levelled = s.takes.map((t, i) => {
    const raw = join(tmp, `${s.name}-${i}-raw.wav`);
    const lev = join(tmp, `${s.name}-${i}.wav`);
    cut(t, raw);
    const tier = s.bus === 'collision' && s.takes.length === 6 ? TIER[i]! : 0;
    level(raw, lev, TARGET[s.bus] + (s.gain ?? 0) + tier);
    return lev;
  });

  let fileList: string;
  if (s.bus === 'mech') {
    if (s.loop) {
      // the chug: the takes spaced evenly into a one-second loop
      const step = 1 / s.takes.length;
      const inputs = levelled.flatMap((f) => ['-i', f]);
      const delays = levelled.map((_, i) => `[${i}]adelay=${Math.round(i * step * 1000)}|${Math.round(i * step * 1000)},apad=whole_dur=1[a${i}]`).join(';');
      const mix = `${delays};${levelled.map((_, i) => `[a${i}]`).join('')}amix=inputs=${levelled.length}:normalize=0,atrim=duration=1[out]`;
      const loopWav = join(tmp, `${s.name}.wav`);
      ff([...inputs, '-filter_complex', mix, '-map', '[out]', '-ac', '1', '-ar', String(RATE), '-c:a', 'pcm_s16le', loopWav]);
      encode(loopWav, s.name);
      files[s.name] = { bus: s.bus, loop: true, files: [s.name] };
    } else {
      const names = levelled.map((f, i) => (levelled.length === 1 ? s.name : `${s.name}-${i + 1}`));
      levelled.forEach((f, i) => encode(f, names[i]!, s.kbps));
      files[s.name] = { bus: s.bus, spread: s.spread, files: names };
    }
    fileList = files[s.name]!.files.map((n) => `${n}.webm`).join(', ') + ' (and .m4a)';
  } else {
    const takes: [number, number][] = [];
    for (const f of levelled) {
      const d = duration(f);
      takes.push([Number(at.toFixed(4)), Number(d.toFixed(4))]);
      spriteParts.push(f, silence);
      at += d + GAP;
    }
    sprite[s.name] = { bus: s.bus, spread: s.spread, takes };
    fileList = `sprite.webm#${s.name}-1..${takes.length} (and sprite.m4a)`;
  }
  const srcFiles = [...new Set(s.takes.map((t) => t.file.replace(/\.(ogg|wav)$/, '')))].join(', ');
  credits.push({ name: s.name, files: fileList, sourceUrl: pack.url, license: pack.license, author: pack.author, changes: `from ${pack.name}: ${srcFiles}; ${s.changes}`, added: s.added ?? ADDED });
  console.log('sound', s.name, s.takes.length);
}

// the sprite: every UI and collision take, end to end
const list = join(tmp, 'sprite.txt');
writeFileSync(list, spriteParts.map((f) => `file '${f}'`).join('\n'));
const spriteWav = join(tmp, 'sprite.wav');
ff(['-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'pcm_s16le', spriteWav]);
encode(spriteWav, 'sprite');

mkdirSync('src/generated', { recursive: true });
writeFileSync('src/generated/sound-map.json', JSON.stringify({ generated_by: 'scripts/build-sounds.ts', sprite, files }) + '\n');
writeFileSync(
  'content/sound-credits.ts',
  `// Generated by scripts/build-sounds.ts from scripts/sounds.recipe.ts: the sounds log (ASSETS.md,
// "Sounds log"). Every sound is logged, CC0 included. Do not edit by hand; edit the recipe.
import type { CreditRow } from '../src/content/types';

export const soundCredits: CreditRow[] = ${JSON.stringify(credits, null, 2)};
`,
);

const kb = (f: string) => (statSync(join(OUT, f)).size / 1024).toFixed(1);
const total = readdirSync(OUT).filter((f) => f.endsWith('.webm')).reduce((n, f) => n + statSync(join(OUT, f)).size, 0) / 1024;
console.log(`sprite: ${at.toFixed(1)} s, ${kb('sprite.webm')} KB webm, ${kb('sprite.m4a')} KB m4a; all Opus files ${total.toFixed(1)} KB`);
rmSync(tmp, { recursive: true, force: true });
