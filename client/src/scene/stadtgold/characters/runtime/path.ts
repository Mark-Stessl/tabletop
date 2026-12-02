// Paths for travelling characters (plain TS, no three.js).
//
// Ground / float travel: a smooth curve (centripetal Catmull-Rom) through the lane points of the
// spaces passed, sampled densely. Characters standing in the way are stepped around: the samples are
// pushed sideways and smoothed until the mover's footprint clears every obstacle (staying on the
// ring of spaces). What still collides afterwards is hopped over with a parabolic bump whose height
// comes from the obstacle's height, or, if the mover can't jump that high (a motorcycle, a snake),
// left for the runtime ghosting (the standing figure fades while the mover passes through).
//
// Hops: arcs from point to point, raised until they clear every obstacle (clearArc).

import { clampToRing, surfaceY, type Vec3 } from '../../geometry';

export interface Obstacle {
  x: number;
  /** ground level the obstacle stands on */
  y: number;
  z: number;
  /** footprint radius (already scaled) */
  r: number;
  /** height (already scaled) */
  h: number;
}

export interface Bump {
  s0: number;
  s1: number;
  /** apex height of the parabola between s0 and s1 */
  h: number;
}

export interface Track {
  xs: Float64Array;
  ys: Float64Array;
  zs: Float64Array;
  /** cumulative distance at each sample */
  cum: Float64Array;
  length: number;
  bumps: Bump[];
}

const SAMPLE = 0.06;
/** clearance between footprints while passing */
const PASS_GAP = 0.03;

function catmull(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, n: number, out: Vec3[]) {
  // centripetal parametrisation: no loops or overshoot at tight corners
  const d = (a: Vec3, b: Vec3) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[2] - a[2])));
  const t0 = 0;
  const t1 = t0 + d(p0, p1);
  const t2 = t1 + d(p1, p2);
  const t3 = t2 + d(p2, p3);
  for (let k = 0; k < n; k++) {
    const t = t1 + ((t2 - t1) * k) / n;
    const pt: Vec3 = [0, 0, 0];
    for (const c of [0, 2] as const) {
      const a1 = ((t1 - t) / (t1 - t0)) * p0[c] + ((t - t0) / (t1 - t0)) * p1[c];
      const a2 = ((t2 - t) / (t2 - t1)) * p1[c] + ((t - t1) / (t2 - t1)) * p2[c];
      const a3 = ((t3 - t) / (t3 - t2)) * p2[c] + ((t - t2) / (t3 - t2)) * p3[c];
      const b1 = ((t2 - t) / (t2 - t0)) * a1 + ((t - t0) / (t2 - t0)) * a2;
      const b2 = ((t3 - t) / (t3 - t1)) * a2 + ((t - t1) / (t3 - t1)) * a3;
      pt[c] = ((t2 - t) / (t2 - t1)) * b1 + ((t - t1) / (t2 - t1)) * b2;
    }
    pt[1] = p1[1] + ((p2[1] - p1[1]) * k) / n;
    out.push(pt);
  }
}

function dedupe(points: Vec3[]): Vec3[] {
  const out: Vec3[] = [];
  for (const p of points) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.02) out.push(p);
  }
  if (out.length === 1 && points.length > 1) out.push(points[points.length - 1]);
  return out;
}

/**
 * Build a ground/float track through `points` for a mover of footprint `r` that can lift its feet
 * at most `maxLift`. `ring`: keep the path on the ring of spaces.
 */
export function buildTrack(points: Vec3[], r: number, maxLift: number, obstacles: Obstacle[], ring: boolean): Track {
  const pts = dedupe(points);
  const raw: Vec3[] = [];
  if (pts.length < 2) {
    raw.push([...pts[0]] as Vec3, [...pts[0]] as Vec3);
  } else {
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? mirror(pts[i + 1], pts[i]);
      const p3 = pts[i + 2] ?? mirror(pts[i], pts[i + 1]);
      const n = Math.max(2, Math.ceil(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]) / SAMPLE));
      catmull(p0, pts[i], pts[i + 1], p3, n, raw);
    }
    raw.push([...pts[pts.length - 1]] as Vec3);
  }
  const start = raw[0];
  const end = raw[raw.length - 1];
  // figures touching the start or the end can't be avoided (they are making room / standing next to the slot)
  const obs = obstacles.filter((o) => {
    const need = (r + o.r) * 0.92;
    return Math.hypot(start[0] - o.x, start[2] - o.z) >= need && Math.hypot(end[0] - o.x, end[2] - o.z) >= need;
  });

  const N = raw.length;
  const xs = new Float64Array(N);
  const ys = new Float64Array(N);
  const zs = new Float64Array(N);
  raw.forEach((p, i) => {
    xs[i] = p[0];
    ys[i] = p[1];
    zs[i] = p[2];
  });

  if (obs.length && N > 4) {
    // step around: push colliding samples sideways, then relax the curve
    for (let iter = 0; iter < 30; iter++) {
      let hit = false;
      for (let i = 2; i < N - 2; i++) {
        const tx = xs[i + 1] - xs[i - 1];
        const tz = zs[i + 1] - zs[i - 1];
        const tl = Math.hypot(tx, tz) || 1;
        const nx = -tz / tl;
        const nz = tx / tl;
        for (const o of obs) {
          const dx = xs[i] - o.x;
          const dz = zs[i] - o.z;
          const d = Math.hypot(dx, dz);
          const need = r + o.r + PASS_GAP;
          if (d >= need) continue;
          hit = true;
          let side = dx * nx + dz * nz;
          if (Math.abs(side) < 1e-3) side = 1;
          const push = (need - d) * 0.7;
          xs[i] += Math.sign(side) * nx * push;
          zs[i] += Math.sign(side) * nz * push;
          if (ring) {
            const [cx, cz] = clampToRing(xs[i], zs[i]);
            xs[i] = cx;
            zs[i] = cz;
          }
        }
      }
      if (!hit) break;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < N - 1; i++) {
          xs[i] = xs[i] * 0.5 + (xs[i - 1] + xs[i + 1]) * 0.25;
          zs[i] = zs[i] * 0.5 + (zs[i - 1] + zs[i + 1]) * 0.25;
        }
      }
    }
  }

  const cum = new Float64Array(N);
  for (let i = 1; i < N; i++) cum[i] = cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
  const length = cum[N - 1];

  // what still collides is hopped over (if the mover can jump that high)
  const raw2: Bump[] = [];
  for (const o of obs) {
    const need = o.y + o.h + 0.05;
    let c0 = -1;
    let lift = 0;
    const flush = (c1: number) => {
      if (c0 < 0) return;
      if (lift <= maxLift) raw2.push(bumpFor(cum[c0], cum[c1], lift, length));
      c0 = -1;
      lift = 0;
    };
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(xs[i] - o.x, zs[i] - o.z);
      if (d < r + o.r + 0.005) {
        if (c0 < 0) c0 = i;
        lift = Math.max(lift, need - ys[i]);
      } else flush(i - 1);
    }
    flush(N - 1);
  }
  return { xs, ys, zs, cum, length, bumps: mergeBumps(raw2, length) };
}

function mirror(a: Vec3, b: Vec3): Vec3 {
  return [2 * b[0] - a[0], b[1], 2 * b[2] - a[2]];
}

function bumpFor(c0: number, c1: number, need: number, length: number): Bump {
  const ramp = 0.2 + need * 0.3;
  const s0 = Math.max(0, c0 - ramp);
  const s1 = Math.min(length, c1 + ramp);
  const span = Math.max(1e-3, s1 - s0);
  const ue = Math.max(0.12, Math.min(c0 - s0, s1 - c1) / span);
  return { s0, s1, h: Math.min(need * 2.2, need / (4 * ue * (1 - ue))) };
}

function mergeBumps(bumps: Bump[], length: number): Bump[] {
  const sorted = [...bumps].sort((a, b) => a.s0 - b.s0);
  const out: Bump[] = [];
  for (const b of sorted) {
    const last = out[out.length - 1];
    if (last && b.s0 < last.s1) {
      last.s1 = Math.min(length, Math.max(last.s1, b.s1));
      last.h = Math.max(last.h, b.h);
    } else out.push({ ...b });
  }
  return out;
}

export interface TrackSample {
  x: number;
  y: number;
  z: number;
  /** unit tangent (x, z) */
  tx: number;
  tz: number;
  /** current bump lift and its fraction of the bump apex (0..1) */
  lift: number;
  air: number;
}

/** Point at distance s along the track. */
export function sampleTrack(t: Track, s: number, out: TrackSample): TrackSample {
  const N = t.cum.length;
  const d = Math.max(0, Math.min(t.length, s));
  let lo = 0;
  let hi = N - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t.cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const seg = t.cum[hi] - t.cum[lo];
  const u = seg > 1e-9 ? (d - t.cum[lo]) / seg : 0;
  out.x = t.xs[lo] + (t.xs[hi] - t.xs[lo]) * u;
  out.y = t.ys[lo] + (t.ys[hi] - t.ys[lo]) * u;
  out.z = t.zs[lo] + (t.zs[hi] - t.zs[lo]) * u;
  // tangent over a short window so it turns smoothly through the samples
  const a = Math.max(0, lo - 1);
  const b = Math.min(N - 1, hi + 1);
  const tx = t.xs[b] - t.xs[a];
  const tz = t.zs[b] - t.zs[a];
  const tl = Math.hypot(tx, tz);
  out.tx = tl > 1e-9 ? tx / tl : 0;
  out.tz = tl > 1e-9 ? tz / tl : 0;
  out.lift = 0;
  out.air = 0;
  for (const bm of t.bumps) {
    if (d <= bm.s0 || d >= bm.s1) continue;
    const v = (d - bm.s0) / (bm.s1 - bm.s0);
    const p = 4 * v * (1 - v);
    if (bm.h * p > out.lift) {
      out.lift = bm.h * p;
      out.air = p;
    }
  }
  return out;
}

// ---------- timing ----------

/**
 * Smooth start / cruise / smooth stop: distance covered after `t` seconds on a track of `length`
 * travelled at cruise speed `v` with cosine ramps of `ramp` seconds. Returns the total duration too.
 */
export function travelTime(length: number, v: number, ramp: number): number {
  const dRamp = (v * ramp) / 2;
  if (length >= 2 * dRamp) return 2 * ramp + (length - 2 * dRamp) / v;
  // too short to reach cruise speed: scale the ramps down
  return 2 * Math.sqrt((length * ramp) / v);
}

export function travelDistance(t: number, length: number, v: number, ramp: number): number {
  const total = travelTime(length, v, ramp);
  if (t <= 0) return 0;
  if (t >= total) return length;
  const dRamp = (v * ramp) / 2;
  let r = ramp;
  let vc = v;
  if (length < 2 * dRamp) {
    r = total / 2;
    vc = length / r;
  }
  const rampDist = (tt: number) => vc * (tt / 2 - (r / (2 * Math.PI)) * Math.sin((Math.PI * tt) / r));
  const dr = (vc * r) / 2;
  if (t < r) return rampDist(t);
  const cruise = total - 2 * r;
  if (t < r + cruise) return dr + vc * (t - r);
  const back = total - t;
  return length - rampDist(back);
}

// ---------- hop arcs ----------

export function easeInOutSine(u: number) {
  return 0.5 - 0.5 * Math.cos(Math.PI * u);
}

/** Point on a hop arc at u in [0,1] (horizontal eased, vertical parabola over the straight line). */
export function arcPoint(a: Vec3, b: Vec3, h: number, u: number, out: { x: number; y: number; z: number }) {
  const e = easeInOutSine(u);
  out.x = a[0] + (b[0] - a[0]) * e;
  out.y = a[1] + (b[1] - a[1]) * u + h * 4 * u * (1 - u);
  out.z = a[2] + (b[2] - a[2]) * e;
  return out;
}

const tmp = { x: 0, y: 0, z: 0 };

/** Lowest apex lift >= h at which the arc a -> b of a mover with footprint r clears every obstacle and the board edge. */
export function clearArc(a: Vec3, b: Vec3, h: number, r: number, obstacles: Obstacle[]): number {
  let need = h;
  const N = 48;
  for (let i = 1; i < N; i++) {
    const u = i / N;
    const para = 4 * u * (1 - u);
    arcPoint(a, b, 0, u, tmp);
    const base = tmp.y;
    const sy = surfaceY(tmp.x, tmp.z);
    if (base + need * para < sy + 0.005) need = Math.max(need, (sy + 0.005 - base) / para);
    for (const o of obstacles) {
      const reach = (r + o.r) * 0.97;
      // figures touching the take-off or landing spot can't be jumped over (they are making room)
      if (Math.hypot(a[0] - o.x, a[2] - o.z) < reach || Math.hypot(b[0] - o.x, b[2] - o.z) < reach) continue;
      if (Math.hypot(tmp.x - o.x, tmp.z - o.z) < reach) {
        const req = (o.y + o.h + 0.06 - base) / para;
        if (req > need) need = req;
      }
    }
  }
  return Math.min(need, 3.2);
}
