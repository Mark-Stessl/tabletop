// The ten dice skins: how each is built and what comes off it when it hits something. The pictures (public/dice) are
// painted by us; wheels, buttons and pearls are real parts set into the die. Everything here is one edge of the die long.
import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { diceFile, type DiceLayer } from '../../ui/profile/dice';
import { MOSS } from './moss';

const TAU = Math.PI * 2;
/** the pictures run on a little past every side, so that nothing ends at an edge */
const RAND = 10 / 512;
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(all: T[]) => all[(Math.random() * all.length) | 0]!;
type Mat = THREE.MeshPhysicalMaterial;
type More = THREE.MeshPhysicalMaterialParameters;

interface Skin {
  /** rounding of its edges; the die of the first skin takes the game's own */
  radius: number;
  glow: number;
  mat: More;
  files: DiceLayer[];
}
const SKINS: Record<number, Skin> = {
  1: { radius: 0, glow: 0.9, mat: { clearcoat: 1, clearcoatRoughness: 0.03, bumpScale: 3 }, files: ['farbe', 'stoff', 'licht'] },
  2: { radius: 0.19, glow: 0.55, mat: { clearcoat: 0.35, clearcoatRoughness: 0.03 }, files: ['farbe', 'relief', 'stoff', 'licht', 'innen', 'innen-relief'] },
  3: { radius: 0.16, glow: 0, mat: { iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 560], clearcoat: 1, clearcoatRoughness: 0.04 }, files: ['farbe', 'relief', 'stoff'] },
  4: { radius: 0.12, glow: 1, mat: {}, files: ['farbe', 'relief', 'stoff', 'licht', 'innen', 'innen-relief', 'moos', 'moos-relief'] },
  5: { radius: 0.13, glow: 1.5, mat: {}, files: ['farbe', 'relief', 'stoff', 'licht', 'innen', 'innen-relief', 'innen-licht'] },
  6: { radius: 0.17, glow: 0, mat: {}, files: ['farbe', 'relief', 'stoff'] },
  7: { radius: 0.17, glow: 0, mat: { sheen: 0.25, sheenRoughness: 0.6, sheenColor: '#8fb4e0' }, files: ['farbe', 'relief', 'stoff'] },
  8: { radius: 0.15, glow: 0.3, mat: { clearcoat: 1, clearcoatRoughness: 0.03 }, files: ['farbe', 'relief', 'stoff', 'licht', 'innen', 'innen-relief'] },
  9: { radius: 0.16, glow: 0, mat: { clearcoat: 0.12, clearcoatRoughness: 0.05 }, files: ['farbe', 'relief', 'stoff', 'licht'] },
  10: { radius: 0.13, glow: 0, mat: { alphaTest: 0.5, side: THREE.DoubleSide }, files: ['farbe', 'relief', 'stoff', 'innen', 'innen-relief', 'innen-stoff'] },
};
export const isSkin = (id: number) => !!SKINS[id];

// ---- pictures
type Maps = Partial<Record<DiceLayer, THREE.Texture>>;
const loaded = new Map<number, Promise<Maps>>();
export function loadMaps(id: number): Promise<Maps> {
  let p = loaded.get(id);
  if (!p) {
    p = Promise.all(
      SKINS[id]!.files.map(async (layer) => {
        const t = await new THREE.TextureLoader().loadAsync(diceFile(id, layer));
        // unpacked away from the page's own work, or the first frame with it would wait
        await (t.image as HTMLImageElement).decode?.().catch(() => undefined);
        t.anisotropy = 8;
        if (!/relief|stoff/.test(layer)) t.colorSpace = THREE.SRGBColorSpace;
        return [layer, t] as const;
      }),
    ).then((all) => Object.fromEntries(all) as Maps);
    p.catch(() => loaded.delete(id));
    loaded.set(id, p);
  }
  return p;
}

const rooms = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/** a bright room to reflect, one per renderer */
export function roomOf(gl: THREE.WebGLRenderer) {
  let t = rooms.get(gl);
  if (!t) {
    const pm = new THREE.PMREMGenerator(gl);
    t = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    pm.dispose();
    rooms.set(gl, t);
  }
  return t;
}

// ---- shapes
/** the cube, its faces pointing at their sixth of the picture (3 x 2, in the order +x -x +y -y +z -z) */
export function skinGeometry(size: number, radius: number, border = 0) {
  const geo = new RoundedBoxGeometry(size, size, size, 5, radius);
  const uv = geo.attributes.uv!, each = uv.count / 6;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...tile(Math.floor(i / each), uv.getX(i), uv.getY(i), border));
  geo.clearGroups();
  return geo;
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const tile = (face: number, u: number, v: number, border = RAND): [number, number] => [((face % 3) + clamp(u) * (1 - 2 * border) + border) / 3, ((face < 3 ? 1 : 0) + clamp(v) * (1 - 2 * border) + border) / 2];
const shape = (n: number, at: (i: number) => [number, number]) => new THREE.Shape(Array.from({ length: n }, (_, i) => new THREE.Vector2(...at(i))));
const lathe = (at: [number, number][], n: number) => new THREE.LatheGeometry(at.map(([x, y]) => new THREE.Vector2(x, y)), n);
/** a flat piece lying on the table */
function slab(s: THREE.Shape, high: number, bevel = 0.01) {
  const g = new THREE.ExtrudeGeometry(s, { depth: high, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 16 });
  return g.translate(0, 0, -high / 2).rotateX(-Math.PI / 2);
}
/** several bodies as one, without pictures */
function merge(...all: THREE.BufferGeometry[]) {
  const flat = all.map((g) => (g.index ? g.toNonIndexed() : g));
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const data = new Float32Array(flat.reduce((n, f) => n + f.attributes[name]!.array.length, 0));
    let at = 0;
    for (const f of flat) data.set(f.attributes[name]!.array, at), (at += f.attributes[name]!.array.length);
    g.setAttribute(name, new THREE.BufferAttribute(data, 3));
  }
  return g;
}
/** slightly hollow, as a piece of something round */
function bowl(g: THREE.BufferGeometry) {
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - 0.16 * (p.getX(i) ** 2 + p.getZ(i) ** 2));
  g.computeVertexNormals();
  return g;
}
/** an uneven lump, flatter than wide */
function lump(rough: number) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position!, [a, b, c] = [rnd(0, 9), rnd(0, 9), rnd(0, 9)];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + rough * (Math.sin(x * 3.1 + a) * Math.cos(y * 2.7 + b) + 0.6 * Math.sin(z * 5.3 + c + x * 4));
    p.setXYZ(i, x * f, y * f * 0.68, z * f * 0.86);
  }
  g.computeVertexNormals();
  return g;
}
/** few flat faces, hard as glass */
function splint(high: number) {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position!, known = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const id = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(), f = known.get(id) ?? rnd(0.55, 1.15);
    known.set(id, f);
    p.setXYZ(i, p.getX(i) * f * 1.15, p.getY(i) * f * high, p.getZ(i) * f * 0.75);
  }
  g.computeVertexNormals();
  return g;
}
const shard = () => {
  const n = 4 + ((Math.random() * 2) | 0), a0 = rnd(0, TAU);
  return shape(n, (i) => {
    const a = a0 + ((i + rnd(-0.28, 0.28)) / n) * TAU, r = rnd(0.55, 1);
    return [Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.85];
  });
};
function gear(r: number, teeth: number) {
  const s = shape(teeth * 16, (i) => {
    const a = (i / (teeth * 16)) * TAU, q = r * (0.94 + 0.085 * Math.max(-1, Math.min(1, Math.cos(a * teeth) * 2.4)));
    return [Math.cos(a) * q, Math.sin(a) * q];
  });
  for (let i = 0; i < 5; i++) {
    const h = new THREE.Path(), a = (i / 5) * TAU + 0.16, b = ((i + 1) / 5) * TAU - 0.16;
    h.absarc(0, 0, r * 0.72, a, b, false).absarc(0, 0, r * 0.34, b - 0.12, a + 0.12, true);
    h.closePath();
    s.holes.push(h);
  }
  return s;
}
const buttonGeometry = () => {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.62, 0, TAU, false);
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const h = new THREE.Path();
    h.absarc(x * 0.2, y * 0.2, 0.095, 0, TAU, true);
    s.holes.push(h);
  }
  return merge(slab(s, 0.12, 0.02), lathe([[0.6, -0.1], [0.92, -0.1], [1, -0.02], [1, 0.08], [0.92, 0.17], [0.8, 0.18], [0.68, 0.1], [0.6, 0.06], [0.6, -0.1]], 40));
};
/** the golden setting of a pearl, open to +z */
const cup = () => lathe([[0.05, -0.02], [0.082, -0.02], [0.088, 0], [0.086, 0.014], [0.074, 0.02], [0.064, 0.012]], 36).rotateX(Math.PI / 2);

// pieces carry the real surface of their die; where they broke off one sees the inside
/** flat pieces: cut out of a random place of the picture; `size` is how big one unit is on the die */
function cutOut(g: THREE.BufferGeometry, size: number) {
  const t = g.attributes.uv!, f = (Math.random() * 6) | 0, a = rnd(0.25, 0.75), b = rnd(0.25, 0.75);
  for (let i = 0; i < t.count; i++) t.setXY(i, ...tile(f, a + t.getX(i) * size, b + t.getY(i) * size));
  return g;
}
/** a lump of something: painted from its three sides */
function around(g: THREE.BufferGeometry, size: number) {
  const p = g.attributes.position!, uv = new Float32Array(p.count * 2), face = (Math.random() * 6) | 0, a = rnd(0.3, 0.7), b = rnd(0.3, 0.7);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i);
    B.fromBufferAttribute(p, i + 1).sub(A);
    C.fromBufferAttribute(p, i + 2).sub(A);
    const m = B.cross(C).toArray().map(Math.abs), x = m.indexOf(Math.max(...m));
    for (let j = i; j < i + 3; j++) {
      const q = [p.getX(j), p.getY(j), p.getZ(j)];
      uv.set(tile((face + x) % 6, a + q[(x + 1) % 3]! * size, b + q[(x + 2) % 3]! * size), j * 2);
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
/** a chip: the old surface on top (material 0), a rough break below (material 1) */
function chip(high: number, size: number) {
  const n = 5 + ((Math.random() * 3) | 0), a0 = rnd(0, TAU), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const top: THREE.Vector3[] = [], mid: THREE.Vector3[] = [], low: THREE.Vector3[] = [], pos: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((i + rnd(-0.3, 0.3)) / n) * TAU, r = rnd(0.62, 1.05), x = Math.cos(a) * r * 1.15, z = Math.sin(a) * r * 0.82, k = rnd(0.86, 1.12), q = rnd(0.25, 0.68);
    top.push(V(x, high * rnd(0.72, 0.84), z));
    mid.push(V(x * k, high * rnd(-0.25, 0.3), z * k));
    low.push(V(x * q, -high * rnd(0.55, 1), z * q));
  }
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const out = b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().add(b).add(c)) >= 0;
    for (const v of out ? [a, b, c] : [a, c, b]) pos.push(v.x, v.y, v.z);
  };
  const up = V(0, high, 0), down = V(rnd(-0.2, 0.2), -high, rnd(-0.2, 0.2));
  for (let i = 0; i < n; i++) tri(up, top[i]!, top[(i + 1) % n]!);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(top[i]!, top[j]!, mid[i]!);
    tri(top[j]!, mid[j]!, mid[i]!);
    tri(mid[i]!, mid[j]!, low[i]!);
    tri(mid[j]!, low[j]!, low[i]!);
    tri(low[i]!, low[j]!, down);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  around(g, size);
  const uv = g.attributes.uv!, f = (Math.random() * 6) | 0, a = rnd(0.12, 0.88), b = rnd(0.12, 0.88);
  for (let i = 0; i < n * 3; i++) uv.setXY(i, ...tile(f, a + pos[i * 3]! * size, b + pos[i * 3 + 2]! * size));
  g.computeVertexNormals();
  g.addGroup(0, n * 3, 0);
  g.addGroup(n * 3, pos.length / 3 - n * 3, 1);
  return g;
}
const chips = (size: number, ...high: number[]) => [...high, ...high].map((h) => chip(h, size));

// ---- the parts that break off
export interface Kind {
  geos: THREE.BufferGeometry[];
  mats: (Mat | Mat[])[];
  /** in edges of the die, from and to */
  size: [number, number];
  /** half its measures for a size of 1 */
  box: [number, number, number];
  round?: 'ball' | 'disc';
  density: number;
  /** how far it flies */
  push: number;
  bounce?: number;
  slip?: number;
  /** melts at the end and leaves this colour */
  melt?: string;
  /** glows and cools down */
  hot?: boolean;
  /** sails in the air */
  light?: boolean;
}
/** what whirls off in the air */
export interface Air {
  flakes: number;
  col: string[];
  size: [number, number];
  metal?: number;
  rough?: number;
  rainbow?: number;
  fall: number;
  glows?: number;
  from?: string;
  to?: string;
  rise?: number;
  /** colour, how much, how thick, way up */
  haze?: [string, number, number, number];
}
export const AIR: Record<number, Air> = {
  6: { flakes: 9, col: ['#b06d30', '#d09a58', '#fff8ee', '#fff8ee'], size: [0.008, 0.02], fall: 9, haze: ['#fff6ea', 2.2, 0.42, -0.6] },
  7: { flakes: 9, col: ['#3d6ba3', '#8fb0d6', '#e39a3c', '#dfe9f4'], size: [0.008, 0.019], fall: 3, haze: ['#7fa3cc', 1, 0.2, -0.3] },
  2: { flakes: 6, col: ['#ffb52c', '#e07408', '#ffd070'], size: [0.008, 0.022], rough: 0.05, fall: 7, glows: 6, from: '#ff9c30', to: '#b04000', rise: -0.8, haze: ['#ffbe60', 0.8, 0.18, 0] },
  3: { flakes: 15, col: ['#fff6f4', '#f3dcea', '#dcecf6', '#e6f3e2'], size: [0.012, 0.03], metal: 0.35, rough: 0.14, rainbow: 1, fall: 2.6 },
  8: { flakes: 13, col: ['#ffffff', '#d4f0ff', '#9ad6f6'], size: [0.008, 0.021], rough: 0.1, fall: 3.2, haze: ['#dff4ff', 2.8, 0.42, -2.4] },
  9: { flakes: 15, col: ['#ffc23c', '#ffd978', '#e59a1e'], size: [0.011, 0.028], metal: 0.9, rough: 0.22, fall: 2.8, glows: 2, from: '#ffb040', to: '#c05000', rise: -0.5 },
  4: { flakes: 8, col: ['#4c6a22', '#35501a', '#98a19d', '#6d7674'], size: [0.008, 0.02], fall: 8, glows: 7, from: '#40f0c0', to: '#008a68', rise: 1.2, haze: ['#a9b0a8', 1.5, 0.3, -0.5] },
  5: { flakes: 5, col: ['#1d1714', '#3a302b', '#6b625c'], size: [0.008, 0.02], fall: 2, glows: 17, from: '#ff8a28', to: '#b81000', rise: 3.6, haze: ['#3a3430', 2, 0.42, 2.4] },
  10: { flakes: 6, col: ['#e0aa48', '#c08a36', '#b8c0ca'], size: [0.006, 0.015], metal: 0.95, rough: 0.25, fall: 11, glows: 9, from: '#ffa040', to: '#c83800', rise: -9 },
};
/** a blow: how many of each part, its cloud (colour, least, more, thickness, rise) and dust that stays lying */
export interface Blow {
  parts: Record<string, number>;
  cloud?: [string, number, number, number, number?];
  dust?: [string, number];
  /** how much the die lights up */
  heat?: number;
  /** sparks: at least, and more the harder it was */
  sparks?: [number, number];
  /** what a blow has loosened still comes off in the air */
  loose?: string;
}
export const BLOW: Record<number, Blow> = {
  6: { parts: { krume: 38, brocken: 6, guss: 5, linse: 1.2 }, cloud: ['#fff6ea', 5, 12, 0.85], dust: ['#fffcf6', 1], loose: 'krume' },
  9: { parts: { scherbe: 7, blatt: 12.5 }, cloud: ['#efe8da', 3, 6, 0.4], heat: 0.9, loose: 'blatt' },
  7: { parts: { knopf: 3.5, fetzen: 3.9, faden: 6.2, fussel: 15.6 }, cloud: ['#6f94c4', 2, 5, 0.3], loose: 'fussel' },
  8: { parts: { eis: 15.6 }, cloud: ['#e4f6ff', 4, 8, 0.5], dust: ['#e2f6ff', 0.7], heat: 0.5, loose: 'eis' },
  2: { parts: { harz: 15.6 }, cloud: ['#ffc978', 2, 4, 0.28], heat: 1, loose: 'harz' },
  3: { parts: { perle: 5.5, schuppe: 10, fassung: 1.4 }, cloud: ['#fff2f6', 2, 3, 0.3] },
  4: { parts: { stein: 18.7, moos: 11 }, cloud: ['#a9b0a8', 4, 8, 0.55], dust: ['#969e96', 0.5], heat: 1.5, loose: 'moos' },
  5: { parts: { glut: 14 }, cloud: ['#4a4340', 3, 5, 0.5, 2.6], dust: ['#140c08', 0.45], heat: 1.1, sparks: [10, 46], loose: 'glut' },
  10: { parts: { rad: 3.5, schraube: 3.5, feder: 1.3, rubin: 1.6 } },
};

/** a die that wears a skin */
export interface Body {
  object: THREE.Object3D;
  /** all of them, to fade it */
  mats: Mat[];
  /** the one whose light breathes and flares up; `glow` is its strength */
  skin: Mat;
  glow: number;
  run?(dt: number): void;
}
export interface Look {
  maps: THREE.Texture[];
  kinds: Record<string, Kind>;
  flake: Mat;
  build(size: number, radius: number): Body;
}

const A = 0.23;
const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-A, A], [A, -A]], 3: [[-A, A], [0, 0], [A, -A]], 4: [[-A, A], [A, A], [-A, -A], [A, -A]], 5: [[-A, A], [A, A], [0, 0], [-A, -A], [A, -A]], 6: [[-A, A], [A, A], [-A, 0], [A, 0], [-A, -A], [A, -A]] };
/** value and turn of every side */
const SIDES = [[2, 0, TAU / 4], [5, 0, -TAU / 4], [1, -TAU / 4, 0], [6, TAU / 4, 0], [3, 0, 0], [4, 0, TAU / 2]] as const;
/** where every pip sits; `turn` is how crooked it may sit */
const pipsAt = (high: number, turn = 0) =>
  SIDES.flatMap(([n, x, y]) => {
    const side = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, 0));
    return PIPS[n]!.map(([u, v]) => side.clone().multiply(new THREE.Matrix4().makeRotationZ(rnd(-turn, turn)).setPosition(u, v, high)));
  });
function many(geo: THREE.BufferGeometry, mat: THREE.Material, at: THREE.Matrix4[]) {
  const m = new THREE.InstancedMesh(geo, mat, at.length);
  at.forEach((k, i) => m.setMatrixAt(i, k));
  return m;
}

const kits = new WeakMap<THREE.WebGLRenderer, Map<number, Promise<Look>>>();
/** a skin with all its parts, made once per renderer */
export function lookOf(gl: THREE.WebGLRenderer, id: number): Promise<Look> {
  let all = kits.get(gl);
  if (!all) kits.set(gl, (all = new Map()));
  let p = all.get(id);
  if (!p) {
    all.set(id, (p = loadMaps(id).then((maps) => make(gl, id, maps))));
    p.catch(() => all.delete(id));
  }
  return p;
}

function make(gl: THREE.WebGLRenderer, id: number, maps: Maps): Look {
  const room = roomOf(gl), skin = SKINS[id]!;
  const std = (color: string, roughness = 0.6, metalness = 0, more: More = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, envMap: room, envMapIntensity: 0.6, ...more });
  const coat = (glow = skin.glow, more: More = {}) =>
    new THREE.MeshPhysicalMaterial({
      map: maps.farbe, roughnessMap: maps.stoff, metalnessMap: maps.stoff, roughness: 1, metalness: 1, envMap: room, envMapIntensity: 0.7,
      ...(maps.relief ? { normalMap: maps.relief } : { bumpMap: maps.stoff, envMapIntensity: 0.62 }),
      ...(maps.licht && { emissive: '#ffffff', emissiveMap: maps.licht, emissiveIntensity: glow }),
      ...skin.mat, ...more,
    });
  /** where something broke */
  const inside = (roughness: number, glow = 0, more: More = {}) =>
    new THREE.MeshPhysicalMaterial({ map: maps.innen, normalMap: maps['innen-relief'], roughness, envMap: room, envMapIntensity: 0.7, ...(glow && { emissive: '#ffffff', emissiveMap: maps['innen-licht'] ?? maps.innen, emissiveIntensity: glow }), ...more });
  const box = (radius: number) => skinGeometry(1, radius, RAND);
  const brass = std('#c08a36', 0.3, 0.95), steel = std('#9aa2ac', 0.3, 0.95), copper = std('#a8622c', 0.34, 0.95), gold = std('#e8b64c', 0.24, 0.9);
  const ruby = std('#c00820', 0.06, 0, { clearcoat: 1, emissive: '#6a0010', emissiveIntensity: 0.7, side: THREE.DoubleSide });

  let kinds: Record<string, Kind> = {};
  /** what the die is made of: geometry and material, in its own measures */
  let parts = (): THREE.Object3D[] => [new THREE.Mesh(box(skin.radius), coat())];
  let run: ((dt: number, built: THREE.Object3D[], spin: number) => void) | undefined;

  if (id === 6) {
    const lumps = [0.1, 0.16, 0.22, 0.13, 0.19].map(lump), crumb = ['#b06d30', '#c98a48', '#8a4f1e'].map((c) => std(c, 0.95));
    kinds = {
      krume: { geos: lumps, mats: crumb, size: [0.018, 0.05], box: [0.8, 0.55, 0.7], density: 0.5, push: 1.25 },
      brocken: { geos: lumps, mats: crumb, size: [0.07, 0.15], box: [0.8, 0.55, 0.7], density: 0.5, push: 1.35 },
      guss: {
        geos: [0, 0.25, 0.5].map((bend) => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, bend), new THREE.Vector3(1, 0, 0)), 8, 0.3, 8)),
        mats: [std('#fff8ee', 0.45)], size: [0.05, 0.1], box: [1, 0.28, 0.3], density: 0.6, push: 1,
      },
      linse: { geos: [new THREE.SphereGeometry(1, 20, 14).scale(1, 0.55, 1)], mats: ['#d8202e', '#f28a1c', '#f2c81e', '#2f9e3c', '#2377d4', '#a63cc4'].map((c) => std(c, 0.14, 0, { clearcoat: 1 })), size: [0.045, 0.06], box: [0.5, 1, 1], round: 'disc', density: 0.6, push: 1 },
    };
  } else if (id === 7) {
    const button = buttonGeometry(), horn = std('#f3e6cb', 0.25, 0, { clearcoat: 0.7 }), yarn = std('#d2452f', 0.9);
    const curl = (k: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, i) => new THREE.Vector3((i - 2.5) * 0.45, 0.06 * (i % 2), Math.sin(i * k) * 0.42))), 28, 0.05, 5);
    const rag = () => cutOut(bowl(slab(shape(44, (i) => {
      const t = (i / 44) * TAU, r = (Math.abs(Math.cos(t)) ** 5 + Math.abs(Math.sin(t)) ** 5) ** -0.2 * (i % 2 ? 1 : 0.86) * rnd(0.94, 1.05);
      return [Math.cos(t) * r, Math.sin(t) * r * 0.75];
    }), 0.07, 0)), 0.11);
    kinds = {
      knopf: { geos: [button], mats: [horn], size: [0.06, 0.085], box: [0.16, 1, 1], round: 'disc', density: 0.8, push: 1.15 },
      faden: { geos: [0.9, 1.3, 1.9].map(curl), mats: [yarn, std('#e39a3c', 0.9), std('#2f5a92', 0.95)], size: [0.07, 0.13], box: [1, 0.06, 0.3], density: 0.1, push: 0.8 },
      fussel: { geos: [0.1, 0.16, 0.22].map(lump), mats: ['#23477a', '#3d6ba3', '#8fb0d6'].map((c) => std(c, 1)), size: [0.009, 0.02], box: [0.7, 0.7, 0.7], round: 'ball', density: 0.1, push: 1 },
      fetzen: { geos: Array.from({ length: 6 }, rag), mats: [[coat(), std('#7fa3cc', 1)]], size: [0.07, 0.13], box: [1, 0.08, 0.7], density: 0.15, push: 0.95 },
    };
    const stitch = merge(...[1, -1].map((k) => new THREE.TorusGeometry(0.024, 0.0055, 8, 20, Math.PI).rotateX(Math.PI / 2).scale(1, 1, 0.45).rotateZ((k * Math.PI) / 4).translate(0, 0, 0.006)));
    const sewn = button.clone().scale(0.083, 0.083, 0.083).rotateX(Math.PI / 2), at = pipsAt(0.508, 0.5);
    parts = () => [new THREE.Mesh(box(skin.radius), coat()), many(sewn, horn, at), many(stitch, yarn, at)];
  } else if (id === 8) {
    kinds = { eis: { geos: chips(0.16, 0.35, 0.5, 0.7, 0.45), mats: [[coat(0.3, { transparent: true, opacity: 0.96 }), inside(0.07, 0.17, { transparent: true, opacity: 0.92, clearcoat: 1 })]], size: [0.045, 0.14], box: [0.85, 0.35, 0.55], density: 0.9, push: 1.25, slip: 0.03, melt: '#123f4a' } };
  } else if (id === 2) {
    kinds = { harz: { geos: chips(0.09, 0.4, 0.55, 0.75, 0.5), mats: [[coat(), inside(0.08, 0.3, { clearcoat: 1, clearcoatRoughness: 0.03 })]], size: [0.03, 0.12], box: [0.85, 0.4, 0.55], density: 0.6, push: 1.1 } };
  } else if (id === 3) {
    const shine: More = { clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.55, iridescenceIOR: 1.45 }, night = std('#1c2436', 0.14, 0.55, shine), dusk = std('#2a2238', 0.14, 0.55, shine), setting = cup();
    kinds = {
      perle: { geos: [new THREE.SphereGeometry(1, 28, 18)], mats: [night, dusk], size: [0.035, 0.085], box: [1, 1, 1], round: 'ball', bounce: 0.72, density: 1.4, push: 1, slip: 0.25 },
      schuppe: { geos: [0, 1, 2, 3].map(() => cutOut(bowl(slab(shard(), 0.07, 0.015)), 0.1)), mats: [[coat(), std('#f6eff2', 0.16, 0.1, { clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 500] })]], size: [0.04, 0.12], box: [1, 0.06, 0.65], density: 0.6, push: 1.1 },
      fassung: { geos: [setting.clone().rotateX(-Math.PI / 2).scale(11.4, 11.4, 11.4)], mats: [gold], size: [0.06, 0.08], box: [0.2, 1, 1], round: 'disc', density: 2, push: 1 },
    };
    const pearl = new THREE.SphereGeometry(0.066, 32, 20).translate(0, 0, -0.03), at = pipsAt(0.502);
    parts = () => [new THREE.Mesh(box(skin.radius), coat()), many(setting, gold, at), many(pearl, night, at)];
  } else if (id === 9) {
    kinds = {
      scherbe: { geos: Array.from({ length: 10 }, () => cutOut(bowl(slab(shard(), 0.13, 0.035)), 0.15)), mats: [[coat(0), std('#f5b334', 0.26, 0.75, { emissive: '#6a3800', emissiveIntensity: 0.6 })]], size: [0.08, 0.2], box: [1, 0.11, 0.65], density: 1.6, push: 1 },
      blatt: { geos: [0, 1, 2].map(() => slab(shard(), 0.03, 0)), mats: [std('#ffc23c', 0.3, 0.7, { emissive: '#7a3c00', emissiveIntensity: 0.5 })], size: [0.02, 0.045], box: [1, 0.1, 0.65], density: 0.2, push: 1.3, light: true },
    };
  } else if (id === 4) {
    const moss = new THREE.MeshPhysicalMaterial({ map: maps.moos, normalMap: maps['moos-relief'], roughness: 0.98, envMap: room, envMapIntensity: 0.7 });
    kinds = {
      stein: { geos: chips(0.1, 0.5, 0.65, 0.8, 0.6, 0.7), mats: [[coat(0.9), inside(0.85)]], size: [0.02, 0.13], box: [0.8, 0.5, 0.55], density: 2, push: 0.95 },
      moos: { geos: [0.1, 0.16, 0.22].map((k) => around(lump(k), 0.12)), mats: [moss], size: [0.014, 0.05], box: [0.8, 0.5, 0.7], density: 0.2, push: 0.9 },
    };
    const tuft = around(lump(0.16), 0.12), up = new THREE.Vector3(0, 1, 0), o = new THREE.Object3D(), out = new THREE.Vector3(), at: THREE.Matrix4[] = [];
    for (let i = 0; i < MOSS.length; i += 4) {
      o.position.set(MOSS[i]!, MOSS[i + 1]!, MOSS[i + 2]!).divideScalar(1000);
      out.copy(o.position).sub(o.position.clone().clampScalar(-0.38, 0.38)).normalize();
      o.quaternion.setFromUnitVectors(up, out);
      o.rotateY(i * 2.4);
      o.scale.set(1, 0.62, 1).multiplyScalar(MOSS[i + 3]! / 10000);
      o.updateMatrix();
      at.push(o.matrix.clone());
    }
    parts = () => [new THREE.Mesh(box(skin.radius), coat()), many(tuft, moss, at)];
  } else if (id === 5) {
    // every piece cools down by itself: its own colour dims the light instead of the surface
    const cooling = (m: Mat) => {
      m.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance *= vColor;\n#endif');
      };
      m.customProgramCacheKey = () => 'cooling';
      return m;
    };
    kinds = { glut: { geos: chips(0.17, 0.5, 0.7, 0.85, 0.6), mats: [[cooling(coat()), cooling(inside(0.7, 1.7))]], size: [0.022, 0.12], box: [0.8, 0.5, 0.55], density: 1.6, push: 1.1, hot: true } };
  } else if (id === 10) {
    const coil = new THREE.CatmullRomCurve3(Array.from({ length: 97 }, (_, i) => new THREE.Vector3(Math.cos((i / 16) * TAU), (i / 96 - 0.5) * 3.4, Math.sin((i / 16) * TAU))));
    const screw: [number, number][] = [[0, 0.9], [0.4, 0.9], [0.5, 0.75], [0.5, 0.5], [0.22, 0.5], ...Array.from({ length: 12 }, (_, i): [number, number] => [i % 2 ? 0.17 : 0.24, 0.42 - i * 0.11]), [0, -0.95]];
    kinds = {
      rad: { geos: [9, 12, 15].map((t) => slab(gear(1, t), 0.16, 0.03)), mats: [brass, steel, copper], size: [0.09, 0.18], box: [0.11, 1, 1], round: 'disc', density: 3, push: 0.9 },
      schraube: { geos: [lathe(screw.reverse(), 16)], mats: [steel, brass], size: [0.06, 0.085], box: [0.9, 0.36, 0.36], round: 'disc', density: 3, push: 1.1 },
      rubin: { geos: [splint(0.7)], mats: [std('#c00820', 0.06, 0, { clearcoat: 1, emissive: '#6a0010', emissiveIntensity: 0.7, flatShading: true })], size: [0.03, 0.045], box: [0.8, 0.5, 0.6], density: 2, push: 1.1 },
      feder: { geos: [new THREE.TubeGeometry(coil, 150, 0.13, 7)], mats: [steel], size: [0.045, 0.06], box: [1.75, 1.05, 1.05], round: 'disc', bounce: 0.75, density: 1, push: 1.3 },
    };
    // a case with windows; behind them three wheels on every side that reach into each other
    const pane = (h: number, r: number) => {
      const s = new THREE.Shape();
      s.absarc(h - r, -h + r, r, -TAU / 4, 0, false).absarc(h - r, h - r, r, 0, TAU / 4, false).absarc(-h + r, h - r, r, TAU / 4, TAU / 2, false).absarc(-h + r, -h + r, r, TAU / 2, TAU * 0.75, false);
      s.closePath();
      return s;
    };
    const frame = pane(0.392, 0.085);
    frame.holes.push(pane(0.368, 0.068));
    const lip = new THREE.ExtrudeGeometry(frame, { depth: 0.1, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, 0.398);
    const M = 0.0109, set = [[-0.11, 0.11, 20, brass], [0.1446, -0.1446, 13, steel], [0.212, 0.167, 10, copper]] as const;
    const turns = set.map(([x, y, teeth], i) => {
      if (!i) return 0;
      const a = Math.atan2(y - set[0][1], x - set[0][0]), phase = (a * 20) / TAU;
      return a + Math.PI - ((0.5 - phase) * TAU) / teeth;
    });
    const wheel = set.map(([, , t], i) => new THREE.ExtrudeGeometry(gear(t * M, t), { depth: 0.024, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, 0.405 + (i ? 0 : 0.002)));
    const side = SIDES.map(([, x, y]) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, 0)));
    const hub = new THREE.CylinderGeometry(0.02, 0.026, 0.05, 20).rotateX(Math.PI / 2).translate(0, 0, 0.43), axle = (i: number) => hub.clone().translate(set[i]![0], set[i]![1], 0);
    const all = (g: THREE.BufferGeometry) => merge(...side.map((m) => g.clone().applyMatrix4(m)));
    const frames = all(merge(lip, axle(1), axle(2))), axles = all(axle(0));
    const post = lathe([[0.05, 0], [0.05, 0.06], [0.078, 0.075], [0.08, 0.1], [0.072, 0.109], [0.062, 0.104], [0.06, 0.09]], 32).rotateX(Math.PI / 2);
    const gem = lathe([[0, 0], [0.06, 0.004], [0.061, 0.012], [0.038, 0.032], [0, 0.032]], 8).toNonIndexed();
    gem.computeVertexNormals();
    gem.rotateX(Math.PI / 2);
    const plate = new THREE.MeshPhysicalMaterial({ map: maps.innen, normalMap: maps['innen-relief'], roughnessMap: maps['innen-stoff'], metalnessMap: maps['innen-stoff'], roughness: 1, metalness: 1, envMap: room, envMapIntensity: 0.7 });
    const core = skinGeometry(0.78, 0.012 * 0.78);
    const posts = pipsAt(0.392), gems = pipsAt(0.482), spot = new THREE.Matrix4(), turn = new THREE.Matrix4();
    const place = (w: THREE.InstancedMesh, i: number, a: number) => {
      side.forEach((m, k) => w.setMatrixAt(k, spot.copy(m).multiply(turn.makeRotationZ(a).setPosition(set[i]![0], set[i]![1], 0))));
      w.instanceMatrix.needsUpdate = true;
    };
    parts = () => {
      const wheels = set.map(([, , , m], i) => {
        const w = new THREE.InstancedMesh(wheel[i]!, m, 6);
        place(w, i, turns[i]!);
        return w;
      });
      return [new THREE.Mesh(skinGeometry(1, skin.radius), coat()), new THREE.Mesh(core, plate), new THREE.Mesh(frames, brass), new THREE.Mesh(axles, steel), many(post, gold, posts), many(gem, ruby, gems), ...wheels];
    };
    let clock = 0;
    run = (dt, built, spun) => {
      // at rest it ticks: a short step, a little too far and back
      clock += dt;
      const beat = clock * 3, e = clamp((beat % 1) / 0.28), idle = Math.floor(beat) + 1 - Math.exp(-7 * e) * Math.cos(e * 9) * (e < 1 ? 1 : 0);
      built.slice(-3).forEach((w, i) => place(w as THREE.InstancedMesh, i, turns[i]! + ((i ? -1 : 1) * (spun * 1.4 + idle * 0.5) * 6) / set[i]![2]));
    };
  }

  const air = AIR[id];
  const flake = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, envMap: room, envMapIntensity: 1, metalness: air?.metal ?? 0, roughness: air?.rough ?? 0.9, iridescence: air?.rainbow ?? 0, iridescenceIOR: 1.6 });
  return {
    maps: Object.values(maps),
    kinds,
    flake,
    build(size, radius) {
      const own: THREE.Object3D[] = id === 1 ? [new THREE.Mesh(skinGeometry(size * 1.006, radius), coat())] : parts();
      const mats: Mat[] = [], copies = new Map<THREE.Material, Mat>();
      for (const o of own as THREE.Mesh<THREE.BufferGeometry, Mat>[]) {
        let m = copies.get(o.material);
        if (!m) {
          m = o.material.clone() as Mat;
          m.transparent = true;
          m.opacity = 0;
          copies.set(o.material, m);
          mats.push(m);
        }
        o.material = m;
        o.castShadow = o.receiveShadow = true;
      }
      let object = own[0]!;
      if (id !== 1) {
        object = new THREE.Group().add(...own);
        object.scale.setScalar(size * 1.006);
      }
      const body: Body = { object, mats, skin: mats[0]!, glow: skin.glow };
      if (run) {
        // the works run with the throw and wind down by themselves
        const before = new THREE.Quaternion(), now = new THREE.Quaternion();
        let wind = 0, spun = 0;
        body.run = (dt) => {
          object.getWorldQuaternion(now);
          const spin = Math.min(40, dt > 0 ? before.angleTo(now) / dt : 0) * 1.5;
          before.copy(now);
          wind += (spin - wind) * (1 - Math.exp(-dt * (spin > wind ? 15 : 0.75)));
          spun += wind * dt;
          run!(dt, own, spun);
        };
      }
      return body;
    },
  };
}
export type Collide = typeof RAPIER_NS;
/** the body of a part for the physics */
export function bodyOf(R: Collide, k: Kind, s: number) {
  const [x, y, z] = k.box;
  const d = k.round === 'ball' ? R.ColliderDesc.ball(x * s) : k.round === 'disc' ? R.ColliderDesc.cylinder(x * s, y * s) : R.ColliderDesc.cuboid(x * s, y * s, z * s);
  d.setDensity(k.density).setRestitution(k.bounce ?? 0);
  return k.slip ? d.setFriction(k.slip).setFrictionCombineRule(R.CoefficientCombineRule.Min) : d;
}
export { pick };
