// The harbour town for Flutwacht: a quay with 40 or 60 portholes round a basin, a town on every side, a harbour at every corner.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { actionAt, type BoardSize } from '@tabletop/shared';
import { atOnce, type Steps } from '../bites';
import { AUTUMN, fir, LEAVES, lump, oak, shrub, type Tones } from '../grow';
import { cellOf, portholeSheet, type Porthole } from '../portholeArt';
import { EDGE_WOOD, makeWoodTexture } from '../textures';
import { harbourPlan, QUAY, type P2 } from './plan';
import { dress, guess, layPictures, stuffMaterial, type Stuff } from './stuff';

type P3 = [number, number, number];
const TAU = Math.PI * 2;
const HUE: Record<string, string> = { red: '#f73735', blue: '#2071ff', green: '#26c66a', yellow: '#ffda25', orange: '#ff8a24', purple: '#b65aff' };
let seed = 812;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a: number, b: number) => a + rnd() * (b - a);
const pick = <X,>(list: readonly X[]) => list[Math.floor(rnd() * list.length)]!;

// ---------- kit: a town is one mesh; frames place things on their side ----------

class Frame {
  constructor(readonly m = new THREE.Matrix4()) {}
  at(x: number, y: number, z: number, turn = 0, scale = 1) {
    return new Frame(this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(scale, scale, scale))));
  }
  tilt(rx: number, rz = 0) {
    return new Frame(this.m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz))));
  }
  get place() {
    return new THREE.Vector3().setFromMatrixPosition(this.m);
  }
}
class Bag {
  private parts: THREE.BufferGeometry[] = [];
  /** `real`: its faces show the material they are made of */
  constructor(private real = false) {}
  /** `stuff`: what it is made of, else its colour tells (only for a real one) */
  add(f: Frame, g: THREE.BufferGeometry, color: string, jitter = 0.04, stuff?: Stuff) {
    const h = g.index ? g.toNonIndexed() : g;
    const t = new THREE.Color(color).multiplyScalar(1 + between(-jitter, jitter));
    const n = h.getAttribute('position').count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set([t.r, t.g, t.b], i * 3);
    h.setAttribute('color', new THREE.BufferAttribute(c, 3));
    h.deleteAttribute('uv');
    if (this.real) dress(h, stuff ?? guess(color), 1.7);
    this.parts.push(h.applyMatrix4(f.m));
  }
  /** a shape that has its own colours */
  put(f: Frame, g: THREE.BufferGeometry) {
    this.parts.push(g.applyMatrix4(f.m));
  }
  /** a box standing on (x, y, z) */
  box(f: Frame, [x, y, z]: P3, [w, h, d]: P3, color: string, jitter?: number, stuff?: Stuff) {
    this.add(f, new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color, jitter, stuff);
  }
  rod(f: Frame, [x, y, z]: P3, r: number, h: number, color: string, top = r, sides = 8, stuff?: Stuff) {
    this.add(f, new THREE.CylinderGeometry(top, r, h, sides).translate(x, y + h / 2, z), color, undefined, stuff);
  }
  ball(f: Frame, [x, y, z]: P3, r: number, color: string, squash = 1, detail = 1) {
    this.add(f, new THREE.IcosahedronGeometry(r, detail).scale(1, squash, 1).translate(x, y, z), color);
  }
  /** a straight beam from a to b */
  beam(f: Frame, a: P3, b: P3, r: number, color: string) {
    const from = new THREE.Vector3(...a);
    const way = new THREE.Vector3(...b).sub(from);
    const g = new THREE.CylinderGeometry(r, r, way.length(), 5).translate(0, way.length() / 2, 0);
    if (this.real) g.setAttribute('local', g.getAttribute('position').clone());
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...a);
    this.add(f, g, color);
  }
  mesh(material: THREE.Material) {
    const o = new THREE.Mesh(mergeGeometries(this.parts)!, material);
    this.parts.forEach((g) => g.dispose());
    o.castShadow = o.receiveShadow = true;
    return o;
  }
}
const lathe = (points: P2[], sides: number) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
const prism = (points: P2[], depth: number) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });
  return g.translate(0, 0, -depth / 2);
};

const BEAM = '#7b4a2a';
const WHITE = '#fff8ea';
const GLASS = '#4d86a3';
const LIT = '#ffe2a0';
const FLOWERS = ['#ff5f7e', '#ffd23f', '#ffffff', '#ff8f3f', '#c47bff'];

/** paving stones or wall blocks, light enough to be tinted */
function stones(rows: number, cols: number, base: string, gap: string, round: number) {
  const el = document.createElement('canvas');
  el.width = el.height = 512;
  const c = el.getContext('2d')!;
  c.fillStyle = gap;
  c.fillRect(0, 0, 512, 512);
  const [w, h] = [512 / cols, 512 / rows];
  const tint = new THREE.Color();
  for (let r = 0; r < rows; r++)
    for (let i = -1; i < cols; i++) {
      // the stone that crosses the edge has the same tone on both sides
      const tone = 0.9 + 0.2 * (((Math.sin(r * 91.7 + ((i + cols) % cols) * 47.3) * 9999) % 1) ** 2);
      c.fillStyle = '#' + tint.set(base).multiplyScalar(tone).getHexString();
      c.beginPath();
      c.roundRect(i * w + (r % 2 ? w / 2 : 0) + 2, r * h + 2, w - 4, h - 4, round);
      c.fill();
      if (i === cols - 1 && r % 2) {
        c.beginPath();
        c.roundRect(-w / 2 + 2, r * h + 2, w - 4, h - 4, round);
        c.fill();
      }
    }
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const slab = (outer: P2[], h: number, hole?: P2[], bevel = 0) => {
  const to = (p: P2[]) => p.map(([x, z]) => new THREE.Vector2(x, -z));
  const s = new THREE.Shape(to(outer));
  if (hole) s.holes = [new THREE.Path(to(hole).reverse())];
  return new THREE.ExtrudeGeometry(s, { depth: h - bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 }).rotateX(-Math.PI / 2);
};

// ---------- houses ----------

interface HouseLook {
  w: number;
  d: number;
  floors: number;
  wall: string;
  roof: string;
  /** which way the roof looks: its slope or its gable to the water */
  gable: 'slope' | 'front' | 'stepped';
  timber: boolean;
  shutters: string;
  shop?: string;
}
const FLOOR = 0.34;

function windowAt(bag: Bag, f: Frame, x: number, y: number, z: number, side: 1 | -1, look: { shutters: string }, k = 1) {
  const out = side * 0.008;
  bag.box(f, [x, y - 0.012, z], [0.125 * k, 0.165 * k, 0.018], WHITE, 0);
  bag.box(f, [x, y, z + out], [0.098 * k, 0.138 * k, 0.012], rnd() < 0.25 ? LIT : GLASS, 0.1);
  bag.box(f, [x, y, z + out * 1.7], [0.012, 0.134 * k, 0.01], WHITE, 0);
  bag.box(f, [x, y + 0.07 * k, z + out * 1.7], [0.094 * k, 0.012, 0.009], WHITE, 0);
  for (const s of [-1, 1]) bag.box(f, [x + s * 0.087 * k, y - 0.006, z + out * 0.6], [0.042 * k, 0.15 * k, 0.014], look.shutters);
  if (side < 0 && rnd() < 0.55) {
    bag.box(f, [x, y - 0.045, z + side * 0.03], [0.14 * k, 0.032, 0.045], BEAM);
    for (let i = 0; i < 5; i++) bag.ball(f, [x + (i - 2) * 0.027 * k, y - 0.004, z + side * 0.034], 0.017, i % 2 ? pick(FLOWERS) : '#5aa845', 1, 0);
  }
}
/** a slope of tiles from the eaves up to the ridge; `run` outwards, `rise` upwards */
function tiles(bag: Bag, f: Frame, length: number, run: number, rise: number, color: string) {
  const rows = 6;
  const slope = Math.hypot(run, rise);
  const lean = Math.atan2(rise, run);
  for (let r = 0; r < rows; r++) {
    const u = (r + 0.5) / rows;
    const g = new THREE.BoxGeometry(length - (r % 2) * 0.008, 0.022, (slope / rows) * 1.22).rotateX(0.07 - lean).translate(0, rise * u + 0.012, -run * (1 - u));
    bag.add(f, g, color, 0.09);
  }
}
/** `over`: how far the eaves stand out, `ends`: how far the ridge does */
function roofOn(bag: Bag, f: Frame, w: number, d: number, rise: number, color: string, wall: string, over = 0.05, ends = over) {
  // ridge along x
  bag.add(f, prism([[-d / 2, 0], [d / 2, 0], [0, rise]], w).rotateY(Math.PI / 2), wall, 0.04);
  const run = d / 2 + over;
  const up = rise * (run / (d / 2));
  const base = f.at(0, rise - up, 0);
  tiles(bag, base, w + 2 * ends, run, up, color);
  tiles(bag, base.at(0, 0, 0, Math.PI), w + 2 * ends, run, up, color);
  bag.add(f, new THREE.CylinderGeometry(0.022, 0.022, w + 2 * ends + 0.01, 7).rotateZ(Math.PI / 2).translate(0, rise + 0.02, 0), new THREE.Color(color).multiplyScalar(0.8).getStyle());
}
interface Smoke {
  at: THREE.Vector3;
}
function chimney(bag: Bag, f: Frame, x: number, y: number, z: number, smoke: Smoke[]) {
  bag.box(f, [x, y, z], [0.085, 0.24, 0.085], '#a85f47');
  bag.box(f, [x, y + 0.23, z], [0.108, 0.028, 0.108], '#c98468');
  bag.rod(f, [x, y + 0.255, z], 0.024, 0.04, '#5b3a30');
  smoke.push({ at: f.at(x, y + 0.32, z).place });
}
function awning(bag: Bag, f: Frame, x: number, y: number, z: number, w: number, color: string, drop = 0.075, out = 0.2) {
  const n = Math.max(4, Math.round(w / 0.07));
  for (let i = 0; i < n; i++) {
    const X = x + ((i + 0.5) / n - 0.5) * w;
    const c = i % 2 ? WHITE : color;
    const lean = Math.atan2(drop, out);
    bag.add(f, new THREE.BoxGeometry(w / n, 0.012, Math.hypot(out, drop)).rotateX(-lean).translate(X, y - drop / 2, z - out / 2), c, 0.02);
    bag.add(f, new THREE.CylinderGeometry(w / n / 2, w / n / 2, 0.012, 10, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(X, y - drop, z - out), c, 0.02);
  }
}
/** a house with its front at z = 0, looking to -z */
function house(bag: Bag, f: Frame, look: HouseLook, smoke: Smoke[]) {
  const { w, d, floors } = look;
  const h = floors * FLOOR + 0.06;
  bag.box(f, [0, 0, d / 2], [w + 0.01, 0.07, d + 0.03], '#a2937d');
  bag.box(f, [0, 0.05, d / 2], [w, h - 0.05, d], look.wall, 0.04);
  const faces: [number, 1 | -1][] = [[0, -1], [d, 1]];
  const cols = w > 0.72 ? 3 : 2;
  const door = Math.floor(rnd() * cols);
  const colX = (i: number) => ((i + 0.5) / cols - 0.5) * w * 0.94;
  for (const [z, side] of faces) {
    for (let fl = 0; fl < floors; fl++)
      for (let i = 0; i < cols; i++) {
        const x = colX(i);
        if (fl === 0 && i === door) {
          bag.box(f, [x, 0.03, z], [0.15, 0.265, 0.022], WHITE, 0);
          bag.box(f, [x, 0.03, z + side * 0.01], [0.115, 0.24, 0.014], look.shutters);
          bag.box(f, [x, 0.2, z + side * 0.017], [0.075, 0.045, 0.008], LIT);
          bag.ball(f, [x + 0.04, 0.14, z + side * 0.022], 0.009, '#ffcf5a', 1, 0);
          bag.box(f, [x, 0, z + side * 0.045], [0.18, 0.035, 0.08], '#8f8270');
        } else if (fl === 0 && look.shop && side < 0) {
          bag.box(f, [x, 0.09, z], [w / cols - 0.06, 0.19, 0.02], BEAM);
          bag.box(f, [x, 0.1, z - 0.008], [w / cols - 0.09, 0.165, 0.014], LIT);
        } else windowAt(bag, f, x, fl * FLOOR + 0.14, z, side, look);
      }
    if (look.timber) {
      const out = z + side * 0.006;
      for (let fl = 1; fl <= floors; fl++) bag.box(f, [0, fl * FLOOR + 0.012, out], [w + 0.012, 0.034, 0.022], BEAM);
      for (let i = 0; i <= cols; i++) bag.box(f, [(i / cols - 0.5) * (w - 0.02), 0.06, out], [0.036, h - 0.06, 0.026], BEAM);
      for (const s of [-1, 1]) bag.beam(f, [s * (w / 2 - 0.03), h - FLOOR + 0.03, out], [s * (w / 2 - 0.13), h - 0.03, out], 0.013, BEAM);
    } else bag.box(f, [0, h - 0.03, z + side * 0.004], [w + 0.01, 0.035, 0.03], WHITE);
  }
  if (look.shop) {
    awning(bag, f, 0, 0.36, -0.005, w * 0.92, look.shop);
    bag.beam(f, [w / 2 - 0.05, 0.5, 0], [w / 2 - 0.05, 0.5, -0.15], 0.008, '#2b333b');
    bag.box(f, [w / 2 - 0.05, 0.38, -0.105], [0.014, 0.11, 0.1], look.shop);
  }
  const top = f.at(0, h, d / 2);
  if (look.gable === 'slope') {
    const rise = d * 0.62;
    roofOn(bag, top, w, d, rise, look.roof, look.wall, 0.05, 0.012);
    if (rnd() < 0.7) {
      const x = w > 0.72 ? pick([-0.18, 0.18]) : 0;
      const g = top.at(x, rise * 0.32, -d * 0.26);
      bag.box(g, [0, -0.05, 0], [0.2, 0.2, 0.2], look.wall, 0.04);
      windowAt(bag, g, 0, -0.005, -0.1, -1, look, 0.85);
      roofOn(bag, g.at(0, 0.15, 0, Math.PI / 2), 0.22, 0.2, 0.12, look.roof, look.wall, 0.025);
    }
    chimney(bag, top, w * 0.28, rise * 0.45, d * 0.16, smoke);
  } else {
    const rise = w * 0.66;
    roofOn(bag, top.at(0, 0, 0, Math.PI / 2), d, w, rise, look.roof, look.wall, 0.014, look.gable === 'front' ? 0.06 : 0.02);
    windowAt(bag, top, 0, 0.06, -d / 2 - 0.003, -1, look, 0.9);
    windowAt(bag, top, 0, 0.06, d / 2 + 0.003, 1, look, 0.9);
    if (look.gable === 'stepped') {
      const n = 5;
      for (let i = 0; i < n; i++) {
        const half = (w / 2 + 0.005) * (1 - i / n);
        for (const s of [-1, 1]) {
          bag.box(top, [s * (half - w / n / 4), (rise / n) * i - 0.01, -d / 2 - 0.004], [w / n / 2 + 0.03, rise / n + 0.06, 0.05], look.wall, 0);
          bag.box(top, [s * (half - w / n / 4), (rise / n) * (i + 1) + 0.048, -d / 2 - 0.004], [w / n / 2 + 0.045, 0.018, 0.066], WHITE);
        }
      }
      bag.ball(top, [0, rise + 0.11, -d / 2], 0.028, '#ffcf5a');
    } else {
      // a hoist under the gable
      bag.beam(top, [0, rise * 0.72, -d / 2], [0, rise * 0.72, -d / 2 - 0.17], 0.013, BEAM);
      bag.beam(top, [0, rise * 0.72, -d / 2 - 0.15], [0, rise * 0.72 - 0.16, -d / 2 - 0.15], 0.004, '#e8d8b0');
    }
    chimney(bag, top, w * 0.2, rise * 0.42, d * 0.2, smoke);
  }
}

// ---------- things that stand about ----------

/** a tree of the height h */
function tree(bag: Bag, f: Frame, x: number, z: number, h: number) {
  const kind = rnd();
  bag.put(f.at(x, 0, z), kind < 0.3 ? fir(rnd, h * 1.12, rnd() < 0.5 ? 0 : 1) : oak(rnd, h, kind < 0.4 ? AUTUMN : pick(LEAVES)));
}
/** a bush that fits into a circle of radius r */
function bush(bag: Bag, f: Frame, x: number, z: number, r: number) {
  bag.put(f.at(x, 0, z), shrub(rnd, r, pick(LEAVES)));
}
/** flowers with petals, each with room around it */
function flowerbed(bag: Bag, f: Frame, x: number, z: number, wide: number, deep: number) {
  const set: P2[] = [];
  for (let q = 0; q < 60 && set.length < 7; q++) {
    const [X, Z] = [x + between(-wide, wide), z + between(-deep, deep)];
    if (set.some(([a, b]) => Math.hypot(a - X, b - Z) < 0.046)) continue;
    set.push([X, Z]);
    const h = between(0.045, 0.07);
    const bloom = pick(FLOWERS);
    const turn = between(0, 6);
    bag.beam(f, [X, 0.015, Z], [X, h, Z], 0.0035, '#4f9433');
    for (let p = 0; p < 5; p++) bag.ball(f, [X + 0.0095 * Math.cos(turn + p * 1.257), h + 0.002, Z + 0.0095 * Math.sin(turn + p * 1.257)], 0.0085, bloom, 0.55, 0);
    bag.ball(f, [X, h + 0.005, Z], 0.0065, bloom === '#ffd23f' ? '#f08a2c' : '#ffc93a', 0.8, 0);
    for (const e of [-1, 1]) bag.add(f, new THREE.ConeGeometry(0.006, 0.03, 3).rotateZ(-e * 0.5).translate(X + e * 0.0085, 0.032, Z), '#5fa83f');
  }
}
function lamp(bag: Bag, f: Frame, x: number, z: number) {
  bag.rod(f, [x, 0, z], 0.034, 0.05, '#27323c', 0.026);
  bag.rod(f, [x, 0.04, z], 0.013, 0.46, '#27323c');
  bag.beam(f, [x - 0.05, 0.45, z], [x + 0.05, 0.45, z], 0.007, '#27323c');
  bag.rod(f, [x, 0.5, z], 0.026, 0.07, '#ffe39a', 0.036, 6);
  bag.rod(f, [x, 0.57, z], 0.046, 0.035, '#27323c', 0.004, 6);
}
function barrel(bag: Bag, f: Frame, x: number, z: number, y = 0) {
  bag.add(f, new THREE.LatheGeometry([[0, 0], [0.062, 0], [0.076, 0.085], [0.062, 0.17], [0, 0.17]].map(([a, b]) => new THREE.Vector2(a, b)), 12).translate(x, y, z), '#a0632f', 0.08);
  for (const h of [0.035, 0.125]) bag.rod(f, [x, y + h, z], 0.0745, 0.015, '#4b4f55', 0.0745, 12);
}
/** an open crate of slats, filled to the brim or closed with a lid */
function crate(bag: Bag, f: Frame, x: number, z: number, y = 0, s = 0.15, goods?: string) {
  const g = f.at(x, y, z, between(-0.3, 0.3));
  const h = s * 0.78;
  const t = s * 0.07;
  const slat = (h - 0.02 * s) / 3;
  bag.box(g, [0, 0, 0], [s * 0.9, h * (goods ? 0.72 : 0.98), s * 0.9], '#6d4526', 0.02);
  for (let k = 0; k < 4; k++) {
    const e = g.at(0, 0, 0, (k * Math.PI) / 2);
    for (let q = 0; q < 3; q++) bag.box(e, [0, 0.01 * s + q * slat, -s / 2 + t * 0.95], [s - 2 * t, slat * 0.84, t], ['#d09a5c', '#c68b4c', '#d6a468'][(q + k) % 3]!, 0.05);
    bag.box(e, [s / 2 - t, 0, -s / 2 + t], [t * 2, h * 1.03, t * 2], '#a56d38', 0.05);
  }
  if (!goods) {
    for (let q = 0; q < 4; q++) bag.box(g, [0, h, (q - 1.5) * s * 0.25], [s * 1.02, t, s * 0.235], q % 2 ? '#d09a5c' : '#c68b4c', 0.05);
    return;
  }
  // round fruit: nine side by side, four in the hollows on top
  const b = s * 0.135;
  for (let i = 0; i < 9; i++) bag.ball(g, [((i % 3) - 1) * b * 2, h * 0.72 + b * 0.9, (Math.floor(i / 3) - 1) * b * 2], b, goods, 1, 1);
  for (let i = 0; i < 4; i++) bag.ball(g, [((i % 2) - 0.5) * b * 2, h * 0.72 + b * 2.25, (Math.floor(i / 2) - 0.5) * b * 2], b, goods, 1, 1);
}
const COATS = ['#d9483b', '#2f6fb0', '#e8a92e', '#4c9a55', '#8b5bb5', '#f0efe6', '#d9739a'];
function person(bag: Bag, f: Frame) {
  const coat = pick(COATS);
  bag.rod(f, [0, 0, 0], 0.042, 0.03, '#3a2e2a', 0.042);
  bag.rod(f, [0, 0.025, 0], 0.046, 0.115, coat, 0.027, 8);
  bag.ball(f, [0, 0.168, 0], 0.031, pick(['#f2c9a0', '#d9a273', '#9a6a45']));
  const hat = rnd();
  if (hat < 0.4) {
    bag.rod(f, [0, 0.183, 0], 0.046, 0.008, '#e3bd6d', 0.046, 12);
    bag.rod(f, [0, 0.188, 0], 0.027, 0.024, '#e3bd6d', 0.022);
  } else bag.ball(f, [0, 0.18, -0.006], 0.032, hat < 0.7 ? pick(COATS) : '#5b3a24', 0.75);
  for (const s of [-1, 1]) bag.beam(f, [s * 0.03, 0.125, 0], [s * 0.05, 0.065, 0.018], 0.01, coat);
}
/** what lies in a tray of the market, about the origin on y = 0; the tray is 0.13 wide and 0.17 deep */
type Goods = 'apples' | 'oranges' | 'bananas' | 'grapes' | 'melons' | 'carrots' | 'lemons' | 'fish' | 'salmon' | 'crabs' | 'rubies' | 'crystals' | 'sapphires' | 'loaves' | 'baguettes' | 'cheese';
function lay(bag: Bag, g: Frame, goods: Goods) {
  const heap = (r: number, put: (f: Frame, i: number) => void) => {
    // a full layer and a smaller one in its hollows
    const [cols, rows] = [Math.floor(0.128 / (2 * r)), Math.floor(0.168 / (2 * r))];
    let i = 0;
    for (let l = 0; l < 2; l++) for (let a = 0; a < cols - l; a++) for (let b = 0; b < rows - l; b++) put(g.at((a - (cols - l - 1) / 2) * 2 * r, r * (0.95 + l * 1.42), (b - (rows - l - 1) / 2) * 2 * r, between(0, 6)), i++);
  };
  if (goods === 'apples') heap(0.021, (f, i) => {
    bag.ball(f, [0, 0, 0], 0.021, i % 4 === 1 ? '#8cc63f' : pick(['#e0322b', '#d42a2a', '#ec4a34']), 0.9, 2);
    bag.beam(f, [0, 0.015, 0], [0.003, 0.027, 0], 0.0018, '#5b3a20');
    bag.add(f, new THREE.SphereGeometry(0.008, 5, 4).scale(1, 0.25, 0.55).translate(0.009, 0.024, 0), '#4f9b3a');
  });
  if (goods === 'oranges') heap(0.021, (f) => {
    bag.ball(f, [0, 0, 0], 0.021, pick(['#ff8f1f', '#ff9d2e', '#fb8216']), 0.97, 2);
    bag.add(f, new THREE.ConeGeometry(0.005, 0.004, 5).translate(0, 0.0215, 0), '#4f8a30');
  });
  if (goods === 'lemons') heap(0.018, (f) => {
    bag.add(f, new THREE.IcosahedronGeometry(0.0165, 2).scale(1.25, 0.95, 0.95), pick(['#ffe03a', '#ffd61f']));
    for (const e of [-1, 1]) bag.add(f, new THREE.ConeGeometry(0.006, 0.009, 6).rotateZ(-e * Math.PI / 2).translate(e * 0.022, 0, 0), '#f4cc22');
  });
  if (goods === 'bananas') for (let i = 0; i < 5; i++) {
    const h = g.at(i % 2 ? 0.03 : -0.03, 0.008 + (i > 3 ? 0.022 : 0), -0.05 + Math.floor(i / 2) * 0.05, between(-0.3, 0.3));
    for (let q = 0; q < 4; q++) {
      const f = h.at(0, 0.004 + q * 0.0025, (q - 1.5) * 0.0125).tilt((q - 1.5) * 0.16);
      for (let k = 0; k < 5; k++) {
        const at = (u: number): P3 => [-0.03 + 0.06 * u, 0.019 * (2 * u - 1) ** 2, 0];
        bag.beam(f, at(k / 5), at((k + 1) / 5), k === 0 || k === 4 ? 0.0052 : 0.0072, '#ffd83a');
      }
      bag.ball(f, [0.031, 0.02, 0], 0.0045, '#6b4a22', 1, 0);
    }
    bag.ball(h, [-0.032, 0.027, 0], 0.008, '#8a6a2a', 1, 0);
  }
  if (goods === 'grapes') for (let i = 0; i < 6; i++) {
    const f = g.at(i % 2 ? 0.032 : -0.032, 0.012, -0.055 + Math.floor(i / 2) * 0.055, between(-0.5, 0.5));
    const hue = i % 3 === 2 ? '#a9d14a' : '#7a3fb0';
    for (const [x, y, z] of [[-0.02, 0, 0], [-0.006, 0, 0.009], [-0.006, 0, -0.009], [0.008, 0, 0.013], [0.008, 0, 0], [0.008, 0, -0.013], [0.021, 0, 0.007], [0.021, 0, -0.007], [0.001, 0.012, 0.005], [0.001, 0.012, -0.006], [0.014, 0.012, 0]] as const) bag.ball(f, [x, y, z], 0.0085, hue, 1, 1);
    bag.beam(f, [0.022, 0.006, 0], [0.036, 0.014, 0], 0.002, '#5b7a2a');
  }
  if (goods === 'melons') {
    for (const [x, z] of [[-0.03, 0.045], [0.034, 0.04]] as const) {
      const f = g.at(x, 0.03, z, between(0, 6));
      bag.ball(f, [0, 0, 0], 0.032, '#3f8f3c', 0.94, 2);
      for (let q = 0; q < 7; q++) bag.add(f, new THREE.TorusGeometry(0.0312, 0.0022, 4, 12, Math.PI).rotateZ(-Math.PI / 2).scale(1, 0.95, 1).rotateY((q * TAU) / 7), '#1f5a2a');
    }
    // cut open in front
    for (const [x, turn] of [[-0.033, 0.3], [0.03, -0.25]] as const) {
      const f = g.at(x, 0.001, -0.035, turn);
      const slice = (r: number, w: number, color: string) => bag.add(f, new THREE.CylinderGeometry(r, r, w, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0.0005, 0), color, 0);
      slice(0.034, 0.018, '#3f8f3c');
      slice(0.031, 0.0195, '#f4f2d0');
      slice(0.0285, 0.021, '#ef4048');
      for (const e of [-1, 1]) for (const [a, b] of [[-0.013, 0.008], [0, 0.012], [0.013, 0.008]] as const) bag.ball(f, [a, b, e * 0.0105], 0.0018, '#2a1a16', 1, 0);
    }
  }
  if (goods === 'carrots') for (let i = 0; i < 8; i++) {
    const f = g.at(-0.046 + (i % 5) * 0.023 + (i > 4 ? 0.022 : 0), 0.011 + (i > 4 ? 0.017 : 0), between(-0.006, 0.006), between(-0.08, 0.08));
    bag.add(f, new THREE.CylinderGeometry(0.0105, 0.002, 0.095, 9).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, -0.02), pick(['#ff7f1f', '#f5741a']));
    for (const e of [-0.4, 0, 0.4]) bag.beam(f, [0, 0, 0.028], [e * 0.03, 0.01, 0.068], 0.0036, pick(['#4f9b3a', '#5fae42']));
  }
  if (goods === 'fish' || goods === 'salmon') {
    bag.box(g, [0, 0, 0], [0.126, 0.012, 0.166], '#eaf7fb', 0);
    for (let i = 0; i < 14; i++) bag.box(g.at(between(-0.055, 0.055), 0.009, between(-0.075, 0.075), between(0, 3)), [0, 0, 0], [0.013, 0.009, 0.011], '#d6eef6', 0.05);
    const [back, belly] = goods === 'fish' ? ['#5f8fae', '#dfe9ee'] : ['#e8805f', '#ffd0bd'];
    for (let i = 0; i < 4; i++) {
      const f = g.at(-0.003, 0.024, -0.06 + i * 0.04, 0.16);
      bag.add(f, new THREE.SphereGeometry(0.02, 12, 8).scale(2.0, 0.62, 0.78), back);
      bag.add(f, new THREE.SphereGeometry(0.019, 12, 8).scale(1.9, 0.55, 0.78).translate(-0.001, -0.0015, -0.003), belly);
      bag.add(f, prism([[0, 0], [0.024, 0.016], [0.018, 0], [0.024, -0.016]], 0.005).rotateX(Math.PI / 2).translate(0.034, 0.002, 0), back);
      bag.add(f, prism([[-0.008, 0], [0.012, 0], [0.01, 0.011]], 0.003).translate(0, 0.009, 0), back);
      bag.ball(f, [-0.028, 0.0065, -0.006], 0.0032, '#1e2a30', 1, 1);
    }
  }
  if (goods === 'crabs') for (let i = 0; i < 4; i++) {
    const f = g.at(i % 2 ? 0.032 : -0.032, 0.014, i < 2 ? -0.042 : 0.04, between(-0.4, 0.4));
    bag.add(f, new THREE.SphereGeometry(0.019, 12, 7).scale(1.15, 0.55, 0.85), '#e5532f');
    for (const e of [-1, 1]) {
      for (const z of [-0.004, 0.005, 0.013]) bag.beam(f, [e * 0.017, 0, z], [e * 0.031, -0.01, z + 0.004], 0.0024, '#c94222');
      bag.beam(f, [e * 0.015, 0.002, -0.01], [e * 0.024, 0.003, -0.022], 0.0034, '#c94222');
      bag.add(f, new THREE.SphereGeometry(0.008, 8, 6).scale(0.8, 0.6, 1.2).translate(e * 0.02, 0.003, -0.029), '#f0633c');
      bag.beam(f, [e * 0.006, 0.006, -0.013], [e * 0.006, 0.014, -0.016], 0.0015, '#c94222');
      bag.ball(f, [e * 0.006, 0.0155, -0.0165], 0.0032, '#1e1a18', 1, 1);
    }
  }
  if (goods === 'rubies' || goods === 'sapphires') {
    // cut stones on a velvet cushion: a flat table, slanting facets, a point below
    bag.box(g, [0, 0, 0], [0.126, 0.014, 0.166], goods === 'rubies' ? '#3b2a5c' : '#5c2436', 0);
    const hues = goods === 'rubies' ? ['#ff3d5e', '#e5284a', '#ff6a3d'] : ['#2f8bff', '#35c4ff', '#24c98a'];
    for (let i = 0; i < 12; i++) {
      const k = i % 5 === 0 ? 1.25 : 1;
      const f = g.at(-0.04 + (i % 3) * 0.04, 0.023, -0.06 + Math.floor(i / 3) * 0.04, between(0, 1)).tilt(between(-0.25, 0.1), between(-0.2, 0.2));
      const hue = new THREE.Color(hues[(i + Math.floor(i / 3)) % 3]!);
      bag.add(f, new THREE.CylinderGeometry(0.0085 * k, 0.0145 * k, 0.007 * k, 8).translate(0, 0.0035 * k, 0), hue.clone().lerp(new THREE.Color('#ffffff'), 0.2).getStyle(), 0.02);
      bag.add(f, new THREE.CylinderGeometry(0.0087 * k, 0.0087 * k, 0.0008, 8).translate(0, 0.0072 * k, 0), hue.clone().lerp(new THREE.Color('#ffffff'), 0.62).getStyle(), 0);
      bag.add(f, new THREE.ConeGeometry(0.0145 * k, 0.013 * k, 8).rotateX(Math.PI).translate(0, -0.0065 * k, 0), hue.getStyle(), 0.02);
    }
  }
  if (goods === 'crystals') for (let i = 0; i < 5; i++) {
    const f = g.at([-0.034, 0.034, 0, -0.034, 0.034][i]!, 0, [-0.052, -0.046, 0.002, 0.052, 0.056][i]!, between(0, 6));
    const hue = ['#a56bff', '#39d0c4', '#ff7ac0', '#7fd6ff', '#ffc53a'][i]!;
    bag.put(f, lump(rnd, 0.024, ['#6b6460', '#7f7770', '#958c82'], { squash: 0.45, rough: 0.3, long: 1.1 }));
    for (let q = 0; q < 6; q++) {
      const h = q ? between(0.018, 0.034) : 0.05;
      const w = q ? 0.0052 : 0.0078;
      const c = f.at(q ? 0.011 * Math.cos(q * 1.26) : 0, 0.006, q ? 0.011 * Math.sin(q * 1.26) : 0).tilt(q ? 0.45 * Math.sin(q * 1.26) : 0, q ? -0.45 * Math.cos(q * 1.26) : 0);
      bag.rod(c, [0, 0, 0], w * 0.86, h * 0.75, hue, w, 6);
      bag.rod(c, [0, h * 0.75, 0], w, h * 0.3, new THREE.Color(hue).lerp(new THREE.Color('#ffffff'), 0.4).getStyle(), 0.0006, 6);
    }
  }
  if (goods === 'loaves') for (let i = 0; i < 6; i++) {
    const f = g.at(i % 2 ? 0.031 : -0.031, 0.013, -0.055 + Math.floor(i / 2) * 0.055, between(-0.2, 0.2));
    bag.add(f, new THREE.SphereGeometry(0.026, 14, 8).scale(1.05, 0.68, 0.88), pick(['#c9803a', '#b86f2e', '#d08d45']));
    for (const e of [-0.011, 0, 0.011]) bag.add(f, new THREE.SphereGeometry(0.01, 6, 4).scale(0.22, 0.2, 1.05).rotateY(0.4).translate(e, 0.0165 - Math.abs(e) * 0.13, 0), '#f2d19a', 0);
  }
  if (goods === 'baguettes') for (let i = 0; i < 7; i++) {
    const f = g.at(-0.045 + (i % 4) * 0.03 + (i > 3 ? 0.015 : 0), 0.012 + (i > 3 ? 0.019 : 0), 0, between(-0.05, 0.05));
    bag.add(f, new THREE.CapsuleGeometry(0.0125, 0.125, 4, 9).rotateX(Math.PI / 2), pick(['#d1893f', '#c57b34', '#dc9a50']));
    for (let q = 0; q < 4; q++) bag.add(f, new THREE.SphereGeometry(0.009, 6, 4).scale(1, 0.22, 0.3).rotateY(0.5).translate(0, 0.0122, -0.045 + q * 0.03), '#f6d8a4', 0);
  }
  if (goods === 'cheese') {
    for (const [x, z, y] of [[-0.028, 0.045, 0], [-0.028, 0.045, 0.024], [0.034, 0.05, 0]] as const) {
      bag.rod(g, [x, y, z], 0.029, 0.022, '#f0b83a', 0.029, 20);
      bag.rod(g, [x, y + 0.0215, z], 0.0265, 0.0016, '#ffd76a', 0.0265, 20);
    }
    for (const [x, turn] of [[-0.03, 0.3], [0.032, -0.5]] as const) {
      const f = g.at(x, 0, -0.04, turn);
      bag.add(f, prism([[-0.026, -0.018], [0.026, -0.018], [0.0, 0.032]], 0.026).rotateX(-Math.PI / 2).translate(0, 0.013, 0), '#ffd24a', 0);
      for (const [a, b] of [[-0.012, 0.018], [0.004, 0.009], [0.014, 0.019]] as const) bag.add(f, new THREE.CylinderGeometry(0.0042, 0.0042, 0.001, 10).rotateX(Math.PI / 2).translate(a, b, 0.0183), '#dfa324', 0);
    }
  }
}
/** a market stall with three slanting trays */
function stall(bag: Bag, f: Frame, color: string, goods: [Goods, Goods, Goods]) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) bag.rod(f, [a * 0.245, 0, b * 0.12], 0.012, b < 0 ? 0.35 : 0.42, BEAM);
  bag.box(f, [0, 0.12, -0.02], [0.5, 0.02, 0.23], '#c68b4c');
  bag.box(f, [0, 0, -0.125], [0.466, 0.119, 0.014], color, 0.02);
  for (let i = 0; i < 6; i++) bag.box(f, [(i - 2.5) * 0.08, 0.004, -0.134], [0.04, 0.114, 0.006], WHITE, 0.01);
  goods.forEach((what, i) => {
    const g = f.at((i - 1) * 0.155, 0.166, -0.03).tilt(-0.3);
    bag.box(g, [0, -0.012, 0], [0.14, 0.012, 0.18], '#a56d38');
    for (const s of [-1, 1]) {
      bag.box(g, [s * 0.0715, -0.014, 0], [0.009, 0.034, 0.194], '#d09a5c');
      bag.box(g, [0, -0.013, s * 0.0925], [0.134, 0.031, 0.009], '#c68b4c');
    }
    // a prop under the high end
    bag.box(f, [(i - 1) * 0.155, 0.14, 0.05], [0.1, 0.036, 0.012], '#8a5a30');
    lay(bag, g, what);
  });
  awning(bag, f, 0, 0.45, 0.14, 0.56, color, 0.09, 0.3);
}
function flagLine(bag: Bag, f: Frame, a: P3, b: P3) {
  const n = 9;
  const at = (u: number): P3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 0.35 * u * (1 - u) * Math.hypot(b[0] - a[0], b[2] - a[2]) * 0.35, a[2] + (b[2] - a[2]) * u];
  for (let i = 0; i < n; i++) {
    bag.beam(f, at(i / n), at((i + 1) / n), 0.004, '#f4ead0');
    const [x, y, z] = at((i + 0.5) / n);
    bag.add(f, prism([[-0.035, 0], [0.035, 0], [0, -0.08]], 0.006).translate(x, y, z), Object.values(HUE)[i % 6]!, 0.04);
  }
}

// ---------- landmarks ----------

interface Moving {
  o: THREE.Object3D;
  tick(t: number): void;
}
/** the town hall: gable house and clock tower with a copper roof */
function townHall(bag: Bag, f: Frame, smoke: Smoke[]) {
  house(bag, f.at(0.47, 0, 0.04), { w: 0.97, d: 0.62, floors: 2, wall: '#fbe3b0', roof: '#c9493c', gable: 'slope', timber: false, shutters: '#2f6a70' }, smoke);
  const t = f.at(-0.32, 0, 0.3);
  bag.box(t, [0, 0, 0], [0.56, 0.1, 0.56], '#a2937d');
  // the clock stands clear of the roof beside it
  bag.box(t, [0, 0.08, 0], [0.48, 0.4, 0.48], '#f3d9a4', 0);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) bag.box(t.at(0, 0, 0, (i * Math.PI) / 2), [s * 0.225, 0.08, -0.225], [0.06, 0.4, 0.06], '#e2bf85', 0);
  const u = t.at(0, 0.2, 0);
  bag.box(u, [0, 0.08, 0], [0.48, 1.32, 0.48], '#f3d9a4', 0);
  for (const y of [0.5, 0.92, 1.38]) bag.box(u, [0, y, 0], [0.53, 0.04, 0.53], WHITE);
  for (let i = 0; i < 4; i++) {
    const g = u.at(0, 0, 0, (i * Math.PI) / 2);
    for (const s of [-1, 1]) bag.box(g, [s * 0.225, 0.08, -0.225], [0.06, 1.32, 0.06], '#e2bf85', 0);
    if (i !== 3) windowAt(bag, g, 0, 0.66, -0.243, -1, { shutters: '#2f6a70' });
    bag.add(g, new THREE.CylinderGeometry(0.17, 0.17, 0.03, 28).rotateX(Math.PI / 2).translate(0, 1.165, -0.245), '#e8b440');
    bag.add(g, new THREE.CylinderGeometry(0.143, 0.143, 0.03, 28).rotateX(Math.PI / 2).translate(0, 1.165, -0.252), '#fffaf0');
    for (let k = 0; k < 12; k++) bag.box(g, [0.115 * Math.sin((k * TAU) / 12), 1.158 + 0.115 * Math.cos((k * TAU) / 12), -0.269], [0.012, 0.014, 0.006], '#33291f');
    bag.beam(g, [0, 1.165, -0.271], [-0.045, 1.225, -0.271], 0.009, '#33291f');
    bag.beam(g, [0, 1.165, -0.271], [0.085, 1.2, -0.271], 0.007, '#33291f');
    bag.rod(g, [0.19, 1.42, -0.19], 0.028, 0.26, WHITE);
    bag.add(g, prism([[-0.27, 0], [0.27, 0], [0, 0.16]], 0.03).translate(0, 1.7, -0.245), '#f3d9a4');
  }
  // the bell hangs from a yoke between the posts
  bag.box(u, [0, 1.612, 0], [0.4, 0.04, 0.045], '#7b4a2a');
  for (const s of [-1, 1]) bag.beam(u, [s * 0.19, 1.63, -0.19], [s * 0.19, 1.63, 0.19], 0.014, '#7b4a2a');
  for (const x of [-0.022, 0.022]) bag.box(u, [x, 1.585, 0], [0.009, 0.07, 0.052], '#4b4f55');
  const bell: P2[] = [[0, 0.112], [0.018, 0.112], [0.036, 0.104], [0.045, 0.09], [0.05, 0.062], [0.057, 0.036], [0.07, 0.016], [0.084, 0.004], [0.084, -0.004], [0.074, -0.002], [0.052, 0.03], [0.04, 0.085], [0, 0.095]];
  bag.add(u, lathe(bell.reverse(), 24).scale(1.12, 1.12, 1.12).translate(0, 1.474, 0), '#f0b73c', 0);
  for (const [h, w] of [[0.066, 0.0525], [0.026, 0.0665]] as const) bag.add(u, new THREE.TorusGeometry(w * 1.12, 0.0045, 5, 24).rotateX(Math.PI / 2).translate(0, 1.474 + h * 1.12, 0), '#c98a24', 0);
  bag.beam(u, [0, 1.57, 0], [0, 1.468, 0], 0.005, '#4b4f55');
  bag.ball(u, [0, 1.462, 0], 0.017, '#4b4f55', 1, 2);
  bag.box(u, [0, 1.67, 0], [0.54, 0.035, 0.54], WHITE);
  bag.add(u, new THREE.ConeGeometry(0.4, 0.62, 4, 3).rotateY(Math.PI / 4).translate(0, 2.0, 0), '#4fa58c', 0.04);
  bag.rod(u, [0, 2.28, 0], 0.008, 0.2, '#e8b440');
  bag.ball(u, [0, 2.33, 0], 0.032, '#ffcf5a');
  bag.box(u, [0.03, 2.42, 0], [0.13, 0.05, 0.008], '#ffcf5a');
}
/** a windmill whose sails turn */
function mill(bag: Bag, f: Frame, group: THREE.Group, material: THREE.Material): Moving {
  const g = f.at(0, 0, 0.42);
  bag.rod(g, [0, 0, 0], 0.4, 0.12, '#a2937d', 0.38, 12);
  bag.rod(g, [0, 0.1, 0], 0.33, 1.0, '#fff4dc', 0.21, 12);
  bag.rod(g, [0, 0.5, 0], 0.43, 0.03, '#a86c38', 0.43, 16);
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    bag.rod(g, [0.41 * Math.cos(a), 0.53, 0.41 * Math.sin(a)], 0.009, 0.1, '#a86c38');
    bag.beam(g, [0.41 * Math.cos(a), 0.62, 0.41 * Math.sin(a)], [0.41 * Math.cos(a + TAU / 16), 0.62, 0.41 * Math.sin(a + TAU / 16)], 0.008, '#a86c38');
    if (i % 2) bag.beam(g, [0.3 * Math.cos(a), 0.3, 0.3 * Math.sin(a)], [0.4 * Math.cos(a), 0.5, 0.4 * Math.sin(a)], 0.014, '#a86c38');
  }
  bag.add(g, new THREE.SphereGeometry(0.25, 14, 7, 0, TAU, 0, Math.PI / 2).scale(1, 1.05, 1).translate(0, 1.09, 0), '#c9493c', 0.04);
  windowAt(bag, g, 0, 0.72, -0.27, -1, { shutters: '#2f6fb0' });
  bag.box(g, [0, 0.03, -0.355], [0.15, 0.27, 0.04], '#2f6fb0');
  const sails = new Bag();
  const o0 = new Frame();
  sails.add(o0, new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10).rotateX(Math.PI / 2).translate(0, 0, 0.04), '#6d4327');
  for (let i = 0; i < 4; i++) {
    const s = new Frame(new THREE.Matrix4().makeRotationZ((i * Math.PI) / 2));
    sails.box(s, [0, 0, 0], [0.03, 0.72, 0.024], '#8a5a30');
    sails.box(s, [0.068, 0.17, 0], [0.12, 0.53, 0.008], '#fff8e6');
    for (let k = 0; k < 6; k++) sails.box(s, [0.068, 0.17 + k * 0.104, -0.006], [0.13, 0.012, 0.014], '#8a5a30');
    sails.box(s, [0.13, 0.17, 0], [0.012, 0.53, 0.014], '#8a5a30');
  }
  const hub = new THREE.Group();
  hub.applyMatrix4(g.at(0, 1.14, -0.33).m);
  const wheel = sails.mesh(material);
  hub.add(wheel);
  group.add(hub);
  return { o: wheel, tick: (t) => (wheel.rotation.z = t * 0.55) };
}
/** the shipyard: a hull on the stocks and a crane that swings its load */
function yard(bag: Bag, f: Frame, group: THREE.Group, material: THREE.Material): Moving {
  const s = f.at(-0.42, 0, 0.42);
  bag.box(s, [0, 0, 0], [1.3, 0.03, 0.62], '#c9a673');
  for (let i = 0; i < 6; i++) bag.box(s, [-0.5 + i * 0.2, 0.02, 0], [0.05, 0.07, 0.5], '#96602f');
  bag.box(s, [0, 0.09, 0], [1.1, 0.05, 0.05], '#7b4a2a');
  const width = (u: number) => 0.21 * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.93)) ** 0.7;
  const rib = (u: number, k: number): P3 => [-0.52 + u * 1.08, 0.13 + 0.28 * k ** 1.7 + 0.07 * (2 * u - 1) ** 2, width(u) * Math.sin((k * Math.PI) / 2)];
  for (let i = 0; i <= 9; i++) for (const e of [-1, 1]) for (let k = 0; k < 4; k++) {
    const a = rib(i / 9, k / 4);
    const b = rib(i / 9, (k + 1) / 4);
    bag.beam(s, [a[0], a[1], e * a[2]], [b[0], b[1], e * b[2]], 0.013, '#dba561');
  }
  // the first planks are on
  for (const e of [-1, 1]) for (const k of [0.25, 0.4, 0.55]) for (let i = 0; i < 9; i++) {
    if (k === 0.55 && i > 4) continue;
    const a = rib(i / 9, k);
    const b = rib((i + 1) / 9, k);
    bag.beam(s, [a[0], a[1], e * (a[2] + 0.012)], [b[0], b[1], e * (b[2] + 0.012)], 0.021, '#b9783d');
  }
  const c = f.at(0.72, 0, 0.36);
  bag.box(c, [0, 0, 0], [0.36, 0.06, 0.36], '#a2937d');
  for (const a of [-1, 1]) for (const b of [-1, 1]) bag.beam(c, [a * 0.14, 0.05, b * 0.14], [a * 0.06, 0.78, b * 0.06], 0.02, '#8a5a30');
  for (const y of [0.25, 0.5]) for (const a of [-1, 1]) {
    bag.beam(c, [-0.12, y, a * 0.115], [0.12, y + 0.14, a * 0.1], 0.011, '#8a5a30');
    bag.beam(c, [a * 0.115, y, -0.12], [a * 0.1, y + 0.14, 0.12], 0.011, '#8a5a30');
  }
  const arm = new Bag();
  const o = new Frame();
  arm.box(o, [0, 0, 0.04], [0.2, 0.17, 0.24], '#d9553a');
  arm.box(o, [0, 0.165, 0.04], [0.25, 0.03, 0.29], '#8e3222');
  arm.box(o, [0, 0.04, -0.085], [0.12, 0.08, 0.012], LIT);
  arm.beam(o, [0, 0.06, -0.05], [0, 0.5, -0.62], 0.02, '#8a5a30');
  arm.beam(o, [0, 0.17, 0.12], [0, 0.5, -0.6], 0.006, '#e8d8b0');
  arm.beam(o, [0, 0.49, -0.61], [0, 0.02, -0.61], 0.005, '#e8d8b0');
  arm.box(o, [0, -0.12, -0.61], [0.17, 0.14, 0.17], '#c68b4c');
  const swing = new THREE.Group();
  swing.applyMatrix4(c.at(0, 0.78, 0).m);
  const top = arm.mesh(material);
  swing.add(top);
  group.add(swing);
  for (let i = 0; i < 5; i++) bag.add(f, new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8).rotateZ(Math.PI / 2).translate(0.75, 0.035 + (i > 2 ? 0.06 : 0), 0.63 + (i % 3) * 0.072 + (i > 2 ? 0.036 : 0)), '#b9783d');
  return { o: top, tick: (t) => (top.rotation.y = 0.75 * Math.sin(t * 0.28)) };
}
/** the market: stalls round a fountain */
function market(bag: Bag, f: Frame, group: THREE.Group, time: { value: number }) {
  stall(bag, f.at(-0.78, 0, 0.42, 0.25), '#d9483b', ['oranges', 'apples', 'bananas']);
  stall(bag, f.at(0.78, 0, 0.42, -0.25), '#2f6fb0', ['fish', 'crabs', 'salmon']);
  stall(bag, f.at(-0.42, 0, 1.0), '#4c9a55', ['rubies', 'crystals', 'sapphires']);
  stall(bag, f.at(0.42, 0, 1.0), '#e8a92e', ['loaves', 'baguettes', 'cheese']);
  const g = f.at(0, 0, 0.42);
  const [stone, light, dark] = ['#cbbca2', '#e4d8bf', '#a99b86'];
  const turned = (points: P2[], color: string, sides = 32) => bag.add(g, lathe(points, sides), color, 0);
  // a step, the basin with its broad rim, a baluster, two bowls and a golden fish of a ball on top
  turned([[0.33, 0], [0.33, 0.026], [0.3, 0.028]], dark);
  turned([[0.292, 0.02], [0.292, 0.04], [0.276, 0.05], [0.272, 0.108]], stone);
  turned([[0.272, 0.104], [0.296, 0.112], [0.3, 0.128], [0.293, 0.136], [0.243, 0.136], [0.236, 0.128], [0.236, 0.03], [0, 0.03]], light);
  for (let i = 0; i < 12; i++) bag.box(g.at(0, 0, 0, (i * TAU) / 12), [0, 0.048, 0.273], [0.024, 0.058, 0.02], light, 0);
  turned([[0.075, 0.03], [0.075, 0.125], [0.05, 0.14], [0.034, 0.165], [0.047, 0.2], [0.045, 0.222], [0.026, 0.25], [0.034, 0.268]], stone, 20);
  turned([[0.034, 0.262], [0.09, 0.274], [0.135, 0.298], [0.15, 0.32], [0.146, 0.326], [0.134, 0.322], [0.1, 0.3], [0, 0.29]], light);
  turned([[0.036, 0.29], [0.026, 0.325], [0.018, 0.355], [0.026, 0.385]], stone, 16);
  turned([[0.022, 0.38], [0.054, 0.39], [0.074, 0.41], [0.07, 0.415], [0.05, 0.402], [0, 0.398]], light, 24);
  bag.rod(g, [0, 0.396, 0], 0.013, 0.03, '#e8b440', 0.009, 10);
  bag.ball(g, [0, 0.436, 0], 0.017, '#ffcf5a', 1, 2);
  const water = (geometry: THREE.BufferGeometry, body: string) => {
    const o = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time },
      vertexShader: 'varying vec2 u; varying vec3 p; void main(){ u=uv; p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float time; varying vec2 u; varying vec3 p;
float hash(vec2 q){ return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5); }
float noise(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
void main(){ vec4 c; ${body} gl_FragColor=c;
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    }));
    o.applyMatrix4(g.m);
    o.renderOrder = 3;
    group.add(o);
  };
  // pools: rings run out from where the water falls in
  const pool = (r: number, y: number, fall: number) => water(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2).translate(0, y, 0), `
  float l=length(p.xz), a=atan(p.z,p.x), w=abs(l-${fall.toFixed(3)});
  float ring=sin(w*260.-time*7.)*exp(-w*26.);
  float s=noise(p.xz*34.+time*.5)+.5*noise(p.xz*70.-time*.8);
  c=vec4(mix(vec3(.05,.42,.55),vec3(.22,.74,.8),smoothstep(.4,1.2,s))+.16*ring,.9);
  c.rgb=mix(c.rgb,vec3(1.),.75*smoothstep(.02,.0,w)*smoothstep(.35,.75,noise(vec2(a*9.,time*5.))+.15));`);
  pool(0.238, 0.112, 0.19);
  pool(0.137, 0.317, 0.095);
  // thin veils fall over the rim of each bowl, torn into strands towards the bottom
  const veil = (r: number, y: number, out: number, drop: number) => {
    const pts: P2[] = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      return [r + out * t, y + 0.012 * Math.sin(Math.PI * Math.min(1, t * 2.4)) * (1 - t) - drop * t * t];
    });
    water(lathe(pts, 48), `
  float a=u.x*${(r * 420).toFixed(1)}, t=u.y;
  float n=noise(vec2(a,t*3.-time*4.5))*.65+noise(vec2(a*2.3,t*7.-time*7.))*.35;
  float strand=smoothstep(.34+.2*t,.62+.12*t,n);
  c=vec4(mix(vec3(.55,.86,.93),vec3(1.),strand),(.16+.72*strand)*smoothstep(0.,.05,t)*smoothstep(1.,.93,t));`);
  };
  veil(0.147, 0.323, 0.043, 0.21);
  veil(0.071, 0.412, 0.024, 0.094);
}
/** the old harbour fort with its guns */
function fort(bag: Bag, f: Frame) {
  const g = f.at(0, 0, 0.55);
  const wall = '#b9a98d'; // cut stone by its colour
  const crown = (x: number, z: number, r: number, h: number) => {
    bag.rod(g, [x, 0, z], r * 1.08, h, wall, r, 18);
    bag.rod(g, [x, h - 0.06, z], r, 0.08, '#cbbca0', r * 1.13, 18);
    for (let i = 0; i < 10; i++) bag.box(g.at(x, h, z, (i * TAU) / 10), [0, 0, r * 1.02], [r * 0.34, 0.09, 0.07], '#cbbca0');
  };
  crown(-0.55, 0, 0.27, 0.72);
  crown(0.55, 0, 0.27, 0.72);
  bag.box(g, [0, 0, 0], [0.9, 0.46, 0.26], wall);
  for (let i = 0; i < 5; i++) bag.box(g, [-0.32 + i * 0.16, 0.46, -0.1], [0.09, 0.08, 0.06], '#cbbca0');
  bag.box(g, [0, 0, -0.132], [0.24, 0.3, 0.02], '#6b3b1e');
  for (const x of [-0.55, 0.55]) {
    bag.rod(g, [x, 0.72, 0], 0.01, 0.55, '#8a5a30');
    bag.box(g, [x + 0.12, 1.08, 0], [0.22, 0.14, 0.01], '#d9483b');
    bag.box(g, [x, 0.42, -0.272], [0.05, 0.12, 0.03], '#33291f');
  }
}

/** a small thing on the coping beside each action field, telling what it does */
function actionProp(bag: Bag, f: Frame, action: string) {
  if (action === 'cannon') {
    // a ship's gun on a stone platform: it looks out over the basin, its shot and a bucket beside it
    f = f.at(0, 0, -0.028);
    const [oak, plank, iron, brass] = ['#a5562f', '#7d3d20', '#333a43', '#d99a35'];
    bag.box(f, [0, -0.045, 0.048], [0.4, 0.062, 0.2], '#bdae93', 0);
    bag.box(f, [0, 0.017, 0.048], [0.375, 0.014, 0.19], '#ddd0b5', 0);
    const g = f.at(-0.055, 0.031, 0.045);
    // two stepped cheeks on axles
    const cheek: P2[] = [[-0.08, 0.018], [0.075, 0.018], [0.075, 0.05], [0.045, 0.05], [0.045, 0.066], [0.014, 0.066], [0.014, 0.084], [-0.062, 0.084], [-0.08, 0.07]];
    for (const s of [-1, 1]) {
      bag.add(g, prism(cheek.map(([z, y]): P2 => [-z, y]), 0.017).rotateY(Math.PI / 2).translate(s * 0.041, 0, 0), oak, 0.02);
      bag.box(g, [s * 0.0505, 0.028, -0.004], [0.003, 0.007, 0.13], iron, 0);
      bag.add(g, new THREE.TorusGeometry(0.013, 0.004, 6, 14, Math.PI).rotateY(Math.PI / 2).translate(s * 0.041, 0.086, -0.028), iron, 0);
    }
    bag.box(g, [0, 0.02, 0], [0.068, 0.014, 0.13], plank);
    for (const z of [-0.052, 0.048]) {
      bag.box(g, [0, 0.014, z], [0.132, 0.015, 0.017], plank);
      for (const s of [-1, 1]) {
        const wheel = (r: number, w: number, x: number, color: string) => bag.add(g, new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(s * x, 0.0225, z), color, 0);
        wheel(0.0225, 0.015, 0.0625, plank);
        wheel(0.0165, 0.017, 0.0625, oak);
        wheel(0.007, 0.024, 0.0625, iron);
      }
    }
    // the barrel, turned: button, breech, rings, a long taper, the swell at its mouth
    const barrel = (points: P2[], color: string) => bag.add(g.at(0, 0.094, -0.022).tilt(-Math.PI / 2 + 0.13), lathe(points, 24), color, 0);
    barrel([[0, -0.128], [0.009, -0.126], [0.0125, -0.118], [0.009, -0.11], [0.007, -0.104], [0.024, -0.1], [0.035, -0.092], [0.036, -0.03], [0.032, -0.026], [0.03, 0.03], [0.027, 0.034], [0.0235, 0.118], [0.03, 0.134], [0.031, 0.142], [0.027, 0.148], [0.0165, 0.148]], iron);
    barrel([[0.0165, 0.1478], [0, 0.1478]], '#0d0f12');
    for (const [y, r] of [[-0.09, 0.0355], [-0.028, 0.0345], [0.032, 0.0295], [0.112, 0.0245]] as const) barrel([[r, y - 0.005], [r + 0.003, y - 0.004], [r + 0.003, y + 0.004], [r, y + 0.005]], brass);
    bag.add(g, new THREE.CylinderGeometry(0.0085, 0.0085, 0.104, 12).rotateZ(Math.PI / 2).translate(0, 0.088, -0.028), iron, 0);
    // wedge under the breech
    bag.box(g, [0, 0.034, 0.052], [0.04, 0.012, 0.04], '#c68b4c');
    // a rack of shot: four and one on top
    const rack = f.at(0.105, 0.031, 0.05);
    const r = 0.0225;
    for (const s of [-1, 1]) {
      bag.box(rack, [s * 0.0505, 0, 0], [0.008, 0.016, 0.109], oak);
      bag.box(rack, [0, 0, s * 0.0505], [0.093, 0.015, 0.008], plank);
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) bag.ball(rack, [a * r, r, b * r], r * 0.99, iron, 1, 2);
    bag.ball(rack, [0, r * 2.414, 0], r * 0.99, iron, 1, 2);
    return;
  }
  bag.rod(f, [0, 0, 0], 0.036, 0.03, '#6d4327');
  bag.rod(f, [0, 0, 0], 0.014, action === 'wind' ? 0.44 : 0.27, '#fff2ca');
  if (action === 'wind') for (let i = 0; i < 4; i++) bag.add(f, new THREE.CylinderGeometry(0.034 - i * 0.006, 0.04 - i * 0.006, 0.055, 12).rotateZ(-Math.PI / 2 + 0.22).translate(0.045 + i * 0.053, 0.41 - i * 0.011, 0), i % 2 ? '#ffffff' : '#ff6a3d');
  else if (action === 'ring') {
    for (let i = 0; i < 8; i++) bag.add(f, new THREE.TorusGeometry(0.066, 0.023, 8, 4, TAU / 8).rotateZ((i * TAU) / 8).translate(0, 0.22, -0.02), i % 2 ? '#ffffff' : '#f0602a', 0);
  } else if (action === 'gull') {
    bag.ball(f, [0, 0.31, 0], 0.045, '#ffffff', 0.8);
    bag.ball(f, [0, 0.355, -0.035], 0.027, '#ffffff');
    bag.add(f, new THREE.ConeGeometry(0.01, 0.04, 6).rotateX(-Math.PI / 2).translate(0, 0.352, -0.075), '#ff9a2e');
    for (const s of [-1, 1]) bag.add(f, new THREE.SphereGeometry(0.045, 8, 6).scale(0.3, 0.55, 1.15).translate(s * 0.038, 0.315, 0.016), '#9fb0bc');
  } else if (action === 'tug') {
    bag.beam(f, [0, 0.12, 0], [0, 0.29, 0], 0.013, '#3a444e');
    bag.beam(f, [-0.05, 0.245, 0], [0.05, 0.245, 0], 0.011, '#3a444e');
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      const b = Math.PI + ((i + 1) / 6) * Math.PI;
      bag.beam(f, [0.07 * Math.cos(a), 0.19 + 0.07 * Math.sin(a), 0], [0.07 * Math.cos(b), 0.19 + 0.07 * Math.sin(b), 0], 0.012, '#3a444e');
    }
  } else for (let i = 0; i < 3; i++) bag.add(f, new THREE.TorusGeometry(0.032, 0.012, 6, 10, Math.PI).translate(-0.056 + i * 0.056, 0.2, 0), '#1fc7a0');
}

// ---------- the board ----------

export interface Harbour {
  group: THREE.Group;
  /** the lamp of the lighthouse; not in the group, as one more light makes every surface in the room compile again */
  glow: THREE.PointLight;
  tick(t: number): void;
}

export const buildHarbour = (board: BoardSize, azimuth: number): Harbour => atOnce(layHarbour(board, azimuth));

/** the same in small steps, to be spread over many frames */
export function* layHarbour(board: BoardSize, azimuth: number): Steps<Harbour> {
  yield* layPictures();
  seed = 812;
  const plan = harbourPlan(board);
  const { colors, n, R, edge, axis, corner, shore, half } = plan;
  const group = new THREE.Group();
  const ticks: ((t: number) => void)[] = [];
  const time = { value: 0 };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
  const glow = new THREE.PointLight('#ffc05a', 4, 5, 1.8);
  let bag = new Bag();
  /** what has gathered so far becomes one mesh */
  const flush = () => {
    group.add(bag.mesh(paint));
    bag = new Bag();
  };
  const ground = new Frame();
  const smoke: Smoke[] = [];
  const show = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], y = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.y = y;
    o.castShadow = o.receiveShadow = true;
    group.add(o);
    return o;
  };
  /** x along the street, z away from the middle, 0 at height `l` */
  const side = (a: number, l: number, y = QUAY) => new Frame(new THREE.Matrix4().makeRotationY(-a + Math.PI / 2)).at(0, y, l);

  // tray, sea bed, quay and land
  const wood = makeWoodTexture(EDGE_WOOD, 0.16);
  const bend = (cx: number, cy: number, r: number, from: number): P2[] => Array.from({ length: 7 }, (_, i) => [cx + r * Math.cos(from - (i / 6) * (Math.PI / 2)), cy + r * Math.sin(from - (i / 6) * (Math.PI / 2))]);
  const rail = (profile: P2[], repeat = 1) => {
    const N = 720;
    const rings = profile.map(([l]) => plan.loop(l, N));
    const mid = plan.loop(edge + 0.2, N);
    const run = [0];
    for (let i = 1; i <= N; i++) run.push(run[i - 1]! + Math.hypot(mid[i % N]![0] - mid[i - 1]![0], mid[i % N]![1] - mid[i - 1]![1]));
    // a whole number of pictures round the board
    const k = Math.round(run[N]! * repeat) / run[N]!;
    const [pos, uv, index]: number[][] = [[], [], []];
    let v = 0;
    profile.forEach(([l, y], j) => {
      if (j) v += Math.hypot(l - profile[j - 1]![0], y - profile[j - 1]![1]);
      for (let i = 0; i <= N; i++) {
        pos!.push(rings[j]![i % N]![0], y, rings[j]![i % N]![1]);
        uv!.push(run[i]! * k, v * repeat);
        if (j && i) {
          const a = (j - 1) * (N + 1) + i - 1;
          index!.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos!, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv!, 2));
    g.setIndex(index!);
    g.computeVertexNormals();
    const nor = g.getAttribute('normal');
    for (let j = 0; j < profile.length; j++) {
      const [a, b] = [j * (N + 1), j * (N + 1) + N];
      const w = new THREE.Vector3().fromBufferAttribute(nor, a).add(new THREE.Vector3().fromBufferAttribute(nor, b)).normalize();
      nor.setXYZ(a, w.x, w.y, w.z);
      nor.setXYZ(b, w.x, w.y, w.z);
    }
    return g;
  };
  wood.repeat.set(1, 1);
  show(rail([[edge + 0.02, -0.75], [edge + 0.02, 0.1], ...bend(edge + 0.1, 0.19, 0.08, Math.PI), ...bend(edge + 0.32, 0.19, 0.08, Math.PI / 2), [edge + 0.4, 0.1], [edge + 0.4, -0.7], [edge + 0.39, -0.77]], 0.16), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 }));
  show(rail([[edge + 0.012, 0.18], [edge + 0.012, 0.285], ...bend(edge + 0.03, 0.29, 0.018, Math.PI), ...bend(edge + 0.09, 0.29, 0.018, Math.PI / 2), [edge + 0.108, 0.285], [edge + 0.108, 0.25]]), new THREE.MeshStandardMaterial({ color: '#d9a24a', roughness: 0.35, metalness: 0.85 }));
  show(slab(plan.loop(edge + 0.05), 0.02), new THREE.MeshStandardMaterial({ color: '#1c6f86' }), -0.31);
  const cobble = stones(9, 9, '#eadcc0', '#a89878', 14);
  cobble.repeat.set(0.75, 0.75);
  const block = stones(4, 3, '#cbbba0', '#8a7b66', 6);
  block.repeat.set(0.7, 1.6);
  const paving = [new THREE.MeshStandardMaterial({ map: cobble, roughness: 0.92 }), new THREE.MeshStandardMaterial({ map: block, roughness: 0.95 })];
  /** the paving follows the board, so it runs on from one slab to the next */
  const paved = (g: THREE.BufferGeometry) => {
    const [p, n, uv] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('uv')];
    for (let i = 0; i < p.count; i++) if (n.getY(i) > 0.9) uv.setXY(i, p.getX(i), -p.getZ(i));
    return g;
  };
  show(paved(slab(plan.loop(R + 0.52), QUAY + 0.6, plan.loop(R - 0.52))), paving, -0.6);
  // coping stones along both edges
  for (const [l, s] of [[R - 0.5, 1], [R + 0.5, 0]] as const) {
    const count = Math.round((l * TAU) / 0.3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      const [x, z] = plan.on(a, l);
      const [u, v] = plan.on(a + 0.01, l);
      // on the outside only where water follows, not where the town begins
      if (!s && axis.some((b) => x * Math.cos(b) + z * Math.sin(b) > 0 && Math.abs(z * Math.cos(b) - x * Math.sin(b)) < half + 0.05)) continue;
      bag.box(ground.at(x, QUAY - 0.02, z, -Math.atan2(v - z, u - x)), [0, 0, 0], [(l * TAU * 1.07) / count - 0.015, 0.05, 0.1], '#ded0b4', 0.06);
    }
  }

  // the towns
  const TOWNS = ['hall', 'yard', 'market', 'mill', 'fort', 'market'] as const;
  const WALLS = ['#fff1d6', '#ffe0b3', '#f7cdb2', '#dcebec', '#fbe7a8', '#f2b79c', '#cfe3c8', '#f6d9e0'];
  const ROOFS = ['#d8573a', '#e07b3c', '#c9453f', '#3d86a8', '#b8503a', '#5a7f8c'];
  const SHUTTERS = ['#2f6a70', '#3f7f4a', '#a8423a', '#2f6fb0', '#7b4a2a', '#d98a2e'];
  for (const [k, a] of axis.entries()) {
    yield;
    const deep = edge - R - 0.52;
    /** the gardens begin behind the houses */
    const YARD = 1.18;
    const land = side(a, R + 0.52, 0);
    /** how deep the land is at x: its corners are round like the tray */
    const back = (x: number) => {
      let z = deep + 0.01;
      while (plan.level(...world(x, z)) > edge + 0.005) z -= 0.004;
      return z;
    };
    const world = (x: number, z: number): P2 => {
      const p = land.at(x, 0, z).place;
      return [p.x, p.z];
    };
    /** where the quay ends at x */
    const kerb = (x: number) => {
      let z = 0.02;
      while (plan.level(...world(x, z)) > R + 0.5) z -= 0.004;
      return z;
    };
    const rows = Array.from({ length: 41 }, (_, i) => half - (i / 40) * 2 * half);
    // a hair lower than the quay and only just under its edge
    const g = slab([...rows.map((x): P2 => [-x, kerb(x)]), ...rows.map((x): P2 => [x, back(x)])], QUAY + 0.6).applyMatrix4(land.at(0, -0.603, 0).m);
    show(paved(g), paving);
    const f = side(a, R + 0.52);
    // gardens behind the houses
    {
      const lawn = (inset: number, h: number, color: string) => {
        const line = rows.map((x): P2 => [x * (1 - inset / half), back(x) - inset]);
        const front = Math.min(...line.map((p) => p[1])) - 0.02;
        bag.add(f, slab([[-line[0]![0], Math.min(front, YARD)], [line[0]![0], Math.min(front, YARD)], ...line], h), color, 0.02);
      };
      lawn(0.02, 0.022, '#cdbf9f');
      lawn(0.045, 0.034, '#8cc152');
    }
    const garden = f.at(0, 0.034, 0);
    const town = TOWNS[k]!;
    const LAND = { hall: [-0.68, 1.0], yard: [-1.15, 1.02], market: [-1.12, 1.12], mill: [-0.5, 0.5], fort: [-0.9, 0.9] }[town] as P2;
    const front = 0.54;
    if (town === 'hall') townHall(bag, f.at(0, 0, front), smoke);
    if (town === 'market') market(bag, f.at(0, 0, 0.12), group, time);
    if (town === 'fort') fort(bag, f.at(0, 0, 0.2));
    if (town === 'yard') ticks.push(yard(bag, f.at(0, 0, 0.3), group, paint).tick);
    if (town === 'mill') ticks.push(mill(bag, f.at(0, 0, front - 0.02), group, paint).tick);
    // houses to both sides of the landmark, no two alike beside each other
    let last = '';
    for (const [from, to] of [[-half + 0.08, LAND[0] - 0.08], [LAND[1] + 0.08, half - 0.08]] as const) {
      const count = Math.max(1, Math.round((to - from) / 0.72));
      const w0 = (to - from) / count;
      for (let i = 0; i < count; i++) {
        const w = w0 - between(0.04, 0.07);
        let roof = pick(ROOFS);
        while (roof === last) roof = pick(ROOFS);
        last = roof;
        const gable = pick(['slope', 'front', 'stepped'] as const);
        house(bag, f.at(from + (i + 0.5) * w0, 0, front + between(0, 0.05)), { w, d: between(0.5, 0.56), floors: pick([1, 2, 2, 2, 3]), wall: pick(WALLS), roof, gable, timber: gable !== 'stepped' && rnd() < 0.55, shutters: pick(SHUTTERS), shop: rnd() < 0.45 ? pick(['#d9483b', '#2f6fb0', '#4c9a55', '#e8a92e']) : undefined }, smoke);
        yield;
      }
    }
    flush();
    yield;
    // gardens: washing on the line first, then trees, bushes and flowers where there is room
    {
      const taken: [number, number][] = [];
      const free = (x: number, r: number) => Math.abs(x) + r < half - 0.06 && taken.every(([a, b]) => Math.abs(a - x) > b + r) && !!taken.push([x, r]);
      const mid = (x: number) => (YARD + back(x) - 0.05) / 2 + 0.02;
      const x = pick([-1, 1]) * (half - 0.95);
      const z = mid(x);
      free(x, 0.31);
      for (const s of [-1, 1]) bag.rod(garden, [x + s * 0.27, -0.01, z], 0.01, 0.28, BEAM);
      bag.beam(garden, [x - 0.27, 0.26, z], [x + 0.27, 0.26, z], 0.004, WHITE);
      for (let q = 0; q < 5; q++) bag.box(garden, [x - 0.2 + q * 0.1, 0.132, z], [0.07, 0.125, 0.008], pick([WHITE, '#8fc7e8', '#ff9aa8', '#ffe28a']));
      for (let i = 0; i < 60; i++) {
        const X = between(-half, half);
        const kind = i < 26 ? 0 : rnd();
        const h = between(0.42, 0.6);
        if (kind < 0.4) {
          if (free(X, h * 0.36)) tree(bag, garden, X, mid(X), h);
        } else if (kind < 0.75) {
          if (free(X, 0.125)) bush(bag, garden, X, mid(X) + between(-0.03, 0.03), between(0.095, 0.118));
        } else if (free(X, 0.08)) flowerbed(bag, garden.at(0, -0.02, 0), X, mid(X), 0.06, 0.07);
      }
    }
    yield;
    // the promenade: lamps with bunting, goods, people
    const posts = plan.six ? [-1.95, -0.75, 0.75, 1.95] : [-3.3, -2.0, -0.8, 0.8, 2.0, 3.3];
    posts.forEach((x, i) => {
      lamp(bag, f, x, 0.1);
      if (i && posts[i - 1]! * x > 0) flagLine(bag, f, [posts[i - 1]!, 0.52, 0.1], [x, 0.52, 0.1]);
    });
    const stands: [number, number][] = [...posts.map((p): [number, number] => [p, 0.05]), [0, 0.42]];
    for (let i = 0, set = 0; i < 40 && set < (plan.six ? 4 : 7); i++) {
      const x = between(-half + 0.3, half - 0.3);
      if (stands.some(([p, r]) => Math.abs(p - x - 0.05) < r + 0.23)) continue;
      stands.push([x + 0.05, 0.2]);
      set++;
      const kind = rnd();
      if (kind < 0.35) {
        barrel(bag, f, x, 0.13);
        barrel(bag, f, x + 0.15, 0.1);
        if (rnd() < 0.5) barrel(bag, f, x + 0.075, 0.115, 0.17);
      } else if (kind < 0.75) {
        crate(bag, f, x, 0.11, 0, 0.15, pick(['#ff8a2a', '#e2402c', '#7cc552', '#c9d6dc', undefined]));
        crate(bag, f, x + 0.195, 0.1, 0, 0.12);
      } else {
        // a bench
        bag.box(f, [x, 0.07, 0.1], [0.28, 0.02, 0.08], '#b9783d');
        bag.box(f, [x, 0.1, 0.145], [0.28, 0.07, 0.015], '#b9783d');
        for (const s of [-1, 1]) bag.box(f, [x + s * 0.11, 0, 0.1], [0.02, 0.08, 0.066], '#27323c');
      }
    }
    const people: number[] = [];
    for (let i = 0; i < 60 && people.length < (plan.six ? 3 : 5); i++) {
      const x = between(-half + 0.3, half - 0.3);
      if ((town !== 'hall' && x > LAND[0] - 0.05 && x < LAND[1] + 0.05) || people.some((p) => Math.abs(p - x) < 0.13)) continue;
      people.push(x);
      person(bag, f.at(x, 0, 0.42, between(2.2, 4)));
    }
    flush();
    yield;
    // two walk up and down
    for (let i = 0; i < 2; i++) {
      const one = new Bag();
      person(one, new Frame());
      const o = one.mesh(paint);
      const reach = half - 0.35;
      const from = between(0, 9);
      const z = 0.245 + i * 0.09;
      const base = new THREE.Group();
      base.applyMatrix4(f.m);
      base.add(o);
      group.add(base);
      ticks.push((t) => {
        const u = (t * 0.045 * (1 + i * 0.3) + from) % 2;
        const ahead = u < 1;
        o.position.set((ahead ? u * 2 - 1 : 3 - u * 2) * reach, 0.012 * Math.abs(Math.sin(t * 7 + i)), z);
        const want = ahead ? Math.PI / 2 : -Math.PI / 2;
        const near = Math.min(u % 1, 1 - (u % 1));
        o.rotation.y = near < 0.012 ? want * (near / 0.012) : want;
      });
    }
  }

  // harbours: one pier each, two boats to its left and two to its right
  for (const [i, color] of colors.entries()) {
    yield;
    const k = plan.six ? 0.86 : 1;
    const f = side(corner[i]!, shore[i]!, 0);
    const len = 1.62 * k;
    for (let q = 0; q < 13; q++) bag.box(f, [0, 0.13, 0.03 + (q * len) / 13], [0.3, 0.035, len / 13 - 0.014], q % 3 ? '#cf9354' : '#b97b41', 0.05);
    for (const s of [-1, 1]) {
      bag.box(f, [s * 0.11, 0.09, len / 2], [0.04, 0.05, len], '#8a5a30');
      for (const z of [0.1, 0.55, 1.05, 1.55]) {
        bag.rod(f, [s * 0.165, -0.6, z * k], 0.032, 0.95, '#7a4a26');
        bag.rod(f, [s * 0.165, 0.33, z * k], 0.04, 0.05, HUE[color]!, 0.034, 10);
      }
    }
    // steps down from the quay
    for (let q = 0; q < 3; q++) bag.box(f, [0, 0.13 + q * 0.07, -0.02 + (2 - q) * 0.05], [0.29 - q * 0.004, 0.07, 0.06], '#d5c6a9');
    bag.rod(f, [0.12, 0.16, len - 0.05], 0.015, 0.95, '#f4ead0');
    bag.ball(f, [0.12, 1.12, len - 0.05], 0.028, '#ffcf5a');
    const cloth = new THREE.PlaneGeometry(0.42, 0.26, 10, 1).translate(0.21, 0, 0);
    const flag = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ color: HUE[color], side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.copy(f.at(0.12, 0.96, len - 0.05).place);
    flag.castShadow = true;
    group.add(flag);
    const p = cloth.getAttribute('position') as THREE.BufferAttribute;
    ticks.push((t) => {
      for (let q = 0; q < p.count; q++) p.setZ(q, 0.045 * Math.sin(t * 4 - p.getX(q) * 13 + i) * (p.getX(q) / 0.42));
      p.needsUpdate = true;
    });
  }

  // jetties to the lighthouse
  for (const g of plan.goals) {
    yield;
    const a = Math.atan2(g[0]![1], g[0]![0]);
    const outer = Math.hypot(...g[0]!) + 0.52;
    const f = side(a, 0, 0);
    const count = Math.round((outer - 1.0) / 0.15);
    for (let q = 0; q < count; q++) bag.box(f, [between(-0.012, 0.012), 0.23, 1.0 + ((q + 0.5) * (outer - 1.0)) / count], [0.7, 0.05, 0.128], q % 3 ? '#cf9354' : '#b97b41', 0.06);
    for (const s of [-1, 1]) {
      let last: P3 | null = null;
      for (let z = 1.3; z < outer; z += 0.78) {
        bag.rod(f, [s * 0.37, -0.6, z], 0.04, 1.06, '#7a4a26');
        bag.rod(f, [s * 0.37, 0.46, z], 0.047, 0.03, '#f4ead0', 0.03);
        const here: P3 = [s * 0.37, 0.42, z];
        if (last) for (let q = 0; q < 5; q++) {
          const sag = (u: number): P3 => [last![0], 0.42 - 0.34 * u * (1 - u), last![2] + (z - last![2]) * u];
          bag.beam(f, sag(q / 5), sag((q + 1) / 5), 0.011, '#e2c48c');
        }
        last = here;
      }
    }
  }

  // the lighthouse on its rock, with the keeper's house
  yield;
  {
    const ROCK: Tones = ['#6f6456', '#8b7e6c', '#a69883', '#c0b299', '#d6c9b0'];
    const jetty = (a: number) => Math.min(...plan.goals.map((g) => Math.abs(Math.sin((a - Math.atan2(g[0]![1], g[0]![0])) / 2))));
    bag.rod(ground, [0, -0.6, 0], 1.02, 0.6 + QUAY - 0.05, '#8b7e6c', 0.93, 26);
    // the turf: gentle humps in several greens, hanging over the rock in a ragged fringe
    {
      const N = 40;
      const wave = Array.from({ length: N }, () => between(-1, 1));
      const loop = (radius: number, y: (i: number) => number, wild = 0) => Array.from({ length: N }, (_, i): P3 => [(radius + wild * wave[i]!) * Math.cos((i / N) * TAU), y(i), (radius + wild * wave[i]!) * Math.sin((i / N) * TAU)]);
      const at = [loop(0.5, () => QUAY + 0.012), loop(0.74, (i) => QUAY + 0.012 + 0.008 * wave[(i * 7) % N]!), loop(0.93, () => QUAY + 0.004, 0.012), loop(0.985, () => QUAY - 0.016, 0.02), loop(0.965, (i) => QUAY - (i % 2 ? 0.055 : 0.105) - 0.01 * wave[i]!, 0.02)];
      const tones = [['#8cc152', '#97ca5a'], ['#86bd4c', '#93c857', '#9fd062'], ['#a9d86c', '#b3de76'], ['#6fa83c', '#5f9834', '#7ab445']];
      at.slice(1).forEach((outer, l) => {
        for (let i = 0; i < N; i++) {
          const j = (i + 1) % N;
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute([...at[l]![i]!, ...at[l]![j]!, ...outer[i]!, ...at[l]![j]!, ...outer[j]!, ...outer[i]!], 3));
          g.computeVertexNormals();
          bag.add(ground, g, pick(tones[l]!), 0.02);
        }
      });
    }
    // boulders in rows: big ones in the water, smaller ones leaning on them up to the grass
    for (const [count, r0, y0, size] of [[22, 1.07, -0.16, 0.2], [26, 1.0, 0.06, 0.15], [30, 0.955, 0.225, 0.105]] as const)
      for (let i = 0; i < count; i++) {
        const a = ((i + between(-0.2, 0.2)) / count) * TAU;
        const open = jetty(a) > 0.2;
        const s = size * between(0.85, 1.15) * (open ? 1 : 0.85);
        bag.put(ground.at((r0 - (open ? 0 : 0.07)) * Math.cos(a), y0 - (open ? 0 : 0.05), (r0 - (open ? 0 : 0.07)) * Math.sin(a), between(0, TAU)), lump(rnd, s, ROCK, { squash: 0.85, rough: 0.36, long: 1.12 }));
      }
    // a trodden path round the tower and one to every jetty, and life on the green between them
    {
      const top = QUAY + 0.012;
      const sand = '#dcc697';
      bag.rod(ground, [0, top - 0.02, 0], 0.665, 0.028, sand, 0.655, 32);
      const rays = plan.goals.map((g) => Math.atan2(g[0]![1], g[0]![0])).sort((a, b) => a - b);
      const PAVE: Tones = ['#a89a86', '#bcae97', '#cfc2aa', '#ddd1ba'];
      const slabAt = (r: number, a: number, size: number) => bag.put(ground.at(r * Math.cos(a), top + 0.006, r * Math.sin(a), between(0, TAU)), lump(rnd, size, PAVE, { squash: 0.16, rough: 0.2, long: 1.15 }));
      for (const a of rays) {
        // it lies on the turf and ends where the turf begins to fall; two steps, founded in the rock, lead down to the jetty
        const lane = side(a, 0, 0);
        const way: P2[] = [[0.62, top + 0.009], [0.74, top + 0.011], [0.86, top + 0.007], [0.925, top + 0.003]];
        bag.add(lane, prism([[-0.925, top - 0.09], [-0.62, top - 0.09], ...way.map(([z, h]): P2 => [-z, h])], 0.24).rotateY(Math.PI / 2), sand, 0.01);
        bag.box(lane, [0, QUAY - 0.2, 0.966], [0.3, 0.206, 0.085], '#c3b69d');
        bag.box(lane, [0, QUAY - 0.2, 1.03], [0.34, 0.172, 0.05], '#b5a78d');
        for (const [z, x] of [[0.715, -0.045], [0.785, 0.04], [0.862, -0.03]] as const) {
          const h = z < 0.74 ? top + 0.0105 : top + 0.011 - ((z - 0.74) / 0.12) * 0.004;
          bag.put(lane.at(x, h - 0.001, z, between(0, TAU)), lump(rnd, 0.043, PAVE, { squash: 0.15, rough: 0.16, long: 1.12 }));
        }
      }
      for (let i = 0; i < 22; i++) if (rays.every((a) => Math.abs(Math.sin(((i / 22) * TAU - a) / 2)) > 0.09)) slabAt(0.595, (i / 22) * TAU, 0.05);
      const taken: [number, number, number][] = [];
      const spot = (a: number, r: number, size: number) => {
        const [x, z] = [r * Math.cos(a), r * Math.sin(a)];
        if (r + size > 0.94 || r - size < 0.665 || rays.some((b) => Math.cos(a - b) > 0 && Math.abs(r * Math.sin(a - b)) < 0.12 + size) || taken.some(([u, v, s]) => Math.hypot(u - x, v - z) < s + size)) return null;
        taken.push([x, z, size]);
        return ground.at(x, top, z, -a - Math.PI / 2);
      };
      rays.forEach((a, k) => {
        const mid = a + Math.PI / rays.length;
        const f = spot(mid, 0.8, 0.12);
        if (!f) return;
        if (k % 3 === 0) bag.put(f, oak(rnd, 0.46, pick(LEAVES)));
        else if (k % 3 === 1) {
          // the keeper by a bench, looking out to sea
          bag.box(f, [0, 0.07, 0], [0.22, 0.018, 0.07], '#b9783d');
          bag.box(f, [0, 0.1, 0.04], [0.22, 0.06, 0.014], '#b9783d');
          for (const s of [-1, 1]) bag.box(f, [s * 0.08, 0, 0], [0.018, 0.075, 0.058], '#27323c');
          const p = spot(mid + (plan.six ? 0.24 : 0.3), 0.78, 0.05);
          if (p) person(bag, p.at(0, 0, 0, Math.PI));
        } else {
          for (const e of [-1, 1]) taken.push([(f.at(e * 0.1, 0, 0).place.x), f.at(e * 0.1, 0, 0).place.z, 0.1]);
          barrel(bag, f, -0.095, 0);
          crate(bag, f, 0.078, 0, 0, 0.125, '#ff8a2a');
        }
      });
      for (let i = 0; i < 160; i++) {
        const kind = i < 34 ? 0 : i < 80 ? 1 : 2;
        const size = [0.09, 0.066, 0.022][kind]!;
        const f = spot(between(0, TAU), between(0.69, 0.92), size);
        if (!f) continue;
        if (kind === 0) bush(bag, f, 0, 0, 0.084);
        else if (kind === 1) flowerbed(bag, f.at(0, -0.02, 0), 0, 0, 0.045, 0.045);
        else for (let q = 0; q < 4; q++) bag.add(f, new THREE.ConeGeometry(0.007, between(0.035, 0.06), 3).rotateX(between(-0.3, 0.3)).translate(between(-0.016, 0.016), 0.02, between(-0.016, 0.016)), pick(['#5f9834', '#7ab445', '#4f8a30']));
      }
    }
    const y = QUAY + 0.01;
    const f = new Frame(new THREE.Matrix4().makeRotationY(azimuth)).at(0, y, 0);
    const tower = new Bag(true);
    {
      const bag = tower;
    bag.rod(f, [0, 0, 0], 0.53, 0.1, '#b8aa93', 0.5, 24);
    for (let i = 0; i < 6; i++) bag.rod(f, [0, 0.08 + i * 0.29, 0], 0.42 - 0.035 * i, 0.29, i % 2 ? '#fff6e2' : '#ed4730', 0.385 - 0.035 * i, 28, 'plaster');
    for (const [h, turn] of [[0.5, 0.5], [0.95, -0.7], [1.38, 0.2]] as const) {
      const g = f.at(0, h, 0, turn);
      const r = 0.42 - (h / 0.29) * 0.035 + 0.004;
      bag.box(g, [0, 0, r - 0.03], [0.1, 0.15, 0.09], WHITE);
      bag.box(g, [0, 0.015, r + 0.003], [0.072, 0.12, 0.03], GLASS);
    }
    // the door sits in a porch that reaches into the tower
    bag.box(f, [0, 0.08, 0.36], [0.22, 0.31, 0.2], WHITE);
    bag.box(f, [0, 0.1, 0.455], [0.145, 0.24, 0.02], '#2f6a70');
    bag.box(f, [0, 0.255, 0.462], [0.085, 0.05, 0.014], LIT);
    bag.ball(f, [0.05, 0.21, 0.47], 0.011, '#ffcf5a', 1, 0);
    bag.add(f, prism([[-0.15, 0], [0.15, 0], [0, 0.09]], 0.24).translate(0, 0.385, 0.37), '#ed4730');
    bag.box(f, [0, 0, 0.53], [0.27, 0.085, 0.1], '#a99b86');
    bag.box(f, [0, 0, 0.61], [0.27, 0.045, 0.09], '#b8aa93');
    bag.rod(f, [0, 1.8, 0], 0.26, 0.07, '#28323c', 0.35, 24);
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14;
      const b = a + TAU / 14;
      bag.rod(f, [0.33 * Math.cos(a), 1.87, 0.33 * Math.sin(a)], 0.009, 0.14, '#f4ead0');
      bag.beam(f, [0.33 * Math.cos(a), 2.0, 0.33 * Math.sin(a)], [0.33 * Math.cos(b), 2.0, 0.33 * Math.sin(b)], 0.01, '#f4ead0');
    }
    for (let i = 0; i < 8; i++) bag.rod(f, [0.19 * Math.cos((i * TAU) / 8), 1.87, 0.19 * Math.sin((i * TAU) / 8)], 0.011, 0.29, '#28323c');
    bag.rod(f, [0, 2.15, 0], 0.28, 0.24, '#ed4730', 0.04, 24);
    bag.ball(f, [0, 2.42, 0], 0.05, '#ffcf5a');
    }
    group.add(tower.mesh(stuffMaterial()));
    const light = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.27, 20), new THREE.MeshBasicMaterial({ color: '#ffdf8a', toneMapped: false }));
    light.position.set(0, y + 2.0, 0);
    group.add(light);
    glow.position.set(0, y + 2.1, 0);
    const beam = new THREE.Group();
    beam.position.y = y + 2.02;
    for (const turn of [0, Math.PI]) {
      const b = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 3.4, 24, 1, true).translate(0, -1.7, 0).rotateZ(Math.PI / 2),
        new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor=vec4(1.,.82,.45,.15*pow(u.y,1.6)); }' }),
      );
      b.rotation.y = turn;
      b.renderOrder = 5;
      beam.add(b);
    }
    group.add(beam);
    ticks.push((t) => (beam.rotation.y = t * 0.4));
  }

  flush();
  yield;
  // fields: the brass portholes, turned to the viewer, and a prop beside each action
  {
    const fields: (Porthole & { y: number })[] = [];
    const ringed = (x: number, y: number, z: number, r: number, color: string, thick: number, stripes: boolean) => {
      for (let q = 0; q < 16; q++) bag.add(ground, new THREE.TorusGeometry(r, thick, 8, 4, TAU / 16 + 0.002).rotateX(Math.PI / 2).rotateY((q * TAU) / 16 + azimuth).translate(x, y, z), stripes && q % 4 === 0 ? '#fffaf0' : color, 0);
    };
    const size = plan.six ? 0.88 : 1;
    plan.track.forEach(([x, z], i) => {
      const action = i % 10 ? actionAt(i) : null;
      const start = i % 10 === 0 ? colors[i / 10]! : null;
      const kind: Porthole['kind'] = start ? `start:${start}` : (action ?? (plan.six && i % 10 === 4 ? 'safe' : 'plain'));
      fields.push({ kind, x, z, r: (start ? 0.335 : action ? 0.33 : 0.305) * size, y: QUAY + (start ? 0.045 : 0) });
      if (start) {
        // the start stands on a plinth between two banners
        const a = Math.atan2(z, x);
        const lane = side(a, R, QUAY);
        const hue = HUE[start]!;
        const deepHue = new THREE.Color(hue).multiplyScalar(0.55).getStyle();
        bag.rod(ground.at(x, QUAY, z), [0, 0, 0], 0.385 * size, 0.05, deepHue, 0.36 * size, 40);
        ringed(x, QUAY + 0.066, z, 0.348 * size, hue, 0.026, false);
        for (const s of [-1, 1]) {
          const post: P3 = [s * 0.36, 0, 0.6];
          bag.rod(lane, post, 0.036, 0.05, deepHue, 0.028);
          bag.rod(lane, post, 0.014, 0.82, '#fff2ca');
          bag.ball(lane, [post[0], 0.84, post[2]], 0.028, '#ffcf5a');
          bag.beam(lane, [post[0] - 0.09, 0.78, post[2]], [post[0] + 0.09, 0.78, post[2]], 0.008, BEAM);
          bag.add(lane, prism([[-0.08, 0], [0.08, 0], [0.08, -0.34], [0, -0.27], [-0.08, -0.34]], 0.012).translate(post[0], 0.775, post[2] - 0.02), hue, 0);
          bag.box(lane, [post[0], 0.72, post[2] - 0.02], [0.16, 0.022, 0.016], '#fffaf0', 0);
        }
      }
      if (action) {
        const a = Math.atan2(z, x);
        const [u, v] = plan.on(a, R - 0.5);
        const [p, q] = plan.on(a + 0.01, R - 0.5);
        // a stone of its own carries it, in line with the coping
        const line = ground.at(u, QUAY - 0.02, v, -Math.atan2(q - v, p - u));
        if (action !== 'cannon') {
          bag.box(line, [0, 0, 0], [0.17, 0.053, 0.125], '#cdbd9f', 0);
          bag.box(line, [0, 0.053, 0], [0.145, 0.012, 0.102], '#e6dac0', 0);
        }
        actionProp(bag, ground.at(u, QUAY + (action === 'cannon' ? 0.03 : 0.044), v, action === 'cannon' ? Math.PI - Math.atan2(q - v, p - u) : azimuth + Math.PI), action);
      }
    });
    plan.goals.forEach((g, i) => g.forEach(([x, z]) => fields.push({ kind: `goal:${colors[i]!}`, x, z, r: 0.275 * size, y: 0.275 })));
    // the berths swim in a striped ring of their colour
    plan.berths.forEach((b, i) => b.forEach(([x, z]) => {
      fields.push({ kind: `home:${colors[i]!}`, x, z, r: 0.285 * size, y: 0.0 });
      ringed(x, 0.03, z, 0.315 * size, HUE[colors[i]!]!, 0.045, true);
    }));
    const parts = fields.map((p) => {
      const g = new THREE.CylinderGeometry(p.r, p.r * 1.04, 0.05, 40);
      const pos = g.getAttribute('position');
      const uv = g.getAttribute('uv');
      const normal = g.getAttribute('normal');
      const cell = cellOf(p.kind);
      for (let i = 0; i < pos.count; i++) {
        const k = (cell.r / p.r) * (normal.getY(i) > 0.5 ? 1 : 0.94);
        uv.setXY(i, cell.u + pos.getX(i) * k, 1 - (cell.v + pos.getZ(i) * k));
      }
      return g.rotateY(azimuth).translate(p.x, p.y + 0.027, p.z);
    });
    const map = new THREE.CanvasTexture(portholeSheet());
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    show(mergeGeometries(parts)!, new THREE.MeshLambertMaterial({ map, color: '#5a5a5a', emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.78, toneMapped: false })).castShadow = false;
  }

  flush();
  // rowing boats and buoys in the basin
  for (let i = 0; i < n; i++) {
    yield;
    const [x, z] = plan.on(corner[i]!, R - (plan.six ? 1.9 : 1.75));
    const one = new Bag();
    const f = new Frame();
    if (i % 2) {
      one.rod(f, [0, -0.05, 0], 0.13, 0.12, '#ed4730', 0.1, 14);
      one.rod(f, [0, 0.07, 0], 0.08, 0.16, '#fff6e2', 0.05, 12);
      one.rod(f, [0, 0.23, 0], 0.012, 0.09, '#28323c');
      one.ball(f, [0, 0.34, 0], 0.035, '#ffdf8a');
    } else {
      const hull = new THREE.SphereGeometry(0.3, 14, 7, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.42, 0.45);
      // the same shell again, a little smaller and turned inside out
      const inner = hull.clone().scale(0.94, 0.94, 0.9).toNonIndexed();
      for (const name of ['position', 'normal', 'uv']) {
        const v = inner.getAttribute(name);
        for (let q = 0; q < v.count; q += 3) for (let c = 0; c < v.itemSize; c++) {
          const keep = v.getComponent(q + 1, c);
          v.setComponent(q + 1, c, v.getComponent(q + 2, c));
          v.setComponent(q + 2, c, keep);
        }
      }
      one.add(f, inner.translate(0, 0.092, 0), '#c98d55');
      one.add(f, hull.translate(0, 0.09, 0), pick(['#2f6fb0', '#4c9a55']), 0.04, 'plain');
      one.add(f, new THREE.CircleGeometry(0.255, 18).rotateX(-Math.PI / 2).scale(1, 1, 0.42).translate(0, 0.055, 0), '#8a5a30');
      one.add(f, new THREE.TorusGeometry(0.292, 0.018, 6, 26).rotateX(Math.PI / 2).scale(1, 1, 0.45).translate(0, 0.095, 0), WHITE);
      for (const s of [-0.1, 0.1]) one.box(f, [s, 0.07, 0], [0.055, 0.014, 0.23], '#cf9354');
      for (const s of [-1, 1]) for (const e of [-1, 1]) one.rod(f, [0.03 + e * 0.014, 0.1, s * 0.132], 0.004, 0.032, '#27323c', 0.004, 5);
      person(one, f.at(-0.1, 0.06, 0, Math.PI / 2));
    }
    const o = one.mesh(paint);
    group.add(o);
    if (!(i % 2)) for (const s of [-1, 1]) {
      // the oar turns in its lock: grip, shaft and a broad blade with a red tip
      const parts = new Bag();
      const g = new Frame(new THREE.Matrix4().makeRotationX(s * 0.36));
      parts.beam(g, [0, 0, -s * 0.1], [0, 0, s * 0.24], 0.0075, '#e8c48a');
      parts.beam(g, [0, 0, -s * 0.125], [0, 0, -s * 0.075], 0.0105, '#7b4a2a');
      const blade: P2[] = [[0, 0.007], [0.035, 0.026], [0.125, 0.031], [0.14, 0.024], [0.14, -0.024], [0.125, -0.031], [0.035, -0.026], [0, -0.007]];
      const leaf = (from: number, to: number) => prism(blade.map(([u, v]): P2 => [THREE.MathUtils.clamp(u, from, to), v]), 0.009).rotateY((-s * Math.PI) / 2).translate(0, 0, s * 0.225);
      parts.add(g, leaf(0, 0.105), '#f2dcae');
      parts.add(g, leaf(0.105, 0.14), '#d9483b');
      const oar = parts.mesh(paint);
      const lock = new THREE.Group();
      lock.position.set(0.03, 0.122, s * 0.132);
      lock.add(oar);
      o.add(lock);
      ticks.push((t) => {
        const u = t * 1.5 + i;
        lock.rotation.set(-s * 0.1 * Math.max(0, Math.sin(u)), s * (0.12 - 0.3 * Math.cos(u)), 0);
      });
    }
    ticks.push((t) => {
      const drift = i % 2 ? 0 : 0.2;
      o.position.set(x + drift * Math.sin(t * 0.17 + i), 0.012 * Math.sin(t * 1.4 + i), z + drift * Math.cos(t * 0.13 + i));
      o.rotation.set(0.05 * Math.sin(t * 1.1 + i), i + 0.15 * Math.sin(t * 0.2), 0.05 * Math.sin(t * 0.9 + i));
    });
  }
  yield;
  // water
  {
    const size = (edge + 0.1) * 2.32;
    const g = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { axis: { value: axis.map((a) => new THREE.Vector2(Math.cos(a), Math.sin(a))) }, time },
        vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float time; uniform vec2 axis[${n}]; varying vec2 p;
float hash(vec2 q){ return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5); }
float noise(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float net(vec2 q){ float m=9.; vec2 i=floor(q),f=fract(q); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=vec2(hash(i+g),hash(i+g+7.)); o=.5+.42*sin(time*.7+6.28*o); m=min(m,length(g+o-f)); } return m; }
void main(){
  float len=max(length(p),.001), sum=0.; vec2 dir=p/len;
  for(int i=0;i<${n};i++) sum+=pow(max(dot(dir,axis[i]),0.),${plan.six ? '13.' : '4.'});
  float l=len*pow(sum,${plan.six ? '1./13.' : '.25'}), d;
  if(l<${R.toFixed(3)}) d=min(${(R - 0.52).toFixed(3)}-l,len-1.13);
  else { d=l-${(R + 0.52).toFixed(3)}; for(int i=0;i<${n};i++) if(dot(p,axis[i])>${(R + 0.2).toFixed(3)}) d=min(d,abs(p.y*axis[i].x-p.x*axis[i].y)-${half.toFixed(3)}); }
  if(l>${(edge + 0.12).toFixed(3)}) discard;
  d=clamp(d*.8,-.1,1.);
  if(d<-.02) discard;
  float s=noise(p*2.2+vec2(time*.16,time*.1))+.5*noise(p*5.-time*.2), far=smoothstep(0.,.8,d);
  vec3 c=mix(vec3(.10,.66,.68),vec3(.012,.24,.40),far)+.05*(s-.75);
  c+=.15*smoothstep(.55,.85,net(p*1.55+.25*s))*(1.-.5*far);
  c+=.5*smoothstep(1.27,1.36,s+.12*sin(time*2.+p.x*9.))*far;
  float edge=d+.03*sin(time*1.1+noise(p*3.)*9.);
  float foam=smoothstep(.075,.0,edge)+.55*smoothstep(.035,.0,abs(edge-.17))*step(.35,noise(p*4.+time*.15));
  gl_FragColor=vec4(mix(c,vec3(1.),clamp(foam,0.,.9)),clamp(mix(.6,.97,smoothstep(0.,.75,d))+foam,0.,1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
      }),
    );
    water.position.y = -0.02;
    water.renderOrder = 2;
    group.add(water);
  }

  // smoke from some chimneys
  {
    const el = document.createElement('canvas');
    el.width = el.height = 64;
    const c = el.getContext('2d')!;
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(255,255,255,.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(el);
    smoke.filter((_, i) => i % 4 === 1).forEach(({ at }, q) => {
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, color: '#f3eee6' }));
        group.add(s);
        ticks.push((t) => {
          const u = (t * 0.16 + i / 3 + q * 0.21) % 1;
          s.position.set(at.x + 0.22 * u + 0.03 * Math.sin(t + q), at.y + 0.6 * u, at.z);
          s.scale.setScalar(0.1 + 0.3 * u);
          s.material.opacity = 0.42 * Math.sin(Math.PI * Math.min(1, u * 1.15));
        });
      }
    });
  }

  // gulls
  const wing = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#777777', side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const bird = new THREE.Group();
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0, 0.035], [s * 0.09, 0.05], [s * 0.2, -0.03], [s * 0.08, -0.01], [0, -0.045]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2), wing);
      w.castShadow = true;
      bird.add(w);
      ticks.push((t) => (w.rotation.z = s * 0.45 * Math.sin(t * 5 + i)));
    }
    group.add(bird);
    ticks.push((t) => {
      const a = t * 0.16 + i * 1.3;
      const r = 3 + i * 0.5;
      bird.position.set(r * Math.cos(a), 2.5 + i * 0.25, r * Math.sin(a));
      bird.rotation.y = -a;
    });
  }

  return {
    group, glow,
    tick(t) {
      time.value = t;
      for (const f of ticks) f(t);
    },
  };
}
