// Physical constants of the Stadtgold dice and their play area (scene world space: 1 unit = 3.2 cm,
// table top y = 0, board about 21.2 × 21.2 centred on the origin, board top y = BOARD_TOP). Shared by
// the hand, the offscreen simulation and the replay, so the dice in the hand and in flight behave
// as the same objects. The Mensch die (../dice) has its own constants and stays untouched.

import { SG_DICE_AREA } from '@tabletop/shared';
import { BOARD_SIZE, BOARD_TOP, TOKEN_H } from '../stadtgold/geometry';

/** dice thrown together */
export const DICE_COUNT = 2;

export const DIE_SIZE = 0.5;
export const DIE_HALF = DIE_SIZE / 2;
/** rounded edges of the visible dice and of their colliders */
export const DIE_EDGE_RADIUS = 0.07;

/** Gravity in scene units (a little slower than real at this scale, so the flight stays readable). */
export const GRAVITY = 52;

/** inner faces of the invisible walls around the play area (±AREA on x and z), = host validation box */
export const AREA = SG_DICE_AREA;
/** the dice in the hand stay this far inside the walls */
export const HOLD_LIMIT = AREA - 0.9;
/** height of the hand above the table while holding */
export const HOLD_Y = 2.6;

export const BOARD_HALF = BOARD_SIZE / 2;
export { BOARD_TOP };

/** surface height (table or board) under a point */
export function surfaceAt(x: number, z: number): number {
  return Math.abs(x) <= BOARD_HALF && Math.abs(z) <= BOARD_HALF ? BOARD_TOP : 0;
}

/** release speed limits (units/s): a gentle roll … a hard throw */
export const MIN_THROW_SPEED = 1.8;
export const MAX_THROW_SPEED = 19;
export const MAX_SPIN = 40;

/** tokens on the board are bumped into as upright cylinders of this size */
export const TOKEN_OBSTACLE_R = 0.24;
export const TOKEN_OBSTACLE_H = TOKEN_H;

/** two dice in the hand keep their centres at least this far apart (a cube's rough round size) */
export const MIN_GAP = DIE_SIZE * 1.18;
