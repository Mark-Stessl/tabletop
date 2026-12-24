// Donnerbalken's ghost hand, from the room transport to the game screen. Kept outside React state so the
// pointing of the player on turn never re-renders the app.

import type { DbPoint } from '@tabletop/shared';

type Listener = (playerId: string, on: DbPoint | null, click: boolean) => void;
const listeners = new Set<Listener>();

export function emitDbPoint(playerId: string, on: DbPoint | null, click: boolean) {
  listeners.forEach((fn) => fn(playerId, on, click));
}

export function subscribeDbPoint(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
