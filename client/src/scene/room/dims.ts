// Room dimensions in scene units. The board is 12.4 units (~40 cm) wide, so 1 unit ≈ 3.2 cm.
// The table top is at y = 0 (the game's reference plane); everything else stands below/around it.

/** centimetres -> scene units */
export const CM = 1 / 3.2;

/** floor height: a 75 cm table top sits at y = 0 */
export const FLOOR_Y = -75 * CM;

/** Inner room box (3.40 m x 2.60 m, 2.50 m high). Window wall at -z, door wall at +z. */
export const ROOM = {
  minX: -170 * CM,
  maxX: 170 * CM,
  minZ: -130 * CM,
  maxZ: 130 * CM,
  floor: FLOOR_Y,
  ceil: FLOOR_Y + 250 * CM,
} as const;

/** The game table (top surface at y = 0). The die physics area (±7.5) must stay inside. */
export const TABLE = { w: 104 * CM, d: 78 * CM, thick: 3.6 * CM } as const;

/** Distance the camera keeps from walls, floor and ceiling. */
const WALL_MARGIN = 4.5;

/**
 * How far the camera may go from `from` along the unit vector `dir` before it gets too close to a
 * wall, the ceiling or the floor.
 */
export function roomReach(from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }) {
  let t = Infinity;
  const axis = (p: number, d: number, lo: number, hi: number) => {
    if (d > 1e-6) t = Math.min(t, (hi - WALL_MARGIN - p) / d);
    else if (d < -1e-6) t = Math.min(t, (lo + WALL_MARGIN - p) / d);
  };
  axis(from.x, dir.x, ROOM.minX, ROOM.maxX);
  axis(from.y, dir.y, ROOM.floor, ROOM.ceil);
  axis(from.z, dir.z, ROOM.minZ, ROOM.maxZ);
  return Math.max(1, t);
}
