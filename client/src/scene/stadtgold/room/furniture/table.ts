// The gaming table for eight (rounded-square walnut top on four turned legs), the eight upholstered
// chairs around it (two per side, mustard and forest green in turn) and the round rug under it.

import * as THREE from 'three';
import { CHAIR as CHAIR_DIMS } from '../dims';
import { Kit, lathe, rng, type V3 } from '../../../room/kit';
import { contactBlob, occl, roundedRect, shade, smoothstep, softSlab, sweepBand, type Vec2 } from '../../../room/soft';
import { taperRod, roundedRectShape, roundSlab } from './helpers';
import { COLORS, FAB_UV, WOOD_UV, WOOD_UV_Y } from './materials';
import { RUG_R, RUG_T, RUG_TOP, F, TABLE } from './layout';

/** Table leg centres (±LEG, ±LEG). */
export const TABLE_LEG = 16.2;
/** Distance from the table centre to a chair's centre. */
export const CHAIR_DIST = TABLE.size / 2 + 1.4 + CHAIR_DIMS.d / 2;
/** Chair offset along its table side. */
export const CHAIR_SIDE = 11.6;

export function buildTable(kit: Kit) {
  const S = TABLE.size;
  const R = TABLE.radius;
  const T = TABLE.thick;
  // top: surface exactly at y = 0
  kit.add('walnut', roundSlab(S, S, T, R, 0.4, 14), { p: [0, -T, 0], proj: WOOD_UV, cast: true });
  // apron: a rounded-square ring under the top
  const inset = 2.6;
  const ah = 3;
  const wall = 0.9;
  const hole = roundedRectShape(S - 2 * inset - 2 * wall, S - 2 * inset - 2 * wall, R - inset - wall);
  kit.add('walnut', roundSlab(S - 2 * inset, S - 2 * inset, ah, R - inset, 0.15, 12, hole), {
    p: [0, -T - ah, 0],
    proj: WOOD_UV,
    cast: true,
  });
  // turned legs from the rug up to the underside of the top, inside the apron's corners
  const len = -T - RUG_TOP;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      kit.add(
        'walnut',
        lathe(
          [
            [0, 0],
            [1.05, 0],
            [1.15, 0.35],
            [1.05, 0.6],
            [1.2, len * 0.55],
            [1.45, len - 3.6],
            [1.55, len - 3.2],
            [1.55, len],
            [0, len],
          ],
          16,
        ),
        { p: [sx * TABLE_LEG, RUG_TOP, sz * TABLE_LEG], proj: WOOD_UV_Y, cast: true },
      );
      contactBlob(kit, [sx * TABLE_LEG, RUG_TOP + 0.03, sz * TABLE_LEG], 3.6, 3.6);
    }
}

export function buildChairs(kit: Kit) {
  const r = rng(19);
  let k = 0;
  // around the table: +z side, +x side, -z side, -x side
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    for (const s of [-1, 1]) {
      const along = s * CHAIR_SIDE + (r() - 0.5) * 0.8;
      // tangent along the side
      const tx = nz;
      const tz = -nx;
      const dist = CHAIR_DIST + r() * 0.9;
      const x = nx * dist + tx * along;
      const z = nz * dist + tz * along;
      const rot = Math.atan2(-nx, -nz) + (r() - 0.5) * 0.12;
      const color = k++ % 2 ? COLORS.forest : COLORS.mustard;
      kit.within([x, RUG_TOP, z], rot, () => chair(kit, color));
    }
  }
}

/** Chair layout (chair frame: facing +z, floor at y = 0). */
const CH = {
  w: CHAIR_DIMS.w,
  d: CHAIR_DIMS.d,
  rFront: 2.5,
  rBack: 5,
  seatH: 2.9,
  seatY: CHAIR_DIMS.seatH - 1.45 - 0.25,
  top: CHAIR_DIMS.seatH,
  shellT: 1.35,
  shellY0: CHAIR_DIMS.seatH - 1.45 - 0.25 - 1.45,
  backTop: CHAIR_DIMS.backH,
  wingTop: 18.4,
  wingZ: 1.2,
  recline: 0.13,
};

/**
 * Rounded modern upholstered chair facing +z: a soft seat cushion tucked into one continuous
 * curved shell (back and low side wings), on four splayed walnut legs under a black plate.
 */
function chair(kit: Kit, color: string) {
  const C = CH;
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
    const back = C.backTop - 1.6 * (x / hw) * (x / hw);
    return C.wingTop + (back - C.wingTop) * b;
  });
  // recline the back and flare it a touch; contact shade along the seat crease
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
  kit.add('fabric', shell, { proj: FAB_UV, color, cast: true });

  // seat cushion: darker where it tucks into the shell
  const seat = softSlab(outline, C.seatH, { round: 5, puff: 0.08, under: 0.02, wrinkle: 0.05, seed: 3 });
  seat.translate(0, C.seatY, 0);
  shade(seat, (p) => {
    if (p.y < C.seatY) return occl(C.seatY - C.seatH / 2 + 0.4 - p.y, 0.5, 0.2);
    let dmin = Infinity;
    for (const q of path) dmin = Math.min(dmin, Math.hypot(p.x - q.p[0], p.z - q.p[1]) - (C.shellT / 2 - 0.1));
    return occl(dmin, 0.9, 0.4);
  });
  kit.add('fabric', seat, { proj: FAB_UV, color, cast: true });

  // black mounting plate under the seat, legs screwed into it
  kit.add('black', roundSlab(10.8, 10.4, 0.35, 1.2, 0.1, 6), { p: [0, C.shellY0 - 0.42, -0.2] });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const top: V3 = [sx * 4.7, C.shellY0 - 0.2, sz * 4.6 - 0.2];
      const foot: V3 = [sx * 5.6, 0, sz * 5.5 - 0.2];
      taperRod(kit, 'walnut', foot, top, 0.36, 0.52, { proj: WOOD_UV_Y, cast: true });
      // brass ferrule at the foot
      const t = 0.9 / Math.hypot(top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]);
      const fe: V3 = [foot[0] + (top[0] - foot[0]) * t, foot[1] + (top[1] - foot[1]) * t, foot[2] + (top[2] - foot[2]) * t];
      taperRod(kit, 'brass', foot, fe, 0.39, 0.41);
      contactBlob(kit, [foot[0], 0.03, foot[2]], 1.8, 1.8);
    }
  contactBlob(kit, [0, 0.025, -0.4], 15, 15);
}

/** Large round low-pile rug, cream with a sage dotted ring. */
export function buildRug(kit: Kit) {
  const R = RUG_R;
  // top face carries the whole rug image (circle uvs span 0..1)
  kit.add('rug', new THREE.CircleGeometry(R - 0.12, 128), { r: [-Math.PI / 2, 0, 0], p: [0, RUG_TOP, 0] });
  // rounded bound edge (samples the plain border colour at uv 0)
  kit.add(
    'rug',
    lathe(
      [
        [R - 0.4, 0.005],
        [R - 0.1, 0.01],
        [R, RUG_T * 0.35],
        [R - 0.02, RUG_T * 0.75],
        // just under the top disc, so the two never z-fight
        [R - 0.12, RUG_T - 0.02],
        [R - 0.4, RUG_T - 0.02],
      ],
      128,
    ),
    { p: [0, F, 0], uv: 0, color: '#e7dcc6' },
  );
}
