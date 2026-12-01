// Mensch ärgere dich nicht — shared game types.
//
// Board model
// - Main track: 40 fields, absolute index 0..39, clockwise.
// - Each colour enters the track at its START_OFFSET (red 0, blue 10, green 20, yellow 30).
// - A piece's position is stored as *progress* relative to its own colour:
//     -1        = in the base (Haus)
//      0..39    = on the track, 0 = own start field
//     40..43    = in the goal (Ziel), 40 = first goal field, 43 = last
// - Absolute track field = (START_OFFSET[color] + progress) % 40  (only for 0..39).

export const COLORS = ['red', 'blue', 'green', 'yellow'] as const;
export type Color = (typeof COLORS)[number];

export const START_OFFSET: Record<Color, number> = { red: 0, blue: 10, green: 20, yellow: 30 };
export const TRACK_LENGTH = 40;
export const PIECES_PER_PLAYER = 4;
export const BASE = -1;
export const GOAL_START = 40; // progress 40..43
export const GOAL_END = 43;

export interface Player {
  id: string; // stable player id (server-issued)
  name: string;
  color: Color;
  isBot: boolean;
  connected: boolean;
}

export type Phase = 'lobby' | 'playing' | 'finished';

/** What happened in the last action — drives client animations and toasts. */
export type GameEvent =
  | { type: 'rolled'; color: Color; value: number }
  | { type: 'moved'; color: Color; piece: number; from: number; to: number }
  | { type: 'captured'; color: Color; piece: number; by: Color } // `color`'s piece sent back to base
  | { type: 'noMove'; color: Color } // rolled but nothing legal
  | { type: 'turnPassed'; to: Color }
  | { type: 'finished'; color: Color; place: number } // a player got all 4 home
  | { type: 'gameOver'; ranking: Color[] };

export interface GameState {
  phase: Phase;
  players: Player[]; // seat order = turn order
  /** progress per piece, indexed by colour; only colours in `players` are meaningful */
  pieces: Record<Color, number[]>;
  turn: number; // index into players
  /** last rolled value, null when the current player still has to roll */
  dice: number | null;
  /** rolls left this turn when the player has no piece that can move (3 tries rule) */
  rollsLeft: number;
  /** piece indices the current player may move with `dice` (empty when dice is null) */
  legalMoves: number[];
  /** colours in finishing order */
  ranking: Color[];
  /** monotonically increasing; clients use it to detect new state */
  version: number;
}
