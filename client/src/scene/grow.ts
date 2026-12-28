// Trees, bushes and boulders in the faceted look of the woods of Krone: every face has its own tone, dark below, bright towards the sun.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Rnd = () => number;
export type Tones = readonly string[];
export const LEAVES: Tones[] = [
  ['#1f5a2c', '#347a2f', '#4f9433', '#76ad3b', '#a9cc4a'],
  ['#1d5836', '#2c7a42', '#459651', '#6bb25c', '#9ccf6c'],
  ['#4a5f1e', '#6b8528', '#8ca332', '#b0be3f', '#d3d65a'],
];
export const AUTUMN: Tones = ['#8f2f18', '#bd4c1a', '#e2741f', '#f39a35', '#ffc551'];
const NEEDLES: Tones[] = [
  ['#164a33', '#1f6640', '#2f7f42', '#4f9640', '#82b24b'],
  ['#17453f', '#1f5e4c', '#2d7660', '#48937a', '#74b382'],
];
const SUN = new THREE.Vector3(-0.45, 0.8, 0.4).normalize();

/** a crumpled ball: a bush, a clump of leaves or a boulder. The top tone may be moss. */
export function lump(rnd: Rnd, r: number, tones: Tones, { squash = 0.85, rough = 0.32, detail = 1, long = 1 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.getAttribute('position');
  const turn = rnd() * 99;
  const wild = (x: number, y: number, z: number, k: number) => {
    const v = Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + turn + k) * 43758.5;
    return v - Math.floor(v) - 0.5;
  };
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e3) / 1e3) as [number, number, number];
    const k = r * (1 + rough * wild(x, y, z, 0));
    p.setXYZ(i, x * k * long, y * k * squash * (1 + 0.2 * wild(x, y, z, 3)), z * k);
  }
  g.computeVertexNormals();
  const n = g.getAttribute('normal');
  const color = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    const light = 0.5 + 0.5 * v.set(n.getX(i), n.getY(i), n.getZ(i)).dot(SUN) + 0.16 * (rnd() - 0.5);
    c.set(tones[THREE.MathUtils.clamp(Math.floor(light * tones.length), 0, tones.length - 1)]!).multiplyScalar(0.96 + 0.08 * rnd());
    for (let q = 0; q < 3; q++) color.set([c.r, c.g, c.b], (i + q) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.deleteAttribute('uv');
  return g;
}

/** a bush that fits into a circle of radius r, standing on y = 0: the same clumps of leaves as the crown of an oak */
export function shrub(rnd: Rnd, r: number, tones: Tones) {
  const turn = rnd() * 6;
  const parts = [lump(rnd, r * 0.56, tones, { squash: 0.86, rough: 0.3 }).translate(0, r * 0.62, 0)];
  for (let i = 0; i < 4; i++) {
    const a = turn + (i / 4) * Math.PI * 2 + 0.4 * (rnd() - 0.5);
    const k = r * (0.42 + 0.07 * rnd());
    parts.push(lump(rnd, k, tones, { squash: 0.86, rough: 0.3 }).translate(r * 0.46 * Math.cos(a), k * 0.62, r * 0.46 * Math.sin(a)));
  }
  return mergeGeometries(parts)!;
}

function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, color: string) {
  const way = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r1, r0, way.length(), 6).translate(0, way.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(a.x, a.y, a.z).toNonIndexed();
  const c = new THREE.Color(color);
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: g.getAttribute('position').count * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]!), 3));
  g.deleteAttribute('uv');
  return g;
}

/** a broad tree of height h: a trunk that forks into clumps of leaves */
export function oak(rnd: Rnd, h: number, tones: Tones) {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const parts = [limb(V(0, -0.02, 0), V(0.015, 0.42, 0.01), 0.075, 0.042, '#6b4022')];
  for (let i = 0; i < 4; i++) parts.push(limb(V(0.055 * Math.cos(i * 1.57), -0.01, 0.055 * Math.sin(i * 1.57)), V(0.01 * Math.cos(i * 1.57), 0.13, 0.01 * Math.sin(i * 1.57)), 0.035, 0.02, '#5b351b'));
  const turn = rnd() * 6;
  for (let i = 0; i < 7; i++) {
    const a = turn + i * 2.4;
    const r = i === 6 ? 0.02 : i > 3 ? 0.13 : 0.215;
    const at = V(r * Math.cos(a), i === 6 ? 0.85 : i > 3 ? 0.74 : 0.55 + 0.03 * i, r * Math.sin(a));
    parts.push(limb(V(0.01, 0.32, 0.005), at, 0.034, 0.014, '#6b4022'));
    parts.push(lump(rnd, i === 6 ? 0.17 : 0.2 + 0.03 * rnd(), tones, { squash: 0.82, rough: 0.3 }).translate(at.x, at.y, at.z));
  }
  return mergeGeometries(parts)!.scale(h, h, h).rotateY(rnd() * 6);
}

/** a fir of height h: five skirts of boughs, each folded down at its tip */
export function fir(rnd: Rnd, h: number, type = 0) {
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  type P = [number, number, number];
  const tones = NEEDLES[type % NEEDLES.length]!;
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const tri = (a: P, b: P, d: P, color: string, k: number, below = false) => {
    // every face looks away from the trunk, the shaded ones down
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    e2.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    e1.cross(e2);
    const out = below ? -e1.y : e1.x * (a[0] + b[0] + d[0]) + e1.z * (a[2] + b[2] + d[2]) + 0.2 * e1.y;
    pos.push(...a, ...(out > 0 ? b : d), ...(out > 0 ? d : b));
    c.set(color).multiplyScalar(k);
    for (let q = 0; q < 3; q++) col.push(c.r, c.g, c.b);
  };
  const N = 8;
  for (let j = 0; j < 5; j++) {
    const radius = 0.3 - j * 0.049;
    const base = 0.12 + j * 0.155;
    const top = Math.min(1, base + 0.36 - j * 0.02);
    const phase = 0.61 * j + rnd();
    const ring = (r: number, y: number, off = 0, wild = 0) =>
      Array.from({ length: N }, (_, k): P => {
        const a = phase + ((k + off) * 2 * Math.PI) / N;
        const s = r * (1 + wild * (rnd() - 0.5));
        return [s * Math.cos(a), y + wild * 0.1 * (rnd() - 0.5), s * Math.sin(a)];
      });
    const neck = ring(radius * 0.3, base + (top - base) * 0.62);
    const hem = ring(radius * 0.9, base + 0.055);
    const tip = ring(radius * 1.06, base - 0.01, 0.5, 0.22);
    for (let k = 0; k < N; k++) {
      const q = (k + 1) % N;
      const a = phase + ((k + 0.5) * 2 * Math.PI) / N;
      const light = 0.95 + 0.16 * Math.cos(a - 2.4) + 0.08 * (rnd() - 0.5);
      tri(neck[q]!, neck[k]!, [0, top, 0], tones[j]!, light * 1.05);
      tri(hem[q]!, hem[k]!, neck[k]!, tones[j]!, light);
      tri(hem[q]!, neck[k]!, neck[q]!, tones[j]!, light * 1.02);
      tri(tip[k]!, hem[k]!, hem[q]!, tones[j]!, light * 1.15);
      tri(hem[k]!, tip[k]!, [0, base + 0.05, 0], tones[j]!, 0.45, true);
      tri(tip[k]!, hem[q]!, [0, base + 0.05, 0], tones[j]!, 0.45, true);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return mergeGeometries([g, limb(new THREE.Vector3(0, -0.03, 0), new THREE.Vector3(0, 0.3, 0), 0.05, 0.035, '#6b4022')])!.scale(h, h, h);
}
