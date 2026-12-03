// Bauland side channel (outside React state): private pre-rolled values, live dice poses (in/out)
// and the host clock offset, so phase deadlines (host ms) map onto this device's clock.

import { useSyncExternalStore } from 'react';

export interface BlPreroll {
  dice: number[];
  rollId: number;
  order: boolean;
}

let preroll: BlPreroll | null = null;
const listeners = new Set<() => void>();

export function setBlPreroll(p: BlPreroll | null) {
  if (preroll === p) return;
  if (preroll && p && preroll.rollId === p.rollId && preroll.order === p.order && preroll.dice.join() === p.dice.join()) return;
  preroll = p;
  listeners.forEach((fn) => fn());
}
export const getBlPreroll = () => preroll;
export function useBlPreroll(): BlPreroll | null {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getBlPreroll,
  );
}

type PoseListener = (playerId: string, p: number[]) => void;
const poseListeners = new Set<PoseListener>();
export const emitBlRemotePose = (playerId: string, p: number[]) => poseListeners.forEach((fn) => fn(playerId, p));
export function subscribeBlDicePose(fn: PoseListener): () => void {
  poseListeners.add(fn);
  return () => {
    poseListeners.delete(fn);
  };
}
let poseSender: ((p: number[]) => void) | null = null;
export const setBlPoseSender = (fn: ((p: number[]) => void) | null) => {
  poseSender = fn;
};
export const sendBlDicePose = (p: number[]) => poseSender?.(p);

/** hostNow - Date.now() at the last snapshot (smoothed) */
let clockOffset = 0;
let haveOffset = false;
export function noteHostNow(hostNow: number) {
  const o = hostNow - Date.now();
  clockOffset = haveOffset ? clockOffset * 0.7 + o * 0.3 : o;
  haveOffset = true;
}
/** the host's clock, estimated on this device */
export const hostNow = () => Date.now() + clockOffset;
