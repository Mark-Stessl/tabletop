// Sailing: on open water a boat glides along the track instead of hopping from field to field. Its
// bow always points where it is going, under way and at rest. It heels a little, bobs, and swerves inward round boats in its way.
// On the wooden jetty (the goal) it hops as before; there it is safe.

import * as THREE from 'three';
import { trackLength, type BoardSize, type Color } from '@tabletop/shared';
import { planHops, easeInOutSine, type Arc, type HopPlan, type Obstacle } from './hops';
import { harbourSpot, nearestField, quayTangent } from './harbour/plan';
import { absoluteFieldOf, FIELD, harborPoint } from './layout';
import { mnHarbour } from './mnMap';

/** how long a sailed stretch takes: a short start and stop, then a steady pace */
export const sailMs = (fields: number) => 260 + 170 * fields;
/** how far inward a boat swerves to pass another one */
const SWERVE = 0.5;
/** a waypoint closer than this to a standing boat counts as taken */
const TAKEN_R = 0.45 * FIELD;
/** a ramming boat touches its victim this far before the victim's field */
const RAM_REACH = 0.45;
/** the way the hull points at rest (see cutter() in seaChart.ts) */
const REST_HEADING = 0.48;
const HEEL = 0.11;
const BOB = 0.018;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);
const pace = (u: number) => 0.35 * u + 0.65 * easeInOutSine(u);

/** the line sailed through points[0..], pushed inward where a boat lies in the way */
function course(points: THREE.Vector3[], obstacles: Obstacle[]) {
  const push = points.map((p, i) =>
    i > 0 && i < points.length - 1 && obstacles.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < TAKEN_R) ? SWERVE : 0,
  );
  const way = points.map((p, i) => {
    const off = i > 0 && i < points.length - 1 ? Math.max(push[i]!, (push[i - 1] ?? 0) / 2, (push[i + 1] ?? 0) / 2) : 0;
    const r = Math.hypot(p.x, p.z);
    const k = off && r > off ? 1 - off / r : 1;
    return new THREE.Vector3(p.x * k, p.y, p.z * k);
  });
  return new THREE.CatmullRomCurve3(way, false, 'centripetal');
}

/**
 * Plan a move whose first `water` segments are on the water: one glide over those, then hops.
 * With `ram` (the move throws a boat out) the glide notes when the bow touches the victim.
 */
export function planMove(
  points: THREE.Vector3[],
  water: number,
  obstacles: Obstacle[],
  opts: { strike?: boolean; reduced?: boolean } = {},
): HopPlan {
  if (water <= 0) return planHops(points, obstacles, opts);
  const n = points.length - 1;
  const curve = course(points.slice(0, water + 1), obstacles);
  const ms = sailMs(water);
  const glide: Arc = { a: 0, b: water, t0: 0, ms, h: 0, p: 2, sail: curve };
  if (opts.strike && water === n) {
    const target = 1 - Math.min(0.6, RAM_REACH / curve.getLength());
    let t = 0;
    while (t < 1 && pace(t) < target) t += 0.01;
    glide.strike = { t1: t * ms, t2: (1 - t) * ms, reach: RAM_REACH, y: 0 };
  }
  if (water >= n) return { arcs: [glide], total: ms, ghosts: [] };
  const rest = planHops(points.slice(water), obstacles, { reduced: opts.reduced });
  return {
    arcs: [glide, ...rest.arcs.map((a) => ({ ...a, a: a.a + water, b: a.b + water, t0: a.t0 + ms }))],
    total: ms + rest.total,
    ghosts: rest.ghosts.map((g) => ({ ...g, t0: g.t0 + ms, t1: g.t1 + ms })),
  };
}

/** where the boat is `local` ms into a sailed stretch */
export function sailPose(arc: Arc, local: number, out: THREE.Vector3) {
  const u = clamp01(local / arc.ms);
  arc.sail!.getPointAt(pace(u), out);
  // rides the swell while under way
  out.y += BOB * Math.sin(local / 75) * Math.sin(Math.PI * u);
  return out;
}

const UP = new THREE.Vector3(0, 1, 0);
const tangent = new THREE.Vector3();
const heel = new THREE.Quaternion();
const still = new THREE.Quaternion();

/**
 * The way of travel where a boat stands (angle on the board, atan2(z, x)): along the ring, towards
 * the middle on the jetty, and in the harbour the way it will set off (in the harbour town: towards the quay).
 */
export function heading(color: Color, progress: number, piece: number, board: BoardSize = 4) {
  if (mnHarbour()) {
    const field = absoluteFieldOf(color, progress, board);
    if (field !== null) return quayTangent(field, board);
    const [x, , z] = progress < 0 ? harbourMiddle(color, board) : harbourSpot(color, progress, null, piece, board);
    return Math.atan2(z, x) + Math.PI;
  }
  const [x, z] = harborPoint(color, Math.max(0, progress), piece, board);
  return Math.atan2(z, x) + (progress < trackLength(board) ? Math.PI / 2 : Math.PI);
}

/** the middle of a colour's four berths */
function harbourMiddle(color: Color, board: BoardSize) {
  const spots = [0, 1, 2, 3].map((i) => harbourSpot(color, -1, null, i, board));
  return [0, 1, 2].map((k) => spots.reduce((s, p) => s + p[k]!, 0) / 4) as [number, number, number];
}

/** the way a boat lies that stands somewhere on the ring */
export const headingAt = (x: number, z: number, board: BoardSize) => (mnHarbour() ? quayTangent(nearestField(x, z, board), board) : Math.atan2(z, x) + Math.PI / 2);

/** turns the hull so its bow points along `angle` */
export const turnTo = (angle: number, out: THREE.Quaternion) => out.setFromAxisAngle(UP, REST_HEADING - angle);

/** bow forward and a slight lean, eased in as the boat sets off and out as it comes to rest */
export function sailTurn(arc: Arc, local: number, from: number, to: number, out: THREE.Quaternion) {
  const u = clamp01(local / arc.ms);
  const under = smooth(clamp01(u / 0.2)) * (1 - smooth(clamp01((u - 0.76) / 0.24)));
  arc.sail!.getTangentAt(pace(u), tangent);
  turnTo(Math.atan2(tangent.z, tangent.x), out);
  heel.setFromAxisAngle(tangent.setY(0).normalize(), HEEL + 0.04 * Math.sin(local / 110));
  return out.premultiply(heel).slerp(turnTo(u < 0.5 ? from : to, still), 1 - under);
}

/** the sailed stretch under way `elapsed` ms into a move, if any */
export function sailingArc(arcs: Arc[] | undefined, elapsed: number): Arc | null {
  return arcs?.find((a) => a.sail && elapsed > a.t0 && elapsed < a.t0 + a.ms) ?? null;
}
