// The room's furniture: game table + chairs on the rug, bed corner, desk corner, cubby and pouf,
// shelves, fairy lights, window sill, prints and bunting. Layout follows the reference (top view):
// window at the back (-z), bed on the left (-x), desk on the right (+x), door bottom right (+z).

import * as THREE from 'three';
import { CM, ROOM, TABLE } from './dims';
import { buildBed } from './bed';
import { Kit, box, cyl, lathe, pillow, rbox, rng, sagCurve, sphere, type V3 } from './kit';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { contactBlob, occl, roundedRect, shade, smoothstep, softSlab, squash, sweepBand, type Vec2 } from './soft';
import {
  type GlowSpot,
  bookStack,
  books,
  bushyPlant,
  jarCandle,
  mushroomLamp,
  pencilCup,
  plushBadger,
  plushFox,
  starGeometry,
  starLamp,
  trailingPlant,
} from './props';
import { WINDOW } from './shell';

const F = ROOM.floor;
const OAK_UV = { density: 1 / 24, grain: 'x' as const };
const OAK_UV_Y = { density: 1 / 24, grain: 'y' as const };
const OAK_UV_Z = { density: 1 / 24, grain: 'z' as const };

export interface RoomLights {
  deskLamp: V3;
  fairy: V3;
}

const UP = new THREE.Vector3(0, 1, 0);

/** A round rod between two points. */
function rod(kit: Kit, mat: string, a: V3, b: V3, r: number, color?: string) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  const m = va.add(vb).multiplyScalar(0.5);
  kit.add(mat, cyl(r, r, len, 10), { p: [m.x, m.y, m.z], r: [e.x, e.y, e.z], color });
}

/** Distance from the origin to the edge of the rectangle [x0, x1] x [z0, z1] in direction az. */
function rectEdge(x0: number, x1: number, z0: number, z1: number) {
  return (az: number) => {
    const dx = Math.cos(az);
    const dz = Math.sin(az);
    let t = Infinity;
    if (dx > 1e-6) t = Math.min(t, x1 / dx);
    if (dx < -1e-6) t = Math.min(t, x0 / dx);
    if (dz > 1e-6) t = Math.min(t, z1 / dz);
    if (dz < -1e-6) t = Math.min(t, z0 / dz);
    return t;
  };
}

export function buildFurniture(kit: Kit, glows: GlowSpot[]): RoomLights {
  buildGameTable(kit);
  buildRug(kit);
  buildBedCorner(kit, glows);
  const deskLamp = buildDeskCorner(kit, glows);
  buildCubbyCorner(kit, glows);
  buildSill(kit, glows);
  const fairy = buildFairyLights(kit, glows);
  buildBunting(kit);
  return { deskLamp, fairy };
}

// ---- game table & chairs -----------------------------------------------------------------------

function buildGameTable(kit: Kit) {
  const { w, d, thick } = TABLE;
  // top surface exactly at y = 0
  kit.add('oak', rbox(w, thick, d, 0.35, 3), { p: [0, -thick / 2, 0], proj: OAK_UV, cast: true });
  // apron
  const ay = -thick - 1.4;
  kit.add('oak', box(w - 4, 2.8, 0.7), { p: [0, ay, d / 2 - 2], proj: OAK_UV });
  kit.add('oak', box(w - 4, 2.8, 0.7), { p: [0, ay, -d / 2 + 2], proj: OAK_UV });
  kit.add('oak', box(0.7, 2.8, d - 4), { p: [w / 2 - 2, ay, 0], proj: OAK_UV_Z });
  kit.add('oak', box(0.7, 2.8, d - 4), { p: [-w / 2 + 2, ay, 0], proj: OAK_UV_Z });
  // slightly tapered legs
  const len = -thick - F;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      kit.add('oak', lathe([[0, 0], [0.7, 0], [0.95, len], [0, len]], 12), {
        p: [sx * (w / 2 - 2.4), F, sz * (d / 2 - 2.4)],
        proj: OAK_UV_Y,
        cast: true,
      });
    }

  // four mustard chairs, two on each long side, pulled out a little (seat front at the table edge,
  // clear of the table legs) and turned
  const r = rng(8);
  for (const side of [-1, 1])
    for (const sx of [-1, 1]) {
      const x = sx * 8.6 + (r() - 0.5) * 0.6;
      const z = side * (d / 2 + 5.9 + r() * 0.8);
      const rot = (side > 0 ? Math.PI : 0) + (r() - 0.5) * 0.14;
      kit.within([x, F, z], rot, () => chair(kit));
    }
}

/** Seat / shell layout of the dining chair (chair frame: facing +z, floor at y = 0). */
const CHAIR = {
  w: 12.8, // seat width (41 cm)
  d: 12.8,
  rFront: 2.2,
  rBack: 4.2,
  seatY: 12.5, // seat cushion centre
  seatH: 2.8,
  top: 14.1, // cushion top ≈ 45 cm
  shellT: 1.3,
  shellY0: 11.0, // shell bottom = seat bottom
  backTop: 26.2, // ≈ 84 cm
  wingTop: 17.8,
  wingZ: 0.8, // how far forward the side wings reach
  recline: 0.13,
};

/**
 * Modern upholstered dining chair facing +z, base on the floor: a soft seat cushion tucked into a
 * continuous curved shell (back and low side wings in one piece), four splayed oak legs with black
 * ferrules under a black mounting plate.
 */
function chair(kit: Kit) {
  const C = CHAIR;
  const outline = roundedRect(C.w, C.d, C.rFront, C.rBack, 72);
  // shell centre line: the seat outline offset outward, so the shell's inner face hugs the seat
  const del = C.shellT / 2 - 0.25;
  const ring = roundedRect(C.w + 2 * del, C.d + 2 * del, C.rFront + del, C.rBack + del, 220);
  const start = ring.findIndex((q) => q[1] <= C.wingZ);
  const path: { p: Vec2; n: Vec2 }[] = [];
  for (let k = start; k < ring.length && ring[k][1] <= C.wingZ; k++) {
    const a = ring[(k - 1 + ring.length) % ring.length];
    const b = ring[(k + 1) % ring.length];
    let nx = b[1] - a[1];
    let nz = -(b[0] - a[0]);
    const l = Math.hypot(nx, nz);
    nx /= l;
    nz /= l;
    if (nx * ring[k][0] + nz * ring[k][1] < 0) {
      nx = -nx;
      nz = -nz;
    }
    path.push({ p: ring[k], n: [nx, nz] });
  }
  const zBack = -C.d / 2 - del;
  const hw = C.w / 2 + del;
  const shell = sweepBand(path, C.shellT, C.shellY0, (_, [x, z]) => {
    const b = smoothstep(0, 1, Math.pow(Math.min(1, Math.max(0, (C.wingZ - z) / (C.wingZ - zBack))), 0.85));
    const back = C.backTop - 1.5 * (x / hw) * (x / hw);
    return C.wingTop + (back - C.wingTop) * b;
  });
  // recline the back and flare it a touch; then contact shade along the seat crease
  const pos = shell.attributes.position as THREE.BufferAttribute;
  const uv = shell.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const up = Math.max(0, pos.getY(i) - C.top);
    pos.setXYZ(i, pos.getX(i) * (1 + 0.0025 * up), pos.getY(i), pos.getZ(i) - C.recline * up);
  }
  shell.computeVertexNormals();
  shade(shell, (p, i) => {
    const inner = uv.getX(i) < 0 ? 1 : 0;
    return occl(Math.abs(p.y - C.top), 0.9, 0.38 * inner) * occl(p.y - C.shellY0, 0.7, 0.25);
  });
  kit.add('mustard', shell, { proj: { density: 0.25 }, cast: true });

  // seat cushion: darker where it tucks into the shell
  const seat = softSlab(outline, C.seatH, { round: 5, puff: 0.08, under: 0.02, wrinkle: 0.05, seed: 3 });
  seat.translate(0, C.seatY, 0);
  shade(seat, (p) => {
    if (p.y < C.seatY) return occl(C.seatY - C.seatH / 2 + 0.4 - p.y, 0.5, 0.2);
    let dmin = Infinity;
    for (const q of path) dmin = Math.min(dmin, Math.hypot(p.x - q.p[0], p.z - q.p[1]) - (C.shellT / 2 - 0.1));
    return occl(dmin, 0.9, 0.4);
  });
  kit.add('mustard', seat, { proj: { density: 0.25 }, cast: true });

  // black mounting plate under the seat, legs screwed into it
  kit.add('black', rbox(9.6, 0.35, 9.4, 0.12), { p: [0, C.shellY0 + 0.1, -0.2] });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const top: V3 = [sx * 4.2, C.shellY0 + 0.25, sz * 4.1 - 0.2];
      const foot: V3 = [sx * 5.0, 0, sz * 4.9 - 0.2];
      taperRod(kit, 'oak', foot, top, 0.34, 0.5, { proj: OAK_UV_Y, cast: true });
      // black ferrule at the foot
      const t = 0.9 / Math.hypot(top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]);
      const fe: V3 = [foot[0] + (top[0] - foot[0]) * t, foot[1] + (top[1] - foot[1]) * t, foot[2] + (top[2] - foot[2]) * t];
      taperRod(kit, 'black', foot, fe, 0.37, 0.39);
    }
}

/** A tapered round rod from a (radius ra) to b (radius rb). */
function taperRod(kit: Kit, mat: string, a: V3, b: V3, ra: number, rb: number, o: { proj?: { density: number; grain?: 'x' | 'y' | 'z' }; cast?: boolean } = {}) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  const m = va.add(vb).multiplyScalar(0.5);
  kit.add(mat, cyl(rb, ra, len, 12), { p: [m.x, m.y, m.z], r: [e.x, e.y, e.z], ...o });
}

function buildRug(kit: Kit) {
  const R = 92 * CM;
  kit.add('rugBase', cyl(R, R + 0.15, 0.35, 96), { p: [0, F + 0.18, 0], proj: { density: 1 / 14 } });
  const layers = 6;
  for (let k = 0; k < layers; k++) {
    const t = (k + 1) / layers;
    const shade = 0.6 + 0.4 * t;
    kit.add('rugShell', new THREE.CircleGeometry(R - t * 0.35, 96), {
      r: [-Math.PI / 2, 0, 0],
      p: [0, F + 0.36 + t * 1.15, 0],
      proj: { density: (1 / 14) * (1 + k * 0.012) },
      color: new THREE.Color(shade, shade * 0.98, shade * 0.95),
    });
  }
}

// ---- bed corner (left wall) --------------------------------------------------------------------

function buildBedCorner(kit: Kit, glows: GlowSpot[]) {
  const BW = 96 * CM;
  const BL = 206 * CM;
  const cx = ROOM.minX + 0.6 + BW / 2; // stands in front of the skirting board
  const cz = ROOM.minZ + 0.4 + BL / 2;
  kit.within([cx, F, cz], 0, () => buildBed(kit, BW, BL));

  // wall shelf above the bed
  const sy = F + 150 * CM;
  const sx = ROOM.minX + 3.6;
  kit.add('oak', rbox(7.2, 0.9, 23, 0.15), { p: [sx, sy - 0.45, -15], proj: OAK_UV_Z });
  for (const z of [-24, -6]) {
    kit.add('black', box(0.5, 3, 0.4), { p: [ROOM.minX + 0.25, sy - 2.3, z] });
    // diagonal brace from the wall plate up to the shelf's underside
    kit.add('black', box(5, 0.4, 0.4), { p: [ROOM.minX + 2.5, sy - 2.45, z], r: [0, 0, 0.55] });
  }
  kit.within([sx, sy, -7], 0, () =>
    trailingPlant(kit, 3, 1.6, 2.6, '#efe7da', [
      { az: 0.2, drop: 10 },
      { az: -0.5, drop: 6 },
      { az: 0.8, drop: 13 },
      { az: -0.1, drop: 8 },
    ], rectEdge(-3.6, 3.6, -19.5, 3.5)),
  );
  kit.within([sx - 0.4, sy, -10.4], Math.PI / 2, () => books(kit, 51, 9, 4.6, 5.2));
  mushroomLamp(kit, glows, [sx, sy, -22.5]);

  // framed painting above the foot of the bed
  const px = ROOM.minX + 0.3; // frame flush on the wall
  kit.add('oak', rbox(0.6, 10.6, 13, 0.12), { p: [px, F + 140 * CM, 12], proj: OAK_UV_Z });
  kit.add('trim', box(0.1, 9, 11.4), { p: [px + 0.32, F + 140 * CM, 12], color: '#f7f1e6' });
  kit.add('painting', new THREE.PlaneGeometry(8.6, 6.8), { p: [px + 0.39, F + 140 * CM, 12], r: [0, Math.PI / 2, 0] });
}

// ---- desk corner (right wall) ------------------------------------------------------------------

function buildDeskCorner(kit: Kit, glows: GlowSpot[]): V3 {
  const DD = 58 * CM;
  const DL = 140 * CM;
  const top = 0; // same height as the table
  const ox = ROOM.maxX - DD / 2 - 0.4;
  const oz = -8;
  let lampWorld: V3 = [0, 0, 0];
  // local frame: +x along the wall (world +z), +z = front edge facing into the room (world -x)
  kit.within([ox, 0, oz], -Math.PI / 2, () => {
    const y0 = F;
    kit.add('oak', rbox(DL, 1.3, DD, 0.3), { p: [0, top - 0.65, 0], proj: OAK_UV, cast: true });
    // drawer box & legs
    kit.add('oak', rbox(DL - 4, 3, DD - 3, 0.2), { p: [0, top - 2.8, -0.5], proj: OAK_UV });
    kit.add('oak', rbox(18, 2.2, 0.4, 0.15), { p: [-8, top - 2.8, DD / 2 - 1.8], proj: OAK_UV, color: '#f6e6cf' });
    kit.add('black', rbox(3, 0.35, 0.5, 0.15), { p: [-8, top - 2.8, DD / 2 - 1.4] });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
      {
        kit.add('oak', lathe([[0, 0], [0.6, 0], [0.85, -y0 - 1.3], [0, -y0 - 1.3]], 10), {
          p: [sx * (DL / 2 - 2), y0, sz * (DD / 2 - 2)],
          proj: OAK_UV_Y,
        });
        contactBlob(kit, [sx * (DL / 2 - 2), y0 + 0.04, sz * (DD / 2 - 2)], 3.4, 3.4);
      }

    // laptop (open, facing the chair)
    kit.within([3, top, 1.5], 0.12, () => {
      kit.add('metal', rbox(10.4, 0.45, 7.2, 0.25), { p: [0, 0.22, 0] });
      kit.add('black', box(9, 0.05, 3.4), { p: [0, 0.46, -1.2], color: '#3a3a3a' });
      kit.add('metal', box(3.2, 0.05, 1.9), { p: [0, 0.46, 2.1], color: '#a9a7a3' });
      kit.within([0, 0.45, -3.6], 0, () => {
        kit.add('metal', rbox(10.4, 7, 0.3, 0.2), { p: [0, 3.5, -0.15] });
        kit.add('screen', new THREE.PlaneGeometry(9.6, 6.2), { p: [0, 3.55, 0.02] });
      }, [-0.28, 0, 0]);
    });

    // black desk lamp leaning over the desk
    kit.within([-15, top, -5], 0.35, () => {
      kit.add('black', cyl(2.1, 2.3, 0.6, 24), { p: [0, 0.3, 0] });
      kit.add('black', sphere(0.5, 10, 8), { p: [0, 0.9, 0] });
      rod(kit, 'black', [0, 0.9, 0], [0, 10, -2.2], 0.22);
      kit.add('black', sphere(0.45, 10, 8), { p: [0, 10, -2.2] });
      rod(kit, 'black', [0, 10, -2.2], [0, 12.4, 5], 0.2);
      kit.within([0, 12.4, 5], 0, () => {
        kit.add('black', lathe([[0, 0.6], [0.85, 0.6], [3.1, -3.2], [2.95, -3.3], [0.7, 0.4], [0, 0.4]], 24));
        kit.add('glow', new THREE.CircleGeometry(2.8, 24), { p: [0, -3.05, 0], r: [Math.PI / 2, 0, 0], color: '#ffd9a8' });
      }, [-0.45, 0, 0]);
    });

    // pencil cups and a small plant
    kit.within([18, top, -5.5], 0, () => pencilCup(kit, 5, '#efe6d6'));
    kit.within([20.5, top, -2.2], 0, () => bushyPlant(kit, 17, 3.2, 1.2, 2.6, '#d9a35a', 16));
    kit.within([-19.5, top, -4.5], 0, () => bushyPlant(kit, 29, 4.2, 1.5, 3.2, '#ece4d7', 22));

    // starry night-light globe
    kit.within([12, top, -4.5], 0, () => {
      kit.add('oak', cyl(1.6, 1.9, 1, 24), { p: [0, 0.5, 0], proj: OAK_UV });
      kit.add('metal', cyl(0.2, 0.2, 1.2, 8), { p: [0, 1.4, 0] });
      kit.add('globe', sphere(3, 32, 20), { p: [0, 4.9, 0], r: [0.4, 0, 0.2] });
    });
    // notebooks
    kit.within([-6, top, 4.5], 0.25, () => bookStack(kit, 61, 2, 6.5, 4.6));

    // white office chair, turned a little toward the room
    kit.within([2, y0, 17.5], Math.PI + 0.35, () => officeChair(kit));
  });

  // world positions of things the lights / glows attach to
  const toWorld = (lx: number, ly: number, lz: number): V3 => [ox - lz, ly, oz + lx];
  // lamp shade: local (-15 + rotated offset), approximated
  const a = 0.35;
  const sx = -15 + Math.sin(a) * 5;
  const sz = -5 + Math.cos(a) * 5;
  lampWorld = toWorld(sx, top + 10, sz);
  glows.push({ p: toWorld(sx, top + 10.2, sz), size: 6, color: '#ffc27a' });
  glows.push({ p: toWorld(12, top + 4.9, -4.5), size: 11, color: '#ffb963' });

  // wall shelf above the desk with books and plants
  const sy = F + 150 * CM;
  const shx = ROOM.maxX - 3.6;
  kit.add('oak', rbox(7.2, 0.9, 20, 0.15), { p: [shx, sy - 0.45, -20], proj: OAK_UV_Z });
  for (const z of [-28, -12]) {
    kit.add('black', box(0.5, 3, 0.4), { p: [ROOM.maxX - 0.25, sy - 2.3, z] });
    kit.add('black', box(5, 0.4, 0.4), { p: [ROOM.maxX - 2.5, sy - 2.45, z], r: [0, 0, -0.55] });
  }
  kit.within([shx + 0.4, sy, -29], -Math.PI / 2, () => books(kit, 71, 8, 4.4, 5.2));
  kit.within([shx, sy, -17.5], 0, () => bushyPlant(kit, 41, 3.4, 1.3, 2.4, '#c9875a', 18));
  kit.within([shx, sy, -13], 0, () =>
    trailingPlant(kit, 43, 1.4, 2.4, '#efe7da', [
      { az: Math.PI, drop: 9 },
      { az: Math.PI - 0.6, drop: 6 },
      { az: Math.PI + 0.5, drop: 11 },
    ], rectEdge(-3.6, 3.6, -17, 3)),
  );

  // two framed leaf prints
  for (const [z, mat] of [
    [-1.5, 'printA'],
    [10.5, 'printB'],
  ] as const) {
    const px = ROOM.maxX - 0.3; // frame flush on the wall
    const py = F + 148 * CM;
    kit.add('black', rbox(0.6, 13.4, 10.4, 0.1), { p: [px, py, z] });
    kit.add('trim', box(0.1, 12.2, 9.2), { p: [px - 0.32, py, z], color: '#f8f3ea' });
    kit.add(mat, new THREE.PlaneGeometry(7.4, 9.7), { p: [px - 0.39, py, z], r: [0, -Math.PI / 2, 0] });
  }
  return lampWorld;
}

/** White swivel office chair facing +z. */
function officeChair(kit: Kit) {
  const seatY = 47 * CM;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    kit.within([0, 0, 0], a, () => {
      kit.add('metal', rbox(1.1, 0.7, 7.5, 0.3), { p: [0, 1.7, 3.6], r: [-0.06, 0, 0] });
      kit.add('black', sphere(0.7, 10, 8), { p: [0, 0.7, 7.1] });
    });
  }
  kit.add('metal', cyl(1.2, 1.6, 1.4, 16), { p: [0, 2.2, 0] });
  kit.add('metal', cyl(0.55, 0.55, seatY - 4, 12), { p: [0, 2 + (seatY - 4) / 2, 0] });
  kit.add('black', cyl(0.75, 0.75, 3, 12), { p: [0, seatY - 3.5, 0] });
  kit.add('plastic', rbox(15, 1.4, 14, 0.6, 3), { p: [0, seatY - 1.2, 0], cast: true });
  kit.add('cream', pillow(14, 1.6, 13, 0.4, 8), { p: [0, seatY + 0.2, 0.3], uv: 0.3, color: '#f4efe6' });
  // back on a curved support
  rod(kit, 'plastic', [0, seatY - 1.5, -5], [0, seatY + 4, -7.2], 0.7);
  kit.within([0, seatY + 3.5, -7.2], 0, () => {
    kit.add('plastic', rbox(14, 14, 1.4, 0.65, 3), { p: [0, 7, 0], cast: true });
    kit.add('cream', pillow(12.5, 1.2, 12, 0.4, 8), { p: [0, 7, 0.75], r: [Math.PI / 2, 0, 0], uv: 0.3, color: '#f4efe6' });
  }, [-0.14, 0, 0]);
  // arm rests
  for (const s of [-1, 1]) {
    rod(kit, 'plastic', [s * 7.2, seatY - 1, -2], [s * 7.2, seatY + 5.5, -2.5], 0.45);
    kit.add('plastic', rbox(1.6, 0.8, 7, 0.35), { p: [s * 7.2, seatY + 5.8, -0.5] });
  }
}

// ---- cubby, pouf, floor plant (bottom left) ----------------------------------------------------

function buildCubbyCorner(kit: Kit, glows: GlowSpot[]) {
  const CW = 74 * CM;
  const CH = 66 * CM;
  const CD = 32 * CM;
  const cx = -38;
  const cz = ROOM.maxZ - CD / 2 - 0.6; // in front of the skirting board
  // local: +z faces into the room (world -z)
  kit.within([cx, F, cz], Math.PI, () => {
    const t = 1;
    kit.add('oak', rbox(CW, t, CD, 0.2), { p: [0, CH - t / 2, 0], proj: OAK_UV, cast: true });
    kit.add('oak', box(CW, t, CD), { p: [0, 1.2 + t / 2, 0], proj: OAK_UV });
    kit.add('oak', box(CW - 2 * t, t, CD - 0.5), { p: [0, (CH + 1.2) / 2, 0], proj: OAK_UV });
    for (const x of [-CW / 2 + t / 2, 0, CW / 2 - t / 2]) kit.add('oak', box(t, CH - 1.2, CD), { p: [x, (CH + 1.2) / 2, 0], proj: OAK_UV_Y });
    kit.add('oak', box(CW, CH, 0.4), { p: [0, CH / 2, -CD / 2 + 0.2], proj: OAK_UV, color: '#d8c3a5' });
    // recessed plinth all round (front and sides; the back panel reaches the floor)
    kit.add('oak', box(CW - 2, 1.2, 0.6), { p: [0, 0.6, CD / 2 - 1], proj: OAK_UV });
    for (const s of [-1, 1]) kit.add('oak', box(0.6, 1.2, CD - 1.6), { p: [s * (CW / 2 - 1), 0.6, -0.2], proj: OAK_UV_Z });
    for (let x = -CW / 2 + 2.5; x <= CW / 2 - 2.5; x += 3.6) contactBlob(kit, [x, 0.04, CD / 2 - 1.4], 6, 5);
    for (const s of [-1, 1]) contactBlob(kit, [s * (CW / 2 - 1.4), 0.04, 0], 5, CD);
    const midY = (CH + 1.2) / 2 + t / 2;
    // contents
    kit.within([-CW / 2 + 1.6, 1.2 + t, 0], 0, () => books(kit, 81, 6, 8.2, 6.5));
    kit.within([CW / 4, midY, 0], 0.15, () => bookStack(kit, 83, 4, 7.6, 5.6));
    // knitted storage basket
    // (centred in its compartment, rim clear of the side panels)
    const bx = (t / 2 + CW / 2 - t) / 2;
    kit.add('knit', rbox(9, 7.5, 8.5, 0.8), { p: [bx, 1.2 + t + 3.75, 0.6], proj: { density: 0.18 }, color: '#efe4cc' });
    kit.add('knit', rbox(9.5, 0.8, 9, 0.35), { p: [bx, 1.2 + t + 7.5, 0.6], proj: { density: 0.18 }, color: '#dccaa6' });
    kit.within([-CW / 4 - 1.4, midY, -0.5], 0, () => {
      kit.add('ceramic', sphere(1.6, 14, 10), { p: [-1.8, 1.44, 0], s: [1, 0.9, 1], color: '#c7d0bf' });
      books(kit, 85, 4, 7.2, 6, false);
    });
  });
  // on top: star lamp + plant (world coordinates; top at F + CH)
  starLamp(kit, glows, [cx - 5, F + CH, cz + 0.5], 0.35);
  kit.within([cx + 7, F + CH, cz], 0, () => bushyPlant(kit, 91, 5.5, 2, 4, '#e8dfd0', 30));

  // big floor plant between cubby and bed
  // (its leaves keep out of the wall, the cubby and the pouf)
  const plantZ = ROOM.maxZ - 7.5;
  const pouf = { x: -13, z: 33.2 };
  contactBlob(kit, [-22.4, F + 0.04, plantZ], 10, 10);
  kit.within([-22.4, F, plantZ], 0, () =>
    bushyPlant(kit, 93, 9.5, 3.4, 9, '#c58a5c', 46, (p) => {
      if (p.z > ROOM.maxZ - plantZ - 1) return true;
      if (Math.hypot(p.x - (pouf.x + 22.4), p.z - (pouf.z - plantZ)) < 7.8 && p.y < 15) return true;
      return p.x < cx + CW / 2 + 22.4 + 0.6 && p.z > cz - CD / 2 - plantZ - 0.6 && p.y < CH + 1;
    }),
  );

  // mustard knitted pouf with a cream star cushion, next to the rug (clear of the chairs)
  kit.within([pouf.x, F, pouf.z], 0, () => {
    kit.add('knit', lathe([[0, 0], [5.6, 0], [6.4, 1.2], [6.7, 4], [6.6, 8.2], [6.1, 10.2], [5, 11], [0, 11.1]], 32), { uv: [8, 2.2], cast: true });
    // the soft star rests on the pouf's top, pressed flat underneath
    const star = starGeometry(3.9, 1.3, 0.9);
    star.deleteAttribute('uv');
    star.deleteAttribute('normal');
    const g = mergeVertices(star, 1e-4);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.PI / 2 + 0.06, 0, 0.4)));
    g.computeBoundingBox();
    g.translate(0.4, 10.85 - g.boundingBox!.min.y, 0.3);
    squash(g, new THREE.Vector3(0, 1, 0), 11.05, 0.4);
    shade(g, (q) => occl(q.y - 11.05, 0.5, 0.35));
    kit.add('cream', g, { proj: { density: 0.25 } });
    contactBlob(kit, [0, 0.04, 0], 18, 18);
  });
}

// ---- window sill -------------------------------------------------------------------------------

function buildSill(kit: Kit, glows: GlowSpot[]) {
  const y = WINDOW.y0;
  const z = ROOM.minZ + 2.4;
  const cx = WINDOW.cx;
  kit.within([cx - 12.5, y, z], 0, () =>
    trailingPlant(kit, 7, 1.6, 2.8, '#d79a62', [
      { az: Math.PI / 2, drop: 12 },
      { az: Math.PI / 2 + 0.5, drop: 8 },
      { az: Math.PI / 2 - 0.6, drop: 15 },
      { az: Math.PI, drop: 5 },
    ], rectEdge(-(WINDOW.w / 2 + 4) + 12.5, WINDOW.w / 2 + 4 + 12.5, -4.4, 3.1)),
  );
  jarCandle(kit, glows, [cx - 5, y, z + 0.6]);
  jarCandle(kit, glows, [cx - 2.4, y, z - 0.3]);
  kit.within([cx + 5, y, z], 0.1, () => bookStack(kit, 101, 3, 6, 4.4));
  kit.within([cx + 13, y, z + 0.4], -0.35, () => kit.within([0, 0, 0], 0, () => plushFox(kit)));
}

// ---- fairy lights & bunting --------------------------------------------------------------------

function buildFairyLights(kit: Kit, glows: GlowSpot[]): V3 {
  const x = ROOM.minX + 0.45; // wire, hanging from clips on the wall
  const y = F + 188 * CM;
  const zs = [ROOM.minZ + 3, -24, -8, 8, 24];

  for (let i = 0; i < zs.length - 1; i++) {
    const pts = sagCurve([x, y, zs[i]], [x, y, zs[i + 1]], 2.6, 24);
    const curve = new THREE.CatmullRomCurve3(pts);
    kit.add('matte', new THREE.TubeGeometry(curve, 24, 0.06, 4, false), { color: '#3a3528' });
    wallClip(kit, x, y, zs[i]);
    const n = 6;
    for (let k = 0; k < n; k++) {
      const p = curve.getPointAt((k + 0.5) / n);
      kit.add('matte', cyl(0.14, 0.14, 0.35, 6), { p: [p.x + 0.15, p.y - 0.25, p.z], color: '#3a3528' });
      kit.add('glow', sphere(0.3, 8, 6), { p: [p.x + 0.15, p.y - 0.65, p.z], s: [1, 1.25, 1], color: '#ffd08a' });
      glows.push({ p: [p.x + 0.4, p.y - 0.65, p.z], size: 2.2, color: '#ffb257' });

    }
  }
  wallClip(kit, x, y, zs[zs.length - 1]);
  return [ROOM.minX + 6, y - 2, -6];
}

/** Small black adhesive clip on the left wall holding a wire at (x, y, z). */
function wallClip(kit: Kit, x: number, y: number, z: number) {
  kit.add('black', rbox(0.25, 0.9, 0.7, 0.08), { p: [ROOM.minX + 0.125, y + 0.15, z] });
  kit.add('black', sphere(0.22, 8, 6), { p: [x - 0.1, y + 0.05, z], s: [1.4, 1, 1] });
}

function buildBunting(kit: Kit) {
  const y = ROOM.ceil - 2.2;
  // the string is tied to a pin in each wall
  const a: V3 = [ROOM.maxX - 0.05, y, 0];
  const b: V3 = [40, y, ROOM.minZ + 0.05];
  kit.add('metal', cyl(0.12, 0.12, 0.6, 6), { p: [ROOM.maxX - 0.3, y + 0.05, 0], r: [0, 0, Math.PI / 2] });
  kit.add('metal', cyl(0.12, 0.12, 0.6, 6), { p: [40, y + 0.05, ROOM.minZ + 0.3], r: [Math.PI / 2, 0, 0] });
  const pts = sagCurve(a, b, 4.5, 30);
  const curve = new THREE.CatmullRomCurve3(pts);
  kit.add('matte', new THREE.TubeGeometry(curve, 30, 0.07, 4, false), { color: '#e9dcc0' });
  const tri = new THREE.Shape();
  tri.moveTo(-1.5, 0);
  tri.lineTo(1.5, 0);
  tri.lineTo(0, -3.6);
  tri.closePath();
  const n = 13;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const rotY = Math.atan2(-tan.z, tan.x);
    kit.add('matte', new THREE.ShapeGeometry(tri), {
      p: [p.x, p.y, p.z],
      r: [0, rotY, 0],
      color: i % 2 ? '#efe3c8' : '#d39a25',
      uv: 0.3,
    });
  }
}
