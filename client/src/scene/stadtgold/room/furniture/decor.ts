// Decoration: corner plants in terracotta pots, a trailing plant on a high wall shelf, the mustard
// beanbag, rattan pendant lamps over the table, fairy lights along the left knee wall and the
// framed prints. All in world coordinates (floor at F, table top at y = 0).

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PENDANTS, ROOM } from '../dims';
import { Kit, box, cyl, lathe, rbox, rng, sagCurve, sphere, type V3 } from '../../../room/kit';
import { type GlowSpot, books, jarCandle, leafGeometry, trailingPlant } from '../../../room/props';
import { contactBlob, occl, shade, softNoise, squash } from '../../../room/soft';
import { taperRod, terracottaPot } from './helpers';
import { COLORS, FAB_UV, WOOD_UV, WOOD_UV_Y } from './materials';
import {
  BEANBAG,
  COUNTER,
  F,
  FRIDGE,
  HX,
  HZ,
  PENDANT_BULBS,
  RAFTER_DROP,
  SHELF,
  SOFA,
  WALL_GAP,
  roofY,
} from './layout';

const GREENS = ['#3d6a2e', '#4a7a33', '#5b8a3a', '#6c9842', '#3a5c2a', '#7aa34c'];
const UP = new THREE.Vector3(0, 1, 0);

/** Euler rotation turning +y to `dir`, then twisting around it. */
function aim(dir: THREE.Vector3, twist: number): V3 {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, twist));
  const e = new THREE.Euler().setFromQuaternion(q);
  return [e.x, e.y, e.z];
}

function tint(hex: string, r: () => number, amt = 0.12) {
  return new THREE.Color(hex).multiplyScalar(1 + (r() - 0.5) * amt * 2);
}

// ---- where leaves may not go (world space) ----------------------------------------------------

type Box = [number, number, number, number, number, number]; // x0 x1 y0 y1 z0 z1
const inBox = (p: THREE.Vector3, b: Box, m = 0.6) =>
  p.x > b[0] - m && p.x < b[1] + m && p.y > b[2] - m && p.y < b[3] + m && p.z > b[4] - m && p.z < b[5] + m;

const FURNITURE: Box[] = [
  // sofa
  [-HX, -HX + WALL_GAP + SOFA.depth, F, F + 27, SOFA.z0, SOFA.z1],
  // game shelf
  [-HX, -HX + WALL_GAP + SHELF.depth, F, F + 45, SHELF.z0, SHELF.z1],
  // counter (with the things on it)
  [HX - WALL_GAP - COUNTER.depth, HX, F, F + COUNTER.h + 10, COUNTER.z0, COUNTER.z1],
  // fridge
  [HX - WALL_GAP - FRIDGE.depth, HX, F, F + FRIDGE.h + 8, FRIDGE.z0, FRIDGE.z1],
];

/** True where a leaf would poke into a wall, the roof slope or furniture. */
function blocked(p: THREE.Vector3) {
  if (Math.abs(p.x) > HX - 1.6 || Math.abs(p.z) > HZ - 1.6) return true;
  if (p.y > roofY(p.x) - RAFTER_DROP - 0.8) return true; // under the rafters
  return FURNITURE.some((b) => inBox(p, b));
}

// ---- plants ------------------------------------------------------------------------------------

/**
 * Leaves on short stalks spraying out of a terracotta pot. Leaves that would reach into walls,
 * the roof or furniture turn to the other side or get shorter.
 */
function bushyPlant(
  kit: Kit,
  seed: number,
  at: V3,
  o: { size: number; potR: number; potH: number; leaves: number; width?: number; heart?: boolean; elev?: [number, number] },
) {
  const r = rng(seed);
  kit.within(at, 0, () => {
    const top = terracottaPot(kit, o.potR, o.potH);
    const [e0, e1] = o.elev ?? [0.35, 1.4];
    const world = (v: THREE.Vector3) => new THREE.Vector3(v.x + at[0], v.y + at[1], v.z + at[2]);
    const hits = (base: THREE.Vector3, dir: THREE.Vector3, len: number) =>
      [0.4, 0.7, 1].some((t) => blocked(world(base.clone().addScaledVector(dir, len * t))));
    for (let i = 0; i < o.leaves; i++) {
      let az = r() * Math.PI * 2;
      const el = e0 + r() * (e1 - e0);
      const dirAt = (a: number) => new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
      let dir = dirAt(az);
      let len = o.size * (0.5 + r() * 0.5);
      const off = o.potR * 0.45 * r();
      let base = new THREE.Vector3(Math.cos(az) * off, top, Math.sin(az) * off);
      if (hits(base, dir, len)) {
        az += Math.PI;
        dir = dirAt(az);
        base = new THREE.Vector3(Math.cos(az) * off, top, Math.sin(az) * off);
        while (len > o.size * 0.25 && hits(base, dir, len)) len *= 0.8;
        if (hits(base, dir, len)) continue;
      }
      kit.add('leaf', leafGeometry(o.width ?? 0.5, o.heart), {
        s: len,
        r: aim(dir, r() * Math.PI * 2),
        p: [base.x, base.y, base.z],
        color: tint(GREENS[Math.floor(r() * GREENS.length)], r),
      });
    }
  });
  contactBlob(kit, [at[0], at[1] + 0.03, at[2]], o.potR * 3, o.potR * 3);
}

/** Big heart-shaped leaves on long stalks (monstera-like). */
function stalkPlant(kit: Kit, seed: number, at: V3, potR: number, potH: number, count: number, height: number) {
  const r = rng(seed);
  kit.within(at, 0, () => {
    const top = terracottaPot(kit, potR, potH);
    for (let i = 0; i < count; i++) {
      let az = (i / count) * Math.PI * 2 + r() * 0.6;
      const lean = 0.25 + r() * 0.45;
      let h = height * (0.55 + r() * 0.45);
      const leafLen = 4.2 + r() * 2.2;
      const tipOf = (a: number, hh: number) =>
        new THREE.Vector3(Math.cos(a) * Math.sin(lean) * hh, top + Math.cos(lean) * hh, Math.sin(a) * Math.sin(lean) * hh);
      const leafEnd = (a: number, hh: number) => tipOf(a, hh).add(new THREE.Vector3(Math.cos(a) * leafLen * 0.8, leafLen * 0.2, Math.sin(a) * leafLen * 0.8));
      const world = (v: THREE.Vector3) => new THREE.Vector3(v.x + at[0], v.y + at[1], v.z + at[2]);
      let tries = 0;
      while ((blocked(world(tipOf(az, h))) || blocked(world(leafEnd(az, h)))) && tries < 12) {
        az += 0.6;
        if (tries % 3 === 2) h *= 0.85;
        tries++;
      }
      if (tries >= 12) continue;
      const tip = tipOf(az, h);
      const base: V3 = [Math.cos(az) * potR * 0.25, top - 0.1, Math.sin(az) * potR * 0.25];
      taperRod(kit, 'leaf', base, [tip.x, tip.y, tip.z], 0.16, 0.1, { color: '#557a35' }, 6);
      // the leaf hangs from the stalk tip, facing up and outward
      const dir = new THREE.Vector3(Math.cos(az), 0.25 + r() * 0.3, Math.sin(az));
      kit.add('leaf', leafGeometry(0.85, true), {
        s: leafLen,
        r: aim(dir, Math.PI / 2 + (r() - 0.5) * 0.5),
        p: [tip.x, tip.y, tip.z],
        color: tint(GREENS[Math.floor(r() * 3)], r),
      });
    }
  });
  contactBlob(kit, [at[0], at[1] + 0.03, at[2]], potR * 3, potR * 3);
}

/** Snake plant: stiff upright sword leaves. */
function snakePlant(kit: Kit, seed: number, at: V3, potR: number, potH: number, count: number, height: number) {
  const r = rng(seed);
  kit.within(at, 0, () => {
    const top = terracottaPot(kit, potR, potH);
    for (let i = 0; i < count; i++) {
      const az = r() * Math.PI * 2;
      const off = potR * 0.55 * Math.sqrt(r());
      const el = 1.38 + r() * 0.16;
      const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      const len = height * (0.55 + r() * 0.45);
      kit.add('leaf', leafGeometry(0.17), {
        s: [len * 0.9, len, len * 0.9],
        r: aim(dir, r() * Math.PI),
        p: [Math.cos(az) * off, top - 0.2, Math.sin(az) * off],
        color: tint(i % 3 ? '#3e5f32' : '#58743a', r, 0.15),
      });
    }
  });
  contactBlob(kit, [at[0], at[1] + 0.03, at[2]], potR * 3, potR * 3);
}

/** Small indoor tree: a few slender trunks with clusters of leaves up high (ficus-like). */
function treePlant(kit: Kit, seed: number, at: V3, potR: number, potH: number, height: number) {
  const r = rng(seed);
  kit.within(at, 0, () => {
    const top = terracottaPot(kit, potR, potH);
    const world = (v: THREE.Vector3) => new THREE.Vector3(v.x + at[0], v.y + at[1], v.z + at[2]);
    for (let s = 0; s < 3; s++) {
      const az = (s / 3) * Math.PI * 2 + 0.4;
      const pts = [
        new THREE.Vector3(Math.cos(az) * 0.5, top - 0.3, Math.sin(az) * 0.5),
        new THREE.Vector3(Math.cos(az) * 1.2, top + height * 0.35, Math.sin(az) * 1.2),
        new THREE.Vector3(Math.cos(az + 0.4) * 2.2, top + height * 0.7 - s * 2, Math.sin(az + 0.4) * 2.2),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      kit.add('walnut', new THREE.TubeGeometry(curve, 12, 0.28 - s * 0.04, 6, false), { color: '#9c8466', proj: WOOD_UV_Y });
      // leaves around the upper part of each trunk
      for (let i = 0; i < 46; i++) {
        const u = r();
        const c = curve.getPointAt(0.55 + 0.45 * Math.min(1, u * 1.2));
        const ph = r() * Math.PI * 2;
        const spread = 1.2 + r() * 4.2;
        const p = new THREE.Vector3(c.x + Math.cos(ph) * spread, c.y + (r() - 0.3) * 4, c.z + Math.sin(ph) * spread);
        const dir = new THREE.Vector3(Math.cos(ph), -0.1 + r() * 0.7, Math.sin(ph));
        if (blocked(world(p)) || blocked(world(p.clone().addScaledVector(dir.clone().normalize(), 3.2)))) continue;
        // twig from the trunk to the leaf
        taperRod(kit, 'leaf', [c.x, c.y, c.z], [p.x, p.y, p.z], 0.08, 0.05, { color: '#6b5a3a' }, 4);
        kit.add('leaf', leafGeometry(0.5), {
          s: 1.9 + r() * 1.1,
          r: aim(dir, r() * Math.PI * 2),
          p: [p.x, p.y, p.z],
          color: tint(GREENS[Math.floor(r() * GREENS.length)], r),
        });
      }
    }
  });
  contactBlob(kit, [at[0], at[1] + 0.03, at[2]], potR * 3, potR * 3);
}

export function buildPlants(kit: Kit) {
  const y = F;
  // window-side left corner (low roof: kept compact)
  stalkPlant(kit, 3, [-HX + 7.4, y, -HZ + 7.6], 4.2, 7.5, 11, 15);
  // entry-side left corner, next to the game shelf
  snakePlant(kit, 5, [-HX + 7.8, y, HZ - 7.8], 3.6, 7, 16, 17);
  // window-side right corner
  bushyPlant(kit, 7, [HX - 7.4, y, -HZ + 7.4], { size: 10, potR: 3.8, potH: 7.5, leaves: 46, elev: [0.5, 1.45] });
  // entry wall, left of the door (the door corner itself stays clear)
  treePlant(kit, 9, [38, y, HZ - 6.8], 4.4, 8.5, 34);
}

// ---- high wall shelf with a trailing plant (entry wall) ---------------------------------------

export function buildWallShelf(kit: Kit, glows: GlowSpot[]) {
  const W = 19;
  const D = 6.4;
  const y = F + 170 / 3.2;
  const cx = -40;
  const cz = HZ - D / 2;
  kit.add('oak', rbox(W, 0.9, D, 0.2, 2), { p: [cx, y - 0.45, cz], proj: WOOD_UV, cast: true });
  for (const dx of [-6.5, 6.5]) {
    // black L bracket: plate on the wall + arm under the board
    kit.add('black', box(0.5, 3.4, 0.3), { p: [cx + dx, y - 2.6, HZ - 0.15] });
    kit.add('black', box(0.5, 0.3, D - 1), { p: [cx + dx, y - 1.05, HZ - (D - 1) / 2] });
    kit.add('black', box(0.4, 0.3, 3.4), { p: [cx + dx, y - 2.3, HZ - 1.6], r: [0.62, 0, 0] });
  }
  // trailing plant at the left end, vines hanging towards the room and down the end
  const px = cx - W / 2 + 3;
  const pz = cz + 0.2;
  const edge = (az: number) => {
    const dx = Math.cos(az);
    const dz = Math.sin(az);
    let t = Infinity;
    if (dx > 1e-6) t = Math.min(t, (cx + W / 2 - px) / dx);
    if (dx < -1e-6) t = Math.min(t, (cx - W / 2 - px) / dx);
    if (dz > 1e-6) t = Math.min(t, (HZ - 0.3 - pz) / dz);
    if (dz < -1e-6) t = Math.min(t, (cz - D / 2 - pz) / dz);
    return t;
  };
  kit.within([px, y, pz], 0, () =>
    trailingPlant(
      kit,
      13,
      1.7,
      2.7,
      COLORS.terracotta,
      [
        { az: -Math.PI / 2, drop: 13 },
        { az: -Math.PI / 2 - 0.5, drop: 9 },
        { az: -Math.PI / 2 + 0.6, drop: 16 },
        { az: Math.PI, drop: 11 },
      ],
      edge,
    ),
  );
  // books leaning towards the right end and a candle
  kit.within([cx - 1.5, y, cz + 0.2], 0, () => books(kit, 61, 7, 5, D - 1.6));
  const c: V3 = [cx + W / 2 - 2.4, y, cz + 0.6];
  jarCandle(kit, [], c);
  glows.push({ p: [c[0], c[1] + 2, c[2]], size: 3.2, color: '#ffb35a' });
}

// ---- beanbag -----------------------------------------------------------------------------------

/** Big round mustard beanbag, slumped a little towards the wall, base on the floor. */
export function buildBeanbag(kit: Kit) {
  const R = BEANBAG.r;
  const H = 21;
  const g0 = lathe(
    [
      [0, 0],
      [R * 0.8, 0],
      [R * 0.97, H * 0.12],
      [R, H * 0.32],
      [R * 0.93, H * 0.56],
      [R * 0.72, H * 0.8],
      [R * 0.42, H * 0.94],
      [R * 0.15, H * 0.9],
      [0, H * 0.86],
    ],
    56,
  );
  g0.deleteAttribute('uv');
  g0.deleteAttribute('normal');
  const g = mergeVertices(g0, 1e-3);
  // slump: the upper part sags towards +x (the wall) and spreads; a soft seat dent on the room side
  const pos = g.attributes.position as THREE.BufferAttribute;
  const n = softNoise(17, 0.35);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const t = y / H;
    x += 2.2 * t * t;
    const dent = Math.exp(-((x + 3) ** 2 + z * z) / 40) * 2.2 * t;
    y -= dent;
    // fabric wrinkles, stronger at the top
    const k = 0.35 * n(x, y, z) * (0.3 + t);
    pos.setXYZ(i, x * (1 + 0.02 * k), y + k, z * (1 + 0.02 * k));
  }
  g.computeVertexNormals();
  squash(g, new THREE.Vector3(0, 1, 0), 0, 0.5);
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox!.min.y, 0);
  shade(g, (p) => occl(p.y, 1.2, 0.35));
  kit.add('fabric', g, { p: [BEANBAG.x, F, BEANBAG.z], proj: FAB_UV, color: COLORS.mustard, cast: true });
  // piping seam around the widest part
  kit.add('fabric', new THREE.TorusGeometry(R * 1.0, 0.24, 6, 56), {
    p: [BEANBAG.x + 2.2 * 0.1, F + H * 0.32, BEANBAG.z],
    r: [Math.PI / 2, 0, 0],
    color: '#a87818',
  });
  contactBlob(kit, [BEANBAG.x + 0.5, F + 0.03, BEANBAG.z], R * 2.3, R * 2.3);
}

// ---- pendant lamps -----------------------------------------------------------------------------

export function buildPendants(kit: Kit, glows: GlowSpot[]) {
  // shade modelled at radius 5.2 and scaled to the shell's shade radius; bottom ~2 below the bulb
  const k = PENDANTS.shadeR / 5.2;
  const shadeH = 4.6 * k;
  for (const [x, by, z] of PENDANT_BULBS) {
    const y0 = by - 2;
    // ceiling rose under the purlin, and the cord down to the shade
    const top = PENDANTS.topY;
    kit.add('brass', cyl(1.1, 1.1, 0.5, 20), { p: [x, top - 0.25, z] });
    const cordBot = y0 + shadeH + 1.0 * k;
    kit.add('black', cyl(0.08, 0.08, top - 0.45 - cordBot, 6), { p: [x, (top - 0.45 + cordBot) / 2, z], color: '#2a2520' });
    kit.within([x, y0, z], 0, () => {
      // woven rattan dome, lit warm inside
      kit.add('knit', lathe([[5.2, 0], [5.1, 0.4], [4.7, 1.8], [3.8, 3.3], [2.4, 4.3], [1.0, 4.6]], 40), {
        s: k,
        uv: [10, 1.6],
        color: '#c99a5b',
      });
      kit.add('shadeIn', lathe([[5.08, 0.02], [4.98, 0.38], [4.58, 1.74], [3.7, 3.18], [2.3, 4.15], [0.9, 4.45]], 40), { s: k });
      kit.add('brass', new THREE.TorusGeometry(5.15, 0.13, 6, 48), { s: k, r: [Math.PI / 2, 0, 0] });
      kit.add('brass', cyl(1.15, 1.15, 1.4, 16), { s: k, p: [0, shadeH + 0.3 * k, 0] });
      kit.add('brass', cyl(0.5, 0.5, 1.6, 12), { s: k, p: [0, shadeH - 0.6 * k, 0] });
      kit.add('glow', sphere(1.2, 16, 12), { s: [k, k * 1.15, k], p: [0, 2, 0], color: '#ffd9a0' });
    });
    glows.push({ p: [x, by, z], size: 12, color: '#ffb760' });
  }
}

// ---- fairy lights along the left knee wall ------------------------------------------------------

export function buildFairyLights(kit: Kit, glows: GlowSpot[]) {
  const x = -HX + 0.45;
  const y = F + ROOM.kneeH - 1.6;
  const n = 4;
  const zs = Array.from({ length: n + 1 }, (_, i) => SOFA.z0 - 1 + ((SOFA.z1 - SOFA.z0 + 2) * i) / n);
  for (let i = 0; i < n; i++) {
    const curve = new THREE.CatmullRomCurve3(sagCurve([x, y, zs[i]], [x, y, zs[i + 1]], 2, 24));
    kit.add('matte', new THREE.TubeGeometry(curve, 24, 0.06, 4, false), { color: '#3a3528' });
    const bulbs = 7;
    for (let k = 0; k < bulbs; k++) {
      const p = curve.getPointAt((k + 0.5) / bulbs);
      kit.add('black', cyl(0.13, 0.13, 0.32, 6), { p: [p.x + 0.12, p.y - 0.22, p.z], color: '#3a3528' });
      kit.add('glow', sphere(0.28, 8, 6), { p: [p.x + 0.12, p.y - 0.6, p.z], s: [1, 1.25, 1], color: '#ffd08a' });
      glows.push({ p: [p.x + 0.35, p.y - 0.6, p.z], size: 2.2, color: '#ffb257' });
    }
  }
  for (const z of zs) {
    kit.add('black', rbox(0.25, 0.9, 0.7, 0.08), { p: [-HX + 0.125, y + 0.15, z] });
    kit.add('black', sphere(0.22, 8, 6), { p: [x - 0.1, y + 0.05, z], s: [1.4, 1, 1] });
  }
}

// ---- framed prints -----------------------------------------------------------------------------

/**
 * A framed print hanging flat on a wall. Frame frame: local +z = into the room, z = 0 = the wall
 * surface. The frame's back is on the wall; mount and print step forward, never coplanar.
 */
function framedPrint(kit: Kit, at: V3, rotY: number, w: number, h: number, mat: string, frame: 'walnut' | 'oak') {
  const fw = 0.7; // frame width
  kit.within(at, rotY, () => {
    kit.add(frame, rbox(w, h, 0.7, 0.12, 2), { p: [0, 0, 0.35], proj: WOOD_UV, cast: true });
    kit.add('trim', box(w - 2 * fw, h - 2 * fw, 0.12), { p: [0, 0, 0.7], color: '#f6f0e4' });
    const m = Math.min(w, h) * 0.08;
    kit.add(mat, new THREE.PlaneGeometry(w - 2 * fw - 2 * m, h - 2 * fw - 2 * m), { p: [0, 0, 0.8] });
  });
}

export function buildPrints(kit: Kit) {
  // entry wall (+z): abstract city map and the "City Gold" coin print, both left of the door
  // casing (x < 9.1) and clear of the high wall shelf (x > -30.5)
  framedPrint(kit, [-14.5, F + 150 / 3.2, HZ], Math.PI, 22, 16.5, 'cityMap', 'walnut');
  framedPrint(kit, [3, F + 152 / 3.2, HZ], Math.PI, 10, 10, 'coinPrint', 'walnut');
  // right knee wall above the beanbag: two botanical prints
  framedPrint(kit, [HX, F + 78 / 3.2, BEANBAG.z - 6.5], -Math.PI / 2, 9.4, 12.5, 'printA', 'oak');
  framedPrint(kit, [HX, F + 82 / 3.2, BEANBAG.z + 6.5], -Math.PI / 2, 9.4, 12.5, 'printB', 'oak');
}
