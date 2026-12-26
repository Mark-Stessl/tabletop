// Low-poly modelling kit: big deliberate planes, one flat colour per face.
import * as T from 'three';
const { sin, cos, PI, hypot, max, min, abs, sign } = Math;
export const V = (a) => new T.Vector3(...a);
export const mix = (a, b, t) => a + (b - a) * t;
export const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const turn = (at, rot = [0, 0, 0], s = 1) =>
  new T.Matrix4().compose(V(at), new T.Quaternion().setFromEuler(new T.Euler(...rot)), Array.isArray(s) ? V(s) : new T.Vector3(s, s, s));
// a frame whose Y runs along `y` and whose Z leans towards `z`
export function frame(at, y, z) {
  const Y = V(y).normalize(), Z = V(z);
  Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  return new T.Matrix4().makeBasis(new T.Vector3().crossVectors(Y, Z), Y, Z).setPosition(...at);
}
// horizontal cross section, starting at the front; `p` below 1 makes it squarer
export function oval(y, rx, rz, { n = 12, cz = 0, cx = 0, p = 0.82, a0 = 0 } = {}) {
  return Array.from({ length: n }, (_, k) => {
    const a = ((k + a0) / n) * PI * 2, s = sin(a), c = cos(a);
    return [cx + sign(s) * abs(s) ** p * rx, y, cz + sign(c) * abs(c) ** p * rz];
  });
}
export const grow = (ring, t, dy = 0) => {
  const c = [0, 1, 2].map((i) => ring.reduce((s, p) => s + p[i], 0) / ring.length);
  return ring.map((p) => {
    const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], l = hypot(...d) || 1;
    return [p[0] + (d[0] / l) * t, p[1] + (d[1] / l) * t + dy, p[2] + (d[2] / l) * t];
  });
};

export class Poly {
  constructor() { this.faces = []; this.stack = [new T.Matrix4()]; this.seed = 11; this.part = 'body'; this.grips = {}; }
  // everything built inside `fn` belongs to a part the game can move on its own
  as(part, fn) { const before = this.part; this.part = part; fn(this); this.part = before; return this; }
  // the place in the fist this part turns about
  hold(m) { this.grips[this.part] = new T.Vector3().setFromMatrixPosition(m).toArray(); return m; }
  within(m, fn) {
    this.stack.push(this.stack.at(-1).clone().multiply(m)); fn(this); this.stack.pop(); return this;
  }
  rnd() { return (this.seed = (this.seed * 48271) % 2147483647) / 2147483647; }
  emit(tris, { mat = 'matte', two = false, vary = 0.055, turnOut = true } = {}) {
    const m = this.stack.at(-1);
    const list = tris.map(([a, b, c, color]) => [V(a), V(b), V(c), color]);
    if (turnOut) {
      const mid = new T.Vector3(); let n = 0, vol = 0;
      for (const t of list) for (let i = 0; i < 3; i++) { mid.add(t[i]); n++; }
      mid.divideScalar(n || 1);
      const x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3();
      for (const [a, b, c] of list) vol += x.subVectors(a, mid).dot(y.subVectors(b, mid).cross(z.subVectors(c, mid)));
      if (vol < 0) for (const t of list) [t[1], t[2]] = [t[2], t[1]];
    }
    const flip = m.determinant() < 0;
    for (let [a, b, c, color] of list) {
      if (flip) [b, c] = [c, b];
      const p = [a, b, c].map((v) => v.clone().applyMatrix4(m));
      const area = new T.Vector3().subVectors(p[1], p[0]).cross(new T.Vector3().subVectors(p[2], p[0]));
      if (area.length() < 1e-8) continue;
      const k = 1 + (this.rnd() - 0.5) * 2 * vary, col = new T.Color(color).multiplyScalar(k);
      this.faces.push({ p, n: area.normalize(), col, mat, part: this.part });
      if (two) this.faces.push({ p: [p[0], p[2], p[1]], n: area.clone().negate(), col: new T.Color(two === true ? color : two).multiplyScalar(k * 0.8), mat, part: this.part });
    }
    return this;
  }
  // skin over a stack of rings with equal point counts; colour may depend on (ring, side)
  loft(rings, color, { capA = true, capB = true, open = false, ...o } = {}) {
    const tris = [], paint = typeof color === 'function' ? color : () => color;
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i], b = rings[i + 1], n = a.length;
      for (let k = 0; k < n - (open ? 1 : 0); k++) {
        const q = (k + 1) % n, c = paint(i, k);
        if (!c) continue;
        // the shorter diagonal gives calmer planes
        const d1 = hypot(a[k][0] - b[q][0], a[k][1] - b[q][1], a[k][2] - b[q][2]), d2 = hypot(a[q][0] - b[k][0], a[q][1] - b[k][1], a[q][2] - b[k][2]);
        if (d1 <= d2) tris.push([a[k], a[q], b[q], c], [a[k], b[q], b[k], c]);
        else tris.push([a[k], a[q], b[k], c], [a[q], b[q], b[k], c]);
      }
    }
    if (!open) for (const [on, r, i, rev] of [[capA, rings[0], 0, true], [capB, rings.at(-1), rings.length - 2, false]]) {
      if (!on) continue;
      const c = [0, 1, 2].map((j) => r.reduce((s, p) => s + p[j], 0) / r.length), col = typeof on === 'string' ? on : paint(i, 0);
      for (let k = 0; k < r.length; k++) { const q = (k + 1) % r.length; tris.push(rev ? [c, r[q], r[k], col] : [c, r[k], r[q], col]); }
    }
    return this.emit(tris, { turnOut: !open, ...o });
  }
  // limbs, horns, shafts: a polygon swept along points. radii: number or [side, fore]
  tube(points, radii, color, { n = 6, phase = 0.5, ref = [0, 0, 1], ...o } = {}) {
    const P = points.map(V), R = V(ref);
    const rings = P.map((c, i) => {
      const t = new T.Vector3().subVectors(P[min(i + 1, P.length - 1)], P[max(i - 1, 0)]).normalize();
      const v = R.clone().addScaledVector(t, -R.dot(t));
      if (v.lengthSq() < 1e-4) v.set(1, 0, 0).addScaledVector(t, -t.x);
      v.normalize();
      const u = new T.Vector3().crossVectors(t, v), r = radii[min(i, radii.length - 1)], [ru, rv] = Array.isArray(r) ? r : [r, r];
      return Array.from({ length: n }, (_, k) => {
        const a = ((k + phase) / n) * PI * 2;
        return c.clone().addScaledVector(v, cos(a) * rv).addScaledVector(u, sin(a) * ru).toArray();
      });
    });
    this.loft(rings, color, o);
    return rings;
  }
  spike(from, to, r, color, o = {}) { this.tube([from, to], [r, r * 0.06], color, { n: 4, ...o }); return this; }
  orb(c, r, color, { n = 7, rows = 4, a0 = 0, ...o } = {}) {
    const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r];
    const rings = Array.from({ length: rows + 1 }, (_, i) => {
      const a = mix(-PI / 2, PI / 2, mix(0.06, 0.94, i / rows));
      return oval(c[1] + sin(a) * ry, cos(a) * rx, cos(a) * rz, { n, cx: c[0], cz: c[2], p: 1, a0: a0 + (i % 2) * 0.5 });
    });
    return this.loft(rings, color, o);
  }
  // chamfered block; `top` scales the upper end
  block(c, h, color, { rot, bevel = 0.22, top = [1, 1], ...o } = {}) {
    const s = min(...h) * bevel;
    const ring = (y, ins, kx, kz) => {
      const x = (h[0] - ins) * kx, z = (h[2] - ins) * kz, b = min(s * 1.2, x * 0.6, z * 0.6);
      return [[-x + b, y, z], [x - b, y, z], [x, y, z - b], [x, y, -z + b], [x - b, y, -z], [-x + b, y, -z], [-x, y, -z + b], [-x, y, z - b]];
    };
    return this.within(turn(c, rot), () => this.loft([ring(-h[1], s, 1, 1), ring(-h[1] + s, 0, 1, 1), ring(h[1] - s, 0, ...top), ring(h[1], s, ...top)], color, o));
  }
  // a flat outline with thickness: shields, blades, leaves, badges. Drawn in XY, front towards +Z
  plate(points, depth, color, { edge = color, inset = 0, dome = 0, back = edge, ...o } = {}) {
    const n = points.length, cx = points.reduce((s, p) => s + p[0], 0) / n, cy = points.reduce((s, p) => s + p[1], 0) / n;
    const inner = points.map(([x, y]) => [mix(x, cx, inset), mix(y, cy, inset)]);
    const idx = T.ShapeUtils.triangulateShape(points.map((p) => new T.Vector2(...p)), []);
    const z = depth / 2, tris = [];
    const bow = ([x, y]) => dome * (1 - min(1, hypot(x - cx, y - cy) / 0.3) ** 2);
    if (dome) for (let k = 0; k < n; k++) { const q = (k + 1) % n; tris.push([[cx, cy, z + dome], [...inner[k], z], [...inner[q], z], color]); }
    else for (const [a, b, c] of idx) tris.push([[...inner[a], z], [...inner[b], z], [...inner[c], z], color]);
    for (const [a, b, c] of idx) tris.push([[...points[a], -z], [...points[c], -z], [...points[b], -z], back]);
    const area = points.reduce((s, p, i) => { const q = points[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    for (let k = 0; k < n; k++) {
      const q = (k + 1) % n, a = [...points[k], -z], b = [...points[q], -z], c = [...inner[q], z], d = [...inner[k], z];
      tris.push([a, b, c, edge], [a, c, d, edge]);
    }
    if (area < 0) { let m = tris.length - 2 * n - idx.length; if (dome) for (let i = 0; i < m; i++) [tris[i][1], tris[i][2]] = [tris[i][2], tris[i][1]]; for (let i = tris.length - 2 * n; i < tris.length; i++) [tris[i][1], tris[i][2]] = [tris[i][2], tris[i][1]]; }
    return this.emit(tris, { turnOut: false, ...o });
  }
  // a ruff of pointed tufts around the Y axis
  fur(y, h, rx, rz, color, { n = 11, flare = 0.03, layers = 2, cz = 0, cx = 0, from = 0, to = 1 } = {}) {
    for (let l = 0; l < layers; l++) {
      const tris = [], drop = (l / layers) * h * 0.55, out = (layers - 1 - l) * 0.012;
      for (let k = 0; k < n; k++) {
        const u0 = (k + l * 0.5) / n, u1 = (k + 1 + l * 0.5) / n;
        if (u0 < from || u1 > to + 0.5 / n) continue;
        const at = (u, r, yy) => { const a = u * PI * 2; return [cx + sin(a) * (rx + r), yy, cz + cos(a) * (rz + r)]; };
        const j = 0.75 + this.rnd() * 0.5, T0 = at(u0, out, y - drop), T1 = at(u1, out, y - drop), M0 = at(u0, out + flare, y - drop - h * 0.35), M1 = at(u1, out + flare, y - drop - h * 0.35), tip = at((u0 + u1) / 2 + (this.rnd() - 0.5) * 0.02, out + flare * 0.9, y - drop - h * 0.35 - h * 0.55 * j), I0 = at(u0, -0.02, y - drop + 0.004), I1 = at(u1, -0.02, y - drop + 0.004);
        const c = Array.isArray(color) ? color[(k + l) % color.length] : color;
        tris.push([T0, M0, M1, c], [T0, M1, T1, c], [M0, tip, M1, c], [I0, T0, T1, c], [I0, T1, I1, c]);
      }
      this.emit(tris, { turnOut: false, two: true });
    }
    return this;
  }
  // cloak behind the body: rows of [y, rx, rz, spread, pleat depth, cz]
  cape(rows, color, lining, { cols = 14, hem, shift = 0 } = {}) {
    const rings = rows.map(([y, rx, rz, spread, pleat = 0, cz = 0], i) =>
      Array.from({ length: cols + 1 }, (_, k) => {
        const u = (k / cols) * 2 - 1, a = u * spread, d = 1 + (k % 2 ? pleat : -pleat);
        const jag = i === rows.length - 1 && hem ? hem(k) : 0;
        return [sin(a) * rx * d + shift * i, y + jag, cz - cos(a) * rz * d];
      }));
    this.loft(rings.map((r) => [...r].reverse()), color, { open: true, two: lining, vary: 0.05 });
    return rings;
  }
  /* soft contact shading, one value per face */
  shade(strength = 0.62, reach = 0.3) {
    const F = this.faces, mids = F.map((f) => f.p[0].clone().add(f.p[1]).add(f.p[2]).divideScalar(3)), rad = F.map((f, i) => max(...f.p.map((p) => p.distanceTo(mids[i]))));
    const rays = Array.from({ length: 14 }, (_, i) => { const y = 1 - (i + 0.5) / 14, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [cos(a) * r, y, sin(a) * r]; });
    const ray = new T.Ray(), hit = new T.Vector3(), t = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
    F.forEach((f, i) => {
      if (f.mat === 'glow') return;
      const near = []; for (let j = 0; j < F.length; j++) if (j !== i && F[j].mat !== 'glow' && mids[j].distanceTo(mids[i]) < reach + rad[j]) near.push(F[j]);
      t.set(abs(f.n.y) > 0.9 ? 1 : 0, abs(f.n.y) > 0.9 ? 0 : 1, 0).cross(f.n).normalize(); b.crossVectors(f.n, t);
      let o = 0, w = 0;
      for (const [x, y, z] of rays) {
        d.set(0, 0, 0).addScaledVector(t, x).addScaledVector(f.n, y).addScaledVector(b, z); w += y;
        ray.origin.copy(mids[i]).addScaledVector(f.n, 0.004); ray.direction.copy(d);
        let best = reach;
        for (const g of near) if (ray.intersectTriangle(g.p[0], g.p[1], g.p[2], false, hit)) best = min(best, hit.distanceTo(ray.origin));
        o += y * (1 - best / reach);
      }
      f.col.multiplyScalar(1 - strength * (o / w));
    });
    return this;
  }
  group() {
    const g = new T.Group(), looks = { matte: { roughness: 0.88, metalness: 0 }, metal: { roughness: 0.5, metalness: 0.42 }, gold: { roughness: 0.45, metalness: 0.45 } };
    for (const mat of [...new Set(this.faces.map((f) => f.mat))]) {
      const P = [], N = [], C = [];
      for (const f of this.faces) if (f.mat === mat) for (const p of f.p) { P.push(p.x, p.y, p.z); N.push(f.n.x, f.n.y, f.n.z); C.push(f.col.r, f.col.g, f.col.b); }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(C, 3));
      const m = new T.Mesh(geo, mat === 'glow' ? new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) : new T.MeshStandardMaterial({ vertexColors: true, ...looks[mat] }));
      m.castShadow = m.receiveShadow = true; g.add(m);
    }
    g.userData.tris = this.faces.length;
    return g;
  }
}
