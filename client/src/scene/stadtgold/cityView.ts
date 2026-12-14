import { useSyncExternalStore } from 'react';
import { DECK_SPOTS, INNER_HALF } from './geometry';

const key = 'stadtgold.city';
const observers = new Set<() => void>();
let vienna = true;
try { vienna = localStorage.getItem(key) !== 'classic'; } catch { /* private browsing */ }

function subscribe(fn: () => void) {
  observers.add(fn);
  return () => { observers.delete(fn); };
}

export function useVienna() {
  return useSyncExternalStore(subscribe, () => vienna, () => false);
}

export function chooseVienna(value: boolean) {
  vienna = value;
  try { localStorage.setItem(key, value ? 'vienna' : 'classic'); } catch { /* session only */ }
  observers.forEach((notify) => notify());
}

export const LOT_DEPTH = 3.52;
// Reserve the inner corners for the decks and landmarks. Short end lots
// keep all nine facades on their respective side, including the two ends.
export const INSET = INNER_HALF - 0.025;
export const PITCH = 2.32;
export const CORE_EDGE = 3.5 * PITCH;
export const END_WIDTH = 1.86;
export const CITY_SCALE = CORE_EDGE / INNER_HALF;
const corner = CORE_EDGE + END_WIDTH / 2;
const viennaDecks = {
  chance: { ...DECK_SPOTS.chance, x: corner, z: corner, yaw: 0 },
  community: { ...DECK_SPOTS.community, x: -corner, z: -corner, yaw: Math.PI },
};

export function cityDecks(active: boolean) {
  return active ? viennaDecks : DECK_SPOTS;
}
