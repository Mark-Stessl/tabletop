// Camera framing: find the closest camera distance at which the whole board, the pieces standing
// on it and the die are inside the free part of the screen (between the HUD bars), for any aspect.
// Everything is computed in "viewer space" (viewer on +z, see layout.fromViewerSpace).

import { BOARD_SIZE, BOARD_TOP, type Vec3 } from './layout';
import { DIE_REST, DIE_SIZE, TOWN_REST } from './Dice';
import { HEX_R, hexCorners } from './hex';

const B = BOARD_SIZE / 2;
const PIECE_TOP = BOARD_TOP + 0.95; // head of a lifted piece
const BASE = 5; // base corner cells sit at ±5

/** Points that must stay visible from the player's seat (board, pieces in all bases, die). */
export const SEAT_POINTS: Vec3[] = [
  [-B, BOARD_TOP, -B],
  [B, BOARD_TOP, -B],
  [-B, BOARD_TOP, B],
  [B, BOARD_TOP, B],
  [-B, 0, B],
  [B, 0, B],
  [-BASE, PIECE_TOP, -BASE],
  [BASE, PIECE_TOP, -BASE],
  [-BASE, PIECE_TOP, BASE],
  [BASE, PIECE_TOP, BASE],
  // die at rest plus its glow ring
  [DIE_REST[0] - 0.6, 0, DIE_REST[2] + 0.6],
  [DIE_REST[0] + 0.6, 0, DIE_REST[2] + 0.6],
  [DIE_REST[0] + 0.6, 0, DIE_REST[2] - 0.6],
  [DIE_REST[0], DIE_SIZE + 0.2, DIE_REST[2]],
];

const DIE_POINTS: Vec3[] = [
  // die at rest plus its glow ring
  [DIE_REST[0] - 0.6, 0, DIE_REST[2] + 0.6],
  [DIE_REST[0] + 0.6, 0, DIE_REST[2] + 0.6],
  [DIE_REST[0] + 0.6, 0, DIE_REST[2] - 0.6],
  [DIE_REST[0], DIE_SIZE + 0.2, DIE_REST[2]],
];

/** the same for the hexagon: its corners (they look the same from all six seats) and the pieces in the houses */
export const HEX_SEAT_POINTS: Vec3[] = [
  ...hexCorners(HEX_R).map(([x, z]) => [x, BOARD_TOP, z] as Vec3),
  ...hexCorners(HEX_R).map(([x, z]) => [x, 0, z] as Vec3),
  ...hexCorners(6.5).map(([x, z]) => [x, PIECE_TOP, z] as Vec3),
  ...DIE_POINTS,
];

/** For the auto-rotating preview: the board's corner circle, so every angle fits. */
export const ORBIT_POINTS: Vec3[] = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  const r = B * Math.SQRT2;
  return [Math.cos(a) * r, BOARD_TOP, Math.sin(a) * r] as Vec3;
});

/** the harbour town stands taller: its roofs and towers belong into the picture too */
export const TOWN_POINTS: Vec3[] = [0, 1, 2, 3].map((i) => [5.1 * Math.cos((i * Math.PI) / 2), 2.5, 5.1 * Math.sin((i * Math.PI) / 2)]);
export const HEX_TOWN_POINTS: Vec3[] = [...hexCorners(6.6).map(([x, z]): Vec3 => [z, 2.2, x]), [TOWN_REST[0] + 0.6, 0, TOWN_REST[2] + 0.6]];

export interface Insets {
  /** px covered by HUD at the top / bottom of the canvas */
  top: number;
  bottom: number;
}

/** HUD space to keep free (status pill + roll button below, player bar on top on phones),
 *  matching the layout in ui/styles.css (phone breakpoint 640px). */
export function hudInsets(width: number): Insets {
  return width <= 640 ? { top: 70, bottom: 152 } : { top: 56, bottom: 150 };
}

interface FitInput {
  points: Vec3[];
  /** rotation of the points around +Y (radians) relative to the viewer, e.g. when orbited */
  yaw?: number;
  /** camera elevation above the horizon (radians) */
  elev: number;
  fovDeg: number;
  aspect: number;
  /** fraction of the canvas height available (after insets) */
  heightFrac: number;
  margin?: number;
  /** target z in viewer space (kept fixed when `solveTarget` is false) */
  targetZ: number;
  targetY: number;
  solveTarget?: boolean;
}

export interface Fit {
  dist: number;
  targetZ: number;
}

/**
 * Smallest distance (and optionally a target shift along the view direction, to centre the content
 * vertically) so all points project inside the free area. A few fixed-point iterations converge
 * well for the mild perspective used here.
 */
export function fitCamera({
  points,
  yaw = 0,
  elev,
  fovDeg,
  aspect,
  heightFrac,
  margin = 0.035,
  targetZ,
  targetY,
  solveTarget = false,
}: FitInput): Fit {
  const tv = Math.tan((fovDeg * Math.PI) / 360);
  const th = tv * aspect;
  const se = Math.sin(elev);
  const ce = Math.cos(elev);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const ax = 1 - margin;
  const ay = heightFrac * (1 - margin);
  let dist = 20;
  let tz = targetZ;

  for (let it = 0; it < 12; it++) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    // camera at (0, ty + d*se, tz + d*ce); forward f = -(0, se, ce); up u = (0, ce, -se)
    for (const [px0, py, pz0] of points) {
      const px = px0 * cy + pz0 * sy;
      const pz = -px0 * sy + pz0 * cy;
      // the target (on the viewer's z axis in seat space) turns with the points
      const rx = px - tz * sy;
      const ry = py - (targetY + dist * se);
      const rz = pz - (tz * cy + dist * ce);
      const depth = -(ry * se + rz * ce);
      if (depth <= 0.1) {
        minY = -Infinity;
        break;
      }
      const x = rx / (depth * th);
      const y = (ry * ce - rz * se) / (depth * tv);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (!Number.isFinite(minY)) {
      dist *= 1.5;
      continue;
    }
    const k = Math.max(Math.max(-minX, maxX) / ax, (maxY - minY) / 2 / ay);
    if (solveTarget) {
      const c = (maxY + minY) / 2;
      tz -= (c * dist * tv) / se;
    }
    dist *= k;
  }
  return { dist, targetZ: tz };
}
