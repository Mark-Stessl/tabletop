// The shared "von oben" switch, kept free of three.js so the UI can use it without loading the 3D engine (rig: topDown.tsx).

import { useSyncExternalStore } from 'react';

export interface TopState {
  on: boolean;
  n: number;
}
let state: TopState = { on: false, n: 0 };
const subs = new Set<() => void>();
const set = (next: TopState) => {
  state = next;
  subs.forEach((f) => f());
};
export const toggleTopDown = () => set({ on: !state.on, n: state.n + 1 });
export const resetTopDown = () => {
  if (state.on) set({ on: false, n: state.n + 1 });
};
export function useTopDown(): TopState {
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => state,
  );
}

/** a scene that knows its board writes the exact top view here: the point to look at and the distance */
export const topFit: { current: { target: [number, number, number]; dist: number } | null } = { current: null };
