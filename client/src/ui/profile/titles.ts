// The titles a player can wear under their name. The database stores only the index and checks the same conditions
// (supabase/friends.sql, compared by a test): never move one.

import type { GameId } from '@tabletop/shared';

export interface Title {
  name: string;
  /** earned with this many wins in this game */
  game?: GameId;
  wins?: number;
  /** or bought */
  price?: number;
}
export const TITLES: Title[] = [
  { name: 'Ohne Titel' },
  { name: 'Noch alle Finger dran', game: 'crocodoc', wins: 10 },
  { name: 'Hildegards Liebling', game: 'eialarm', wins: 10 },
  { name: 'Hat’s kommen sehen', game: 'orakel', wins: 5 },
  { name: 'Schrecken der Häfen', game: 'mensch', wins: 10 },
  { name: 'Würfelt mit Absicht', price: 500 },
];
/** '' for none, and for one this version does not know yet */
export const titleName = (i: number) => (i > 0 ? (TITLES[i]?.name ?? '') : '');
