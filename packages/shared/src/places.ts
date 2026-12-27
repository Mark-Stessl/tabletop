// Final places of a finished match, the same for everybody at the table (only public information).
//
// RULE for every game: when a player can be finished (home, out of cards, bankrupt, knocked out) while the
// others play on, their place is already final. Give the game an *OutPlaces function below (null while
// the player is still in) and wire it into earlyPlacesOf() in client/src/ui/MatchCoins.tsx, so that
// player may leave at once and still gets the coins. Games where everybody plays to the end need nothing.

import type { GameState } from './mensch/types';
import type * as SG from './stadtgold';
import type * as FB from './farbblitz';
import type * as HP from './hoppel';
import type * as OR from './orakel';
import * as zinnenwacht from './zinnenwacht';
import * as krone from './krone';
import type * as DB from './donnerbalken';
import type * as CR from './crocodoc';
import type * as SE from './seeschlacht';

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

/** Mensch: a player with all four pieces home keeps their place, the others share the next one */
export function menschOutPlaces(g: GameState, me: string): Place[] | null {
  const mine = g.players.find((p) => p.id === me);
  if (g.phase === 'finished' || !mine || !g.ranking.includes(mine.color)) return null;
  return rank(g.players, g.players, (id) => {
    const at = g.ranking.indexOf(g.players.find((p) => p.id === id)!.color);
    return at < 0 ? 1000 : 2000 - at;
  });
}

/**
 * Farbblitz: whoever played the last card is finished (1st, 2nd, ...), those still holding cards share the
 * next place; in Gnadenlos a player with too many cards is out, behind everybody still in (the later out the better).
 */
export function fbOutPlaces(g: FB.View, seats: Seat[], me: string): Place[] | null {
  const mine = g.players.find((p) => p.id === me);
  if (g.phase === 'gameOver' || !mine || !(mine.done || mine.out)) return null;
  return rank(g.players, seats, (id) => {
    const p = g.players.find((x) => x.id === id)!;
    if (p.done) return 3000 - p.place;
    return p.out ? p.outAt : 2000;
  });
}

/** Hoppelstumpf: a player without rabbits is out; everybody still playing shares place 1 */
export function hpOutPlaces(g: HP.View, seats: Seat[], me: string): Place[] | null {
  if (g.phase === 'gameOver' || !g.players.find((p) => p.id === me)?.out) return null;
  return rank(g.players, seats, (id) => {
    const p = g.players.find((x) => x.id === id)!;
    return p.out ? (p.outRank ?? 0) : 1000;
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

/** Donnerbalken: after the eighth bell, by gold */
export function dbPlaces(g: DB.View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, (id) => g.players.find((p) => p.id === id)!.cash);
}

/** Wolkenkurbel: by how far everybody got */
export function wkPlaces(g: import('./wolkenkurbel').View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, (id) => g.players.find((p) => p.id === id)!.pos);
}

/** Seeschlacht: the captain who sank the whole fleet wins, the other is second */
export function sePlaces(g: SE.View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, (id) => (id === g.winner ? 1 : 0));
}

/** the last one left wins, the others by who was bitten last */
export function crPlaces(g: CR.View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, (id) => {
    const p = g.players.find((x) => x.id === id)!;
    return id === g.winner ? Infinity : (p.outRank ?? 0);
  });
}

/** bitten while the others play on: everybody still in shares place 1, behind them the bitten (last out first) */
export function crOutPlaces(g: CR.View, seats: Seat[], me: string): Place[] | null {
  if (g.phase === 'gameOver' || !g.players.find((p) => p.id === me)?.out) return null;
  return rank(g.players, seats, (id) => {
    const p = g.players.find((x) => x.id === id)!;
    return p.out ? (p.outRank ?? 0) : 1000;
  });
}

/** the fewest squirrels on the ground wins; ties share the place */
export function ecPlaces(g: import('./eichhoernchen').View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, (id) => -g.points[g.players.findIndex((p) => p.id === id)]!);
}

/** the knight on the gate wins, the others by how far their houses have come */
export function zwPlaces(g: import('./zinnenwacht').View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  const board = zinnenwacht.boardOf(g);
  return rank(g.players, seats, (id) => (id === g.winner ? Infinity : zinnenwacht.progress(board, g.players.find((p) => p.id === id)!.house)));
}

/** whoever brought the ruin down is last; the others by loot (Klassisch: all share first) */
export function dhPlaces(g: import('./drachenhort').View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, (id) => (id === g.loser ? -1 : g.points[g.players.findIndex((p) => p.id === id)]!));
}

/** Krone: a player without land is out; everybody still holding some shares place 1 */
export function krOutPlaces(g: krone.View, seats: Seat[], me: string): Place[] | null {
  if (g.phase === 'gameOver' || !g.players.find((p) => p.id === me)?.out) return null;
  return rank(g.players, seats, (id) => g.players.find((p) => p.id === id)!.out ?? 100);
}

export function krPlaces(g: krone.View, seats: Seat[]): Place[] | null {
  if (g.phase !== 'gameOver') return null;
  return rank(g.players, seats, id => krone.rank(g, g.players.findIndex(p => p.id === id)));
}
