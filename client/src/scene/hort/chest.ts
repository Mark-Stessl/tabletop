// The dragon chest beside the ruin (Schatzjagd): it holds the open haul of whoever is on turn. What comes out of
// the ruin flies in, securing shuts it, and whoever is caught finds it empty. There is one for everybody.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { drachenhort } from '@tabletop/shared';
import { block, canvas, painted, paintWood, type Skins } from './look';
import { coinGeometry } from './props';
import { found, secured, stowed } from './sound';

type Find = drachenhort.Find;
type V = THREE.Vector3;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** where it stands: to the right of the ruin as the game begins, off the lines along which pieces come out */
export const CHEST = { x: 4.35, z: -2.95, turn: 0.4, size: 1.45 };
/** width, depth and height of the box without its lid */
const [W, D, H] = [2.3, 1.45, 0.95];
export const CHEST_HALF = { x: (W / 2) * CHEST.size, y: 0.75 * CHEST.size, z: (D / 2) * CHEST.size };

const std = (color: string, roughness: number, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });

// ---------- building ----------

/** all parts that share a material become one mesh */
function fuse(group: THREE.Group) {
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  group.updateMatrixWorld(true);
  const home = group.matrixWorld.clone().invert();
  const meshes: THREE.Mesh[] = [];
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) meshes.push(o);
  });
  for (const o of meshes) {
    const g = (o.geometry as THREE.BufferGeometry).index ? (o.geometry as THREE.BufferGeometry).toNonIndexed() : (o.geometry as THREE.BufferGeometry).clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
    if (!g.getAttribute('color')) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(1), 3));
    g.applyMatrix4(home.clone().multiply(o.matrixWorld));
    const list = by.get(o.material as THREE.Material) ?? [];
    list.push(g);
    by.set(o.material as THREE.Material, list);
    o.removeFromParent();
    o.geometry.dispose();
  }
  for (const [material, list] of by) {
    const mesh = new THREE.Mesh(mergeGeometries(list)!, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    list.forEach((g) => g.dispose());
  }
  return group;
}

/** quilted velvet: soft diamonds, seams, a gold button where they meet */
const paintVelvet = () =>
  canvas((g) => {
    const n = 4;
    const s = 512 / n;
    g.fillStyle = '#6e1020';
    g.fillRect(0, 0, 512, 512);
    for (let y = -1; y <= n * 2; y++) {
      for (let x = -1; x <= n; x++) {
        const cx = (x + (y % 2 ? 0.5 : 0) + 0.5) * s;
        const cy = (y * s) / 2 + s / 2;
        g.save();
        g.beginPath();
        g.moveTo(cx, cy - s / 2);
        g.lineTo(cx + s / 2, cy);
        g.lineTo(cx, cy + s / 2);
        g.lineTo(cx - s / 2, cy);
        g.closePath();
        g.clip();
        const puff = g.createRadialGradient(cx - s * 0.06, cy - s * 0.1, 2, cx, cy, s * 0.5);
        puff.addColorStop(0, '#b32a3c');
        puff.addColorStop(0.5, '#8a1a2b');
        puff.addColorStop(1, '#3c0610');
        g.fillStyle = puff;
        g.fillRect(cx - s, cy - s, s * 2, s * 2);
        g.restore();
      }
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,170,170,0.07)' : 'rgba(20,0,6,0.1)';
      g.fillRect(between(0, 512), between(0, 512), 1.5, between(2, 5));
    }
    for (let y = 0; y <= n * 2; y++) {
      for (let x = 0; x <= n; x++) {
        const [cx, cy] = [(x + (y % 2 ? 0.5 : 0)) * s, (y * s) / 2];
        const b = g.createRadialGradient(cx - 2, cy - 3, 1, cx, cy, 9);
        b.addColorStop(0, '#fff0b8');
        b.addColorStop(0.6, '#d6982c');
        b.addColorStop(1, '#5a3208');
        g.fillStyle = b;
        g.beginPath();
        g.arc(cx, cy, 8, 0, Math.PI * 2);
        g.fill();
      }
    }
  });

function build(skins: Skins) {
  const box = new THREE.Group();
  const lid = new THREE.Group();
  const wood = ['#6a3216', '#5a2a14', '#74391b'].map((c) => painted(paintWood(c), 3.4, { vertexColors: true, roughness: 0.68, envMapIntensity: 0.3, color: '#d8c0b4' }));
  const gold = Object.assign(skins.coin.clone(), { vertexColors: true, roughness: 0.34 });
  const velvet = new THREE.MeshPhysicalMaterial({ color: '#c79a9a', roughness: 0.95, sheen: 0.45, sheenRoughness: 0.45, sheenColor: new THREE.Color('#d8404f'), envMapIntensity: 0.2, side: THREE.DoubleSide });
  const cloth = painted(paintVelvet(), 3, {});
  velvet.map = cloth.map;
  velvet.normalMap = cloth.normalMap;
  const eyeSkin = std('#ffb21f', 0.15, 0.2, { emissive: '#ff8a10', emissiveIntensity: 0.7 });
  const pupil = std('#120402', 0.3);

  const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };
  let nth = 0;
  // worn boards like the beams of the ruin, and hammered gold round them
  const board = (x: number, y: number, z: number) => block({ x, y, z }, 0.028, 0.012, 0.09, nth++);
  const band = (x: number, y: number, z: number) => block({ x, y, z }, Math.min(x, y, z) * 0.35, 0.002, 0.01, nth++);
  /** a flat piece of the lining, the velvet at one scale everywhere */
  const cushion = (x: number, y: number) => {
    const g = new THREE.PlaneGeometry(x, y);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * x * 1.1, (uv.getY(i) - 0.5) * y * 1.1);
    return g;
  };

  // ---- the box ----
  const rows = 3;
  const h = (H - 0.08) / rows;
  for (let r = 0; r < rows; r++) {
    const y = 0.08 + h * (r + 0.5);
    for (const z of [-1, 1]) put(box, board(W, h - 0.004, 0.12), wood[(r + (z > 0 ? 1 : 0)) % 3]!, 0, y, z * (D / 2 - 0.06));
    for (const x of [-1, 1]) put(box, board(0.12, h - 0.004, D - 0.14), wood[(r + 1) % 3]!, x * (W / 2 - 0.06), y, 0);
  }
  put(box, new THREE.BoxGeometry(W - 0.2, 0.1, D - 0.2), pupil, 0, 0.3, 0);
  for (const z of [-1, 1]) put(box, cushion(W - 0.2, H - 0.3), velvet, 0, H / 2 + 0.1, z * (D / 2 - 0.128)).rotation.y = z > 0 ? Math.PI : 0;
  for (const x of [-1, 1]) put(box, cushion(D - 0.2, H - 0.3), velvet, x * (W / 2 - 0.128), H / 2 + 0.1, 0).rotation.y = (-x * Math.PI) / 2;

  // ---- the lid: an arch of boards ----
  const tall = 0.5;
  const arc = (t: number, off = 0) => v(0, Math.sin(t) * (tall + off), D / 2 - Math.cos(t) * (D / 2 + off));
  const along = (n: number, make: (long: number, i: number) => THREE.BufferGeometry, m: (i: number) => THREE.Material, x = 0, off = 0) => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [arc((i / n) * Math.PI, off), arc(((i + 1) / n) * Math.PI, off)];
      put(lid, make(a.distanceTo(b), i), m(i), x, (a.y + b.y) / 2, (a.z + b.z) / 2).rotation.x = -Math.atan2(b.y - a.y, b.z - a.z);
    }
  };
  along(8, (l) => board(W, 0.1, l + 0.05), (i) => wood[i % 3]!, 0, -0.03);
  const end = new THREE.Shape();
  end.moveTo(-D / 2 + 0.03, 0);
  for (let i = 0; i <= 20; i++) end.lineTo(-Math.cos((i / 20) * Math.PI) * (D / 2 - 0.03), Math.sin((i / 20) * Math.PI) * (tall - 0.03));
  for (const x of [-1, 1]) put(lid, new THREE.ExtrudeGeometry(end, { depth: 0.1, bevelEnabled: false, curveSegments: 4 }), wood[1]!, x * (W / 2 - 0.05) - 0.05, 0, D / 2).rotation.y = Math.PI / 2;
  // its lining follows the arch
  const inner: number[] = [];
  const innerUv: number[] = [];
  const at = (i: number) => arc((i / 20) * Math.PI, -0.1);
  let run = 0;
  for (let i = 0; i < 20; i++) {
    const [a, b] = [at(i), at(i + 1)];
    const [x0, x1] = [-W / 2 + 0.1, W / 2 - 0.1];
    const next = run + a.distanceTo(b);
    inner.push(x0, a.y, a.z, x1, a.y, a.z, x1, b.y, b.z, x0, a.y, a.z, x1, b.y, b.z, x0, b.y, b.z);
    innerUv.push(x0 * 1.1, run * 1.1, x1 * 1.1, run * 1.1, x1 * 1.1, next * 1.1, x0 * 1.1, run * 1.1, x1 * 1.1, next * 1.1, x0 * 1.1, next * 1.1);
    run = next;
  }
  const arch = new THREE.BufferGeometry();
  arch.setAttribute('position', new THREE.Float32BufferAttribute(inner, 3));
  arch.setAttribute('uv', new THREE.Float32BufferAttribute(innerUv, 2));
  arch.computeVertexNormals();
  put(lid, arch, velvet, 0, 0, 0);

  // ---- gold: straps with rubies, rims, rings, claws ----
  const stud = new THREE.SphereGeometry(0.045, 14, 10);
  for (const x of [-1.1, -0.66, 0.66, 1.1]) {
    const wide = Math.abs(x) > 1 ? 0.13 : 0.17;
    for (const z of [-1, 1]) put(box, band(wide, H - 0.02, 0.05), gold, x, H / 2 + 0.02, z * (D / 2 + 0.01));
    along(12, (l) => band(wide, 0.05, l + 0.012), () => gold, x, 0.035);
    for (const y of [0.22, 0.5, 0.78]) {
      put(box, new THREE.TorusGeometry(0.05, 0.014, 8, 18), gold, x, y, D / 2 + 0.038);
      put(box, stud.clone(), skins.ruby, x, y, D / 2 + 0.034).scale.z = 0.7;
    }
    for (let i = 1; i < 6; i++) {
      const p = arc((i / 6) * Math.PI, 0.07);
      put(lid, stud.clone(), gold, x, p.y, p.z);
    }
  }
  put(box, band(W + 0.07, 0.11, D + 0.07), gold, 0, 0.08, 0);
  for (const z of [-1, 1]) put(box, band(W + 0.05, 0.075, 0.075), gold, 0, H - 0.03, z * (D / 2 + 0.005));
  for (const x of [-1, 1]) {
    put(box, band(0.075, 0.075, D), gold, x * (W / 2 + 0.005), H - 0.03, 0);
    put(box, new THREE.TorusGeometry(0.17, 0.033, 10, 26), gold, x * (W / 2 + 0.07), 0.52, 0).rotation.y = Math.PI / 2;
    put(box, new THREE.SphereGeometry(0.065, 14, 10), gold, x * (W / 2 + 0.05), 0.69, 0);
    for (const z of [-1, 1]) for (const k of [-1, 0, 1]) put(box, new THREE.ConeGeometry(0.075, 0.34, 12), gold, x * (W / 2 - 0.1) + k * 0.1, 0.05, z * (D / 2 + 0.12)).rotation.x = z * 1.9;
  }
  put(lid, new THREE.TorusGeometry(0.2, 0.05, 12, 30), gold, 0, 0, D + 0.07);
  // the lock is the eye of a dragon
  put(lid, new THREE.SphereGeometry(0.17, 22, 16), eyeSkin, 0, 0, D + 0.05).scale.z = 0.5;
  put(lid, new THREE.SphereGeometry(0.1, 14, 12), pupil, 0, 0, D + 0.11).scale.set(0.28, 1.35, 0.4);
  fuse(box);
  fuse(lid);

  // ---- scales over the arch, row over row ----
  const places: [V, number, number][] = [];
  for (let r = 0; r < 13; r++) {
    const t = 0.18 + r * 0.225;
    for (let k = 0; k < 11; k++) {
      const x = -1.04 + (k + (r % 2) / 2) * 0.2;
      if (x < 1.05 && t < Math.PI - 0.1) places.push([arc(t, 0.03).setX(x), t, r]);
    }
  }
  const scales = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 14, 9), std('#8e1626', 0.4, 0.25), places.length);
  const m = new THREE.Matrix4();
  places.forEach(([p, t, r], i) => {
    const [a, b] = [arc(t - 0.05, 0.03), arc(t + 0.05, 0.03)];
    m.compose(p, new THREE.Quaternion().setFromAxisAngle(v(1), -Math.atan2(b.y - a.y, b.z - a.z) - 0.2), v(0.82, 0.3, 1.15));
    scales.setMatrixAt(i, m);
    scales.setColorAt(i, new THREE.Color().setHSL(0.98 + (r % 3) * 0.008, 0.55, 0.62 + ((i * 7) % 5) * 0.07));
  });
  scales.castShadow = scales.receiveShadow = true;
  lid.add(scales);
  lid.position.set(0, H, -D / 2);
  return { box, lid, eye: eyeSkin };
}

// ---------- what is hidden in the stones ----------

function finds(skins: Skins): Record<Find, THREE.Group> {
  const gold = std('#ffc640', 0.24, 0.95, { side: THREE.DoubleSide });
  const add = (to: THREE.Group, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };

  const juwel = new THREE.Group();
  const cut = new THREE.LatheGeometry([[0.001, -0.3], [0.3, 0.02], [0.3, 0.06], [0.19, 0.17], [0.001, 0.17]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  add(juwel, cut, std('#1fa8ff', 0.06, 0.25, { flatShading: true, emissive: '#0a3f9a', emissiveIntensity: 0.55, envMapIntensity: 2.6 }));

  const krone = new THREE.Group();
  add(krone, new THREE.CylinderGeometry(0.4, 0.34, 0.2, 40, 1, true), gold);
  add(krone, new THREE.SphereGeometry(0.34, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std('#7a1230', 0.85), 0, 0.02, 0).scale.y = 0.75;
  for (const [y, r] of [[-0.1, 0.345], [0.1, 0.405]] as const) add(krone, new THREE.TorusGeometry(r, 0.03, 8, 40), gold, 0, y, 0).rotation.x = Math.PI / 2;
  const [pearl, emerald] = [std('#fff4e0', 0.2, 0.1), std('#22b573', 0.1, 0.3, { emissive: '#06402a' })];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const big = i % 2 === 0;
    const s = new THREE.Shape();
    s.moveTo(-0.13, 0);
    s.quadraticCurveTo(-0.05, 0.09, 0, big ? 0.34 : 0.22);
    s.quadraticCurveTo(0.05, 0.09, 0.13, 0);
    add(krone, new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 6 }), gold, Math.sin(a) * 0.385, 0.1, Math.cos(a) * 0.385).rotation.set(0.13, a, 0, 'YXZ');
    add(krone, new THREE.SphereGeometry(big ? 0.05 : 0.036, 12, 10), big ? gold : pearl, Math.sin(a) * 0.43, big ? 0.46 : 0.34, Math.cos(a) * 0.43);
    const stone = add(krone, new THREE.OctahedronGeometry(0.062), big ? skins.ruby : emerald, Math.sin(a) * 0.385, 0, Math.cos(a) * 0.385);
    stone.rotation.y = a;
    stone.scale.z = 0.6;
  }

  const ei = new THREE.Group();
  const wide = (t: number) => Math.sin(t) * 0.36 * (1 + 0.16 * Math.cos(t));
  const on = (t: number, a: number) => v(Math.cos(a) * wide(t), -Math.cos(t) * 0.5, Math.sin(a) * wide(t));
  add(ei, new THREE.LatheGeometry(Array.from({ length: 24 }, (_, i) => new THREE.Vector2(Math.max(0.001, wide((i / 23) * Math.PI)) * 0.98, -Math.cos((i / 23) * Math.PI) * 0.49)), 28), std('#8e1626', 0.4, 0.2));
  const plates: [THREE.Matrix4, number][] = [];
  for (let row = 0; row < 14; row++) {
    const t = 0.32 + row * 0.195;
    const n = Math.max(3, Math.round((wide(t) * Math.PI * 2) / 0.15));
    for (let k = 0; k < n; k++) {
      const a = ((k + (row % 2) / 2) / n) * Math.PI * 2;
      const up = on(t + 0.05, a).sub(on(t - 0.05, a)).normalize();
      const away = v().crossVectors(up, v(-Math.sin(a), 0, Math.cos(a))).normalize();
      if (away.dot(on(t, a)) < 0) away.negate();
      plates.push([new THREE.Matrix4().makeBasis(v().crossVectors(up, away), up, away).multiply(new THREE.Matrix4().makeRotationX(0.24)).scale(v(0.9, 1.25, 0.34)).setPosition(on(t, a)), row]);
    }
  }
  const shell = new THREE.InstancedMesh(new THREE.SphereGeometry(0.095, 10, 8), std('#ffffff', 0.3, 0.3, { emissive: '#5a0c04', emissiveIntensity: 0.6 }), plates.length);
  plates.forEach(([m, row], i) => {
    shell.setMatrixAt(i, m);
    shell.setColorAt(i, new THREE.Color().setHSL(0.98 + row * 0.005, 0.9, 0.22 + row * 0.018 + (i % 3) * 0.02));
  });
  shell.castShadow = shell.receiveShadow = true;

  const fluch = new THREE.Group();
  const bone = std('#d8e8b8', 0.6, 0, { emissive: '#3c8a1c', emissiveIntensity: 0.55 });
  const hole = std('#0c1a06', 1, 0, { emissive: '#4dff3a', emissiveIntensity: 0.25 });
  add(fluch, new THREE.SphereGeometry(0.34, 24, 18), bone, 0, 0.1, 0).scale.set(0.95, 0.95, 1.05);
  add(fluch, new RoundedBoxGeometry(0.36, 0.22, 0.3, 3, 0.08), bone, 0, -0.2, 0.12);
  add(fluch, new RoundedBoxGeometry(0.3, 0.1, 0.26, 3, 0.04), bone, 0, -0.36, 0.12);
  for (const x of [-1, 1]) add(fluch, new THREE.SphereGeometry(0.1, 14, 12), hole, x * 0.13, 0.04, 0.28).scale.set(1, 1.1, 0.7);
  add(fluch, new THREE.ConeGeometry(0.045, 0.1, 3), hole, 0, -0.1, 0.33);
  for (let i = -2; i <= 2; i++) add(fluch, new THREE.BoxGeometry(0.012, 0.13, 0.02), hole, i * 0.06, -0.28, 0.275);

  const all = { juwel: fuse(juwel), krone: fuse(krone), ei: fuse(ei), fluch: fuse(fluch) };
  ei.add(shell);
  return all;
}

// ---------- the living chest ----------

const COINS = 260;
/** how high the gold stands with so many coins in it */
const level = (n: number) => 0.38 + (n / COINS) * 0.62;
const coinsFor = (haul: number) => Math.min(COINS, Math.round(COINS * (1 - Math.exp(-haul / 13))));
const SEATS = [[0, 0.12], [-0.62, 0.05], [0.62, 0.08], [-0.32, -0.22], [0.34, -0.22]] as const;
const RESTS: Record<Find, number> = { juwel: 0.2, krone: 0.14, ei: 0.3, fluch: 0 };
const OPEN = -1.95;

const out = (k: number) => 1 - (1 - k) ** 3;
const inOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const back = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
const hop = (k: number) => Math.sin(k * Math.PI);

export interface Chest {
  /** everything that can appear, for the renderer to get ready */
  samples: THREE.Object3D;
  show(on: boolean): void;
  /** this much is in it, at once */
  reset(haul: number): void;
  coins(at: V, kind: drachenhort.Kind, points: number): void;
  find(at: V, find: Find, words: { name: string; text: string }, points: number): void;
  /** the gold goes to its owner: `goal` is their place on the screen */
  secure(points: number, goal: () => DOMRect | undefined): void;
  lose(): void;
  /** `haul`: what the state says is in it (null: not to be trusted right now) */
  step(dt: number, time: number, owner: string, haul: number | null): void;
  dispose(): void;
}

export function createChest(skins: Skins, scene: THREE.Scene, camera: THREE.PerspectiveCamera, el: HTMLElement): Chest {
  const { box, lid, eye } = build(skins);
  const kinds = finds(skins);
  const place = new THREE.Group();
  place.position.set(CHEST.x, 0, CHEST.z);
  place.rotation.y = CHEST.turn;
  place.scale.setScalar(CHEST.size);
  place.add(box, lid);
  scene.add(place);
  // always there and only dimmed: a light that comes and goes would make every material start over
  const shine = new THREE.PointLight('#ffb84a', 0, 6, 1.7);
  shine.position.set(0, 1.25, 0.25);
  place.add(shine);

  const heap = new THREE.InstancedMesh(coinGeometry(), skins.coin, COINS);
  const m = new THREE.Matrix4();
  for (let i = 0; i < COINS; i++) {
    const [x, z, k] = [between(-1, 1), between(-1, 1), i / COINS];
    m.compose(v(x * (W / 2 - 0.32), 0.38 + k * 0.5 + (1 - x * x) * (1 - z * z) * k * 0.34, z * (D / 2 - 0.32)), new THREE.Quaternion().setFromEuler(new THREE.Euler(between(-0.45, 0.45), between(0, 6), between(-0.45, 0.45))), v(0.82, 0.82, 0.82));
    heap.setMatrixAt(i, m);
  }
  heap.castShadow = heap.receiveShadow = true;
  heap.frustumCulled = false;
  const treasures = new THREE.Group();
  place.add(heap, treasures);

  /** whatever is in the air right now */
  const air = new THREE.Group();
  scene.add(air);
  const words = new Set<HTMLElement>();
  const spot = canvas((g) => {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(1, '#fff0');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }, 64);
  const mist = new THREE.CanvasTexture(spot);

  const label = document.createElement('div');
  label.className = 'dh-haul';
  const sum = label.appendChild(document.createElement('b'));
  const whose = label.appendChild(document.createElement('span'));
  el.append(label);

  // ---- motion ----
  const moves = new Set<{ t: number; d: number; f: (k: number) => void; end: () => void }>();
  const run = (d: number, f: (k: number) => void = () => {}) => new Promise<void>((end) => moves.add({ t: 0, d, f, end }));
  let queue = Promise.resolve();
  let waiting = 0;
  let round = 0;
  let haul = 0;
  let shown = 0;
  let drift = 0;
  const setLid = (k: number) => (lid.rotation.x = OPEN * k);

  function reset(to: number) {
    round++;
    waiting = drift = 0;
    queue = Promise.resolve();
    moves.clear();
    for (const o of [...air.children]) {
      if (o instanceof THREE.Sprite) o.material.dispose();
      o.removeFromParent();
    }
    words.forEach((w) => w.remove());
    words.clear();
    haul = shown = to;
    heap.count = coinsFor(to);
    treasures.clear();
    heap.visible = treasures.visible = true;
    place.position.y = 0;
    place.scale.setScalar(CHEST.size);
    setLid(1);
  }
  /** one after the other; after a long pause of the tab nothing is caught up on */
  function then(after: number, act: () => Promise<void>) {
    if (waiting > 2) return reset(after);
    const mine = round;
    waiting++;
    queue = queue.then(async () => {
      if (mine !== round) return;
      await act();
      if (mine === round) waiting--;
    });
  }

  const screen = (p: V) => {
    const q = p.clone().project(camera);
    return [((q.x + 1) / 2) * el.clientWidth, ((1 - q.y) / 2) * el.clientHeight] as const;
  };
  const inside = (x = 0, z = 0) => place.localToWorld(v(x, level(heap.count) + 0.05, z));
  const above = (y = 1.2) => inside().add(v(0, y));
  const arch = (a: V, b: V, lift: number) => new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + lift), b);

  function say(text: string, at: () => V, tone = '', seconds = 1.3, small = '') {
    const w = document.createElement('div');
    w.className = 'dh-word';
    w.dataset.tone = tone;
    w.setAttribute('role', 'status');
    w.append(text);
    if (small) w.appendChild(document.createElement('span')).append(small);
    el.append(w);
    words.add(w);
    void run(seconds, (k) => {
      const [x, y] = screen(at());
      w.style.transform = `translate(${x}px,${y - 34 * out(k)}px) translate(-50%,-50%) scale(${Math.min(1, 0.85 + k)})`;
      w.style.opacity = String(Math.min(1, k * 8, (1 - k) * 4));
    }).then(() => {
      w.remove();
      words.delete(w);
    });
  }
  function haze(color: string, glow: boolean) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mist, color, transparent: true, opacity: 0, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending }));
    air.add(s);
    return s;
  }
  const drop = (s: THREE.Sprite) => {
    s.removeFromParent();
    s.material.dispose();
  };
  function puff(at: V, color: string, n: number, size: number, up: number, glow = false, wide = 1) {
    for (let i = 0; i < n; i++) {
      const s = haze(color, glow);
      const way = v(between(-1, 1) * wide, between(0.2, 1) * up, between(-1, 1) * wide);
      const big = size * between(0.6, 1.3);
      void run(between(0.6, 1.3), (k) => {
        s.position.copy(at).addScaledVector(way, 0.15 + out(k));
        s.scale.setScalar(big * (0.5 + k));
        s.material.opacity = (glow ? 0.8 : 0.4) * Math.min(1, k * 8) * (1 - k);
      }).then(() => drop(s));
    }
  }
  /** the gold rises or sinks to what is in it now */
  function fill(seconds: number) {
    const [a, b, from, to] = [heap.count, coinsFor(haul), shown, haul];
    return run(seconds, (k) => {
      heap.count = Math.round(a + (b - a) * k);
      shown = Math.round(from + (to - from) * k);
      for (const t of treasures.children) t.position.y = level(heap.count) + (t.userData.lift as number);
    });
  }
  const shrink = (o: THREE.Object3D, seconds: number) => {
    const s = o.scale.x;
    void run(seconds, (k) => o.scale.setScalar(s * (1 - k))).then(() => o.removeFromParent());
  };

  async function rain(from: V, n: number) {
    await Promise.all(
      Array.from({ length: n }, async (_, i) => {
        await run(0.01 + i * 0.05);
        const c = new THREE.Mesh(heap.geometry, skins.coin);
        c.castShadow = true;
        c.scale.setScalar(1.35);
        air.add(c);
        const path = arch(from.clone().add(v(between(-0.4, 0.4), between(-0.2, 0.3), between(-0.4, 0.4))), inside(between(-0.6, 0.6), between(-0.25, 0.25)), between(1, 2));
        const [rx, rz] = [between(6, 14), between(4, 10)];
        await run(between(0.55, 0.7), (k) => {
          c.position.copy(path.getPoint(k ** 1.25));
          c.rotation.set(k * rx, 0, k * rz);
        });
        c.removeFromParent();
      }),
    );
  }

  return {
    samples: new THREE.Group().add(...Object.values(kinds)),
    show(on) {
      place.visible = on;
      label.hidden = !on;
      if (!on) reset(0);
    },
    reset,
    coins(at, kind, points) {
      puff(at, kind === 'balken' ? '#9a6a44' : kind === 'gold' ? '#ffcf5a' : '#a79dbb', 14, 1.1, 0.8);
      then(haul + points, async () => {
        haul += points;
        void run(0.6).then(() => stowed(kind === 'gold' || kind === 'balken' ? kind : 'stein'));
        void run(0.5).then(() => {
          void fill(0.45);
          say(`+${points}`, () => above());
        });
        await rain(at, points > 4 ? 20 : points > 1 ? 9 : 5);
      });
    },
    find(at, find, { name, text }, points) {
      const bad = find === 'fluch';
      puff(at, bad ? '#5f8a3a' : '#a79dbb', 14, 1.1, 0.8);
      then(haul + points, async () => {
        // it shows itself first, close to the viewer
        const o = kinds[find].clone();
        const halo = haze(bad ? '#5dff3a' : '#ffb84a', true);
        air.add(o);
        const face = Math.atan2(camera.position.x - at.x, camera.position.z - at.z);
        const near = at.clone().lerp(camera.position, 0.24).add(v(0, 0.6));
        found(find);
        puff(at, bad ? '#7dff5a' : '#ffcf5a', 12, 0.8, 1.2, true);
        say(name, () => near.clone().add(v(0, 2.3)), bad ? 'bad' : '', 1.5, text);
        await run(0.4, (k) => {
          o.position.lerpVectors(at, near, out(k));
          o.scale.setScalar(0.3 + 1.7 * back(k));
          o.rotation.y = face - 1.6 * (1 - out(k));
          halo.position.copy(o.position);
          halo.scale.setScalar(5 * out(k));
          halo.material.opacity = 0.5 * k;
        });
        await run(0.95, (k) => {
          o.rotation.y = face + Math.sin(k * 3) * 0.5;
          o.position.y = near.y + hop(k) * 0.08;
        });
        const n = treasures.children.length;
        const [x, z] = bad ? [0, 0] : SEATS[n % SEATS.length]!;
        const path = arch(o.position.clone(), inside(x, z).add(v(0, bad ? 0 : 0.2)), 1.6);
        const turn = o.rotation.y;
        const size = bad ? 0.8 : 1.3;
        await run(0.62, (k) => {
          o.position.copy(path.getPoint(inOut(k)));
          o.rotation.y = turn + (CHEST.turn - turn) * k + (bad ? 0 : k * Math.PI * 2);
          o.scale.setScalar(2 + (size - 2) * k);
          halo.position.copy(o.position);
          halo.material.opacity = 0.5 * (1 - k);
        });
        drop(halo);
        o.removeFromParent();
        haul = Math.max(0, haul + points);
        if (find !== 'fluch') stowed(find);
        if (bad) {
          puff(inside(), '#6bd14a', 20, 1.4, 2.2, false, 1.2);
          puff(inside(), '#8dff5a', 14, 0.7, 2.6, true, 1.1);
          say(points ? `−${-points}` : 'Nichts verloren', () => above(), 'bad');
          if (n > 1) shrink(treasures.children[n - 1]!, 0.3);
          await fill(0.8);
          return;
        }
        if (n >= SEATS.length) treasures.children[0]!.removeFromParent();
        o.userData.lift = RESTS[find];
        o.scale.setScalar(size / CHEST.size);
        o.position.set(x, level(heap.count) + RESTS[find], z);
        o.rotation.set(between(-0.15, 0.2), between(-0.4, 0.4), between(-0.2, 0.2));
        treasures.add(o);
        puff(inside(x, z), '#ffcf5a', 10, 0.5, 1.6, true);
        await fill(0.45);
      });
    },
    secure(points, goal) {
      then(0, async () => {
        secured(points);
        await run(0.3);
        await run(0.34, (k) => setLid(1 - k ** 2.2));
        void run(0.3, (k) => {
          place.position.y = -0.07 * hop(k);
          place.scale.y = CHEST.size * (1 - 0.05 * hop(k));
        });
        void run(0.18, (k) => setLid(0.07 * hop(k)));
        puff(place.position.clone().add(v(0, 0.4)), '#cbbfae', 12, 1.2, 0.5, false, 1.8);
        heap.visible = treasures.visible = false;
        haul = 0;
        say('Gesichert!', () => place.position.clone().add(v(0, 3.4)), '', 1.6);
        await run(0.3);
        const to = goal();
        if (to) {
          const [x, y] = screen(place.position.clone().add(v(0, 1.8)));
          for (let i = 0; i < 12; i++) {
            const s = document.createElement('i');
            s.className = 'dh-spark';
            document.body.append(s);
            words.add(s);
            const bend = between(-120, 120);
            void run(0.5 + i * 0.05, (k) => {
              const e = inOut(k);
              s.style.transform = `translate(${x + (to.left + to.width / 2 - x) * e + bend * hop(k)}px,${y + (to.top + to.height / 2 - y) * e}px) scale(${1.6 - k * 0.6})`;
              s.style.opacity = String(Math.min(1, k * 6));
            }).then(() => {
              s.remove();
              words.delete(s);
            });
          }
        }
        await run(0.9);
        shown = heap.count = 0;
        treasures.clear();
        heap.visible = treasures.visible = true;
        await run(0.5, (k) => setLid(back(k)));
      });
    },
    lose() {
      then(0, async () => {
        const lost = haul;
        for (let i = 0; i < 3; i++) puff(inside(), i % 2 ? '#ff7a1a' : '#ffc04a', lost ? 22 : 6, 0.6, 4.5, true, 1.3);
        if (lost) {
          puff(inside(), '#3a2a35', 14, 1.6, 2.5, false, 1.1);
          say(`${lost} Beute weg`, () => place.position.clone().add(v(0, 3.6)), 'lost', 1.7);
        }
        for (const t of [...treasures.children]) shrink(t, 0.45);
        haul = 0;
        await fill(0.7);
        await run(0.35, (k) => setLid(1 - 0.35 * hop(k)));
      });
    },
    step(dt, time, owner, state) {
      if (!place.visible) return;
      for (const t of [...moves]) {
        if (!moves.has(t)) continue;
        t.t += dt;
        const k = Math.min(1, t.t / t.d);
        t.f(k);
        if (k < 1) continue;
        moves.delete(t);
        t.end();
      }
      // something was missed (joined late, a lost message): it simply shows what is there
      drift = state === null || waiting || state === haul ? 0 : drift + dt;
      if (drift > 1.2) reset(state!);
      shine.intensity = heap.visible ? (heap.count / COINS) * 9 * (1 + Math.sin(time * 5) * 0.06) : 0;
      eye.emissiveIntensity = 0.4 + (heap.count / COINS) * 1.6 + Math.sin(time * 2.2) * 0.25;
      const [x, y] = screen(place.localToWorld(v(0, -0.4, D / 2 + 0.1)));
      label.style.transform = `translate(${x}px,${y}px) translate(-50%,-20%)`;
      label.style.opacity = shown && heap.visible ? '1' : '0';
      if (sum.textContent !== String(shown)) sum.textContent = String(shown);
      if (whose.textContent !== owner) whose.textContent = owner;
    },
    dispose() {
      reset(0);
      label.remove();
      mist.dispose();
      for (const kind of Object.values(kinds)) kind.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    },
  };
}
