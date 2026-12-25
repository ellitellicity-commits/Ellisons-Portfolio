// The mailbox's own popup (#100, owner 2026-12-22: "It has facial expressions too ... it talks saying hi, I'm so and
// so, do you want to send some mail to the owner of this house?"). The view is face to face with it; it speaks, and
// on "Write a letter" its flap opens and a letter comes up out of it: the real section's own form, moved here while it
// is open. Sent, the letter folds and goes back in, the flap shuts and the flag goes up. It says its hello once a visit.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { faceFrame, faceOf, mail, OPENS, SENDS, type Body, type Mood } from './mail-pose';
import { sound } from './sound';
import { speak, type Mouth, type Voice } from './voice';
import './mailbox.css';

const VOICE: Voice = { pitch: 1.22, ms: 27 };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let met = false; // it has said hello on this visit

/** What a box of the letter needs, if anything: a key of its note. (The server checks again: src/server/mailbox.ts.) */
export function lacks(name: string, value: string): string | null {
  const v = value.trim();
  if (!v) return `mail.note.${name}`;
  return name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(v) ? 'mail.note.typo' : null;
}
type Box = HTMLInputElement | HTMLTextAreaElement;
const boxes = (form: HTMLElement) => [...form.querySelectorAll<Box>('[required]')];
/** Letty's note at a box, its first words hopping letter by letter (none: the note goes). It is the box's own error line. */
function note(box: Box, words: string | null) {
  const p = document.getElementById(`${box.id}-error`);
  if (!p) return;
  if (words === null) box.removeAttribute('aria-invalid');
  else box.setAttribute('aria-invalid', 'true');
  p.hidden = words === null;
  p.textContent = '';
  if (words === null) return;
  const cut = words.indexOf('!') + 1;
  const read = document.createElement('span'), shown = document.createElement('span'), shout = document.createElement('b');
  read.className = 'sr-only';
  read.textContent = `Error: ${words}`;
  shown.ariaHidden = 'true';
  [...words.slice(0, cut)].forEach((c, i) => {
    const l = document.createElement('i');
    l.textContent = c === ' ' ? '\u00a0' : c;
    l.style.setProperty('--i', String(i));
    shout.append(l);
  });
  shown.append(shout, words.slice(cut));
  p.append(read, shown);
}

export type MailPlaces = { body: number[]; face: number[] };
export type MailboxPopupProps = {
  t: (key: string) => string;
  label: string;
  /** the flat house's pictures: <base>/<name>-<width>; none in the 3D room, whose camera goes there itself */
  art?: { base: string; width: number; places: MailPlaces; left: number; top: number; sw: number; sh: number };
  onSent: () => void;
  onClose: () => void;
};

export default function MailboxPopup({ t, label, art, onSent, onClose }: MailboxPopupProps) {
  const root = useRef<HTMLDivElement>(null), slot = useRef<HTMLDivElement>(null), start = useRef<HTMLButtonElement>(null), leave = useRef<HTMLButtonElement>(null);
  const [step, setStep] = useState<'hello' | 'writing' | 'sending' | 'sent'>(met ? 'writing' : 'hello');
  const [body, setBody] = useState<Body>('shut');
  const [mood, setMood] = useState<Mood>('rest');
  const [line, setLine] = useState(t(met ? 'mail.again' : 'mail.hello'));
  const [shown, setShown] = useState(0);
  const [mouth, setMouth] = useState<Mouth>(0);
  const [blink, setBlink] = useState(false);
  const timers = useRef<number[]>([]), bodyNow = useRef<Body>('shut');
  const run = useCallback((moves: [number, Body][]) => {
    timers.current.forEach(clearTimeout);
    const go = (b: Body) => setBody((bodyNow.current = b));
    if (still()) go(moves.at(-1)![1]);
    else timers.current = moves.map(([ms, b]) => window.setTimeout(go, ms, b));
  }, []);
  const say = useCallback((words: string, how: Mood) => {
    setMood(how);
    setLine(words);
  }, []);

  // ---- it speaks whatever its line is; its first words wait until the view is there
  const first = useRef(true);
  useEffect(() => {
    let stop = () => {};
    setShown(0);
    const wait = still() ? 0 : first.current ? 620 : 120;
    const timer = window.setTimeout(() => {
      first.current = false;
      stop = speak(line, VOICE, (n, m) => {
        setShown(n);
        setMouth(m);
      });
    }, wait);
    return () => {
      clearTimeout(timer);
      stop();
      setMouth(0);
    };
  }, [line]);

  // ---- it blinks now and then
  useEffect(() => {
    if (still()) return;
    let timer = 0;
    const next = () => {
      timer = window.setTimeout(() => {
        setBlink(true);
        timer = window.setTimeout(() => {
          setBlink(false);
          next();
        }, 130);
      }, 2200 + Math.random() * 3200);
    };
    next();
    return () => clearTimeout(timer);
  }, []);

  const face = faceOf(mood, mouth, blink);
  useEffect(() => void Object.assign(mail, { body, face }), [body, face]);

  // ---- the letter
  const write = useCallback(() => {
    met = true;
    setStep('writing');
    run(OPENS);
    sound.play('mailbox-creak-open');
    sound.play('letter-slide', { delay: 380 });
  }, [run]);
  useEffect(() => {
    if (step === 'hello') start.current?.focus({ preventScroll: true });
    else write(); // (met already: straight to the letter)
    return () => {
      timers.current.forEach(clearTimeout);
      if (bodyNow.current !== 'shut' && bodyNow.current !== 'sent') sound.play('mailbox-creak-close');
      Object.assign(mail, { body: bodyNow.current === 'sent' ? 'sent' : 'shut', face: 'rest' });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the real prerendered form moves in while it is open, then goes home, with whatever is written in it
  useLayoutEffect(() => {
    const form = document.getElementById('mailbox-form') as HTMLFormElement | null;
    if (!form || !slot.current) return;
    const home = document.createComment('pf:mailbox-form');
    form.before(home);
    slot.current.append(form);
    form.querySelectorAll('.mailbox-status').forEach((p) => p.classList.remove('is-shown')); // (an earlier letter's)
    form.noValidate = true; // (Letty says it, not the browser)
    return () => {
      boxes(form).forEach((b) => note(b, null));
      form.noValidate = false;
      home.replaceWith(form);
    };
  }, []);
  useEffect(() => {
    if (step !== 'writing') return;
    const timer = window.setTimeout(() => {
      if (slot.current && !slot.current.contains(document.activeElement)) document.getElementById('mb-name')?.focus({ preventScroll: true });
    }, still() ? 0 : 900);
    return () => clearTimeout(timer);
  }, [step]);

  // what became of it: the form's own script says so (src/plain/enhance.ts)
  useEffect(() => {
    const el = slot.current!;
    const onResult = (e: Event) => {
      const what = (e as CustomEvent<string>).detail;
      if (what === 'sent') {
        setStep('sending');
        run(SENDS);
        sound.play('envelope-fold');
        sound.play('mailbox-creak-close', { delay: 640 });
        sound.play('flag-clack', { delay: 1170 });
        window.setTimeout(() => {
          setStep('sent');
          say(document.getElementById('mailbox-sent')?.textContent ?? '', 'happy'); // (the contact section's own words)
          leave.current?.focus({ preventScroll: true });
          onSent();
        }, still() ? 0 : 1250);
      } else say(t(what === 'full' ? 'mail.full' : what === 'fields' ? 'mail.fields' : 'mail.failed'), 'worried');
    };
    // sealed with something missing: a note at each such box, and it never leaves (before the form's own script hears of it)
    const onSeal = (e: Event) => {
      const bad = boxes(el).map((b) => [b, lacks(b.name, b.value)] as const).filter(([b, key]) => {
        note(b, key && t(key));
        return key;
      });
      if (!bad.length) return;
      e.preventDefault();
      e.stopPropagation();
      say(t(bad.every(([, key]) => key === 'mail.note.typo') ? 'mail.typo' : 'mail.fields'), 'worried');
      bad[0]![0].focus();
      sound.play('letter-slide');
    };
    const onWrite = (e: Event) => {
      setMood('look'); // it looks at what is being written
      const b = e.target as Box;
      if (b.ariaInvalid && !lacks(b.name, b.value)) note(b, null); // put right: its note goes
    };
    el.addEventListener('pf:mailbox', onResult);
    el.addEventListener('submit', onSeal, true);
    el.addEventListener('input', onWrite);
    return () => {
      el.removeEventListener('pf:mailbox', onResult);
      el.removeEventListener('submit', onSeal, true);
      el.removeEventListener('input', onWrite);
    };
  }, [run, say, t, onSent]);

  const over = faceFrame(body, face);
  const frame = (name: string, r: number[], on: boolean) => (
    <picture key={name}>
      <source type="image/avif" srcSet={`${art!.base}/${name}-${art!.width}.avif?v=${__ART_V__}`} />
      <img className="mb-frame" data-frame={name} data-on={on || undefined} src={`${art!.base}/${name}-${art!.width}.webp?v=${__ART_V__}`} alt="" draggable={false}
        style={{ left: `${r[0]! * 100}%`, top: `${r[1]! * 100}%`, width: `${(r[2]! - r[0]!) * 100}%`, height: `${(r[3]! - r[1]!) * 100}%` }} />
    </picture>
  );
  return (
    <div ref={root} className={art ? 'mb-popup' : 'mb-popup is-live'} role="dialog" aria-label={label} data-step={step} data-mood={mood} data-body={body} data-face={face}>
      {art && (
        <div className="mb-art" aria-hidden="true" style={{ left: art.left, top: art.top, width: art.sw, height: art.sh }}>
          {frame('closeup', [0, 0, 1, 1], true)}
          {(['open_1', 'open_2', 'letter_1', 'letter_2', 'taken', 'flag_1', 'sent'] as const).map((n) => frame(n, art.places.body, body === n))}
          {['talk_1', 'talk_2', 'blink', 'happy', 'happy_talk', 'talk_1__o', 'talk_2__o', 'blink__o', 'look__o', 'worried__o', 'worried_talk__o'].map((n) => frame(n, art.places.face, over === n))}
        </div>
      )}
      <button ref={leave} type="button" className="btn btn-house btn-small house-closeup-back mb-leave" onClick={onClose}>
        {t('backToRoom')}
      </button>
      <div className="mb-side">
        <div className="mb-bubble">
          {/* all of it for assistive technology at once; the writing out is only for the eye */}
          <p className="sr-only" id="mb-said" aria-live="polite">{line}</p>
          <p aria-hidden="true" className="mb-line">
            {line.slice(0, shown)}
            <span className="mb-unsaid">{line.slice(shown)}</span>
          </p>
          {step === 'hello' && (
            <button ref={start} type="button" className="btn btn-house mb-write" aria-describedby="mb-said" onClick={() => {
              say(t('mail.writing'), 'rest');
              write();
            }}>
              {t('mail.write')}
            </button>
          )}
        </div>
        <div ref={slot} className="mb-letter" inert={step === 'hello' || step === 'sending' || step === 'sent'} />
      </div>
    </div>
  );
}
