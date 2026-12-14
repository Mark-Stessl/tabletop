import { useSyncExternalStore } from 'react';
import { DECK_SPOTS, INNER_HALF, SPACE_W } from './geometry';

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
export const CORE_EDGE = 8.12;

export const CITY_SCALE = CORE_EDGE / INNER_HALF;
// Keep the cards in the inner square and the two perpendicular shopfronts
// in separate strips between that square and their respective colour bars.
// Match the printed boundary between spaces 1/2 and 8/9 exactly.
export const SHOULDER = 3.5 * SPACE_W;
export const END_WIDTH = INSET - SHOULDER - .9875;
export const DECK_SCALE = .8;
export const CORNER_PAD = SHOULDER + END_WIDTH / 2;
export const END_STRIP = INSET - SHOULDER - END_WIDTH;
export const END_CENTER = INSET - END_STRIP / 2;
export const END_HOUSE = SHOULDER + END_WIDTH - .745;
export const isEndLot = (index: number) => index % 10 === 1 || index % 10 === 9;
const corner = CORNER_PAD;
const sizes = { w: DECK_SPOTS.chance.w * DECK_SCALE, d: DECK_SPOTS.chance.d * DECK_SCALE };
const viennaDecks = {
  chance: { ...DECK_SPOTS.chance, ...sizes, x: corner, z: corner, yaw: 0 },
  community: { ...DECK_SPOTS.community, ...sizes, x: -corner, z: -corner, yaw: Math.PI },
};

export function cityDecks(active: boolean) {
  return active ? viennaDecks : DECK_SPOTS;
}
