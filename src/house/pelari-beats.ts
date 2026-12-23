// What Pelari does with itself where it sits (Pelari.tsx): its poses, one after another, and how long each stays.
import type { Seated } from './Rise';

export type Beat = [pose: Seated, ms: number];
const SWING: Beat[] = [['sit_0', 420], ['sit_1', 620], ['sit_0', 420], ['sit_2', 620]];
const REST: Beat[] = [['sit_0', 2100], ['sit_blink', 140], ['sit_0', 1700]];
const THINK: Beat[] = [['sit_think_0', 1700], ['sit_think_1', 1000], ['sit_think_0', 1500], ['sit_blink', 140]];
const SLIP: Beat[] = [['sit_slip_0', 280], ['sit_slip_1', 520], ['sit_slip_0', 300], ['sit_0', 700], ['sit_blink', 160]];
const WAVE: Beat[] = [['sit_wave', 480], ['sit_0', 260], ['sit_wave', 640]];
const CALM: Beat[] = [...REST, ...SWING, ...SWING, ...REST];
/** What it does when nobody asks, over and over: calm for about 12 s between one expression and the next (owner, 2026-12-23:
 *  they came "way too often"); and while it talks (never a slip in the middle of a word). */
export const IDLE: Beat[] = [...CALM, ...THINK, ...CALM, ...WAVE, ...CALM, ...SLIP];
export const TALKS: Beat[] = [['sit_cheer', 760], ...SWING, ['sit_0', 900], ['sit_blink', 140], ...SWING, ['sit_0', 900]];
