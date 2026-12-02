// Shared helpers for characters 9–16 (set2). Deliberately separate from set1's helpers.
//
// Conventions used by every set2 character:
// - Geometries are built once per character type (geometryKit) and shared by all its instances;
//   they are disposed when the last instance is disposed.
// - Materials are per instance (the seat colour and the per-player `opacity` differ), tracked by
//   `Materials` so opacity and disposal are one call. Same material types share shader programs.
// - The returned `object` is never transformed; each figure animates groups below it
//   (root → spin → rig → body parts).
// - Pose values are recomputed from scratch every frame (no accumulation, no allocation).

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterAnimState, CharacterInstance } from '../types';

export const TAU = Math.PI * 2;

// ---------- math ----------

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..1 progress of t through [a, b] */
export const win = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
export const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
/** 0 → 1 → 0 sine arch over [a, b] */
export const bump = (t: number, a: number, b: number) => Math.sin(Math.PI * win(t, a, b));
/** smooth attack over [a, b], hold, smooth release over [c, d] */
export const env = (t: number, a: number, b: number, c: number, d: number) => smooth(win(t, a, b)) * (1 - smooth(win(t, c, d)));
/** frame-rate independent exponential approach */
export const damp = (cur: number, target: number, lambda: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
export const easeOutBack = (x: number) => {
  const c = 1.70158;
  const u = clamp(x, 0, 1) - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};
/** progress 0..1 inside a repeating window of `dur` seconds every `period` seconds, else -1 */
export function pulse(time: number, period: number, dur: number, offset = 0): number {
  const p = (((time + offset) % period) + period) % period;
  return p < dur ? p / dur : -1;
}
/** eyelid closure 0..1: short natural blinks every few seconds, sometimes a double blink */
export function blink(time: number, seed: number, dur = 0.15): number {
  const period = 3.3 + (seed % 1.7);
  const t = time + seed * 3.1;
  const p = ((t % period) + period) % period;
  let c = p < dur ? Math.sin((p / dur) * Math.PI) : 0;
  if (Math.floor(t / period) % 3 === 1 && p > dur * 1.6 && p < dur * 2.6) c = Math.sin(((p - dur * 1.6) / dur) * Math.PI);
  return c;
}

// ---------- motion tracking (landing squash, eased moving, smoothed turn) ----------

export class Motion {
  /** 0..1 eased "is travelling" */
  move = 0;
  /** smoothed turn rate (rad/s, clamped) */
  turn = 0;
  /** 1 at touchdown, decays to 0 over ~0.3 s */
  land = 0;
  /** 1 while rising in a hop, 0 while falling */
  rising = 0;
  private lastAir = 0;
  private lastPhase = 0;

  update(dt: number, s: CharacterAnimState, landSeconds = 0.3): void {
    this.move = damp(this.move, s.moving ? 1 : 0, 7, dt);
    this.turn = damp(this.turn, clamp(s.turnRate, -6, 6), 6, dt);
    const touchdown = this.lastAir > 0.06 && s.airborne < 0.02;
    const wrapped = s.moving && s.stepPhase + 0.5 < this.lastPhase && this.lastAir > 0.02;
    if (touchdown || wrapped) this.land = 1;
    else this.land = Math.max(0, this.land - dt / landSeconds);
    if (s.airborne > this.lastAir + 1e-4) this.rising = damp(this.rising, 1, 20, dt);
    else if (s.airborne < this.lastAir - 1e-4) this.rising = damp(this.rising, 0, 20, dt);
    this.lastAir = s.airborne;
    this.lastPhase = s.stepPhase;
  }

  /** landing squash: 1 at contact, crosses 0, small stretch overshoot, settles (0 when idle) */
  get squash(): number {
    if (this.land <= 0) return 0;
    const u = 1 - this.land;
    return Math.cos(u * Math.PI * 1.5) * (1 - u);
  }
}

// ---------- materials ----------

interface MatBase {
  opacity: number;
  transparent: boolean;
}

export class Materials {
  /** extra multiplier on top of the integration's opacity (e.g. a ghost fading in a reaction) */
  fade = 1;
  private list: THREE.Material[] = [];
  private base: MatBase[] = [];
  private cur = -1;

  add<M extends THREE.Material>(m: M): M {
    this.list.push(m);
    this.base.push({ opacity: m.opacity, transparent: m.transparent });
    return m;
  }

  phys(p: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial {
    return this.add(new THREE.MeshPhysicalMaterial(p));
  }

  /** soft painted fur / felt: matte with a velvety sheen */
  fur(color: THREE.ColorRepresentation, roughness = 0.78): THREE.MeshPhysicalMaterial {
    const c = new THREE.Color(color);
    return this.phys({ color: c, roughness, sheen: 0.55, sheenRoughness: 0.5, sheenColor: c.clone().lerp(WHITE, 0.45) });
  }

  /** satin-painted vinyl (collectible figure finish) */
  vinyl(color: THREE.ColorRepresentation, roughness = 0.42, clearcoat = 0.35): THREE.MeshPhysicalMaterial {
    return this.phys({ color, roughness, clearcoat, clearcoatRoughness: 0.35 });
  }

  /** glossy lacquer (eyes, noses, rubber duck) */
  gloss(color: THREE.ColorRepresentation, roughness = 0.18): THREE.MeshPhysicalMaterial {
    return this.phys({ color, roughness, clearcoat: 1, clearcoatRoughness: 0.06 });
  }

  /** woven fabric (scarves, ties, suits) */
  cloth(color: THREE.ColorRepresentation, roughness = 0.82): THREE.MeshPhysicalMaterial {
    const c = new THREE.Color(color);
    return this.phys({ color: c, roughness, sheen: 0.7, sheenRoughness: 0.4, sheenColor: c.clone().lerp(WHITE, 0.35) });
  }

  metal(color: THREE.ColorRepresentation, roughness = 0.3): THREE.MeshPhysicalMaterial {
    return this.phys({ color, roughness, metalness: 1 });
  }

  /** applies the figure opacity (× fade) to every material; switches transparency only when needed */
  setOpacity(o: number): void {
    const v = clamp(o * this.fade, 0, 1);
    if (Math.abs(v - this.cur) < 1e-3) return;
    this.cur = v;
    for (let i = 0; i < this.list.length; i++) {
      const m = this.list[i];
      const b = this.base[i];
      m.opacity = b.opacity * v;
      const tr = b.transparent || v < 0.999;
      if (m.transparent !== tr) {
        m.transparent = tr;
        m.needsUpdate = true;
      }
    }
  }

  dispose(): void {
    for (const m of this.list) m.dispose();
    this.list.length = 0;
    this.base.length = 0;
  }
}

const WHITE = new THREE.Color('#ffffff');

// ---------- geometry ----------

export type GeoKit = Record<string, THREE.BufferGeometry>;

/** lazily built, reference-counted geometry set shared by all instances of one character */
export function geometryKit<T extends GeoKit>(build: () => T) {
  let kit: T | null = null;
  let users = 0;
  return {
    acquire(): T {
      if (!kit) kit = build();
      users++;
      return kit;
    },
    release(): void {
      users = Math.max(0, users - 1);
      if (users === 0 && kit) {
        for (const k in kit) kit[k].dispose();
        kit = null;
      }
    },
  };
}

/** turned profile ([radius, y] from bottom to top); `smoothN` > 0 resamples it as a smooth spline. Seam at the back. */
export function lathe(profile: ReadonlyArray<readonly [number, number]>, segments = 32, smoothN = 0): THREE.LatheGeometry {
  let pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  if (smoothN > 0) pts = new THREE.SplineCurve(pts).getPoints(smoothN);
  for (const p of pts) p.x = Math.max(0, p.x);
  return new THREE.LatheGeometry(pts, segments, Math.PI, TAU);
}

/** bends a geometry built along +y into an arc toward +z (k > 0) or −z (k < 0); curvature k = 1/radius */
export function bend<G extends THREE.BufferGeometry>(geo: G, k: number): G {
  if (k === 0) return geo;
  const R = 1 / k;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nor = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const th = y * k;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const d = R - z;
    pos.setXYZ(i, x, s * d, R - c * d);
    if (nor) {
      const ny = nor.getY(i);
      const nz = nor.getZ(i);
      nor.setXYZ(i, nor.getX(i), ny * c - nz * s, ny * s + nz * c);
    }
  }
  pos.needsUpdate = true;
  if (nor) nor.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Smooth closed blob: an ellipsoid (radii rx, ry, rz) without seams, optionally reshaped.
 * `p` > 2 makes it a rounded box (superellipsoid). `shape(v, u)` may edit the vertex v given its
 * unit-sphere direction u.
 */
export function blob(rx: number, ry: number, rz: number, p = 2, shape?: (v: THREE.Vector3, u: THREE.Vector3) => void, w = 40, h = 28): THREE.BufferGeometry {
  const src = new THREE.SphereGeometry(1, w, h);
  src.deleteAttribute('normal');
  src.deleteAttribute('uv');
  const g = mergeVertices(src, 1e-5);
  src.dispose();
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const u = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    u.fromBufferAttribute(pos, i);
    let f = 1;
    if (p !== 2) f = 1 / Math.pow(Math.pow(Math.abs(u.x), p) + Math.pow(Math.abs(u.y), p) + Math.pow(Math.abs(u.z), p), 1 / p);
    v.set(u.x * f * rx, u.y * f * ry, u.z * f * rz);
    if (shape) shape(v, u);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export const sphere = (r = 1, w = 28, h = 18) => new THREE.SphereGeometry(r, w, h);

/** part of a sphere; phi is measured so that phi = π/2 is the front (+z); theta from the top */
export const sphereCap = (r: number, phiCenter: number, phiLen: number, thetaStart: number, thetaLen: number, w = 24, h = 10) =>
  new THREE.SphereGeometry(r, w, h, phiCenter - phiLen / 2, phiLen, thetaStart, thetaLen);

export const capsule = (r: number, len: number, cap = 6, radial = 18) => new THREE.CapsuleGeometry(r, len, cap, radial, 1);

export const torus = (R: number, r: number, radial = 12, tubular = 36, arc = TAU) => new THREE.TorusGeometry(R, r, radial, tubular, arc);

export function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** extruded shape with a soft bevel, centred on the origin (extruded along z) */
export function extrude(shape: THREE.Shape, depth: number, bevel: number, curveSegments = 14): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments });
  g.center();
  return g;
}

/** rounded box from an extruded rounded rectangle (w × h, depth d along z) */
export const roundedBox = (w: number, h: number, d: number, r: number) => {
  const b = Math.min(r, d / 2) * 0.6;
  return extrude(roundedRect(w - 2 * b, h - 2 * b, Math.max(0.001, r - b)), Math.max(0.001, d - 2 * b), b);
};

/** colours a geometry per vertex from its local y (for banded tails, tipped tails) */
export function colorByY(geo: THREE.BufferGeometry, fn: (y: number, out: THREE.Color) => void): THREE.BufferGeometry {
  return colorBy(geo, (_x, y, _z, out) => fn(y, out));
}

/** colours a geometry per vertex from its local position (painted markings without textures) */
export function colorBy(geo: THREE.BufferGeometry, fn: (x: number, y: number, z: number, out: THREE.Color) => void): THREE.BufferGeometry {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    fn(pos.getX(i), pos.getY(i), pos.getZ(i), c);
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

// ---------- scene graph ----------

export function node(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function mesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = sx,
  sz = sx,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** standard skeleton every set2 figure starts from: object → spin (turns) → rig (bob/lean/squash) */
export function skeleton() {
  const object = new THREE.Group();
  const spin = node(object);
  const rig = node(spin);
  return { object, spin, rig };
}

/** wraps a figure into the CharacterInstance contract (opacity, dt clamping, disposal) */
export function finish(
  object: THREE.Object3D,
  mats: Materials,
  release: () => void,
  tick: (dt: number, s: CharacterAnimState) => void,
): CharacterInstance {
  let disposed = false;
  return {
    object,
    update(dt, s) {
      if (disposed) return;
      tick(clamp(dt, 0, 0.1), s);
      mats.setOpacity(s.opacity);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      object.removeFromParent();
      mats.dispose();
      release();
    },
  };
}
