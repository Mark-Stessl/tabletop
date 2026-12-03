// Bauland — durations of the timed (presentation) phases. Used by the engine to stamp
// `phaseEndsAt` and by the client to pace the same animations, so both always agree.
import type { AnimationSpeed } from './settings';
import type { MovePath } from './types';

const FACTOR: Record<AnimationSpeed, number> = { slow: 1.35, normal: 1, fast: 0.65 };

export const BASE_MS = {
  intro: 6500,
  announcement: 2200,
  extraRoll: 2000,
  /** dice flight upper bound; the host also accepts the next phase earlier once the throw is recorded */
  diceRoll: 2600,
  path: 1100,
  stepMs: 430,
  teleport: 1200,
  landing: 750,
  /** card reading: base + per character, clamped */
  cardBase: 3500,
  cardPerChar: 45,
  cardMax: 9000,
  /** construction animation after a purchase (cosmetic; decisions are not delayed by it) */
  construction: 2600,
};

export const ms = (speed: AnimationSpeed, base: number): number => Math.round(base * FACTOR[speed]);

export function moveDuration(speed: AnimationSpeed, path: MovePath): number {
  if (path.teleport) return ms(speed, BASE_MS.teleport);
  return ms(speed, BASE_MS.stepMs * Math.max(1, path.steps.length));
}

export function cardDuration(speed: AnimationSpeed, textLength: number): number {
  return ms(speed, Math.min(BASE_MS.cardMax, BASE_MS.cardBase + textLength * BASE_MS.cardPerChar));
}

/** visible time for a payment notice: 4–6 s depending on content */
export function noticeDuration(lines: number): number {
  return Math.min(6000, 4000 + lines * 500);
}
