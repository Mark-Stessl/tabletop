// Soft, upholstered and draped shapes for the room (seat cushions, chair shells, blankets), plus
// small tools to rest them against each other: soft contact squash and baked contact shading.
// Everything returns plain BufferGeometry for the kit (kit.ts), which merges it per material.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, rng, type V3 } from './kit';

export type Vec2 = [number, number];

/** Smooth pseudo-random field (a few seeded sine waves), roughly in [-1, 1]. */
export function softNoise(seed: number, freq: number) {
  const r = rng(seed);
  const waves = Array.from({ length: 5 }, () => {
    const k = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize().multiplyScalar(freq * (0.6 + r() * 0.9));
    return { k, ph: r() * Math.PI * 2 };
  });
  return (x: number, y: number, z: number) => {
    let s = 0;
    for (const w of waves) s += Math.sin(w.k.x * x + w.k.y * y + w.k.z * z + w.ph);
    return s / 2.2;
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export { smooth as smoothstep };

/**
 * Closed outline of a rounded rectangle in the xz plane (x = width, z = depth, +z = front),
 * counter-clockwise seen from above, starting at the front centre. Separate front/back radii.
 */
export function roundedRect(w: number, d: number, rFront: number, rBack: number, n = 64): Vec2[] {
  const hw = w / 2;
  const hd = d / 2;
  // corner centres and radii, walking front-right -> back-right -> back-left -> front-left
  const corners: { c: Vec2; r: number; a0: number }[] = [
    { c: [hw - rFront, hd - rFront], r: rFront, a0: Math.PI / 2 },
    { c: [hw - rBack, -hd + rBack], r: rBack, a0: 0 },
    { c: [-hw + rBack, -hd + rBack], r: rBack, a0: -Math.PI / 2 },
    { c: [-hw + rFront, hd - rFront], r: rFront, a0: -Math.PI },
  ];
  // dense polyline, then resample by arc length
  const dense: Vec2[] = [[0, hd]];
  for (const k of corners) {
    for (let i = 0; i <= 12; i++) {
      const a = k.a0 - (i / 12) * (Math.PI / 2);
      dense.push([k.c[0] + Math.cos(a) * k.r, k.c[1] + Math.sin(a) * k.r]);
    }
  }
  dense.push([0, hd]);
  return resample(dense, n, true);
}

/** Resample a polyline to n points evenly spaced along its length (closed: last point dropped). */
export function resample(pts: Vec2[], n: number, closed: boolean): Vec2[] {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = acc[acc.length - 1];
  const out: Vec2[] = [];
  const count = closed ? n : n - 1;
  let j = 1;
  for (let i = 0; i < n; i++) {
    const s = (i / count) * L;
    while (j < acc.length - 1 && acc[j] < s) j++;
    const t = (s - acc[j - 1]) / Math.max(1e-9, acc[j] - acc[j - 1]);
    out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]);
  }
  return out;
}

/** Make a closed indexed mesh face outward (positive signed volume) and smooth its normals. */
export function orientOutward(g: THREE.BufferGeometry) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const idx = g.index!;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let vol = 0;
  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(pos, idx.getX(i));
    b.fromBufferAttribute(pos, idx.getX(i + 1));
    c.fromBufferAttribute(pos, idx.getX(i + 2));
    vol += a.dot(b.cross(c));
  }
  if (vol < 0) {
    for (let i = 0; i < idx.count; i += 3) {
      const t = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, t);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** Weld, then face outward with smooth normals; drops uv (the kit projects uvs). */
function weld(g: THREE.BufferGeometry) {
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  return orientOutward(mergeVertices(g, 1e-4));
}

/**
 * A soft slab (seat cushion, folded blanket, mattress topper) with any star-shaped outline in the
 * xz plane: rounded upholstered edges, a puffy crown and optional wrinkles. Centred on y = 0.
 */
export function softSlab(
  outline: Vec2[],
  h: number,
  o: { round?: number; puff?: number; under?: number; wrinkle?: number; seed?: number } = {},
) {
  const n = o.round ?? 4; // superellipse exponent: higher = crisper edge
  const puff = o.puff ?? 0.15;
  const under = o.under ?? 0.03;
  const noise = softNoise(o.seed ?? 1, 0.9);
  const rings = 14;
  const N = outline.length;
  const pos: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const phi = (i / rings) * Math.PI;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const rho = Math.pow(Math.abs(s), 2 / n);
    const yy = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    for (let j = 0; j < N; j++) {
      const [px, pz] = outline[j];
      const x = px * rho;
      const z = pz * rho;
      let y = (yy * h) / 2;
      const crown = 1 - rho * rho;
      if (c > 0) y += puff * h * crown * c;
      else y -= under * h * crown * -c;
      // wrinkles mostly on the top and the rolled edge
      if (o.wrinkle) y += o.wrinkle * noise(x, 0, z) * (c > -0.2 ? 1 : 0.3) * (1 - 0.6 * crown);
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < N; j++) {
      const a = i * N + j;
      const b = i * N + ((j + 1) % N);
      const c2 = (i + 1) * N + j;
      const d = (i + 1) * N + ((j + 1) % N);
      // outline is CCW seen from above (+y): this winding faces outward
      index.push(a, c2, b, b, c2, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  return weld(g);
}

/**
 * Upholstered band swept along an open path in the xz plane (a chair shell): rounded top edge,
 * rounded ends, height per path point. `path` points carry their outward normal.
 */
export function sweepBand(
  path: { p: Vec2; n: Vec2 }[],
  t: number,
  y0: number,
  top: (i: number, p: Vec2) => number,
  o: { capSteps?: number; profile?: number; bottomR?: number } = {},
) {
  const K = o.profile ?? 20;
  const rb = o.bottomR ?? 0.35;
  const capSteps = o.capSteps ?? 5;
  // rings: cap (start) + path + cap (end), each ring = centre, normal, half-width scale, top
  type Ring = { c: Vec2; n: Vec2; k: number; top: number };
  const ringsArr: Ring[] = [];
  const tangent = (i: number): Vec2 => {
    const a = path[Math.max(0, i - 1)].p;
    const b = path[Math.min(path.length - 1, i + 1)].p;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const capLen = t / 2;
  const t0 = tangent(0);
  const h0 = top(0, path[0].p);
  for (let s = capSteps; s >= 1; s--) {
    const a = (s / capSteps) * (Math.PI / 2);
    const c: Vec2 = [path[0].p[0] - t0[0] * capLen * Math.sin(a), path[0].p[1] - t0[1] * capLen * Math.sin(a)];
    ringsArr.push({ c, n: path[0].n, k: Math.max(0.02, Math.cos(a)), top: h0 });
  }
  path.forEach((q, i) => ringsArr.push({ c: q.p, n: q.n, k: 1, top: top(i, q.p) }));
  const last = path.length - 1;
  const t1 = tangent(last);
  const h1 = top(last, path[last].p);
  for (let s = 1; s <= capSteps; s++) {
    const a = (s / capSteps) * (Math.PI / 2);
    const c: Vec2 = [path[last].p[0] + t1[0] * capLen * Math.sin(a), path[last].p[1] + t1[1] * capLen * Math.sin(a)];
    ringsArr.push({ c, n: path[last].n, k: Math.max(0.02, Math.cos(a)), top: h1 });
  }

  // profile loop in (u, v): rounded rect from y0 to top, half-width a; full round on top
  const profile = (a: number, topY: number): Vec2[] => {
    const rt = a;
    const rbb = Math.min(rb, a);
    const pts: Vec2[] = [];
    const q = Math.floor(K / 4);
    // outer side going up (u = +a), top arc, inner side down, bottom arc
    for (let i = 0; i < q; i++) pts.push([a, y0 + rbb + ((topY - rt - (y0 + rbb)) * i) / q]);
    for (let i = 0; i < q; i++) {
      const ang = (i / q) * Math.PI;
      pts.push([Math.cos(ang) * rt, topY - rt + Math.sin(ang) * rt]);
    }
    for (let i = 0; i < q; i++) pts.push([-a, topY - rt - ((topY - rt - (y0 + rbb)) * i) / q]);
    for (let i = 0; i < q; i++) {
      const ang = Math.PI + (i / q) * Math.PI;
      pts.push([Math.cos(ang) * a, y0 + rbb + Math.sin(ang) * rbb]);
    }
    return pts;
  };
  const P = profile(1, 10).length;
  const pos: number[] = [];
  const uvs: number[] = []; // u (signed offset), v (height) for shading
  for (const r of ringsArr) {
    const a = (t / 2) * r.k;
    for (const [u, v] of profile(a, r.top)) {
      pos.push(r.c[0] + r.n[0] * u, v, r.c[1] + r.n[1] * u);
      uvs.push(u, v);
    }
  }
  const index: number[] = [];
  for (let i = 0; i < ringsArr.length - 1; i++)
    for (let j = 0; j < P; j++) {
      const a = i * P + j;
      const b = i * P + ((j + 1) % P);
      const c = (i + 1) * P + j;
      const d = (i + 1) * P + ((j + 1) % P);
      index.push(a, b, c, b, d, c);
    }
  // close both ends with fans (the end rings are almost flat)
  const fan = (ring: number, flip: boolean) => {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let j = 0; j < P; j++) {
      cx += pos[(ring * P + j) * 3];
      cy += pos[(ring * P + j) * 3 + 1];
      cz += pos[(ring * P + j) * 3 + 2];
    }
    const ci = pos.length / 3;
    pos.push(cx / P, cy / P, cz / P);
    uvs.push(0, cy / P);
    for (let j = 0; j < P; j++) {
      const a = ring * P + j;
      const b = ring * P + ((j + 1) % P);
      if (flip) index.push(ci, b, a);
      else index.push(ci, a, b);
    }
  };
  fan(0, false);
  fan(ringsArr.length - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return orientOutward(g);
}

/**
 * A thick, closed sheet (blanket, throw, folded flap) from a mapping of the unit square:
 * `map(a, b, side)` gives the point on the bottom (side 0) or top (side 1) surface.
 */
export function thickSheet(nu: number, nv: number, map: (a: number, b: number, side: 0 | 1) => THREE.Vector3) {
  const pos: number[] = [];
  const id = (i: number, j: number, s: number) => s * (nu + 1) * (nv + 1) + j * (nu + 1) + i;
  for (const s of [0, 1] as const)
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const p = map(i / nu, j / nv, s);
        pos.push(p.x, p.y, p.z);
      }
  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, a, c, d);
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      // top faces +y when a -> +x and b -> +z map roughly to x and z
      quad(id(i, j, 1), id(i, j + 1, 1), id(i + 1, j + 1, 1), id(i + 1, j, 1));
      quad(id(i, j, 0), id(i + 1, j, 0), id(i + 1, j + 1, 0), id(i, j + 1, 0));
    }
  for (let i = 0; i < nu; i++) {
    quad(id(i, 0, 0), id(i, 0, 1), id(i + 1, 0, 1), id(i + 1, 0, 0));
    quad(id(i, nv, 0), id(i + 1, nv, 0), id(i + 1, nv, 1), id(i, nv, 1));
  }
  for (let j = 0; j < nv; j++) {
    quad(id(0, j, 0), id(0, j + 1, 0), id(0, j + 1, 1), id(0, j, 1));
    quad(id(nu, j, 0), id(nu, j, 1), id(nu, j + 1, 1), id(nu, j + 1, 0));
  }
  // UVs follow the sheet itself (arc length over its top face, in scene units): a planar projection
  // jumps axis where the cloth bends over an edge and smears the texture into streaks there
  const P = (i: number, j: number) => {
    const k = id(i, j, 1) * 3;
    return new THREE.Vector3(pos[k], pos[k + 1], pos[k + 2]);
  };
  const uv = new Float32Array(pos.length / 3 * 2);
  for (let j = 0; j <= nv; j++) {
    let acc = 0;
    for (let i = 0; i <= nu; i++) {
      if (i > 0) acc += P(i, j).distanceTo(P(i - 1, j));
      for (const s of [0, 1]) uv[id(i, j, s) * 2] = acc;
    }
  }
  for (let i = 0; i <= nu; i++) {
    let acc = 0;
    for (let j = 0; j <= nv; j++) {
      if (j > 0) acc += P(i, j).distanceTo(P(i, j - 1));
      for (const s of [0, 1]) uv[id(i, j, s) * 2 + 1] = acc;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  return orientOutward(g);
}

/**
 * Softly keep a soft shape on the positive side of the plane n·p = off: points closer than `s`
 * are eased towards the plane and never cross it, so the shape looks pressed flat where it rests.
 */
export function squash(g: THREE.BufferGeometry, n: THREE.Vector3, off: number, s: number) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const d = v.dot(n) - off;
    if (d >= s) continue;
    const nd = s * Math.exp(d / s - 1);
    v.addScaledVector(n, nd - d);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Bake a per-vertex shade (1 = unshaded) into the colour attribute; multiplies existing shade. */
export function shade(g: THREE.BufferGeometry, f: (p: THREE.Vector3, i: number) => number) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  let col = g.attributes.color as THREE.BufferAttribute | undefined;
  if (!col) {
    col = new THREE.BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3);
    g.setAttribute('color', col);
  }
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = Math.max(0, Math.min(1, f(v, i)));
    // contact shade is slightly warm, like light bouncing in fabric
    col.setXYZ(i, col.getX(i) * Math.pow(k, 0.8), col.getY(i) * k, col.getZ(i) * Math.pow(k, 1.25));
  }
  return g;
}

/** Ambient-occlusion style darkening: 1 - strength at distance 0, fading over `range`. */
export const occl = (dist: number, range: number, strength: number) => 1 - strength * Math.exp(-Math.max(0, dist) / range);

/** Push vertices along their normals by a smooth noise field (fabric wrinkles). */
export function wrinkle(g: THREE.BufferGeometry, amp: number, freq: number, seed: number) {
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const f = softNoise(seed, freq);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = amp * f(x, y, z);
    pos.setXYZ(i, x + nor.getX(i) * k, y + nor.getY(i) * k, z + nor.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Soft contact shadow decal (a dark blurred blob): flat on a surface at `p`, size sx x sz, lying
 * in the xz plane unless rotated by `r`. Uses the 'contact' material (polygon offset, no depth write).
 */
export function contactBlob(kit: Kit, p: V3, sx: number, sz: number, r: V3 = [0, 0, 0]) {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  g.scale(sx, 1, sz);
  kit.add('contact', g, { p, r });
}
