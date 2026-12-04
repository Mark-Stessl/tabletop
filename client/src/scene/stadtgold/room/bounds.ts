// Where the camera may go inside the attic, measured along a ray from the orbit target.
// - upper limit: the free space is convex (walls / furniture zone, collar band, both roof slopes
//   incl. the rafters below them) minus a column around each pendant lamp, so the reach is a few
//   plane and cylinder intersections;
// - lower limit: the camera stays above the chair backs, and further out above sofa backs and
//   counter tops (CAMERA_ZONE.minY), so low angles look across the room from farther back.
// Cheap enough to run every frame while orbiting.

import { CAMERA_CLEARANCE, CAMERA_ZONE, HALF_W, KNEE_Y, PENDANTS, ROOF_PITCH, TIMBER } from './dims';

export interface P3 {
  x: number;
  y: number;
  z: number;
}

/** half spaces n·p <= h */
const PLANES: [number, number, number, number][] = (() => {
  const S = Math.hypot(1, ROOF_PITCH);
  // slope surface: y + k|x| = KNEE_Y + k * HALF_W, pushed down by the rafters and the clearance
  const h = KNEE_Y + ROOF_PITCH * HALF_W - (TIMBER.rafter.d + CAMERA_CLEARANCE) * S;
  return [
    [1, 0, 0, CAMERA_ZONE.x],
    [-1, 0, 0, CAMERA_ZONE.x],
    [0, 0, 1, CAMERA_ZONE.z],
    [0, 0, -1, CAMERA_ZONE.z],
    [0, 1, 0, CAMERA_ZONE.maxY],
    [ROOF_PITCH, 1, 0, h],
    [-ROOF_PITCH, 1, 0, h],
  ];
})();

const LAMP_R = PENDANTS.shadeR + CAMERA_CLEARANCE;
/** lamp columns start a little under the shade */
const lampY0 = (y: number) => y - 2 - CAMERA_CLEARANCE;

/**
 * Allowed camera distances [min, max] from `from` along the unit vector `dir`. min > max means the
 * direction is blocked (too low to clear the furniture without hitting a wall).
 */
export function atticRange(from: P3, dir: P3): [number, number] {
  let tMax = Infinity;
  for (const [nx, ny, nz, h] of PLANES) {
    const nd = nx * dir.x + ny * dir.y + nz * dir.z;
    if (nd <= 1e-6) continue;
    tMax = Math.min(tMax, (h - (nx * from.x + ny * from.y + nz * from.z)) / nd);
  }
  for (const [lx, ly, lz] of PENDANTS.positions) {
    const hit = columnHit(from, dir, lx, lz, LAMP_R, lampY0(ly));
    if (hit !== null) tMax = Math.min(tMax, hit);
  }
  tMax = Math.max(0.5, tMax);

  // lower limit, band by band outwards (y and the horizontal radius both grow along the ray)
  let tMin = 0;
  const bands = CAMERA_ZONE.minY;
  for (let i = 0; i < bands.length; i++) {
    const ta = radiusT(from, dir, bands[i].r);
    const tb = i + 1 < bands.length ? radiusT(from, dir, bands[i + 1].r) : Infinity;
    const lo = Math.max(tMin, ta);
    const hi = Math.min(tMax, tb);
    if (lo > hi) continue; // the allowed part of the ray never enters this band
    const need = dir.y > 1e-6 ? (bands[i].y - from.y) / dir.y : from.y >= bands[i].y ? -Infinity : Infinity;
    if (need <= lo) continue;
    tMin = need <= tb ? need : tb; // rise above it inside the band, or skip the band entirely
  }
  return [tMin, tMax];
}

/** Farthest the camera may go from `from` along `dir` (walls, roof, beams, lamps, furniture). */
export function atticReach(from: P3, dir: P3): number {
  return atticRange(from, dir)[1];
}

/** distance along the ray where its horizontal distance from the table centre reaches r */
function radiusT(f: P3, d: P3, r: number): number {
  if (r <= 0) return 0;
  const a = d.x * d.x + d.z * d.z;
  const b = f.x * d.x + f.z * d.z;
  const c = f.x * f.x + f.z * f.z - r * r;
  if (c <= 0 && a < 1e-9) return 0;
  if (a < 1e-9) return Infinity;
  const disc = b * b - a * c;
  if (disc < 0) return Infinity;
  const t = (-b + Math.sqrt(disc)) / a;
  return Math.max(0, t);
}

/** entry distance of the ray into the vertical column (centre cx/cz, radius r) above y0, or null */
function columnHit(f: P3, d: P3, cx: number, cz: number, r: number, y0: number): number | null {
  const ox = f.x - cx;
  const oz = f.z - cz;
  const a = d.x * d.x + d.z * d.z;
  let t0 = -Infinity;
  let t1 = Infinity;
  if (a < 1e-9) {
    if (ox * ox + oz * oz > r * r) return null;
  } else {
    const b = ox * d.x + oz * d.z;
    const c = ox * ox + oz * oz - r * r;
    const disc = b * b - a * c;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    t0 = (-b - s) / a;
    t1 = (-b + s) / a;
  }
  // above y0 only
  if (Math.abs(d.y) < 1e-9) {
    if (f.y < y0) return null;
  } else if (d.y > 0) t0 = Math.max(t0, (y0 - f.y) / d.y);
  else t1 = Math.min(t1, (y0 - f.y) / d.y);
  t0 = Math.max(t0, 0);
  return t0 <= t1 ? t0 : null;
}

/** Pushes `p` back inside the walls and under the roof (the free camera's hard limit: nothing may fly it outside). */
export function clampToAttic(p: P3): void {
  for (let pass = 0; pass < 2; pass++) {
    for (const [nx, ny, nz, h] of PLANES) {
      const over = nx * p.x + ny * p.y + nz * p.z - h;
      if (over <= 0) continue;
      const k = over / (nx * nx + ny * ny + nz * nz);
      p.x -= nx * k;
      p.y -= ny * k;
      p.z -= nz * k;
    }
  }
}
