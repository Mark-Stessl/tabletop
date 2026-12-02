// Board registry. Add further editions with `registerBoard()`.
import type { Board } from './board';
import { CITY_GOLD_SPACES, SPACE } from './board';
import { CHANCE_CARDS, COMMUNITY_CARDS } from './cards';

export const CITY_GOLD_BOARD: Board = {
  id: 'city-gold',
  name: { de: 'Stadtgold', en: 'City Gold' },
  spaces: CITY_GOLD_SPACES,
  chance: CHANCE_CARDS,
  community: COMMUNITY_CARDS,
  jailIndex: SPACE.JAIL,
  freeParkingIndex: SPACE.FREE_PARKING,
};

const registry = new Map<string, Board>([[CITY_GOLD_BOARD.id, CITY_GOLD_BOARD]]);

export function registerBoard(board: Board): void {
  registry.set(board.id, board);
}

export function getBoard(id: string): Board {
  const b = registry.get(id);
  if (!b) throw new Error(`Unknown Stadtgold board: ${id}`);
  return b;
}
