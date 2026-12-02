// 15 · Astronaut — a miniature spacewalker: round helmet with a reflective visor, backpack, seat-colour
// patches and antenna light. Low-gravity hops with a long, floaty hang time.
import * as THREE from 'three';
import type { CharacterDef } from '../types';
import {
  Materials, Motion, TAU, blob, bump, capsule, clamp, damp, easeOutBack, env, finish, geometryKit, lathe, mesh, node, pulse, roundedBox,
  skeleton, smooth, sphere, sphereCap, torus, win,
} from './lib';

const kit = geometryKit(() => ({
  torso: lathe([[0, 0.15], [0.1, 0.155], [0.13, 0.2], [0.138, 0.27], [0.13, 0.34], [0.105, 0.395], [0, 0.41]], 32, 32),
  ball: sphere(1, 32, 20),
  limb: capsule(1, 1, 6, 14),
  boot: blob(0.048, 0.035, 0.066, 2.6),
  visor: sphereCap(0.158, Math.PI / 2, 1.95, Math.PI * 0.27, Math.PI * 0.35, 32, 12),
  belt: torus(0.126, 0.014, 8, 40),
  collar: torus(0.1, 0.022, 10, 32),
  panel: roundedBox(0.075, 0.05, 0.016, 0.006),
  pack: roundedBox(0.17, 0.17, 0.07, 0.022),
  patch: new THREE.CylinderGeometry(0.022, 0.022, 0.004, 20),
  rod: capsule(1, 1, 3, 8),
  cloth: roundedBox(0.09, 0.058, 0.004, 0.002),
}));

const SCALE = 1.05;

export const astronaut: CharacterDef = {
  id: 'astronaut',
  name: { de: 'Astronautin', en: 'Astronaut' },
  tagline: { de: 'Ein kleiner Schritt – ein großer Kauf.', en: 'One small step, one giant purchase.' },
  footprint: 0.18,
  height: 0.84,
  locomotion: 'hop',
  voice: 'air',
  create({ color }) {
    const g = kit.acquire();
    const M = new Materials();
    const suit = M.vinyl('#f1f1ee', 0.5, 0.4);
    const grey = M.vinyl('#9aa3ad', 0.45, 0.3);
    const panelMat = M.phys({ color: '#c9ced6', metalness: 0.5, roughness: 0.35, clearcoat: 0.5 });
    const shell = M.gloss('#f7f7f5', 0.22);
    const visor = M.phys({
      color: '#3b4a66',
      metalness: 1,
      roughness: 0.07,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      iridescence: 0.35,
      iridescenceIOR: 1.6,
      envMapIntensity: 1.3,
    });
    const seat = new THREE.Color(color);
    const accent = M.vinyl(seat, 0.45, 0.5);
    const bulb = M.phys({ color: seat, emissive: seat, emissiveIntensity: 1.2, roughness: 0.25, clearcoat: 1 });
    const flagCloth = M.cloth(seat, 0.7);
    flagCloth.side = THREE.DoubleSide;
    const pole = M.metal('#c8cdd3', 0.3);

    const { object, spin, rig } = skeleton();
    spin.scale.setScalar(SCALE);
    const legs: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const leg = node(rig, sx * 0.06, 0.17, 0);
      mesh(leg, g.limb, suit, 0, -0.065, 0, 0.042, 0.07, 0.042);
      mesh(leg, g.boot, grey, 0, -0.13, 0.012);
      legs.push(leg);
    }
    const torso = mesh(rig, g.torso, suit, 0, 0, 0, 1, 1, 0.85);
    const belt = mesh(rig, g.belt, accent, 0, 0.19, 0, 1, 0.85, 1);
    belt.rotation.x = Math.PI / 2;
    const panel = mesh(rig, g.panel, panelMat, 0, 0.305, 0.112);
    panel.rotation.x = -0.22;
    mesh(rig, g.pack, suit, 0, 0.3, -0.145);

    const arms: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const arm = node(rig, sx * 0.135, 0.37, 0);
      mesh(arm, g.limb, suit, 0, -0.07, 0, 0.036, 0.08, 0.036);
      mesh(arm, g.ball, grey, 0, -0.142, 0.005, 0.035);
      arms.push(arm);
    }
    const patch = mesh(arms[1], g.patch, accent, 0.034, -0.035, 0);
    patch.rotation.z = Math.PI / 2;
    // victory flag, held in the left glove
    const flag = node(arms[1], 0, -0.142, 0.01);
    mesh(flag, g.rod, pole, 0, 0.05, 0, 0.005, 0.2, 0.005);
    const clothPivot = node(flag, 0, 0.13, 0);
    mesh(clothPivot, g.cloth, flagCloth, 0, 0, 0.045);
    flag.visible = false;

    const neck = node(rig, 0, 0.4, 0);
    mesh(neck, g.collar, grey, 0, 0.008, 0).rotation.x = Math.PI / 2;
    const helmet = node(neck, 0, 0.14, 0);
    mesh(helmet, g.ball, shell, 0, 0, 0, 0.155);
    mesh(helmet, g.visor, visor);
    const ant = mesh(helmet, g.rod, pole, 0.07, 0.15, -0.035, 0.005, 0.06, 0.005);
    ant.rotation.z = -0.35;
    const bulbM = mesh(helmet, g.ball, bulb, 0.094, 0.205, -0.035, 0.014);
    bulbM.castShadow = false;

    const mo = new Motion();
    const seed = Math.random() * 10;
    let bulbI = 1.2;
    let floatArm = 0;

    return finish(object, M, kit.release, (dt, s) => {
      mo.update(dt, s, 0.45);
      const rm = s.reducedMotion ? 0.3 : 1;
      const t = s.time + seed;
      const mv = mo.move;
      const air = s.airborne;

      let spinY = 0, rigY = 0, rigRX = 0, rigRZ = 0, sY = 1, sXZ = 1;
      let hRX = 0, hRY = 0, hRZ = 0;
      let lAX = 0, lAZ = 0, rAX = 0, rAZ = 0, lgL = 0, lgR = 0;
      let bulbT = 1.0 + (pulse(t, 1.6, 0.25) >= 0 ? 1.2 : 0);
      let flagS = 0, flagWave = 0;

      // idle: slow breathing, weightless arm drift, slow look around, a wrist-panel check now and then
      const breath = Math.sin(t * 1.4) * 0.012 * rm;
      lAX += Math.sin(t * 0.9) * 0.08 * rm;
      rAX += Math.sin(t * 0.9 + 1.7) * 0.08 * rm;
      hRY += Math.sin(t * 0.33) * 0.22 * rm * (s.active ? 1.4 : 1);
      hRX += Math.sin(t * 0.51) * 0.04 * rm;
      const wc = pulse(t, 10.5, 1.8, 5);
      if (wc >= 0 && !s.moving && !s.reaction) {
        const d = bump(wc, 0, 1);
        rAX -= d * 1.2;
        rAZ -= d * 0.7;
        hRX += d * 0.3;
        hRY -= d * 0.3;
      }

      // low-gravity hop: plateaued arc (long hang), arms float up, knees tuck slowly, gentle tilt
      rigY += (Math.sqrt(air) - air) * 0.09;
      floatArm = damp(floatArm, air, 3, dt);
      lAX -= floatArm * 0.55;
      rAX -= floatArm * 0.45;
      lAZ += floatArm * 0.35;
      rAZ += floatArm * 0.35;
      lgL -= floatArm * 0.45;
      lgR += floatArm * 0.15;
      rigRX += floatArm * 0.1 * rm;
      // gliding without hops: a bouncy moon-walk
      rigY += Math.abs(Math.sin(s.stepPhase * TAU)) * 0.02 * mv * (1 - air) * rm;
      rigRZ -= mo.turn * 0.025;
      const sq = mo.squash * rm;
      sY -= 0.05 * sq;
      sXZ += 0.03 * sq;

      const r = s.reaction;
      if (r) {
        const k = r.t;
        switch (r.kind) {
          case 'celebrate': {
            // slow-motion jump with arms up
            const a = win(k, 0.05, 0.92);
            const h = Math.pow(Math.sin(a * Math.PI), 0.6);
            rigY += h * 0.12 * rm;
            lAX -= h * 2.5;
            rAX -= h * 2.5;
            lAZ += h * 0.3;
            rAZ += h * 0.3;
            lgL -= h * 0.4;
            spinY += smooth(a) * Math.PI * 0.5 * Math.sin(a * Math.PI) * rm;
            bulbT += h * 1.2;
            break;
          }
          case 'disappointed': {
            const d = env(k, 0, 0.3, 0.8, 1);
            hRY += Math.sin(k * TAU * 1.5) * 0.25 * d;
            hRX += d * 0.25;
            sY -= d * 0.03;
            lAZ -= d * 0.1;
            rAZ -= d * 0.1;
            bulbT = 1.0 - d * 0.8;
            break;
          }
          case 'excited': {
            // fist pump
            const d = env(k, 0, 0.12, 0.8, 1);
            rAX -= d * 2.3 + Math.sin(k * TAU * 3) * 0.35 * d;
            rAZ += d * 0.2;
            lAX -= d * 0.5;
            rigY += Math.abs(Math.sin(k * TAU * 1.5)) * 0.03 * d * rm;
            bulbT += (Math.sin(k * TAU * 8) > 0 ? 1.5 : 0) * d;
            break;
          }
          case 'jailIn': {
            // drifts up and tumbles slowly backward, arms paddling, then settles
            const d = env(k, 0, 0.35, 0.7, 1);
            rigY += d * 0.06 * rm;
            rigRX -= d * 0.4 * rm;
            lAX -= Math.sin(k * TAU * 1.5) * 0.6 * d;
            rAX += Math.sin(k * TAU * 1.5) * 0.6 * d;
            lAZ += d * 0.6;
            rAZ += d * 0.6;
            lgL -= d * 0.3;
            bulbT -= d * 0.5;
            break;
          }
          case 'jailOut': {
            // two floaty moon-hops
            const h1 = Math.pow(bump(k, 0.02, 0.5), 0.7);
            const h2 = Math.pow(bump(k, 0.52, 0.98), 0.7);
            rigY += (h1 * 0.07 + h2 * 0.05) * rm;
            lAX -= (h1 + h2) * 0.8;
            rAX -= (h1 + h2) * 0.8;
            lgL -= (h1 + h2) * 0.3;
            bulbT += (h1 + h2);
            break;
          }
          case 'bankrupt': {
            // slow-motion fall onto the backpack, lies there, floats back up
            const over = smooth(win(k, 0.08, 0.5));
            const up = smooth(win(k, 0.72, 0.96));
            const d = over * (1 - up) * (s.reducedMotion ? 0.35 : 1);
            rigRX -= d * 1.25;
            rigY += d * 0.17;
            lAZ += d * 0.9;
            rAZ += d * 0.9;
            lgL -= d * 0.3;
            lgR -= d * 0.2;
            hRX -= d * 0.2;
            bulbT = 1.0 - over * (1 - up) * 0.85;
            break;
          }
          case 'victory': {
            // plants a flag in the seat colour and waves it
            const d = env(k, 0.02, 0.15, 0.88, 1);
            flagS = k < 0.88 ? easeOutBack(win(k, 0.05, 0.25)) : 1 - win(k, 0.88, 1);
            lAX -= d * 2.6;
            lAZ += d * 0.15;
            lAX += Math.sin(k * TAU * 2) * 0.2 * d;
            flagWave = Math.sin(k * TAU * 4) * 0.5 * d;
            const h = Math.pow(bump(k, 0.3, 0.8), 0.6);
            rigY += h * 0.08 * rm;
            rAX -= h * 1.4;
            bulbT += 1.2 * d;
            break;
          }
        }
      }

      bulbI = damp(bulbI, clamp(bulbT, 0.1, 3), 12, dt);
      bulb.emissiveIntensity = bulbI;

      spin.rotation.y = spinY;
      rig.position.y = rigY;
      rig.rotation.set(rigRX, 0, rigRZ);
      rig.scale.set(sXZ, sY, sXZ);
      torso.scale.set(1 + breath, 1 + breath * 0.4, 0.85 * (1 + breath));
      neck.rotation.set(hRX, hRY, hRZ);
      arms[0].rotation.set(rAX, 0, -0.14 - rAZ);
      arms[1].rotation.set(lAX, 0, 0.14 + lAZ);
      legs[0].rotation.x = -lgL;
      legs[1].rotation.x = -lgR;
      flag.visible = flagS > 0.001;
      if (flag.visible) {
        flag.scale.setScalar(flagS);
        // keep the pole upright-ish while the arm is raised
        flag.rotation.x = -lAX - Math.PI;
        clothPivot.rotation.y = flagWave;
      }
    });
  },
};
