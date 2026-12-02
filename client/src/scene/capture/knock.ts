// "Playful knock": what a captured piece does after the attacker bumps it.
//
// A procedural tumble (no physics engine, nothing to load): the victim tips over its front foot
// rim away from the impact, bounces twice on the board, slides and rolls a little, lies still for a
// moment, stands back up over the same rim and hops home in an arc, landing with a small settle.
// Cosmetic only and randomised per client; the game state is authoritative and the piece always
// ends exactly at its base.
//
// All times are ms from the moment of impact. Poses are sampled from closed-form curves, so any
// frame (or a frame rate hiccup) lands on a valid pose.

import * as THREE from 'three';
import { ghostSpans, homeHopSampler, solveLift, type GhostSpan, type Obstacle } from '../hops';
import { CLEAR_MARGIN_XZ, FOOT_RADIUS, HEAD_R as HEAD_R0, HEAD_Y as HEAD_Y0, PIECE_SCALE } from '../pieceShape';

/** Piece foot radius and head geometry in world units (the real lathe profile, pieceShape.ts). */
const FOOT_R = FOOT_RADIUS;
const HEAD_Y = HEAD_Y0 * PIECE_SCALE;
const HEAD_R = HEAD_R0 * PIECE_SCALE;
/** Tip angle at which foot rim and head both touch the board (head sits lower than the foot). */
const LIE = (() => {
  let lo = Math.PI / 2;
  let hi = Math.PI * 0.75;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (FOOT_R * Math.sin(m) + HEAD_Y * Math.cos(m) - HEAD_R > 0) lo = m;
    else hi = m;
  }
  return lo;
})();

/** Timeline (ms after impact). */
export const KNOCK_T = {
  fall: 240, // tipping onto its side
  bounce1: 130,
  bounce2: 80,
  standAt: 790, // after ~0.3 s lying still
  stand: 200,
  fly: 560,
  squash: 110,
  settle: 110,
} as const;
const T_STAND_END = KNOCK_T.standAt + KNOCK_T.stand;
const T_LAND = T_STAND_END + KNOCK_T.fly;
export const KNOCK_MS = T_LAND + KNOCK_T.squash + KNOCK_T.settle;

/** Moments worth a sound (ms after impact). */
export const KNOCK_CUES = {
  ground: KNOCK_T.fall,
  rebound: KNOCK_T.fall + KNOCK_T.bounce1,
  stand: KNOCK_T.standAt,
  takeoff: T_STAND_END,
  land: T_LAND,
} as const;

/** Reduced motion: a plain hop home, no tumble. */
export const SIMPLE_KNOCK_MS = 560;

/** lean (rad) into the take-off of the hop home */
const HOME_LEAN = 0.2;
/** where the victim stands up again: far enough from the attacker (now on its field) to not touch */
const STAND_OUT = 2 * FOOT_R + CLEAR_MARGIN_XZ + 0.03;

export interface KnockPlan {
  simple: boolean;
  /** victim's field (start of the knock) */
  from: THREE.Vector3;
  home: THREE.Vector3;
  /** horizontal unit vector the victim is pushed along */
  dir: THREE.Vector3;
  /** tip axis: up x dir */
  axis: THREE.Vector3;
  /** extra slide on top of tipping over the rim */
  slide: number;
  /** yaw drift (rad) while it rolls on its side */
  spin: number;
  /** where the two pieces touch (for the puff) */
  contact: THREE.Vector3;
  /** where it stands back up (STAND_OUT from `from` along `dir`) */
  stand: THREE.Vector3;
  /** apex of the hop home (high enough to clear every piece on the way) */
  arc: number;
  /** pieces faded out while they cannot be avoided (ms after impact); normally empty */
  ghosts: GhostSpan[];
}

const UP = new THREE.Vector3(0, 1, 0);

const reducedMotionQuery =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
export const prefersReducedMotion = () => reducedMotionQuery?.matches ?? false;

/**
 * How much room a piece knocked over along `dir` has (>= 0: it touches nothing). It lies on its
 * side from about 0.45 to 1.4 out, then stands up STAND_OUT out.
 */
function knockRoom(from: THREE.Vector3, dir: THREE.Vector3, obstacles: Obstacle[]): number {
  let room = Infinity;
  for (const o of obstacles) {
    for (let s = 0.45; s <= 1.41; s += 0.095) {
      // wide foot near the start, slim body and head further out
      const need = (s < 0.75 ? FOOT_R + 0.33 : FOOT_R + 0.23) + CLEAR_MARGIN_XZ;
      const d = Math.hypot(from.x + dir.x * s - o.x, from.z + dir.z * s - o.z);
      room = Math.min(room, d - need);
    }
    const d = Math.hypot(from.x + dir.x * STAND_OUT - o.x, from.z + dir.z * STAND_OUT - o.z);
    room = Math.min(room, d - (2 * FOOT_R + CLEAR_MARGIN_XZ));
  }
  return room;
}

/**
 * Plan a knock. `travel` is the attacker's horizontal direction at impact. The push gets a random
 * sideways twist, so the piece mostly falls off the track instead of onto the next field; if that
 * would hit a standing piece, another direction with room is used. `obstacles` are the standing
 * pieces (not the victim). `attacker`: the attacker's key when it ends on the victim's field
 * during the knock; leave it out when the attacker is still elsewhere (then it is an obstacle).
 */
export function planKnock(
  from: THREE.Vector3,
  home: THREE.Vector3,
  travel: THREE.Vector3,
  simple: boolean,
  obstacles: Obstacle[] = [],
  attacker?: string,
): KnockPlan {
  const t = travel.clone().setY(0);
  if (t.lengthSq() < 1e-6) t.set(0, 0, 1);
  t.normalize();
  const side = Math.random() < 0.5 ? -1 : 1;
  const twist = 0.35 + Math.random() * 0.4;
  let dir = t.clone().applyAxisAngle(UP, side * twist);
  if (!simple && obstacles.length) {
    let best = { dir, room: knockRoom(from, dir, obstacles) };
    for (const a of [twist, 0.95, 1.25, 1.55, 1.85]) {
      if (best.room >= 0) break;
      for (const sd of [side, -side]) {
        const d = t.clone().applyAxisAngle(UP, sd * a);
        const room = knockRoom(from, d, obstacles);
        if (room > best.room) best = { dir: d, room };
        if (room >= 0) break;
      }
    }
    dir = best.dir;
  }
  const slide = 0.08 + Math.random() * 0.1;
  const stand = simple ? from.clone() : from.clone().addScaledVector(dir, STAND_OUT);
  const contact = from.clone().addScaledVector(t, -FOOT_R * 0.9);
  contact.y += 0.34;
  const dist = Math.hypot(home.x - stand.x, home.z - stand.z);

  const ghosts: GhostSpan[] = [];
  let arc: number;
  if (simple) {
    // a plain hop home (the attacker only sets off once it is nearly there)
    const solved = solveLift(homeHopSampler(stand, home, 0), obstacles, Math.min(1.7, Math.max(1.2, 0.55 + dist * 0.14)));
    arc = solved.h;
    ghosts.push(...ghostSpans(solved.ghosts, 0, SIMPLE_KNOCK_MS));
  } else {
    // anything it would still fall onto (no direction had room) fades while it lies there
    for (const o of obstacles) {
      if (knockRoom(from, dir, [o]) < 0) ghosts.push({ key: o.key, t0: 0, t1: T_STAND_END });
    }
    const hopObstacles = attacker ? [...obstacles, { key: attacker, x: from.x, z: from.z }] : obstacles;
    const solved = solveLift(homeHopSampler(stand, home, HOME_LEAN), hopObstacles, Math.min(1.7, 0.55 + dist * 0.14));
    arc = solved.h;
    ghosts.push(...ghostSpans(solved.ghosts, T_STAND_END, KNOCK_T.fly));
  }
  return {
    simple,
    from: from.clone(),
    home: home.clone(),
    dir,
    axis: new THREE.Vector3().crossVectors(UP, dir).normalize(),
    slide,
    spin: side * (0.25 + Math.random() * 0.35),
    contact,
    stand,
    arc,
    ghosts,
  };
}

export const knockDuration = (p: KnockPlan) => (p.simple ? SIMPLE_KNOCK_MS : KNOCK_MS);

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const bump = (t: number, dur: number) => (t > 0 && t < dur ? Math.sin((Math.PI * t) / dur) : 0);

/** Tip angle over time: falls (accelerating), lands, rebounds twice, then stands up again. */
function tipAngle(ms: number): number {
  const { fall, bounce1, bounce2, standAt, stand } = KNOCK_T;
  if (ms <= 0) return 0;
  if (ms < fall) {
    const u = ms / fall;
    return LIE * (0.3 * u + 0.7 * u * u);
  }
  if (ms < standAt) {
    const b = ms - fall;
    return LIE - 0.24 * bump(b, bounce1) - 0.07 * bump(b - bounce1, bounce2);
  }
  return LIE * (1 - easeInOutCubic(clamp01((ms - standAt) / stand)));
}

const qTip = new THREE.Quaternion();
const qYaw = new THREE.Quaternion();
const tmp = new THREE.Vector3();

/**
 * Pose of the victim `ms` after impact: writes position (foot centre) and orientation, returns the
 * vertical squash factor (1 = none).
 */
export function knockPose(p: KnockPlan, ms: number, pos: THREE.Vector3, quat: THREE.Quaternion): number {
  if (p.simple) {
    const u = clamp01(ms / SIMPLE_KNOCK_MS);
    pos.lerpVectors(p.from, p.home, easeInOutCubic(u));
    pos.y += p.arc * 4 * u * (1 - u);
    quat.identity();
    return 1;
  }
  if (ms < T_STAND_END) {
    // tipping about the front foot rim: the foot centre rises and moves out as the piece goes over
    const th = tipAngle(ms);
    const sec = Math.max(0, ms) / 1000;
    const slide = p.slide * (1 - Math.exp(-7 * sec));
    // rolling on its side drifts it round a little (invisible again once upright)
    const yaw = p.spin * (1 - Math.exp(-4 * sec));
    // standing up, it also shuffles out to STAND_OUT so it is clear of the attacker on its field
    const out = (STAND_OUT - p.slide) * easeInOutCubic(clamp01((ms - KNOCK_T.standAt) / KNOCK_T.stand));
    pos.copy(p.from).addScaledVector(p.dir, slide + out + FOOT_R * (1 - Math.cos(th)));
    pos.y += FOOT_R * Math.sin(th) + 0.07 * bump(ms, 160);
    qTip.setFromAxisAngle(p.axis, th);
    qYaw.setFromAxisAngle(UP, yaw);
    quat.copy(qYaw).multiply(qTip);
    // tiny squash on impact
    return 1 - 0.1 * bump(ms, 90);
  }
  // hop home from where it stood up
  if (ms < T_LAND) {
    const u = (ms - T_STAND_END) / KNOCK_T.fly;
    pos.lerpVectors(p.stand, p.home, easeInOutCubic(u));
    pos.y += p.arc * 4 * u * (1 - u);
    // lean into the take-off, lean back for the landing
    const dx = p.home.x - p.stand.x;
    const dz = p.home.z - p.stand.z;
    const len = Math.hypot(dx, dz) || 1;
    tmp.set(dz / len, 0, -dx / len); // up x travel
    quat.setFromAxisAngle(tmp, HOME_LEAN * Math.sin(Math.PI * 2 * u));
    return 1;
  }
  // landing: squash, then a tiny settle hop
  const t = ms - T_LAND;
  pos.copy(p.home);
  pos.y += 0.035 * bump(t - KNOCK_T.squash, KNOCK_T.settle);
  quat.identity();
  return 1 - 0.13 * bump(t, KNOCK_T.squash);
}
