// Seeschlacht: battleships for two on a 10 x 10 sea. Each captain places five ships (5, 4, 3, 3, 2),
// then they shoot in turns; whoever hits shoots again. The last fleet afloat wins. Pure rules, no I/O:
// the host's room (room/seeschlacht.ts) owns the randomness and the clock.

import type { Rng } from '../stadtgold/rng';

export const SIZE = 10;
export const CELLS = SIZE * SIZE;
export const SHIP_NAMES = ['Flugzeugträger', 'Schlachtschiff', 'Kreuzer', 'U-Boot', 'Zerstörer'] as const;
export const SHIP_LENGTHS = [5, 4, 3, 3, 2] as const;
export const SE_PLAYERS = 2;
export const BOT_LEVELS = ['easy', 'medium', 'hard'] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

/** column, row, vertical (0 = lies left to right, 1 = top to bottom) */
export type Placement = [x: number, y: number, v: 0 | 1];
export type Fleet = Placement[];

/** the cells of ship `i` placed at `p` (cell = 10 * row + column) */
export function shipCells([x, y, v]: Placement, i: number): number[] {
  return Array.from({ length: SHIP_LENGTHS[i]! }, (_, j) => SIZE * (y + v * j) + x + (1 - v) * j);
}

export function fits(fleet: readonly (Placement | undefined)[], i: number, p: Placement): boolean {
  const [x, y, v] = p;
  if (![x, y].every(Number.isInteger) || (v !== 0 && v !== 1)) return false;
  const len = SHIP_LENGTHS[i]!;
  if (x < 0 || y < 0 || x + (v ? 1 : len) > SIZE || y + (v ? len : 1) > SIZE) return false;
  const area = new Set(shipCells(p, i));
  return !fleet.some((q, j) => j !== i && q && shipCells(q, j).some((n) => area.has(n)));
}

export function validFleet(f: unknown): f is Fleet {
  if (!Array.isArray(f) || f.length !== SHIP_LENGTHS.length) return false;
  const placed: Placement[] = [];
  for (let i = 0; i < f.length; i++) {
    const p = f[i] as Placement;
    if (!Array.isArray(p) || p.length !== 3 || !fits(placed.concat(Array(SHIP_LENGTHS.length - placed.length).fill(undefined)), i, p)) return false;
    placed.push(p);
  }
  return true;
}

export function randomFleet(rng: Rng): Fleet {
  const fleet: Fleet = [];
  for (let i = 0; i < SHIP_LENGTHS.length; i++) {
    const choices: Placement[] = [];
    for (let n = 0; n < CELLS; n++) for (const v of [0, 1] as const) if (fits(fleet, i, [n % SIZE, Math.floor(n / SIZE), v])) choices.push([n % SIZE, Math.floor(n / SIZE), v]);
    fleet.push(choices[rng.int(0, choices.length - 1)]!);
  }
  return fleet;
}

export const shipAt = (fleet: Fleet, n: number): number => fleet.findIndex((p, i) => shipCells(p, i).includes(n));
const isSunk = (fleet: Fleet, i: number, shots: readonly number[]): boolean => shipCells(fleet[i]!, i).every((n) => shots.includes(n));
export const shipsLeft = (fleet: Fleet, shots: readonly number[]): number => fleet.filter((_, i) => !isSunk(fleet, i, shots)).length;
export const label = (n: number): string => 'ABCDEFGHIJ'[n % SIZE]! + (Math.floor(n / SIZE) + 1);

// ---------- state ----------

export interface Player {
  id: string;
  name: string;
  color: string;
  /** null until the captain has placed the fleet */
  fleet: Fleet | null;
  /** the cells this captain has shot at, in order */
  shots: number[];
}

export type Phase = 'placing' | 'battle' | 'gameOver';

export interface State {
  phase: Phase;
  players: [Player, Player];
  /** whose shot it is (battle) */
  current: number;
  /** counts every accepted action; actions carry it so late ones are refused */
  seq: number;
  winner: string | null;
  /** how many shots in a row the current captain has hit (for the table's drama) */
  streak: number;
}

export type Action = { type: 'place'; seq: number; fleet: Fleet } | { type: 'fire'; seq: number; cell: number };

export type ShotResult = 'miss' | 'hit' | 'sunk';

export type GameEvent =
  | { type: 'started'; players: [string, string] }
  | { type: 'placed'; player: string }
  | { type: 'turnStarted'; player: string }
  | { type: 'shot'; by: string; target: string; cell: number; result: ShotResult; ship?: number; again: boolean }
  | { type: 'gameOver'; winner: string; loser: string; shots: number };

export type ErrorCode = 'NOT_YOUR_TURN' | 'ILLEGAL' | 'STALE';
export type Result = { state: State; events: GameEvent[] } | { error: ErrorCode; message: string };

export function isError(r: Result): r is Extract<Result, { error: ErrorCode }> {
  return 'error' in r;
}

export function createGame(seats: { id: string; name: string; color: string }[], rng: Rng): State {
  if (seats.length !== SE_PLAYERS) throw new Error('Seeschlacht is for two captains');
  const mk = (s: { id: string; name: string; color: string }): Player => ({ ...s, fleet: null, shots: [] });
  const a = mk(seats[0]!);
  const b = mk(seats[1]!);
  // who shoots first is drawn
  return { phase: 'placing', players: [a, b], current: rng.int(0, 1), seq: 0, winner: null, streak: 0 };
}

const other = (i: number) => 1 - i;

export function applyAction(state: State, playerId: string, action: Action): Result {
  if (state.phase === 'gameOver') return { error: 'ILLEGAL', message: 'Das Spiel ist vorbei.' };
  if (action.seq !== state.seq) return { error: 'STALE', message: 'Der Tisch hat sich inzwischen verändert.' };
  const me = state.players.findIndex((p) => p.id === playerId);
  if (me < 0) return { error: 'ILLEGAL', message: 'Du sitzt nicht an diesem Tisch.' };

  if (action.type === 'place') {
    if (state.phase !== 'placing') return { error: 'ILLEGAL', message: 'Die Flotte steht schon.' };
    if (state.players[me]!.fleet) return { error: 'ILLEGAL', message: 'Deine Flotte steht schon.' };
    if (!validFleet(action.fleet)) return { error: 'ILLEGAL', message: 'So kann die Flotte nicht stehen.' };
    const players = state.players.map((p, i) => (i === me ? { ...p, fleet: action.fleet.map((s) => [...s] as Placement) } : p)) as [Player, Player];
    const events: GameEvent[] = [{ type: 'placed', player: playerId }];
    const both = players.every((p) => p.fleet);
    if (both) events.push({ type: 'turnStarted', player: players[state.current]!.id });
    return { state: { ...state, players, seq: state.seq + 1, phase: both ? 'battle' : 'placing' }, events };
  }

  if (state.phase !== 'battle') return { error: 'ILLEGAL', message: 'Es wird noch aufgestellt.' };
  if (state.current !== me) return { error: 'NOT_YOUR_TURN', message: 'Der Gegner ist am Zug.' };
  const { cell } = action;
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS) return { error: 'ILLEGAL', message: 'Dieses Feld gibt es nicht.' };
  const shooter = state.players[me]!;
  if (shooter.shots.includes(cell)) return { error: 'ILLEGAL', message: 'Dort hast du schon hingeschossen.' };
  const target = state.players[other(me)]!;
  const shots = [...shooter.shots, cell];
  const i = shipAt(target.fleet!, cell);
  const result: ShotResult = i < 0 ? 'miss' : isSunk(target.fleet!, i, shots) ? 'sunk' : 'hit';
  const won = result === 'sunk' && shipsLeft(target.fleet!, shots) === 0;
  const again = result !== 'miss' && !won;
  const players = state.players.map((p, k) => (k === me ? { ...p, shots } : p)) as [Player, Player];
  const events: GameEvent[] = [{ type: 'shot', by: shooter.id, target: target.id, cell, result, ...(result === 'sunk' ? { ship: i } : {}), again }];
  if (won) {
    events.push({ type: 'gameOver', winner: shooter.id, loser: target.id, shots: shots.length });
    return { state: { ...state, players, phase: 'gameOver', winner: shooter.id, seq: state.seq + 1, streak: 0 }, events };
  }
  const next = again ? me : other(me);
  if (!again) events.push({ type: 'turnStarted', player: players[next]!.id });
  return { state: { ...state, players, current: next, seq: state.seq + 1, streak: again ? state.streak + 1 : 0 }, events };
}

// ---------- what each captain may see ----------

export interface ShotView {
  cell: number;
  result: ShotResult;
}
export interface PlayerView {
  id: string;
  name: string;
  color: string;
  ready: boolean;
  /** the shots this captain fired, with what they hit */
  shots: ShotView[];
  shipsLeft: number | null;
}
export interface View {
  phase: Phase;
  players: [PlayerView, PlayerView];
  current: number;
  seq: number;
  winner: string | null;
  streak: number;
  /** my own fleet (always), the enemy's only once the game is over */
  mine: Fleet | null;
  /** the enemy ships that are sunk (or all of them at the end), as placements with their index */
  enemy: { ship: number; at: Placement; sunk: boolean }[];
}

export function viewFor(s: State, playerId: string): View {
  const me = s.players.findIndex((p) => p.id === playerId);
  const players = s.players.map((p, i) => {
    const foe = s.players[other(i)]!;
    const shots: ShotView[] = p.shots.map((cell) => {
      if (!foe.fleet) return { cell, result: 'miss' as const };
      const k = shipAt(foe.fleet, cell);
      return { cell, result: k < 0 ? ('miss' as const) : isSunk(foe.fleet, k, p.shots) ? ('sunk' as const) : ('hit' as const) };
    });
    return { id: p.id, name: p.name, color: p.color, ready: !!p.fleet, shots, shipsLeft: foe.fleet ? shipsLeft(foe.fleet, p.shots) : null };
  }) as [PlayerView, PlayerView];
  const foe = me >= 0 ? s.players[other(me)]! : null;
  const mine = me >= 0 ? s.players[me]!.fleet : null;
  const enemy: View['enemy'] = [];
  if (foe?.fleet && me >= 0) {
    const myShots = s.players[me]!.shots;
    foe.fleet.forEach((at, ship) => {
      const sunk = isSunk(foe.fleet!, ship, myShots);
      if (sunk || s.phase === 'gameOver') enemy.push({ ship, at, sunk });
    });
  }
  return { phase: s.phase, players, current: s.current, seq: s.seq, winner: s.winner, streak: s.streak, mine, enemy };
}

/** events as one captain may see them: the sunk ship's index only tells the type, which both see anyway */
export const eventsFor = (events: GameEvent[]): GameEvent[] => events;

/** how long the table needs to show these events (bots wait for it) */
export function animTime(events: GameEvent[]): number {
  let t = 0;
  for (const e of events) {
    if (e.type === 'shot') t += e.result === 'sunk' ? 2600 : e.result === 'hit' ? 1700 : 1300;
    else if (e.type === 'gameOver') t += 1500;
  }
  return t;
}

// ---------- bots ----------

/** cells a hunting bot likes: along a line of two hits, otherwise around a lone hit (a ship that is not sunk yet) */
function huntCells(foe: Fleet, shots: readonly number[]): number[] {
  const hits = new Set(
    shots.filter((n) => {
      const i = shipAt(foe, n);
      return i >= 0 && !isSunk(foe, i, shots);
    }),
  );
  const step = (n: number, d: number): number | null => {
    const k = n + d;
    if (k < 0 || k >= CELLS) return null;
    if (Math.abs(d) === 1 && Math.floor(k / SIZE) !== Math.floor(n / SIZE)) return null;
    return k;
  };
  const open = new Set<number>();
  for (const n of hits) {
    const dirs = [-SIZE, SIZE, -1, 1];
    const lined = dirs.filter((d) => step(n, d) !== null && hits.has(step(n, d)!));
    for (const d of lined.length ? lined : dirs) {
      let k: number | null = n;
      while (k !== null && (k === n || hits.has(k))) k = step(k, d);
      if (k !== null && !shots.includes(k) && !hits.has(k)) open.add(k);
    }
  }
  return [...open];
}

export function botFire(state: State, rng: Rng, level: BotLevel): number {
  const me = state.players[state.current]!;
  const foe = state.players[other(state.current)]!.fleet!;
  const free = Array.from({ length: CELLS }, (_, n) => n).filter((n) => !me.shots.includes(n));
  const pick = (a: number[]) => a[rng.int(0, a.length - 1)]!;
  if (level === 'easy') return pick(free);
  const hunt = huntCells(foe, me.shots);
  if (hunt.length) return pick(hunt);
  if (level === 'medium') return pick(free);
  // hard: a chequerboard finds every ship of two or more cells fastest
  const board = free.filter((n) => (Math.floor(n / SIZE) + (n % SIZE)) % 2 === 0);
  return pick(board.length ? board : free);
}

export function botAction(state: State, rng: Rng, level: BotLevel, botId: string): Action | null {
  const i = state.players.findIndex((p) => p.id === botId);
  if (i < 0 || state.phase === 'gameOver') return null;
  if (state.phase === 'placing') return state.players[i]!.fleet ? null : { type: 'place', seq: state.seq, fleet: randomFleet(rng) };
  if (state.current !== i) return null;
  return { type: 'fire', seq: state.seq, cell: botFire(state, rng, level) };
}
