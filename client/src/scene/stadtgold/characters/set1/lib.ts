// Shared helpers for characters 1–8: easing, a per-instance motion driver, ref-counted shared
// assets, opacity (ghosting) without touching shared materials, procedural textures and a few
// geometry builders (smoothed lathes, limbs, merged parts, a cheap rebuildable tube).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterAnimState, CharacterInstance, ReactionKind } from '../types';

// ---------------------------------------------------------------- math

export const TAU = Math.PI * 2;
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** smoothstep from a to b */
export function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
/** half-sine window: 0 outside [a, b], 1 in the middle */
export function bump(a: number, b: number, x: number): number {
  return x <= a || x >= b ? 0 : Math.sin((Math.PI * (x - a)) / (b - a));
}
/** reaction envelope: eases in over `i`, holds, eases out from `o` to 1 (0 at t = 0 and t = 1) */
export function env(t: number, i = 0.15, o = 0.8): number {
  return smooth(0, i, t) * (1 - smooth(o, 1, t));
}
/** frame-rate independent exponential approach */
export function damp(cur: number, target: number, lambda: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}
export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** smooth pseudo-random wander in -1..1 */
export function wander(t: number, seed: number): number {
  return (Math.sin(t * 0.61 + seed) * 0.6 + Math.sin(t * 0.37 + seed * 2.3) * 0.4) * (0.75 + 0.25 * Math.sin(t * 0.23 + seed * 5.1));
}
/** eyelid closure 0..1: a blink every few seconds, sometimes a double blink */
export function blink(time: number, seed: number): number {
  const period = 3.6;
  const tt = time + seed * 1.7;
  const k = Math.floor(tt / period);
  const local = tt - k * period;
  const start = 0.3 + hash(k * 1.31 + seed) * 2.4;
  const d = 0.16;
  let c = bump(start, start + d, local);
  if (hash(k * 7.7 + seed * 3.1) > 0.75) c = Math.max(c, bump(start + 0.24, start + 0.24 + d, local));
  return c;
}

/** critically-damped-ish spring (for wobbles, flutter lag) */
export class Spring {
  x = 0;
  v = 0;
  constructor(
    private k = 120,
    private c = 9,
  ) {}
  step(dt: number, target: number): number {
    const n = dt > 1 / 45 ? 2 : 1;
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-(this.x - target) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

// ---------------------------------------------------------------- motion driver

/** Per-instance smoothed motion inputs shared by all characters. */
export class Driver {
  /** 0..1 smoothed "moving" */
  move = 0;
  /** continuous step counter (board spaces travelled, fractional) */
  steps = 0;
  /** steps advanced this frame */
  dSteps = 0;
  /** smoothed turn rate (rad/s, clamped) */
  turn = 0;
  /** 0..1 airborne (hop) */
  air = 0;
  /** idle / locomotion amplitude (reduced motion → small) */
  amp = 1;
  /** reaction amplitude (reduced motion → calmer, no big squash) */
  ramp = 1;
  /** 0..1 smoothed active-turn flag */
  active = 0;
  time = 0;
  /** current reaction kind or null, and its progress */
  rk: ReactionKind | null = null;
  rt = 0;
  private base = 0;
  private last = 0;

  tick(dt: number, s: CharacterAnimState): void {
    this.time = s.time;
    this.move = damp(this.move, s.moving ? 1 : 0, 7, dt);
    const prev = this.steps;
    if (s.moving) {
      if (s.stepPhase < this.last - 0.5) this.base += 1;
      this.last = s.stepPhase;
      this.steps = this.base + s.stepPhase;
    }
    this.dSteps = Math.max(0, this.steps - prev);
    this.turn = damp(this.turn, clamp(s.turnRate, -5, 5), 6, dt);
    this.air = clamp01(s.airborne);
    this.amp = s.reducedMotion ? 0.3 : 1;
    this.ramp = s.reducedMotion ? 0.45 : 1;
    this.active = damp(this.active, s.active ? 1 : 0, 3, dt);
    this.rk = s.reaction ? s.reaction.kind : null;
    this.rt = s.reaction ? clamp01(s.reaction.t) : 0;
  }

  /** progress 0..1 of `kind` if it is playing, else -1 */
  r(kind: ReactionKind): number {
    return this.rk === kind ? this.rt : -1;
  }
}

// ---------------------------------------------------------------- shared assets

type Disposable = { dispose(): void };

/** Collects disposables; `key` caches by name (e.g. one seat-colour material per colour). */
export class Bag {
  private list: Disposable[] = [];
  private keyed = new Map<string, Disposable>();
  add<T extends Disposable>(x: T): T {
    this.list.push(x);
    return x;
  }
  key<T extends Disposable>(k: string, make: () => T): T {
    let v = this.keyed.get(k) as T | undefined;
    if (!v) {
      v = this.add(make());
      this.keyed.set(k, v);
    }
    return v;
  }
  dispose(): void {
    for (const d of this.list) d.dispose();
    this.list = [];
    this.keyed.clear();
  }
}

/** Ref-counted assets shared by all instances of one character; disposed with the last instance. */
export function sharedKit<T>(build: (bag: Bag) => T) {
  let bag: Bag | null = null;
  let value: T | null = null;
  let users = 0;
  return {
    acquire(): { kit: T; bag: Bag } {
      if (!bag || value === null) {
        bag = new Bag();
        value = build(bag);
      }
      users++;
      return { kit: value, bag };
    },
    release(): void {
      users = Math.max(0, users - 1);
      if (users === 0 && bag) {
        bag.dispose();
        bag = null;
        value = null;
      }
    },
  };
}

// ---------------------------------------------------------------- opacity

/**
 * Ghosting without touching shared materials: when opacity drops below 1 every mesh switches to
 * a lazily made transparent clone; owned (per-instance) materials are faded in place.
 */
export class Fader {
  private meshes: THREE.Mesh[] = [];
  private base: THREE.Material[] = [];
  private ghosts: THREE.Material[] | null = null;
  private baseOpacity = new Map<THREE.Material, { opacity: number; transparent: boolean }>();
  private clones: THREE.Material[] = [];
  private cur = 1;

  constructor(
    root: THREE.Object3D,
    private owned: Set<THREE.Material>,
  ) {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !Array.isArray(m.material)) {
        this.meshes.push(m);
        this.base.push(m.material as THREE.Material);
      }
    });
  }

  set(opacity: number): void {
    const op = clamp01(opacity);
    if (op >= 0.999) {
      if (this.cur < 0.999 && this.ghosts) {
        for (let i = 0; i < this.meshes.length; i++) this.meshes[i].material = this.base[i];
        for (const [m, b] of this.baseOpacity) {
          if (!this.owned.has(m)) continue;
          m.opacity = b.opacity;
          if (m.transparent !== b.transparent) {
            m.transparent = b.transparent;
            m.needsUpdate = true;
          }
        }
      }
      this.cur = 1;
      return;
    }
    if (!this.ghosts) {
      const map = new Map<THREE.Material, THREE.Material>();
      this.ghosts = this.base.map((m) => {
        let g = map.get(m);
        if (!g) {
          g = this.owned.has(m) ? m : m.clone();
          if (g !== m) this.clones.push(g);
          this.baseOpacity.set(g, { opacity: m.opacity, transparent: m.transparent });
          map.set(m, g);
        }
        return g;
      });
    }
    if (this.cur >= 0.999) for (let i = 0; i < this.meshes.length; i++) this.meshes[i].material = this.ghosts[i];
    for (const [m, b] of this.baseOpacity) {
      if (!m.transparent) {
        m.transparent = true;
        m.needsUpdate = true;
      }
      m.opacity = b.opacity * op;
    }
    this.cur = op;
  }

  dispose(): void {
    for (const c of this.clones) c.dispose();
    this.clones = [];
  }
}

// ---------------------------------------------------------------- instance scaffold

export interface RigOptions {
  root: THREE.Group;
  /** per-instance materials (animated): faded in place, disposed with the instance */
  ownedMats?: THREE.Material[];
  /** other per-instance disposables (dynamic geometries) */
  owned?: Disposable[];
  release(): void;
  update(dt: number, s: CharacterAnimState, d: Driver): void;
}

export function makeInstance(o: RigOptions): CharacterInstance {
  const d = new Driver();
  const ownedMats = new Set(o.ownedMats ?? []);
  const fader = new Fader(o.root, ownedMats);
  let disposed = false;
  return {
    object: o.root,
    update(dt, s) {
      if (disposed) return;
      const h = clamp(dt, 0, 0.1);
      d.tick(h, s);
      o.update(h, s, d);
      fader.set(s.opacity);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      fader.dispose();
      for (const m of ownedMats) m.dispose();
      for (const x of o.owned ?? []) x.dispose();
      o.root.removeFromParent();
      o.release();
    },
  };
}

// ---------------------------------------------------------------- scene graph helpers

export function node(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function part(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  shadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------- geometry

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

/** transform a geometry in place (for merging): translate, rotate (XYZ euler), scale */
export function at<T extends THREE.BufferGeometry>(g: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1): T {
  _q.setFromEuler(_e.set(rx, ry, rz));
  if (typeof s === 'number') _s.set(s, s, s);
  else _s.set(s[0], s[1], s[2]);
  g.applyMatrix4(_m4.compose(_v.set(x, y, z), _q, _s));
  return g;
}

/** lathe through a smoothed profile of [radius, y] points (first/last usually at radius 0) */
export function lathe(profile: [number, number][], segments = 32, samples = 0): THREE.LatheGeometry {
  let pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  if (samples > 0) {
    const c = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
    pts = c.getSpacedPoints(samples).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  }
  return new THREE.LatheGeometry(pts, segments);
}

export function ellipsoid(rx: number, ry: number, rz: number, w = 32, h = 22): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz);
}

/** rounded limb hanging from its pivot: tapered from rTop (at y=0) to rBottom (at y=-len) */
export function limb(rTop: number, rBottom: number, len: number, segments = 16): THREE.LatheGeometry {
  return lathe(
    [
      [0, -len - rBottom],
      [rBottom * 0.72, -len - rBottom * 0.7],
      [rBottom, -len],
      [(rTop + rBottom) / 2, -len / 2],
      [rTop, 0],
      [rTop * 0.72, rTop * 0.7],
      [0, rTop],
    ],
    segments,
    24,
  );
}

/** merge geometries with position/normal/uv (handles indexed + non-indexed mixes); inputs are disposed */
export function merge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const anyNon = geos.some((g) => !g.index);
  const list = geos.map((g) => {
    const x = anyNon && g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') x.deleteAttribute(k);
    if (!x.attributes.normal) x.computeVertexNormals();
    if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2));
    return x;
  });
  const m = mergeGeometries(list, false);
  for (const g of geos) g.dispose();
  for (const g of list) g.dispose();
  if (!m) throw new Error('merge failed');
  return m;
}

/**
 * Tube along a polyline whose points can change every frame (snake body, scarf ends). Rings are
 * elliptic (`flat` squashes the axis along the projected `ref` direction). Triangles face outwards
 * (single-sided materials cull the near inside, not the outside). `caps` closes both ends with a
 * fan, so an open end never shows the hollow inside. No allocation in update.
 */
export class Tube {
  readonly geometry = new THREE.BufferGeometry();
  private pos: Float32Array;
  private nor: Float32Array;
  private T: THREE.Vector3[];
  private N: THREE.Vector3[];
  private B: THREE.Vector3[];
  private radii: Float32Array;
  private dr: Float32Array;

  constructor(
    readonly rings: number,
    readonly radial: number,
    radius: (u: number) => number,
    private flat = 1,
    color?: (u: number, ang: number, out: THREE.Color) => void,
    private readonly caps = false,
  ) {
    const side = rings * (radial + 1);
    // with caps: one centre vertex per end after the side vertices
    const vc = side + (caps ? 2 : 0);
    this.pos = new Float32Array(vc * 3);
    this.nor = new Float32Array(vc * 3);
    const uv = new Float32Array(vc * 2);
    const idx: number[] = [];
    this.radii = new Float32Array(rings);
    this.dr = new Float32Array(rings);
    for (let i = 0; i < rings; i++) this.radii[i] = radius(i / (rings - 1));
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j <= radial; j++) {
        const k = i * (radial + 1) + j;
        uv[k * 2] = i / (rings - 1);
        uv[k * 2 + 1] = j / radial;
        if (i < rings - 1 && j < radial) {
          const a = k;
          const b = k + radial + 1;
          // counter-clockwise seen from outside: front faces point away from the axis
          idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    if (caps) {
      const last = (rings - 1) * (radial + 1);
      uv[side * 2] = 0;
      uv[side * 2 + 1] = 0.5;
      uv[(side + 1) * 2] = 1;
      uv[(side + 1) * 2 + 1] = 0.5;
      for (let j = 0; j < radial; j++) {
        idx.push(side, j + 1, j); // start cap faces back along the tube
        idx.push(side + 1, last + j, last + j + 1); // end cap faces forward
      }
    }
    this.geometry.setIndex(idx);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (color) {
      const col = new Float32Array(vc * 3);
      const c = new THREE.Color();
      for (let i = 0; i < rings; i++)
        for (let j = 0; j <= radial; j++) {
          color(i / (rings - 1), (j / radial) * TAU, c);
          const k = (i * (radial + 1) + j) * 3;
          col[k] = c.r;
          col[k + 1] = c.g;
          col[k + 2] = c.b;
        }
      if (caps)
        for (let e = 0; e < 2; e++) {
          color(e, 0, c);
          col.set([c.r, c.g, c.b], (side + e) * 3);
        }
      this.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    this.T = Array.from({ length: rings }, () => new THREE.Vector3());
    this.N = Array.from({ length: rings }, () => new THREE.Vector3());
    this.B = Array.from({ length: rings }, () => new THREE.Vector3());
  }

  /** pts.length must equal `rings`; `ref` = direction the flattened axis prefers (e.g. up) */
  update(pts: THREE.Vector3[], ref: THREE.Vector3, radiusScale = 1): void {
    const n = this.rings;
    const { T, N, B } = this;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      T[i].subVectors(b, a);
      if (T[i].lengthSq() < 1e-12) T[i].set(0, 0, 1);
      T[i].normalize();
      const d = T[i].dot(ref);
      if (Math.abs(d) < 0.97) N[i].copy(ref).addScaledVector(T[i], -d).normalize();
      else if (i > 0) N[i].copy(N[i - 1]).addScaledVector(T[i], -N[i - 1].dot(T[i])).normalize();
      else N[i].set(1, 0, 0).addScaledVector(T[i], -T[i].x).normalize();
      B[i].crossVectors(T[i], N[i]);
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(n - 1, i + 1);
      const len = pts[a].distanceTo(pts[b]) || 1e-4;
      this.dr[i] = ((this.radii[b] - this.radii[a]) * radiusScale) / len;
    }
    const R = this.radial;
    const fl = this.flat;
    for (let i = 0; i < n; i++) {
      const r = this.radii[i] * radiusScale;
      const p = pts[i];
      const t = T[i];
      const nn = N[i];
      const bb = B[i];
      const slope = this.dr[i];
      for (let j = 0; j <= R; j++) {
        const ang = (j / R) * TAU;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        const k = (i * (R + 1) + j) * 3;
        const ra = r * fl;
        this.pos[k] = p.x + nn.x * c * ra + bb.x * s * r;
        this.pos[k + 1] = p.y + nn.y * c * ra + bb.y * s * r;
        this.pos[k + 2] = p.z + nn.z * c * ra + bb.z * s * r;
        // elliptic normal (b cos, a sin) minus taper slope along the tangent
        let nx = nn.x * c * r + bb.x * s * ra;
        let ny = nn.y * c * r + bb.y * s * ra;
        let nz = nn.z * c * r + bb.z * s * ra;
        const l0 = Math.hypot(nx, ny, nz) || 1;
        nx = nx / l0 - t.x * slope;
        ny = ny / l0 - t.y * slope;
        nz = nz / l0 - t.z * slope;
        const l = Math.hypot(nx, ny, nz) || 1;
        this.nor[k] = nx / l;
        this.nor[k + 1] = ny / l;
        this.nor[k + 2] = nz / l;
      }
    }
    if (this.caps) {
      // centre of each end, normal along the tube (out of the end)
      const s = n * (R + 1) * 3;
      const p0 = pts[0];
      const p1 = pts[n - 1];
      this.pos.set([p0.x, p0.y, p0.z, p1.x, p1.y, p1.z], s);
      this.nor.set([-T[0].x, -T[0].y, -T[0].z, T[n - 1].x, T[n - 1].y, T[n - 1].z], s);
    }
    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }

  dispose(): void {
    this.geometry.dispose();
  }
}

/** static tube along a smooth curve through control points (merged into kits) */
export function staticTube(ctrl: [number, number, number][], radius: (u: number) => number, rings = 24, radial = 10, ref = new THREE.Vector3(0, 1, 0), flat = 1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(ctrl.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
  const pts = curve.getSpacedPoints(rings - 1);
  const t = new Tube(rings, radial, radius, flat);
  t.update(pts, ref);
  const g = t.geometry;
  (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.StaticDrawUsage);
  (g.attributes.normal as THREE.BufferAttribute).setUsage(THREE.StaticDrawUsage);
  return g;
}

// ---------------------------------------------------------------- procedural textures

function tileNoise(size: number, cells: number, seed: number): Float32Array {
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = hash(i * 1.618 + seed * 31.7);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const fy = (y / size) * cells;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = fx - x0;
      const ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const a = g[(y0 % cells) * cells + (x0 % cells)];
      const b = g[(y0 % cells) * cells + ((x0 + 1) % cells)];
      const c = g[((y0 + 1) % cells) * cells + (x0 % cells)];
      const d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      out[y * size + x] = lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
    }
  return out;
}

/** tangent-space normal map from a (wrapping) height function over u, v in 0..1 */
export function normalFromHeight(w: number, h: number, height: (u: number, v: number) => number, strength = 2): THREE.DataTexture {
  const hf = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) hf[y * w + x] = height(x / w, y / h);
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const l = hf[y * w + ((x - 1 + w) % w)];
      const r = hf[y * w + ((x + 1) % w)];
      const d = hf[((y - 1 + h) % h) * w + x];
      const u = hf[((y + 1) % h) * w + x];
      const nx = (l - r) * strength;
      const ny = (d - u) * strength;
      const len = Math.hypot(nx, ny, 1);
      const k = (y * w + x) * 4;
      data[k] = ((nx / len) * 0.5 + 0.5) * 255;
      data[k + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      data[k + 3] = 255;
    }
  return finishTex(new THREE.DataTexture(data, w, h, THREE.RGBAFormat), false);
}

/** sRGB colour map from a function writing 0..1 sRGB components */
export function colorTex(w: number, h: number, fn: (u: number, v: number, out: [number, number, number]) => void): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  const c: [number, number, number] = [0, 0, 0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      fn((x + 0.5) / w, (y + 0.5) / h, c);
      const k = (y * w + x) * 4;
      data[k] = clamp01(c[0]) * 255;
      data[k + 1] = clamp01(c[1]) * 255;
      data[k + 2] = clamp01(c[2]) * 255;
      data[k + 3] = 255;
    }
  return finishTex(new THREE.DataTexture(data, w, h, THREE.RGBAFormat), true);
}

function finishTex(t: THREE.DataTexture, srgb: boolean): THREE.DataTexture {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** soft fur / felt micro-normal (tileable value noise, two octaves) */
export function fuzzNormal(seed = 1): THREE.DataTexture {
  const S = 128;
  const a = tileNoise(S, 16, seed);
  const b = tileNoise(S, 48, seed + 7);
  return normalFromHeight(S, S, (u, v) => {
    const i = Math.floor(v * S) * S + Math.floor(u * S);
    return a[i] * 0.6 + b[i] * 0.4;
  }, 3);
}

/** knitted rib (columns of v-stitches) */
export function knitNormal(): THREE.DataTexture {
  return normalFromHeight(128, 128, (u, v) => {
    const cu = u * 16;
    const fu = cu - Math.floor(cu);
    const row = v * 24 + Math.abs(fu - 0.5) * 1.2;
    const fr = row - Math.floor(row);
    return Math.sin(fu * Math.PI) * 0.7 + Math.sin(fr * Math.PI) * 0.35;
  }, 2.5);
}
