// The cursed find of Schatzjagd: an old king's skull. It is modelled as one solid (rounded shapes that melt into each
// other, with the hollows cut out) and then covered with a skin of triangles, so it has no visible joints.

import * as THREE from 'three';
import { canvas, painted, type Skins } from './look';

type P = readonly [number, number, number];
const between = (a: number, b: number) => a + Math.random() * (b - a);

// ---- distances to simple shapes; everything is the same left and right, so x is always positive here ----
const egg = (x: number, y: number, z: number, [a, b, c]: P, [r, s, t]: P) => {
  const [u, v, w] = [(x - a) / r, (y - b) / s, (z - c) / t];
  const k = Math.hypot(u, v, w);
  return k < 1e-4 ? -Math.min(r, s, t) : (k * (k - 1)) / Math.hypot(u / r, v / s, w / t);
};
const rod = (x: number, y: number, z: number, a: P, b: P, r: number) => {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k, z - a[2] - dz * k) - r;
};
const melt = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
const carve = (a: number, b: number, k: number) => -melt(-a, b, k);

// ---- the teeth stand on an arch: from the middle to the back, each with its width, length, thickness and shape ----
type Tooth = { wide: number; long: number; deep: number; kind: 'cut' | 'fang' | 'mill' };
const UPPER: Tooth[] = [
  { wide: 0.036, long: 0.054, deep: 0.02, kind: 'cut' },
  { wide: 0.029, long: 0.048, deep: 0.019, kind: 'cut' },
  { wide: 0.031, long: 0.06, deep: 0.025, kind: 'fang' },
  { wide: 0.029, long: 0.045, deep: 0.029, kind: 'mill' },
  { wide: 0.03, long: 0.042, deep: 0.03, kind: 'mill' },
  { wide: 0.038, long: 0.038, deep: 0.034, kind: 'mill' },
];
const LOWER: Tooth[] = [
  { wide: 0.025, long: 0.044, deep: 0.018, kind: 'cut' },
  { wide: 0.027, long: 0.044, deep: 0.019, kind: 'cut' },
  { wide: 0.029, long: 0.052, deep: 0.024, kind: 'fang' },
  { wide: 0.029, long: 0.042, deep: 0.028, kind: 'mill' },
  { wide: 0.031, long: 0.04, deep: 0.03, kind: 'mill' },
  { wide: 0.038, long: 0.036, deep: 0.034, kind: 'mill' },
];
const arch = (up: boolean) => (up ? { a: 0.118, c: 0.142, z: 0.176 } : { a: 0.112, c: 0.134, z: 0.176 });
/** the angle on the arch of every tooth of one side, found by walking along it */
function places(row: Tooth[], up: boolean) {
  const { a, c } = arch(up);
  let t = 0;
  const walk = (way: number) => {
    for (let left = way; left > 0; left -= 0.0005) t += 0.0005 / Math.hypot(a * Math.cos(t), c * Math.sin(t));
  };
  return row.map((o) => {
    walk(o.wide / 2);
    const at = t;
    walk(o.wide / 2);
    return at;
  });
}
const ROOTS = { up: places(UPPER, true), low: places(LOWER, false) };

function ridge(x: number, y: number, z: number, mid: number, half: number, up: boolean) {
  const { a, c, z: z0 } = arch(up);
  const [u, w] = [x / a, (z - z0) / c];
  const t = Math.min(1.75, Math.abs(Math.atan2(u, w)));
  const root = (up ? ROOTS.up : ROOTS.low).reduce((s, r) => s + Math.exp(-(((t - r) / 0.075) ** 2)), 0);
  const across = Math.hypot(x - Math.sin(t) * a, z - z0 - Math.cos(t) * c);
  return Math.hypot(across, Math.max(0, Math.abs(y - mid) - half)) - 0.0155 - root * 0.006;
}

function head(px: number, y: number, z: number) {
  const x = Math.abs(px);
  let d = egg(x, y, z, [0, 0.13, -0.07], [0.295, 0.3, 0.36]);
  d = melt(d, egg(x, y, z, [0, 0.1, 0.14], [0.225, 0.2, 0.175]), 0.09);
  // hollow temples
  d = carve(d, egg(x, y, z, [0.345, 0.03, 0.15], [0.09, 0.13, 0.15]), 0.06);
  // upper jaw, brows, cheekbones and the arch to the ear, bridge of the nose
  d = melt(d, egg(x, y, z, [0, -0.15, 0.18], [0.135, 0.13, 0.15]), 0.07);
  d = melt(d, rod(x, y, z, [0.03, 0.055, 0.31], [0.205, 0.075, 0.215], 0.036), 0.045);
  d = melt(d, rod(x, y, z, [0.215, 0.05, 0.2], [0.21, -0.09, 0.205], 0.024), 0.04);
  d = melt(d, rod(x, y, z, [0.1, -0.115, 0.285], [0.225, -0.09, 0.19], 0.036), 0.045);
  d = melt(d, rod(x, y, z, [0.225, -0.09, 0.19], [0.275, -0.05, -0.03], 0.024), 0.03);
  d = melt(d, rod(x, y, z, [0, 0.045, 0.305], [0, -0.022, 0.338], 0.022), 0.04);
  // the ridge the upper teeth grow from, with a swelling over every root
  d = melt(d, ridge(x, y, z, -0.216, 0.026, true), 0.045);
  // the sockets, tilted outwards and down
  const [ex, ey] = [x - 0.113, y + 0.018 + (x - 0.113) * 0.22];
  d = carve(d, egg(ex, ey, z, [0, 0, 0.3], [0.086, 0.077, 0.18]), 0.022);
  // the nose: a heart standing on its head, with the thin bone in the middle
  d = carve(d, rod(x, y, z, [0.004, -0.062, 0.34], [0.028, -0.122, 0.315], 0.027), 0.012);
  d = melt(d, rod(x, y, z, [0, -0.07, 0.27], [0, -0.14, 0.295], 0.007), 0.008);
  // below the cheeks
  d = carve(d, egg(x, y, z, [0.205, -0.2, 0.2], [0.075, 0.085, 0.13]), 0.04);
  // the lower jaw
  let j = rod(x, y, z, [0.232, -0.09, -0.02], [0.196, -0.3, 0.02], 0.027);
  j = melt(j, rod(x, y, z, [0.228, -0.1, 0.05], [0.19, -0.3, 0.09], 0.024), 0.07);
  j = melt(j, rod(x, y, z, [0.194, -0.305, 0.03], [0.1, -0.375, 0.235], 0.034), 0.05);
  j = melt(j, rod(x, y, z, [0.186, -0.27, 0.08], [0.115, -0.335, 0.215], 0.026), 0.05);
  j = melt(j, rod(x, y, z, [0.105, -0.374, 0.235], [0, -0.388, 0.29], 0.036), 0.05);
  j = melt(j, egg(x, y, z, [0.03, -0.405, 0.3], [0.055, 0.032, 0.03]), 0.04);
  j = melt(j, ridge(x, y, z, -0.386, 0.008, false), 0.04);
  d = Math.min(d, j);
  return d;
}

const LOW: P = [-0.36, -0.47, -0.48];
const HIGH: P = [0.36, 0.48, 0.42];

/** a skin of triangles over a solid ("surface nets"): one point in every cell the surface runs through */
function skin(solid: (x: number, y: number, z: number) => number, cell: number) {
  const n = LOW.map((l, i) => Math.ceil((HIGH[i]! - l) / cell) + 1) as [number, number, number];
  const at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const field = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) field[at(i, j, k)] = solid(LOW[0] + i * cell, LOW[1] + j * cell, LOW[2] + k * cell);
  const point = new Int32Array(field.length).fill(-1);
  const pos: number[] = [];
  const index: number[] = [];
  const step = [1, n[0], n[0] * n[1]] as const;
  for (let k = 0; k < n[2] - 1; k++) {
    for (let j = 0; j < n[1] - 1; j++) {
      for (let i = 0; i < n[0] - 1; i++) {
        const o = at(i, j, k);
        const sum = [0, 0, 0];
        let hits = 0;
        for (let c = 0; c < 8; c++) {
          for (let a = 0; a < 3; a++) {
            if (c & (1 << a)) continue;
            const from = o + (c & 1 ? step[0] : 0) + (c & 2 ? step[1] : 0) + (c & 4 ? step[2] : 0);
            const [f, g] = [field[from]!, field[from + step[a]!]!];
            if (f < 0 === g < 0) continue;
            for (let b = 0; b < 3; b++) sum[b]! += b === a ? f / (f - g) : c & (1 << b) ? 1 : 0;
            hits++;
          }
        }
        if (!hits) continue;
        point[o] = pos.length / 3;
        pos.push(LOW[0] + (i + sum[0]! / hits) * cell, LOW[1] + (j + sum[1]! / hits) * cell, LOW[2] + (k + sum[2]! / hits) * cell);
        // the four cells around an edge the surface crosses make two triangles
        for (let a = 0; a < 3; a++) {
          const [b, c] = [(a + 1) % 3, (a + 2) % 3];
          const cellAt = [i, j, k];
          if (!cellAt[b] || !cellAt[c]) continue;
          const [f, g] = [field[o]!, field[o + step[a]!]!];
          if (f < 0 === g < 0) continue;
          const [p, q, r, s] = [point[o]!, point[o - step[b]!]!, point[o - step[b]! - step[c]!]!, point[o - step[c]!]!];
          index.push(...(f < 0 ? [p, q, r, p, r, s] : [p, r, q, p, s, r]));
        }
      }
    }
  }
  // normals from the solid itself; the hollows are darker, as dirt and shadow gather there
  const normal: number[] = [];
  const color: number[] = [];
  const uv: number[] = [];
  const e = 0.004;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i]!, pos[i + 1]!, pos[i + 2]!];
    const v = new THREE.Vector3(solid(x + e, y, z) - solid(x - e, y, z), solid(x, y + e, z) - solid(x, y - e, z), solid(x, y, z + e) - solid(x, y, z - e)).normalize();
    normal.push(v.x, v.y, v.z);
    const free = (d: number) => Math.min(1, Math.max(0, solid(x + v.x * d, y + v.y * d, z + v.z * d) / d));
    const shade = 0.05 + 0.95 * free(0.06) * free(0.15) ** 1.3;
    color.push(shade, shade ** 1.12, shade ** 1.3);
    uv.push((x + z * 0.8) * 1.5, (y + z * 0.3) * 1.5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** old bone: stained, porous, with fine cracks */
const paintBone = () =>
  canvas((g) => {
    g.fillStyle = '#e2d2a8';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 60; i++) {
      const [x, y, r] = [between(0, 512), between(0, 512), between(25, 90)];
      const stain = g.createRadialGradient(x, y, 0, x, y, r);
      const tone = Math.random() < 0.6 ? '120,80,34' : '255,244,214';
      stain.addColorStop(0, `rgba(${tone},0.2)`);
      stain.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = stain;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(70,42,16,${between(0.12, 0.4)})`;
      g.beginPath();
      g.arc(between(0, 512), between(0, 512), between(0.5, 1.7), 0, 7);
      g.fill();
    }
    g.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      let [x, y, a] = [between(0, 512), between(0, 512), between(0, 6)];
      g.strokeStyle = `rgba(60,34,12,${between(0.3, 0.6)})`;
      g.lineWidth = between(0.7, 1.5);
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 9; k++) {
        a += between(-0.7, 0.7);
        g.lineTo((x += Math.cos(a) * 11), (y += Math.sin(a) * 11));
      }
      g.stroke();
    }
  }, 512);

/** the king's circlet lies on the bone all the way round */
function circlet() {
  const [n, y0] = [72, 0.215];
  const profile: [number, number][] = [[-0.034, -0.01], [-0.034, 0.016], [-0.022, 0.021], [-0.014, 0.013], [0.014, 0.013], [0.022, 0.021], [0.034, 0.016], [0.034, -0.01]];
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    // outwards from the middle until the bone ends
    let r = 0.2;
    while (r < 0.5 && head(Math.sin(a) * r, y0, Math.cos(a) * r - 0.05) < 0) r += 0.002;
    profile.forEach(([h, o], k) => {
      pos.push(Math.sin(a) * (r + o - h * 0.18), y0 + h, Math.cos(a) * (r + o - h * 0.18) - 0.05);
      uv.push((i / n) * 8, k / 7);
      if (i === n || k === profile.length - 1) return;
      const [p, q] = [i * profile.length + k, (i + 1) * profile.length + k];
      index.push(p, q, q + 1, p, q + 1, p + 1);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

const IVORY = ['#4a2f12', '#a37c3e', '#d9c08a', '#eadcb4', '#e6d6aa'].map((c) => new THREE.Color(c));

/** one tooth, neck at 0, growing down; four-sided with soft corners, narrow at the neck, worn at the edge */
function toothShape({ wide, long, deep, kind }: Tooth, broken: number) {
  const [rings, around] = [12, 24];
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const tone = between(0.86, 1.04);
  const lean = between(-0.0015, 0.0015);
  for (let i = 0; i <= rings; i++) {
    const h = i / rings;
    // the last rings close the crown
    const end = Math.sqrt(Math.max(0, 1 - Math.max(0, (h - 0.84) / 0.16) ** 2.4));
    const crown = kind === 'fang' ? 1 - 0.72 * Math.max(0, (h - 0.45) / 0.55) ** 1.5 : 1;
    const w = (wide / 2) * (0.7 + 0.29 * Math.sin(Math.min(1, h / 0.62) * Math.PI * 0.5)) * crown * (kind === 'fang' ? 1 : 0.35 + 0.65 * end) * (i === rings ? 0.02 : 1);
    const d = (deep / 2) * (kind === 'cut' ? 1.05 - 0.62 * h ** 1.4 : 0.8 + 0.24 * Math.sin(h * Math.PI)) * (0.25 + 0.75 * end) * (i === rings ? 0.02 : 1);
    for (let k = 0; k < around; k++) {
      const a = (k / around) * Math.PI * 2;
      const soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.68;
      const [u, v] = [soft(Math.sin(a)), soft(Math.cos(a))];
      // molars end in cusps, front teeth in a slightly uneven edge
      const edge = Math.max(0, h - 0.6) / 0.4;
      const uneven = kind === 'mill' ? Math.abs(u) * Math.abs(v) * 0.006 - 0.002 : kind === 'cut' ? u * broken - Math.abs(u) * 0.002 : 0;
      pos.push(u * w + lean * h, -h * long - uneven * edge, v * d + (kind === 'cut' ? 0.003 * h * (1 - h) : 0));
      const at = Math.min(3.999, Math.max(0, h * 6.2 - 0.25 + 0.5 * Math.abs(v)));
      const c = IVORY[Math.floor(at)]!.clone().lerp(IVORY[Math.floor(at) + 1]!, at % 1).multiplyScalar(tone);
      // dirt sits in the gaps
      c.multiplyScalar(1 - 0.5 * Math.abs(u) ** 6);
      col.push(c.r, c.g, c.b);
      uv.push(k / around, h);
      if (i === rings) continue;
      const [p, q] = [i * around + k, i * around + ((k + 1) % around)];
      index.push(p, p + around, q, q, p + around, q + around);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function createSkull(skins: Skins, gold: THREE.Material) {
  const skull = new THREE.Group();
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    skull.add(mesh);
    return mesh;
  };
  const bone = painted(paintBone(), 1.6, { roughness: 0.62, vertexColors: true });
  add(skin(head, 0.0135), bone);

  // worn teeth, no two alike: one is missing, one chipped, and the king could afford a golden one
  const enamel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, side: THREE.DoubleSide });
  for (const up of [true, false]) {
    const { a, c, z } = arch(up);
    for (const side of [-1, 1]) {
      (up ? UPPER : LOWER).forEach((kind, i) => {
        if (!up && side > 0 && i === 3) return;
        const t = ROOTS[up ? 'up' : 'low'][i]! * side;
        const golden = up && side < 0 && i === 2;
        const m = add(toothShape(kind, up && side > 0 && i === 0 ? 0.007 : 0), golden ? gold : enamel, Math.sin(t) * a, up ? -0.243 : -0.374, z + Math.cos(t) * c);
        // square to the arch, the upper ones a little over the lower ones
        m.rotation.set(up ? -0.06 : Math.PI + 0.05, Math.atan2(Math.sin(t) / a, Math.cos(t) / c) * (up ? 1 : -1), between(-0.05, 0.05), up ? 'YXZ' : 'XYZ');
        m.scale.y = between(0.95, 1.05) * (up ? 1.36 : 1.34);
      });
    }
  }
  // behind the teeth it is dark
  add(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshStandardMaterial({ color: '#150c06', roughness: 1 }), 0, -0.29, 0.2).scale.set(1.02, 0.66, 0.95);

  // the curse looks out of it
  const glow = new THREE.MeshStandardMaterial({ color: '#0d2a06', emissive: '#3fe01c', emissiveIntensity: 1.5, roughness: 0.5 });
  for (const x of [-1, 1]) add(new THREE.SphereGeometry(0.02, 14, 12), glow, x * 0.108, -0.024, 0.17);

  add(circlet(), gold);
  let z = 0.2;
  while (head(0, 0.215, z) < 0) z += 0.002;
  const ruby = add(new THREE.OctahedronGeometry(0.046), skins.ruby, 0, 0.222, z + 0.022);
  ruby.scale.set(0.85, 1.25, 0.5);
  const rim = add(new THREE.TorusGeometry(0.043, 0.009, 8, 4), gold, 0, 0.222, z + 0.016);
  rim.scale.set(0.95, 1.4, 1);
  return skull;
}
