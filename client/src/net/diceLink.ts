// Side channel for the physical die, between the room transport (useRoom) and the game screen:
// the private pre-rolled value, the live pose of the die in our hand (outgoing, ~12/s) and the
// poses of the die in other players' hands (incoming). Kept outside React state so 12 pose
// messages a second never re-render the app.

import { useSyncExternalStore } from 'react';
import type { Color } from '@tabletop/shared';

export interface Preroll {
  value: number;
  version: number;
}

let preroll: Preroll | null = null;
const prerollListeners = new Set<() => void>();

export function setPreroll(p: Preroll | null) {
  if (preroll === p || (preroll && p && preroll.value === p.value && preroll.version === p.version)) return;
  preroll = p;
  prerollListeners.forEach((fn) => fn());
}

export function getPreroll(): Preroll | null {
  return preroll;
}

/** The value the host decided for my pending roll (null until it arrives / after the roll). */
export function usePreroll(): Preroll | null {
  return useSyncExternalStore(
    (fn) => {
      prerollListeners.add(fn);
      return () => prerollListeners.delete(fn);
    },
    getPreroll,
  );
}

type PoseListener = (color: Color, p: number[]) => void;
const poseListeners = new Set<PoseListener>();

export function emitRemotePose(color: Color, p: number[]) {
  poseListeners.forEach((fn) => fn(color, p));
}

export function subscribeDicePose(fn: PoseListener): () => void {
  poseListeners.add(fn);
  return () => {
    poseListeners.delete(fn);
  };
}

let poseSender: ((p: number[]) => void) | null = null;

export function setPoseSender(fn: ((p: number[]) => void) | null) {
  poseSender = fn;
}

/** Send the pose of the die in my hand (POSE_SIZE floats). */
export function sendDicePose(p: number[]) {
  poseSender?.(p);
}
