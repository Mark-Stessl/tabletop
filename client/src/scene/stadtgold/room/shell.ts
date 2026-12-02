// The attic shell: oak plank floor, green beadboard knee walls, plastered roof slopes and gable
// walls, the flat collar-band ceiling, exposed timber framing (wall plates, rafters, purlins,
// collar beams), the big window in the -z gable with the evening skyline behind it, two roof
// windows and the entry door in the +z gable. Built once into ../../room/kit.ts (merged per material).
//
// Cross-section (looking along -z), right half; the left half is mirrored:
//
//            FLAT_Y ─────────┐  flat ceiling (|x| <= FLAT_HALF), collar beams hang below it,
//                   collar ══╪╗ resting on the purlin (long beam along z)
//                     purlin █ ╲  rafter (hangs below the slope plaster)
//                               ╲
//                       slope    ╲
//                                 ╲▄ wall plate on the knee wall
//                         KNEE_Y   │ beadboard knee wall
//                         FLOOR_Y ─┘

import * as THREE from 'three';
import { Kit, box, cyl, keyholePlate, rbox, type V3 } from '../../room/kit';
import { occl, shade } from '../../room/soft';
import { PLANK_TILE } from '../../room/roomTextures';
import { CM, FLAT_HALF, FLAT_Y, FLOOR_Y, HALF_D, HALF_W, KNEE_Y, PURLIN_X, ROOF_PITCH, TIMBER, ceilingAt } from './dims';
import { PAINT } from './materials';
import { BEAD_TILE, HORIZON_V, TIMBER_TILE } from './textures';

const F = FLOOR_Y;
const HW = HALF_W;
const HD = HALF_D;
const K = ROOF_PITCH;
const THETA = Math.atan(K);
/** length of a roof slope from the knee wall up to the flat ceiling */
const SLOPE_LEN = (FLAT_Y - KNEE_Y) / Math.sin(THETA);
/** gable wall thickness (deep window and door reveals) */
const T = 25 * CM;

const WALL_UV = { density: 1 / 40 };
const TIMBER_UV = (grain: 'x' | 'y' | 'z') => ({ density: 1 / TIMBER_TILE, grain });
const BEAD_UV = { density: 1 / BEAD_TILE };
const PINE = '#f0cf9f';

/** Big window in the -z gable (the floor plan's "large window"), three lights with transoms. */
export const GABLE_WINDOW = { halfW: 100 * CM, y0: F + 62 * CM, y1: F + 225 * CM };

/** Entry door in the +z gable, bottom right (+x). */
export const DOOR = { cx: 82 * CM, w: 86 * CM, h: 205 * CM };

/** Roof windows: one per slope, each between two rafters (z range = rafter bays). */
export const SKYLIGHTS = [
  { side: -1 as const, z0: TIMBER.rafterZ[1], z1: TIMBER.rafterZ[2] },
  { side: 1 as const, z0: TIMBER.rafterZ[3], z1: TIMBER.rafterZ[4] },
];
const SKY_U = { c: SLOPE_LEN * 0.52, half: 50 * CM };
/** thickness of the roof-window lining boards (the plaster stops at their outer faces) */
const SKY_LINING = 0.5;

/** Panorama cylinder for the view outside (centre, radius, height). */
const PANO = { r: 175, h: 340, z: 35, horizonY: 16, arc: 2.4 };

// ---- slope frames ------------------------------------------------------------------------------

interface SlopeFrame {
  /** knee point (x, y) where the slope starts */
  o: [number, number];
  /** up-slope unit vector (towards the centre) */
  u: [number, number];
  /** inward normal (into the room) */
  n: [number, number];
  /** rotation about z mapping local x -> u */
  phi: number;
}

function slope(side: -1 | 1): SlopeFrame {
  const c = Math.cos(THETA);
  const s = Math.sin(THETA);
  return {
    o: [side * HW, KNEE_Y],
    u: [-side * c, s],
    n: [-side * s, -c],
    phi: side > 0 ? Math.PI - THETA : THETA,
  };
}

/** world (x, y) of slope coordinates (u along the slope, v into the room) */
function at(f: SlopeFrame, u: number, v: number): [number, number] {
  return [f.o[0] + u * f.u[0] + v * f.n[0], f.o[1] + u * f.u[1] + v * f.n[1]];
}

/** world (x, y) -> the slope frame's local (x, y) (local x = along the slope) */
function toLocal(f: SlopeFrame, x: number, y: number): [number, number] {
  const dx = x - f.o[0];
  const dy = y - f.o[1];
  const c = Math.cos(f.phi);
  const s = Math.sin(f.phi);
  return [dx * c + dy * s, -dx * s + dy * c];
}

/** a box lying in the slope: u0..u1 along it, v0..v1 into the room, z0..z1 */
function slopeBox(
  kit: Kit,
  mat: string,
  f: SlopeFrame,
  [u0, u1]: [number, number],
  [v0, v1]: [number, number],
  [z0, z1]: [number, number],
  opts: { color?: string; proj?: { density: number; grain?: 'x' | 'y' | 'z' }; round?: number; ao?: boolean } = {},
) {
  const [x, y] = at(f, (u0 + u1) / 2, (v0 + v1) / 2);
  const w = u1 - u0;
  const h = v1 - v0;
  const d = z1 - z0;
  let g: THREE.BufferGeometry;
  if (opts.ao) {
    const uc = (u0 + u1) / 2;
    const zc = (z0 + z1) / 2;
    g = new THREE.BoxGeometry(w, h, d, Math.max(1, Math.round(w / 4)), 1, Math.max(1, Math.round(d / 5)));
    shade(g, (p) => {
      const u = uc + p.x;
      const z = zc + p.z;
      return occl(u, 6, 0.18) * occl(SLOPE_LEN - u, 5, 0.22) * occl(HD - Math.abs(z), 6, 0.16);
    });
  } else g = opts.round ? rbox(w, h, d, opts.round) : box(w, h, d);
  kit.add(mat, g, { p: [x, y, (z0 + z1) / 2], r: [0, 0, f.phi], color: opts.color, proj: opts.proj });
}

/** axis-aligned box from min/max corners, optionally with baked contact shading (world space) */
function wallBox(kit: Kit, mat: string, min: V3, max: V3, opts: { color?: string; proj?: { density: number; grain?: 'x' | 'y' | 'z' }; ao?: (p: THREE.Vector3) => number } = {}) {
  const w = max[0] - min[0];
  const h = max[1] - min[1];
  const d = max[2] - min[2];
  const c: V3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  let g: THREE.BufferGeometry;
  if (opts.ao) {
    const ao = opts.ao;
    g = new THREE.BoxGeometry(w, h, d, Math.max(1, Math.round(w / 5)), Math.max(1, Math.round(h / 4)), Math.max(1, Math.round(d / 5)));
    const wp = new THREE.Vector3();
    shade(g, (p) => ao(wp.set(p.x + c[0], p.y + c[1], p.z + c[2])));
  } else g = box(w, h, d);
  kit.add(mat, g, { p: c, color: opts.color, proj: opts.proj });
}

/** contact shading on the walls: darker into the floor, ceiling and room corners */
const wallAO = (p: THREE.Vector3) =>
  occl(p.y - F, 5, 0.2) * occl(ceilingAt(p.x) - p.y, 5, 0.22) * occl(HW - Math.abs(p.x), 5, 0.12) * occl(HD - Math.abs(p.z), 5, 0.12);

// ---- build ------------------------------------------------------------------------------------

export function buildAtticShell(kit: Kit) {
  buildFloorAndCeiling(kit);
  buildKneeWalls(kit);
  buildSlopes(kit);
  buildTimber(kit);
  buildWindowGable(kit);
  buildDoorGable(kit);
  buildPanorama(kit);
}

function buildFloorAndCeiling(kit: Kit) {
  // oak planks running towards the window
  const g = new THREE.BoxGeometry(2 * HW + 4, 1, 2 * HD + 4, 34, 1, 30);
  shade(g, (p) => occl(HW - Math.abs(p.x), 5, 0.22) * occl(HD - Math.abs(p.z), 5, 0.22));
  kit.add('floor', g, { p: [0, F - 0.5, 0], proj: { density: 1 / PLANK_TILE, grain: 'z' } });
  // flat collar-band ceiling (its edges disappear behind the slopes)
  wallBox(kit, 'wall', [-FLAT_HALF - 3, FLAT_Y, -HD - 1], [FLAT_HALF + 3, FLAT_Y + 1, HD + 1], {
    proj: WALL_UV,
    ao: (p) => occl(FLAT_HALF - Math.abs(p.x), 3, 0.18) * occl(HD - Math.abs(p.z), 5, 0.14),
  });
}

function buildKneeWalls(kit: Kit) {
  const plateBottom = KNEE_Y + 0.3 - TIMBER.plate.h;
  for (const s of [-1, 1]) {
    // sage beadboard up to the wall plate
    wallBox(kit, 'panel', s < 0 ? [-HW - 2, F, -HD - T] : [HW, F, -HD - T], s < 0 ? [-HW, plateBottom + 1, HD + T] : [HW + 2, plateBottom + 1, HD + T], {
      color: PAINT.sage,
      proj: BEAD_UV,
      ao: (p) => occl(p.y - F, 4, 0.2) * occl(plateBottom - p.y, 2.5, 0.25) * occl(HD - Math.abs(p.z), 5, 0.16),
    });
    // dark green skirting and a slim rail under the plate
    const sk = 10 * CM;
    kit.add('paint', rbox(0.7, sk, 2 * HD, 0.12), { p: [s * (HW - 0.35), F + sk / 2, 0], color: PAINT.forestDark });
    kit.add('paint', rbox(0.6, 0.9, 2 * HD, 0.12), { p: [s * (HW - 0.3), plateBottom - 0.45, 0], color: PAINT.forestDark });
  }
}

function buildSlopes(kit: Kit) {
  const zs: [number, number] = [-HD - 1, HD + 1];
  const uFull: [number, number] = [-3, SLOPE_LEN + 3];
  const plaster: [number, number] = [-1.5, 0];
  for (const side of [-1, 1] as const) {
    const f = slope(side);
    const sky = SKYLIGHTS.find((s) => s.side === side);
    if (!sky) {
      slopeBox(kit, 'wall', f, uFull, plaster, zs, { proj: WALL_UV, ao: true });
      continue;
    }
    const half = TIMBER.rafter.w / 2;
    const z0 = sky.z0 + half + 2 * CM;
    const z1 = sky.z1 - half - 2 * CM;
    const u0 = SKY_U.c - SKY_U.half;
    const u1 = SKY_U.c + SKY_U.half;
    // plaster around the opening, cut back to the lining's outer faces (no plaster face shares a
    // plane with the lining's inner faces)
    const t = SKY_LINING;
    slopeBox(kit, 'wall', f, uFull, plaster, [zs[0], z0 - t], { proj: WALL_UV, ao: true });
    slopeBox(kit, 'wall', f, uFull, plaster, [z1 + t, zs[1]], { proj: WALL_UV, ao: true });
    slopeBox(kit, 'wall', f, [uFull[0], u0 - t], plaster, [z0 - t, z1 + t], { proj: WALL_UV, ao: true });
    slopeBox(kit, 'wall', f, [u1 + t, uFull[1]], plaster, [z0 - t, z1 + t], { proj: WALL_UV, ao: true });
    buildSkylight(kit, f, u0, u1, z0, z1);
  }
}

/** Roof window: lining through the roof, a pine sash with glass and handle, sky beyond. */
function buildSkylight(kit: Kit, f: SlopeFrame, u0: number, u1: number, z0: number, z1: number) {
  const depth = 22 * CM;
  const t = SKY_LINING;
  const cream = PAINT.cream;
  // lining boards (white) through the roof, ending flush with the plaster face under the casing
  slopeBox(kit, 'paint', f, [u0 - t, u0], [-depth, 0], [z0 - t, z1 + t], { color: cream });
  slopeBox(kit, 'paint', f, [u1, u1 + t], [-depth, 0], [z0 - t, z1 + t], { color: cream });
  slopeBox(kit, 'paint', f, [u0, u1], [-depth, 0], [z0 - t, z0], { color: cream });
  slopeBox(kit, 'paint', f, [u0, u1], [-depth, 0], [z1, z1 + t], { color: cream });
  // casing on the plaster
  // (narrow along z: the rafters are only 2 cm from the opening)
  const cw = 1.6;
  const cz = 0.55;
  slopeBox(kit, 'paint', f, [u0 - cw, u0], [0, 0.35], [z0 - cz, z1 + cz], { color: cream, round: 0.1 });
  slopeBox(kit, 'paint', f, [u1, u1 + cw], [0, 0.35], [z0 - cz, z1 + cz], { color: cream, round: 0.1 });
  slopeBox(kit, 'paint', f, [u0, u1], [0, 0.35], [z0 - cz, z0], { color: cream, round: 0.1 });
  slopeBox(kit, 'paint', f, [u0, u1], [0, 0.35], [z1, z1 + cz], { color: cream, round: 0.1 });
  // varnished pine sash near the outer end of the lining (its back face stays clear of the
  // lining's end faces)
  const fw = 1.9;
  const fv: [number, number] = [-depth + 0.1, -depth + 1.8];
  const pine = { color: PINE, proj: TIMBER_UV('x') };
  slopeBox(kit, 'timber', f, [u0, u0 + fw], fv, [z0, z1], pine);
  slopeBox(kit, 'timber', f, [u1 - fw, u1], fv, [z0, z1], pine);
  slopeBox(kit, 'timber', f, [u0 + fw, u1 - fw], fv, [z0, z0 + fw], { color: PINE, proj: TIMBER_UV('z') });
  slopeBox(kit, 'timber', f, [u0 + fw, u1 - fw], fv, [z1 - fw, z1], { color: PINE, proj: TIMBER_UV('z') });
  // handle bar along the top of the sash
  const [hx, hy] = at(f, u1 - fw - 0.35, -depth + 2.2);
  kit.add('brass', cyl(0.22, 0.22, (z1 - z0) * 0.55, 10), { p: [hx, hy, (z0 + z1) / 2], r: [Math.PI / 2, 0, 0] });
  // glass
  const [gx, gy] = at(f, (u0 + u1) / 2, -depth + 0.8);
  kit.add('glass', new THREE.PlaneGeometry(u1 - u0 - 0.2, z1 - z0 - 0.2).rotateX(-Math.PI / 2), {
    p: [gx, gy, (z0 + z1) / 2],
    r: [0, 0, f.phi],
  });
  // sky beyond: the top strip of the panorama (night-blue, a few stars)
  const sky = new THREE.PlaneGeometry(u1 - u0 + 70, z1 - z0 + 70).rotateX(-Math.PI / 2);
  remapUV(sky, [0.4, 0.6], [0.84, 0.97]);
  const [sx, sy] = at(f, (u0 + u1) / 2, -depth - 24);
  kit.add('outside', sky, { p: [sx, sy, (z0 + z1) / 2], r: [0, 0, f.phi] });
}

function remapUV(g: THREE.BufferGeometry, [u0, u1]: [number, number], [v0, v1]: [number, number]) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
}

// ---- timber framing ---------------------------------------------------------------------------

function buildTimber(kit: Kit) {
  const { rafter, collar, purlin, plate } = TIMBER;
  const depthDrop = rafter.d * Math.hypot(1, K); // vertical size of a rafter
  const surf = (x: number) => KNEE_Y + (HW - x) * K; // right slope surface
  const plateTop = KNEE_Y + 0.3;
  const xCut = HW - plate.w / 2;
  const xEnd = FLAT_HALF - 9; // upper end, hidden above the flat ceiling
  // right-side rafter profile (x, y): bird's-mouth seat on the wall plate, plumb cut at its face,
  // the top edge flush with (just above) the plaster, running up into the ceiling
  const profile: [number, number][] = [
    [HW + 3, surf(HW + 3) + 0.15],
    [xEnd, surf(xEnd) + 0.15],
    [xEnd, surf(xEnd) - depthDrop],
    [xCut, surf(xCut) - depthDrop],
    [xCut, plateTop],
    [HW + 3, plateTop],
  ];

  for (const side of [-1, 1] as const) {
    const f = slope(side);
    const shape = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(...toLocal(f, side * x, y))));
    for (const z of TIMBER.rafterZ) {
      const g = new THREE.ExtrudeGeometry(shape, { depth: rafter.w, bevelEnabled: false, curveSegments: 1 });
      g.translate(0, 0, -rafter.w / 2);
      kit.add('timber', g, { p: [f.o[0], f.o[1], z], r: [0, 0, f.phi], proj: TIMBER_UV('x') });
    }
    // wall plate on the knee wall
    kit.add('timber', rbox(plate.w, plate.h, 2 * HD + 2 * T, 0.25), {
      p: [side * HW, plateTop - plate.h / 2, 0],
      proj: TIMBER_UV('z'),
    });
    // purlin along z under the collar ends (ends sit in the gable walls)
    kit.add('timber', rbox(purlin.w, purlin.h, 2 * HD + T, 0.3), {
      p: [side * PURLIN_X, FLAT_Y - collar.h - purlin.h / 2, 0],
      proj: TIMBER_UV('z'),
    });
  }
  // collar beams: one per rafter pair, resting on the purlins, ends let into the rafters
  for (const z of TIMBER.rafterZ) {
    // a hair narrower than the rafters, so their side faces never share a plane
    kit.add('timber', rbox(2 * FLAT_HALF, collar.h + 0.1, rafter.w - 0.12, 0.25), {
      p: [0, FLAT_Y - collar.h / 2 + 0.05, z],
      proj: TIMBER_UV('x'),
    });
  }
}

// ---- gable walls ------------------------------------------------------------------------------

/** gable wall slab (z face at the room side) minus rectangular openings, as a few boxes */
function gableWall(kit: Kit, side: -1 | 1, hole: { x0: number; x1: number; y0: number; y1: number }) {
  const z0 = side < 0 ? -HD - T : HD;
  const z1 = side < 0 ? -HD : HD + T;
  const top = FLAT_Y + 2;
  const L = -HW - 2;
  const R = HW + 2;
  const o = { proj: WALL_UV, ao: wallAO };
  wallBox(kit, 'wall', [L, F, z0], [hole.x0, top, z1], o);
  wallBox(kit, 'wall', [hole.x1, F, z0], [R, top, z1], o);
  if (hole.y0 > F) wallBox(kit, 'wall', [hole.x0, F, z0], [hole.x1, hole.y0, z1], o);
  wallBox(kit, 'wall', [hole.x0, hole.y1, z0], [hole.x1, top, z1], o);
}

function skirting(kit: Kit, z: number, x0: number, x1: number) {
  const h = 10 * CM;
  kit.add('paint', rbox(x1 - x0, h, 0.7, 0.12), { p: [(x0 + x1) / 2, F + h / 2, z], color: PAINT.cream });
}

function buildWindowGable(kit: Kit) {
  const { halfW, y0, y1 } = GABLE_WINDOW;
  const x0 = -halfW;
  const x1 = halfW;
  const zIn = -HD;
  const cream = PAINT.cream;
  const green = PAINT.forest;
  const wh = y1 - y0;
  // frame plane, set a little over half-way into the wall
  const fz = zIn - T * 0.55 - 1;
  const fw = 2;
  const fd = 1.8;
  // deep oak sill (wide enough to sit on): runs from under the frame out into the room
  const sillH = 1.4;
  const sillZ0 = fz;
  const sillZ1 = zIn + 7;

  // the wall below the opening stops under the sill; behind the sill a plaster step carries the
  // frame up to y0 (so no plaster face shares the sill's top plane)
  gableWall(kit, -1, { x0, x1, y0: y0 - sillH, y1 });
  wallBox(kit, 'wall', [x0, y0 - sillH, -HD - T], [x1, y0, sillZ0], { proj: WALL_UV, ao: wallAO });
  // (the gable skirting stops at the knee walls' skirting instead of running into it)
  skirting(kit, -HD + 0.35, -HW + 0.7, HW - 0.7);

  // reveal lining through the wall (the head board sits between the side boards)
  const lt = 0.4;
  kit.add('paint', box(2 * halfW - 2 * lt, lt, T), { p: [0, y1 - lt / 2, zIn - T / 2], color: cream });
  kit.add('paint', box(lt, wh, T), { p: [x0 + lt / 2, (y0 + y1) / 2, zIn - T / 2], color: cream });
  kit.add('paint', box(lt, wh, T), { p: [x1 - lt / 2, (y0 + y1) / 2, zIn - T / 2], color: cream });
  // casing on the wall face
  const cw = 2.4;
  kit.add('paint', rbox(2 * halfW + 2 * cw, cw, 0.6, 0.15), { p: [0, y1 + cw / 2, zIn + 0.3], color: cream });
  kit.add('paint', rbox(cw, wh, 0.6, 0.15), { p: [x0 - cw / 2, (y0 + y1) / 2, zIn + 0.3], color: cream });
  kit.add('paint', rbox(cw, wh, 0.6, 0.15), { p: [x1 + cw / 2, (y0 + y1) / 2, zIn + 0.3], color: cream });
  // sill and the apron below it
  kit.add('timber', rbox(2 * halfW + 8, sillH, sillZ1 - sillZ0, 0.3), {
    p: [0, y0 - sillH / 2, (sillZ0 + sillZ1) / 2],
    proj: TIMBER_UV('x'),
  });
  kit.add('paint', rbox(2 * halfW + 4, 2.2, 0.6, 0.15), { p: [0, y0 - 2.5, zIn + 0.3], color: cream });

  // forest-green frames: outer frame, two mullions (three lights), a transom. Every member is
  // cut to butt against its neighbours (no two boxes overlap, so no shared faces).
  const ix0 = x0 + lt; // stiles start at the lining's inner face
  const ix1 = x1 - lt;
  const top = y1 - lt;
  // (stiles and head show fw - lt, the rest of the frame width is behind the lining)
  const sx0 = x0 + fw;
  const sx1 = x1 - fw;
  kit.add('paint', box(sx1 - sx0, fw, fd), { p: [0, y0 + fw / 2, fz], color: green });
  kit.add('paint', box(sx1 - sx0, fw - lt, fd), { p: [0, (y1 - fw + top) / 2, fz], color: green });
  kit.add('paint', box(sx0 - ix0, top - y0, fd), { p: [(ix0 + sx0) / 2, (y0 + top) / 2, fz], color: green });
  kit.add('paint', box(ix1 - sx1, top - y0, fd), { p: [(ix1 + sx1) / 2, (y0 + top) / 2, fz], color: green });
  const lightW = (2 * halfW - 2 * fw) / 3;
  const ty = y0 + wh * 0.74;
  const mw = 1.6;
  const mx = [1, 2].map((k) => x0 + fw + lightW * k);
  for (const x of mx) kit.add('paint', box(mw, y1 - fw - (y0 + fw), fd), { p: [x, (y0 + y1) / 2, fz], color: green });
  // transom: one piece per light, between stiles and mullions
  const edges = [sx0, mx[0] - mw / 2, mx[0] + mw / 2, mx[1] - mw / 2, mx[1] + mw / 2, sx1];
  for (let k = 0; k < 3; k++) {
    const [a, b] = [edges[2 * k], edges[2 * k + 1]];
    kit.add('paint', box(b - a, 1.6, fd), { p: [(a + b) / 2, ty, fz], color: green });
  }
  // casement sashes in the three lower lights (in front of the frame), with brass handles
  const sw = 1.1;
  for (let k = 0; k < 3; k++) {
    const cx = x0 + fw + lightW * (k + 0.5);
    const lw = lightW - 1.6;
    const sy0 = y0 + fw;
    const sy1 = ty - 0.8;
    const sz = fz + fd / 2 + 0.3;
    kit.add('paint', rbox(lw - 2 * sw, sw, 0.8, 0.12), { p: [cx, sy0 + sw / 2, sz], color: green });
    kit.add('paint', rbox(lw - 2 * sw, sw, 0.8, 0.12), { p: [cx, sy1 - sw / 2, sz], color: green });
    kit.add('paint', rbox(sw, sy1 - sy0, 0.8, 0.12), { p: [cx - lw / 2 + sw / 2, (sy0 + sy1) / 2, sz], color: green });
    kit.add('paint', rbox(sw, sy1 - sy0, 0.8, 0.12), { p: [cx + lw / 2 - sw / 2, (sy0 + sy1) / 2, sz], color: green });
    const hx = cx + (k === 2 ? -1 : 1) * (lw / 2 - sw - 0.6);
    kit.add('brass', rbox(0.5, 0.5, 0.7, 0.15), { p: [hx, (sy0 + sy1) / 2, sz + 0.6] });
    kit.add('brass', rbox(0.38, 3.2, 0.38, 0.15), { p: [hx, (sy0 + sy1) / 2 - 1.4, sz + 1] });
  }
  // glass, recessed inside the frame's depth (its edges are buried in the frame members)
  kit.add('glass', new THREE.PlaneGeometry(2 * halfW - 0.5, wh - 0.5), { p: [0, (y0 + y1) / 2, fz - 0.2] });
}

function buildDoorGable(kit: Kit) {
  const { cx, w, h } = DOOR;
  const jamb = 2 * CM;
  const x0 = cx - w / 2 - jamb;
  const x1 = cx + w / 2 + jamb;
  const top = F + h + jamb;
  gableWall(kit, 1, { x0, x1, y0: F, y1: top });

  const zIn = HD;
  const cream = PAINT.cream;
  const green = PAINT.forest;
  // skirting either side of the door
  const cw = 2.4;
  skirting(kit, HD - 0.35, -HW + 0.7, x0 - cw);
  skirting(kit, HD - 0.35, x1 + cw, HW - 0.7);
  // jamb lining and oak threshold
  kit.add('paint', box(x1 - x0, jamb, T), { p: [cx, top - jamb / 2, zIn + T / 2], color: cream });
  kit.add('paint', box(jamb, h, T), { p: [x0 + jamb / 2, F + h / 2, zIn + T / 2], color: cream });
  kit.add('paint', box(jamb, h, T), { p: [x1 - jamb / 2, F + h / 2, zIn + T / 2], color: cream });
  kit.add('timber', rbox(x1 - x0 - 0.04, 0.5, T + 1.15, 0.15), { p: [cx, F + 0.2, zIn + T / 2 - 0.625], proj: TIMBER_UV('x') });
  // casing
  kit.add('paint', rbox(x1 - x0 + 2 * cw, cw, 0.8, 0.2), { p: [cx, top + cw / 2, zIn - 0.4], color: cream });
  kit.add('paint', rbox(cw, top - F, 0.8, 0.2), { p: [x0 - cw / 2, (F + top) / 2, zIn - 0.4], color: cream });
  kit.add('paint', rbox(cw, top - F, 0.8, 0.2), { p: [x1 + cw / 2, (F + top) / 2, zIn - 0.4], color: cream });

  // forest-green four-panel door leaf, set a little into the opening
  const z = zIn + 1.6;
  kit.add('paint', rbox(w, h, 1.4, 0.15), { p: [cx, F + h / 2, z], color: green });
  const pw = (w - 3 * 2.6) / 2;
  const rails = [
    { y: F + 3.4, ph: h * 0.36 },
    { y: F + 3.4 + h * 0.36 + 3.4, ph: h - (3.4 + h * 0.36 + 3.4) - 3.4 },
  ];
  for (const { y, ph } of rails) {
    for (const k of [-1, 1]) {
      const px = cx + k * (pw / 2 + 1.3);
      // recessed field with a raised centre
      kit.add('paint', rbox(pw, ph, 0.4, 0.15), { p: [px, y + ph / 2, z - 0.55], color: PAINT.forestDark });
      kit.add('paint', rbox(pw - 2.2, ph - 2.2, 0.5, 0.25), { p: [px, y + ph / 2, z - 0.85], color: green });
    }
  }
  // brass lever handles on the left (hinges on the right, towards the corner), one on each face
  // of the leaf; the back plate sits on the lock stile, clear of the panel moulding
  const hx = cx - w / 2 + 1.35;
  const hy = F + 105 * CM;
  doorHandle(kit, hx, hy, z - 0.7, -1);
  doorHandle(kit, hx, hy, z + 0.7, 1);
  for (const fy of [0.12, 0.5, 0.88]) kit.add('brass', box(0.5, 3.2, 0.6), { p: [cx + w / 2 - 0.1, F + h * fy, z - 0.5] });

  // light switch left of the door
  kit.add('paint', rbox(2.6, 2.6, 0.4, 0.2), { p: [x0 - cw - 4, F + 105 * CM, zIn - 0.2], color: '#f4efe6' });
  kit.add('paint', rbox(1.2, 1.4, 0.3, 0.1), { p: [x0 - cw - 4, F + 105 * CM, zIn - 0.45], color: '#e6e0d4' });
}

/**
 * Lever handle set on one face of the door leaf (face plane at z = `face`, `out` = the direction
 * away from the leaf): back plate just off the face, a rose standing out from the plate, the
 * spindle, and the lever ~5.5 cm in front of the face, parallel to it, pointing towards +x.
 * The keyhole is cut through the plate with a dark inset recessed behind it.
 */
function doorHandle(kit: Kit, hx: number, hy: number, face: number, out: 1 | -1) {
  const gap = 0.01;
  const pd = 0.3; // plate thickness
  const front = face + out * (gap + pd); // plate front face
  const py = hy - 1; // plate centre
  const keyY = hy - 2.6;
  kit.add('brass', keyholePlate(1.6, 5.4, pd, 0.25, keyY - py, 0.24), { p: [hx, py, face + out * (gap + pd / 2)] });
  kit.add('brass', box(0.9, 1.2, 0.1), { p: [hx, keyY - 0.15, front - out * 0.17], color: '#2a1d12' });
  // rose (its back sunk 0.02 into the plate), spindle and lever
  const roseD = 0.25;
  kit.add('brass', cyl(0.6, 0.6, roseD, 20), { p: [hx, hy, front + out * (roseD / 2 - 0.02)], r: [Math.PI / 2, 0, 0] });
  const leverZ = face + out * 1.75;
  const roseFront = front + out * (roseD - 0.02);
  kit.add('brass', cyl(0.28, 0.28, Math.abs(leverZ - roseFront) + 0.1, 10), {
    p: [hx, hy, (leverZ + roseFront) / 2],
    r: [Math.PI / 2, 0, 0],
  });
  kit.add('brass', rbox(3.8, 0.55, 0.55, 0.25), { p: [hx + 1.7, hy, leverZ] });
}

/** The evening skyline: an inward-facing cylinder segment behind the -z gable. */
function buildPanorama(kit: Kit) {
  const { r, h, z, horizonY, arc } = PANO;
  const g = new THREE.CylinderGeometry(r, r, h, 48, 1, true, Math.PI - arc / 2, arc);
  // three's u runs from +x towards -x here: flip so u = 0 is the viewer's left
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const yc = horizonY - HORIZON_V * h + h / 2;
  kit.add('outside', g, { p: [0, yc, z] });
}
