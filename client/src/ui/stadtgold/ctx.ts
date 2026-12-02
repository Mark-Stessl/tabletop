// What every Stadtgold HUD panel needs: the snapshot, my legal actions and a guarded sender.

import type { SgSeat, stadtgold } from '@tabletop/shared';
import type { Lang } from './sg';

export interface SgCtx {
  game: stadtgold.State;
  seats: SgSeat[];
  board: stadtgold.Board;
  lang: Lang;
  myId: string | null;
  /** my player state (null = spectator) */
  me: stadtgold.PlayerState | null;
  /** actions I may take right now (empty while a request is in flight) */
  legal: stadtgold.LegalAction[];
  /** a request of mine is waiting for the next snapshot */
  busy: boolean;
  /** send an action with the current seq; ignored while busy */
  act: (draft: stadtgold.ActionDraft) => void;
  /** open the property card of a space */
  inspect: (space: number) => void;
}

/** the legal action of `type` (optionally for `space` / `tradeId`), if any */
export function findLegal<T extends stadtgold.LegalAction['type']>(
  legal: stadtgold.LegalAction[],
  type: T,
  key?: { space?: number; tradeId?: number },
): Extract<stadtgold.LegalAction, { type: T }> | undefined {
  return legal.find((a) => {
    if (a.type !== type) return false;
    if (key?.space !== undefined && (!('space' in a) || a.space !== key.space)) return false;
    if (key?.tradeId !== undefined && (!('tradeId' in a) || a.tradeId !== key.tradeId)) return false;
    return true;
  }) as Extract<stadtgold.LegalAction, { type: T }> | undefined;
}
