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

import type { ActionKind } from './actions';

/** the four colours of the classic board */
export const COLORS = ['red', 'blue', 'green', 'yellow'] as const;
/** the six of the hexagon board, clockwise */
export const SIX_COLORS = ['red', 'blue', 'orange', 'green', 'yellow', 'purple'] as const;
export type Color = (typeof SIX_COLORS)[number];

/** which board: the classic one for 2–4, or the hexagon for up to 6 */
export type BoardSize = 4 | 6;
export const boardColors = (board?: BoardSize): readonly Color[] => (board === 6 ? SIX_COLORS : COLORS);
/** the order the lobby lists the seats and fills them: the classic four first, the big board adds two */
export const seatOrder = (board?: BoardSize): readonly Color[] => (board === 6 ? [...COLORS, 'orange', 'purple'] : COLORS);
/** every colour has ten track fields of its own */
export const trackLength = (board?: BoardSize) => (board === 6 ? 60 : 40);
export const startOffset = (color: Color, board?: BoardSize) => boardColors(board).indexOf(color) * 10;
/** hexagon only: four fields after every start nobody can be thrown out, and pieces may share the field */
export const isSafeField = (field: number, board?: BoardSize) => board === 6 && field % 10 === 4;

export const PIECES_PER_PLAYER = 4;
export const BASE = -1;
/** first and last goal field (progress), right after the track */
export const goalStart = (board?: BoardSize) => trackLength(board);
export const goalEnd = (board?: BoardSize) => trackLength(board) + 3;

export interface Player {
  id: string; // stable player id (server-issued)
  name: string;
  color: Color;
  isBot: boolean;
  connected: boolean;
}

export type Phase = 'lobby' | 'playing' | 'finished';

// ---------- physical dice ----------
//
// Fairness: the host decides every value. At the start of a human's roll it sends that player a
// private `preroll` with the value. The thrower's browser simulates the physical throw from the
// player's gesture, then picks a constant `faceOffset` rotation for the pip mesh so the face that
// ends up on top shows the value (a cube's collision shape is the same whichever way the pips are
// painted, so the flight stays physically real). The recorded flight is sent with 'roll' and
// replayed by everyone else.

/** Die face convention in the die's local frame (y up): value → outward face normal. */
export const DIE_FACE_NORMALS: Record<number, [number, number, number]> = {
  1: [0, 1, 0],
  6: [0, -1, 0],
  2: [1, 0, 0],
  5: [-1, 0, 0],
  3: [0, 0, 1],
  4: [0, 0, -1],
};

/** Samples per second in a recorded throw. */
export const THROW_FPS = 30;
/** Longest accepted throw recording, in seconds. */
export const THROW_MAX_SECONDS = 8;
/** Floats per frame: x, y, z, qx, qy, qz, qw (scene world space: 1 unit = one board field, board centre = origin,
 *  table top y = 0, board top y = 0.36, board 12.4 × 12.4). */
export const POSE_SIZE = 7;

export interface DiceThrow {
  fps: number; // = THROW_FPS
  /** poses, POSE_SIZE floats per frame, rounded to 4 decimals; the last frame is the die at rest */
  frames: number[];
  /** quaternion (x, y, z, w) applied to the pip mesh inside the body so the resting top face shows the value */
  faceOffset: [number, number, number, number];
}

/** What happened in the last action — drives client animations and toasts. */
export type GameEvent =
  /** `throw` = the thrower's recorded die flight; absent for bots / old clients → clients simulate their own */
  | { type: 'rolled'; color: Color; value: number; throw?: DiceThrow }
  | { type: 'moved'; color: Color; piece: number; from: number; to: number }
  /** `color`'s piece sent back to base from progress `from`; `shot`: by a cannon, not by landing on it */
  | { type: 'captured'; color: Color; piece: number; by: Color; from: number; shot?: boolean }
  /** `color`'s piece landed on a buoy; `done` = it changed something */
  | { type: 'action'; action: ActionKind; field: number; color: Color; piece: number; done: boolean }
  | { type: 'noMove'; color: Color } // rolled but nothing legal
  | { type: 'turnPassed'; to: Color }
  | { type: 'finished'; color: Color; place: number } // a player got all 4 home (quick game: 2)
  | { type: 'gameOver'; ranking: Color[] }
  /** start roll-off: these colours rolled the same highest number and roll again */
  | { type: 'openingTie'; colors: Color[]; value: number }
  /** start roll-off decided: `color` rolled highest and begins */
  | { type: 'openingWinner'; color: Color; value: number; rolls: Partial<Record<Color, number>> };

/** Start roll-off: everyone rolls once, the highest number begins; a tie rolls again among the tied. */
export interface Opening {
  /** this round's rolls (and the final rolls of those already out of the running) */
  rolls: Partial<Record<Color, number>>;
  /** colours still rolling for the start */
  contenders: Color[];
}

export interface GameState {
  /** absent = the classic board */
  board?: BoardSize;
  /** the harbour town instead of the sea chart (looks only) */
  harbour?: boolean;
  /** buoys with actions on the track */
  actions?: boolean;
  /** quick game: two boats home win */
  quick?: boolean;
  /** boats under a Rettungsring: they cannot be thrown out until they move again */
  ringed?: { color: Color; piece: number }[];
  phase: Phase;
  players: Player[]; // seat order = turn order
  /** progress per piece, indexed by colour; only colours in `players` are meaningful */
  pieces: Record<Color, number[]>;
  turn: number; // index into players
  /** last rolled value, null when the current player still has to roll */
  dice: number | null;
  /** rolls left this turn when the player has no piece that can move (3 tries rule) */
  rollsLeft: number;
  /** throws the player has earned on top: a six that lands on "roll again" counts twice */
  extra?: number;
  /** piece indices the current player may move with `dice` (empty when dice is null) */
  legalMoves: number[];
  /** colours in finishing order */
  ranking: Color[];
  /** set while the players roll for who begins; absent/null once the game proper runs */
  opening?: Opening | null;
  /** monotonically increasing; clients use it to detect new state */
  version: number;
}
