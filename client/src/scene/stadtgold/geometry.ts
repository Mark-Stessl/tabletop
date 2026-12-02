// Stadtgold board geometry: where every one of the 40 spaces lies in the world, which way it faces,
// and where tokens stand on it. Everything later stages place on the board (characters, houses,
// flags, money, cards) should go through these helpers.
//
// World frame: the table top is y = 0, the board is centred on the origin, the default viewer sits
// on +z ("bottom" side). Engine index order, classic layout:
//   0 (Start)        bottom-right corner, then 1..9 along the bottom row right -> left,
//   10 (jail)        bottom-left corner, then 11..19 up the left side,
//   20 (rest stop)   top-left corner, then 21..29 along the top left -> right,
//   30 (go to jail)  top-right corner, then 31..39 down the right side.
//
// Every side has a local frame: local +z points outward (toward the people sitting on that side),
// local +x is their right hand. A side space spans x in [-w/2, w/2] and z in [-d/2 (inner edge),
// d/2 (outer edge)]; its colour bar sits at the inner edge.

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];

/** width of a side space (along the board edge) */
export const SPACE_W = 1.3;
/** corner size = depth of a side space */
export const CORNER = 2.1;
/** printed area (the 40 spaces + centre), square */
export const PRINT_SIZE = 2 * CORNER + 9 * SPACE_W;
export const HALF = PRINT_SIZE / 2;
/** half of the centre panel (inside the ring of spaces) */
export const INNER_HALF = HALF - CORNER;
export const BOARD_MARGIN = 0.22;
export const BOARD_SIZE = PRINT_SIZE + 2 * BOARD_MARGIN;
export const BOARD_THICKNESS = 0.32;
/** board top surface (the board lies on the table, table top y = 0) */
export const BOARD_TOP = BOARD_THICKNESS;
/** height things stand on (printed surface) */
export const PRINT_Y = BOARD_TOP + 0.003;

/** depth of a property's colour bar (inner edge of the space) */
export const COLOR_BAR = 0.42;
/** owner plaque strip along the outer edge of ownable spaces */
export const PLAQUE_DEPTH = 0.13;
export const PLAQUE_INSET = 0.05;
/** jail corner: inner square = cell, the outer L of width VISIT_STRIP = "just visiting" */
export const JAIL_CELL = 1.4;
export const VISIT_STRIP = CORNER - JAIL_CELL;

/** token footprint (radius) and height, shared by layout and hop clearance */
export const TOKEN_R = 0.19;
export const TOKEN_H = 0.76;

export type Side = 0 | 1 | 2 | 3;
/** rotation (around +Y) of each side's local frame: 0 bottom (+z), 1 left (-x), 2 top (-z), 3 right (+x) */
export const SIDE_YAW = [0, -Math.PI / 2, Math.PI, Math.PI / 2] as const;
/** outward unit direction per side */
export const SIDE_OUT: readonly Vec2[] = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
];
/** corner sign (x, z) of corner 10*s */
const CORNER_SIGN: readonly Vec2[] = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];

export const SPACE_COUNT = 40;
export const JAIL_INDEX = 10;

export function sideOf(index: number): Side {
  return (Math.floor((((index % 40) + 40) % 40) / 10) % 4) as Side;
}
export function isCorner(index: number): boolean {
  return index % 10 === 0;
}

/** Rotate a point of side `side`'s local frame into world (x, z). */
export function localToWorld(side: Side, lx: number, lz: number): Vec2 {
  const t = SIDE_YAW[side];
  const c = Math.cos(t);
  const s = Math.sin(t);
  return [lx * c + lz * s, lz * c - lx * s];
}

export interface SpaceRect {
  index: number;
  side: Side;
  corner: boolean;
  /** centre (world) */
  cx: number;
  cz: number;
  /** extent along the board edge / from inner to outer edge (equal for corners) */
  w: number;
  d: number;
  /** rotation of the space's local frame (local +z = outward, see file header) */
  yaw: number;
}

export function spaceRect(index: number): SpaceRect {
  const i = ((index % 40) + 40) % 40;
  const side = sideOf(i);
  const k = i % 10;
  if (k === 0) {
    const [sx, sz] = CORNER_SIGN[side];
    const c = HALF - CORNER / 2;
    return { index: i, side, corner: true, cx: sx * c, cz: sz * c, w: CORNER, d: CORNER, yaw: SIDE_YAW[side] };
  }
  const [cx, cz] = localToWorld(side, HALF - CORNER - (k - 0.5) * SPACE_W, HALF - CORNER / 2);
  return { index: i, side, corner: false, cx, cz, w: SPACE_W, d: CORNER, yaw: SIDE_YAW[side] };
}

/** Centre of a space on the printed surface. */
export function spacePosition(index: number): Vec3 {
  const r = spaceRect(index);
  return [r.cx, PRINT_Y, r.cz];
}

/** Outward direction of a space (corners: the outer diagonal), unit length. */
export function outwardDir(index: number): Vec2 {
  const i = ((index % 40) + 40) % 40;
  if (i % 10 === 0) {
    const [sx, sz] = CORNER_SIGN[sideOf(i)];
    return [sx * Math.SQRT1_2, sz * Math.SQRT1_2];
  }
  return SIDE_OUT[sideOf(i)];
}

/** Yaw that turns an object's local +z toward the people looking at this space from outside. */
export function facingYaw(index: number): number {
  const [x, z] = outwardDir(index);
  return Math.atan2(x, z);
}

/** Point in a space's local frame (see file header) -> world (x, z). */
export function spaceLocalToWorld(index: number, lx: number, lz: number): Vec2 {
  const r = spaceRect(index);
  const [x, z] = localToWorld(r.side, lx, lz);
  return [r.cx + x, r.cz + z];
}

/** Which space is at world (x, z), or null (centre panel / off the board). */
export function spaceAt(x: number, z: number): number | null {
  if (Math.abs(x) > HALF || Math.abs(z) > HALF) return null;
  const e = INNER_HALF;
  const k = (v: number) => Math.min(9, Math.max(1, Math.floor(v / SPACE_W) + 1));
  if (z >= e) {
    if (x >= e) return 0;
    if (x <= -e) return 10;
    return k(e - x);
  }
  if (z <= -e) {
    if (x <= -e) return 20;
    if (x >= e) return 30;
    return 20 + k(x + e);
  }
  if (x <= -e) return 10 + k(e - z);
  if (x >= e) return 30 + k(z + e);
  return null;
}

// ---------- seats ----------

/**
 * Camera azimuth of seat `seat` of `count` around the table (seat 0 on +z, then clockwise seen from
 * above, the same direction tokens travel). A camera at azimuth a sits at (sin a, cos a) * r.
 */
export function seatAzimuth(seat: number, count: number): number {
  if (count <= 0 || seat < 0) return 0;
  return -(seat / count) * Math.PI * 2;
}

/** viewer-space (seat on +z) point -> world, for a seat at azimuth `az` */
export function fromViewer(x: number, z: number, az: number): Vec2 {
  const c = Math.cos(az);
  const s = Math.sin(az);
  return [x * c + z * s, z * c - x * s];
}

// ---------- card decks / dice in the centre ----------

/** Where the two card decks lie (centre panel), and their yaw. */
export const DECK_SPOTS = {
  chance: { x: -3.25, z: -3.25, yaw: Math.PI / 4, w: 1.75, d: 2.5 },
  community: { x: 3.25, z: 3.25, yaw: Math.PI / 4, w: 1.75, d: 2.5 },
} as const;

// ---------- token layout ----------

const LAYOUT_GAP = 0.03;
/** small groups stay together instead of spreading over the whole space */
const MAX_SPACING = 2 * TOKEN_R + 0.2;

/**
 * Up to ~9 token positions (local, centred on 0) in an aw x ad area: the grid (cols x rows) with the
 * widest spacing wins; rows are filled first, the last row is centred.
 */
export function gridSlots(n: number, aw: number, ad: number): Vec2[] {
  if (n <= 0) return [];
  if (n === 1) return [[0, 0]];
  const foot = 2 * TOKEN_R + LAYOUT_GAP;
  let best: { cols: number; rows: number; sx: number; sz: number; score: number } | null = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    if (cols * (rows - 1) >= n) continue;
    const sx = cols > 1 ? Math.min(MAX_SPACING, (aw - 2 * TOKEN_R) / (cols - 1)) : Infinity;
    const sz = rows > 1 ? Math.min(MAX_SPACING, (ad - 2 * TOKEN_R) / (rows - 1)) : Infinity;
    const score = Math.min(sx, sz, MAX_SPACING) + (Math.min(sx, sz) >= foot ? 1 : 0) - Math.abs(cols - rows) * 0.001;
    // ties go to more columns: tokens side by side along the board edge read better
    if (!best || score >= best.score) best = { cols, rows, sx, sz, score };
  }
  const { cols, rows } = best!;
  const sx = Number.isFinite(best!.sx) ? best!.sx : 0;
  const sz = Number.isFinite(best!.sz) ? best!.sz : 0;
  const out: Vec2[] = [];
  for (let r = 0; r < rows; r++) {
    const cnt = r < rows - 1 ? cols : n - cols * (rows - 1);
    for (let c = 0; c < cnt; c++) out.push([(c - (cnt - 1) / 2) * sx, (r - (rows - 1) / 2) * sz]);
  }
  return out;
}

export type SlotArea = 'space' | 'jail' | 'visiting';

/**
 * World (x, z) of `n` tokens standing on a space. `area`: 'jail' = inside the jail cell,
 * 'visiting' = on the outer L of the jail corner, 'space' = everything else.
 */
export function slotPositions(index: number, n: number, area: SlotArea = 'space'): Vec2[] {
  const r = spaceRect(index);
  if (n <= 0) return [];
  if (r.corner && index === JAIL_INDEX && area !== 'space') {
    const [sx, sz] = CORNER_SIGN[r.side];
    if (area === 'jail') {
      const c = HALF - VISIT_STRIP - JAIL_CELL / 2;
      const a = JAIL_CELL - 0.14;
      return gridSlots(n, a, a).map(([x, z]) => [sx * c + x, sz * c + z] as Vec2);
    }
    // the L: from the end of the strip along x, through the outer corner, to the end of the strip along z
    const m = HALF - VISIT_STRIP / 2;
    const end = HALF - CORNER + TOKEN_R + 0.01;
    const arm = m - end;
    // the corner slot first, then alternating arms: one arm holds ceil((n-1)/2) slots
    const sp = Math.min(0.5, arm / Math.max(1, Math.ceil((n - 1) / 2)));
    const out: Vec2[] = [];
    for (let j = 0; j < n; j++) {
      // corner first, then alternate between the two arms
      const step = Math.ceil(j / 2) * sp * (j % 2 === 1 ? 1 : -1);
      const s = Math.max(-arm, Math.min(arm, step));
      out.push(s >= 0 ? [sx * (m - s), sz * m] : [sx * m, sz * (m + s)]);
    }
    return out;
  }
  if (r.corner) {
    const a = CORNER - 0.3;
    return gridSlots(n, a, a).map(([x, z]) => {
      const [wx, wz] = localToWorld(r.side, x, z);
      return [r.cx + wx, r.cz + wz] as Vec2;
    });
  }
  const z0 = -r.d / 2 + COLOR_BAR + 0.04;
  const z1 = r.d / 2 - 0.06;
  const aw = r.w - 0.08;
  return gridSlots(n, aw, z1 - z0).map(([x, z]) => spaceLocalToWorld(index, x, z + (z0 + z1) / 2));
}

/** Is world (x, z) on the board (for hop clearance: the surface there is the print, not the table)? */
export function surfaceY(x: number, z: number): number {
  const b = BOARD_SIZE / 2 + 0.02;
  return Math.abs(x) <= b && Math.abs(z) <= b ? PRINT_Y : 0;
}
