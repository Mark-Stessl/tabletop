// Who has a table up, and whether the match still waits for somebody's.

import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';

/** true while other players are still loading: start-of-match shows wait for this to end */
export const Holding = createContext(false);
export const useHolding = () => useContext(Holding);

function signal() {
  let up = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const say = (ready: boolean) =>
    useEffect(() => {
      if (!ready) return;
      up++;
      emit();
      return () => {
        up--;
        emit();
      };
    }, [ready]);
  const hear = () =>
    useSyncExternalStore(
      (l) => (listeners.add(l), () => listeners.delete(l)),
      () => up > 0,
    );
  return [say, hear] as const;
}

/** a game screen says its 3D table is drawn */
export const [useTableUp, useAnyTableUp] = signal();
/** a game in a page of its own says there is something to look at, though its table may still be under construction */
export const [usePageUp, useAnyPageUp] = signal();
