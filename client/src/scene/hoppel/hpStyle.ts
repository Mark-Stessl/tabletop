// Which look the Hoppelstumpf board has on this device: 'toon' (cartoon, small download) or 'real' (realistic, detailed).

import { useSyncExternalStore } from 'react';

export type HpStyle = 'toon' | 'real';
const KEY = 'hp-style';
let cur: HpStyle = (() => {
  try {
    return localStorage.getItem(KEY) === 'real' ? 'real' : 'toon';
  } catch {
    return 'toon';
  }
})();
const subs = new Set<() => void>();

export const getHpStyle = () => cur;
export function setHpStyle(s: HpStyle) {
  cur = s;
  try {
    localStorage.setItem(KEY, s);
  } catch {
    /* private mode: only for this visit */
  }
  subs.forEach((f) => f());
}
export const useHpStyle = () =>
  useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    getHpStyle,
  );
