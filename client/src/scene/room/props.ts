// Small decorative props built into the kit: plants, books, lamps, candles, plush toys.
// Every builder works in the current kit frame with its base at y = 0.

import * as THREE from 'three';
import { Kit, box, cyl, lathe, rbox, rng, sphere, type V3 } from './kit';

export interface GlowSpot {
  p: V3;
  size: number;
  color: string;
}

const GREENS = ['#3d6a2e', '#4a7a33', '#5b8a3a', '#6c9842', '#3a5c2a', '#7aa34c'];
const BOOK_COLORS = ['#c8952a', '#7c8b63', '#b5653f', '#efe3c8', '#34466a', '#c99a8a', '#6b4a33', '#a9b39a', '#8a3b2e', '#d9c39a'];

const UP = new THREE.Vector3(0, 1, 0);
const q = new THREE.Quaternion();
const e = new THREE.Euler();

/** Euler rotation turning +y to `dir`, then twisting around it. */
function aim(dir: THREE.Vector3, twist: number): V3 {
  q.setFromUnitVectors(UP, dir.clone().normalize());
  q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, twist));
  e.setFromQuaternion(q);
  return [e.x, e.y, e.z];
}

function tint(hex: string, r: () => number, amt = 0.12) {
  const c = new THREE.Color(hex);
  const k = 1 + (r() - 0.5) * amt * 2;
  return c.multiplyScalar(k);
}

/** A leaf (length 1, pointing +y) with a midrib fold and a gentle backward curl. */
export function leafGeometry(width = 0.45, heart = false) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  if (heart) {
    s.bezierCurveTo(width * 0.9, -0.1, width * 0.8, 0.6, 0, 1);
    s.bezierCurveTo(-width * 0.8, 0.6, -width * 0.9, -0.1, 0, 0);
  } else {
    s.quadraticCurveTo(width * 0.8, 0.35, 0, 1);
    s.quadraticCurveTo(-width * 0.8, 0.35, 0, 0);
  }
  const g = new THREE.ShapeGeometry(s, 5);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, Math.abs(x) * 0.35 - y * y * 0.22);
  }
  g.computeVertexNormals();
  return g;
}

/** Ceramic pot with soil; returns the soil height. */
export function pot(kit: Kit, r: number, h: number, color: string) {
  kit.add('ceramic', lathe([[0, 0], [r * 0.78, 0], [r * 0.86, h * 0.1], [r, h * 0.92], [r * 1.06, h], [r * 0.94, h], [r * 0.9, h * 0.94], [0, h * 0.94]], 20), {
    color,
    cast: false,
  });
  kit.add('matte', cyl(r * 0.88, r * 0.88, 0.05, 16), { p: [0, h * 0.9, 0], color: '#3b2a1c' });
  return h * 0.92;
}

/**
 * Leafy bush in a pot. `avoid(p)` (plant-local) marks space the leaves must stay out of (walls,
 * furniture next to it): a leaf that would reach in is turned to the other side or shortened.
 */
export function bushyPlant(
  kit: Kit,
  seed: number,
  size: number,
  potR: number,
  potH: number,
  potColor: string,
  leaves = 26,
  avoid?: (p: THREE.Vector3) => boolean,
) {
  const r = rng(seed);
  const top = pot(kit, potR, potH, potColor);
  const blocked = (base: THREE.Vector3, dir: THREE.Vector3, len: number) =>
    !!avoid && [0.5, 0.8, 1].some((t) => avoid(base.clone().addScaledVector(dir, len * t)));
  for (let i = 0; i < leaves; i++) {
    let az = r() * Math.PI * 2;
    const el = 0.35 + r() * 1.05;
    const dirAt = (a: number) => new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
    let dir = dirAt(az);
    let len = size * (0.5 + r() * 0.5);
    const off = size * 0.25 * r();
    let base = dir.clone().multiplyScalar(off).add(new THREE.Vector3(0, top, 0));
    if (blocked(base, dir, len)) {
      az += Math.PI;
      dir = dirAt(az);
      base = dir.clone().multiplyScalar(off).add(new THREE.Vector3(0, top, 0));
      while (len > size * 0.25 && blocked(base, dir, len)) len *= 0.8;
    }
    kit.add('leaf', leafGeometry(0.5), {
      s: len,
      r: aim(dir, r() * Math.PI * 2),
      p: [base.x, base.y, base.z],
      color: tint(GREENS[Math.floor(r() * GREENS.length)], r),
    });
  }
}

/**
 * Pot with vines spilling over the rim and hanging down (pothos). The pot stands on a ledge at
 * y = 0; `edge(az)` = distance from the pot centre to the ledge's edge in direction az (x = cos,
 * z = sin): vines run along the ledge top to its edge before they drop, or lie on it if it is far.
 */
export function trailingPlant(
  kit: Kit,
  seed: number,
  potR: number,
  potH: number,
  potColor: string,
  vines: { az: number; drop: number }[],
  edge: (az: number) => number,
) {
  const r = rng(seed);
  const top = pot(kit, potR, potH, potColor);
  // a small crown of leaves on top
  for (let i = 0; i < 10; i++) {
    const az = r() * Math.PI * 2;
    const el = 0.5 + r() * 0.8;
    const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    kit.add('leaf', leafGeometry(0.75, true), {
      s: potR * (0.9 + r() * 0.5),
      r: aim(dir, r() * 6.28),
      p: [dir.x * potR * 0.3, top, dir.z * potR * 0.3],
      color: tint(GREENS[Math.floor(r() * 4)], r),
    });
  }
  for (const v of vines) {
    const dx = Math.cos(v.az);
    const dz = Math.sin(v.az);
    const e = edge(v.az);
    // jitter sideways only, so the hanging part never swings back into the ledge
    const side = (k: number) => new THREE.Vector3(-dz * k, 0, dx * k);
    const at = (d: number, y: number) => new THREE.Vector3(dx * d, y, dz * d);
    const pts = [at(potR * 0.4, top + 0.3), at(potR * 1.1, top + 0.4), at(potR * 1.45, top * 0.45)];
    if (e < potR * 1.6 + v.drop) {
      // along the ledge top, over its edge, then down
      if (e > potR * 1.7) pts.push(at((potR * 1.45 + e) / 2, 0.2));
      pts.push(at(e + 0.15, 0.22));
      pts.push(at(e + 0.5, -v.drop * 0.3).add(side((r() - 0.5) * 0.6)));
      pts.push(at(e + 0.7, -v.drop * 0.65).add(side((r() - 0.5) * 1.2)));
      pts.push(at(e + 0.6, -v.drop).add(side((r() - 0.5) * 1.6)));
    } else {
      // the ledge is deep this way: the vine lies on it
      pts.push(at(potR * 1.6 + v.drop * 0.5, 0.18).add(side((r() - 0.5) * 1.2)));
      pts.push(at(potR * 1.6 + v.drop, 0.18).add(side((r() - 0.5) * 1.6)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    kit.add('leaf', new THREE.TubeGeometry(curve, 24, 0.07, 4, false), { color: '#4a5e2a' });
    const n = Math.max(4, Math.round(v.drop / 1.1));
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 0.5);
      const p = curve.getPointAt(t);
      const side = i % 2 ? 1 : -1;
      const sideDir = new THREE.Vector3(-dz * side, 0, dx * side);
      // leaves point outward / sideways and slightly down along the vine
      const dir = sideDir.multiplyScalar(0.8).add(new THREE.Vector3(dx * 0.6, -0.25 - r() * 0.4, dz * 0.6));
      // on the ledge top the leaves lie on it instead of dipping into it
      if (p.y < 1.2 && Math.hypot(p.x, p.z) < e + 0.8) dir.y = 0.12;
      kit.add('leaf', leafGeometry(0.8, true), {
        s: 0.8 + r() * 0.5 - t * 0.25,
        r: aim(dir, r() * 0.6 - 0.3 + (side > 0 ? 0 : Math.PI)),
        p: [p.x, p.y, p.z],
        color: tint(GREENS[Math.floor(r() * GREENS.length)], r),
      });
    }
  }
}

/** A row of standing books along local +x (first book's left side at x = 0). Returns the row length. */
export function books(kit: Kit, seed: number, count: number, maxH: number, depth: number, lean = true) {
  const r = rng(seed);
  let x = 0;
  for (let i = 0; i < count; i++) {
    const h = maxH * (0.72 + r() * 0.28);
    const t = maxH * (0.1 + r() * 0.12);
    const c = BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)];
    const last = lean && i === count - 1;
    const ang = last ? -0.32 : 0;
    const px = last ? x + t / 2 + Math.sin(-ang) * h * 0.5 : x + t / 2;
    kit.add('book', rbox(t, h, depth * (0.85 + r() * 0.15), Math.min(0.08, t * 0.2), 1), {
      p: [px, (h / 2) * Math.cos(ang) + (last ? (t / 2) * Math.sin(-ang) : 0), 0],
      r: [0, 0, ang],
      color: tint(c, r, 0.08),
    });
    // cream page edges on top
    if (!last) {
      kit.add('book', box(t * 0.8, 0.06, depth * 0.8), { p: [px, h + 0.01, 0], color: '#efe4cc' });
    }
    x += t + 0.02;
  }
  return x;
}

/** A small stack of books lying flat. Returns the stack height. */
export function bookStack(kit: Kit, seed: number, count: number, w: number, d: number) {
  const r = rng(seed);
  let y = 0;
  for (let i = 0; i < count; i++) {
    const t = 0.45 + r() * 0.35;
    const k = 0.85 + r() * 0.15;
    kit.add('book', rbox(w * k, t, d * k, 0.06, 1), {
      p: [(r() - 0.5) * 0.4, y + t / 2, (r() - 0.5) * 0.3],
      r: [0, (r() - 0.5) * 0.35, 0],
      color: tint(BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)], r, 0.08),
    });
    y += t;
  }
  return y;
}

/** Glass jar candle (lit). */
export function jarCandle(kit: Kit, glows: GlowSpot[], at: V3) {
  kit.within(at, 0, () => {
    kit.add('glass', cyl(1.05, 1.0, 2.8, 20, true), { p: [0, 1.4, 0] });
    kit.add('glass', cyl(0.97, 0.97, 0.12, 20), { p: [0, 0.06, 0] });
    kit.add('wax', cyl(0.95, 0.95, 1.5, 20), { p: [0, 0.87, 0] });
    kit.add('black', cyl(0.03, 0.03, 0.35, 4), { p: [0, 1.7, 0] });
    kit.add('glow', sphere(0.17, 8, 8), { p: [0, 2.0, 0], s: [1, 2.4, 1], color: '#ffd28c' });
  });
  glows.push({ p: [at[0], at[1] + 2.0, at[2]], size: 3.2, color: '#ffb35a' });
}

/** Little mushroom night lamp. */
export function mushroomLamp(kit: Kit, glows: GlowSpot[], at: V3) {
  kit.within(at, 0, () => {
    kit.add('ceramic', lathe([[0, 0], [0.8, 0], [0.7, 0.3], [0.45, 0.6], [0.42, 1.6], [0, 1.6]], 16), { color: '#efe4cf' });
    kit.add('glow', lathe([[0, 1.5], [1.35, 1.45], [1.45, 1.6], [1.2, 2.1], [0.7, 2.45], [0, 2.55]], 20), { color: '#ffb067' });
  });
  glows.push({ p: [at[0], at[1] + 2, at[2]], size: 5, color: '#ff9f4a' });
}

function starShape(R: number, r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

/** Puffy star (cushion or lamp). Lies in the XY plane, centred, thickness along z. */
export function starGeometry(R: number, depth: number, bevel: number) {
  const g = new THREE.ExtrudeGeometry(starShape(R, R * 0.48), {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.9,
    bevelSegments: 4,
    curveSegments: 2,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Glowing star lamp on a wooden foot. */
export function starLamp(kit: Kit, glows: GlowSpot[], at: V3, rotY: number) {
  kit.within(at, rotY, () => {
    kit.add('oak', rbox(3.2, 0.6, 1.6, 0.2), { p: [0, 0.3, 0], proj: { density: 1 / 20, grain: 'x' } });
    kit.add('glow', starGeometry(2.6, 0.5, 0.35), { p: [0, 3.2, 0], color: '#ffc477' });
  });
  glows.push({ p: [at[0], at[1] + 3.2, at[2]], size: 9, color: '#ffae55' });
}

/** Sitting plush fox, facing +z. Height ≈ 5.5 units. */
export function plushFox(kit: Kit) {
  const O = '#c8682a';
  const Wt = '#f1e6d4';
  const Dk = '#2a1d16';
  // body rests on its base (bottom at y ≈ 0), not sunk into what it sits on
  kit.add('plush', sphere(1.5, 16, 12), { p: [0, 1.6, 0], s: [1, 1.08, 0.9], color: O, cast: true });
  kit.add('plush', sphere(1.0, 14, 10), { p: [0, 1.6, 0.75], s: [0.9, 1.1, 0.6], color: Wt });
  kit.add('plush', sphere(1.25, 16, 12), { p: [0, 3.65, 0.15], s: [1.1, 0.95, 1], color: O, cast: true });
  kit.add('plush', sphere(0.75, 12, 10), { p: [0, 3.35, 0.9], s: [1.2, 0.75, 1], color: Wt });
  kit.add('plush', sphere(0.16, 8, 6), { p: [0, 3.45, 1.65], color: Dk });
  for (const s of [-1, 1]) {
    kit.add('plush', new THREE.ConeGeometry(0.5, 1.3, 10), { p: [s * 0.7, 4.85, 0.05], r: [0, 0, -s * 0.3], color: O });
    kit.add('plush', new THREE.ConeGeometry(0.22, 0.5, 8), { p: [s * 0.9, 5.35, 0.08], r: [0, 0, -s * 0.3], color: Dk });
    kit.add('plush', sphere(0.12, 8, 6), { p: [s * 0.45, 3.85, 1.12], color: Dk });
    kit.add('plush', sphere(0.45, 10, 8), { p: [s * 0.7, 0.35, 0.9], s: [1, 0.8, 1.4], color: Dk });
  }
  // tail curled around
  kit.add('plush', sphere(0.9, 14, 10), { p: [1.4, 0.65, 0.4], s: [0.8, 0.7, 1.8], r: [0, -0.5, 0], color: O });
  kit.add('plush', sphere(0.55, 10, 8), { p: [1.05, 0.6, 1.75], s: [0.9, 0.8, 1.2], r: [0, -0.5, 0], color: Wt });
}

/** Plush badger lying down, facing +z. Length ≈ 9 units. */
export function plushBadger(kit: Kit) {
  const G = '#8f8b84';
  const Wt = '#efebe3';
  const Dk = '#1f1d1b';
  kit.add('plush', sphere(2, 18, 12), { p: [0, 1.6, 0], s: [1, 0.8, 1.6], color: G, cast: true });
  kit.add('plush', sphere(1.45, 16, 12), { p: [0, 2.0, 3.4], s: [1, 0.9, 1.15], color: Wt });
  kit.add('plush', sphere(0.8, 12, 10), { p: [0, 1.7, 4.8], s: [0.75, 0.65, 1.1], color: Wt });
  kit.add('plush', sphere(0.2, 8, 6), { p: [0, 1.75, 5.85], color: Dk });
  for (const s of [-1, 1]) {
    // dark stripes over the eyes
    kit.add('plush', sphere(0.6, 12, 8), { p: [s * 0.7, 2.25, 3.95], s: [0.55, 0.75, 1.7], r: [0.25, 0, 0], color: Dk });
    kit.add('plush', sphere(0.35, 8, 6), { p: [s * 1.05, 3.05, 2.9], s: [1, 1, 0.6], color: Dk });
    kit.add('plush', sphere(0.6, 10, 8), { p: [s * 1.4, 0.45, 1.9], s: [0.9, 0.7, 1.2], color: Dk });
    kit.add('plush', sphere(0.6, 10, 8), { p: [s * 1.4, 0.45, -1.9], s: [0.9, 0.7, 1.2], color: Dk });
  }
  kit.add('plush', sphere(0.45, 8, 6), { p: [0, 1.4, -3.15], color: G });
}

/** Ceramic cup holding pencils, or a tiny succulent. */
export function pencilCup(kit: Kit, seed: number, color: string) {
  const r = rng(seed);
  kit.add('ceramic', lathe([[0, 0], [0.9, 0], [0.95, 2.4], [0.82, 2.4], [0.78, 0.15], [0, 0.15]], 16), { color });
  const cols = ['#e7b23a', '#3a6aa8', '#c4472f', '#4f8a4a', '#2b2b2b'];
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2;
    const tilt = 0.12 + r() * 0.18;
    const h = 3.6 + r() * 0.8;
    const ox = Math.cos(a) * 0.35;
    const oz = Math.sin(a) * 0.35;
    const rot: V3 = [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt];
    kit.add('matte', cyl(0.09, 0.09, h, 6), { p: [ox + Math.cos(a) * tilt * h * 0.5, h / 2 + 0.2, oz + Math.sin(a) * tilt * h * 0.5], r: rot, color: cols[i % cols.length] });
  }
}
