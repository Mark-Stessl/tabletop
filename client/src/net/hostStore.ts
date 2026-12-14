// The host tab keeps its room in localStorage so a reload (or "Weiterspielen" in a new tab)
// can bring the room back with RoomManager.importRoom on the same room channel.

import type { RoomSnapshot } from '@tabletop/shared';
import type { SavedKeyPair } from './secure';
import type { Session } from './session';

const KEY = 'tabletop.hostRoom';
/** Older snapshots are ignored: the guests are long gone by then. */
const MAX_AGE_MS = 6 * 60 * 60_000;

export interface HostSnapshot {
  v: 1;
  code: string;
  /** the host's own seat, rejoined as connection 'local' after the import */
  session: Session;
  /** RoomManager.exportRoom(code) */
  room: RoomSnapshot;
  savedAt: number;
  /** the host's key, so guests recognise this room again after a reload */
  key?: SavedKeyPair;
}

export function loadHostSnapshot(): HostSnapshot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<HostSnapshot>;
    if (s.v !== 1 || typeof s.code !== 'string' || !s.session || !s.room || typeof s.savedAt !== 'number') return null;
    if (Date.now() - s.savedAt > MAX_AGE_MS) {
      clearHostSnapshot();
      return null;
    }
    return s as HostSnapshot;
  } catch {
    return null;
  }
}

/** The snapshot for this seat, if this device hosts that room. */
export function hostSnapshotFor(session: Session): HostSnapshot | null {
  const s = loadHostSnapshot();
  return s && s.code === session.code && s.session.playerId === session.playerId ? s : null;
}

export function saveHostSnapshot(s: HostSnapshot) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode / quota: a reload just loses the room */
  }
}

/** Forget the snapshot (optionally only if it belongs to `code`). */
export function clearHostSnapshot(code?: string) {
  try {
    if (code) {
      const s = loadHostSnapshot();
      if (s && s.code !== code) return;
    }
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
