// Physical constants of the die and the play area (scene world space: 1 unit = one board field,
// table top y = 0, board top y = BOARD_TOP). Shared by the hold controller, the offscreen
// simulation and the replay, so the die in the hand and the die in flight behave as one object.

import { BOARD_SIZE, BOARD_TOP } from '../layout';

export const DIE_SIZE = 0.62;
export const DIE_HALF = DIE_SIZE / 2;
/** rounded edges of the visible die and of its collider */
export const DIE_EDGE_RADIUS = 0.085;

/** Gravity in scene units. A real die (≈ 16 mm) would fall ~6× faster at this scale; this keeps
 *  the flight readable on screen while still looking heavy. */
export const GRAVITY = 58;

/** inner faces of the invisible walls around the play area (±AREA on x and z) */
export const AREA = 7.45;
/** the held die's centre stays this far inside the walls */
export const HOLD_LIMIT = AREA - 0.75;
/** height of the hand above the table while holding */
export const HOLD_Y = 2.4;

export const BOARD_HALF = BOARD_SIZE / 2;
export { BOARD_TOP };

/** surface height (table or board) under a point */
export function surfaceAt(x: number, z: number): number {
  return Math.abs(x) <= BOARD_HALF && Math.abs(z) <= BOARD_HALF ? BOARD_TOP : 0;
}

/** release speed limits (units/s): a gentle roll … a hard throw */
export const MIN_THROW_SPEED = 1.6;
export const MAX_THROW_SPEED = 17;
export const MAX_SPIN = 38;
