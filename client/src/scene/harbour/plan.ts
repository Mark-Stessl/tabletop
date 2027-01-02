// Where everything lies on the harbour town map: a quay in a rounded square (4 colours) or hexagon (6)
// round a basin. All numbers are in the plan's own units; HARBOUR_SCALE and HARBOUR_LIFT put it on the table.

import { boardColors, type BoardSize, type Color } from '@tabletop/shared';
import { viewAzimuth } from '../layout';

export type P2 = [number, number];
const TAU = Math.PI * 2;

/** height of the quay */
export const QUAY = 0.34;
/** the tray is as large as the boards of the sea chart */
export const harbourScale = (board: BoardSize) => (board === 6 ? 0.955 : 0.92);
/** how far the plan's zero lies above the table, so that the sea bed does too */
export const HARBOUR_LIFT = 0.3;

function planOf(board: BoardSize) {
  const colors = boardColors(board);
  const n = colors.length;
  const six = board === 6;
  const R = six ? 5.75 : 4.32;
  const deep = six ? 1.62 : 1.55;
  const edge = R + 0.52 + deep;
  /** the middle of side k is the axis of colour k */
  const axis = colors.map((c) => Math.PI / 2 - viewAzimuth(c, board));
  const power = six ? 13 : 4;
  const spread = (a: number) => axis.reduce((s, b) => s + Math.max(0, Math.cos(a - b)) ** power, 0) ** (1 / power);
  /** how far out a point lies, 0 in the middle, R on the track */
  const level = (x: number, z: number) => Math.hypot(x, z) * spread(Math.atan2(z, x));
  const on = (a: number, l: number): P2 => [(l / spread(a)) * Math.cos(a), (l / spread(a)) * Math.sin(a)];
  const loop = (l: number, count = 240): P2[] => Array.from({ length: count }, (_, i) => on((i / count) * TAU, l));
  // fields at equal distances, the first on the axis of the first colour
  const steps = 6000;
  const run = [0];
  const raw = Array.from({ length: steps + 1 }, (_, i) => on(axis[0]! + (i / steps) * TAU, R));
  for (let i = 1; i <= steps; i++) run.push(run[i - 1]! + Math.hypot(raw[i]![0] - raw[i - 1]![0], raw[i]![1] - raw[i - 1]![1]));
  const track = Array.from({ length: n * 10 }, (_, i) => raw[run.findIndex((w) => w >= (run[steps]! * i) / (n * 10))]!);
  const gap = six ? 0.78 : 0.63;
  const goals = colors.map((_, i) => {
    const [x, z] = track[(i * 10 + n * 10 - 1) % (n * 10)]!;
    const d = Math.hypot(x, z);
    return [0, 1, 2, 3].map((j): P2 => [(x / d) * (d - 0.94 - j * gap), (z / d) * (d - 0.94 - j * gap)]);
  });
  // a harbour lies clockwise of its colour's side
  const corner = axis.map((a) => a + Math.PI / n);
  const shore = corner.map((a) => Math.hypot(...on(a, R + 0.52)));
  const berths = corner.map((a, i) =>
    [0, 1, 2, 3].map((k): P2 => {
      const r = shore[i]! + (six ? (k < 2 ? 0.36 : 1.08) : k < 2 ? 0.45 : 1.21);
      const t = k % 2 ? 0.58 : -0.58;
      return [r * Math.cos(a) - t * Math.sin(a), r * Math.sin(a) + t * Math.cos(a)];
    }),
  );
  return { colors, n, six, R, deep, edge, axis, corner, shore, level, on, loop, track, goals, berths, half: six ? 2.3 : 3.62 };
}
export type Plan = ReturnType<typeof planOf>;

const plans = new Map<BoardSize, Plan>();
export function harbourPlan(board: BoardSize = 4): Plan {
  let p = plans.get(board);
  if (!p) plans.set(board, (p = planOf(board)));
  return p;
}

/** heights a boat stands at: on the quay, on its raised start field, on a jetty, afloat */
export const DECK = { quay: QUAY + 0.056, start: QUAY + 0.1, jetty: 0.33, berth: 0.07 };

const world = ([x, z]: P2, y: number, board: BoardSize): [number, number, number] => {
  const k = harbourScale(board);
  return [x * k, y * k + HARBOUR_LIFT, z * k];
};

/** where a boat stands in the scene; `field` is counted round the whole track */
export function harbourSpot(color: Color, progress: number, field: number | null, piece: number, board: BoardSize = 4) {
  const plan = harbourPlan(board);
  const i = plan.colors.indexOf(color);
  if (progress < 0) return world(plan.berths[i]![piece % 4]!, DECK.berth, board);
  if (field === null) return world(plan.goals[i]![Math.min(3, progress - plan.n * 10)]!, DECK.jetty, board);
  return world(plan.track[field]!, field % 10 ? DECK.quay : DECK.start, board);
}

/** the way along the quay at a field */
export function quayTangent(field: number, board: BoardSize = 4) {
  const { track } = harbourPlan(board);
  const [a, b] = [track[(field + track.length - 1) % track.length]!, track[(field + 1) % track.length]!];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** the field nearest to a place in the scene */
export function nearestField(x: number, z: number, board: BoardSize = 4) {
  const k = harbourScale(board);
  let [best, d] = [0, Infinity];
  harbourPlan(board).track.forEach(([u, v], i) => {
    const e = Math.hypot(u * k - x, v * k - z);
    if (e < d) [best, d] = [i, e];
  });
  return best;
}

/** outline of the tray in the scene */
export const trayLoop = (board: BoardSize, count: number): P2[] =>
  harbourPlan(board).loop(harbourPlan(board).edge + 0.4, count).map(([x, z]) => [x * harbourScale(board), z * harbourScale(board)]);

/** how far out a place in the scene lies: 0 in the middle, 1 at the edge of the tray */
export const trayLevel = (x: number, z: number, board: BoardSize) => {
  const { level, edge } = harbourPlan(board);
  return level(x, z) / harbourScale(board) / (edge + 0.4);
};

/** a thrown boat: how far it flies into the basin, how deep it sinks, how far the water lies below the quay */
export const OVERBOARD = { far: 1.45, deep: 1.5, down: 0.38 };

/** What the die meets in the town: it always ends up afloat in the basin. Houses and lighthouse throw it back, and the
 *  quay slopes a little (unseen), so that it never lies on a field. Heights in the scene. */
export const BASIN = {
  water: HARBOUR_LIFT - 0.1,
  /** the quay at its inner and outer edge */
  quay: [HARBOUR_LIFT + QUAY * 0.93, HARBOUR_LIFT + QUAY * 0.93 + 0.17],
  /** the fronts of the houses, and their roofs at the edge of the tray */
  front: 1.5,
  rim: 2.15,
  /** the lighthouse, a slender cone for the die: how wide at the water (plan units), how high */
  rock: 1.2,
  tower: 3.8,
  /** the ridge over a jetty: half its width (plan units) and its height */
  plank: 0.46,
  ridge: 0.8,
} as const;

/** height of what lies under the die at a place in the scene */
export function townFloor(x: number, z: number, board: BoardSize) {
  const { R, edge } = harbourPlan(board);
  const l = trayLevel(x, z, board) * (edge + 0.4);
  const d = Math.hypot(x, z) / harbourScale(board);
  if (d < BASIN.rock) return BASIN.tower + ((BASIN.water - BASIN.tower) * d) / BASIN.rock;
  if (l < R - 0.52) return BASIN.water;
  if (l < R + 0.52) return BASIN.quay[0] + (BASIN.quay[1] - BASIN.quay[0]) * ((l - R + 0.52) / 1.04);
  return BASIN.front + (BASIN.rim - BASIN.front) * Math.min(1, (l - R - 0.52) / (edge - R - 0.12));
}
