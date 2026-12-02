// A small "kit" that collects static room parts and merges them into one geometry per material,
// so the whole room costs about one draw call per material instead of one per object.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
type Axis = 'x' | 'y' | 'z';

export interface PartOptions {
  /** position (applied after rotation) */
  p?: V3;
  /** Euler rotation XYZ */
  r?: V3;
  /** scale (applied first) */
  s?: V3 | number;
  /** vertex colour (for vertexColors materials) */
  color?: THREE.ColorRepresentation;
  /** multiply the geometry's own UVs */
  uv?: number | [number, number];
  /**
   * Planar box projection of UVs in the part's (scaled) local space: `density` UV units per scene
   * unit; `grain` = the local axis the texture's u (wood grain) should follow.
   */
  proj?: { density: number; grain?: Axis };
  /** put the part in the shadow-casting batch */
  cast?: boolean;
}

export interface Batch {
  key: string;
  material: string;
  cast: boolean;
  geometry: THREE.BufferGeometry;
}

const KEEP = new Set(['position', 'normal', 'uv']);
const tmpColor = new THREE.Color();

/** Planar UV projection along the dominant normal axis. */
function projectUV(g: THREE.BufferGeometry, density: number, grain?: Axis) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  const idx: Record<Axis, number> = { x: 0, y: 1, z: 2 };
  const p = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    p[0] = pos.getX(i);
    p[1] = pos.getY(i);
    p[2] = pos.getZ(i);
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    const dom = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
    let [a, b] = dom === 0 ? [2, 1] : dom === 1 ? [0, 2] : [0, 1];
    if (grain) {
      const gi = idx[grain];
      if (gi === b) [a, b] = [b, a];
    }
    uv[i * 2] = p[a] * density;
    uv[i * 2 + 1] = p[b] * density;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export class Kit {
  private parts = new Map<string, THREE.BufferGeometry[]>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  /** Run `fn` with a local frame (position + Y rotation, optional full rotation). */
  within(p: V3, rotY: number, fn: () => void, rot?: V3) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...p),
      new THREE.Quaternion().setFromEuler(rot ? new THREE.Euler(...rot) : new THREE.Euler(0, rotY, 0)),
      new THREE.Vector3(1, 1, 1),
    );
    this.stack.push(this.top.clone().multiply(m));
    try {
      fn();
    } finally {
      this.stack.pop();
    }
  }

  private get top() {
    return this.stack[this.stack.length - 1];
  }

  add(material: string, geometry: THREE.BufferGeometry, o: PartOptions = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    // a pre-baked per-vertex shade (contact AO, see soft.ts) is kept and tinted by `color`
    const baked = g.attributes.color as THREE.BufferAttribute | undefined;
    for (const name of Object.keys(g.attributes)) if (!KEEP.has(name)) g.deleteAttribute(name);
    g.morphAttributes = {};
    g.clearGroups();
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));

    if (o.s !== undefined) {
      const s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
      g.scale(s[0], s[1], s[2]);
    }
    if (o.proj) projectUV(g, o.proj.density, o.proj.grain);
    else if (o.uv !== undefined) {
      const [su, sv] = typeof o.uv === 'number' ? [o.uv, o.uv] : o.uv;
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
    tmpColor.set(o.color ?? '#ffffff');
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const s = baked && baked.itemSize >= 3 ? [baked.getX(i), baked.getY(i), baked.getZ(i)] : [1, 1, 1];
      col[i * 3] = tmpColor.r * s[0];
      col[i * 3 + 1] = tmpColor.g * s[1];
      col[i * 3 + 2] = tmpColor.b * s[2];
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const m = new THREE.Matrix4();
    if (o.r) m.makeRotationFromEuler(new THREE.Euler(...o.r));
    if (o.p) m.setPosition(...o.p);
    m.premultiply(this.top);
    g.applyMatrix4(m);
    // a mirrored frame flips the winding; keep faces pointing out
    if (m.determinant() < 0) flipWinding(g);

    const key = `${material}${o.cast ? '|c' : ''}`;
    const list = this.parts.get(key) ?? [];
    list.push(g);
    this.parts.set(key, list);
  }

  build(): Batch[] {
    const out: Batch[] = [];
    for (const [key, list] of this.parts) {
      const geometry = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!geometry) continue;
      geometry.computeBoundingSphere();
      geometry.computeBoundingBox();
      const [material, flag] = key.split('|');
      out.push({ key, material, cast: flag === 'c', geometry });
    }
    this.parts.clear();
    return out;
  }
}

function flipWinding(g: THREE.BufferGeometry) {
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name] as THREE.BufferAttribute;
    const s = a.itemSize;
    const arr = a.array as Float32Array;
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < s; k++) {
        const t = arr[(i + 1) * s + k];
        arr[(i + 1) * s + k] = arr[(i + 2) * s + k];
        arr[(i + 2) * s + k] = t;
      }
    }
  }
}

// ---- geometry helpers ------------------------------------------------------------------------

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/**
 * Rounded box with the exact size w x h x d. (three's RoundedBoxGeometry only keeps its size for
 * cubes: on thin or long boxes it shrinks the short sides, which left gaps everywhere.)
 */
export function rbox(w: number, h: number, d: number, r: number, seg = 3) {
  r = Math.max(1e-4, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
  const n = seg * 2 + 1;
  const g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const half = 0.5 / n;
  const inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const p = new THREE.Vector3();
  const nv = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    // in the unit box every segment is 1/n wide: the outer `seg` segments become the rounding
    nv.set(p.x - Math.sign(p.x) * half, p.y - Math.sign(p.y) * half, p.z - Math.sign(p.z) * half).normalize();
    pos.setXYZ(i, inner.x * Math.sign(p.x) + nv.x * r, inner.y * Math.sign(p.y) + nv.y * r, inner.z * Math.sign(p.z) + nv.z * r);
    nor.setXYZ(i, nv.x, nv.y, nv.z);
  }
  return g;
}

/**
 * Flat escutcheon plate w x h (rounded corners r; a disc when r >= w/2 = h/2), depth d along z
 * (centred), with a keyhole (round head of radius keyR at y = keyY, slot below) cut right through.
 * Put a dark inset behind the hole, inside the plate's thickness, so it reads as a recess.
 */
export function keyholePlate(w: number, h: number, d: number, r: number, keyY: number, keyR: number) {
  const s = new THREE.Shape();
  if (r >= w / 2 - 1e-6 && Math.abs(w - h) < 1e-6) s.absarc(0, 0, w / 2, 0, Math.PI * 2, false);
  else {
    const [x0, x1, y0, y1] = [-w / 2, w / 2, -h / 2, h / 2];
    s.moveTo(x0 + r, y0);
    s.lineTo(x1 - r, y0);
    s.quadraticCurveTo(x1, y0, x1, y0 + r);
    s.lineTo(x1, y1 - r);
    s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1);
    s.quadraticCurveTo(x0, y1, x0, y1 - r);
    s.lineTo(x0, y0 + r);
    s.quadraticCurveTo(x0, y0, x0 + r, y0);
  }
  const sw = keyR * 0.45;
  const a = Math.asin(sw / keyR);
  const hole = new THREE.Path();
  hole.moveTo(sw, keyY - keyR * 2.2);
  hole.lineTo(sw, keyY - Math.sqrt(keyR * keyR - sw * sw));
  hole.absarc(0, keyY, keyR, -Math.PI / 2 + a, (Math.PI * 3) / 2 - a, false);
  hole.lineTo(-sw, keyY - keyR * 2.2);
  hole.closePath();
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -d / 2);
  return g;
}

export const cyl = (rt: number, rb: number, h: number, seg = 16, open = false) =>
  new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);

export const sphere = (r: number, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);

/** Lathe from [radius, y] pairs. */
export const lathe = (pts: [number, number][], seg = 24) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );

/** A soft "pillow" shape: a rounded box whose faces bulge out. */
export function pillow(w: number, h: number, d: number, puff = 0.35, seg = 10) {
  const g = new THREE.BoxGeometry(w, h, d, seg, Math.max(2, Math.round(seg / 3)), seg);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = (v.x / w) * 2;
    const nz = (v.z / d) * 2;
    const ny = (v.y / h) * 2;
    // thickness falls off towards the seams
    const edge = (1 - nx * nx) * (1 - nz * nz);
    v.y = ny * (h / 2) * (0.25 + 0.75 * Math.pow(Math.max(0, edge), 0.5)) * (1 + puff * 0.2);
    // rounded corners in plan
    const k = 1 - 0.08 * Math.pow(Math.abs(nx * nz), 3);
    v.x *= k;
    v.z *= k;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('normal');
  const ng = mergeVerticesForNormals(g);
  return ng;
}

/** Smooth normals across the split faces of a BoxGeometry-based shape. */
function mergeVerticesForNormals(g: THREE.BufferGeometry) {
  g.deleteAttribute('uv');
  const merged = mergeVertices(g, 1e-4);
  merged.computeVertexNormals();
  // simple planar UVs from x/z
  const pos = merged.attributes.position as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i);
    uv[i * 2 + 1] = pos.getZ(i) + pos.getY(i);
  }
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return merged;
}

/** Points along a hanging string between a and b with sag `sag` (catenary-ish parabola). */
export function sagCurve(a: V3, b: V3, sag: number, n: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push(
      new THREE.Vector3(
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
      ),
    );
  }
  return out;
}

/** Deterministic PRNG. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
