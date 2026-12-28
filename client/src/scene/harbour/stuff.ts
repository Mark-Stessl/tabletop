// Real materials for the lighthouse: every face knows what it is made of (`layer`) and where on that stuff it lies (`st`).
// One picture per material, all painted here; the tower stays one mesh with one material.
import * as THREE from 'three';
import { atOnce, type Steps } from '../bites';

export const STUFF = { plain: 0, plaster: 1, brass: 2, iron: 3, glass: 4, cut: 5 } as const;
export type Stuff = keyof typeof STUFF;
//            plain plaster brass iron glass cut
const ROUGH = [0.45, 0.93, 0.28, 0.42, 0.08, 0.85];
const METAL = [0, 0, 0.95, 0.75, 0.15, 0];
const BUMP = [0.12, 0.65, 0.2, 0.35, 0, 0.8];

const c = new THREE.Color();
const hsl = { h: 0, s: 0, l: 0 };
/** what a colour is most likely made of */
export function guess(color: string): Stuff {
  if (color === '#ffcf5a') return 'brass';
  if (color === '#4d86a3' || color === '#ffe2a0') return 'glass';
  if (color === '#28323c') return 'iron';
  c.set(color).getHSL(hsl, THREE.SRGBColorSpace);
  return hsl.l < 0.88 && hsl.l > 0.3 && hsl.s < 0.32 ? 'cut' : 'plain';
}

/** Adds `layer` and `st`. Each face is mapped flat along the shape's own axes. `local`: the shape before it was turned. */
export function dress(g: THREE.BufferGeometry, stuff: Stuff, scale: number) {
  const p = (g.getAttribute('local') ?? g.getAttribute('position')) as THREE.BufferAttribute;
  const n = p.count;
  const st = new Float32Array(n * 2);
  const layer = new Float32Array(n);
  const lo = [1e9, 1e9, 1e9];
  const hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const v = p.getComponent(i, k);
    if (v < lo[k]!) lo[k] = v;
    if (v > hi[k]!) hi[k] = v;
  }
  const size = lo.map((v, k) => hi[k]! - v);
  const long = size.indexOf(Math.max(...size));
  // every piece is cut from another place of its material
  const shift = [Math.random() * 7, Math.random() * 7];
  const [e, f] = [[0, 0, 0], [0, 0, 0]];
  for (let i = 0; i + 2 < n; i += 3) {
    for (let k = 0; k < 3; k++) {
      e[k] = p.getComponent(i + 1, k) - p.getComponent(i, k);
      f[k] = p.getComponent(i + 2, k) - p.getComponent(i, k);
    }
    const nx = Math.abs(e[1]! * f[2]! - e[2]! * f[1]!);
    const ny = Math.abs(e[2]! * f[0]! - e[0]! * f[2]!);
    const nz = Math.abs(e[0]! * f[1]! - e[1]! * f[0]!);
    const out = nx > ny && nx > nz ? 0 : ny > nz ? 1 : 2;
    let [a, b] = out === 0 ? [2, 1] : out === 1 ? [0, 2] : [0, 1];
    // v runs along the grain
    if (a === long) [a, b] = [b!, a!];
    for (let q = 0; q < 3; q++) {
      st[(i + q) * 2] = p.getComponent(i + q, a!) * scale + shift[0]!;
      st[(i + q) * 2 + 1] = p.getComponent(i + q, b!) * scale + shift[1]!;
      layer[i + q] = STUFF[stuff];
    }
  }
  g.setAttribute('st', new THREE.BufferAttribute(st, 2));
  g.setAttribute('layer', new THREE.BufferAttribute(layer, 1));
  g.deleteAttribute('local');
  return g;
}

// ---------- the pictures ----------

const N = 512;
let sheet: THREE.DataArrayTexture | null = null;
const pictures = () => atOnce(layPictures());
/** red: how light, green: how rough, blue and alpha: which way the surface leans */
export function* layPictures(): Steps<THREE.DataArrayTexture> {
  if (sheet) return sheet;
  const count = Object.keys(STUFF).length;
  const data = new Uint8Array(N * N * 4 * count);
  const hash = (x: number, y: number, s: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  /** noise that repeats after `a` and `b` cells */
  const noise = (u: number, v: number, a: number, b: number, s: number) => {
    const [x, y] = [u * a, v * b];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    let [fx, fy] = [x - i, y - j];
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const at = (p: number, q: number) => hash(((p % a) + a) % a, ((q % b) + b) % b, s);
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fx;
    const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
    return top + (low - top) * fy;
  };
  const fbm = (u: number, v: number, a: number, b: number, s: number) => noise(u, v, a, b, s) * 0.55 + noise(u, v, a * 2, b * 2, s + 1) * 0.28 + noise(u, v, a * 4, b * 4, s + 2) * 0.17;
  /** distance to the nearest and the second nearest of `a` x `a` scattered points, and which one it is */
  const cells = (u: number, v: number, a: number, s: number) => {
    const [x, y] = [u * a, v * a];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    let [d1, d2, id] = [9, 9, 0];
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const [ci, cj] = [(((i + p) % a) + a) % a, (((j + q) % a) + a) % a];
      const d = Math.hypot(i + p + hash(ci, cj, s) - x, j + q + hash(ci, cj, s + 1) - y);
      if (d < d1) [d2, d1, id] = [d1, d, hash(ci, cj, s + 2)];
      else if (d < d2) d2 = d;
    }
    return [d1, d2, id] as const;
  };
  const S = THREE.MathUtils.smoothstep;
  /** height, light, roughness (both 0.5 = as it is) */
  const PAINT: Record<Stuff, (u: number, v: number) => [number, number, number]> = {
    plain: (u, v) => [fbm(u, v, 10, 10, 3), 0.49 + 0.03 * noise(u, v, 5, 5, 9), 0.4 + 0.25 * fbm(u, v, 8, 8, 5)],
    plaster: (u, v) => {
      const f = fbm(u, v, 6, 6, 61);
      const g = noise(u, v, 90, 90, 64);
      const trowel = noise(u + v * 0.2, v, 5, 22, 66);
      return [0.45 * f + 0.28 * g + 0.4 * trowel, 0.5 + 0.12 * (f - 0.5) + 0.05 * (g - 0.5), 0.5];
    },
    brass: (u, v) => [noise(u, v, 4, 220, 81), 0.5 + 0.05 * (fbm(u, v, 5, 5, 82) - 0.5), 0.35 + 0.35 * fbm(u, v, 9, 9, 83)],
    iron: (u, v) => {
      const [d1] = cells(u, v, 14, 85);
      return [d1, 0.5 + 0.15 * (fbm(u, v, 8, 8, 86) - 0.5), 0.35 + 0.4 * fbm(u, v, 12, 12, 87)];
    },
    glass: () => [0, 0.5, 0.5],
    cut: (u, v) => {
      const f = fbm(u, v, 8, 8, 101);
      const g = noise(u, v, 130, 130, 104);
      const pit = S(noise(u, v, 46, 46, 105), 0.8, 0.95);
      return [0.5 * f + 0.25 * g - 0.7 * pit, 0.5 + 0.16 * (f - 0.5) + 0.1 * (g - 0.5) - 0.12 * pit, 0.5];
    },
  };
  const height = new Float32Array(N * N);
  for (const name of Object.keys(STUFF) as Stuff[]) {
    const base = STUFF[name] * N * N * 4;
    for (let y = 0; y < N; y++, y % 24 || (yield)) for (let x = 0; x < N; x++) {
      const [h, light, rough] = PAINT[name](x / N, y / N);
      const i = y * N + x;
      height[i] = h;
      data[base + i * 4] = THREE.MathUtils.clamp(light, 0, 1) * 255;
      data[base + i * 4 + 1] = THREE.MathUtils.clamp(rough, 0, 1) * 255;
    }
    for (let y = 0; y < N; y++, y % 24 || (yield)) for (let x = 0; x < N; x++) {
      const at = (p: number, q: number) => height[((q + N) % N) * N + ((p + N) % N)]!;
      const [dx, dy] = [(at(x - 1, y) - at(x + 1, y)) * 2.2, (at(x, y - 1) - at(x, y + 1)) * 2.2];
      const l = Math.hypot(dx, dy, 1);
      const i = base + (y * N + x) * 4;
      data[i + 2] = (dx / l / 2 + 0.5) * 255;
      data[i + 3] = (dy / l / 2 + 0.5) * 255;
    }
  }
  sheet = new THREE.DataArrayTexture(data, N, N, count);
  sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping;
  sheet.magFilter = THREE.LinearFilter;
  sheet.minFilter = THREE.LinearMipmapLinearFilter;
  sheet.generateMipmaps = true;
  sheet.anisotropy = 8;
  sheet.needsUpdate = true;
  return sheet;
}

/** the material of everything that went through `dress` */
export function stuffMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.stuff = { value: pictures() };
    s.vertexShader = 'attribute float layer; attribute vec2 st; flat varying float vLayer; varying vec2 vSt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayer = layer; vSt = st;');
    const list = (v: number[]) => `float[${v.length}](${v.map((x) => x.toFixed(3)).join(',')})`;
    s.fragmentShader = `uniform sampler2DArray stuff; flat varying float vLayer; varying vec2 vSt;
const float ROUGH[${ROUGH.length}] = ${list(ROUGH)}; const float METAL[${METAL.length}] = ${list(METAL)}; const float BUMP[${BUMP.length}] = ${list(BUMP)};
` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
int kind = int(vLayer + .5);
vec4 tx = texture(stuff, vec3(vSt, vLayer));
diffuseColor.rgb *= pow(tx.r * 2., 1.7);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(ROUGH[kind] + (tx.g - .5) * .7, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = METAL[kind];')
      .replace('#include <normal_fragment_maps>', `{
  vec2 lean = (tx.ba * 2. - 1.) * BUMP[kind];
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
  vec2 s0 = dFdx(vSt), s1 = dFdy(vSt);
  vec3 a = cross(q1, normal), b = cross(normal, q0);
  vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y;
  float det = max(dot(T, T), dot(B, B)), k = det == 0. ? 0. : inversesqrt(det);
  normal = normalize(T * (lean.x * k) + B * (lean.y * k) + normal);
}`);
  };
  m.customProgramCacheKey = () => 'stuff';
  return m;
}
