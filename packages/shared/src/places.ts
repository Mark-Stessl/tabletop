// Final places of a finished match, the same for everybody at the table (only public information).

import type { GameState } from './mensch/types';
import type * as SG from './stadtgold';
import type * as FB from './farbblitz';
import type * as HP from './hoppel';
import type * as OR from './orakel';
import type * as PN from './pecunia';

/** [seat id, place (1 = won, ties share), is a bot] */
export type Place = [seat: string, place: number, bot: boolean];
type Seat = { id: string; isBot?: boolean };

/** higher score is better; sorted by seat id so every client writes the same list */
function rank(players: { id: string }[], seats: Seat[], score: (id: string) => number): Place[] {
  return players
    .map((p): Place => [p.id, 1 + players.filter((o) => score(o.id) > score(p.id)).length, !!seats.find((s) => s.id === p.id)?.isBot])
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

export function menschPlaces(g: GameState): Place[] | null {
  if (g.phase !== 'finished') return null;
  return rank(g.players, g.players, (id) => -g.ranking.indexOf(g.players.find((p) => p.id === id)!.color));
}

/** winner, then the others by net worth, then the bankrupt (last out first) */
export function sgPlaces(g: SG.State, seats: Seat[], worth: (id: string) => number): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, (id) => {
    const p = g.players.find((x) => x.id === id)!;
    if (id === g.winner) return Infinity;
    return p.eliminated ? (p.outRank ?? 0) : 1000 + worth(id);
  });
}

/**
 * For a player who is out while the match goes on: everybody still playing shares place 1, behind
 * them the bankrupt (last out first), so the own place is already the final one. Null otherwise.
 */
export function sgOutPlaces(g: SG.State, seats: Seat[], me: string): Place[] | null {
  if (g.phase === 'gameOver' || !g.players.find((p) => p.id === me)?.eliminated) return null;
  return rank(g.players, seats, (id) => {
    const p = g.players.find((x) => x.id === id)!;
    return p.eliminated ? (p.outRank ?? 0) : 1000;
  });
}

export function fbPlaces(g: FB.View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, (id) => -g.ranking.indexOf(id));
}

/** winner, then by how far the rabbits got, then those without rabbits (last out first) */
export function hpPlaces(g: HP.View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, (id) => {
    const p = g.players.find((x) => x.id === id)!;
    if (id === g.winner) return Infinity;
    return p.out ? (p.outRank ?? 0) : 100 + p.rabbits.reduce((sum, at) => sum + Math.max(0, at), 0);
  });
}

export function orPlaces(g: OR.View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, (id) => g.players.find((p) => p.id === id)!.score);
}

/** the player on turn reached the goal; the others by their coins */
export function pnPlaces(g: PN.View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  const players = g.players as { id: string; coins: number }[];
  return rank(players, seats, (id) => (id === players[g.current]?.id ? Infinity : players.find((p) => p.id === id)!.coins));
}
