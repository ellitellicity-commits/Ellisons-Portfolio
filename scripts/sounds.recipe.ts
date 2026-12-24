// Every sound in the house (ASSETS.md, "Sound list"): where it comes from and what is done to it.
// scripts/build-sounds.ts reads this, builds public/audio/ and writes the sounds log for /credits.
// Sources live in art/sounds/src/<pack>/ (gitignored, like the texture sources); all are CC0 but the
// day's wind chime, which the owner chose (Pixabay Content License; terms in docs/licenses/).

export type Pack = 'kenney-impact-sounds' | 'kenney-interface-sounds' | 'kenney-rpg-audio' | 'kenney-casino-audio' | 'kenney-ui-audio' | 'oga-steam-whistle' | 'original-ambience' | 'pixabay-wind-chime' | 'freesound-pencil' | 'original-voice' | 'oga-flowerbed-fields' | 'original-arcade';

export const PACKS: Record<Pack, { name: string; url: string; author: string; license: string }> = {
  'kenney-impact-sounds': { name: 'Kenney Impact Sounds', url: 'https://kenney.nl/assets/impact-sounds', author: 'Kenney', license: 'CC0 1.0' },
  'kenney-interface-sounds': { name: 'Kenney Interface Sounds', url: 'https://kenney.nl/assets/interface-sounds', author: 'Kenney', license: 'CC0 1.0' },
  'kenney-rpg-audio': { name: 'Kenney RPG Audio', url: 'https://kenney.nl/assets/rpg-audio', author: 'Kenney', license: 'CC0 1.0' },
  'kenney-casino-audio': { name: 'Kenney Casino Audio', url: 'https://kenney.nl/assets/casino-audio', author: 'Kenney', license: 'CC0 1.0' },
  'kenney-ui-audio': { name: 'Kenney UI Audio', url: 'https://kenney.nl/assets/ui-audio', author: 'Kenney', license: 'CC0 1.0' },
  'oga-steam-whistle': { name: 'Steam whistle (OpenGameArt)', url: 'https://opengameart.org/content/steam-whistle', author: 'bart', license: 'CC0 1.0' },
  // synthesized for this site by scripts/synth-ambience.py (no recording: no CC0 owl on the allowed sources)
  'original-ambience': { name: 'Island ambience, made for this site', url: 'https://github.com/ellitellicity-commits/Portfolio-Forge/blob/main/scripts/synth-ambience.py', author: 'Portfolio Forge (synthesized)', license: 'CC0 (owner)' },
  // the owner's choice for the day's wind chimes (2026-12-14), mixed into ambience-day; terms checked
  // 2026-12-14 (docs/licenses/pixabay-wind-chime.txt): free use, changes allowed, no attribution
  // needed (credited anyway), never shipped on its own
  'pixabay-wind-chime': { name: 'Wind chime small', url: 'https://pixabay.com/sound-effects/film-special-effects-wind-chime-small-64660/', author: 'smand (Freesound), via Pixabay', license: 'Pixabay Content License' },
  'freesound-pencil': { name: 'PENCIL ON PAPER - 1 (Freesound)', url: 'https://freesound.org/people/SamuelGremaud/sounds/455253/', author: 'SamuelGremaud', license: 'CC0 1.0' },
  'oga-flowerbed-fields': { name: 'Flowerbed Fields [Loop] (OpenGameArt)', url: 'https://opengameart.org/content/flowerbed-fields-loop', author: 'Zane Little Music', license: 'CC0 1.0' },
  // an original tune, synthesized for this site by scripts/synth-powerup.py
  'original-arcade': { name: 'Arcade fanfare, made for this site', url: 'https://github.com/ellitellicity-commits/Portfolio-Forge/blob/main/scripts/synth-powerup.py', author: 'Portfolio Forge (synthesized)', license: 'CC0 (owner)' },
  // made-up syllables, synthesized for this site by scripts/synth-voice.py: no words, nobody's voice
  'original-voice': { name: 'Talking objects, made for this site', url: 'https://github.com/ellitellicity-commits/Portfolio-Forge/blob/main/scripts/synth-voice.py', author: 'Portfolio Forge (synthesized)', license: 'CC0 (owner)' },
};

/** One variant: a source file, trimmed to `dur` seconds from `start`, optionally re-pitched and filtered. */
export type Take = { pack: Pack; file: string; start?: number; dur: number; pitch?: number; lowpass?: number; highpass?: number };
export type Bus = 'ui' | 'mech' | 'collision' | 'ambience';
export type Sound = {
  name: string;
  bus: Bus;
  /** dB relative to its family's level (e.g. flasks quieter than blocks). */
  gain?: number;
  /** Random playback-rate spread at play time, e.g. 0.05 for plus or minus 5%. */
  spread?: number;
  loop?: boolean;
  /** A loop cut from one recording: its end is blended into its start over this many seconds. */
  blend?: number;
  /** Opus kbit/s, if not 32: a held clear tone needs more, or one of its overtones comes out far too loud. */
  kbps?: number;
  /** When it was added, if not with the first set. */
  added?: string;
  takes: Take[];
  /** Recordings mixed into a made loop (scripts/synth-ambience.py): each gets its own credits row. */
  mixedIn?: { pack: Pack; changes: string }[];
  /** Plain words for the log's "Changes made" column. */
  changes: string;
};

const imp = (file: string, dur: number, more: Partial<Take> = {}): Take => ({ pack: 'kenney-impact-sounds', file: `${file}.ogg`, dur, ...more });
const ifc = (file: string, dur: number, more: Partial<Take> = {}): Take => ({ pack: 'kenney-interface-sounds', file: `${file}.ogg`, dur, ...more });
const rpg = (file: string, dur: number, more: Partial<Take> = {}): Take => ({ pack: 'kenney-rpg-audio', file: `${file}.ogg`, dur, ...more });
const cas = (file: string, dur: number, more: Partial<Take> = {}): Take => ({ pack: 'kenney-casino-audio', file: `${file}.ogg`, dur, ...more });
const uia = (file: string, dur: number, more: Partial<Take> = {}): Take => ({ pack: 'kenney-ui-audio', file: `${file}.ogg`, dur, ...more });
const tiers = (soft: Take[], medium: Take[], hard: Take[]) => [...soft, ...medium, ...hard]; // 2 per tier

const TRIM = 'trimmed, faded out, mono, peaks at -3 dBFS, level matched in its family';

export const SOUNDS: Sound[] = [
  // ---------------------------------------------------------- hover, focus and tap (UI bus)
  { name: 'toybox-lid-rattle', bus: 'ui', takes: [imp('impactWood_light_000', 0.12), imp('impactWood_light_001', 0.12)], changes: TRIM },
  { name: 'nameplate-tick', bus: 'ui', gain: -4, takes: [imp('impactMetal_light_000', 0.06, { pitch: 1.25 }), imp('impactMetal_light_001', 0.06, { pitch: 1.25 })], changes: `${TRIM}, pitched up` },
  { name: 'block-clunk', bus: 'ui', spread: 0.05, takes: [0, 1, 2, 3].map((i) => imp(`impactWood_medium_00${i}`, 0.15)), changes: `${TRIM}; plus or minus 5% pitch at play time` },
  { name: 'flask-blup', bus: 'ui', gain: -3, spread: 0.08, takes: [1, 2, 3, 4].map((i) => ifc(`drop_00${i}`, 0.25)), changes: `${TRIM}; plus or minus 8% pitch at play time` },
  { name: 'controller-click', bus: 'ui', gain: -6, takes: [uia('click1', 0.09), uia('click2', 0.09), uia('click3', 0.09)], changes: TRIM },
  { name: 'mailbox-tap', bus: 'ui', takes: [imp('impactSoft_medium_000', 0.06), imp('impactSoft_medium_001', 0.06)], changes: TRIM },
  { name: 'prints-shuffle', bus: 'ui', gain: -2, takes: [cas('card-slide-1', 0.3), cas('card-slide-2', 0.3), cas('card-slide-3', 0.3)], changes: TRIM },
  { name: 'bridge-clickclack', bus: 'ui', takes: [imp('impactPlank_medium_000', 0.12), imp('impactPlank_medium_001', 0.12)], changes: TRIM },
  { name: 'folder-rustle', bus: 'ui', gain: -2, takes: [rpg('bookFlip1', 0.15), rpg('bookFlip2', 0.15), rpg('bookFlip3', 0.15)], changes: TRIM },
  { name: 'hero-folder-thump', bus: 'ui', takes: [rpg('bookPlace1', 0.15), rpg('bookPlace2', 0.15)], changes: TRIM },
  { name: 'trophy-tink', bus: 'ui', gain: -3, takes: [2, 3, 4].map((i) => imp(`impactMetal_light_00${i}`, 0.08, { pitch: 1.3 })), changes: `${TRIM}, pitched up` },
  { name: 'paper-rustle', bus: 'ui', gain: -5, takes: [cas('card-shove-1', 0.15), cas('card-shove-2', 0.15), cas('card-shove-3', 0.15)], changes: `${TRIM}, quieter than the photo shuffle` },
  { name: 'sticker-tk', bus: 'ui', gain: -4, takes: [ifc('tick_001', 0.06), ifc('tick_002', 0.06), ifc('tick_004', 0.06)], changes: TRIM },
  { name: 'laptop-tap', bus: 'ui', gain: -2, takes: [uia('mouseclick1', 0.08), uia('mouserelease1', 0.08)], changes: TRIM },
  { name: 'toggle-paper-tick', bus: 'ui', gain: -4, takes: [cas('card-place-1', 0.05)], changes: TRIM },
  { name: 'theme-chain-tick', bus: 'ui', gain: -4, takes: [rpg('metalClick', 0.06)], changes: TRIM },

  // ---------------------------------------------------------- mechanisms (separate files)
  { name: 'toybox-creak-open', bus: 'mech', takes: [rpg('creak1', 0.6)], changes: TRIM },
  { name: 'toybox-creak-close', bus: 'mech', takes: [rpg('creak2', 0.8, { pitch: 0.9 })], changes: `${TRIM}, slowed` },
  { name: 'toybox-close-thud', bus: 'mech', takes: [imp('impactSoft_heavy_000', 0.3)], changes: TRIM },
  { name: 'tidy-thunk', bus: 'mech', gain: -3, takes: [imp('impactWood_light_002', 0.1), imp('impactWood_light_003', 0.1), imp('impactWood_light_004', 0.1)], changes: TRIM },
  { name: 'mailbox-creak-open', bus: 'mech', takes: [rpg('creak3', 0.55)], changes: `${TRIM}, onset at 0 ms` },
  { name: 'letter-slide', bus: 'mech', takes: [cas('card-slide-4', 0.3)], changes: TRIM },
  { name: 'envelope-fold', bus: 'mech', takes: [cas('card-fan-1', 0.4)], changes: TRIM },
  { name: 'mailbox-creak-close', bus: 'mech', takes: [rpg('creak3', 0.35, { pitch: 1.1 })], changes: `${TRIM}, shortened and pitched up` },
  { name: 'flag-clack', bus: 'mech', takes: [imp('impactSoft_medium_002', 0.12)], changes: TRIM },
  {
    name: 'train-chug-loop', bus: 'mech', gain: -6, loop: true,
    takes: [0, 1, 2, 3].map((i) => imp(`footstep_wood_00${i}`, 0.25, { lowpass: 900 })),
    changes: 'four footsteps, low-passed and spaced into a one-second loop, mono, peaks at -3 dBFS',
  },
  { name: 'train-toot', bus: 'mech', gain: -4, takes: [{ pack: 'oga-steam-whistle', file: 'steamwhistle_0.wav', dur: 0.4, pitch: 1.3 }], changes: `${TRIM}, pitched up to a toy whistle` },
  { name: 'folder-lift', bus: 'mech', takes: [cas('card-slide-5', 0.4)], changes: TRIM },
  { name: 'sail-fwip', bus: 'mech', gain: -3, spread: 0.08, added: '2026-12-22', takes: [rpg('cloth1', 0.32, { pitch: 1.1 }), rpg('cloth3', 0.32, { pitch: 1.1 }), rpg('cloth4', 0.32, { pitch: 1.1 })], changes: `${TRIM}, pitched up` },
  { name: 'hero-folder-lift', bus: 'mech', takes: [rpg('bookOpen', 0.55)], changes: TRIM },
  { name: 'folder-drop', bus: 'mech', takes: [rpg('bookPlace3', 0.15)], changes: TRIM },
  { name: 'gallery-fanout', bus: 'mech', takes: [cas('card-fan-2', 0.3)], changes: TRIM },
  // the main menu on the loading screen's TV (owner, 2026-12-23, #125; src/plain/tv.ts): its music, and "Let's go!"
  { name: 'intro-music', bus: 'ambience', gain: 3, kbps: 48, loop: true, added: '2026-12-23', takes: [{ pack: 'oga-flowerbed-fields', file: 'flowerbed-fields-loop.wav', dur: 52.9655 }], changes: 'one full pass of its two (32 bars), mono, level matched; a seamless loop' },
  { name: 'intro-powerup', bus: 'mech', gain: 2, kbps: 64, added: '2026-12-23', takes: [{ pack: 'original-arcade', file: 'intro-powerup.wav', dur: 5.1 }], changes: 'an original fanfare, synthesized (scripts/synth-powerup.py); mono, level matched' },
  // the pencil that writes the photo stories (owner, 2026-12-22, #94): heard only while it moves (audio.ts, pen)
  { name: 'pencil-writing', bus: 'mech', gain: -5, loop: true, blend: 0.25, added: '2026-12-22', takes: [{ pack: 'freesound-pencil', file: 'pencil-on-paper-1.mp3', start: 2.4, dur: 6, highpass: 450, lowpass: 9500 }], changes: 'six seconds of it, mono, rumble under 450 Hz and hiss over 9.5 kHz cut, end blended into start for a seamless loop, level matched' },
  // the island's ambience (owner, 2026-12-12): loops, outside in full and faintly in the room
  { name: 'ambience-night', bus: 'ambience', loop: true, takes: [{ pack: 'original-ambience', file: 'ambience-night.wav', dur: 30 }], changes: 'synthesized: crickets, two owls, a low night wind; a seamless 30 s loop' },
  { name: 'ambience-day', bus: 'ambience', loop: true, takes: [{ pack: 'original-ambience', file: 'ambience-day.wav', dur: 30 }], changes: 'synthesized: birdsong and a soft breeze, with a recorded wind chime mixed in; a seamless 30 s loop', mixedIn: [{ pack: 'pixabay-wind-chime', changes: 'mixed into ambience-day: mono, rumble under 500 Hz cut, peaks limited, faded in and out' }] },
  // the 3D room's curtains along their rod (owner, 2026-12-22, #101)
  { name: 'curtain-draw', bus: 'mech', gain: -3, added: '2026-12-22', takes: [rpg('clothBelt2', 0.86, { pitch: 0.86 })], changes: `${TRIM}, pitched down` },
  // the front door (owner, 2026-12-12: going outside)
  { name: 'door-open', bus: 'mech', gain: -3, takes: [rpg('doorOpen_1', 0.9)], changes: TRIM },
  { name: 'door-close', bus: 'mech', gain: -3, takes: [rpg('doorClose_1', 0.7)], changes: TRIM },

  // the talking objects (owner, 2026-12-22, #100): one syllable at a time, each speaker at its own pitch (voice.ts)
  // PomodoroCritter's critter falls off its block, and climbs back (owner, 2026-12-23, #125; critter.ts, block-intro.ts)
  { name: 'critter-wail', bus: 'mech', kbps: 48, gain: -2, added: '2026-12-23', takes: [{ pack: 'original-voice', file: 'critter-wail.wav', dur: 1.3 }], changes: 'synthesized (scripts/synth-critter.py): a small held scream; mono, level matched' },
  { name: 'critter-climb', bus: 'mech', kbps: 48, gain: -3, added: '2026-12-23', takes: [{ pack: 'original-voice', file: 'critter-climb.wav', dur: 2.95 }], changes: 'synthesized (scripts/synth-critter.py): little huffs, a slip and a ta-da, in time with its climb; mono, level matched' },
  { name: 'voice', bus: 'mech', gain: -5, spread: 0.05, added: '2026-12-22', takes: [1, 2, 3, 4, 5, 6, 7, 8].map((i): Take => ({ pack: 'original-voice', file: `syllable-${i}.wav`, dur: 0.13, lowpass: 5200 })), changes: 'synthesized; softened, faded out, mono, level matched' },

  // the laptop's plant game (#97): what it is given borrows the toys' own sounds, but for these
  { name: 'plant-song', bus: 'mech', gain: -3, added: '2026-12-22', takes: [ifc('pluck_001', 0.3, { pitch: 1.12 }), ifc('pluck_002', 0.3, { pitch: 1.12 })], changes: `${TRIM}, pitched up` },
  { name: 'plant-joke', bus: 'mech', gain: -4, added: '2026-12-22', takes: [ifc('question_003', 0.35), ifc('question_004', 0.35)], changes: TRIM },
  { name: 'plant-grow', bus: 'mech', gain: -5, added: '2026-12-22', takes: [ifc('confirmation_001', 0.4)], changes: TRIM },
  { name: 'plant-droop', bus: 'mech', gain: -5, added: '2026-12-22', takes: [ifc('error_006', 0.35, { pitch: 0.85, lowpass: 3000 })], changes: `${TRIM}, pitched down, softened` },
  { name: 'plant-bloom', bus: 'mech', gain: -3, added: '2026-12-22', takes: [ifc('confirmation_002', 0.7)], changes: TRIM },

  // ---------------------------------------------------------- collisions (soft, medium, hard; 2 each)
  { name: 'wood-knock', bus: 'collision', takes: tiers([imp('impactWood_light_000', 0.2, { lowpass: 3000 }), imp('impactWood_light_001', 0.2, { lowpass: 3000 })], [imp('impactWood_medium_000', 0.25), imp('impactWood_medium_001', 0.25)], [imp('impactWood_heavy_000', 0.3), imp('impactWood_heavy_001', 0.3)]), changes: TRIM },
  { name: 'wood-thud', bus: 'collision', gain: -4, takes: tiers([imp('footstep_carpet_000', 0.2), imp('footstep_carpet_001', 0.2)], [imp('impactSoft_medium_003', 0.25), imp('impactSoft_medium_004', 0.25)], [imp('impactSoft_heavy_001', 0.3), imp('impactSoft_heavy_002', 0.3)]), changes: TRIM },
  { name: 'box-knock', bus: 'collision', gain: -1, takes: tiers([imp('impactPlank_medium_002', 0.2, { lowpass: 2500 }), imp('impactPlank_medium_003', 0.2, { lowpass: 2500 })], [imp('impactPlank_medium_000', 0.25), imp('impactPlank_medium_004', 0.25)], [imp('impactWood_heavy_002', 0.3), imp('impactWood_heavy_003', 0.3)]), changes: TRIM },
  { name: 'plastic-clack', bus: 'collision', gain: -3, takes: tiers([imp('impactPlate_light_000', 0.15), imp('impactPlate_light_001', 0.15)], [imp('impactPlate_medium_000', 0.2), imp('impactPlate_medium_001', 0.2)], [imp('impactPlate_heavy_000', 0.25), imp('impactPlate_heavy_001', 0.25)]), changes: TRIM },
  { name: 'brick-tick', bus: 'collision', gain: -9, takes: tiers([imp('impactGeneric_light_000', 0.1, { pitch: 1.3 }), imp('impactGeneric_light_001', 0.1, { pitch: 1.3 })], [imp('impactGeneric_light_002', 0.12), imp('impactGeneric_light_003', 0.12)], [imp('impactGeneric_light_004', 0.15), imp('impactPlate_light_002', 0.15)]), changes: TRIM },
  { name: 'paper-slap', bus: 'collision', gain: -10, takes: tiers([cas('card-place-2', 0.15), cas('card-place-3', 0.15)], [cas('card-place-4', 0.2), cas('card-shove-4', 0.2)], [cas('card-slide-6', 0.25), cas('card-slide-7', 0.25)]), changes: TRIM },
  { name: 'yarn-thump', bus: 'collision', gain: -16, takes: tiers([imp('footstep_carpet_002', 0.15, { lowpass: 1200 }), imp('footstep_carpet_003', 0.15, { lowpass: 1200 })], [imp('footstep_carpet_004', 0.2, { lowpass: 1200 }), imp('footstep_grass_000', 0.2, { lowpass: 1200 })], [imp('footstep_grass_001', 0.25, { lowpass: 1200 }), imp('footstep_grass_002', 0.25, { lowpass: 1200 })]), changes: `${TRIM}, low-passed` },
  { name: 'pile-clatter', bus: 'collision', gain: -3, takes: [cas('dice-throw-1', 0.5), cas('dice-throw-2', 0.5), cas('dice-throw-3', 0.5)], changes: TRIM },
];
