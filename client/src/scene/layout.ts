// Board geometry for Mensch ärgere dich nicht: maps (colour, progress, piece) to world positions.
// The board is a classic 11 x 11 grid; one grid cell = FIELD world units. Grid (col,row) -> world
// x = (col - 5) * FIELD, z = (row - 5) * FIELD. Board top surface sits at y = BOARD_TOP.

import { COLORS, START_OFFSET, TRACK_LENGTH, type Color } from '@tabletop/shared';

export const FIELD = 1;
export const BOARD_SIZE = 12.4; // outer board width/depth
export const BOARD_THICKNESS = 0.36;
export const BOARD_TOP = BOARD_THICKNESS; // board sits on the table at y = 0

export type Vec3 = [number, number, number];
type Cell = [number, number];

/** Track cells, clockwise, absolute index 0..39 (0 = red start). */
export const TRACK_CELLS: Cell[] = (() => {
  const c: Cell[] = [];
  for (let x = 0; x <= 4; x++) c.push([x, 4]); // 0..4
  for (let y = 3; y >= 0; y--) c.push([4, y]); // 5..8
  c.push([5, 0]); // 9
  for (let y = 0; y <= 4; y++) c.push([6, y]); // 10..14 (blue start = 10)
  for (let x = 7; x <= 10; x++) c.push([x, 4]); // 15..18
  c.push([10, 5]); // 19
  for (let x = 10; x >= 6; x--) c.push([x, 6]); // 20..24 (green start = 20)
  for (let y = 7; y <= 10; y++) c.push([6, y]); // 25..28
  c.push([5, 10]); // 29
  for (let y = 10; y >= 6; y--) c.push([4, y]); // 30..34 (yellow start = 30)
  for (let x = 3; x >= 0; x--) c.push([x, 6]); // 35..38
  c.push([0, 5]); // 39
  return c;
})();

export const GOAL_CELLS: Record<Color, Cell[]> = {
  red: [[1, 5], [2, 5], [3, 5], [4, 5]],
  blue: [[5, 1], [5, 2], [5, 3], [5, 4]],
  green: [[9, 5], [8, 5], [7, 5], [6, 5]],
  yellow: [[5, 9], [5, 8], [5, 7], [5, 6]],
};

export const BASE_CELLS: Record<Color, Cell[]> = {
  red: [[0, 0], [1, 0], [0, 1], [1, 1]],
  blue: [[9, 0], [10, 0], [9, 1], [10, 1]],
  green: [[9, 9], [10, 9], [9, 10], [10, 10]],
  yellow: [[0, 9], [1, 9], [0, 10], [1, 10]],
};

export const PIECE_COLORS: Record<Color, string> = {
  red: '#c4161c',
  blue: '#1d56c4',
  green: '#178a3c',
  yellow: '#f2b705',
};

/** Paint colours for the board (slightly muted, like printed ink). */
export const PAINT_COLORS: Record<Color, string> = {
  red: '#b3262b',
  blue: '#2457a8',
  green: '#2a7d40',
  yellow: '#e0aa12',
};

export function cellToWorld([col, row]: Cell, y = BOARD_TOP): Vec3 {
  return [(col - 5) * FIELD, y, (row - 5) * FIELD];
}

export function absoluteFieldOf(color: Color, progress: number): number | null {
  if (progress < 0 || progress >= TRACK_LENGTH) return null;
  return (START_OFFSET[color] + progress) % TRACK_LENGTH;
}

/** Progress (0..39) a given absolute track field has for `color`. */
export function progressOfField(color: Color, field: number): number {
  return (field - START_OFFSET[color] + TRACK_LENGTH) % TRACK_LENGTH;
}

/** Cell a piece occupies for a progress value. */
export function cellFor(color: Color, progress: number, piece: number): Cell {
  if (progress < 0) return BASE_CELLS[color][piece % 4];
  if (progress >= TRACK_LENGTH) return GOAL_CELLS[color][Math.min(progress - TRACK_LENGTH, 3)];
  return TRACK_CELLS[absoluteFieldOf(color, progress)!];
}

export function piecePosition(color: Color, progress: number, piece: number): Vec3 {
  return cellToWorld(cellFor(color, progress, piece));
}

/** Waypoints (excluding the start position) a piece visits moving from -> to, one per field. */
export function hopPath(color: Color, piece: number, from: number, to: number): Vec3[] {
  if (from < 0) return [piecePosition(color, Math.max(0, to), piece)];
  const out: Vec3[] = [];
  for (let p = from + 1; p <= to; p++) out.push(piecePosition(color, p, piece));
  if (out.length === 0) out.push(piecePosition(color, to, piece));
  return out;
}

/** Camera azimuth (radians, around +Y, 0 = camera on +z) so `color`'s base is nearest the viewer. */
export const VIEW_AZIMUTH: Record<Color, number> = {
  red: -Math.PI / 2,
  blue: Math.PI,
  green: Math.PI / 2,
  yellow: 0,
};

/** Rotate a point given in "viewer space" (viewer on +z) into world space for an azimuth. */
export function fromViewerSpace([x, y, z]: Vec3, azimuth: number): Vec3 {
  const c = Math.cos(azimuth);
  const s = Math.sin(azimuth);
  return [x * c + z * s, y, -x * s + z * c];
}

export { COLORS };
