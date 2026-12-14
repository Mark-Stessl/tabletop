// Side channel for the two physical Stadtgold dice, between the room transport (useRoom) and the
// game screen: the private pre-rolled values, the live pose of the dice in our hand (outgoing,
// ~12/s) and the poses of the dice in other players' hands (incoming). Kept outside React state so
// 12 pose messages a second never re-render the app. The Mensch die has its own (./diceLink.ts).

import { useSyncExternalStore } from 'react';

export interface SgPreroll {
  dice: [number, number];
  /** game.seq when the host first sent this pair */
  seq: number;
}

let preroll: SgPreroll | null = null;
const prerollListeners = new Set<() => void>();

export function setSgPreroll(p: SgPreroll | null) {
  if (preroll === p) return;
  // the host resends the same pair on every change while the roll is due: nothing new
  if (preroll && p && preroll.dice[0] === p.dice[0] && preroll.dice[1] === p.dice[1]) return;
  preroll = p;
  prerollListeners.forEach((fn) => fn());
}

export function getSgPreroll(): SgPreroll | null {
  return preroll;
}

/** The values the host decided for my pending roll (null until they arrive / after the roll). */
export function useSgPreroll(): SgPreroll | null {
  return useSyncExternalStore(
    (fn) => {
      prerollListeners.add(fn);
      return () => prerollListeners.delete(fn);
    },
    getSgPreroll,
  );
}

type PoseListener = (playerId: string, p: number[]) => void;
const poseListeners = new Set<PoseListener>();

export function emitSgRemotePose(playerId: string, p: number[]) {
  poseListeners.forEach((fn) => fn(playerId, p));
}

export function subscribeSgDicePose(fn: PoseListener): () => void {
  poseListeners.add(fn);
  return () => {
    poseListeners.delete(fn);
  };
}

let poseSender: ((p: number[]) => void) | null = null;

export function setSgPoseSender(fn: ((p: number[]) => void) | null) {
  poseSender = fn;
}

let busySender: (() => void) | null = null;

export function setSgBusySender(fn: (() => void) | null) {
  busySender = fn;
}

/** I am still using my finished turn: do not end it yet. */
export function sendSgBusy() {
  busySender?.();
}

/** Send the pose of both dice in my hand (SG_DICE_POSE_SIZE floats). */
export function sendSgDicePose(p: number[]) {
  poseSender?.(p);
}
