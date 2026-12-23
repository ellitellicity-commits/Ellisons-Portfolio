// Planty Foods, the plant game on the laptop's screen (#97; Step 5, object 13). Optional: its pixel cover plays by itself
// beside the typing, the same size, until Play is pressed; then the game takes the screen, and keeps it, in full bloom
// too, until the visitor leaves it: back to the cover (owner, 2026-12-23). The best times keep a column of their own at its right (owner, 2026-12-23). Every picture is rendered from Blender
// (art/scripts/build_plant_game.py). What it wants is always written out too, and every sound has its change on screen.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { DROOP_MS, FACES, HAPPY, METHODS, SCORES, SPIN_MS, TREAT_MS, faceAt, give, happiness, keepScore, lookOf, newRound, readScores, seconds, type Method, type Round } from './plant-game';
import { sound } from './sound';
import './plant-game.css';

const SOUND: Record<Method, string> = { milk: 'flask-blup', song: 'plant-song', coffee: 'flask-blup', story: 'paper-rustle', sunglasses: 'plastic-clack', joke: 'plant-joke', scarf: 'yarn-thump' };
const STAGES = [0, 1, 2, 3, 4, 5];
const src = (name: string, ext: string) => `/art/game/${name}.${ext}?v=${__GAME_V__}`;

function Pic({ name, className }: { name: string; className?: string }) {
  return (
    <picture>
      <source type="image/avif" srcSet={src(name, 'avif')} />
      <img src={src(name, 'webp')} alt="" className={className} draggable={false} decoding="async" />
    </picture>
  );
}

/** Every picture of the round in the browser's cache, so none is missing while the clock runs (4 s at most). */
let ready: Promise<unknown> | null = null;
function fetchAll() {
  ready ??= Promise.race([
    Promise.all(
      ['meadow', 'pot', ...METHODS, ...STAGES.map((i) => `plant_${i}`), 'wear_sunglasses', 'wear_scarf', ...Object.entries(FACES).flatMap(([at, looks]) => looks.map((l) => `face_${at}_${l}`))].map((name) => {
        const img = new Image();
        img.src = src(name, 'avif');
        return img.decode().catch(() => undefined); // (no AVIF here: the page takes the WebP)
      }),
    ),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
  return ready;
}

/** Its faces at one place, stacked in the plant's own frame; one of them shows. */
const Face = ({ at, look }: { at: string; look: string }) => (
  <>
    {FACES[at]!.map((l) => (
      <div key={l} className="pg-face" data-look={l} data-on={l === look || undefined}><Pic name={`face_${at}_${l}`} /></div>
    ))}
  </>
);

function Bar({ name, value, kind }: { name: string; value: number; kind: string }) {
  const v = Math.round(value);
  return (
    <div className="pg-bar" data-kind={kind} data-low={v < HAPPY.sulks || undefined} role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}>
      <span>{name}</span>
      <b>{v}</b>
      <i><i style={{ width: `${v}%` }} /></i>
    </div>
  );
}

/** The cover, playing by itself: five things hop over to the plant, one after the other, and it grows. Under reduced
 *  motion it stands in full bloom (plant-game.css). */
const DEMO = ['milk', 'song', 'coffee', 'scarf', 'sunglasses'];
function Demo() {
  return (
    <div className="pg-demo" aria-hidden="true">
      <img className="pg-field" src={src('cover_field', 'webp')} alt="" draggable={false} />
      <div className="pg-toy">
        <i className="pg-sprout" style={{ backgroundImage: `url(${src('cover_plant', 'webp')})` }} />
        {DEMO.map((m, i) => (
          <i key={m} className="pg-hop" data-what={m} style={{ backgroundImage: `url(${src('cover_things', 'webp')})`, '--i': i } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}

/** The five best times, the newest one marked if it is among them. */
function Scores({ t, all, at }: { t: (key: string) => string; all: number[]; at: number }) {
  return (
    <section className="pg-scores" aria-labelledby="pg-scores">
      <h3 id="pg-scores">{t('plant.scores')}</h3>
      {all.length ? (
        <ol>
          {all.map((ms, i) => (
            <li key={`${i}-${ms}`} data-new={i === at || undefined}>
              <b aria-hidden="true">{i + 1}</b>
              <span>{t('plant.time').replace('{s}', seconds(ms))}</span>
            </li>
          ))}
          {Array.from({ length: SCORES - all.length }, (_, i) => <li key={i} className="is-free" aria-hidden="true"><b>{all.length + i + 1}</b><span>...</span></li>)}
        </ol>
      ) : <p>{t('plant.scores.none')}</p>}
    </section>
  );
}

export default function PlantGame({ t, onPlaying }: { t: (key: string) => string; onPlaying: (playing: boolean) => void }) {
  const [round, setRound] = useState<Round | null>(null);
  const [mood, setMood] = useState<'wants' | 'right' | 'wrong'>('wants');
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [scores, setScores] = useState(readScores);
  const [place, setPlace] = useState(-1); // where the last round came among them
  const [spin, setSpin] = useState<Method | null>(null); // what spins by before it lands on what it wants
  const [over, setOver] = useState(false); // in full bloom: it stays there until the visitor plays again or leaves
  const [blink, setBlink] = useState(false);
  const [now, setNow] = useState(0); // the clock and the bars, ten times a second
  const play = useRef<HTMLButtonElement>(null), again = useRef<HTMLButtonElement>(null), grid = useRef<HTMLDivElement>(null);
  const live = useRef<Round | null>(null); // the round as the last press left it (two quick presses never read an old one)
  const timer = useRef(0), gone = useRef(false), refocus = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      clearTimeout(timer.current);
    };
  }, []);

  useLayoutEffect(() => {
    onPlaying(playing);
    if (playing) (over ? again.current : grid.current?.querySelector('button'))?.focus({ preventScroll: true });
    else if (refocus.current) play.current?.focus({ preventScroll: true });
    if (!playing || over) return;
    const tick = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(tick);
  }, [playing, over, onPlaying]);

  const keep = (r: Round | null) => {
    setNow(performance.now());
    live.current = r;
    setRound(r);
  };
  const start = () => {
    if (waiting) return;
    setWaiting(true);
    void fetchAll().then(() => {
      if (gone.current) return;
      setWaiting(false);
      setMood('wants');
      setPlace(-1);
      setOver(false);
      keep(newRound(performance.now()));
      setPlaying(true);
    });
  };
  const stop = () => {
    clearTimeout(timer.current);
    refocus.current = true;
    keep(null);
    setOver(false);
    setPlaying(false);
  };
  const pick = (m: Method) => {
    if (!live.current) return;
    const [r, how] = give(live.current, m, performance.now());
    if (how === 'early') return;
    keep(r);
    setMood(how);
    sound.play(how === 'right' ? SOUND[m] : 'plant-droop');
    if (how === 'right') sound.play(r.ms === null ? 'plant-grow' : 'plant-bloom', { delay: 180, paired: true });
    timer.current = window.setTimeout(() => {
      if (r.ms === null) return setMood('wants');
      const [all, at] = keepScore(r.ms);
      setScores(all);
      setPlace(at);
      setOver(true);
    }, how === 'right' ? TREAT_MS : DROOP_MS);
  };

  // Escape leaves the game, and only the game, wherever the focus is (a click on the plant takes it off the buttons)
  const leave = useRef(stop);
  leave.current = stop;
  useEffect(() => {
    if (!playing) return;
    const on = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      leave.current();
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [playing]);
  // its own keys: arrows move over the buttons
  const onKey = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const all = [...(grid.current?.querySelectorAll<HTMLButtonElement>(over ? '.pg-end button' : '.pg-pick') ?? [])];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    if (all.length) all[(i + by + all.length) % all.length]?.focus();
  };

  const stage = round?.grown ?? 0;
  const bloomed = round?.ms != null;
  const given = round?.asks.slice(0, stage) ?? [];
  const wants = round?.asks[mood === 'right' ? stage - 1 : stage];
  const thing = wants ? t(`plant.thing.${wants}`) : '', aside = wants ? t(`plant.aside.${wants}`) : '';
  const said = !round ? '' : bloomed ? t('plant.done').replace('{s}', seconds(round.ms!)) : mood === 'right' ? t(`plant.thanks.${wants}`) : mood === 'wrong' ? t('plant.wrong').replace('{thing}', thing) : `${t('plant.wants').replace('{thing}', thing)}. ${aside}`;
  // each new wish spins by first, like a fruit machine (what it is can be given at once all the same)
  useEffect(() => {
    if (!playing || bloomed || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let i = Math.floor(Math.random() * METHODS.length);
    const next = () => setSpin(METHODS[i++ % METHODS.length]!);
    next();
    const turns = setInterval(next, 76), lands = setTimeout(() => {
      clearInterval(turns);
      setSpin(null);
    }, SPIN_MS);
    return () => {
      clearInterval(turns);
      clearTimeout(lands);
      setSpin(null);
    };
  }, [playing, stage, bloomed]);

  // it blinks now and then; in full bloom it laughs instead
  useEffect(() => {
    if (!playing || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let wait = 0;
    const next = () => {
      wait = window.setTimeout(() => {
        setBlink(true);
        wait = window.setTimeout(() => {
          setBlink(false);
          next();
        }, bloomed ? 1300 : 150);
      }, 1700 + Math.random() * 2300);
    };
    next();
    return () => {
      clearTimeout(wait);
      setBlink(false);
    };
  }, [playing, bloomed]);

  const happy = round ? happiness(round, now) : HAPPY.start;
  const look = lookOf({ bloomed, mood, happy, spinning: spin !== null, blink }), at = faceAt(stage);
  const plant = (
      <div className="pg-plant" data-mood={mood} data-sulks={(!bloomed && happy < HAPPY.sulks) || undefined} data-stage={stage} data-over={over || undefined} data-face={look} aria-hidden="true">
        <Pic name="pot" />
        <Face at="pot" look={at === 'pot' ? look : ''} />
        <div className="pg-grows">
          {STAGES.map((i) => (round || i === 0) && (
            <div key={i} className="pg-stage" data-on={i === stage || undefined}>
              <Pic name={`plant_${i}`} />
              {i >= 4 && <Face at={String(i)} look={at === String(i) ? look : ''} />}
              {i === 5 && bloomed && given.includes('scarf') && <Pic name="wear_scarf" />}
              {i === 5 && bloomed && given.includes('sunglasses') && <Pic name="wear_sunglasses" />}
            </div>
          ))}
        </div>
        {!over && mood === 'right' && wants && <div key={stage} className="pg-treat" data-what={wants}><Pic name={wants} /></div>}
      </div>
  );

  const [before, after] = t('plant.wants').split('{thing}');
  const spinning = mood === 'wants' && spin;
  return (
    <>
    <div className="pg" role="group" aria-label={t('plant.name')} data-playing={playing || undefined} onKeyDown={onKey}>
      <p className="sr-only" role="status">{said}</p>
      {playing ? (
        <>
          <div className="pg-stage-area">
            <Pic name="meadow" className="pg-meadow" />
            <div className="pg-light" aria-hidden="true" />
            {plant}
            <div className="pg-bars" data-over={over || undefined}>
              <Bar name={t('plant.health')} value={round?.health ?? 0} kind="health" />
              <Bar name={t('plant.happy')} value={happy} kind="happy" />
            </div>
            <div key={`${stage}-${mood === 'right'}`} className="pg-mood" data-mood={mood} aria-hidden="true">
              {mood === 'wants' ? (
                <>
                  <span>{before}<b key={spinning ? 'spin' : wants}>{spinning ? '...' : thing}</b>{after}</span>
                  <Pic key={spinning ? 'spins' : `${stage}`} name={spinning || wants!} className={spinning ? 'is-spinning' : 'is-landed'} />
                  <small>{spinning ? '\u00a0' : aside}</small>
                </>
              ) : (
                <>
                  {!bloomed && wants && mood === 'wrong' && <Pic name={wants} className="is-no" />}
                  <strong>{said}</strong>
                  {over && place === 0 && <em>{t('plant.record')}</em>}
                </>
              )}
            </div>
          </div>
          <div className="pg-grid" ref={grid} data-over={over || undefined}>
            {METHODS.map((m) => (
              <button key={m} type="button" className="pg-pick" inert={over} data-what={m} aria-label={t(`plant.do.${m}`)} aria-disabled={mood !== 'wants' || undefined} onClick={() => pick(m)}>
                <Pic name={m} />
                <span>{t(`plant.word.${m}`)}</span>
              </button>
            ))}
            <button type="button" className="pg-pick pg-stop" inert={over} onClick={stop}>
              <span className="pg-clock" aria-hidden="true">{seconds(round ? (round.ms ?? Math.max(0, now - round.start)) : 0)} s</span>
              <span>{t('plant.stop')}</span>
            </button>
            {over && (
              <div className="pg-end">
                <button ref={again} type="button" className="pg-play" onClick={start}>{t('plant.again')}</button>
                <button type="button" className="pg-play pg-leave" onClick={stop}>{t('plant.stop')}</button>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="pg-cover">
          <Demo />
          <p className="pg-title">{t('plant.name')}</p>
          <button ref={play} type="button" className="pg-play" aria-busy={waiting || undefined} onPointerEnter={() => void fetchAll()} onFocus={() => void fetchAll()} onClick={start}>
            {t('plant.play')}
          </button>
        </div>
      )}
    </div>
    <Scores t={t} all={scores} at={place} />
    </>
  );
}
