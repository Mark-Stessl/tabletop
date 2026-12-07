// Which board the Stadtgold table shows on this device: 'classic' (light, loads fast) or 'real'
// (detailed: every street and station its own building, tiled roofs; a bigger download).

import { useSyncExternalStore } from 'react';

export type SgStyle = 'classic' | 'real';
const KEY = 'sg-style';
let cur: SgStyle = (() => {
  try {
    return localStorage.getItem(KEY) === 'real' ? 'real' : 'classic';
  } catch {
    return 'classic';
  }
})();
const subs = new Set<() => void>();

export const getSgStyle = () => cur;
export function setSgStyle(s: SgStyle) {
  cur = s;
  try {
    localStorage.setItem(KEY, s);
  } catch {
    /* private mode: only for this visit */
  }
  subs.forEach((f) => f());
}
export const useSgStyle = () =>
  useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    getSgStyle,
  );
