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

import { CITY_COLLIDERS } from './cityColliders';
import { LANDMARK_INFO } from './landmarkInfo';

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];

/** The board and everything printed or built on it (the city, landmarks, houses) are this much
 * larger than the original 52 cm board; the figures and dice keep their size, so the buildings
 * tower over them. boardTexture.ts draws the print in the original units and it is stretched. */
export const BOARD_K = 1.3;
/** width of a side space (along the board edge) */
export const SPACE_W = 1.3 * BOARD_K;
/** corner size = depth of a side space */
export const CORNER = 2.1 * BOARD_K;
/** printed area (the 40 spaces + centre), square */
export const PRINT_SIZE = 2 * CORNER + 9 * SPACE_W;
export const HALF = PRINT_SIZE / 2;
/** half of the centre panel (inside the ring of spaces) */
export const INNER_HALF = HALF - CORNER;
export const BOARD_MARGIN = 0.22 * BOARD_K;
export const BOARD_SIZE = PRINT_SIZE + 2 * BOARD_MARGIN;
export const BOARD_THICKNESS = 0.32;
/** board top surface (the board lies on the table, table top y = 0) */
export const BOARD_TOP = BOARD_THICKNESS;
/** height things stand on (printed surface) */
export const PRINT_Y = BOARD_TOP + 0.003;

/** The built houses / hotel (and the mortgage sign) stand on a strip just inside each street's space,
 * between its colour bar and its landmark: this deep (world units), starting HOUSE_GAP in. */
export const HOUSE_GAP = 0.03;
export const HOUSE_STRIP = 0.66 * BOARD_K + 0.04;
/** the centre city (models/city.glb, cityColliders.ts, the deck plazas) is drawn this much larger
 * than built: a little less than the board so it leaves room for the house strip and the landmarks */
export const CITY_K = 1.2;
/** Next to a corner (k = 1, 8, 9) the two sides' landmarks share the inner corner like a pinwheel and
 * there is no room for a strip: those streets keep their landmark at the space and build smaller
 * houses on the colour bar instead. */
export function hasHouseStrip(index: number): boolean {
  const k = index % 10;
  return k !== 1 && k !== 8 && k !== 9;
}
/** depth of the house and hotel models (assets/buildings.py, before BOARD_K) */
export const HOUSE_MODEL_D = 0.64;
/** Where a street's houses stand (space-local z of their centre line), how large they are and how
 * much their depth is squeezed: on the colour bar (next to a corner) they are made shallower to fit. */
export function houseRow(index: number): { z: number; scale: number; depth: number } {
  const r = spaceRect(index);
  if (hasHouseStrip(index)) return { z: -r.d / 2 - HOUSE_GAP - HOUSE_STRIP / 2, scale: BOARD_K, depth: 1 };
  const scale = BOARD_K * 0.82;
  return { z: -r.d / 2 + COLOR_BAR / 2, scale, depth: Math.min(1, (COLOR_BAR - 0.03) / (HOUSE_MODEL_D * scale)) };
}
/** depth of a property's colour bar (inner edge of the space) */
export const COLOR_BAR = 0.42 * BOARD_K;
/** owner plaque strip along the outer edge of ownable spaces */
export const PLAQUE_DEPTH = 0.13 * BOARD_K;
export const PLAQUE_INSET = 0.05 * BOARD_K;
/** jail corner: inner square = cell, the outer L of width VISIT_STRIP = "just visiting" */
export const JAIL_CELL = 1.4 * BOARD_K;
export const VISIT_STRIP = CORNER - JAIL_CELL;

/** footprint (radius) and height of the fallback pawn; characters bring their own (characters/types.ts) */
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
/** Centre and yaw of a street landmark's lot (lot d deep) just inside its space, front towards the
 * space. Lots next to a corner are narrow (k = 1, pushed away from the corner) or shallow (k = 9),
 * a pinwheel that keeps the two sides' landmarks apart (assets/buildings.py). */
export function landmarkLot(index: number, d: number): { x: number; z: number; yaw: number } {
  const r = spaceRect(index);
  const gap = hasHouseStrip(index) ? HOUSE_GAP + HOUSE_STRIP + 0.04 : 0.05 * BOARD_K;
  const [x, z] = spaceLocalToWorld(index, 0, -r.d / 2 - gap - d / 2);
  if (index % 10 !== 1) return { x, z, yaw: r.yaw };
  const o = spaceRect(index + 1);
  const len = Math.hypot(o.cx - r.cx, o.cz - r.cz) || 1;
  const k = 0.32 * BOARD_K;
  return { x: x + ((o.cx - r.cx) / len) * k, z: z + ((o.cz - r.cz) / len) * k, yaw: r.yaw };
}

/** solid box on the board: centre x, z, half width / depth, top y, yaw */
export type Solid = { x: number; z: number; hw: number; hd: number; top: number; yaw: number };
/** the street landmarks (world size, BOARD_K applied) */
export const LANDMARK_SOLIDS: (Solid & { i: number })[] = Object.entries(LANDMARK_INFO).map(([i, { w, d, h }]) => {
  const l = landmarkLot(+i, d * BOARD_K);
  return { i: +i, x: l.x, z: l.z, hw: (w * BOARD_K) / 2, hd: (d * BOARD_K) / 2, top: PRINT_Y + h * BOARD_K, yaw: l.yaw };
});
/** the house strips, as tall as the big houses (the camera keeps above them) */
export const HOUSE_SOLIDS: Solid[] = LANDMARK_SOLIDS.filter((l) => hasHouseStrip(l.i)).map((l) => {
  const r = spaceRect(l.i);
  const [x, z] = spaceLocalToWorld(l.i, 0, houseRow(l.i).z);
  return { x, z, hw: r.w / 2, hd: HOUSE_STRIP / 2, top: PRINT_Y + 1.25 * BOARD_K, yaw: r.yaw };
});
/** the piggy bank in the middle of the park (models/piggy.glb, assets/piggy.py): bank payments go in at its slot */
/** the piggy bank is drawn this much larger than its model: a big centrepiece on the fountain plinth */
export const PIGGY_K = 1.8;
/** top of the plinth it stands on (assets/city.py, times CITY_K) */
export const PIGGY_BASE = PRINT_Y + 0.132 * 1.2;
export const PIGGY_SOLID: Solid = { x: 0, z: 0, hw: 0.56 * PIGGY_K, hd: 0.56 * PIGGY_K, top: PIGGY_BASE + PIGGY_K, yaw: 0 };
export const PIGGY_SLOT: Vec3 = [0, PIGGY_BASE + PIGGY_K, 0];
/** the city's buildings (cityColliders.ts is in the original units, drawn CITY_K larger) */
export const CITY_SOLIDS: Solid[] = CITY_COLLIDERS.map(([x, z, hw, hd, h, yaw]) => ({
  x: x * CITY_K,
  z: z * CITY_K,
  hw: hw * CITY_K,
  hd: hd * CITY_K,
  top: PRINT_Y + h * CITY_K,
  yaw,
}));

/** Where the two card decks lie (centre panel), and their yaw. */
export const DECK_SPOTS = {
  chance: { x: -2.75 * CITY_K, z: -2.75 * CITY_K, yaw: Math.PI / 4, w: 1.75, d: 2.5 },
  community: { x: 2.75 * CITY_K, z: 2.75 * CITY_K, yaw: Math.PI / 4, w: 1.75, d: 2.5 },
} as const;

// ---------- character layout ----------
//
// Characters have different footprints (radius of their ground circle, see characters/types.ts).
// Up to 8 share a space: they are packed in rows (largest first), side by side along the board edge,
// and kept in the middle of a side space (between the name and the price) while they fit there.

/** minimum gap between two footprints */
export const LAYOUT_GAP = 0.03;
/** extra gap small groups may spread to (they stay together instead of filling the space) */
const MAX_EXTRA_GAP = 0.12;
/** characters never shrink below this to fit a crowded space */
const MIN_LAYOUT_SCALE = 0.7;

export type SlotArea = 'space' | 'jail' | 'visiting';

export interface Arrangement {
  /** world (x, z) per footprint, in input order */
  pts: Vec2[];
  /** uniform scale applied to every character of the group (1 unless the area is too small) */
  scale: number;
}

interface RowPlan {
  rows: number[][];
  w: number;
  d: number;
}

function planRows(order: number[], radii: number[], cols: number): RowPlan {
  const rows: number[][] = [];
  for (let i = 0; i < order.length; i += cols) rows.push(order.slice(i, i + cols));
  let w = 0;
  let d = 0;
  for (const row of rows) {
    const rw = row.reduce((a, k) => a + 2 * radii[k], 0) + LAYOUT_GAP * (row.length - 1);
    w = Math.max(w, rw);
    d += 2 * Math.max(...row.map((k) => radii[k]));
  }
  d += LAYOUT_GAP * (rows.length - 1);
  return { rows, w, d };
}

/**
 * Pack circles of `radii` into an aw x ad rectangle centred on (0, 0) (local x along the board
 * edge, z inward -> outward). `band` = preferred z range (kept free of the printed name / price):
 * used whenever the group fits there. Returns local points in input order and a shrink factor.
 */
export function packCircles(radii: number[], aw: number, ad: number, band?: [number, number]): { pts: Vec2[]; scale: number } {
  const n = radii.length;
  if (n === 0) return { pts: [], scale: 1 };
  const bz0 = band ? Math.max(-ad / 2, band[0]) : -ad / 2;
  const bz1 = band ? Math.min(ad / 2, band[1]) : ad / 2;
  const order = radii.map((_, i) => i).sort((a, b) => radii[b] - radii[a] || a - b);
  let best: { plan: RowPlan; tier: number; key: number } | null = null;
  for (let cols = n; cols >= 1; cols--) {
    const plan = planRows(order, radii, cols);
    const ratio = Math.max(plan.w / aw, plan.d / ad);
    // tier 0: fits the preferred band, 1: fits the whole area, 2: needs shrinking
    const tier = plan.w <= aw && plan.d <= bz1 - bz0 ? 0 : ratio <= 1 ? 1 : 2;
    const key = tier === 0 ? plan.d + plan.w * 0.01 : ratio;
    if (!best || tier < best.tier || (tier === best.tier && key < best.key - 1e-9)) best = { plan, tier, key };
  }
  const { plan, tier } = best!;
  const ratio = Math.max(plan.w / aw, plan.d / ad);
  const scale = tier === 2 ? Math.max(MIN_LAYOUT_SCALE, 1 / ratio) : 1;
  const r = radii.map((v) => v * scale);
  const [z0, z1] = tier === 0 ? [bz0, bz1] : [-ad / 2, ad / 2];

  const rowD = plan.rows.map((row) => 2 * Math.max(...row.map((k) => r[k])));
  const sumD = rowD.reduce((a, b) => a + b, 0);
  const gz = plan.rows.length > 1 ? Math.min(LAYOUT_GAP + MAX_EXTRA_GAP, Math.max(LAYOUT_GAP * scale, (z1 - z0 - sumD) / (plan.rows.length - 1))) : 0;
  const totalD = sumD + gz * (plan.rows.length - 1);
  const pts: Vec2[] = new Array(n);
  let z = (z0 + z1) / 2 - totalD / 2;
  plan.rows.forEach((row, ri) => {
    const cz = z + rowD[ri] / 2;
    const sumW = row.reduce((a, k) => a + 2 * r[k], 0);
    const gx = row.length > 1 ? Math.min(LAYOUT_GAP + MAX_EXTRA_GAP, Math.max(LAYOUT_GAP * scale, (aw - sumW) / (row.length - 1))) : 0;
    let x = -(sumW + gx * (row.length - 1)) / 2;
    // alternate rows are mirrored so the big ones don't all line up on one side
    const flip = ri % 2 === 1 ? -1 : 1;
    for (const k of row) {
      pts[k] = [flip * (x + r[k]), cz];
      x += 2 * r[k] + gx;
    }
    z += rowD[ri] + gz;
  });
  return { pts, scale };
}

/** side spaces: footprints stay between the colour bar and the outer edge… */
const SIDE_Z0 = -CORNER / 2 + COLOR_BAR + 0.04 * BOARD_K;
const SIDE_Z1 = CORNER / 2 - 0.06 * BOARD_K;
/** …and, while they fit, between the printed name and the price */
const SIDE_BAND: [number, number] = [-0.17 * BOARD_K, 0.6 * BOARD_K];

/**
 * Where characters with footprints `radii` stand on a space (world x, z) and how much they shrink.
 * `area`: 'jail' = inside the jail cell, 'visiting' = on the outer L of the jail corner.
 */
export function arrangeOnSpace(index: number, radii: number[], area: SlotArea = 'space'): Arrangement {
  const r = spaceRect(index);
  const n = radii.length;
  if (n === 0) return { pts: [], scale: 1 };
  if (r.corner && index === JAIL_INDEX && area !== 'space') {
    const [sx, sz] = CORNER_SIGN[r.side];
    if (area === 'jail') {
      const c = HALF - VISIT_STRIP - JAIL_CELL / 2;
      const a = JAIL_CELL - 0.14;
      const { pts, scale } = packCircles(radii, a, a);
      return { pts: pts.map(([x, z]) => [sx * c + x, sz * c + z] as Vec2), scale };
    }
    return arrangeVisiting(radii, sx, sz);
  }
  if (r.corner) {
    const a = CORNER - 0.3;
    const { pts, scale } = packCircles(radii, a, a);
    return {
      pts: pts.map(([x, z]) => {
        const [wx, wz] = localToWorld(r.side, x, z);
        return [r.cx + wx, r.cz + wz] as Vec2;
      }),
      scale,
    };
  }
  const aw = r.w - 0.08;
  const mid = (SIDE_Z0 + SIDE_Z1) / 2;
  const { pts, scale } = packCircles(radii, aw, SIDE_Z1 - SIDE_Z0, [SIDE_BAND[0] - mid, SIDE_BAND[1] - mid]);
  return { pts: pts.map(([x, z]) => spaceLocalToWorld(index, x, z + mid)), scale };
}

/** "just visiting": along the outer L of the jail corner, the corner spot first, then alternating arms */
function arrangeVisiting(radii: number[], sx: number, sz: number): Arrangement {
  const m = HALF - VISIT_STRIP / 2;
  const end = HALF - CORNER + 0.01;
  const arm = m - end;
  // distance along each arm (0 = the corner spot): place outward, the arms filled alternately
  const reach = [0, 0];
  const used = [0, 0];
  const placed: { arm: number; s: number }[] = [];
  radii.forEach((rad, j) => {
    if (j === 0) {
      placed.push({ arm: 0, s: 0 });
      reach[0] = reach[1] = rad;
      return;
    }
    const a = used[0] <= used[1] ? 0 : 1;
    const s = reach[a] + LAYOUT_GAP + 0.05 + rad;
    placed.push({ arm: a, s });
    reach[a] = s + rad;
    used[a]++;
  });
  const longest = Math.max(reach[0], reach[1]);
  const scale = longest > arm ? Math.max(MIN_LAYOUT_SCALE, arm / longest) : 1;
  const pts = placed.map(({ arm: a, s }) => {
    const v = s * scale;
    return (a === 0 ? [sx * (m - v), sz * m] : [sx * m, sz * (m - v)]) as Vec2;
  });
  return { pts, scale };
}

/**
 * The point a character walks through on space `index` (the middle of where figures stand; the
 * outer L for the jail corner).
 */
export function lanePoint(index: number): Vec2 {
  const i = ((index % 40) + 40) % 40;
  if (i === JAIL_INDEX) {
    const [sx, sz] = CORNER_SIGN[sideOf(i)];
    const m = HALF - VISIT_STRIP / 2;
    return [sx * m, sz * m];
  }
  const r = spaceRect(i);
  if (r.corner) return [r.cx, r.cz];
  return spaceLocalToWorld(i, 0, (SIDE_BAND[0] + SIDE_BAND[1]) / 2);
}

/** Keep a walking point on the ring of spaces (not on the centre panel, not off the print). */
export function clampToRing(x: number, z: number, margin = 0.12): Vec2 {
  const lim = HALF - margin;
  let cx = Math.max(-lim, Math.min(lim, x));
  let cz = Math.max(-lim, Math.min(lim, z));
  const inner = INNER_HALF + margin;
  if (Math.abs(cx) < inner && Math.abs(cz) < inner) {
    // inside the centre panel: push out through the nearest edge
    if (inner - Math.abs(cx) < inner - Math.abs(cz)) cx = Math.sign(cx || 1) * inner;
    else cz = Math.sign(cz || 1) * inner;
  }
  return [cx, cz];
}

/** Is world (x, z) on the board (for hop clearance: the surface there is the print, not the table)? */
export function surfaceY(x: number, z: number): number {
  const b = BOARD_SIZE / 2 + 0.02;
  return Math.abs(x) <= b && Math.abs(z) <= b ? PRINT_Y : 0;
}
