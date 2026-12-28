// The yard of the castle: the round stage the ruin stands on, real steps all the way round it, four pillars for the
// torches, and the castle wall with its towers behind.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvas, painted, texture, type Skins } from './look';

/** the stage, and the steps down from it: how many, how high and how deep */
export const STAGE = { r: 7, steps: 7, rise: 0.34, run: 0.8 };
export const GROUND = -STAGE.steps * STAGE.rise;
/** the torches stand on pillars that break through the steps; the torch itself begins at `top` */
export const PILLAR = { r: 9.8, half: 0.8, top: -0.62 };
export const PILLARS = Array.from({ length: 4 }, (_, i) => {
  const a = Math.PI / 4 + (i * Math.PI) / 2;
  return { x: Math.cos(a) * PILLAR.r, z: Math.sin(a) * PILLAR.r, turn: -a };
});

const between = (a: number, b: number) => a + Math.random() * (b - a);
/** one kind of stone in three shades, darker than the ruin so that it stays the main thing */
const SHADES = ['#a79dc4', '#9c97c4', '#aea0bd'];
const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
type Shade = (x: number, y: number, z: number, up: number) => number;

/** the texture at one scale everywhere, laid on from the side a face looks to; `shade` darkens and lightens */
function dress(from: THREE.BufferGeometry, size: number, shade: Shade) {
  const g = flat(from);
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const [u, v] = [Math.random() * 5, Math.random() * 5];
  const uv = new Float32Array(p.count * 2);
  const color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [nx, ny, nz] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    uv[i * 2] = (ny > 0.7 ? x : nx > nz ? z : x) / size + u;
    uv[i * 2 + 1] = (ny > 0.7 ? z : y) / size + v;
    color.fill(shade(x, y, z, n.getY(i)), i * 3, i * 3 + 3);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return g;
}

/** a stone of a ring: from r0 to r1, its top at 0 */
function sector(r0: number, r1: number, a0: number, a1: number, h: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, a0, a1, false);
  s.absarc(0, 0, r0, a1, a0, true);
  const e = 0.035;
  return new THREE.ExtrudeGeometry(s, { depth: h - e * 2, bevelSize: e, bevelOffset: -e, bevelThickness: e, bevelSegments: 2, curveSegments: 5 }).rotateX(Math.PI / 2).translate(0, -e, 0);
}

function steps(skins: Skins, scene: THREE.Scene) {
  const stones: THREE.BufferGeometry[][] = [[], [], []];
  const ring = (r0: number, r1: number, top: number, h: number) => {
    const n = Math.round((Math.PI * 2 * r1) / 2.1);
    const from = Math.random();
    for (let i = 0; i < n; i++) {
      const gap = 0.012 / r1;
      const tone = between(0.82, 1.1);
      const g = dress(sector(r0, r1, ((i + from) / n) * Math.PI * 2 + gap, ((i + 1 + from) / n) * Math.PI * 2 - gap, h), 2.2, (x, y, z, up) => {
        const out = (Math.hypot(x, z) - r0) / (r1 - r0);
        // the edge feet have worn is light, the corner under the next step is dark
        if (up > 0.5) return tone * (0.62 + 0.5 * out + (out > 0.93 ? 0.3 : 0));
        return tone * (0.5 + 0.55 * Math.min(1, 1 + y / h));
      });
      stones[Math.floor(Math.random() * 3)]!.push(g.translate(0, top + between(-0.012, 0.006), 0));
    }
  };
  ring(6.3, STAGE.r + 0.03, 0.014, STAGE.rise + 0.05);
  for (let k = 0; k < STAGE.steps - 1; k++) ring(STAGE.r + k * STAGE.run - 0.12, STAGE.r + (k + 1) * STAGE.run + 0.03, -(k + 1) * STAGE.rise, STAGE.rise + 0.05);
  // the pillars: foot, shaft, a cap that stands out
  for (const at of PILLARS) {
    const slab = (half: number, low: number, high: number) => {
      const s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x! * half, y! * half)));
      const e = 0.05;
      const g = new THREE.ExtrudeGeometry(s, { depth: high - low - e * 2, bevelSize: e, bevelOffset: -e, bevelThickness: e, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, low + e, 0);
      stones[1]!.push(dress(g, 2, (_x, y, _z, up) => (up > 0.5 ? 1.15 : 0.6 + 0.5 * ((y - GROUND) / (PILLAR.top - GROUND)))).rotateY(at.turn).translate(at.x, 0, at.z));
    };
    slab(PILLAR.half + 0.12, GROUND, GROUND + 0.9);
    slab(PILLAR.half - 0.06, GROUND + 0.8, PILLAR.top - 0.25);
    slab(PILLAR.half + 0.1, PILLAR.top - 0.28, PILLAR.top);
  }
  stones.forEach((list, i) => {
    const material = skins.stein[0]!.clone();
    material.color.set(SHADES[i]!);
    const mesh = new THREE.Mesh(mergeGeometries(list)!, material);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  });
}

// ---------- the stand of the chest ----------

/** two round steps up from the stage, right behind the ruin; `r` is how far out its middle lies */
export const STAND = { r: 9.3, half: 2.35, top: 0.7, step: 0.35, ledge: 0.45 };
const CARPET = { wide: 2.2, end: 4.75, thick: 0.05 };
/** the carpet lies here on the stage: no coins under it */
export const onCarpet = (x: number, z: number) => Math.abs(x) < CARPET.wide / 2 + 0.25 && z < CARPET.end - STAND.r + 0.45;

/** a woven runner: gold borders, and down its middle the eyes of the dragon between lozenges */
const paintCarpet = () =>
  canvas((g) => {
    const N = 1024;
    g.fillStyle = '#8e1424';
    g.fillRect(0, 0, N, N);
    const lozenge = (x: number, y: number, w: number, h: number) => {
      g.beginPath();
      g.moveTo(x, y - h);
      g.lineTo(x + w, y);
      g.lineTo(x, y + h);
      g.lineTo(x - w, y);
      g.closePath();
    };
    // the ground pattern, only a shade apart
    for (let i = 0; i <= 8; i++) {
      for (let j = 0; j <= 8; j++) {
        g.fillStyle = (i + j) % 2 ? '#7a0f1e' : '#9c1a2b';
        lozenge(i * 128, j * 128, 58, 58);
        g.fill();
      }
    }
    // drawn above and below the edge too, so that it repeats
    for (const y of [0, 512, 1024]) {
      g.strokeStyle = '#d29a3a';
      g.lineWidth = 12;
      lozenge(512, y, 220, 236);
      g.stroke();
      g.lineWidth = 5;
      lozenge(512, y, 190, 204);
      g.stroke();
      g.fillStyle = '#dca546';
      g.beginPath();
      g.moveTo(388, y);
      g.quadraticCurveTo(512, y - 118, 636, y);
      g.quadraticCurveTo(512, y + 118, 388, y);
      g.fill();
      g.fillStyle = '#4a0812';
      g.beginPath();
      g.ellipse(512, y, 15, 48, 0, 0, Math.PI * 2);
      g.fill();
    }
    for (const [x, s] of [[0, 1], [N, -1]] as const) {
      const band = (from: number, to: number, color: string) => {
        g.fillStyle = color;
        g.fillRect(Math.min(x + s * from, x + s * to), 0, to - from, N);
      };
      band(0, 26, '#5a0b18');
      band(26, 52, '#d29a3a');
      band(52, 128, '#4a0a1c');
      band(128, 142, '#d29a3a');
      g.fillStyle = '#d8a042';
      for (let k = 0; k <= 16; k++) {
        lozenge(x + s * 90, k * 64, 17, 24);
        g.fill();
      }
    }
    // the pile: short threads in rows
    for (let i = 0; i < 90000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,190,160,0.10)' : 'rgba(20,0,6,0.16)';
      g.fillRect(Math.random() * N, Math.floor(Math.random() * 256) * 4, between(2, 5), 3);
    }
    g.fillStyle = 'rgba(20,0,8,0.10)';
    for (let k = 0; k < N; k += 8) g.fillRect(0, k, N, 3);
  }, 1024);

/** real cloth with a thickness, bent over every edge and following the round steps */
function carpet(group: THREE.Group) {
  const { half, top, step, ledge } = STAND;
  const { wide, end, thick } = CARPET;
  const woven = painted(paintCarpet(), 1.5, {});
  const cloth = new THREE.MeshPhysicalMaterial({ map: woven.map, normalMap: woven.normalMap, color: '#c9b4b4', roughness: 0.96, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#c04a50'), envMapIntensity: 0.2, vertexColors: true, side: THREE.DoubleSide });
  /** one thread lengthwise: from under the chest over both edges down to the stage. Each point: z, y, how deep in a corner */
  const thread = (x: number) => {
    const [r1, r2] = [Math.sqrt(half ** 2 - x * x) + 0.02, Math.sqrt((half + ledge) ** 2 - x * x) + 0.02];
    const line = [[-1, top], [r1, top], [r1, top - step], [r2, top - step], [r2, 0], [end, 0]].map(([z, y], i) => new THREE.Vector2(z! + (i > 0 && i < 5 ? thick : 0), y! + thick));
    const out: [number, number, number][] = [];
    for (let i = 0; i < line.length; i++) {
      const p = line[i]!;
      if (i === 0 || i === line.length - 1) {
        out.push([p.x, p.y, 0]);
        continue;
      }
      const [from, to] = [line[i - 1]!, line[i + 1]!].map((q) => q.clone().sub(p).setLength(0.075).add(p));
      for (let k = 0; k <= 5; k++) {
        const t = k / 5;
        const [u, v, w] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
        out.push([from!.x * u + p.x * v + to!.x * w, from!.y * u + p.y * v + to!.y * w, i % 2 ? 0 : Math.sin(t * Math.PI)]);
      }
      // the long stretches get points of their own, for the soft waves
      const next = line[i + 1]!;
      for (let k = 1; k < 8; k++) out.push([THREE.MathUtils.lerp(to!.x, next.x, k / 8), THREE.MathUtils.lerp(to!.y, next.y, k / 8), 0]);
    }
    return out;
  };
  const across = 24;
  const middle = thread(0);
  const run = [0];
  middle.forEach((p, i) => i && run.push(run[i - 1]! + Math.hypot(p[0] - middle[i - 1]![0], p[1] - middle[i - 1]![1])));
  const [pos, uv, color, index]: number[][] = [[], [], [], []];
  const rows = middle.length;
  // the first and last column hang down to the stone: the cut edge of the cloth
  for (let c = -1; c <= across + 1; c++) {
    const k = Math.min(across, Math.max(0, c));
    const x = (k / across - 0.5) * wide;
    const skirt = c !== k;
    thread(x).forEach(([z, y, deep], j) => {
      const flat = y < thick + 0.01 && z > half + ledge + 0.3;
      const wave = flat ? (Math.sin(z * 4.1 + x * 1.7) + Math.sin(z * 2.3 - x * 3.1)) * 0.006 + 0.008 : 0;
      const wall = j > 1 && j < rows - 9 && Math.abs(y - top - thick) > 0.08 && Math.abs(y - top + step - thick) > 0.08 && y > thick + 0.08;
      pos.push(x, y + wave - (skirt && !wall ? thick + 0.01 : 0), z - (skirt && wall ? thick + 0.01 : 0));
      uv.push(k / across, run[j]! / wide);
      const light = skirt ? 0.45 : 1 - 0.45 * deep;
      color.push(light, light, light);
      if (c > across || j === rows - 1) return;
      const at = (c + 1) * rows + j;
      index.push(at, at + 1, at + rows, at + 1, at + rows + 1, at + rows);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, cloth);
  mesh.receiveShadow = true;
  group.add(mesh);

  // a sewn hem, and gold threads that hang out of it
  const thread2 = new THREE.MeshStandardMaterial({ color: '#c99238', roughness: 0.75 });
  const hem = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, wide - 0.06, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.85, 1.3), thread2);
  hem.position.set(0, 0.045, end);
  hem.receiveShadow = true;
  const n = 74;
  const fringe = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.009, 0.24, 5).rotateX(Math.PI / 2).translate(0, 0, 0.12), thread2, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) fringe.setMatrixAt(i, m.makeRotationFromEuler(new THREE.Euler(0.09, between(-0.16, 0.16), 0)).setPosition((i / (n - 1) - 0.5) * (wide - 0.06), 0.035, end + 0.02));
  group.add(hem, fringe);
}

export function createStand(skins: Skins, scene: THREE.Scene) {
  const { r, half, top, step, ledge } = STAND;
  const group = new THREE.Group();
  group.position.z = -r;
  scene.add(group);
  const stones: THREE.BufferGeometry[][] = [[], [], []];
  /** a round course of curved stones, a joint always in the middle of the front */
  const course = (r0: number, r1: number, high: number, h: number, n: number, light = 1) => {
    const from = 0.25 * n + 0.5;
    for (let i = 0; i < n; i++) {
      const gap = 0.014 / r1;
      const tone = between(0.88, 1.06) * light;
      const g = dress(sector(r0, r1, ((i + from) / n) * Math.PI * 2 + gap, ((i + 1 + from) / n) * Math.PI * 2 - gap, h), 2.2, (_x, y, _z, up) => tone * (up > 0.5 ? 1.02 : 0.62 + 0.42 * Math.min(1, 1 + y / h)));
      stones[i % 3]!.push(g.translate(0, high, 0));
    }
  };
  course(half - 0.8, half, top, step + 0.05, 14, 1.1);
  course(0.001, half - 0.81, top - 0.01, 0.3, 6, 0.9);
  course(half - 0.4, half + ledge, top - step, step + 0.05, 16, 1.05);
  const n = Math.round(-GROUND / 0.6);
  for (let k = 0; k < n; k++) course(half - 0.4, half + ledge - 0.1, (k * GROUND) / n, -GROUND / n, 12);
  stones.forEach((list, i) => {
    const material = skins.stein[0]!.clone();
    material.color.set(SHADES[i]!);
    const mesh = new THREE.Mesh(mergeGeometries(list)!, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  });
  // a band of gold round the upper step
  const band = new THREE.Mesh(new THREE.TorusGeometry(half - 0.012, 0.03, 8, 96).rotateX(Math.PI / 2), skins.coin);
  band.position.y = top - 0.13;
  group.add(band);
  carpet(group);
  return group;
}

// ---------- the castle ----------

const RING = 45;
const TOWERS = 10;
const WALL = 8.6;

/** a banner like the ones over the table: red cloth, a gold hem, the eye of the dragon */
const paintBanner = () =>
  canvas((g) => {
    const cloth = g.createLinearGradient(0, 0, 256, 0);
    for (let i = 0; i <= 6; i++) cloth.addColorStop(i / 6, i % 2 ? '#a81c30' : '#6d1020');
    g.fillStyle = cloth;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#e0a63a';
    g.lineWidth = 12;
    g.strokeRect(12, 8, 232, 240);
    g.fillStyle = '#e9b548';
    g.beginPath();
    g.moveTo(44, 116);
    g.quadraticCurveTo(128, 34, 212, 116);
    g.quadraticCurveTo(128, 198, 44, 116);
    g.fill();
    g.fillStyle = '#4a0a14';
    g.beginPath();
    g.ellipse(128, 116, 13, 38, 0, 0, Math.PI * 2);
    g.fill();
  }, 256);

function castle(skins: Skins, scene: THREE.Scene, glowMap: THREE.Texture) {
  const parts = { stone: [] as THREE.BufferGeometry[], roof: [] as THREE.BufferGeometry[], light: [] as THREE.BufferGeometry[], iron: [] as THREE.BufferGeometry[], cloth: [] as THREE.BufferGeometry[] };
  const glows: THREE.Vector3[] = [];
  /** dark at the foot, lighter where the moon reaches */
  const old: Shade = (_x, y, _z, up) => (0.5 + 0.6 * THREE.MathUtils.smoothstep(y - GROUND, 0, 9)) * (up > 0.5 ? 1.35 : 1);
  const m = new THREE.Matrix4();
  const put = (to: keyof typeof parts, g: THREE.BufferGeometry, x: number, z: number, turn: number) => {
    parts[to].push(g.applyMatrix4(m.makeRotationY(turn).setPosition(x, 0, z)));
  };
  /** a box standing at `low`, its middle at x and z */
  const box = (w: number, h: number, d: number, x: number, low: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, low + h / 2, z);
  const arch = (w: number, h: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(-w / 2, h - w * 0.55);
    s.quadraticCurveTo(-w / 2, h - w * 0.1, 0, h);
    s.quadraticCurveTo(w / 2, h - w * 0.1, w / 2, h - w * 0.55);
    s.lineTo(w / 2, 0);
    s.closePath();
    return s;
  };
  /** a pointed window in a stone frame; its wall looks towards +z */
  const windowAt = (w: number, h: number, x: number, low: number, z: number, lit: boolean) => {
    const frame = arch(w + 0.5, h + 0.4);
    frame.holes.push(new THREE.Path(arch(w, h).getPoints(8).map((p) => new THREE.Vector2(p.x, p.y + 0.14)).reverse()));
    const stone = new THREE.ExtrudeGeometry(frame, { depth: 0.3, bevelEnabled: false, curveSegments: 8 }).translate(x, low - 0.14, z);
    const pane = flat(new THREE.ShapeGeometry(arch(w, h), 8)).translate(x, low, z + 0.06);
    const cross = [box(0.09, h * 0.94, 0.1, x, low, z + 0.1), box(w, 0.09, 0.1, x, low + h * 0.5, z + 0.1)];
    return { stone, pane, cross, lit };
  };
  const addWindow = (win: ReturnType<typeof windowAt>, x: number, z: number, turn: number) => {
    put('stone', dress(win.stone, 4, () => 1.25), x, z, turn);
    put(win.lit ? 'light' : 'iron', win.pane, x, z, turn);
    if (win.lit) win.cross.forEach((c) => put('iron', flat(c), x, z, turn));
  };
  /** teeth along a straight parapet */
  const teeth = (long: number, z: number, low: number, turn: number, x: number, at: number) => {
    const n = Math.floor(long / 2);
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 2;
      put('stone', dress(box(1.15, 1.15, 0.7, off, low, z), 4, old), x, at, turn);
      put('stone', dress(box(1.3, 0.16, 0.86, off, low + 1.15, z), 4, () => 1.5), x, at, turn);
    }
  };

  // a tower stands right behind the ruin as the game begins, so the walls beside it are what one sees
  const first = Math.atan2(-Math.cos(0.7), -Math.sin(0.7));
  const angle = (i: number) => first + (i / TOWERS) * Math.PI * 2;
  for (let i = 0; i < TOWERS; i++) {
    // ---- a tower ----
    const a = angle(i);
    const [x, z] = [Math.cos(a) * RING, Math.sin(a) * RING];
    const turn = -a - Math.PI / 2;
    const h = 13 + [0, 1.5, 3.5, 0.5, 2.5][i % 5]!;
    const top = GROUND + h;
    const round = (r1: number, r0: number, tall: number, low: number) => new THREE.CylinderGeometry(r1, r0, tall, 20, 1).translate(0, low + tall / 2, 0);
    const add = (g: THREE.BufferGeometry, shade: Shade = old) => put('stone', dress(g, 4, shade), x, z, turn);
    add(round(3.1, 3.2, h, GROUND));
    add(round(3.2, 3.9, 1.8, GROUND));
    add(round(3.3, 3.3, 0.3, GROUND + h * 0.55), () => 1.2);
    add(round(3.75, 3.15, 0.8, top - 0.7), () => 0.75);
    add(round(3.75, 3.75, 1.1, top));
    for (let k = 0; k < 10; k++) {
      const b = (k / 10) * Math.PI * 2;
      put('stone', dress(box(1.25, 1.1, 0.6, 0, top + 1.1, 3.45), 4, old).rotateY(b), x, z, turn);
    }
    // its roof: slates that sweep outwards at the eaves, a gold ball, a pennant
    const roof = new THREE.LatheGeometry([[3.3, 0], [2.9, 0.35], [2.2, 1.6], [1.3, 3.6], [0.5, 5.6], [0.05, 6.8]].map(([r, y]) => new THREE.Vector2(r!, y!)), 20);
    const slates = roof.getAttribute('uv');
    for (let k = 0; k < slates.count; k++) slates.setXY(k, slates.getX(k) * 5, slates.getY(k) * 2.4);
    put('roof', flat(roof.translate(0, top + 1.2, 0)), x, z, turn);
    put('light', flat(new THREE.SphereGeometry(0.2, 10, 8)).translate(0, top + 8.1, 0), x, z, turn);
    put('iron', flat(new THREE.CylinderGeometry(0.05, 0.05, 2, 6)).translate(0, top + 9, 0), x, z, turn);
    for (const [w, tall, low, side, lit] of [[0.8, 2, h * 0.68, 0, i % 3 !== 1], [0.55, 1.4, h * 0.34, 0.5, i % 2 === 0], [0.55, 1.4, h * 0.4, -0.55, i % 4 === 1]] as const) addWindow(windowAt(w, tall, 0, GROUND + low, 3.08, lit), x, z, turn + side);

    // ---- the wall to the next one ----
    const b = angle(i + 0.5);
    const r = RING * Math.cos(Math.PI / TOWERS);
    const [wx, wz] = [Math.cos(b) * r, Math.sin(b) * r];
    const face = -b - Math.PI / 2;
    const long = 2 * RING * Math.sin(Math.PI / TOWERS) - 5;
    const wall = (g: THREE.BufferGeometry, shade: Shade = old) => put('stone', dress(g, 4, shade), wx, wz, face);
    const crown = GROUND + WALL;
    // several courses, so the shading has something to run along
    for (let k = 0; k < 4; k++) wall(box(long + 1, WALL / 4, 1.8, 0, GROUND + (k * WALL) / 4, 0));
    wall(box(long, 1.1, 2.5, 0, GROUND, 0));
    wall(box(long, 0.3, 2.3, 0, crown - 0.3, 0), () => 1.3);
    for (let k = 0; k < Math.floor(long / 1.5); k++) wall(box(0.45, 0.6, 0.35, (k - (Math.floor(long / 1.5) - 1) / 2) * 1.5, crown - 0.9, 1.05), () => 0.85);
    wall(box(long, 0.7, 0.7, 0, crown, 0.8));
    teeth(long, 0.8, crown + 0.7, face, wx, wz);
    if (i === TOWERS - 1) {
      // the gate: a house in front of the wall, a tall arch, a grating
      const gate = GROUND + WALL + 2.6;
      const opening = new THREE.Shape([[-4.2, 0], [4.2, 0], [4.2, gate - GROUND], [-4.2, gate - GROUND]].map(([u, v]) => new THREE.Vector2(u, v)));
      opening.holes.push(new THREE.Path(arch(4.2, 6.2).getPoints(12).reverse()));
      wall(new THREE.ExtrudeGeometry(opening, { depth: 1.6, bevelEnabled: false }).translate(0, GROUND, 0.9));
      const rib = arch(4.9, 6.65);
      rib.holes.push(new THREE.Path(arch(4.2, 6.2).getPoints(12).reverse()));
      wall(new THREE.ExtrudeGeometry(rib, { depth: 0.25, bevelEnabled: false }).translate(0, GROUND, 2.45), () => 1.45);
      put('iron', flat(new THREE.ShapeGeometry(arch(4.2, 6.2), 10)).translate(0, GROUND, 0.95), wx, wz, face);
      for (let k = -3; k <= 3; k++) put('cloth', flat(box(0.16, 6 - Math.abs(k) * 0.4, 0.16, k * 0.58, GROUND, 1.5)), wx, wz, face);
      for (let k = 1; k < 9; k++) put('cloth', flat(box(4, 0.13, 0.13, 0, GROUND + k * 0.62, 1.55)), wx, wz, face);
      wall(box(8.9, 0.3, 2.2, 0, gate - 0.3, 1.6), () => 1.3);
      teeth(8.8, 2.2, gate, face, wx, wz);
      for (const s of [-1.5, 1.5]) addWindow(windowAt(0.7, 1.7, s, GROUND + 7.4, 2.48, true), wx, wz, face);
    } else {
      wall(box(1.5, WALL - 1.4, 1, 0, GROUND, 1.2));
      for (const s of [-1, 1]) addWindow(windowAt(0.75, 2, s * long * 0.36, GROUND + 3.6, 0.88, (i * 3 + s) % 4 !== 0), wx, wz, face);
    }
    // two fires on every wall, hung on iron
    for (const s of [-1, 1]) {
      const [fx, low, fz] = [s * long * 0.235, GROUND + 4.2, i === TOWERS - 1 ? 1.5 : 1.3];
      put('iron', flat(new THREE.CylinderGeometry(0.28, 0.12, 0.5, 8)).translate(fx, low, fz), wx, wz, face);
      put('light', flat(new THREE.ConeGeometry(0.24, 0.95, 8)).translate(fx, low + 0.7, fz), wx, wz, face);
      glows.push(new THREE.Vector3(fx, low + 0.7, fz + 0.3).applyMatrix4(m.makeRotationY(face).setPosition(wx, 0, wz)));
    }
  }

  const bake = (list: THREE.BufferGeometry[], material: THREE.Material) => {
    const keep = list.map((g) => {
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(material.vertexColors ? ['color'] : [])].includes(name)) g.deleteAttribute(name);
      return g;
    });
    const mesh = new THREE.Mesh(mergeGeometries(keep)!, material);
    scene.add(mesh);
    keep.forEach((g) => g.dispose());
    return mesh;
  };
  const stone = skins.wall.clone();
  stone.vertexColors = true;
  // much darker than the stage, so the eye stays with the ruin
  stone.color.setRGB(0.34, 0.33, 0.56);
  const roof = skins.wall.clone();
  roof.color.setRGB(0.15, 0.21, 0.5);
  roof.side = THREE.DoubleSide;
  bake(parts.stone, stone);
  bake(parts.roof, roof);
  bake(parts.light, new THREE.MeshBasicMaterial({ color: '#ffb347', fog: false }));
  bake(parts.iron, new THREE.MeshStandardMaterial({ color: '#15121f', roughness: 0.8 }));
  bake(parts.cloth, new THREE.MeshStandardMaterial({ color: '#4c4660', roughness: 0.5, metalness: 0.5 }));

  // banners over the buttresses, stirring in the wind
  const wind = { value: 0 };
  const cloth = new THREE.MeshStandardMaterial({ map: texture(paintBanner()), color: '#8d8494', roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.5 });
  cloth.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat hang = 1.0 - uv.y;\ntransformed.z += sin(uWind * 1.6 + hang * 4.0 + position.x * 1.5 + float(gl_InstanceID)) * 0.22 * hang;');
  };
  const hung = new THREE.PlaneGeometry(2.3, 5, 4, 12);
  const p = hung.getAttribute('position');
  // a point at the bottom
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) + Math.abs(p.getX(i)) * 0.45 * (-p.getY(i) / 2.5));
  hung.computeVertexNormals();
  const banners = new THREE.InstancedMesh(hung, cloth, TOWERS - 1);
  for (let i = 0; i < TOWERS - 1; i++) {
    const b = angle(i + 0.5);
    const r = RING * Math.cos(Math.PI / TOWERS) - 2;
    banners.setMatrixAt(i, m.makeRotationY(-b - Math.PI / 2).setPosition(Math.cos(b) * r, GROUND + 4.5, Math.sin(b) * r));
  }
  banners.frustumCulled = false;
  scene.add(banners);

  const fires = new THREE.BufferGeometry().setFromPoints(glows);
  const halo = new THREE.PointsMaterial({ map: glowMap, color: '#ff8a2c', size: 7, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  scene.add(new THREE.Points(fires, halo));
  return (time: number) => {
    wind.value = time;
    halo.opacity = 0.58 + Math.sin(time * 9) * 0.04 + Math.sin(time * 23) * 0.03;
  };
}

/** builds it all; returns what moves it */
export function createYard(skins: Skins, scene: THREE.Scene, glowMap: THREE.Texture) {
  const tile = (g: THREE.BufferGeometry, n: number) => {
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * n, uv.getY(i) * n);
    return g;
  };
  // the torches light the ground around the steps, further out it sinks into the night
  const paving = tile(new THREE.RingGeometry(0.01, 60, 64, 30), 24);
  const at = paving.getAttribute('position');
  const tone = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) tone.fill(0.32 + 0.68 * (1 - THREE.MathUtils.smoothstep(Math.hypot(at.getX(i), at.getY(i)), 11, 30)), i * 3, i * 3 + 3);
  paving.setAttribute('color', new THREE.BufferAttribute(tone, 3));
  const slabs = skins.wall.clone();
  slabs.vertexColors = true;
  const ground = new THREE.Mesh(paving, slabs);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND;
  ground.receiveShadow = true;
  const stage = new THREE.Mesh(tile(new THREE.CircleGeometry(STAGE.r - 0.3, 64), 3.1), skins.floor);
  stage.rotation.x = -Math.PI / 2;
  stage.receiveShadow = true;
  scene.add(ground, stage);
  steps(skins, scene);
  return castle(skins, scene, glowMap);
}
