// The single bed: oak frame, mattress, pillows propped against the headboard, a quilted blanket
// draped over the mattress with a turned-down sheet, a knitted throw over the side and a plush
// badger. Soft parts are shaped to rest on each other (squash + contact shading), never through.

import * as THREE from 'three';
import { Kit, box, cyl, pillow, rbox } from './kit';
import { plushBadger } from './props';
import { contactBlob, occl, shade, smoothstep, softNoise, squash, thickSheet, wrinkle } from './soft';

const OAK_UV = { density: 1 / 24, grain: 'x' as const };
const OAK_UV_Y = { density: 1 / 24, grain: 'y' as const };
const OAK_UV_Z = { density: 1 / 24, grain: 'z' as const };

/** Single bed, head at -z, room side at +x, wall side at -x; base on the floor (y = 0). */
export function buildBed(kit: Kit, BW: number, BL: number) {
  const hz = -BL / 2;
  const fz = BL / 2;

  // ---- frame ----
  const railTop = 11.6;
  for (const sx of [-1, 1])
    for (const z of [hz + 1, fz - 1]) kit.add('oak', rbox(1.8, 6.5, 1.8, 0.25), { p: [sx * (BW / 2 - 0.9), 3.25, z], proj: OAK_UV_Y });
  // rails, head- and footboard stop a hair inside the legs' outer faces (no shared side planes)
  for (const sx of [-1, 1])
    kit.add('oak', rbox(1.1, railTop - 6, BL - 1, 0.25), { p: [sx * (BW / 2 - 0.6), (railTop + 6) / 2, 0], proj: OAK_UV_Z });
  // slatted deck the mattress lies on (between the rails)
  kit.add('oak', box(BW - 2.4, 0.4, BL - 3.2), { p: [0, railTop - 0.2, 0], proj: OAK_UV_Z, color: '#cdb291' });
  // headboard with a rounded top
  const headFace = hz + 1.6;
  kit.add('oak', rbox(BW - 0.2, 27, 1.6, 0.6), { p: [0, 16.5, hz + 0.8], proj: OAK_UV, cast: true });
  kit.add('oak', cyl(0.9, 0.9, BW, 16), { p: [0, 30, hz + 0.8], r: [0, 0, Math.PI / 2], proj: OAK_UV });
  // footboard
  const footFace = fz - 1.4;
  kit.add('oak', rbox(BW - 0.2, 15, 1.4, 0.5), { p: [0, 8.5, fz - 0.7], proj: OAK_UV });
  kit.add('oak', cyl(0.8, 0.8, BW, 16), { p: [0, 16, fz - 0.7], r: [0, 0, Math.PI / 2], proj: OAK_UV });

  // ---- mattress (sits on the rails, a little gap to head- and footboard) ----
  const T = railTop + 6.4; // mattress top
  const mW = BW / 2 - 1.1; // half width
  const R = 1.6; // edge radius
  const zH = headFace + 0.3;
  const zF = footFace - 1.5;
  kit.add('cream', rbox(2 * mW, T - railTop, zF - zH, R, 4), { p: [0, (T + railTop) / 2, (zH + zF) / 2], uv: [3, 6] });

  // Draping: (u, v) are "unrolled" coordinates on the mattress (u across from the centre line,
  // v = z along the bed). Cloth at distance `off` from the mattress follows its rounded top edge
  // and falls straight down beyond it; at the foot corner it wraps radially, like a tablecloth.
  const a = mW - R;
  const b = zF - R;
  // `base` = offset of the sheet's underside, `t` = height above it (0 for the underside itself)
  const drape = (u: number, v: number, base: number, t: number, fold = 0) => {
    const off = base + t;
    const eu = Math.max(0, Math.abs(u) - a);
    const ev = Math.max(0, v - b);
    const e = Math.hypot(eu, ev);
    const x0 = Math.max(-a, Math.min(a, u));
    const z0 = Math.min(v, b);
    if (e < 1e-6) return new THREE.Vector3(x0, T + off, z0);
    const dx = (Math.sign(u) * eu) / e;
    const dz = ev / e;
    const Rr = R + off;
    const arc = (Math.PI / 2) * Rr;
    let h: number;
    let y: number;
    if (e <= arc) {
      const phi = e / Rr;
      h = Rr * Math.sin(phi);
      y = T - R + Rr * Math.cos(phi);
    } else {
      h = Rr;
      y = T - R - (e - arc);
    }
    // everything below depends on (u, v) only, so stacked layers and both faces of one sheet get
    // the same push and never cross
    const hang = Math.max(0, e - 3);
    // hanging folds grow towards the hem (sides only: the foot is tucked behind the footboard)
    h += 0.03 * hang + fold * smoothstep(0, 4, hang) * dx * dx * (u > 0 ? 1 : 0.15);
    // clear the bed rail on the room side
    if (dx > 0) {
      const yRef = T - R - Math.max(0, e - (Math.PI / 2) * (R + 0.3));
      h += (BW / 2 + 0.12 - (a + R)) * smoothstep(railTop + 1.6, railTop + 0.3, yRef) * dx;
    }
    return new THREE.Vector3(x0 + dx * h, y, z0 + dz * h);
  };
  const arcAt = (off: number) => (Math.PI / 2) * (R + off);

  // ---- quilted blanket ----
  const tb = 0.95;
  const lift = softNoise(11, 0.18);
  const quiltPuff = softNoise(12, 0.55);
  const v0 = hz + 16.6; // head end of the blanket
  const vEnd = b + arcAt(0.5) + 2.2; // tucked down in front of the footboard
  const uMin = -(a + arcAt(0.5) + 1.6); // wall side: just over the edge (the wall is close)
  const uMax = a + arcAt(0.5) + 3.2; // room side: hangs to just above the rail
  const edgeK = (u: number, v: number, u0: number, u1: number, w0: number, w1: number) =>
    0.45 + 0.55 * smoothstep(0, 1.3, Math.min(u - u0, u1 - u, v - w0, w1 - v));
  /** offset of the blanket's top surface from the mattress at (u, v) */
  const blanketBase = (u: number, v: number) => 0.08 + 0.2 * (0.5 + 0.5 * lift(u, 0, v));
  // towards the foot the side hangs get shorter, so the corner stays tucked above the rails
  const corner = (v: number) => smoothstep(b - 3, b + 1, v);
  const uLo = (v: number) => uMin + corner(v) * (-uMin - a - 1);
  const uHi = (v: number) => uMax - corner(v) * (uMax - a - 1.5);
  const blanketUV = (i: number, j: number) => {
    const v = v0 + (vEnd - v0) * j;
    return [uLo(v) + (uHi(v) - uLo(v)) * i, v] as const;
  };
  const blanketTop = (u: number, v: number) => {
    const vc = Math.max(v0, Math.min(vEnd, v));
    const uc = Math.max(uLo(vc), Math.min(uHi(vc), u));
    return blanketBase(uc, vc) + tb * edgeK(uc, vc, uLo(vc), uHi(vc), v0, vEnd) + 0.1 * (0.5 + 0.5 * quiltPuff(uc, 0, vc));
  };
  // throw footprint (unrolled), used for contact shading on the blanket
  const TH = { u0: 1.2, v0: 19.6, rot: 0.05, a0: -11, a1: a + arcAt(1.4) + 7, b0: -6.4, b1: 6.4 };
  const toThrow = (u: number, v: number) => {
    const du = u - TH.u0;
    const dv = v - TH.v0;
    const c = Math.cos(TH.rot);
    const s = Math.sin(TH.rot);
    return [du * c + dv * s, -du * s + dv * c] as const;
  };
  const badger = { u: 2.6, v: hz + 25, rot: 0.7 };
  /** outward-only hanging folds of the blanket (the layers on top follow them) */
  const blanketFold = (v: number) => 0.4 * (0.5 + 0.5 * Math.sin(v * 0.75 + 1.3));

  const blanket = thickSheet(64, 60, (i, j, side) => {
    const [u, v] = blanketUV(i, j);
    const base = blanketBase(u, v);
    return drape(u, v, base, side ? blanketTop(u, v) - base : 0, blanketFold(v));
  });
  shade(blanket, (_, k) => {
    // shade from the unrolled position of this vertex (same grid order as above)
    const per = 65 * 61;
    const side = k >= per ? 1 : 0;
    const kk = k % per;
    const [u, v] = blanketUV((kk % 65) / 64, Math.floor(kk / 65) / 60);
    if (!side) return 0.8;
    // under the plush badger
    const du = u - badger.u;
    const dv = v - badger.v;
    const c = Math.cos(badger.rot);
    const s = Math.sin(badger.rot);
    const lx = du * c - dv * s;
    const lz = du * s + dv * c;
    const q = Math.hypot(lx / 2.1, (lz - 1.3) / 4.6);
    let k2 = occl((q - 1) * 2.2, 1.1, 0.5);
    // along the throw's edges
    const [ta, tb2] = toThrow(u, v);
    const outA = Math.max(TH.a0 - ta, ta - TH.a1, 0);
    const outB = Math.max(TH.b0 - tb2, tb2 - TH.b1, 0);
    if (outA > 0 || outB > 0) k2 *= occl(Math.hypot(outA, outB), 0.7, 0.35);
    // turned-down sheet sits on the first few units
    k2 *= occl(v - (v0 + 4.6), 0.6, 0.3 * (v > v0 + 4.6 ? 1 : 0));
    return k2;
  });
  kit.add('quilt', blanket, { proj: { density: 0.09 } });

  // turned-down cream top sheet over the blanket's head end
  const fu0 = -(a + 1);
  const fold = thickSheet(64, 8, (i, j, side) => {
    const u = fu0 + (uMax - fu0) * i;
    const v = v0 + 4.6 * j;
    const base = blanketTop(u, v) + 0.06;
    const t = 0.5 * edgeK(u, v, fu0, uMax, v0, v0 + 4.6);
    return drape(u, v, base, side ? t : 0, blanketFold(v));
  });
  kit.add('cream', fold, { proj: { density: 0.3 }, color: '#fbf5ea' });

  // ---- knitted throw: across the foot end, falling over the room side past the rail ----
  const knitLump = softNoise(21, 0.7);
  const throwG = thickSheet(70, 26, (i, j, side) => {
    const ta = TH.a0 + (TH.a1 - TH.a0) * i;
    const tb2 = TH.b0 + (TH.b1 - TH.b0) * j;
    const c = Math.cos(TH.rot);
    const s = Math.sin(TH.rot);
    const u = TH.u0 + ta * c - tb2 * s;
    const v = TH.v0 + ta * s + tb2 * c;
    const base = blanketTop(u, v) + 0.05 + 0.12 * (0.5 + 0.5 * knitLump(u, 0, v));
    const t = 0.75 * edgeK(ta, tb2, TH.a0, TH.a1, TH.b0, TH.b1);
    return drape(u, v, base, side ? t : 0, blanketFold(v) + 0.2 + 0.7 * (0.5 + 0.5 * Math.sin(tb2 * 0.9 + 0.4)));
  });
  shade(throwG, (p) => occl(p.y - 13, 3, 0.25));
  kit.add('knit', throwG, { proj: { density: 0.16 } });

  // ---- pillows: two cream ones leaning on the headboard, cushions leaning on them ----
  const flatY = new THREE.Vector3(0, 1, 0);
  const flatZ = new THREE.Vector3(0, 0, 1);
  /** Rotate, then move until the shape rests on the mattress and presses on plane n·p = off. */
  const rest = (g: THREE.BufferGeometry, rot: THREE.Euler, x: number, n: THREE.Vector3, off: number, press: number) => {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(rot));
    g.translate(x, 0, 0);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    let minY = Infinity;
    for (let i = 0; i < pos.count; i++) minY = Math.min(minY, pos.getY(i));
    const ty = T - 0.25 - minY;
    let minN = Infinity;
    for (let i = 0; i < pos.count; i++) minN = Math.min(minN, v.fromBufferAttribute(pos, i).dot(n));
    // solve n·(0, ty, tz) so the shape reaches `press` past the plane
    const tz = (off - press - minN - n.y * ty) / n.z;
    g.translate(0, ty, tz);
    squash(g, flatY, T + 0.02, 0.5);
    squash(g, n, off + 0.02, 0.5);
    return g;
  };

  const lean = 0.95;
  const pillows: THREE.BufferGeometry[] = [];
  for (const [i, sx] of [-1, 1].entries()) {
    const g = wrinkle(pillow(13.4, 4.2, 9.6, 0.5, 12), 0.1, 0.6, 5 + i);
    rest(g, new THREE.Euler(lean + i * 0.04, sx * 0.04, -sx * 0.02), sx * 6.6, flatZ, headFace, 0.3);
    // where the two pillows meet in the middle they squash each other
    squash(g, new THREE.Vector3(sx, 0, 0), 0.03, 0.7);
    shade(g, (p) => occl(p.y - T, 0.9, 0.4) * occl(p.z - headFace, 1.0, 0.35) * occl(Math.abs(p.x), 0.8, 0.3));
    kit.add('cream', g, { uv: 0.3, cast: true });
    pillows.push(g);
    // contact shadows: on the mattress in front of the pillow, and on the headboard behind it
    const pos = g.attributes.position as THREE.BufferAttribute;
    let front = -Infinity;
    let topY = -Infinity;
    for (let k = 0; k < pos.count; k++) {
      if (pos.getY(k) < T + 0.4) front = Math.max(front, pos.getZ(k));
      if (pos.getZ(k) < headFace + 0.4) topY = Math.max(topY, pos.getY(k));
    }
    contactBlob(kit, [sx * 6.6, T + 0.03, front - 1.2], 13.5, 3.2);
    contactBlob(kit, [sx * 6.6, topY - 1.4, headFace + 0.03], 13, 4, [Math.PI / 2, 0, 0]);
  }

  const cushions: [string, number, number, number, number][] = [
    // material, x, size, lean, uv
    ['gingham', -4.9, 8.6, 1.18, 0.12],
    ['mustard', 4.9, 9, 1.12, 0.35],
  ];
  for (const [mat, x, size, ang, uvs] of cushions) {
    const behind = pillows[x < 0 ? 0 : 1];
    // the pillow's front, seen along this cushion's lean direction
    const n = new THREE.Vector3(0, Math.cos(lean), Math.sin(lean));
    const pos = behind.attributes.position as THREE.BufferAttribute;
    let maxN = -Infinity;
    const v = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      if (Math.abs(v.x - x) < size / 2) maxN = Math.max(maxN, v.dot(n));
    }
    const g = wrinkle(pillow(size, 2.8, size, 0.5, 12), 0.08, 0.8, mat.length);
    rest(g, new THREE.Euler(ang, x < 0 ? -0.1 : 0.12, x < 0 ? -0.08 : 0.1), x, n, maxN - 0.15, 0.25);
    shade(g, (p) => occl(p.y - T, 0.8, 0.35) * occl(p.dot(n) - maxN, 0.9, 0.35));
    kit.add(mat, g, { uv: uvs, cast: true });
    const cp = g.attributes.position as THREE.BufferAttribute;
    let front = -Infinity;
    for (let k = 0; k < cp.count; k++) if (cp.getY(k) < T + 0.4) front = Math.max(front, cp.getZ(k));
    contactBlob(kit, [x, T + 0.04, front - 1], size, 2.6);
  }

  // ---- plush badger, sunk a little into the quilt ----
  const by = T + blanketTop(badger.u, badger.v) - 0.15;
  kit.within([badger.u, by, badger.v], badger.rot, () => plushBadger(kit));

  // soft shadow on the floor under the bed, darker along the visible room side and foot
  contactBlob(kit, [0, 0.04, 0], BW + 2, BL + 2);
  for (let z = hz + 3; z <= fz - 2; z += 4) contactBlob(kit, [BW / 2 - 1.2, 0.04, z], 7, 7);
  for (let x = -BW / 2 + 3; x <= BW / 2 - 2; x += 4) contactBlob(kit, [x, 0.04, fz - 1.2], 7, 7);
}
