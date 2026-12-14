// 4 · Snake — a glossy little snake. The body is one tube rebuilt each frame along a spine of 40
// points (no allocation): coiled in a rising spiral with the head raised when idle, a serpenoid
// S-wave (exact arc length, never crossing itself) while moving; the head leads when uncoiling.
// Seat-colour saddle marks are baked into per-instance vertex colours.

import * as THREE from 'three';
import type { CharacterDef } from '../types';
import { TAU, Tube, at, blink, bump, clamp01, ellipsoid, env, hash, makeInstance, merge, node, normalFromHeight, part, sharedKit, smooth, wander } from './lib';

const SIZE = 1.45;
const SEED = 5.9;
const N = 40;
const BODY_R = 0.034;
const SLITHER_LEN = 0.82;
const NECK_SAMPLES = 16;
const SPIRAL_SAMPLES = 72;
const DENSE = NECK_SAMPLES + SPIRAL_SAMPLES;

const radius = (u: number) => BODY_R * (0.8 + 0.2 * smooth(0, 0.22, u)) * (1 - smooth(0.5, 1, u) * 0.93);

function scaleNormal(): THREE.DataTexture {
  return normalFromHeight(128, 128, (u, v) => {
    const cv = v * 8;
    const row = Math.floor(cv);
    const cu = u * 8 + (row % 2) * 0.5;
    const fu = cu - Math.floor(cu) - 0.5;
    const fv = cv - row - 0.5;
    const dd = Math.min(1, Math.hypot(fu * 1.2, fv) * 1.9);
    return Math.sqrt(1 - dd * dd);
  }, 2.2);
}

const kit = sharedKit((bag) => {
  const g = <T extends THREE.BufferGeometry>(x: T) => bag.add(x);
  const scales = bag.add(scaleNormal());
  scales.repeat.set(9, 2);
  const headScales = bag.add(scaleNormal());
  headScales.repeat.set(4, 3);
  const mats = {
    body: bag.add(
      new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, normalMap: scales, normalScale: new THREE.Vector2(0.35, 0.35), clearcoat: 0.8, clearcoatRoughness: 0.25, sheen: 0.3, sheenColor: new THREE.Color('#d9ffd0') }),
    ),
    head: bag.add(new THREE.MeshPhysicalMaterial({ color: '#5aa955', roughness: 0.38, normalMap: headScales, normalScale: new THREE.Vector2(0.3, 0.3), clearcoat: 0.8, clearcoatRoughness: 0.25 })),
    white: bag.add(new THREE.MeshPhysicalMaterial({ color: '#fbfbf4', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 })),
    pupil: bag.add(new THREE.MeshPhysicalMaterial({ color: '#15120f', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 })),
    tongue: bag.add(new THREE.MeshStandardMaterial({ color: '#d9475c', roughness: 0.45 })),
  };
  const geos = {
    head: g(
      merge([
        at(ellipsoid(0.05, 0.036, 0.064, 32, 20), 0, 0.004, 0.03),
        // brow ridges for expressive eyes
        at(ellipsoid(0.022, 0.014, 0.026, 14, 10), 0.03, 0.026, 0.035),
        at(ellipsoid(0.022, 0.014, 0.026, 14, 10), -0.03, 0.026, 0.035),
      ]),
    ),
    eyeWhite: g(new THREE.SphereGeometry(0.0175, 18, 12)),
    pupil: g(ellipsoid(0.0095, 0.012, 0.007, 14, 10)),
    tongue: g(
      merge([
        at(new THREE.CylinderGeometry(0.0025, 0.0028, 0.03, 6), 0, 0, 0.015, Math.PI / 2, 0, 0),
        at(new THREE.CylinderGeometry(0.0016, 0.0024, 0.014, 6), 0.004, 0, 0.035, Math.PI / 2, 0, -0.5),
        at(new THREE.CylinderGeometry(0.0016, 0.0024, 0.014, 6), -0.004, 0, 0.035, Math.PI / 2, 0, 0.5),
      ]),
    ),
  };
  return { mats, geos };
});

function create({ color }: { color: string }) {
  const { kit: k } = kit.acquire();
  const { mats: M, geos: G } = k;
  const green = new THREE.Color('#5aa955');
  const dark = new THREE.Color('#3f8443');
  const belly = new THREE.Color('#ebe4b4');
  const seat = new THREE.Color(color);
  const tube = new Tube(N, 14, radius, 0.86, (u, ang, out) => {
    const up = Math.cos(ang);
    out.copy(green).lerp(dark, 0.5 + 0.5 * Math.sin(u * 60) * 0.3 * up);
    out.lerp(belly, smooth(-0.15, -0.55, up));
    // dorsal saddle marks in the seat colour
    const bands = u * 7 + 0.35;
    const f = bands - Math.floor(bands);
    const mark = smooth(0.3, 0.5, up) * smooth(0.36, 0.3, Math.abs(f - 0.5)) * smooth(0.95, 0.8, u) * smooth(0.06, 0.12, u);
    out.lerp(seat, mark);
  }, true); // closed ends: the neck end never shows the hollow body when the head turns or pitches

  const root = new THREE.Group();
  root.name = 'snake';
  const body = part(root, tube.geometry, M.body);
  body.frustumCulled = false;
  const head = node(root);
  const headInner = node(head);
  part(headInner, G.head, M.head);
  const eyes = [-1, 1].map((sx) => {
    const e = node(headInner, sx * 0.031, 0.022, 0.044);
    part(e, G.eyeWhite, M.white, 0, 0, 0, false);
    const p = part(e, G.pupil, M.pupil, sx * 0.005, 0.001, 0.013, false);
    p.rotation.y = sx * 0.35;
    return { e, p, sx };
  });
  const tongue = node(headInner, 0, -0.008, 0.085);
  part(tongue, G.tongue, M.tongue, 0, 0, 0, false);

  // scratch buffers (no per-frame allocation)
  const coil = Array.from({ length: N }, () => new THREE.Vector3());
  const slither = Array.from({ length: N }, () => new THREE.Vector3());
  const spine = Array.from({ length: N }, () => new THREE.Vector3());
  const dense = Array.from({ length: DENSE }, () => new THREE.Vector3());
  const cum = new Float32Array(DENSE);
  const UP = new THREE.Vector3(0, 1, 0);
  const f = new THREE.Vector3();
  const sd = new THREE.Vector3();
  const upv = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  const P1 = new THREE.Vector3();
  const P2 = new THREE.Vector3();
  const tan = new THREE.Vector3();

  /** coiled pose: neck (bezier) from the raised head down into a rising spiral, resampled evenly */
  function buildCoil(headX: number, headY: number, headZ: number, rise: number, r1: number, spin: number) {
    const r0 = 0.052;
    const turns = 1.25;
    const spiral = (v: number, out: THREE.Vector3) => {
      const th = Math.PI + spin - v * turns * TAU;
      const r = r0 + (r1 - r0) * v;
      out.set(r * Math.sin(th), BODY_R * 0.86 + rise * (1 - smooth(0, 0.85, v)), r * Math.cos(th));
      return out;
    };
    const start = spiral(0, P2);
    spiral(0.02, tan).sub(start).normalize();
    // bezier control points
    const p0x = headX, p0y = headY, p0z = headZ;
    const c1x = headX * 0.5, c1y = headY - 0.1, c1z = headZ - 0.05;
    const c2x = start.x - tan.x * 0.08, c2y = start.y + 0.02, c2z = start.z - tan.z * 0.08;
    const sx = start.x, sy = start.y, sz = start.z;
    for (let i = 0; i < NECK_SAMPLES; i++) {
      const t = i / NECK_SAMPLES;
      const it = 1 - t;
      const a = it * it * it, b = 3 * it * it * t, c = 3 * it * t * t, d = t * t * t;
      dense[i].set(a * p0x + b * c1x + c * c2x + d * sx, a * p0y + b * c1y + c * c2y + d * sy, a * p0z + b * c1z + c * c2z + d * sz);
    }
    for (let i = 0; i < SPIRAL_SAMPLES; i++) spiral(i / (SPIRAL_SAMPLES - 1), dense[NECK_SAMPLES + i]);
    cum[0] = 0;
    for (let i = 1; i < DENSE; i++) cum[i] = cum[i - 1] + dense[i].distanceTo(dense[i - 1]);
    const total = cum[DENSE - 1];
    let j = 1;
    for (let i = 0; i < N; i++) {
      const target = (i / (N - 1)) * total;
      while (j < DENSE - 1 && cum[j] < target) j++;
      const seg = cum[j] - cum[j - 1] || 1;
      coil[i].lerpVectors(dense[j - 1], dense[j], clamp01((target - cum[j - 1]) / seg));
    }
  }

  /** serpenoid S-wave: heading angle oscillates along the body; integrated with exact arc length */
  function buildSlither(phase: number, bend: number, lift: number) {
    const ds = SLITHER_LEN / (N - 1);
    let x = 0;
    let z = 0.22;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const amp = 1.35 * smooth(0, 0.22, u);
      const alpha = amp * Math.sin(TAU * u * 2 - phase) * smooth(0, 0.12, u) + bend * u;
      slither[i].set(x, BODY_R * 1.05 + lift * (1 - smooth(0, 0.16, u)), z);
      x += Math.sin(alpha) * ds;
      z -= Math.cos(alpha) * ds;
    }
  }

  // half again as big: the rig is scaled inside a holder, which the animator moves
  const holder = new THREE.Group();
  holder.name = 'snake';
  root.scale.setScalar(SIZE);
  holder.add(root);

  return makeInstance({
    root: holder,
    owned: [tube],
    release: kit.release,
    update(_dt, s, d) {
      const t = d.time;
      const a = d.amp;
      const R = d.ramp;
      const still = 1 - d.move;

      let headX = wander(t * 0.7, SEED) * 0.025 * a;
      let headY = 0.31 + Math.sin(t * 1.3 + SEED) * 0.006 * a + Math.max(0, Math.sin(t * 3)) * 0.008 * d.active * a;
      let headZ = 0.07;
      let rise = 0.05;
      let r1 = 0.14;
      let spin = 0;
      let pitch = wander(t * 0.5, SEED + 2) * 0.12 * a;
      let yaw = wander(t * 0.4, SEED + 5) * 0.35 * a * still;
      let tilt = wander(t * 0.6, SEED + 8) * 0.18 * a * still;
      let breathe = 1 + Math.sin(t * 1.6 + SEED) * 0.025 * a;
      let squint = 0;
      let rattle = 0;
      // tongue flick every few seconds (double flick)
      const tk = Math.floor(t / 2.6);
      const tl = t - tk * 2.6 - hash(tk + SEED) * 1.2;
      let tongueOut = bump(0, 0.16, tl) + bump(0.2, 0.36, tl);
      let lift = 0.07;

      let x: number;
      if ((x = d.r('celebrate')) >= 0) {
        const e = env(x, 0.15, 0.8);
        headY += 0.08 * e * R;
        headX += Math.sin(x * TAU * 2) * 0.05 * e * R;
        tilt += Math.sin(x * TAU * 2) * 0.35 * e;
        pitch += -0.2 * e;
        tongueOut = Math.max(tongueOut, e * (0.5 + 0.5 * Math.sin(x * TAU * 8)));
        squint = e;
      } else if ((x = d.r('disappointed')) >= 0) {
        const e = env(x, 0.35, 0.78);
        headY = headY - 0.21 * e;
        headZ += 0.05 * e;
        pitch += 0.45 * e;
        yaw += Math.sin(x * TAU) * 0.3 * e;
        breathe *= 1 - 0.06 * e;
        squint = 0.5 * e;
      } else if ((x = d.r('excited')) >= 0) {
        const e = env(x, 0.08, 0.85);
        rattle = e;
        headY += (bump(0.05, 0.3, x) + bump(0.35, 0.6, x) + bump(0.65, 0.9, x)) * 0.04 * R;
        pitch += -0.25 * e;
        tongueOut = Math.max(tongueOut, bump(0.1, 0.25, x), bump(0.5, 0.65, x));
      } else if ((x = d.r('jailIn')) >= 0) {
        // coils tighter and tucks the head down
        const e = env(x, 0.25, 0.85);
        r1 -= 0.022 * e;
        rise += 0.03 * e;
        headY -= 0.15 * e;
        headZ -= 0.03 * e;
        pitch += 0.35 * e;
        squint = 0.6 * e;
      } else if ((x = d.r('jailOut')) >= 0) {
        // stretches up tall and looks around
        const e = env(x, 0.2, 0.75);
        headY += 0.09 * e * R;
        yaw += Math.sin(x * TAU * 1.5) * 0.7 * e;
        pitch += -0.15 * e;
        tongueOut = Math.max(tongueOut, bump(0.55, 0.75, x));
      } else if ((x = d.r('bankrupt')) >= 0) {
        // slumps flat on the ground, tongue lolling out
        const e = env(x, 0.25, 0.85);
        headY = headY + (0.04 - headY) * e;
        headZ += 0.07 * e;
        rise *= 1 - e;
        pitch += 0.15 * e;
        tilt += 0.5 * e;
        breathe *= 1 - 0.08 * e;
        squint = e;
        tongueOut = Math.max(tongueOut * (1 - e), 0.6 * e);
      } else if ((x = d.r('victory')) >= 0) {
        // rises into a spiral tower and turns, swaying
        const e = env(x, 0.15, 0.85);
        rise += 0.12 * e * R;
        headY += 0.14 * e * R;
        spin = smooth(0.1, 0.9, x) * TAU;
        yaw += smooth(0.1, 0.9, x) * TAU;
        headX += Math.sin(x * TAU * 3) * 0.04 * e;
        tilt += Math.sin(x * TAU * 3) * 0.3 * e;
        tongueOut = Math.max(tongueOut, e * (0.5 + 0.5 * Math.sin(x * TAU * 6)));
        squint = 0.8 * e;
      }

      // rotate the head position with the coil spin so it stays on top of the coil
      const cs = Math.cos(spin);
      const sn = Math.sin(spin);
      buildCoil(headX * cs + headZ * sn, headY, -headX * sn + headZ * cs, rise, r1, spin);
      buildSlither(d.steps * TAU * 2.2, -d.turn * 0.18, lift);

      const m = d.move;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        const w = smooth(0, 1, clamp01(m * 1.6 - u * 0.6));
        spine[i].lerpVectors(coil[i], slither[i], w);
        if (rattle > 0 && u > 0.82) {
          const k2 = ((u - 0.82) / 0.18) * rattle * a;
          spine[i].x += Math.sin(t * 55) * 0.012 * k2;
          spine[i].y += Math.abs(Math.sin(t * 55)) * 0.01 * k2;
        }
      }
      tube.update(spine, UP, breathe);

      // head frame from the spine tangent
      f.subVectors(spine[0], spine[2]).normalize();
      upv.copy(UP).addScaledVector(f, -f.dot(UP)).normalize();
      sd.crossVectors(upv, f);
      m4.makeBasis(sd, upv, f);
      head.position.copy(spine[0]);
      head.quaternion.setFromRotationMatrix(m4);
      const ys = yaw * (1 - m * 0.8);
      headInner.rotation.set(pitch, ys, tilt * (1 - m * 0.5));
      headInner.scale.setScalar(1 + (breathe - 1) * 0.3);

      tongue.scale.set(1, 1, Math.max(0.001, tongueOut));
      tongue.visible = tongueOut > 0.02;
      tongue.rotation.y = Math.sin(t * 40) * 0.15 * tongueOut;

      const b = Math.max(blink(t, SEED), squint * 0.7);
      for (const { e, p, sx } of eyes) {
        e.scale.y = 1 - b * 0.85;
        p.position.x = sx * 0.005 + ys * 0.004;
      }
    },
  });
}

export const snake: CharacterDef = {
  id: 'snake',
  name: { de: 'Schlange', en: 'Snake' },
  tagline: { de: 'Schlängelt sich durch jede Verhandlung.', en: 'Wriggles through every negotiation.' },
  footprint: 0.18 * SIZE,
  height: 0.36 * SIZE,
  locomotion: 'slither',
  voice: 'slither',
  create,
};
