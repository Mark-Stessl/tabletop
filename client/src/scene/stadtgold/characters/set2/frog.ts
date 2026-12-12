// 11 · Frog — a small frog prince (seat-colour crown) with big, expressive lidded eyes. Hops.
import * as THREE from 'three';
import type { CharacterDef } from '../types';
import {
  Materials, Motion, TAU, blink, blob, bump, capsule, clamp, damp, easeOutBack, env, finish, geometryKit, lathe, lerp, mesh, node, pulse,
  skeleton, smooth, sphere, win,
} from './lib';

function crownGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.04, 0.036, 0.034, 20, 1, true);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) <= 0) continue;
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    const f = Math.abs((((a / TAU) * 5 + 10.25) % 1) * 2 - 1); // 5 points
    pos.setY(i, pos.getY(i) + 0.024 * Math.pow(f, 1.6));
  }
  g.translate(0, 0.017, 0);
  g.computeVertexNormals();
  return g;
}

function mouthGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const x = -0.105 + (0.21 * i) / 12;
    const z = 0.13 * Math.sqrt(Math.max(0, 1 - (x / 0.158) ** 2)) - 0.001;
    pts.push(new THREE.Vector3(x, 0.011 * (x / 0.105) ** 2 - 0.012, z));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.0042, 6, false);
}

/** the frog is modelled small and scaled up a touch so it reads next to the taller figures */
const SCALE = 1.15;

/** the pale belly patch is painted into the body itself (vertex colours): no second shell that can poke through the skin */
function paintBelly(g: THREE.BufferGeometry, skin: string, belly: string): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const a = new THREE.Color(skin);
  const b = new THREE.Color(belly);
  const c = new THREE.Color();
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const d = Math.hypot(x / 0.1, (y - 0.135) / 0.12);
    // soft edge, front of the body only
    const t = THREE.MathUtils.smoothstep(1 - d, 0.02, 0.2) * THREE.MathUtils.smoothstep(z, 0.01, 0.06);
    c.copy(a).lerp(b, t);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

const kit = geometryKit(() => ({
  body: paintBelly(lathe([[0, 0.02], [0.12, 0.025], [0.155, 0.08], [0.152, 0.16], [0.125, 0.24], [0.08, 0.29], [0, 0.305]], 72, 36), '#5fae3e', '#dfe8a2'),
  head: blob(0.158, 0.095, 0.13, 2.3, (v, u) => {
    if (u.y < 0) v.y *= 0.85;
  }),
  ball: sphere(1, 28, 18),
  lidTop: new THREE.SphereGeometry(0.054, 24, 10, 0, TAU, 0, Math.PI / 2),
  lidLow: new THREE.SphereGeometry(0.053, 24, 6, 0, TAU, Math.PI * 0.68, Math.PI * 0.32),
  limb: capsule(1, 1, 6, 12),
  mouth: mouthGeometry(),
  crown: crownGeometry(),
}));

export const frog: CharacterDef = {
  id: 'frog',
  name: { de: 'Frosch', en: 'Frog' },
  tagline: { de: 'Springt auf jede Gelegenheit.', en: 'Jumps at every chance.' },
  footprint: 0.19,
  height: 0.55,
  locomotion: 'hop',
  voice: 'hop',
  create({ color }) {
    const g = kit.acquire();
    const M = new Materials();
    const skin = M.vinyl('#5fae3e', 0.45, 0.55);
    const skinDark = M.vinyl('#3f8a2c', 0.5, 0.4);
    const eyeW = M.gloss('#f7f3df', 0.15);
    const pupil = M.gloss('#0d0d0b', 0.08);
    const mouthMat = M.vinyl('#2a4a1e', 0.6, 0);
    const crownMat = M.phys({ color, metalness: 0.65, roughness: 0.28, clearcoat: 0.6, side: THREE.DoubleSide });

    const { object, spin, rig } = skeleton();
    spin.scale.setScalar(SCALE);
    const body = mesh(rig, g.body, M.phys({ color: '#ffffff', vertexColors: true, roughness: 0.45, clearcoat: 0.55, clearcoatRoughness: 0.35 }));

    const neck = node(rig, 0, 0.26, 0.02);
    const head = node(neck, 0, 0.07, 0.02);
    mesh(head, g.head, skin);
    mesh(head, g.mouth, mouthMat);
    const eyes: THREE.Group[] = [];
    const pupils: THREE.Mesh[] = [];
    const lids: THREE.Mesh[] = [];
    for (const sx of [-1, 1]) {
      const eye = node(head, sx * 0.078, 0.072, 0.035);
      eye.rotation.y = sx * 0.25;
      mesh(eye, g.ball, eyeW, 0, 0, 0, 0.05);
      pupils.push(mesh(eye, g.ball, pupil, 0, 0.004, 0.044, 0.026, 0.02, 0.012));
      mesh(eye, g.lidLow, skin);
      lids.push(mesh(eye, g.lidTop, skin));
      eyes.push(eye);
    }
    const crown = node(head, 0, 0.085, -0.005);
    const crownBody = node(crown);
    crownBody.rotation.z = 0.12;
    mesh(crownBody, g.crown, crownMat);

    const arms: THREE.Group[] = [];
    const thighs: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      // the shoulder sits on the skin and the arm hangs a little out and forward, so the forearm clears the belly
      const arm = node(rig, sx * 0.14, 0.19, 0.06);
      const limb = node(arm);
      limb.rotation.set(-0.25, 0, sx * 0.28);
      mesh(limb, g.limb, skin, 0, -0.085, 0, 0.022, 0.11, 0.022);
      mesh(limb, g.ball, skinDark, 0, -0.175, 0.02, 0.034, 0.011, 0.036);
      arms.push(arm);
      const thigh = node(rig, sx * 0.118, 0.08, -0.03);
      const th = mesh(thigh, g.ball, skin, sx * 0.01, 0, 0, 0.055, 0.065, 0.095);
      th.rotation.x = -0.3;
      const ft = mesh(thigh, g.ball, skinDark, sx * 0.02, -0.07, 0.07, 0.042, 0.01, 0.066);
      ft.rotation.y = sx * 0.3;
      thighs.push(thigh);
    }

    const mo = new Motion();
    const seed = Math.random() * 10;
    let lookX = 0, lookY = 0;

    return finish(object, M, kit.release, (dt, s) => {
      mo.update(dt, s, 0.32);
      const rm = s.reducedMotion ? 0.3 : 1;
      const sqk = s.reducedMotion ? 0.15 : 1; // squash/stretch amount
      const t = s.time + seed;
      const air = s.airborne;

      let spinY = 0, rigY = 0, rigRX = 0, rigRZ = 0, sY = 1, sXZ = 1;
      let hRX = 0, hRY = 0, hRZ = 0;
      let aX = 0, aZ = 0, thX = 0;
      let lid = 0, eyeS = 1, throat = 0;
      let cx = 0, cy = 0, cRot = 0, cSpin = 0, cS = 1;

      // idle: throat flutter, slow breathing, glancing around, occasional head tilt
      throat += (Math.sin(t * 9) * 0.5 + 0.5) * 0.04 * rm;
      const breath = Math.sin(t * 2.1) * 0.012 * rm;
      const lp = pulse(t, 3.7, 0.01, 1.3);
      if (lp >= 0) {
        lookX = (Math.sin(t * 7.3) * 0.5) * rm;
        lookY = Math.sin(t * 3.1) * 0.12 * rm;
      }
      const tilt = pulse(t, 7.5, 1.4, 4);
      if (tilt >= 0) hRZ += bump(tilt, 0, 1) * 0.18 * rm;
      if (s.active && !s.moving && !s.reaction) {
        const hp = pulse(t, 5.2, 0.45, 2);
        if (hp >= 0) rigY += bump(hp, 0, 1) * 0.03 * rm;
      }

      // hop: stretch on the way up with legs pushing back, arms reach forward on the way down
      const rising = mo.rising;
      sY += air * (0.5 + 0.5 * rising) * 0.12 * sqk;
      sXZ -= air * (0.5 + 0.5 * rising) * 0.06 * sqk;
      thX += air * lerp(-0.2, 0.9, rising);
      aX -= air * lerp(0.9, 0.3, rising);
      rigRX += air * lerp(-0.08, 0.25, rising) * rm;
      eyeS += air * 0.06;
      const sq = mo.squash * sqk;
      sY -= 0.16 * sq;
      sXZ += 0.09 * sq;
      rigRZ -= mo.turn * 0.03;

      const r = s.reaction;
      if (r) {
        const k = r.t;
        switch (r.kind) {
          case 'celebrate': {
            const h1 = bump(k, 0.05, 0.42);
            const h2 = bump(k, 0.48, 0.8);
            rigY += (h1 * 0.075 + h2 * 0.05) * rm;
            const inAir = Math.max(h1, h2);
            sY += inAir * 0.08 * sqk;
            sXZ -= inAir * 0.04 * sqk;
            const land = Math.max(bump(k, 0.4, 0.5), bump(k, 0.78, 0.92));
            sY -= land * 0.12 * sqk;
            sXZ += land * 0.06 * sqk;
            aX -= inAir * 2.2;
            aZ += inAir * 0.6;
            lid = Math.max(lid, env(k, 0.05, 0.15, 0.85, 1) * 0.5);
            break;
          }
          case 'disappointed': {
            const d = env(k, 0, 0.3, 0.8, 1);
            lid = Math.max(lid, d * 0.62);
            hRX += d * 0.3;
            sY -= d * 0.07;
            sXZ += d * 0.03;
            lookY = lerp(lookY, 0, d);
            throat -= d * 0.03;
            crownBody.rotation.z = 0.12 + d * 0.25;
            break;
          }
          case 'excited': {
            const d = env(k, 0, 0.1, 0.8, 1);
            eyeS += d * 0.2 * easeOutBack(win(k, 0, 0.3));
            throat += bump(k, 0.15, 0.85) * 0.45;
            rigY += Math.abs(Math.sin(k * TAU * 3)) * 0.03 * d * rm;
            aX -= d * 0.8;
            break;
          }
          case 'jailIn': {
            const d = env(k, 0, 0.3, 0.85, 1);
            sY -= d * 0.14 * Math.max(sqk, 0.4);
            sXZ += d * 0.05;
            lid = Math.max(lid, d);
            hRX += d * 0.15;
            aX += d * 0.2;
            cRot += d * 0.5; // the crown slips down over one eye
            cy -= d * 0.01;
            break;
          }
          case 'jailOut': {
            const st = bump(k, 0, 0.6);
            sY += st * 0.14 * sqk;
            sXZ -= st * 0.05 * sqk;
            rigY += st * 0.04 * rm;
            aX -= st * 2.6;
            aZ += st * 0.4;
            eyeS += easeOutBack(win(k, 0.05, 0.35)) * 0.2 * (1 - win(k, 0.7, 1));
            cy += bump(k, 0.05, 0.4) * 0.03;
            break;
          }
          case 'bankrupt': {
            // flattens like a pancake; the crown topples off; everything pops back at the end
            const d = env(k, 0.05, 0.4, 0.82, 1);
            sY -= d * 0.28 * Math.max(sqk, 0.5);
            sXZ += d * 0.13 * Math.max(sqk, 0.5);
            lid = Math.max(lid, d * 0.9);
            hRX += d * 0.12;
            aZ += d * 0.6;
            const a = win(k, 0.08, 0.45);
            if (k < 0.84) {
              cx = smooth(a) * 0.17;
              cy = a < 0.3 ? Math.sin((a / 0.3) * Math.PI * 0.5) * 0.025 : 0.025 - ((a - 0.3) / 0.7) * 0.4;
              cRot = -smooth(a) * 1.8;
              cS = 1 - win(k, 0.74, 0.84);
            } else cS = easeOutBack(win(k, 0.84, 1));
            break;
          }
          case 'victory': {
            const d = env(k, 0, 0.1, 0.85, 1);
            const h = bump(k, 0.1, 0.55);
            rigY += h * 0.1 * rm;
            spinY += smooth(win(k, 0.12, 0.53)) * TAU;
            sY += h * 0.1 * sqk - bump(k, 0.52, 0.66) * 0.14 * sqk;
            aX -= d * 2.3;
            aZ += d * 0.5;
            throat += bump(k, 0.55, 0.95) * 0.5;
            cy += Math.abs(Math.sin(k * TAU * 2)) * 0.05 * d * rm;
            cSpin += k * TAU * 1.5;
            eyeS += d * 0.1;
            break;
          }
        }
      } else crownBody.rotation.z = damp(crownBody.rotation.z, 0.12, 6, dt);

      lid = clamp(Math.max(lid, blink(t, seed)), 0, 1);
      spin.rotation.y = spinY;
      rig.position.y = rigY;
      rig.rotation.set(rigRX, 0, rigRZ);
      rig.scale.set(sXZ, sY, sXZ);
      body.scale.set(1 + breath, 1 + breath * 0.5, 1 + breath);
      neck.rotation.set(hRX, hRY, hRZ);
      for (let i = 0; i < 2; i++) {
        eyes[i].scale.setScalar(eyeS);
        lids[i].rotation.x = lerp(-0.95, 1.5, lid);
        pupils[i].position.x = lookX * 0.012;
        pupils[i].position.y = 0.004 + lookY * 0.04;
        arms[i].rotation.set(aX, 0, (i === 0 ? -1 : 1) * aZ);
        thighs[i].rotation.x = thX;
      }
      crown.position.set(cx, 0.085 + cy, -0.005);
      crown.rotation.set(0, cSpin, cRot);
      crown.scale.setScalar(Math.max(0.0001, cS));
    });
  },
};
