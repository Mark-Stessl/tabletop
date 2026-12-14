// Who has a table up, and whether the match still waits for somebody's.

import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';

/** true while other players are still loading: start-of-match shows wait for this to end */
export const Holding = createContext(false);
export const useHolding = () => useContext(Holding);

let up = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** a game screen says its 3D table is drawn */
export function useTableUp(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    up++;
    emit();
    return () => {
      up--;
      emit();
    };
  }, [ready]);
}

export const useAnyTableUp = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => up > 0,
  );
