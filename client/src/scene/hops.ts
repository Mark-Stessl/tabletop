// Obstacle-aware arcs for moving pieces.
//
// A move is a chain of hops, one per field. A field that another piece stands on is never landed on:
// the mover flies over it in one longer arc from the free field before to the free field after, high
// enough that its sole clears the standing piece (real lathe profile, see pieceShape.ts) along the
// whole arc. Neighbouring hops are raised a little so the jump heights change smoothly.
//
// Every arc is checked by sampling the very curve the renderer plays (arcPose), so what is checked is
// what is shown. If no lift can clear a piece (it already overlaps the start or end of the arc), that
// piece is returned as a "ghost": the scene fades it out briefly instead.

import * as THREE from 'three';
import { BOARD_TOP, FIELD } from './layout';
import { clearHeight, tiltExtent } from './pieceShape';
import { sailPose } from './sail';

/** a standing piece the mover has to avoid */
export interface Obstacle {
  key: string;
  x: number;
  z: number;
}

/** fade a standing piece while [t0, t1] (ms, tween-relative) because no arc can clear it */
export interface GhostSpan {
  key: string;
  t0: number;
  t1: number;
}

/** One airborne stretch of a move: points[a] -> points[b]; fields in between are flown over. */
export interface Arc {
  a: number;
  b: number;
  /** start and duration (ms, relative to the tween start) */
  t0: number;
  ms: number;
  /** apex height above the line between the end points */
  h: number;
  /** flatness of the top: 2 = parabola, higher = a little more hang time at the apex */
  p: number;
  /** capturing arc: flies in, bumps the victim `t1` ms in, then plops onto the victim's field */
  strike?: Strike;
  /** sailed on open water along this line instead of jumped (sail.ts) */
  sail?: THREE.CatmullRomCurve3;
}

interface Strike {
  t1: number;
  t2: number;
  /** horizontal distance to the victim's centre at impact */
  reach: number;
  /** sole height at impact */
  y: number;
}

export interface HopPlan {
  arcs: Arc[];
  total: number;
  ghosts: GhostSpan[];
}

export const HOP_MS = 125;
/** apex of an ordinary one-field hop */
export const HOP_H = 0.42;
/** the capturing hop: last segment is longer and bumps the victim part-way through */
export const LAST_HOP_MS = HOP_MS * 1.7;
export const IMPACT_U = 0.48;
/** consecutive arcs differ in height by at most this factor */
const SMOOTH_RATIO = 1.5;
const MAX_H = 2.6;
/** a waypoint closer than this to a standing piece counts as occupied */
const OCCUPIED_R = 0.45 * FIELD;

/** contact of an ordinary capture: half a field short of the victim, at its waist */
const STRIKE_LOW = { reach: 0.5, y: 0.32 };
/** contact when the field before the victim is taken: comes down on the victim's head */
const STRIKE_HIGH = { reach: 0.3, y: 0.8 };
/** after the bump: share of the settle spent hanging in place while the victim topples away */
const STRIKE_HOLD = 0.5;
/** how far it bounces back off the victim (world units) */
const STRIKE_RECOIL = 0.1;
/** the settle after the bump, relative to the original plop */
const STRIKE_SETTLE = 2.6;

export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** vertical profile of an arc: 1 - |2u - 1|^p (p = 2 is the parabola 4u(1 - u)) */
export const arcShape = (u: number, p: number) => 1 - Math.pow(Math.abs(2 * u - 1), p);
/** higher hops hang a little longer at the top (none with reduced motion) */
const hangFor = (h: number, reduced: boolean) => (reduced ? 2 : 2 + 0.6 * clamp01((h - 0.5) / 0.6));

const horiz = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(b.x - a.x, b.z - a.z);

// ---- clearance solver ------------------------------------------------------------------------

/** One sampled moment of a path: horizontal position, sole height above the board, tilt extent. */
export interface PathSample {
  x: number;
  z: number;
  y: number;
  drop: number;
  reach: number;
}
/** writes the pose at u (0..1) of a path whose apex is h */
export type Sampler = (u: number, h: number, out: PathSample) => void;

const SAMPLES = 64;
const sample: PathSample = { x: 0, z: 0, y: 0, drop: 0, reach: 0 };

function touchesAt(s: PathSample, o: Obstacle) {
  const need = clearHeight(Math.hypot(s.x - o.x, s.z - o.z), s.reach);
  return need > -Infinity && s.y - s.drop < need;
}

/** obstacles the path touches between (not at) its end points */
function touching(sampler: Sampler, h: number, obstacles: Obstacle[]): Obstacle[] {
  const hit: Obstacle[] = [];
  for (const o of obstacles) {
    for (let i = 1; i < SAMPLES; i++) {
      sampler(i / SAMPLES, h, sample);
      if (touchesAt(sample, o)) {
        hit.push(o);
        break;
      }
    }
  }
  return hit;
}

/** a piece the path cannot clear, and the part of the path (u0..u1) that touches it */
export interface GhostU {
  key: string;
  u0: number;
  u1: number;
}

/** Where along the path (0..1, a little padded) it touches `o`. */
function touchRange(sampler: Sampler, h: number, o: Obstacle): GhostU {
  let u0 = 1;
  let u1 = 0;
  for (let i = 0; i <= SAMPLES; i++) {
    sampler(i / SAMPLES, h, sample);
    if (!touchesAt(sample, o)) continue;
    u0 = Math.min(u0, i / SAMPLES);
    u1 = Math.max(u1, i / SAMPLES);
  }
  return { key: o.key, u0: Math.max(0, u0 - 0.05), u1: Math.min(1, u1 + 0.05) };
}

/** Ghost spans in ms for a path that starts at `t0` and takes `ms` (u maps linearly to time). */
export const ghostSpans = (ghosts: GhostU[], t0: number, ms: number): GhostSpan[] =>
  ghosts.map((g) => ({ key: g.key, t0: t0 + g.u0 * ms, t1: t0 + g.u1 * ms }));

/**
 * Smallest apex >= `base` at which the path clears every obstacle. Obstacles that already overlap
 * an end point (no lift helps) and any that still collide at `max` come back as ghosts.
 */
export function solveLift(
  sampler: Sampler,
  obstacles: Obstacle[],
  base: number,
  max = MAX_H,
): { h: number; ghosts: GhostU[] } {
  const solved = solveLiftKeys(sampler, obstacles, base, max);
  const byKey = new Map(obstacles.map((o) => [o.key, o]));
  return { h: solved.h, ghosts: solved.ghosts.map((k) => touchRange(sampler, solved.h, byKey.get(k)!)) };
}

function solveLiftKeys(
  sampler: Sampler,
  obstacles: Obstacle[],
  base: number,
  max: number,
): { h: number; ghosts: string[] } {
  if (obstacles.length === 0) return { h: base, ghosts: [] };
  // only pieces near the path matter
  const near = obstacles.filter((o) => {
    for (let i = 0; i <= 8; i++) {
      sampler(i / 8, base, sample);
      if (Math.hypot(sample.x - o.x, sample.z - o.z) < 2.6 * FIELD) return true;
    }
    return false;
  });
  const ghosts: string[] = [];
  const rest = near.filter((o) => {
    sampler(0, base, sample);
    const a = touchesAt(sample, o);
    sampler(1, base, sample);
    if (a || touchesAt(sample, o)) {
      ghosts.push(o.key);
      return false;
    }
    return true;
  });
  if (touching(sampler, base, rest).length === 0) return { h: base, ghosts };
  for (let h = base + 0.02; h < max; h += 0.02) {
    if (touching(sampler, h, rest).length === 0) return { h, ghosts };
  }
  return { h: max, ghosts: [...ghosts, ...touching(sampler, max, rest).map((o) => o.key)] };
}

// ---- arcs --------------------------------------------------------------------------------------

/** Position (piece foot centre) `local` ms into `arc`. */
export function arcPose(arc: Arc, pts: THREE.Vector3[], local: number, out: THREE.Vector3) {
  if (arc.sail) {
    sailPose(arc, local, out);
    return;
  }
  const a = pts[arc.a];
  const b = pts[arc.b];
  const st = arc.strike;
  if (!st) {
    const u = clamp01(local / arc.ms);
    out.lerpVectors(a, b, easeInOutSine(u));
    out.y += arc.h * arcShape(u, arc.p);
    return;
  }
  const X = strikeX(a, b, st.reach);
  if (local < st.t1) {
    const u = clamp01(local / st.t1);
    out.lerpVectors(a, b, X * Math.pow(u, 1.4));
    out.y += strikeRise(u, arc.h, st.y);
  } else {
    // lost its momentum on the victim: bounces back a touch while the victim topples out of the
    // way, then settles onto the field with a little float
    const v = clamp01((local - st.t1) / st.t2);
    const m = clamp01((v - STRIKE_HOLD) / (1 - STRIKE_HOLD));
    const len = horiz(a, b);
    const recoil = len > 1e-6 ? (STRIKE_RECOIL / len) * Math.sin(Math.PI * clamp01(v / STRIKE_HOLD)) ** 2 : 0;
    out.lerpVectors(a, b, X + (1 - X) * easeInOutSine(m) - recoil);
    out.y += (1 - v) * (1 - v) * st.y + 2 * v * (1 - v) * (st.y + 0.14);
  }
}

/** fraction of the arc covered at impact */
const strikeX = (a: THREE.Vector3, b: THREE.Vector3, reach: number) => {
  const len = horiz(a, b);
  return len > 1e-6 ? Math.max(0.1, 1 - reach / len) : 1;
};

/** rise before impact: a parabola with apex h that comes down to y at u = 1 */
function strikeRise(u: number, h: number, y: number) {
  const hh = Math.max(h, y);
  const w = (1 + Math.sqrt(Math.max(0, 1 - y / hh))) / 2;
  return 4 * hh * w * u * (1 - w * u);
}

function hopSampler(a: THREE.Vector3, b: THREE.Vector3, reduced: boolean): Sampler {
  return (u, h, s) => {
    const x = easeInOutSine(u);
    s.x = a.x + (b.x - a.x) * x;
    s.z = a.z + (b.z - a.z) * x;
    s.y = a.y + (b.y - a.y) * x - BOARD_TOP + h * arcShape(u, hangFor(h, reduced));
    s.drop = 0;
    s.reach = 0;
  };
}

function strikeSampler(a: THREE.Vector3, b: THREE.Vector3, st: { reach: number; y: number }): Sampler {
  const X = strikeX(a, b, st.reach);
  return (u, h, s) => {
    const x = X * Math.pow(u, 1.4);
    s.x = a.x + (b.x - a.x) * x;
    s.z = a.z + (b.z - a.z) * x;
    s.y = a.y + (b.y - a.y) * x - BOARD_TOP + strikeRise(u, h, st.y);
    s.drop = 0;
    s.reach = 0;
  };
}

/**
 * Plan a move along `points` (points[0] = where the piece is now, then one waypoint per field).
 * With `strike`, the last arc is the capturing hop onto the victim (keep the victim out of
 * `obstacles`).
 */
export function planHops(
  points: THREE.Vector3[],
  obstacles: Obstacle[],
  opts: { strike?: boolean; reduced?: boolean; baseH?: number } = {},
): HopPlan {
  const reduced = !!opts.reduced;
  const baseH = opts.baseH ?? HOP_H;
  const n = points.length - 1;
  const stops = [0];
  for (let i = 1; i < n; i++) {
    const p = points[i];
    if (!obstacles.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < OCCUPIED_R)) stops.push(i);
  }
  if (n > 0) stops.push(n);

  const arcs: Arc[] = [];
  const ghostKeys: GhostU[][] = [];
  for (let s = 1; s < stops.length; s++) {
    const a = points[stops[s - 1]];
    const b = points[stops[s]];
    const last = s === stops.length - 1;
    if (last && opts.strike) {
      // the waist bump needs room in front of the victim; with a piece there, come down on its head
      let kind = STRIKE_LOW;
      let solved = solveLift(strikeSampler(a, b, kind), obstacles, 0.5);
      if (solved.ghosts.length) {
        kind = STRIKE_HIGH;
        solved = solveLift(strikeSampler(a, b, kind), obstacles, 0.9);
      }
      arcs.push({
        a: stops[s - 1],
        b: stops[s],
        t0: 0,
        ms: 0,
        h: solved.h,
        p: 2,
        strike: { t1: 0, t2: 0, ...kind },
      });
      ghostKeys.push(solved.ghosts);
    } else {
      const solved = solveLift(hopSampler(a, b, reduced), obstacles, baseH);
      arcs.push({ a: stops[s - 1], b: stops[s], t0: 0, ms: 0, h: solved.h, p: 2 });
      ghostKeys.push(solved.ghosts);
    }
  }

  // no sudden change of jump height: neighbours of a high arc go up a little too (raising an arc
  // only ever lifts it further from everything, so clearance stays intact)
  for (let i = 1; i < arcs.length; i++) arcs[i].h = Math.max(arcs[i].h, arcs[i - 1].h / SMOOTH_RATIO);
  for (let i = arcs.length - 2; i >= 0; i--) arcs[i].h = Math.max(arcs[i].h, arcs[i + 1].h / SMOOTH_RATIO);

  let t = 0;
  const ghosts: GhostSpan[] = [];
  arcs.forEach((arc, i) => {
    const len = horiz(points[arc.a], points[arc.b]) / FIELD;
    arc.t0 = t;
    if (arc.strike) {
      const st = arc.strike;
      const high = st.y > 0.5;
      // longer and higher flights take longer; the bump and plop keep their snap
      st.t1 = IMPACT_U * LAST_HOP_MS * Math.max(1, Math.sqrt(arc.h / 0.5)) + Math.max(0, len - 1) * HOP_MS * 1.1;
      st.t2 = (1 - IMPACT_U) * LAST_HOP_MS * STRIKE_SETTLE * (high ? 1.25 : 1);
      arc.ms = st.t1 + st.t2;
    } else {
      arc.p = hangFor(arc.h, reduced);
      // a natural hop time for its height (time of flight grows with sqrt(height)), at least one
      // ordinary hop per field, plus a touch of extra hang for high ones
      const hang = reduced ? 1 : 1 + 0.12 * clamp01((arc.h - 0.5) / 0.6);
      arc.ms = HOP_MS * Math.max(len, 0.6, Math.sqrt(arc.h / HOP_H)) * hang;
    }
    t += arc.ms;
    // (a strike's u covers its flight up to the bump; touching at the bump lasts until it lands)
    const dur = arc.strike ? arc.strike.t1 : arc.ms;
    for (const g of ghostSpans(ghostKeys[i], arc.t0, dur)) ghosts.push(arc.strike && g.t1 >= arc.t0 + dur * 0.95 ? { ...g, t1: t } : g);
  });
  return { arcs, total: t, ghosts };
}

/** Pose of a hop tween `elapsed` ms in. */
export function hopPose(arcs: Arc[], pts: THREE.Vector3[], elapsed: number, out: THREE.Vector3) {
  if (arcs.length === 0) {
    out.copy(pts[pts.length - 1]);
    return;
  }
  let arc = arcs[arcs.length - 1];
  for (const c of arcs) {
    if (elapsed < c.t0 + c.ms) {
      arc = c;
      break;
    }
  }
  arcPose(arc, pts, Math.max(0, elapsed - arc.t0), out);
}

// ---- single flights (pop out of the base, fly / hop home) ---------------------------------------

/** Pop out of the base: rises and travels over the first 72 % of its time, then a small bounce. */
export const POP_TRAVEL = 0.72;
export const POP_H = 1.1;

export function popSampler(a: THREE.Vector3, b: THREE.Vector3): Sampler {
  return (u, h, s) => {
    const x = easeInOutCubic(u);
    s.x = a.x + (b.x - a.x) * x;
    s.z = a.z + (b.z - a.z) * x;
    s.y = a.y + (b.y - a.y) * x - BOARD_TOP + h * 4 * u * (1 - u);
    s.drop = 0;
    s.reach = 0;
  };
}

/** Plain capture: flies home tumbling once (`tumble`: full turns over the flight). */
export function flySampler(a: THREE.Vector3, b: THREE.Vector3, tumble: number): Sampler {
  return (u, h, s) => {
    const x = easeInOutCubic(u);
    s.x = a.x + (b.x - a.x) * x;
    s.z = a.z + (b.z - a.z) * x;
    s.y = a.y + (b.y - a.y) * x - BOARD_TOP + h * 4 * u * (1 - u);
    const t = tiltExtent(Math.PI * 2 * tumble * x);
    s.drop = t.drop;
    s.reach = t.reach;
  };
}

/** Knocked piece hopping home: leans into the take-off and back for the landing (`lean` rad). */
export function homeHopSampler(a: THREE.Vector3, b: THREE.Vector3, lean: number): Sampler {
  return (u, h, s) => {
    const x = easeInOutCubic(u);
    s.x = a.x + (b.x - a.x) * x;
    s.z = a.z + (b.z - a.z) * x;
    s.y = a.y + (b.y - a.y) * x - BOARD_TOP + h * 4 * u * (1 - u);
    const t = tiltExtent(lean * Math.sin(Math.PI * 2 * u));
    s.drop = t.drop;
    s.reach = t.reach;
  };
}

/** Back to a rest spot after an animation was cut short: one hop (lower for short distances). */
export function glidePlan(from: THREE.Vector3, to: THREE.Vector3, obstacles: Obstacle[], reduced: boolean): HopPlan {
  const len = horiz(from, to) / FIELD;
  return planHops([from, to], obstacles, { reduced, baseH: HOP_H * Math.min(1, Math.max(0.3, len)) });
}
