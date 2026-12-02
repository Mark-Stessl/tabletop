// Stadtgold attic clubhouse — shared dimensions (scene units). Same scale as the Mensch room:
// 1 unit = 3.2 cm. Table top at y = 0, board (16.3 units ≈ 52 cm) centred at the origin.
// Viewer convention: -z = "top" of the floor plan (big window wall), +z = "bottom" (entry door),
// -x = left (sofa, game shelves), +x = right (snack counter, mini fridge, beanbag).

export const CM = 1 / 3.2;

/** Floor 75 cm below the table top. */
export const FLOOR_Y = -75 * CM;

/** Attic room: 5.4 m wide (x) × 4.6 m deep (z). Knee walls on the left/right (x) sides, ridge along z. */
export const ROOM = {
  w: 540 * CM,
  d: 460 * CM,
  /** height of the vertical knee walls along the left and right sides */
  kneeH: 110 * CM,
  /** ridge height (centre line, running along z) */
  ridgeH: 330 * CM,
  /** flat collar-tie ceiling height in the middle band (exposed beams below it) */
  flatH: 290 * CM,
} as const;

/** Rounded-square gaming table for 8: 150 × 150 cm, corner radius 30 cm, top 4 cm thick. */
export const TABLE = { size: 150 * CM, radius: 30 * CM, thick: 4 * CM } as const;

/** Round rug under the table, Ø 3.2 m. */
export const RUG_R = 160 * CM;

/** Chairs: 8 around the table (2 per side, matching the floor plan's arrangement). */
export const CHAIR = { seatH: 46 * CM, backH: 86 * CM, w: 46 * CM, d: 50 * CM } as const;

/** Camera must stay this far from walls, roof slopes, beams and floor. */
export const CAMERA_CLEARANCE = 15 * CM;

// ---- derived attic shape (scene units) -------------------------------------------------------
// Cross-section (looking along z): vertical knee walls at x = ±HALF_W up to KNEE_Y, roof slopes
// rising towards the centre, cut off by the flat collar-tie ceiling at FLAT_Y for |x| <= FLAT_HALF.

export const HALF_W = ROOM.w / 2;
export const HALF_D = ROOM.d / 2;
/** top of the knee walls (where the roof slopes start) */
export const KNEE_Y = FLOOR_Y + ROOM.kneeH;
/** flat collar-band ceiling */
export const FLAT_Y = FLOOR_Y + ROOM.flatH;
/** rise of the roof slope per unit run (≈ 39°) */
export const ROOF_PITCH = (ROOM.ridgeH - ROOM.kneeH) / HALF_W;
/** half width of the flat ceiling band (where the slopes meet it) */
export const FLAT_HALF = HALF_W - (ROOM.flatH - ROOM.kneeH) / ROOF_PITCH;

/** Height of the finished ceiling surface (slope plaster or flat band) above x. */
export function ceilingAt(x: number) {
  return Math.min(FLAT_Y, KNEE_Y + (HALF_W - Math.abs(x)) * ROOF_PITCH);
}

/** Exposed timber framing (sizes in scene units). */
export const TIMBER = {
  /** rafters: width along z, depth perpendicular to the slope (they hang below the plaster) */
  rafter: { w: 8 * CM, d: 16 * CM },
  /** rafter centre lines along z (pairs, one on each slope; a collar beam joins every pair) */
  rafterZ: [-172.5, -103.5, -34.5, 34.5, 103.5, 172.5].map((z) => z * CM),
  /** collar beams under the flat ceiling (same width as the rafters) */
  collar: { h: 18 * CM },
  /** purlins: long beams along z under the collar ends, carrying the rafters */
  purlin: { w: 14 * CM, h: 18 * CM },
  /** wall plate on top of each knee wall */
  plate: { w: 16 * CM, h: 17 * CM },
} as const;

/** Purlin centre |x| and underside height (pendant lamps may hang from it). */
export const PURLIN_X = FLAT_HALF + (TIMBER.collar.h - TIMBER.rafter.d * Math.hypot(1, ROOF_PITCH)) / ROOF_PITCH - TIMBER.purlin.w / 2;
export const PURLIN_BOTTOM_Y = FLAT_Y - TIMBER.collar.h - TIMBER.purlin.h;

/**
 * Pendant lamps over the table: two lamps hanging from the purlins at z = 0. `y` is the light
 * centre (bulb) — the lighting places its warm point lights here; the furniture builder models the
 * shades around it (shade radius ≈ `shadeR`, keep the shade bottom near y - 2). The camera keeps
 * clear of a vertical column of radius shadeR + CAMERA_CLEARANCE around each lamp above the shade.
 */
export const PENDANTS = {
  positions: [
    [-PURLIN_X, 44, 0],
    [PURLIN_X, 44, 0],
  ] as [number, number, number][],
  shadeR: 14 * CM,
  /** cord top (purlin underside) */
  topY: PURLIN_BOTTOM_Y,
} as const;

/**
 * Free zone for the camera besides the attic shell: keeps it away from tall furniture along the
 * walls (shelves, counter, fridge) and above chair backs and counter tops.
 */
export const CAMERA_ZONE = {
  /** |x| limit (≈ 60 cm in from the knee walls) */
  x: HALF_W - 60 * CM,
  /** |z| limit (≈ 60 cm in from the gable walls) */
  z: HALF_D - 60 * CM,
  /**
   * lowest camera height by horizontal distance from the table centre: over the table, over the
   * chair backs, and further out over sofa backs / counter tops (~1 m) — always + clearance
   */
  minY: [
    { r: 0, y: 2 },
    { r: TABLE.size / 2 - 3 * CM, y: FLOOR_Y + CHAIR.backH + CAMERA_CLEARANCE },
    { r: 140 * CM, y: FLOOR_Y + 100 * CM + CAMERA_CLEARANCE },
  ] as { r: number; y: number }[],
  /** highest camera height: purlin / collar undersides - clearance */
  maxY: PURLIN_BOTTOM_Y - CAMERA_CLEARANCE,
} as const;
