// Eichhörnchenalarm: pure rules. The oak is built from a seed (every table builds the same tree and drops
// the same squirrels), so only seed and moves cross the wire. The physics runs in the browsers; the host's
// table reports how many squirrels hit the ground (`done`).
//
// Rules
// - 2-6 players. The oak has 5 / 7 / 9 levels of 6 branches each and one squirrel per branch.
// - On your turn you roll a branch colour and pull one branch of that colour on the highest matching level.
//   If that colour is gone you sit out.
// - Every squirrel that falls to the ground counts for you. The fewest squirrels wins.

import type { Rng } from '../stadtgold/rng';
import { createRng } from '../stadtgold/rng';

export const EC_MIN_PLAYERS = 2;
export const EC_MAX_PLAYERS = 6;
export const EC_COLORS = ['Rot', 'Blau', 'Orange'] as const;

export interface Rod {
  angle: number;
  offset: number;
  level: number;
  color: number;
  y: number;
}
export interface Pet {
  x: number;
  z: number;
  yaw: number;
  spin: number;
  release: number;
}
export interface Layout {
  rods: Rod[];
  pets: Pet[];
  levels: number;
  extra: number;
}

export function levelsFor(count: number): number {
  return count <= 3 ? 5 : count <= 5 ? 7 : 9;
}

/** The oak for `count` players. Same seed, same tree, same falling squirrels. */
export function layout(count: number, seed: number): Layout {
  const rng = createRng(seed);
  const random = () => rng.int(0, 1_000_000) / 1_000_000;
  const levels = levelsFor(count);
  const extra = (levels - 5) * 1.48;
  const rods: Rod[] = [];
  for (let level = 0; level < levels; level++) {
    const bag = [0, 0, 1, 1, 2, 2];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * i) / 3 + level * 0.24;
      const color = bag.splice(Math.floor(random() * bag.length), 1)[0]!;
      rods.push({ angle, offset: 0.46, level, color, y: 1.62 + level * 1.48 + (i % 3) * 0.153 });
    }
  }
  // random release lanes, independent of which branches will catch the toys
  const pets: Pet[] = [];
  for (let wave = 0; wave < levels; wave++) {
    const phase = random() * Math.PI * 2;
    for (let i = 0; i < 6; i++) {
      const angle = phase + (i * Math.PI) / 3 + (random() - 0.5) * 0.24;
      const radius = 0.91 + random() * 0.55;
      pets.push({
        x: Math.sin(angle) * radius,
        z: Math.cos(angle) * radius,
        yaw: angle + (random() - 0.5) * 1.6,
        spin: random() * 3 - 1.5,
        release: wave * 37 + Math.floor(random() * 9),
      });
    }
  }
  return { rods, pets, levels, extra };
}

export interface Player {
  id: string;
  name: string;
  color: string;
}

/** filling: the squirrels drop into the oak · rolling: colour die · pulling: pick a branch · moving: the host's table simulates the pull */
export type Phase = 'filling' | 'rolling' | 'pulling' | 'moving' | 'gameOver';

export interface Move {
  rod: number;
  sign: 1 | -1;
  /** seat index of the player who pulled */
  by: number;
}

export interface State {
  players: Player[];
  seed: number;
  phase: Phase;
  current: number;
  /** per player: squirrels that hit the ground on their pulls */
  points: number[];
  /** per branch: still in the tree */
  live: boolean[];
  /** the pulls so far, in order: every table replays them on its own oak */
  moves: Move[];
  /** rolled colour, -1 before the roll */
  color: number;
  total: number;
  winners: string[];
  /** bumps with every accepted action */
  seq: number;
}

export type Action =
  | { type: 'roll'; seq: number }
  | { type: 'take'; seq: number; rod: number; sign: 1 | -1 }
  /** host's table only: the oak has filled up */
  | { type: 'ready'; seq: number }
  /** host's table only: the last pull is over, `scored` squirrels fell to the ground */
  | { type: 'done'; seq: number; scored: number };

export type GameEvent =
  | { type: 'started'; players: string[] }
  | { type: 'rolled'; player: string; color: number; skipped: boolean }
  | { type: 'took'; player: string; rod: number; sign: 1 | -1 }
  | { type: 'scored'; player: string; scored: number }
  | { type: 'gameOver'; winners: string[] };

export type ErrorKind = 'NOT_YOUR_TURN' | 'ILLEGAL_MOVE' | 'STALE';
export interface ActionError {
  error: ErrorKind;
  message: string;
}
export const isError = (r: unknown): r is ActionError => typeof r === 'object' && r !== null && 'error' in r;

export function createGame(players: Player[], rng: Rng): State {
  const seed = rng.int(1, 2_000_000_000);
  const { rods, pets } = layout(players.length, seed);
  return {
    players,
    seed,
    phase: 'filling',
    current: 0,
    points: players.map(() => 0),
    live: rods.map(() => true),
    moves: [],
    color: -1,
    total: pets.length,
    winners: [],
    seq: 0,
  };
}

/** The branches the rolled colour may pull: that colour, on the highest level that still has one. */
export function choices(rods: readonly Rod[], live: readonly boolean[], color: number): number[] {
  const valid = rods.map((r, i) => i).filter((i) => live[i] && rods[i]!.color === color);
  if (!valid.length) return [];
  const top = Math.max(...valid.map((i) => rods[i]!.level));
  return valid.filter((i) => rods[i]!.level === top);
}

export function legalRods(s: State): number[] {
  return choices(layout(s.players.length, s.seed).rods, s.live, s.color);
}

function bump(s: State): State {
  return { ...s, seq: s.seq + 1 };
}

/** `asHost`: the actor is the room host (the only one who may report the physics). */
export function applyAction(s: State, playerId: string, a: Action, rng: Rng, asHost: boolean): { state: State; events: GameEvent[] } | ActionError {
  if (s.phase === 'gameOver') return { error: 'ILLEGAL_MOVE', message: 'Das Spiel ist vorbei.' };
  if (a.seq !== s.seq) return { error: 'STALE', message: 'Zu spät, der Tisch hat sich schon bewegt.' };
  const me = s.players[s.current]!;
  if (a.type === 'ready') {
    if (!asHost || s.phase !== 'filling') return { error: 'ILLEGAL_MOVE', message: 'Das geht gerade nicht.' };
    return { state: bump({ ...s, phase: 'rolling' }), events: [] };
  }
  if (a.type === 'done') {
    if (!asHost || s.phase !== 'moving') return { error: 'ILLEGAL_MOVE', message: 'Das geht gerade nicht.' };
    const left = s.total - s.points.reduce((x, y) => x + y, 0);
    const scored = Number.isInteger(a.scored) ? Math.max(0, Math.min(left, a.scored)) : 0;
    const points = s.points.map((p, i) => (i === s.current ? p + scored : p));
    const events: GameEvent[] = [{ type: 'scored', player: me.id, scored }];
    // over when the tree is empty, or earlier: even with every squirrel still up there the leader stays ahead
    const still = s.total - points.reduce((x, y) => x + y, 0);
    const [min = 0, second = Infinity] = [...points].sort((x, y) => x - y);
    if (still <= 0 || min + still < second) {
      const winners = s.players.filter((_, i) => points[i] === min).map((p) => p.id);
      events.push({ type: 'gameOver', winners });
      return { state: bump({ ...s, points, phase: 'gameOver', winners, color: -1 }), events };
    }
    return { state: bump({ ...s, points, phase: 'rolling', color: -1, current: (s.current + 1) % s.players.length }), events };
  }
  if (me.id !== playerId) return { error: 'NOT_YOUR_TURN', message: 'Du bist nicht dran.' };
  if (a.type === 'roll') {
    if (s.phase !== 'rolling') return { error: 'ILLEGAL_MOVE', message: 'Du hast schon gewürfelt.' };
    const color = rng.int(0, 2);
    const { rods } = layout(s.players.length, s.seed);
    const any = choices(rods, s.live, color).length > 0;
    const events: GameEvent[] = [{ type: 'rolled', player: me.id, color, skipped: !any }];
    if (any) return { state: bump({ ...s, phase: 'pulling', color }), events };
    return { state: bump({ ...s, phase: 'rolling', color: -1, current: (s.current + 1) % s.players.length }), events };
  }
  if (s.phase !== 'pulling') return { error: 'ILLEGAL_MOVE', message: 'Erst würfeln.' };
  if (!Number.isInteger(a.rod) || (a.sign !== 1 && a.sign !== -1)) return { error: 'ILLEGAL_MOVE', message: 'Dieser Ast geht nicht.' };
  if (!legalRods(s).includes(a.rod)) return { error: 'ILLEGAL_MOVE', message: 'Diesen Ast darfst du nicht ziehen.' };
  const live = s.live.map((l, i) => (i === a.rod ? false : l));
  return {
    state: bump({ ...s, phase: 'moving', live, moves: [...s.moves, { rod: a.rod, sign: a.sign, by: s.current }] }),
    events: [{ type: 'took', player: me.id, rod: a.rod, sign: a.sign }],
  };
}

/** What a bot does when it is its turn (the host's table reports `ready` and `done`). */
export function botAction(s: State, rng: Rng): Action | null {
  if (s.phase === 'rolling') return { type: 'roll', seq: s.seq };
  if (s.phase !== 'pulling') return null;
  const opts = legalRods(s);
  if (!opts.length) return null;
  return { type: 'take', seq: s.seq, rod: opts[rng.int(0, opts.length - 1)]!, sign: rng.int(0, 1) ? 1 : -1 };
}

/** ms the table animates the events: bots wait for it */
export function animTime(events: GameEvent[]): number {
  return events.some((e) => e.type === 'rolled') ? 900 : 0;
}

export type View = State;
export const viewFor = (s: State): View => s;
