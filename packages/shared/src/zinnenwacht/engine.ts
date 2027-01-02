// Zinnenwacht: the race to the castle (Königsweg). 2-4 houses, five knights each.
// Roll a die, move one knight exactly that many steps along the stones (turning is allowed, no stone twice,
// own knights may be passed but not landed on). Landing on a foreign knight sends it home, landing on a
// barrier picks it up and you put it on any free stone above the lowest road. The first knight on the gate wins.
// Nothing is secret and the dice are rolled by the room, so the host's browser decides nothing.

import type { Rng } from '../stadtgold/rng';
import { castLots } from '../lots';
import { HOUSE_COLORS, HOUSE_ORDER, distance, entries, goal, land, moves, newBoard, nodes, open, progress, type Board, type Man } from './board';

export const ZW_MIN_PLAYERS = 2;
export const ZW_MAX_PLAYERS = 4;

export interface Player {
  id: string;
  name: string;
  color: string;
  /** 0-3: which house this seat leads */
  house: number;
}

/** rolling: roll the die · moving: pick a knight and a stone · placing: put the barrier you picked up back */
export type Phase = 'rolling' | 'moving' | 'placing' | 'gameOver';

export interface State {
  players: Player[];
  men: Man[];
  /** barriers on the board */
  blocks: number[];
  current: number;
  /** the throws for the first turn: a face per player in every round, 0 for whoever sits a repeat out */
  start?: number[][];
  phase: Phase;
  /** the die, 0 before the roll */
  roll: number;
  winner: string | null;
  seq: number;
}

export type Action =
  | { type: 'roll'; seq: number }
  | { type: 'move'; seq: number; man: number; to: number }
  | { type: 'place'; seq: number; at: number };

export type GameEvent =
  | { type: 'started'; players: string[]; rounds?: number }
  | { type: 'rolled'; player: string; roll: number; stuck: boolean }
  | { type: 'moved'; player: string; man: number; path: number[]; victim: number | null; barrier: boolean; won: boolean }
  | { type: 'placed'; player: string; at: number }
  | { type: 'gameOver'; winner: string };

export type ErrorKind = 'NOT_YOUR_TURN' | 'ILLEGAL_MOVE' | 'STALE';
export interface ActionError {
  error: ErrorKind;
  message: string;
}
export const isError = (r: unknown): r is ActionError => typeof r === 'object' && r !== null && 'error' in r;

/** `house`: the one a player chose, else the usual ones in turn. With `rng` the dice decide who begins, otherwise the first seat does */
export function createGame(players: { id: string; name: string; house?: number }[], rng?: Rng): State {
  const usual = HOUSE_ORDER.slice(0, players.length).sort();
  const houses = players.map((p, i) => p.house ?? usual[i]!);
  const board = newBoard(houses);
  const lots = rng && castLots(players.length, rng);
  return {
    players: players.map((p, i) => ({ id: p.id, name: p.name, house: houses[i]!, color: HOUSE_COLORS[houses[i]!] })),
    men: board.men,
    blocks: [...board.blocks],
    current: lots?.first ?? 0,
    ...(lots && { start: lots.rounds }),
    phase: 'rolling',
    roll: 0,
    winner: null,
    seq: 0,
  };
}

export const boardOf = (s: State): Board => ({ men: s.men.map((m) => ({ ...m })), blocks: new Set(s.blocks), fast: false });

/** the knights of the house on turn that can walk `roll` steps, and where to */
export function options(s: State): Map<number, Map<number, number[]>> {
  const b = boardOf(s);
  const house = s.players[s.current]!.house;
  const out = new Map<number, Map<number, number[]>>();
  if (s.phase !== 'moving') return out;
  b.men.forEach((m, i) => {
    if (m.h !== house) return;
    const found = moves(b, m, s.roll);
    if (found.size) out.set(i, found);
  });
  return out;
}

export function freeStones(s: State): number[] {
  const b = boardOf(s);
  return nodes.map((_, k) => k).filter((k) => open(b, k));
}

const bump = (s: State): State => ({ ...s, seq: s.seq + 1 });
const next = (s: State): State => ({ ...s, phase: 'rolling', roll: 0, current: (s.current + 1) % s.players.length });

export function applyAction(s: State, playerId: string, a: Action, rng: Rng): { state: State; events: GameEvent[] } | ActionError {
  if (s.phase === 'gameOver') return { error: 'ILLEGAL_MOVE', message: 'Das Spiel ist vorbei.' };
  if (a.seq !== s.seq) return { error: 'STALE', message: 'Zu spät, der Tisch hat sich schon bewegt.' };
  const me = s.players[s.current]!;
  if (me.id !== playerId) return { error: 'NOT_YOUR_TURN', message: 'Du bist nicht dran.' };
  if (a.type === 'roll') {
    if (s.phase !== 'rolling') return { error: 'ILLEGAL_MOVE', message: 'Du hast schon gewürfelt.' };
    const roll = rng.int(1, 6);
    const moving: State = { ...s, phase: 'moving', roll };
    const stuck = options(moving).size === 0;
    const events: GameEvent[] = [{ type: 'rolled', player: me.id, roll, stuck }];
    return { state: bump(stuck ? next(s) : moving), events };
  }
  if (a.type === 'move') {
    if (s.phase !== 'moving') return { error: 'ILLEGAL_MOVE', message: 'Erst würfeln.' };
    const path = options(s).get(a.man)?.get(a.to);
    if (!Number.isInteger(a.man) || !Number.isInteger(a.to) || !path) return { error: 'ILLEGAL_MOVE', message: 'Dorthin kann dieser Ritter nicht ziehen.' };
    const b = boardOf(s);
    const man = b.men[a.man]!;
    const hit = land(b, man, a.to);
    const events: GameEvent[] = [
      { type: 'moved', player: me.id, man: a.man, path, victim: hit.victim ? b.men.indexOf(hit.victim) : null, barrier: hit.relocate, won: hit.won },
    ];
    const state: State = { ...s, men: b.men, blocks: [...b.blocks] };
    if (hit.won) {
      events.push({ type: 'gameOver', winner: me.id });
      return { state: bump({ ...state, phase: 'gameOver', winner: me.id }), events };
    }
    return { state: bump(hit.relocate ? { ...state, phase: 'placing' } : next(state)), events };
  }
  if (s.phase !== 'placing') return { error: 'ILLEGAL_MOVE', message: 'Du musst keine Sperre setzen.' };
  if (!Number.isInteger(a.at) || !freeStones(s).includes(a.at)) return { error: 'ILLEGAL_MOVE', message: 'Dorthin darf die Sperre nicht.' };
  return { state: bump(next({ ...s, blocks: [...s.blocks, a.at] })), events: [{ type: 'placed', player: me.id, at: a.at }] };
}

/** what a bot does (or a seat whose player has gone) */
export function botAction(s: State, rng: Rng): Action | null {
  if (s.phase === 'rolling') return { type: 'roll', seq: s.seq };
  const house = s.players[s.current]!.house;
  const b = boardOf(s);
  if (s.phase === 'moving') {
    let best: { man: number; to: number; score: number }[] = [];
    let top = -Infinity;
    for (const [man, found] of options(s)) {
      const from = b.men[man]!.at < 0 ? distance.get(entries[house]!)! + 2 : distance.get(b.men[man]!.at)!;
      for (const [to, path] of found) {
        const victim = b.men.find((m) => m.at === to);
        const score =
          (to === goal ? 1000 : 0) +
          (victim ? 40 + progress({ ...b, men: [victim] }, victim.h) : 0) +
          (s.blocks.includes(to) ? 3 : 0) +
          (from - distance.get(to)!) * 2 +
          path.length * 0 +
          rng.int(0, 9) / 10;
        if (score > top) {
          top = score;
          best = [];
        }
        if (score === top) best.push({ man, to, score });
      }
    }
    const pick = best[rng.int(0, best.length - 1)];
    return pick ? { type: 'move', seq: s.seq, man: pick.man, to: pick.to } : null;
  }
  if (s.phase === 'placing') {
    const free = freeStones(s);
    // in front of the foreign knight who is closest to the gate
    const rivals = b.men.filter((m) => m.h !== house && m.at >= 0);
    const lead = rivals.reduce<Man | null>((a, m) => (!a || distance.get(m.at)! < distance.get(a.at)! ? m : a), null);
    const ahead = lead ? free.filter((k) => distance.get(k)! < distance.get(lead.at)! && distance.get(k)! >= distance.get(lead.at)! - 4) : [];
    const pool = ahead.length ? ahead : free;
    if (!pool.length) return null;
    return { type: 'place', seq: s.seq, at: pool[rng.int(0, pool.length - 1)]! };
  }
  return null;
}

/** ms before the dice for the first turn show, and for every round of them */
const LOTS_IN = 1500;
const LOTS_ROUND = 3000;

/** ms the table animates the events: bots wait for it */
export function animTime(events: GameEvent[]): number {
  let t = 0;
  for (const e of events) {
    if (e.type === 'started') t += e.rounds ? LOTS_IN + e.rounds * LOTS_ROUND : 0;
    if (e.type === 'rolled') t += 1700;
    if (e.type === 'moved') t += 350 + e.path.length * 230 + (e.victim !== null || e.barrier ? 1000 : 0);
    if (e.type === 'placed') t += 700;
  }
  return t;
}

export type View = State;
export const viewFor = (s: State): View => s;

export { HOUSE_COLORS, HOUSE_ORDER, HOUSE_NAMES, KNIGHTS, courts, edges, entries, gate, goal, grove, nodes, refuges, distance, moves, open, land, progress, newBoard } from './board';
export type { Board, Man, Node } from './board';
