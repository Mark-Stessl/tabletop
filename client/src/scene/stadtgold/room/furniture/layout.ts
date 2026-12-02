// Shared layout numbers for the attic furniture (scene units, 1 unit = 3.2 cm). Floor at F, table
// top at y = 0. -x = left wall (sofa, game shelf), +x = right wall (snack counter, fridge,
// beanbag), -z = window wall (kept clear), +z = entry wall (door in the +x corner, kept clear).

import { CM, FLOOR_Y, PENDANTS, ROOM, RUG_R, TABLE, TIMBER } from '../dims';
import type { V3 } from '../../../room/kit';

export const F = FLOOR_Y;
/** Inner wall faces. */
export const HX = ROOM.w / 2;
export const HZ = ROOM.d / 2;
/** Furniture keeps this far from the walls (skirting board). */
export const WALL_GAP = 0.8;

/** Rug: a low-pile disc, everything on it stands on its top. */
export const RUG_T = 0.4;
export const RUG_TOP = F + RUG_T;
export { RUG_R, TABLE, CM };

const SLOPE = (ROOM.ridgeH - ROOM.kneeH) / HX;

/**
 * Underside of the roof (world y) above x: the slope runs from the knee-wall top up to the ridge,
 * cut by the flat collar-tie ceiling. Anything along the side walls stays below this (with margin
 * for rafters).
 */
export function roofY(x: number) {
  return F + Math.min(ROOM.flatH, ROOM.kneeH + (HX - Math.abs(x)) * SLOPE);
}

/** Exposed rafters hang this far (vertically) below the slope's plaster. */
export const RAFTER_DROP = TIMBER.rafter.d * Math.hypot(1, (ROOM.ridgeH - ROOM.kneeH) / (ROOM.w / 2));

/** Pendant lamps (shell builder's PENDANTS): bulb positions; shades are modelled around them. */
export const PENDANT_BULBS: V3[] = PENDANTS.positions.map((p) => [p[0], p[1], p[2]]);

/** Sofa against the left wall (z range) and the game shelf further toward +z. */
export const SOFA = { z0: -47, z1: 15, depth: 90 * CM };
export const SHELF = { z0: 22, z1: 22 + 90 * CM, depth: 36 * CM };
/** Snack counter, fridge and beanbag along the right wall. */
export const COUNTER = { z0: -46, z1: -46 + 110 * CM, depth: 45 * CM, h: 90 * CM };
export const FRIDGE = { z0: -9, z1: -9 + 50 * CM, depth: 55 * CM, h: 85 * CM };
export const BEANBAG = { x: 63.5, z: 23, r: 15 };
