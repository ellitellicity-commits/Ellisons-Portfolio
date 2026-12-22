// How the mailbox stands and looks right now (#100). The popup (MailboxPopup.tsx) moves it: the flat house shows
// the rendered frame of the same name (art/scripts/render_mailbox_frames.py), the 3D room moves the real one to it
// (src/room3d/mailbox.ts).
export type Body = 'shut' | 'open_1' | 'open_2' | 'letter_1' | 'letter_2' | 'taken' | 'flag_1' | 'sent';
export type Face = 'rest' | 'talk_1' | 'talk_2' | 'blink' | 'happy' | 'happy_talk' | 'look' | 'worried' | 'worried_talk';
export type Mood = 'rest' | 'look' | 'worried' | 'happy';

export const mail: { body: Body; face: Face } = { body: 'shut', face: 'rest' };

/** The mailbox's own moves, from the click: [ms, body]. The letter comes out; or it goes in and the flag goes up. */
export const OPENS: [number, Body][] = [[0, 'open_1'], [150, 'open_2'], [340, 'letter_1'], [480, 'letter_2'], [640, 'taken']];
export const SENDS: [number, Body][] = [[420, 'letter_2'], [520, 'letter_1'], [660, 'open_2'], [790, 'open_1'], [910, 'shut'], [1080, 'flag_1'], [1180, 'sent']];

/** Its face for a mood, a mouth and a blink. */
export function faceOf(mood: Mood, mouth: 0 | 1 | 2, blink: boolean): Face {
  if (mood === 'happy') return mouth ? 'happy_talk' : 'happy';
  if (mood === 'worried') return mouth ? 'worried_talk' : 'worried';
  if (mouth) return mouth === 2 ? 'talk_2' : 'talk_1';
  return blink ? 'blink' : mood;
}

/** The flat house's frame for that face over that body, if the body's own picture doesn't already show it. */
export function faceFrame(body: Body, face: Face): string | null {
  if (body === 'shut') return face === 'rest' || face === 'look' || face.startsWith('worried') ? null : face;
  if (body === 'taken') return face === 'rest' || face.startsWith('happy') ? null : `${face}__o`;
  if (body === 'sent') return face === 'happy_talk' ? face : null;
  return null;
}
