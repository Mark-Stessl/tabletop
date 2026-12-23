// Shows the host's snapshots one after the other: the next one only once the board has finished
// playing the last. Without this a quick bot cuts off the move, capture or buoy still being animated.

import { useEffect, useRef, useState, type RefObject } from 'react';

/** at least this long between two snapshots, so the board has time to say it is playing */
export const GAP_MS = 280;
/** further behind than this (a tab that was in the background), skip straight to the newest */
const MAX_BEHIND = 8;
/** the board never takes this long; if it does, carry on regardless */
const STUCK_MS = 20_000;

/**
 * @param latest the newest snapshot (a new object only when something changed)
 * @param playing the board is animating (state, so this hook runs again when it stops)
 * @param playingNow the same as a ref, set the moment the board starts
 */
export function usePaced<T>(latest: T, playing: boolean, playingNow: RefObject<boolean>): T {
  const [shown, setShown] = useState(latest);
  const queue = useRef<T[]>([]);
  const received = useRef(latest);
  const shownAt = useRef(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (latest === received.current) return;
    received.current = latest;
    queue.current.push(latest);
    setTick((n) => n + 1);
  }, [latest]);

  useEffect(() => {
    const q = queue.current;
    if (!q.length) return;
    const skip = document.visibilityState === 'hidden' || q.length > MAX_BEHIND;
    const busy = !skip && (playing || playingNow.current);
    const wait = busy ? STUCK_MS : skip ? 0 : Math.max(0, shownAt.current + GAP_MS - performance.now());
    const t = setTimeout(() => {
      const next = skip || busy ? q.splice(0).pop()! : q.shift()!;
      shownAt.current = performance.now();
      setShown(() => next);
      setTick((n) => n + 1);
    }, wait);
    return () => clearTimeout(t);
  }, [tick, playing, playingNow]);

  return shown;
}
