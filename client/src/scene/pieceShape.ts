// The piece's real shape (lathe profile + ball head), shared by the mesh (Piece.tsx) and the
// motion planner, so arcs clear standing pieces by what is actually rendered.
//
// Clearance model: a standing piece is described by its "top envelope" H(r) = the highest point of
// its surface at any radius >= r from its axis. A moving piece is treated (conservatively) as having
// a flat sole of its full foot radius. With axes `d` apart, the mover's sole must be above
// H(d - FOOT_RADIUS) for the two solids not to touch; a small margin is added both ways.

import * as THREE from 'three';

export const PIECE_SCALE = 1.12;
/** head (ball) centre and radius, unscaled */
export const HEAD_Y = 0.61;
export const HEAD_R = 0.15;

/** Classic "Pöppel" profile (unscaled): wide rounded foot, waisted body, collar, ball head. */
export const PIECE_PROFILE: THREE.Vector2[] = (() => {
  const pts: THREE.Vector2[] = [];
  pts.push(new THREE.Vector2(0, 0));
  pts.push(new THREE.Vector2(0.255, 0));
  // rounded foot
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * Math.PI * 0.75;
    pts.push(new THREE.Vector2(0.255 + Math.cos(a) * 0.035, 0.035 + Math.sin(a) * 0.035));
  }
  // waisted body: quadratic curve from foot shoulder to neck
  const body = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(0.262, 0.07),
    new THREE.Vector2(0.11, 0.18),
    new THREE.Vector2(0.085, 0.42),
  );
  body.getPoints(14).slice(1).forEach((p) => pts.push(p));
  // collar
  pts.push(new THREE.Vector2(0.105, 0.44));
  pts.push(new THREE.Vector2(0.125, 0.455));
  pts.push(new THREE.Vector2(0.12, 0.475));
  pts.push(new THREE.Vector2(0.075, 0.49));
  pts.push(new THREE.Vector2(0.0, 0.5));
  return pts;
})();

/** widest radius of the piece (its foot), world units */
export const FOOT_RADIUS = Math.max(...PIECE_PROFILE.map((p) => p.x), HEAD_R) * PIECE_SCALE;
/** height of the top of the head above the board, world units */
export const PIECE_HEIGHT = (HEAD_Y + HEAD_R) * PIECE_SCALE;

/** gap kept between a moving piece and a standing one (world units) */
export const CLEAR_MARGIN_Y = 0.07;
export const CLEAR_MARGIN_XZ = 0.04;

const ENV_STEP = 0.005;
/** ENVELOPE[i] = highest surface point (world y above the board) at radius >= i * ENV_STEP */
const ENVELOPE: Float32Array = (() => {
  const n = Math.ceil(FOOT_RADIUS / ENV_STEP) + 2;
  const env = new Float32Array(n).fill(0);
  const put = (r: number, y: number) => {
    // a surface point at radius r raises the envelope for every radius <= r
    const last = Math.min(n - 1, Math.floor(r / ENV_STEP));
    for (let i = 0; i <= last; i++) if (y > env[i]) env[i] = y;
  };
  const s = PIECE_SCALE;
  for (let i = 1; i < PIECE_PROFILE.length; i++) {
    const a = PIECE_PROFILE[i - 1];
    const b = PIECE_PROFILE[i];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      put((a.x + (b.x - a.x) * t) * s, (a.y + (b.y - a.y) * t) * s);
    }
  }
  for (let k = 0; k <= 64; k++) {
    const r = (k / 64) * HEAD_R;
    put(r * s, (HEAD_Y + Math.sqrt(HEAD_R * HEAD_R - r * r)) * s);
  }
  return env;
})();

/** Highest point of a standing piece at radius >= r from its axis (world units above the board). */
export function topEnvelope(r: number): number {
  if (r >= FOOT_RADIUS) return -Infinity;
  // the envelope only falls with r, so the bin at or below r is the conservative value
  return ENVELOPE[Math.max(0, Math.floor(r / ENV_STEP))];
}

/**
 * Lowest height (above the board) the sole of a moving piece may have when its axis is `d` away
 * from a standing piece's axis; -Infinity when they cannot touch at that distance. `reach` widens
 * the mover (e.g. a tilted piece sticks out sideways).
 */
export function clearHeight(d: number, reach = 0): number {
  const r = d - FOOT_RADIUS - reach - CLEAR_MARGIN_XZ;
  if (r >= FOOT_RADIUS) return -Infinity;
  return topEnvelope(Math.max(0, r)) + CLEAR_MARGIN_Y;
}

/**
 * How far a piece tilted by `angle` (about a horizontal axis through its foot centre) sticks out:
 * `drop` = how far its lowest point sinks below the foot centre, `reach` = extra horizontal extent.
 */
export function tiltExtent(angle: number): { drop: number; reach: number } {
  const s = Math.abs(Math.sin(angle));
  const c = Math.cos(angle);
  return {
    drop: FOOT_RADIUS * s + Math.max(0, -PIECE_HEIGHT * c),
    reach: PIECE_HEIGHT * s,
  };
}
