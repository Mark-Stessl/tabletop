// 16 · Rubber duck — glossy yellow bath toy with a bow and float ring in the seat colour. Waddles, squeaks when it lands.
import * as THREE from 'three';
import type { CharacterDef } from '../types';
import { Materials, Motion, TAU, blink, blob, bump, env, finish, geometryKit, mesh, node, pulse, skeleton, smooth, sphere, torus, win } from './lib';

const kit = geometryKit(() => ({
  // plump body with a lifted tail and a flatter bottom
  body: blob(0.17, 0.19, 0.2, 2, (v) => {
    if (v.z < -0.05 && v.y > -0.02) v.y += (-0.05 - v.z) * 0.9;
    if (v.y < -0.1) v.y = -0.1 - (v.y + 0.1) * 0.5;
  }),
  head: blob(0.15, 0.145, 0.15, 2),
  ball: sphere(1, 24, 16),
  beak: blob(0.065, 0.026, 0.06, 2, (v) => {
    v.z += 0.05;
  }, 24, 16),
  wing: blob(0.03, 0.095, 0.075, 2, undefined, 20, 14),
  ring: torus(0.095, 0.02, 10, 32),
  bowWing: blob(0.06, 0.04, 0.03, 2, undefined, 18, 12),
}));

export const duck: CharacterDef = {
  id: 'duck',
  name: { de: 'Quietscheente', en: 'Rubber Duck' },
  tagline: { de: 'Quietscht vor Freude – und bei jedem Schritt.', en: 'Squeaks with joy and on every step.' },
  footprint: 0.19,
  height: 0.84,
  locomotion: 'waddle',
  voice: 'squeak',
  create({ color }) {
    const g = kit.acquire();
    const M = new Materials();
    const yellow = M.gloss('#ffd21f', 0.16);
    const orange = M.gloss('#ff8a1c', 0.2);
    const eyeMat = M.gloss('#14110d', 0.08);
    const shine = M.phys({ color: '#ffffff', roughness: 0.2, emissive: '#ffffff', emissiveIntensity: 0.25 });
    const seat = M.gloss(color, 0.3);

    const { object, spin, rig } = skeleton();
    const body = mesh(rig, g.body, yellow, 0, 0.2, 0);
    // seat-colour float ring at the base
    const ring = mesh(rig, g.ring, seat, 0, 0.035, 0);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(1.55, 1.7, 0.9);

    const wings: THREE.Mesh[] = [];
    for (const sx of [-1, 1]) {
      const w = mesh(rig, g.wing, yellow, sx * 0.165, 0.25, -0.02);
      w.rotation.set(0.15, 0, sx * 0.12);
      wings.push(w);
    }

    const neck = node(rig, 0, 0.4, 0.03);
    const head = node(neck, 0, 0.17, 0);
    mesh(head, g.head, yellow);
    mesh(head, g.beak, orange, 0, -0.035, 0.11);
    mesh(head, g.ball, shine, 0, -0.012, 0.15, 0.03, 0.006, 0.03);
    const eyes: THREE.Mesh[] = [];
    for (const sx of [-1, 1]) {
      const e = mesh(head, g.ball, eyeMat, sx * 0.07, 0.025, 0.124, 0.019, 0.026, 0.014);
      e.rotation.y = sx * 0.45;
      eyes.push(e);
      mesh(head, g.ball, shine, sx * 0.075, 0.038, 0.136, 0.006, 0.006, 0.004);
    }
    // head tuft
    const tuft = node(head, 0, 0.135, 0.01);
    mesh(tuft, g.ball, yellow, 0, 0.012, 0, 0.022, 0.04, 0.022);
    // bow at the neck in the seat colour
    const bow = node(neck, 0, -0.015, 0.125);
    mesh(bow, g.ball, seat, 0, 0, 0, 0.022);
    for (const sx of [-1, 1]) {
      const b = mesh(bow, g.bowWing, seat, sx * 0.05, 0, 0);
      b.rotation.z = sx * 0.25;
    }

    const mo = new Motion();
    const seed = Math.random() * 10;

    return finish(object, M, kit.release, (dt, s) => {
      mo.update(dt, s);
      const rm = s.reducedMotion ? 0.3 : 1;
      const t = s.time + seed;
      const mv = mo.move;
      const cyc = s.stepPhase * TAU * 2;

      let spinY = 0, rigY = 0, rigRX = 0, rigRZ = 0, sY = 1, sXZ = 1;
      let hRX = 0, hRY = 0, hRZ = 0, wingA = 0, tuftA = 0, lid = 0;

      // idle: breathing, a look around, a tail-wiggle shimmy every few seconds
      const breath = Math.sin(t * 2.1) * 0.012 * rm;
      hRY += Math.sin(t * 0.5) * 0.25 * rm;
      hRX += Math.sin(t * 0.8) * 0.04 * rm;
      const wig = pulse(t, 6, 0.7, 2);
      if (wig >= 0) rigRZ += Math.sin(wig * TAU * 3) * 0.07 * (1 - wig) * rm;
      if (s.active && !s.moving && !s.reaction) rigY += Math.abs(Math.sin(t * 3)) * 0.008 * rm;

      // waddle
      const sw = Math.sin(cyc * 0.5);
      rigRZ += sw * 0.14 * mv * rm;
      rigY += Math.abs(Math.cos(cyc * 0.5)) * 0.012 * mv * rm;
      hRZ -= sw * 0.1 * mv * rm;
      hRX += 0.08 * mv;
      rigRX += 0.05 * mv;
      rigRZ -= mo.turn * 0.04;
      wingA += sw * 0.12 * mv * rm + s.airborne * 0.5;
      tuftA += sw * 0.2 * mv;
      const sq = mo.squash * rm;
      sY -= 0.09 * sq;
      sXZ += 0.05 * sq;
      hRX += sq * 0.1;

      const r = s.reaction;
      if (r) {
        const k = r.t;
        switch (r.kind) {
          case 'celebrate': {
            const d = env(k, 0, 0.1, 0.85, 1);
            rigY += Math.abs(Math.sin(k * TAU * 2.5)) * 0.08 * d * rm;
            wingA += (0.5 + Math.sin(k * TAU * 8) * 0.4) * d;
            sY += Math.sin(k * TAU * 5) * 0.03 * d * rm;
            break;
          }
          case 'disappointed': {
            const d = env(k, 0, 0.3, 0.8, 1);
            hRX += d * 0.5;
            wingA -= d * 0.1;
            sY -= d * 0.05;
            rigRZ += Math.sin(k * TAU * 1.5) * 0.05 * d;
            lid = Math.max(lid, d * 0.5);
            break;
          }
          case 'excited': {
            const d = env(k, 0, 0.1, 0.85, 1);
            rigY += Math.abs(Math.sin(k * TAU * 3)) * 0.07 * d * rm;
            wingA += (0.6 + Math.sin(k * TAU * 9) * 0.35) * d;
            hRX -= d * 0.2;
            sY += Math.sin(k * TAU * 6) * 0.04 * d * rm;
            sXZ -= Math.sin(k * TAU * 6) * 0.02 * d * rm;
            break;
          }
          case 'jailIn': {
            // sits low and squished
            const d = env(k, 0, 0.3, 0.8, 1);
            sY -= d * 0.1;
            sXZ += d * 0.06;
            hRX += d * 0.35;
            rigRX -= d * 0.08 * rm;
            lid = Math.max(lid, d * 0.4);
            wingA -= d * 0.15;
            break;
          }
          case 'jailOut': {
            const sh = bump(k, 0, 0.6);
            rigRZ += Math.sin(k * TAU * 6) * 0.1 * sh * rm;
            wingA += 0.4 * sh;
            rigY += bump(k, 0.6, 0.9) * 0.07 * rm;
            sY += bump(k, 0.6, 0.9) * 0.05 * rm;
            break;
          }
          case 'bankrupt': {
            // tips onto its back, lies there, then rights itself
            const over = smooth(win(k, 0.08, 0.4));
            const up = smooth(win(k, 0.72, 0.92));
            const d = over * (1 - up) * (s.reducedMotion ? 0.3 : 1);
            rigRX -= d * 1.35;
            rigY += d * 0.12;
            hRX += d * 0.6;
            wingA += d * 0.5 + Math.sin(k * TAU * 4) * 0.1 * d;
            rigRZ += Math.sin(k * TAU * 3) * 0.05 * d;
            lid = Math.max(lid, d * 0.9);
            break;
          }
          case 'victory': {
            spinY += smooth(win(k, 0.1, 0.6)) * TAU;
            rigY += bump(k, 0.1, 0.6) * 0.16 * rm;
            const after = env(k, 0.62, 0.72, 0.95, 1);
            wingA += (0.7 + Math.sin(k * TAU * 9) * 0.3) * after;
            rigY += Math.abs(Math.sin(k * TAU * 4)) * 0.05 * after * rm;
            hRX -= after * 0.25;
            sY += Math.sin(k * TAU * 5) * 0.03 * after * rm;
            break;
          }
        }
      }

      lid = Math.max(lid, blink(t, seed));
      spin.rotation.y = spinY;
      rig.position.y = rigY;
      rig.rotation.set(rigRX, 0, rigRZ);
      rig.scale.set(sXZ, sY, sXZ);
      body.scale.set(1 + breath, 1 + breath * 0.6, 1 + breath);
      neck.rotation.set(hRX, hRY, hRZ);
      tuft.rotation.set(-tuftA * 0.5, 0, tuftA);
      for (const e of eyes) e.scale.y = 0.026 * Math.max(0.1, 1 - lid);
      wings[0].rotation.set(0.15, 0, -0.12 - wingA);
      wings[1].rotation.set(0.15, 0, 0.12 + wingA);
    });
  },
};
