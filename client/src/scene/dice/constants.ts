// Physical constants of the die and the play area (scene world space: 1 unit = one board field,
// table top y = 0, board top y = BOARD_TOP). Shared by the hold controller, the offscreen
// simulation and the replay, so the die in the hand and the die in flight behave as one object.

import { BOARD_SIZE, BOARD_TOP } from '../layout';
import { roofAt, trayLevel } from '../harbour/plan';
import { onHex } from '../hex';
import { TABLE } from '../room/dims';

export const DIE_SIZE = 0.62;
export const DIE_HALF = DIE_SIZE / 2;
/** rounded edges of the visible die and of its collider */
export const DIE_EDGE_RADIUS = 0.085;

/** Gravity in scene units. A real die (≈ 16 mm) would fall ~6× faster at this scale; this keeps
 *  the flight readable on screen while still looking heavy. */
export const GRAVITY = 58;

/** inner faces of the invisible walls: the edges of the game table (±AREA_X, ±AREA_Z) */
export const AREA_X = TABLE.w / 2 - 0.15;
export const AREA_Z = TABLE.d / 2 - 0.15;
/** the hand (held die) reaches the same table edges as a thrown die */
export const HOLD_X = AREA_X - 0.75;
export const HOLD_Z = AREA_Z - 0.75;
/** height of the hand above the table while holding */
export const HOLD_Y = 2.4;

export const BOARD_HALF = BOARD_SIZE / 2;
export { BOARD_TOP };

/** which board lies on the table (the scene sets it) */
export let diceBoard: 4 | 6 = 4;
/** the harbour town: the die never lands in it, it slides off an unseen roof back onto the table */
export let diceTown = false;
export function setDiceBoard(board: 4 | 6, town = false) {
  diceBoard = board;
  diceTown = town;
}

export function onBoard(x: number, z: number): boolean {
  if (diceTown) return trayLevel(x, z, diceBoard) <= 1;
  return diceBoard === 6 ? onHex(x, z) : Math.abs(x) <= BOARD_HALF && Math.abs(z) <= BOARD_HALF;
}

/** surface height (table or board) under a point */
export function surfaceAt(x: number, z: number): number {
  if (!onBoard(x, z)) return 0;
  return diceTown ? roofAt(trayLevel(x, z, diceBoard)) : BOARD_TOP;
}

/** release speed limits (units/s): a gentle roll … a hard throw */
export const MIN_THROW_SPEED = 1.6;
export const MAX_THROW_SPEED = 17;
export const MAX_SPIN = 38;
