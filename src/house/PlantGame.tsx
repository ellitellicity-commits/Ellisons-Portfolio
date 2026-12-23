// Planty Foods, the plant game on the laptop's screen (#97; Step 5, object 13). Optional: its pixel cover waits
// beside the typing until Play is pressed, then it takes the whole screen for the round. Every picture is rendered from Blender
// (art/scripts/build_plant_game.py). What it wants is always written out too, and every sound has its change on screen.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { DROOP_MS, HAPPY, METHODS, TREAT_MS, give, happiness, keepBest, newRound, readBest, seconds, type Method, type Round } from './plant-game';
import { sound } from './sound';
import './plant-game.css';

const SOUND: Record<Method, string> = { milk: 'flask-blup', song: 'plant-song', coffee: 'flask-blup', story: 'paper-rustle', sunglasses: 'plastic-clack', joke: 'plant-joke', scarf: 'yarn-thump' };
const STAGES = [0, 1, 2, 3, 4, 5];
const src = (name: string, ext: string) => `/art/game/${name}.${ext}?v=${__GAME_V__}`;

function Pic({ name, className }: { name: string; className?: string }) {
  return (
    <picture>
      {name !== 'cover' && <source type="image/avif" srcSet={src(name, 'avif')} />}
      <img src={src(name, 'webp')} alt="" className={className} draggable={false} decoding="async" />
    </picture>
  );
}

/** Every picture of the round in the browser's cache, so none is missing while the clock runs (4 s at most). */
let ready: Promise<unknown> | null = null;
function fetchAll() {
  ready ??= Promise.race([
    Promise.all(
      ['meadow', 'pot', ...METHODS, ...STAGES.map((i) => `plant_${i}`), 'wear_sunglasses', 'wear_scarf'].map((name) => {
        const img = new Image();
        img.src = src(name, 'avif');
        return img.decode().catch(() => undefined); // (no AVIF here: the page takes the WebP)
      }),
    ),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
  return ready;
}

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

export default function PlantGame({ t, onPlaying }: { t: (key: string) => string; onPlaying: (playing: boolean) => void }) {
  const [round, setRound] = useState<Round | null>(null);
  const [mood, setMood] = useState<'wants' | 'right' | 'wrong'>('wants');
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [best, setBest] = useState(readBest);
  const [record, setRecord] = useState(false);
  const [now, setNow] = useState(0); // the clock and the bars, ten times a second
  const play = useRef<HTMLButtonElement>(null), grid = useRef<HTMLDivElement>(null);
  const live = useRef<Round | null>(null); // the round as the last press left it (two quick presses never read an old one)
  const timer = useRef(0), gone = useRef(false), refocus = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    onPlaying(playing);
    if (playing) grid.current?.querySelector('button')?.focus({ preventScroll: true });
    else if (refocus.current) play.current?.focus({ preventScroll: true });
    if (!playing) return;
    const tick = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(tick);
  }, [playing, onPlaying]);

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
      setRecord(false);
      keep(newRound(performance.now()));
      setPlaying(true);
    });
  };
  const stop = () => {
    clearTimeout(timer.current);
    refocus.current = true;
    keep(null);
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
      setRecord(keepBest(r.ms));
      setBest(readBest());
      refocus.current = true;
      setPlaying(false);
    }, how === 'right' ? TREAT_MS : DROOP_MS);
  };

  // its own keys: arrows move over the buttons, Escape ends the round (and only the round)
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && playing) {
      e.preventDefault();
      e.stopPropagation();
      return stop();
    }
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const all = [...(grid.current?.querySelectorAll('button') ?? [])];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    if (all.length) all[(i + by + all.length) % all.length]?.focus();
  };

  const stage = round?.grown ?? 0;
  const bloomed = round?.ms != null;
  const given = round?.asks.slice(0, stage) ?? [];
  const wants = round?.asks[mood === 'right' ? stage - 1 : stage];
  const said = !round ? '' : bloomed ? t('plant.done').replace('{s}', seconds(round.ms!)) : mood === 'right' ? t('plant.right') : t(mood === 'wrong' ? 'plant.wrong' : 'plant.wants').replace('{thing}', t(`plant.thing.${wants}`));

  const happy = round ? happiness(round, now) : HAPPY.start;
  const plant = (
      <div className="pg-plant" data-mood={playing ? mood : undefined} data-sulks={(playing && happy < HAPPY.sulks) || undefined} data-stage={stage} aria-hidden="true">
        <Pic name="pot" />
        <div className="pg-grows">
          {STAGES.map((i) => (round || i === 0) && (
            <div key={i} className="pg-stage" data-on={i === stage || undefined}>
              <Pic name={`plant_${i}`} />
              {i === 5 && bloomed && given.includes('scarf') && <Pic name="wear_scarf" />}
              {i === 5 && bloomed && given.includes('sunglasses') && <Pic name="wear_sunglasses" />}
            </div>
          ))}
        </div>
        {playing && mood === 'right' && wants && <div key={stage} className="pg-treat" data-what={wants}><Pic name={wants} /></div>}
      </div>
  );

  return (
    <div className="pg" role="group" aria-label={t('plant.name')} data-playing={playing || undefined} data-bloomed={(bloomed && !playing) || undefined} onKeyDown={onKey}>
      <p className="sr-only" role="status">{said}</p>
      {playing ? (
        <>
          <div className="pg-stage-area">
            <Pic name="meadow" className="pg-meadow" />
            <div className="pg-light" aria-hidden="true" />
            {plant}
            <div className="pg-bars">
              <Bar name={t('plant.health')} value={round?.health ?? 0} kind="health" />
              <Bar name={t('plant.happy')} value={happy} kind="happy" />
            </div>
            <div className="pg-mood" data-mood={mood} aria-hidden="true">
              {wants && !bloomed && <Pic name={wants} />}
              <span>{said}</span>
            </div>
          </div>
          <div className="pg-grid" ref={grid}>
            {METHODS.map((m) => (
              <button key={m} type="button" className="pg-pick" data-what={m} aria-label={t(`plant.do.${m}`)} aria-disabled={mood !== 'wants' || undefined} onClick={() => pick(m)}>
                <Pic name={m} />
                <span>{t(`plant.word.${m}`)}</span>
              </button>
            ))}
            <button type="button" className="pg-pick pg-stop" onClick={stop}>
              <span className="pg-clock" aria-hidden="true">{seconds(round ? (round.ms ?? Math.max(0, now - round.start)) : 0)} s</span>
              <span>{t('plant.stop')}</span>
            </button>
          </div>
        </>
      ) : (
        <div className="pg-cover">
          <Pic name={bloomed ? 'meadow' : 'cover'} className={bloomed ? 'pg-meadow' : 'pg-pixels'} />
          {bloomed && plant}
          <p className="pg-title" data-pixels={!bloomed || undefined}>{bloomed ? said : t('plant.name')}</p>
          <p className="pg-line">{bloomed && record ? t('plant.record') : best !== null ? t('plant.best').replace('{s}', seconds(best)) : t('plant.how')}</p>
          <button ref={play} type="button" className="pg-play" aria-busy={waiting || undefined} onPointerEnter={() => void fetchAll()} onFocus={() => void fetchAll()} onClick={start}>
            {t(bloomed ? 'plant.again' : 'plant.play')}
          </button>
        </div>
      )}
    </div>
  );
}
