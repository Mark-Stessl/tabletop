// The room's furniture: game table + chairs on the rug, bed corner, desk corner, cubby and pouf,
// shelves, fairy lights, window sill, prints and bunting. Layout follows the reference (top view):
// window at the back (-z), bed on the left (-x), desk on the right (+x), door bottom right (+z).

import * as THREE from 'three';
import { CM, ROOM, TABLE } from './dims';
import { Kit, box, cyl, lathe, pillow, rbox, rng, sagCurve, sphere, type V3 } from './kit';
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

  // four mustard chairs, two on each long side, a little pulled out and turned
  const r = rng(8);
  for (const side of [-1, 1])
    for (const sx of [-1, 1]) {
      const x = sx * 8.2 + (r() - 0.5) * 1.5;
      const z = side * (d / 2 + 2.6 + r() * 1.6);
      const rot = (side > 0 ? Math.PI : 0) + (r() - 0.5) * 0.18;
      kit.within([x, F, z], rot, () => chair(kit));
    }
}

/** Upholstered dining chair facing +z, base on the floor. */
function chair(kit: Kit) {
  const seatY = 46 * CM;
  const sw = 14;
  const sd = 13;
  // legs: front straight, back legs rise into the back posts
  for (const sx of [-1, 1]) {
    kit.add('oak', lathe([[0, 0], [0.38, 0], [0.5, seatY - 1.6], [0, seatY - 1.6]], 8), { p: [sx * (sw / 2 - 1), 0, sd / 2 - 1], proj: OAK_UV_Y, cast: true });
    rod(kit, 'oak', [sx * (sw / 2 - 1), 0, -sd / 2 + 0.8], [sx * (sw / 2 - 1), seatY - 1.2, -sd / 2 + 1.2], 0.45);
  }
  // rails under the seat
  kit.add('oak', box(sw - 2, 1.4, 0.5), { p: [0, seatY - 2.2, sd / 2 - 1] });
  kit.add('oak', box(sw - 2, 1.4, 0.5), { p: [0, seatY - 2.2, -sd / 2 + 1] });
  // seat cushion
  kit.add('mustard', rbox(sw, 2.6, sd, 0.9, 3), { p: [0, seatY - 0.3, 0], uv: 2.5, cast: true });
  kit.add('mustard', pillow(sw - 1, 0.9, sd - 1, 0.4, 8), { p: [0, seatY + 0.9, 0.2], uv: 0.25 });
  // upholstered back, slightly reclined
  kit.within([0, seatY + 1, -sd / 2 + 0.6], 0, () => {
    kit.add('mustard', rbox(sw - 0.4, 10.5, 2, 0.9, 3), { p: [0, 6.6, -0.4], uv: 2.5, cast: true });
  }, [-0.12, 0, 0]);
  // piping line
  kit.add('mustard', rbox(sw + 0.1, 0.35, sd + 0.1, 0.17, 2), { p: [0, seatY + 0.6, 0], color: '#b37f17' });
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
  const cx = ROOM.minX + 0.4 + BW / 2;
  const cz = ROOM.minZ + 0.4 + BL / 2;
  kit.within([cx, F, cz], 0, () => bed(kit, BW, BL));

  // wall shelf above the bed
  const sy = F + 150 * CM;
  const sx = ROOM.minX + 3.6;
  kit.add('oak', rbox(7.2, 0.9, 23, 0.15), { p: [sx, sy - 0.45, -15], proj: OAK_UV_Z });
  for (const z of [-24, -6]) {
    kit.add('black', box(0.5, 3, 0.4), { p: [ROOM.minX + 0.25, sy - 2.3, z] });
    kit.add('black', box(5, 0.4, 0.4), { p: [ROOM.minX + 2.5, sy - 1.1, z], r: [0, 0, 0.55] });
  }
  kit.within([sx, sy, -7], 0, () =>
    trailingPlant(kit, 3, 1.6, 2.6, '#efe7da', [
      { az: 0.2, drop: 10 },
      { az: -0.5, drop: 6 },
      { az: 0.8, drop: 13 },
      { az: -0.1, drop: 8, out: 3.4 },
    ]),
  );
  kit.within([sx - 0.4, sy, -10.4], Math.PI / 2, () => books(kit, 51, 9, 4.6, 5.2));
  mushroomLamp(kit, glows, [sx, sy, -22.5]);

  // framed painting above the foot of the bed
  const px = ROOM.minX + 0.35;
  kit.add('oak', rbox(0.6, 10.6, 13, 0.12), { p: [px, F + 140 * CM, 12], proj: OAK_UV_Z });
  kit.add('trim', box(0.1, 9, 11.4), { p: [px + 0.32, F + 140 * CM, 12], color: '#f7f1e6' });
  kit.add('painting', new THREE.PlaneGeometry(8.6, 6.8), { p: [px + 0.4, F + 140 * CM, 12], r: [0, Math.PI / 2, 0] });
}

/** Single bed, head at -z, room side at +x; base on the floor. */
function bed(kit: Kit, BW: number, BL: number) {
  const hz = -BL / 2;
  const fz = BL / 2;
  // frame
  for (const sx of [-1, 1])
    for (const z of [hz + 1, fz - 1]) kit.add('oak', rbox(1.8, 6.5, 1.8, 0.25), { p: [sx * (BW / 2 - 0.9), 3.25, z], proj: OAK_UV_Y });
  for (const sx of [-1, 1]) kit.add('oak', rbox(1.2, 5.2, BL - 1, 0.25), { p: [sx * (BW / 2 - 0.6), 8.6, 0], proj: OAK_UV_Z });
  // headboard with a rounded top
  kit.add('oak', rbox(BW, 27, 1.6, 0.6), { p: [0, 13.5 + 3, hz + 0.8], proj: OAK_UV, cast: true });
  kit.add('oak', cyl(0.9, 0.9, BW, 16), { p: [0, 30, hz + 0.8], r: [0, 0, Math.PI / 2], proj: OAK_UV });
  // footboard
  kit.add('oak', rbox(BW, 15, 1.4, 0.5), { p: [0, 7.5 + 1, fz - 0.7], proj: OAK_UV });
  kit.add('oak', cyl(0.8, 0.8, BW, 16), { p: [0, 16, fz - 0.7], r: [0, 0, Math.PI / 2], proj: OAK_UV });

  // mattress
  const mTop = 18;
  kit.add('cream', rbox(BW - 2.2, 6.4, BL - 3.4, 1.6, 3), { p: [0, mTop - 3.2, 0], uv: [3, 6] });

  // pillows
  kit.add('cream', pillow(14.5, 4.4, 9, 0.5, 10), { p: [-6.4, mTop + 2.2, hz + 6.5], r: [-0.42, 0.08, 0.02], uv: 0.3, cast: true });
  kit.add('cream', pillow(14.5, 4.4, 9, 0.5, 10), { p: [6.4, mTop + 2.1, hz + 6.7], r: [-0.4, -0.06, -0.02], uv: 0.3, cast: true });
  // mustard and gingham cushions leaning in front
  kit.add('mustard', pillow(9, 2.8, 9, 0.5, 10), { p: [4.6, mTop + 4.4, hz + 10.6], r: [-1.12, 0.1, 0.12], uv: 0.35 });
  kit.add('gingham', pillow(8.6, 2.8, 8.6, 0.5, 10), { p: [-4.4, mTop + 4.3, hz + 10.4], r: [-1.05, -0.12, -0.1], uv: 0.12 });

  // quilted blanket: folded-back top edge, top, drapes on the room side and the foot
  const b0 = hz + 17;
  const bl = fz - b0 + 0.6;
  const bz = b0 + bl / 2;
  kit.add('quilt', pillow(BW - 0.4, 1.4, bl, 0.3, 12), { p: [0, mTop + 0.6, bz], uv: 0.09 });
  kit.add('quilt', cyl(1.1, 1.1, BW - 0.6, 14), { p: [0, mTop + 1.1, b0 + 0.4], r: [0, 0, Math.PI / 2], uv: [4, 0.6] });
  kit.add('quilt', rbox(0.8, 10, bl, 0.35), { p: [BW / 2 + 0.2, mTop - 4.4, bz], r: [0, 0, 0.04], proj: { density: 0.09 } });
  kit.add('quilt', rbox(BW + 0.6, 10, 0.8, 0.35), { p: [0, mTop - 4.4, fz + 0.3], r: [0.04, 0, 0], proj: { density: 0.09 } });

  // mustard knitted throw over the foot end, hanging over the side
  const tz = fz - 9;
  kit.add('knit', rbox(BW + 0.4, 1.1, 13, 0.5), { p: [0.3, mTop + 1.6, tz], r: [0, 0.04, 0], proj: { density: 0.16 } });
  kit.add('knit', rbox(0.9, 8.5, 13, 0.4), { p: [BW / 2 + 1.0, mTop - 2.3, tz + 0.3], r: [0, 0.04, 0.06], proj: { density: 0.16 } });

  // plush badger resting on the blanket
  kit.within([2.5, mTop + 1.3, hz + 22], 0.7, () => plushBadger(kit));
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
        kit.add('oak', lathe([[0, 0], [0.6, 0], [0.85, -y0 - 1.3], [0, -y0 - 1.3]], 10), {
          p: [sx * (DL / 2 - 2), y0, sz * (DD / 2 - 2)],
          proj: OAK_UV_Y,
        });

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
    kit.add('black', box(5, 0.4, 0.4), { p: [ROOM.maxX - 2.5, sy - 1.1, z], r: [0, 0, -0.55] });
  }
  kit.within([shx + 0.4, sy, -29], -Math.PI / 2, () => books(kit, 71, 8, 4.4, 5.2));
  kit.within([shx, sy, -17.5], 0, () => bushyPlant(kit, 41, 3.4, 1.3, 2.4, '#c9875a', 18));
  kit.within([shx, sy, -13], 0, () =>
    trailingPlant(kit, 43, 1.4, 2.4, '#efe7da', [
      { az: Math.PI, drop: 9 },
      { az: Math.PI - 0.6, drop: 6 },
      { az: Math.PI + 0.5, drop: 11 },
    ]),
  );

  // two framed leaf prints
  for (const [z, mat] of [
    [-1.5, 'printA'],
    [10.5, 'printB'],
  ] as const) {
    const px = ROOM.maxX - 0.35;
    const py = F + 148 * CM;
    kit.add('black', rbox(0.6, 13.4, 10.4, 0.1), { p: [px, py, z] });
    kit.add('trim', box(0.1, 12.2, 9.2), { p: [px - 0.32, py, z], color: '#f8f3ea' });
    kit.add(mat, new THREE.PlaneGeometry(7.4, 9.7), { p: [px - 0.4, py, z], r: [0, -Math.PI / 2, 0] });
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
  const cz = ROOM.maxZ - CD / 2 - 0.3;
  // local: +z faces into the room (world -z)
  kit.within([cx, F, cz], Math.PI, () => {
    const t = 1;
    kit.add('oak', rbox(CW, t, CD, 0.2), { p: [0, CH - t / 2, 0], proj: OAK_UV, cast: true });
    kit.add('oak', box(CW, t, CD), { p: [0, 1.2 + t / 2, 0], proj: OAK_UV });
    kit.add('oak', box(CW - 2 * t, t, CD - 0.5), { p: [0, (CH + 1.2) / 2, 0], proj: OAK_UV });
    for (const x of [-CW / 2 + t / 2, 0, CW / 2 - t / 2]) kit.add('oak', box(t, CH - 1.2, CD), { p: [x, (CH + 1.2) / 2, 0], proj: OAK_UV_Y });
    kit.add('oak', box(CW, CH, 0.4), { p: [0, CH / 2, -CD / 2 + 0.2], proj: OAK_UV, color: '#d8c3a5' });
    kit.add('oak', box(CW - 2, 1.2, 0.6), { p: [0, 0.6, CD / 2 - 1], proj: OAK_UV });
    const midY = (CH + 1.2) / 2 + t / 2;
    // contents
    kit.within([-CW / 2 + 1.6, 1.2 + t, 0], 0, () => books(kit, 81, 10, 8.2, 6.5));
    kit.within([CW / 4, midY, 0], 0.15, () => bookStack(kit, 83, 4, 7.6, 5.6));
    // knitted storage basket
    kit.add('knit', rbox(9.5, 7.5, 8.5, 0.8), { p: [CW / 4, 1.2 + t + 3.75, 0.6], proj: { density: 0.18 }, color: '#efe4cc' });
    kit.add('knit', rbox(10, 0.8, 9, 0.35), { p: [CW / 4, 1.2 + t + 7.5, 0.6], proj: { density: 0.18 }, color: '#dccaa6' });
    kit.within([-CW / 4, midY, -0.5], 0, () => {
      kit.add('ceramic', sphere(1.6, 14, 10), { p: [-2.5, 1.4, 0], s: [1, 0.9, 1], color: '#c7d0bf' });
      books(kit, 85, 5, 7.2, 6, false);
    });
  });
  // on top: star lamp + plant (world coordinates; top at F + CH)
  starLamp(kit, glows, [cx - 5, F + CH, cz + 0.5], 0.35);
  kit.within([cx + 7, F + CH, cz], 0, () => bushyPlant(kit, 91, 5.5, 2, 4, '#e8dfd0', 30));

  // big floor plant between cubby and bed
  kit.within([-23, F, ROOM.maxZ - 7.5], 0, () => bushyPlant(kit, 93, 9.5, 3.4, 9, '#c58a5c', 46));

  // mustard knitted pouf with a cream star cushion, next to the rug
  kit.within([-12, F, 29.5], 0, () => {
    kit.add('knit', lathe([[0, 0], [5.6, 0.1], [6.4, 1.2], [6.7, 4], [6.6, 8.2], [6.1, 10.2], [5, 11], [0, 11.1]], 32), { uv: [8, 2.2], cast: true });
    kit.add('cream', starGeometry(3.9, 1.3, 0.9), { p: [0.4, 12.2, 0.3], r: [-Math.PI / 2 + 0.06, 0, 0.4], uv: 0.25 });
  });
}

// ---- window sill -------------------------------------------------------------------------------

function buildSill(kit: Kit, glows: GlowSpot[]) {
  const y = WINDOW.y0;
  const z = ROOM.minZ + 2.4;
  const cx = WINDOW.cx;
  kit.within([cx - 12.5, y, z], 0, () =>
    trailingPlant(kit, 7, 1.6, 2.8, '#d79a62', [
      { az: Math.PI / 2, drop: 12, out: 3.4 },
      { az: Math.PI / 2 + 0.5, drop: 8, out: 3.2 },
      { az: Math.PI / 2 - 0.6, drop: 15, out: 3.6 },
      { az: Math.PI, drop: 5 },
    ]),
  );
  jarCandle(kit, glows, [cx - 5, y, z + 0.6]);
  jarCandle(kit, glows, [cx - 2.4, y, z - 0.3]);
  kit.within([cx + 5, y, z], 0.1, () => bookStack(kit, 101, 3, 6, 4.4));
  kit.within([cx + 13, y, z + 0.4], -0.35, () => kit.within([0, 0, 0], 0, () => plushFox(kit)));
}

// ---- fairy lights & bunting --------------------------------------------------------------------

function buildFairyLights(kit: Kit, glows: GlowSpot[]): V3 {
  const x = ROOM.minX + 0.5;
  const y = F + 188 * CM;
  const zs = [ROOM.minZ + 3, -24, -8, 8, 24];

  for (let i = 0; i < zs.length - 1; i++) {
    const pts = sagCurve([x, y, zs[i]], [x, y, zs[i + 1]], 2.6, 24);
    const curve = new THREE.CatmullRomCurve3(pts);
    kit.add('matte', new THREE.TubeGeometry(curve, 24, 0.06, 4, false), { color: '#3a3528' });
    kit.add('black', sphere(0.3, 8, 6), { p: [x, y + 0.1, zs[i]] });
    const n = 6;
    for (let k = 0; k < n; k++) {
      const p = curve.getPointAt((k + 0.5) / n);
      kit.add('matte', cyl(0.14, 0.14, 0.35, 6), { p: [p.x + 0.15, p.y - 0.25, p.z], color: '#3a3528' });
      kit.add('glow', sphere(0.3, 8, 6), { p: [p.x + 0.15, p.y - 0.65, p.z], s: [1, 1.25, 1], color: '#ffd08a' });
      glows.push({ p: [p.x + 0.4, p.y - 0.65, p.z], size: 2.2, color: '#ffb257' });

    }
  }
  kit.add('black', sphere(0.3, 8, 6), { p: [x, y + 0.1, zs[zs.length - 1]] });
  return [ROOM.minX + 6, y - 2, -6];
}

function buildBunting(kit: Kit) {
  const y = ROOM.ceil - 2.2;
  const a: V3 = [ROOM.maxX - 0.3, y, 0];
  const b: V3 = [40, y, ROOM.minZ + 0.3];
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
