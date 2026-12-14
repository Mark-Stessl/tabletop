// A second polar bear — huge and round: the body is three soft rolls on short thick legs, with a
// small head carried low in front. No clothes. Slow four-legged walk with a heavy sway.

import * as THREE from 'three';
import type { CharacterDef } from '../types';
import { TAU, at, blink, bump, ellipsoid, env, fuzzNormal, hash, lathe, makeInstance, merge, node, part, sharedKit, smooth, staticTube, wander } from './lib';

const SEED = 5.1;
/** height of the leg pivots */
const HIP = 0.17;

/** 0 at x = c, falling off with width w */
const gauss = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));
/** a smooth curve through a few (u, v) points */
function curve(u: number, pts: [number, number][]) {
  const n = pts.length;
  if (u <= pts[0]![0]) return pts[0]![1];
  if (u >= pts[n - 1]![0]) return pts[n - 1]![1];
  let i = 0;
  while (u > pts[i + 1]![0]) i++;
  const slope = (k: number) => {
    const a = pts[Math.max(0, k - 1)]!;
    const b = pts[Math.min(n - 1, k + 1)]!;
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const [x0, y0] = pts[i]!;
  const [x1, y1] = pts[i + 1]!;
  const h = x1 - x0;
  const t = (u - x0) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * slope(i + 1);
}

interface Slice {
  z: number;
  /** centre height, half height, half width */
  cy: number;
  hy: number;
  hx: number;
}

/** a closed surface from cross-sections along z, s = 0 (back) to 1 (front) */
function loft(rings: number, seg: number, slice: (s: number, cos: number, sin: number) => Slice, square: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const sq = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), square);
  for (let i = 0; i <= rings; i++) {
    // more rings towards both ends, where the surface curves fastest
    const s = 0.5 - 0.5 * Math.cos((i / rings) * Math.PI);
    for (let j = 0; j <= seg; j++) {
      const th = (j / seg) * TAU;
      const cos = Math.cos(th);
      const sin = Math.sin(th);
      const c = slice(s, cos, sin);
      pos.push(sq(cos) * c.hx, c.cy + sq(sin) * c.hy, c.z);
      uv.push(j / seg, s);
    }
  }
  const row = seg + 1;
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * row + j;
      idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // no visible seam where the rings close
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const va = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    const a = i * row;
    const b = a + seg;
    va.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, va.x, va.y, va.z);
    n.setXYZ(b, va.x, va.y, va.z);
  }
  return g;
}

/** 0 at both ends, 1 in between; a higher power gives blunter ends */
const rounded = (u: number, p: number) => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), p)));

/** the trunk from the rump to the chest, pinched twice into three rolls */
const trunk = () =>
  loft(
    128,
    96,
    (s, _cos, sin) => {
      // the creases lean: their upper end sits further back than their lower end
      const u = Math.min(1, Math.max(0, s + 0.05 * sin * bump(0, 1, s)));
      const w = s + 0.05 * sin;
      // deep on the back and flanks, gone under the belly
      const depth = smooth(-0.9, 0.1, sin);
      const crease = 1 - depth * (0.085 * gauss(w, 0.36, 0.036) + 0.095 * gauss(w, 0.68, 0.034));
      // each roll swells a little between its creases
      const swell = 1 + depth * (0.03 * gauss(w, 0.19, 0.1) + 0.03 * gauss(w, 0.52, 0.1) + 0.035 * gauss(w, 0.83, 0.09));
      const top = curve(u, [[0, 0.515], [0.5, 0.565], [1, 0.495]]);
      const bottom = curve(u, [[0, 0.085], [0.45, 0.04], [1, 0.09]]);
      const half = curve(u, [[0, 0.275], [0.45, 0.325], [1, 0.265]]);
      const end = rounded(u, 2.15) * crease * swell;
      return { z: -0.52 + s * 0.73, cy: (top + bottom) / 2, hy: ((top - bottom) / 2) * end, hx: half * end };
    },
    0.98,
  );

/** head and muzzle in one piece, from deep in the chest (s = 0) to under the nose (s = 1) */
const HEAD_BACK = -0.17;
const HEAD_LEN = 0.325;
const headShape = (z: number) => ({
  cy: curve(z, [[-0.17, -0.02], [-0.05, 0], [0.02, 0.008], [0.065, -0.006], [0.1, -0.034], [0.155, -0.04]]),
  hy: curve(z, [[-0.17, 0.105], [-0.05, 0.122], [0.02, 0.122], [0.065, 0.104], [0.1, 0.072], [0.13, 0.062], [0.155, 0.056]]),
  hx: curve(z, [[-0.17, 0.11], [-0.05, 0.138], [0.02, 0.142], [0.065, 0.118], [0.1, 0.084], [0.13, 0.072], [0.155, 0.064]]),
});
/** the head's surface at (s along it): cross-section including the rounded ends */
const headAt = (z: number) => {
  const s = Math.min(1, Math.max(0, (z - HEAD_BACK) / HEAD_LEN));
  const c = headShape(z);
  const end = s < 0.5 ? rounded(s, 4) : rounded(s, 4.5);
  return { cy: c.cy, hy: c.hy * end, hx: c.hx * end };
};
const headGeo = () =>
  loft(
    72,
    64,
    (s) => {
      const z = HEAD_BACK + s * HEAD_LEN;
      return { z, ...headAt(z) };
    },
    1,
  );
/** the point on the front of the muzzle at (x, y), lifted a hair off the fur */
const onMuzzle = (x: number, y: number): [number, number, number] => {
  let lo = 0.07;
  let hi = HEAD_BACK + HEAD_LEN;
  for (let i = 0; i < 24; i++) {
    const z = (lo + hi) / 2;
    const c = headAt(z);
    if ((x / c.hx) ** 2 + ((y - c.cy) / c.hy) ** 2 < 1) lo = z;
    else hi = z;
  }
  return [x, y, lo + 0.0015];
};

const kit = sharedKit((bag) => {
  const g = <T extends THREE.BufferGeometry>(x: T) => bag.add(x);
  const fuzz = bag.add(fuzzNormal(9));
  fuzz.repeat.set(16, 12);
  const mats = {
    fur: bag.add(
      new THREE.MeshPhysicalMaterial({
        color: '#f1f0ee',
        roughness: 0.92,
        normalMap: fuzz,
        normalScale: new THREE.Vector2(0.14, 0.14),
        sheen: 1,
        sheenColor: new THREE.Color('#dbe8f5'),
        sheenRoughness: 0.5,
      }),
    ),
    inner: bag.add(new THREE.MeshStandardMaterial({ color: '#d8c4c2', roughness: 0.9 })),
    dark: bag.add(new THREE.MeshPhysicalMaterial({ color: '#141315', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 })),
    glint: bag.add(new THREE.MeshBasicMaterial({ color: '#ffffff' })),
    claw: bag.add(new THREE.MeshPhysicalMaterial({ color: '#c4c0b8', roughness: 0.45, clearcoat: 0.6 })),
  };
  // a thick column of a leg ending in a broad paw with four toes (pivot at y = 0)
  const leg = () =>
    merge([
      lathe(
        [
          [0, -0.19],
          [0.075, -0.175],
          [0.078, -0.11],
          [0.084, -0.03],
          [0.078, 0.03],
          [0.045, 0.08],
          [0, 0.09],
        ],
        40,
        32,
      ),
      at(ellipsoid(0.087, 0.05, 0.097, 32, 20), 0, -0.15, 0.018),
      ...[-1.5, -0.5, 0.5, 1.5].map((k) => at(ellipsoid(0.024, 0.023, 0.038, 16, 12), k * 0.038, -0.173, 0.086 - Math.abs(k) * 0.012, 0, k * 0.14, 0)),
    ]);
  const claws = () =>
    merge([-1.5, -0.5, 0.5, 1.5].map((k) => at(ellipsoid(0.0065, 0.0055, 0.009, 10, 8), k * 0.039, -0.176, 0.12 - Math.abs(k) * 0.014, 0.5, k * 0.14, 0)));
  // a small sweet mouth: a short line under the nose and two little upturned curves
  const line = (pts: [number, number][]) => staticTube(pts.map(([x, y]) => onMuzzle(x, y)), (u) => 0.0017 + 0.0007 * Math.sin(u * Math.PI), 20, 8);
  const mouth = () =>
    merge([
      line([[0, -0.042], [0, -0.049], [0, -0.056]]),
      line([[0, -0.056], [-0.008, -0.063], [-0.017, -0.062], [-0.023, -0.055]]),
      line([[0, -0.056], [0.008, -0.063], [0.017, -0.062], [0.023, -0.055]]),
    ]);
  const geos = {
    trunk: g(trunk()),
    leg: g(leg().scale(0.93, HIP / 0.2, 0.93)),
    claws: g(claws().scale(0.93, HIP / 0.2, 0.93)),
    tail: g(ellipsoid(0.034, 0.032, 0.03, 14, 10)),
    head: g(headGeo()),
    nose: g(at(ellipsoid(0.03, 0.022, 0.018, 24, 16), 0, -0.022, 0.153, 0.1)),
    mouth: g(mouth()),
    eye: g(ellipsoid(0.014, 0.0145, 0.009, 20, 14)),
    glint: g(new THREE.SphereGeometry(0.0038, 10, 8)),
    ear: g(ellipsoid(0.042, 0.043, 0.024, 24, 16)),
    earIn: g(ellipsoid(0.024, 0.025, 0.007, 18, 12)),
  };
  return { mats, geos };
});

function create() {
  const { kit: k } = kit.acquire();
  const { mats: M, geos: G } = k;

  const root = new THREE.Group();
  root.name = 'bigBear';
  const body = node(root);
  const trunkG = node(body);
  part(trunkG, G.trunk, M.fur);
  part(trunkG, G.tail, M.fur, 0, 0.27, -0.512);
  // front left, front right, back left, back right
  const legs = (
    [
      [0.145, 0.045],
      [-0.145, 0.045],
      [0.156, -0.33],
      [-0.156, -0.33],
    ] as const
  ).map(([x, z]) => {
    const l = node(body, x, HIP, z);
    part(l, G.leg, M.fur);
    part(l, G.claws, M.claw, 0, 0, 0, false);
    return l;
  });
  const head = node(trunkG, 0, 0.275, 0.18);
  part(head, G.head, M.fur);
  part(head, G.nose, M.dark, 0, 0, 0, false);
  part(head, G.mouth, M.dark, 0, 0, 0, false);
  head.scale.setScalar(1.08);
  const eyes = [-1, 1].map((sx) => {
    const z = 0.078;
    const c = headAt(z);
    const e = node(head, sx * c.hx * 0.52, c.cy + c.hy * 0.82, z);
    e.rotation.y = sx * 0.45;
    part(e, G.eye, M.dark, 0, 0, 0, false);
    part(e, G.glint, M.glint, -0.004, 0.0055, 0.0085, false);
    return e;
  });
  const ears = [-1, 1].map((sx) => {
    const ear = node(head, sx * 0.1, 0.108, 0.01);
    ear.rotation.set(0, sx * 0.28, -sx * 0.45);
    part(ear, G.ear, M.fur);
    part(ear, G.earIn, M.inner, 0, -0.003, 0.021, false);
    return ear;
  });

  return makeInstance({
    root,
    release: kit.release,
    update(_dt, s, d) {
      const t = d.time;
      const a = d.amp;
      const R = d.ramp;
      const walk = d.move * (1 - d.air * 0.8);
      const still = 1 - d.move;
      const g = d.steps * TAU * 1.25;
      const sw = Math.sin(g);
      const breathe = Math.sin(t * 1.15 + SEED) * a;

      let bY = Math.abs(Math.cos(g)) * 0.012 * walk * a;
      let bRX = 0;
      let bRY = -d.turn * 0.02 * d.move;
      let bRZ = sw * 0.045 * walk * a;
      let hX = 0.06 + wander(t * 0.6, SEED) * 0.08 * a * still;
      let hY = wander(t * 0.45, SEED + 3) * 0.35 * a * still - sw * 0.08 * walk;
      let hZ = wander(t * 0.5, SEED + 7) * 0.07 * a * still - bRZ;
      // diagonal pairs step together
      const step = [sw, -sw, -sw, sw].map((v) => v * 0.45 * walk - 0.18 * d.air);
      let splay = 0;
      let sqY = 1;
      let squint = 0;
      const tw = Math.floor(t / 3.3);
      const twitch = hash(tw + SEED) > 0.55 ? bump(0, 0.25, t - tw * 3.3 - 1) : 0;

      let x: number;
      if ((x = d.r('celebrate')) >= 0) {
        const e = env(x, 0.12, 0.8);
        bY += Math.abs(Math.sin(x * TAU * 2)) * 0.035 * e * R;
        hX += -0.35 * e;
        hZ += Math.sin(x * TAU * 2) * 0.2 * e;
        squint = e;
      } else if ((x = d.r('disappointed')) >= 0) {
        const e = env(x, 0.25, 0.78);
        bY += -0.018 * e * Math.max(0.5, R);
        hX += 0.55 * e;
        hY += Math.sin(x * TAU * 2) * 0.2 * e;
        splay = 0.12 * e;
      } else if ((x = d.r('excited')) >= 0) {
        const e = env(x, 0.1, 0.8);
        const hops = bump(0.05, 0.4, x) + bump(0.42, 0.75, x) * 0.8;
        bY += hops * 0.07 * R;
        sqY += (hops * 0.05 - (bump(0.0, 0.08, x) + bump(0.38, 0.45, x) + bump(0.73, 0.82, x)) * 0.07) * R;
        hX += -0.3 * e;
        squint = e;
      } else if ((x = d.r('jailIn')) >= 0) {
        // lies down with its chin low
        const e = env(x, 0.2, 0.85);
        bY += -0.03 * e;
        splay = 0.3 * e;
        hX += 0.4 * e;
        squint = e;
      } else if ((x = d.r('jailOut')) >= 0) {
        // a big wet-dog shake
        const shake = bump(0, 0.85, x) * Math.sin(x * TAU * 6);
        bRZ += shake * 0.14 * R;
        hZ += -shake * 0.4 * R;
        hY += shake * 0.3 * R;
      } else if ((x = d.r('bankrupt')) >= 0) {
        // flops onto its belly, all four legs out
        const e = env(x, 0.22, 0.82);
        bY += -0.035 * e;
        splay = 0.75 * e;
        hX += 0.45 * e;
        sqY += -0.05 * e * R;
        squint = e;
      } else if ((x = d.r('victory')) >= 0) {
        // happy dance: sway, one full turn, a little jump at the end
        const e = env(x, 0.08, 0.9);
        const beat = Math.sin(x * TAU * 4);
        bRZ += beat * 0.1 * e * R;
        bY += Math.abs(beat) * 0.025 * e * R + bump(0.72, 0.9, x) * 0.08 * R;
        bRY += smooth(0.3, 0.65, x) * TAU;
        hX += -0.3 * e;
        squint = e;
      }

      body.position.set(0, bY, 0);
      body.rotation.set(bRX, bRY, bRZ);
      trunkG.scale.set(1 + breathe * 0.01 + (1 - sqY) * 0.5, (1 + breathe * 0.014) * sqY, 1);
      head.rotation.set(hX, hY, hZ);
      legs.forEach((l, i) => {
        const front = i < 2;
        const side = i % 2 === 0 ? 1 : -1;
        l.rotation.set(step[i]! + (front ? -1 : 1) * splay, 0, side * splay * 0.6);
        // paws stay on the ground while the body sinks
        // the pair swinging forward lifts its paws; splayed legs drop so the paws still touch the ground
        const lift = Math.max(0, Math.cos(g) * (i === 0 || i === 3 ? 1 : -1)) * 0.035 * walk * a;
        l.position.y = HIP - Math.min(0, bY) * 0.8 - HIP * (1 - Math.cos(splay)) + lift;
      });
      ears.forEach((e, i) => (e.rotation.x = i === 1 ? twitch * 0.45 * a : 0));

      const b = Math.max(blink(t, SEED), squint * 0.75);
      for (const e of eyes) e.scale.y = 1 - b * 0.88;
    },
  });
}

export const bigBear: CharacterDef = {
  id: 'bigBear',
  name: { de: 'Dicker Eisbär', en: 'Chonky Polar Bear' },
  tagline: { de: 'Rund, ruhig und nicht zu übersehen.', en: 'Round, calm and hard to miss.' },
  footprint: 0.2,
  height: 0.59,
  locomotion: 'heavyWalk',
  voice: 'heavy',
  create,
};
