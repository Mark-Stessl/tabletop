// How Drachenhort looks: hand-painted stone, wood and gold, the dragon (built in Blender, scripts/blender), and
// the night around the ruin.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { drachenhort } from '@tabletop/shared';
import dragonUrl from './models/dragon.glb?url';

// ---------- painting ----------

const S = 512;
type Ctx = CanvasRenderingContext2D;
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** draws once and again across the edges, so the picture can be laid side by side */
function wrapped(g: Ctx, x: number, y: number, reach: number, draw: (x: number, y: number) => void) {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -reach && x + dx < S + reach && y + dy > -reach && y + dy < S + reach) draw(x + dx, y + dy);
}

/** a soft round dab of paint */
function dab(g: Ctx, x: number, y: number, r: number, color: string, alpha: number) {
  wrapped(g, x, y, r, (px, py) => {
    const grad = g.createRadialGradient(px, py, 0, px, py, r);
    grad.addColorStop(0, `rgba(${color},${alpha})`);
    grad.addColorStop(0.65, `rgba(${color},${alpha * 0.7})`);
    grad.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = grad;
    g.fillRect(px - r, py - r, r * 2, r * 2);
  });
}

/** a broken line; with a lit lower lip it reads as cut into the surface */
function crack(g: Ctx, x: number, y: number, steps: number, len: number, width: number) {
  const pts = [[x, y]];
  let a = between(0, Math.PI * 2);
  for (let i = 0; i < steps; i++) {
    a += between(-0.9, 0.9);
    x += Math.cos(a) * len;
    y += Math.sin(a) * len;
    pts.push([x, y]);
  }
  wrapped(g, pts[0]![0]!, pts[0]![1]!, steps * len, (px, py) => {
    const ox = px - pts[0]![0]!;
    const oy = py - pts[0]![1]!;
    for (const [style, shift, w] of [['rgba(255,240,215,0.34)', 2.2, width], ['rgba(28,14,24,0.7)', 0, width]] as const) {
      g.strokeStyle = style;
      g.lineCap = 'round';
      pts.slice(1).forEach(([qx, qy], i) => {
        g.lineWidth = w * (1 - i / pts.length);
        g.beginPath();
        g.moveTo(pts[i]![0]! + ox, pts[i]![1]! + oy + shift);
        g.lineTo(qx! + ox, qy! + oy + shift);
        g.stroke();
      });
    }
  });
}

function canvas(draw: (g: Ctx) => void, size = S) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d', { willReadFrequently: true })!);
  return c;
}

const paintStone = (base: string, moss: boolean) =>
  canvas((g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    // big soft strokes of light, shadow and a little colour
    for (let i = 0; i < 90; i++) dab(g, between(0, S), between(0, S), between(30, 110), ['255,238,214', '40,26,62', '176,120,96', '110,130,170'][i % 4]!, between(0.08, 0.2));
    // chiselled faces: flat patches with a lit upper edge
    for (let i = 0; i < 46; i++) {
      const x = between(0, S);
      const y = between(0, S);
      const r = between(20, 56);
      const corners = Array.from({ length: 6 }, (_, k) => [Math.cos((k / 6) * Math.PI * 2) * r * between(0.6, 1.2), Math.sin((k / 6) * Math.PI * 2) * r * between(0.4, 0.8)]);
      wrapped(g, x, y, r * 1.3, (px, py) => {
        g.beginPath();
        corners.forEach(([cx, cy], k) => (k ? g.lineTo(px + cx!, py + cy!) : g.moveTo(px + cx!, py + cy!)));
        g.closePath();
        g.fillStyle = i % 2 ? 'rgba(255,240,220,0.09)' : 'rgba(30,18,40,0.11)';
        g.fill();
        g.strokeStyle = 'rgba(255,244,224,0.22)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(px + corners[3]![0]!, py + corners[3]![1]!);
        g.lineTo(px + corners[4]![0]!, py + corners[4]![1]!);
        g.lineTo(px + corners[5]![0]!, py + corners[5]![1]!);
        g.stroke();
      });
    }
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = Math.random() < 0.55 ? `rgba(30,16,36,${between(0.1, 0.35)})` : `rgba(255,240,215,${between(0.1, 0.32)})`;
      g.beginPath();
      g.arc(between(0, S), between(0, S), between(0.6, 3), 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 9; i++) crack(g, between(0, S), between(0, S), 3 + Math.floor(between(0, 5)), between(14, 30), between(2.5, 4.5));
    if (!moss) return;
    for (let patch = 0; patch < 6; patch++) {
      const cx = between(0, S);
      const cy = between(0, S);
      const spread = between(34, 80);
      dab(g, cx, cy, spread, '56,82,34', 0.6);
      for (let i = 0; i < 260; i++) {
        const a = between(0, Math.PI * 2);
        const d = Math.pow(Math.random(), 0.7) * spread;
        const x = cx + Math.cos(a) * d * 1.3;
        const y = cy + Math.sin(a) * d * 0.7;
        g.fillStyle = ['#4f7a2c', '#6b9a34', '#3c5e26', '#8fb444'][Math.floor(between(0, 4))]!;
        const r = between(1.5, 4.5);
        wrapped(g, x, y, r, (px, py) => {
          g.beginPath();
          g.arc(px, py, r, 0, Math.PI * 2);
          g.fill();
        });
      }
    }
  });

/** planks seen from the side: the grain runs from left to right */
const paintWood = (base: string) =>
  canvas((g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) {
      const y = between(0, S);
      g.fillStyle = i % 2 ? `rgba(255,196,120,${between(0.05, 0.17)})` : `rgba(52,20,8,${between(0.06, 0.2)})`;
      const h = between(4, 26);
      for (const dy of [-S, 0, S]) g.fillRect(0, y + dy, S, h);
    }
    const knots = [0, 1, 2].map(() => ({ x: between(60, S - 60), y: between(40, S - 40), r: between(12, 24) }));
    for (let y0 = 0; y0 < S; y0 += between(9, 22)) {
      const phase = between(0, 7);
      const amp = between(1, 6);
      const waves = 1 + Math.floor(between(0, 3));
      const at = (x: number) => {
        let y = y0 + Math.sin((x / S) * Math.PI * 2 * waves + phase) * amp;
        // the grain bends round the knots
        for (const k of knots) {
          const d = y - k.y;
          const near = Math.exp(-(((x - k.x) / (k.r * 2.6)) ** 2)) * Math.exp(-((d / (k.r * 2)) ** 2));
          y += Math.sign(d || 1) * near * k.r * 1.2;
        }
        return y;
      };
      const width = between(1.2, 3.6);
      for (const [style, shift] of [['rgba(255,206,140,0.34)', width * 0.9], [`rgba(48,18,6,${between(0.35, 0.72)})`, 0]] as const) {
        g.strokeStyle = style;
        g.lineWidth = width;
        for (const dy of [-S, 0, S]) {
          g.beginPath();
          for (let x = 0; x <= S; x += 8) g.lineTo(x, at(x) + shift + dy);
          g.stroke();
        }
      }
    }
    for (const k of knots) {
      for (let ring = 5; ring >= 1; ring--) {
        g.fillStyle = ring % 2 ? '#4a230f' : '#8a4e24';
        g.beginPath();
        g.ellipse(k.x, k.y, (k.r * ring) / 3.4, (k.r * ring) / 6, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    for (let i = 0; i < 14; i++) {
      const x = between(0, S);
      const y = between(0, S);
      g.strokeStyle = 'rgba(30,10,4,0.6)';
      g.lineWidth = between(1.5, 3);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + between(20, 70), y + between(-3, 3));
      g.stroke();
    }
  });

/** the sawn end of a beam */
const paintEnd = () =>
  canvas((g) => {
    g.fillStyle = '#b9813f';
    g.fillRect(0, 0, S, S);
    const cx = S * between(0.42, 0.58);
    const cy = S * 0.7;
    for (let r = 14; r < S; r += between(11, 24)) {
      g.strokeStyle = `rgba(86,44,14,${between(0.4, 0.8)})`;
      g.lineWidth = between(2.5, 7);
      g.beginPath();
      for (let a = 0; a <= 6.4; a += 0.2) g.lineTo(cx + Math.cos(a) * r * (1 + Math.sin(a * 3 + r) * 0.04), cy + Math.sin(a) * r * 0.82);
      g.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const a = between(0, Math.PI * 2);
      crack(g, cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, 4, 24, 3.5);
    }
    g.strokeStyle = 'rgba(60,26,8,0.55)';
    g.lineWidth = 22;
    g.strokeRect(0, 0, S, S);
  });

const paintGold = () =>
  canvas((g) => {
    g.fillStyle = '#f5ba3c';
    g.fillRect(0, 0, S, S);
    // hammered
    for (let i = 0; i < 420; i++) {
      const x = between(0, S);
      const y = between(0, S);
      const r = between(9, 24);
      dab(g, x, y, r, '150,88,10', 0.3);
      dab(g, x - r * 0.25, y - r * 0.3, r * 0.6, '255,240,180', 0.5);
    }
    for (let i = 0; i < 6; i++) crack(g, between(0, S), between(0, S), 3, 12, 2);
  });

/** dressed stone blocks, for the walls all round */
const paintBricks = (base: string, rows: number) =>
  canvas((g) => {
    g.fillStyle = '#1c1628';
    g.fillRect(0, 0, S, S);
    const h = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * -60;
      while (x < S) {
        const w = between(90, 170);
        g.fillStyle = base;
        for (const dx of [0, S]) {
          g.beginPath();
          g.roundRect(x + dx + 4, r * h + 4, w - 8, h - 8, 14);
          g.fill();
        }
        dab(g, x + w / 2, r * h + h / 2, w * 0.5, Math.random() < 0.5 ? '255,232,208' : '20,12,44', between(0.1, 0.24));
        g.fillStyle = 'rgba(255,240,220,0.2)';
        g.fillRect(x + 12, r * h + 6, w - 24, 4);
        x += w;
      }
    }
    for (let i = 0; i < 700; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(10,6,18,0.3)' : 'rgba(255,236,214,0.18)';
      g.fillRect(between(0, S), between(0, S), between(1, 4), between(1, 4));
    }
    for (let i = 0; i < 6; i++) crack(g, between(0, S), between(0, S), 4, 22, 3);
  });

/** the relief that goes with a painting: what is painted light stands out */
function relief(c: HTMLCanvasElement, strength: number) {
  const w = c.width;
  const src = c.getContext('2d')!.getImageData(0, 0, w, w).data;
  const height = new Float32Array(w * w);
  for (let i = 0; i < w * w; i++) height[i] = (src[i * 4]! * 0.3 + src[i * 4 + 1]! * 0.59 + src[i * 4 + 2]! * 0.11) / 255;
  return canvas((g) => {
    const out = g.createImageData(w, w);
    const at = (x: number, y: number) => height[((y + w) % w) * w + ((x + w) % w)]!;
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        const nx = -(at(x + 1, y) - at(x - 1, y)) * strength;
        const ny = (at(x, y + 1) - at(x, y - 1)) * strength;
        const l = Math.hypot(nx, ny, 1);
        out.data.set([(nx / l) * 127 + 128, (ny / l) * 127 + 128, (1 / l) * 127 + 128, 255], (y * w + x) * 4);
      }
    }
    g.putImageData(out, 0, 0);
  }, w);
}

function texture(c: HTMLCanvasElement, color = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function painted(c: HTMLCanvasElement, bump: number, extra: THREE.MeshStandardMaterialParameters) {
  return new THREE.MeshStandardMaterial({ map: texture(c), normalMap: texture(relief(c, bump), false), ...extra });
}

const flat = (color: string, roughness = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

let skinned: ReturnType<typeof paintSkins> | null = null;
/** painting takes a moment, so it happens once */
export const createSkins = () => (skinned ??= paintSkins());

function paintSkins() {
  const piece = { vertexColors: true, envMapIntensity: 0.25 };
  const stone = (c: string, moss = false) => painted(paintStone(c, moss), 3.2, { ...piece, roughness: 0.86 });
  const wood = (c: string) => painted(paintWood(c), 2.6, { ...piece, roughness: 0.6 });
  const gold = paintGold();
  return {
    stein: [stone('#8d819f'), stone('#6f7d9c'), stone('#9a8676'), stone('#7f778e', true)],
    quader: [stone('#a5835c'), stone('#8c7660', true), stone('#9b7d6a')],
    balken: [wood('#9a5524'), wood('#82411f'), wood('#a9662c')],
    gold: [painted(gold, 1.6, { ...piece, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.1 })],
    platte: [stone('#6f6683', true)],
    end: painted(paintEnd(), 2.4, { ...piece, roughness: 0.72 }),
    iron: flat('#3a3644', 0.36, { metalness: 0.75, envMapIntensity: 1 }),
    rivet: flat('#b9b2c6', 0.3, { metalness: 0.85, envMapIntensity: 1 }),
    ruby: flat('#e0243c', 0.08, { metalness: 0.3, emissive: '#4a0410', envMapIntensity: 1.2 }),
    floor: painted(paintBricks('#554c68', 6), 2.2, { color: '#a49cbc', roughness: 0.92, envMapIntensity: 0.1 }),
    wall: painted(paintBricks('#3c3658', 7), 3, { color: '#7a73a0', roughness: 0.96, envMapIntensity: 0.05 }),
    coin: painted(gold, 1.2, { roughness: 0.26, metalness: 0.9 }),
  };
}
export type Skins = ReturnType<typeof createSkins>;

// ---------- the pieces ----------

const noise = new ImprovedNoise();

/**
 * A block with rounded, chipped edges, never larger than its physics box. The texture lies on it at world
 * scale with the grain along the longest side; the colours per corner paint lit edges and a darker foot.
 */
function block(size: drachenhort.Vec, round: number, rough: number, chips: number, seed: number) {
  const half = [size.x / 2, size.y / 2, size.z / 2];
  const long = half.indexOf(Math.max(...half));
  const steps = (h: number) => {
    const inner = h - round;
    const n = Math.max(1, Math.ceil((inner * 2) / 0.13));
    const mid = Array.from({ length: n + 1 }, (_, i) => -inner + (i / n) * inner * 2);
    return [-h, -h + round * 0.18, -h + round * 0.55, ...mid, h - round * 0.55, h - round * 0.18, h];
  };
  const list = half.map(steps);
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const sides: number[] = [];
  const ends: number[] = [];
  const shift = [noise.noise(seed * 1.37, 0.5, 0.5) * 3, noise.noise(0.5, seed * 2.11, 0.5) * 3];
  for (let w = 0; w < 3; w++) {
    for (const s of [-1, 1]) {
      const end = w === long;
      const others = [0, 1, 2].filter((k) => k !== w);
      // the first of the two runs along the grain
      const u = others.includes(long) ? long : others[0] === 1 ? others[1]! : others[0]!;
      const v = others.find((k) => k !== u)!;
      const U = list[u]!;
      const V = list[v]!;
      const base = pos.length / 3;
      for (const b of V) {
        for (const a of U) {
          const p = [0, 0, 0];
          p[w] = s * half[w]!;
          p[u] = a;
          p[v] = b;
          const inner = p.map((x, k) => THREE.MathUtils.clamp(x, -half[k]! + round, half[k]! - round));
          const edges = p.filter((x, k) => Math.abs(x) > half[k]! - round + 1e-6).length;
          const d = [p[0]! - inner[0]!, p[1]! - inner[1]!, p[2]! - inner[2]!];
          const len = Math.hypot(d[0]!, d[1]!, d[2]!) || 1;
          const nx = d[0]! / len;
          const ny = d[1]! / len;
          const nz = d[2]! / len;
          let q = [inner[0]! + nx * round, inner[1]! + ny * round, inner[2]! + nz * round];
          const lump = Math.max(0, noise.noise(q[0]! * 2.3 + seed, q[1]! * 2.3, q[2]! * 2.3));
          const bite = edges > 1 ? Math.max(0, noise.noise(q[0]! * 4.5, q[1]! * 4.5 + seed, q[2]! * 4.5) - 0.12) * chips : 0;
          const dent = lump * rough + bite;
          q = [q[0]! - nx * dent, q[1]! - ny * dent, q[2]! - nz * dent];
          pos.push(q[0]!, q[1]!, q[2]!);
          if (end) uv.push(q[u]! / Math.max(1, half[u]! * 2) + 0.5, q[v]! / Math.max(1, half[v]! * 2) + 0.5);
          else uv.push(q[u]! / 2 + shift[0]!, q[v]! / 2 + shift[1]!);
          let light = edges > 1 ? (ny > 0.2 ? 1.5 : 1.16) : 1;
          if (bite > 0.015) light *= 1.18;
          const height = (q[1]! + half[1]!) / size.y;
          light *= 0.74 + 0.32 * THREE.MathUtils.smoothstep(height, 0, 0.75);
          col.push(light, light, light);
        }
      }
      const flip = (w === 0 ? 1 : w === 1 ? -1 : 1) * s * (u < v ? 1 : -1) * ((w === 1 ? [0, 2] : w === 0 ? [1, 2] : [0, 1]).includes(u) ? 1 : -1) < 0;
      const out = end ? ends : sides;
      for (let j = 0; j < V.length - 1; j++) {
        for (let i = 0; i < U.length - 1; i++) {
          const k = base + j * U.length + i;
          const quad = flip ? [k, k + U.length, k + 1, k + 1, k + U.length, k + U.length + 1] : [k, k + 1, k + U.length, k + 1, k + U.length + 1, k + U.length];
          out.push(...quad);
        }
      }
    }
  }
  // smooth across the faces: corners at the same spot share one normal
  const sum = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${pos[i * 3]!.toFixed(3)},${pos[i * 3 + 1]!.toFixed(3)},${pos[i * 3 + 2]!.toFixed(3)}`;
  const at = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const all = [...sides, ...ends];
  for (let t = 0; t < all.length; t += 3) {
    const [a, b, c] = [all[t]!, all[t + 1]!, all[t + 2]!];
    const n = at(b).sub(at(a)).cross(at(c).sub(at(a)));
    for (const i of [a, b, c]) {
      const k = key(i);
      const have = sum.get(k);
      if (have) have.add(n);
      else sum.set(k, n.clone());
    }
  }
  const normal: number[] = [];
  for (let i = 0; i < pos.length / 3; i++) {
    const n = (sum.get(key(i)) ?? new THREE.Vector3(0, 1, 0)).clone().normalize();
    normal.push(n.x, n.y, n.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(all);
  geo.addGroup(0, sides.length, 0);
  geo.addGroup(sides.length, ends.length, 1);
  return geo;
}

export function pieceMesh(skins: Skins, p: drachenhort.Piece, index: number) {
  const set = skins[p.kind as 'stein' | 'quader' | 'balken' | 'gold' | 'platte'];
  const skin = set[index % set.length]!.clone();
  const beam = p.kind === 'balken';
  const geo =
    beam ? block(p.size, 0.06, 0.012, 0.09, index) : p.kind === 'gold' ? block(p.size, 0.085, 0.006, 0.02, index) : block(p.size, 0.085, 0.035, 0.16, index);
  const m = new THREE.Mesh(geo, [skin, beam ? skins.end.clone() : skin]);
  m.castShadow = m.receiveShadow = true;
  const axis = p.size.x > p.size.z ? 'x' : 'z';
  const len = p.size[axis];
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const part = new THREE.Mesh(g, mat);
    part.position.set(x, y, z);
    part.castShadow = part.receiveShadow = true;
    m.add(part);
    return part;
  };
  if (beam) {
    // two iron straps with rivets
    const wide = axis === 'x' ? p.size.z : p.size.x;
    for (const s of [-1, 1]) {
      const along = s * (len / 2 - 0.34);
      const strap = add(new RoundedBoxGeometry(wide + 0.05, p.size.y + 0.05, 0.22, 2, 0.06), skins.iron, axis === 'x' ? along : 0, 0, axis === 'z' ? along : 0);
      if (axis === 'x') strap.rotation.y = Math.PI / 2;
      for (const [a, b] of [[-wide / 4, p.size.y / 2 + 0.025], [wide / 4, p.size.y / 2 + 0.025], [wide / 2 + 0.025, 0], [-wide / 2 - 0.025, 0]] as const) {
        add(new THREE.SphereGeometry(0.042, 10, 8), skins.rivet, axis === 'x' ? along : a, b, axis === 'x' ? a : along);
      }
    }
  }
  if (p.kind === 'gold') {
    // a mount with a ruby on both ends
    for (const s of [-1, 1]) {
      const out = s * (len / 2);
      const ring = add(new THREE.TorusGeometry(0.17, 0.035, 10, 28), skins.coin, axis === 'x' ? out : 0, 0, axis === 'z' ? out : 0);
      if (axis === 'x') ring.rotation.y = Math.PI / 2;
      add(new THREE.OctahedronGeometry(0.11), skins.ruby, axis === 'x' ? out : 0, 0, axis === 'z' ? out : 0).scale.set(axis === 'x' ? 0.45 : 1, 1.15, axis === 'z' ? 0.45 : 1);
    }
  }
  return m;
}

// ---------- the dragon ----------

let dragon: Promise<THREE.Group> | null = null;
/** the model is fetched once; every dragon on the table is a copy of it */
export function loadDragon() {
  dragon ??= new GLTFLoader().loadAsync(dragonUrl).then((g) => g.scene);
  return dragon;
}

export interface Dragon {
  group: THREE.Group;
  /** open: 0 asleep, 1 wide awake */
  update(open: number, time: number, dt: number): void;
}

const X = new THREE.Vector3(1, 0, 0);
const BIG = 1.45;

/** coiled round its little hoard; the centre is where its physics box has its centre, and it looks towards +z */
export function dragonMesh(template: THREE.Group): Dragon {
  const group = new THREE.Group();
  const model = template.clone(true);
  // bigger than its physics box, standing on the same ground
  model.scale.setScalar(BIG);
  model.position.y = 0.65 * (BIG - 1);
  group.add(model);
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  const part = (name: string) => model.getObjectByName(name)!;
  const body = part('Body');
  const head = part('Head');
  const wings = [part('WingL'), part('WingR')];
  const lids = [part('LidL'), part('LidR')].map((o) => ({ o, rest: o.quaternion.clone() }));
  const nod = new THREE.Quaternion();
  let awake = 0.1;
  return {
    group,
    update(open, time, dt) {
      awake += (open - awake) * Math.min(1, dt * 6);
      // asleep it breathes slowly and deeply; awake it spreads its wings and lifts its head
      const breath = Math.sin(time * (1.3 + awake * 2.2));
      body.scale.set(1 + breath * 0.012, 1 + breath * 0.018, 1 + breath * 0.012);
      head.rotation.set(0.2 - awake * 0.26 + breath * 0.02, Math.sin(time * 0.35) * 0.12 * awake, 0);
      wings.forEach((w, i) => {
        const s = i ? -1 : 1;
        w.rotation.set(0, -s * (1 - awake) * 0.3, -s * (1 - awake) * 0.34 + s * breath * (0.025 + awake * 0.09));
      });
      // now and then it blinks
      const blink = time % 4.3 < 0.14 ? 0 : 1;
      const lid = -1.9 * Math.min(1, awake) * blink;
      for (const l of lids) l.o.quaternion.copy(l.rest).multiply(nod.setFromAxisAngle(X, lid));
    },
  };
}

/** sky, floor, hoard, the broken walls around and the torches; returns what flickers */
export function createNight(skins: Skins, scene: THREE.Scene) {
  const sky = document.createElement('canvas');
  sky.width = 1024;
  sky.height = 512;
  const g = sky.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0d0a1f');
  grad.addColorStop(0.45, '#2a2048');
  grad.addColorStop(0.62, '#6a3350');
  grad.addColorStop(0.72, '#2a1e33');
  grad.addColorStop(1, '#171220');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(255,240,220,${0.25 + Math.random() * 0.7})`;
    const s = Math.random() < 0.06 ? 2.4 : 1.2;
    g.beginPath();
    g.arc(Math.random() * 1024, Math.random() * 250, s / 2, 0, Math.PI * 2);
    g.fill();
  }
  const moon = g.createRadialGradient(760, 110, 4, 760, 110, 60);
  moon.addColorStop(0, '#fff3d0');
  moon.addColorStop(0.35, '#ffe2a8');
  moon.addColorStop(0.4, 'rgba(255,210,150,0.25)');
  moon.addColorStop(1, 'rgba(255,210,150,0)');
  g.fillStyle = moon;
  g.fillRect(690, 40, 140, 140);
  const skyTex = new THREE.CanvasTexture(sky);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
  scene.add(dome);
  scene.fog = new THREE.Fog('#2a1e33', 30, 70);

  scene.add(new THREE.HemisphereLight('#c9c4ff', '#4a3220', 0.95));
  // a cold light from behind draws the edges
  const rim = new THREE.DirectionalLight('#8a96ff', 1.5);
  rim.position.set(-9, 8, -10);
  scene.add(rim);
  const moonLight = new THREE.DirectionalLight('#ffd9a8', 2.6);
  moonLight.position.set(7, 15, 6);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  Object.assign(moonLight.shadow.camera, { left: -10, right: 10, top: 16, bottom: -6 });
  moonLight.shadow.bias = -0.0004;
  scene.add(moonLight);

  // the yard of the castle, and the round dais the ruin stands on
  const scaled = <T extends THREE.BufferGeometry>(g: T, u: number, v: number) => {
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    return g;
  };
  const daisGeometry = () => {
    const g = new THREE.CylinderGeometry(7, 7.4, 0.62, 64);
    const uv = g.getAttribute('uv');
    const n = g.getAttribute('normal');
    for (let i = 0; i < uv.count; i++) {
      const top = Math.abs(n.getY(i)) > 0.5;
      uv.setXY(i, uv.getX(i) * (top ? 3.2 : 16), uv.getY(i) * (top ? 3.2 : 0.17));
    }
    return g;
  };
  const ground = new THREE.Mesh(scaled(new THREE.CircleGeometry(75, 64), 30, 30), skins.wall);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.62;
  ground.receiveShadow = true;
  scene.add(ground);
  const dais = new THREE.Mesh(daisGeometry(), skins.floor);
  dais.position.y = -0.311;
  dais.receiveShadow = true;
  scene.add(dais);

  const coinGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16);
  const coins = new THREE.InstancedMesh(coinGeo, skins.coin, 320);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  // a few heaps and a scatter around them
  const heaps = [0.6, 2.4, 3.9, 5.4];
  for (let i = 0; i < 320; i++) {
    const heap = i < 240;
    const a = heap ? heaps[i % 4]! + (Math.random() - 0.5) * 0.3 : Math.random() * Math.PI * 2;
    const r = heap ? 5.7 + (Math.random() - 0.5) * 1.1 : 4.6 + Math.random() * 2.2;
    const lift = heap ? Math.max(0, 0.5 - Math.abs(r - 5.7)) * Math.random() : 0;
    e.set((Math.random() - 0.5) * (heap ? 0.9 : 0.3), Math.random() * 3, (Math.random() - 0.5) * (heap ? 0.9 : 0.3));
    m.compose(new THREE.Vector3(Math.cos(a) * r, 0.03 + lift, Math.sin(a) * r), q.setFromEuler(e), one);
    coins.setMatrixAt(i, m);
  }
  coins.receiveShadow = true;
  scene.add(coins);

  // broken walls and towers all the way round, so no angle looks into nothing
  const block = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const r = 24 + (i % 3) * 1.6;
    const tall = i % 6 === 0;
    const h = tall ? 11 + (i % 4) : 2.5 + ((i * 37) % 11) * 0.45;
    const wall = new THREE.Mesh(tall ? scaled(new THREE.CylinderGeometry(1.9, 2.2, 1, 10), 4, h / 3) : scaled(new THREE.BoxGeometry(1, 1, 1), 1.8, h / 3), skins.wall);
    wall.position.set(Math.cos(a) * r, h / 2 - 0.62, Math.sin(a) * r);
    wall.scale.set(tall ? 1 : 5.4, h, tall ? 1 : 1.3);
    wall.rotation.y = -a + Math.PI / 2;
    scene.add(wall);
    for (let k = 0; k < 3; k++) {
      const tooth = new THREE.Mesh(block, skins.wall);
      const off = (k - 1) * (tall ? 1.1 : 1.9);
      tooth.position.set(Math.cos(a) * r + Math.sin(a) * off, h - 0.62 + 0.35, Math.sin(a) * r - Math.cos(a) * off);
      tooth.scale.set(0.8, (k + i) % 3 === 0 ? 0.35 : 0.75, tall ? 0.8 : 1.3);
      tooth.rotation.y = wall.rotation.y;
      scene.add(tooth);
    }
  }

  const spot = canvas((c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.4)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  }, 128);
  const glowMap = new THREE.CanvasTexture(spot);
  const glow = (color: string, size: number, opacity: number) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    sprite.scale.setScalar(size);
    return sprite;
  };

  const torches: { light: THREE.PointLight; flame: THREE.Mesh; halo: THREE.Sprite; phase: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const at = new THREE.Vector3(Math.cos(a) * 8.4, 0, Math.sin(a) * 8.4);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 2.6, 8), flat('#2a1c14', 0.9));
    post.position.set(at.x, 0.68, at.z);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.16, 0.28, 10), flat('#3a3440', 0.5, { metalness: 0.6 }));
    bowl.position.set(at.x, 2.05, at.z);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 10), new THREE.MeshBasicMaterial({ color: '#ffb347' }));
    flame.position.set(at.x, 2.48, at.z);
    const light = new THREE.PointLight('#ff9a3c', 14, 16, 1.6);
    light.position.set(at.x, 2.6, at.z);
    const halo = glow('#ff8a2c', 2.6, 0.6);
    halo.position.set(at.x, 2.5, at.z);
    scene.add(post, bowl, flame, light, halo);
    torches.push({ light, flame, halo, phase: i * 1.7 });
  }

  // embers drifting up
  const n = 90;
  const pos = new Float32Array(n * 3);
  const seed = Array.from({ length: n }, () => ({ a: Math.random() * Math.PI * 2, r: 5 + Math.random() * 10, s: 0.2 + Math.random() * 0.5, o: Math.random() * 9 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const embers = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffb066', map: glowMap, size: 0.2, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  embers.frustumCulled = false;
  scene.add(embers);

  return (time: number) => {
    for (const t of torches) {
      const f = 1 + Math.sin(time * 11 + t.phase) * 0.12 + Math.sin(time * 27 + t.phase * 3) * 0.08;
      t.light.intensity = 14 * f;
      t.flame.scale.set(1, f * f, 1);
      t.halo.scale.setScalar(2.6 * f);
    }
    seed.forEach((e, i) => {
      const y = (e.o + time * e.s) % 9;
      pos[i * 3] = Math.cos(e.a + time * 0.05) * e.r + Math.sin(time * e.s * 3 + e.o) * 0.3;
      pos[i * 3 + 1] = y - 0.4;
      pos[i * 3 + 2] = Math.sin(e.a + time * 0.05) * e.r;
    });
    geo.attributes.position!.needsUpdate = true;
  };
}
