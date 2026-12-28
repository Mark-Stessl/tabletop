// Board geometry for Mensch ärgere dich nicht: maps (colour, progress, piece) to world positions.
// Six players use the hexagon (./hex.ts). The top of the sea chart sits at y = BOARD_TOP; the harbour town
// (./harbour/plan.ts) has its own places and heights.

import { COLORS, SIX_COLORS, startOffset, trackLength, type BoardSize, type Color } from '@tabletop/shared';
import { armAngle } from './hex';
import { DECK, HARBOUR_LIFT, harbourScale, harbourSpot } from './harbour/plan';
import { mnHarbour } from './mnMap';

export const FIELD = 1;
export const BOARD_SIZE = 12.4; // outer board width/depth
export const BOARD_THICKNESS = 0.36;
export const BOARD_TOP = BOARD_THICKNESS; // board sits on the table at y = 0

export type Vec3 = [number, number, number];
type Cell = [number, number];

/** the height boats travel at: the sea chart, or the quay of the harbour town */
export const deckTop = () => (mnHarbour() ? HARBOUR_LIFT + DECK.quay * harbourScale(4) : BOARD_TOP);

export const PIECE_COLORS: Record<Color, string> = {
  red: '#c4161c',
  blue: '#1d56c4',
  green: '#178a3c',
  yellow: '#f2b705',
  orange: '#f06a12',
  purple: '#8a3fb8',
};

/** Paint colours for the board (slightly muted, like printed ink). */
export const PAINT_COLORS: Record<Color, string> = {
  red: '#b3262b',
  blue: '#2457a8',
  green: '#2a7d40',
  yellow: '#e0aa12',
  orange: '#e56b1f',
  purple: '#7b3fa0',
};

export function absoluteFieldOf(color: Color, progress: number, board?: BoardSize): number | null {
  if (progress < 0 || progress >= trackLength(board)) return null;
  return (startOffset(color, board) + progress) % trackLength(board);
}

/** Progress a given absolute track field has for `color`. */
export function progressOfField(color: Color, field: number, board?: BoardSize): number {
  return (field - startOffset(color, board) + trackLength(board)) % trackLength(board);
}

export function piecePosition(color: Color, progress: number, piece: number, board?: BoardSize): Vec3 {
  if (mnHarbour()) return harbourSpot(color, progress, absoluteFieldOf(color, progress, board), piece, board);
  const [x, z] = harborPoint(color, progress, piece, board);
  return [x, BOARD_TOP, z];
}

export function seaLayout(board: BoardSize) {
  return board === 6
    ? { radius: 5.08, port: 6.35, shore: .81, dock: 1.17, spacing: .79 }
    : { radius: 4.38, port: 6.16, shore: 1.09, dock: .92, spacing: .65 };
}

/** Shared by the sea chart, movement and the lobby. Harbours occupy the corners. */
export function harborPoint(color: Color, progress: number, piece: number, board: BoardSize = 4): Cell {
  const count = trackLength(board);
  const {radius, port, dock, spacing} = seaLayout(board);
  const step = Math.PI * 2 / count;
  const a = Math.PI / 2 - viewAzimuth(color, board);
  if (progress < 0) {
    const corner = a + Math.PI / board;
    const r = port + (piece < 2 ? -.33 : .33);
    const t = piece % 2 ? .34 : -.34;
    return [r*Math.cos(corner)-t*Math.sin(corner),r*Math.sin(corner)+t*Math.cos(corner)];
  }
  const goal = progress - count;
  const angle = a + (goal < 0 ? progress : -1) * step;
  const r = goal < 0 ? radius : radius - dock - Math.min(goal,3)*spacing;
  return [r*Math.cos(angle), r*Math.sin(angle)];
}

/** Waypoints (excluding the start position) a piece visits moving from -> to, one per field. */
export function hopPath(color: Color, piece: number, from: number, to: number, board?: BoardSize): Vec3[] {
  if (from < 0) return [piecePosition(color, Math.max(0, to), piece, board)];
  const out: Vec3[] = [];
  for (let p = from + 1; p <= to; p++) out.push(piecePosition(color, p, piece, board));
  if (out.length === 0) out.push(piecePosition(color, to, piece, board));
  return out;
}

/** Camera azimuth (radians, around +Y, 0 = camera on +z) so `color`'s base is nearest the viewer. */
const FOUR_AZIMUTH: Record<(typeof COLORS)[number], number> = {
  red: -Math.PI / 2,
  blue: Math.PI,
  green: Math.PI / 2,
  yellow: 0,
};

/** on the hexagon the viewer sits at the end of their colour's arm */
export function viewAzimuth(color: Color, board?: BoardSize): number {
  if (board === 6) return ((90 - armAngle(SIX_COLORS.indexOf(color))) * Math.PI) / 180;
  return FOUR_AZIMUTH[color as (typeof COLORS)[number]];
}

/** Rotate a point given in "viewer space" (viewer on +z) into world space for an azimuth. */
export function fromViewerSpace([x, y, z]: Vec3, azimuth: number): Vec3 {
  const c = Math.cos(azimuth);
  const s = Math.sin(azimuth);
  return [x * c + z * s, y, -x * s + z * c];
}

export { COLORS };
