// 15 · Stone giant — a stack of speckled granite with moss on its shoulders, two amber lantern eyes and
// a glowing crystal in its chest (seat colour). Huge fists hang low; it plods and the ground shakes.
import * as THREE from 'three';
import type { CharacterDef } from '../types';
import { Materials, Motion, TAU, blink, blob, bump, damp, env, finish, geometryKit, mesh, node, pulse, skeleton, smooth, win } from './lib';

/** chunky rock: a rounded box with faceted bumps */
const rock = (rx: number, ry: number, rz: number, k: number) =>
  blob(rx, ry, rz, 3.2, (v, u) => {
    const n = Math.sin(u.x * 7.1 + k) * Math.sin(u.y * 6.3 - k) * Math.sin(u.z * 5.7 + 2 * k);
    v.multiplyScalar(1 + 0.07 * n + 0.03 * Math.sin(u.x * 17 + u.z * 13 + k));
  }, 24, 18);

const kit = geometryKit(() => ({
  torso: rock(0.16, 0.15, 0.12, 0.3),
  hips: rock(0.11, 0.06, 0.09, 1.7),
  head: rock(0.075, 0.065, 0.07, 2.9),
  shoulder: rock(0.06, 0.055, 0.06, 4.1),
  arm: rock(0.04, 0.075, 0.04, 5.3),
  fist: rock(0.065, 0.06, 0.06, 6.2),
  leg: rock(0.05, 0.05, 0.05, 7.4),
  moss: blob(1, 0.35, 1, 2, (v, u) => v.multiplyScalar(1 + 0.12 * Math.sin(u.x * 11) * Math.sin(u.z * 9)), 20, 10),
  eye: new THREE.SphereGeometry(1, 16, 10),
  gem: new THREE.OctahedronGeometry(1, 0),
}));

export const golem: CharacterDef = {
  id: 'golem',
  name: { de: 'Steinriese', en: 'Stone Giant' },
  tagline: { de: 'Langsam. Aber unaufhaltsam.', en: 'Slow. But unstoppable.' },
  footprint: 0.2,
  height: 0.8,
  locomotion: 'heavyWalk',
  voice: 'heavy',
  create({ color }) {
    const g = kit.acquire();
    const M = new Materials();
    const stone = M.phys({ color: '#8a8580', roughness: 0.92 });
    const stoneDark = M.phys({ color: '#5f5a56', roughness: 0.95 });
    const moss = M.fur('#5e8a35', 0.9);
    const eyeMat = M.phys({ color: '#ffb640', emissive: '#ff9a1a', emissiveIntensity: 2.2, roughness: 0.4 });
    const gemMat = M.phys({ color, emissive: color, emissiveIntensity: 1.1, roughness: 0.15, clearcoat: 1 });

    const { object, spin, rig } = skeleton();
    mesh(rig, g.hips, stoneDark, 0, 0.17, 0);
    const torso = node(rig, 0, 0.32, 0);
    mesh(torso, g.torso, stone, 0, 0.02, 0);
    mesh(torso, g.moss, moss, 0, 0.15, -0.01, 0.13, 0.06, 0.1);
    const gem = mesh(torso, g.gem, gemMat, 0, 0.03, 0.115, 0.03, 0.04, 0.02);

    const neck = node(torso, 0, 0.16, 0.03);
    mesh(neck, g.head, stone, 0, 0.04, 0);
    mesh(neck, g.moss, moss, -0.01, 0.095, -0.01, 0.06, 0.035, 0.055);
    const eyes: THREE.Mesh[] = [];
    for (const sx of [-1, 1]) eyes.push(mesh(neck, g.eye, eyeMat, sx * 0.03, 0.045, 0.062, 0.014, 0.012, 0.008));
    // heavy brow ridge over the lanterns
    mesh(neck, g.shoulder, stoneDark, 0, 0.07, 0.045, 0.07, 0.016, 0.03);

    const arms: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      mesh(torso, g.shoulder, stoneDark, sx * 0.17, 0.1, 0);
      mesh(torso, g.moss, moss, sx * 0.17, 0.15, -0.005, 0.05, 0.025, 0.05);
      const arm = node(torso, sx * 0.19, 0.08, 0.01);
      mesh(arm, g.arm, stone, 0, -0.09, 0);
      mesh(arm, g.fist, stoneDark, 0, -0.2, 0.01);
      arms.push(arm);
    }
    const feet: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const foot = node(rig, sx * 0.075, 0.05, 0);
      mesh(foot, g.leg, stoneDark, 0, 0, 0.01);
      feet.push(foot);
    }

    const mo = new Motion();
    const seed = Math.random() * 10;
    let look = 0;

    return finish(object, M, kit.release, (dt, s) => {
      mo.update(dt, s);
      const rm = s.reducedMotion ? 0.3 : 1;
      const t = s.time + seed;
      const mv = mo.move;
      const c = s.stepPhase * TAU;

      let spinY = 0, rigY = 0, rigRX = 0, rigRZ = 0, sY = 1;
      let hRX = 0, hRY = 0, tRX = 0;
      let aL = 0, aR = 0, aLZ = 0, aRZ = 0;
      let fL = 0, fR = 0;
      let lid = 0;
      let glow = 1;

      // idle: slow heave of the chest, the crystal pulses, a heavy look around
      const breath = Math.sin(t * 1.1) * 0.008 * rm;
      glow += Math.sin(t * 2.2) * 0.25;
      look = damp(look, Math.sin(t * 0.27) * 0.3 * rm, 1.5, dt);
      hRY += look * (1 - mv);
      const st = pulse(t, 8.5, 1.6, 1.3); // rolls its shoulders now and then
      if (st >= 0) {
        const b = bump(st, 0, 1);
        aLZ -= b * 0.25 * rm;
        aRZ += b * 0.25 * rm;
        rigY += b * 0.008 * rm;
      }

      // heavy plod: big side rock, fists swing like pendulums
      const sw = Math.sin(c);
      rigRZ += sw * 0.09 * mv * rm;
      rigY += Math.abs(sw) * 0.012 * mv * rm;
      tRX += 0.08 * mv;
      fL += Math.max(0, sw) * mv;
      fR += Math.max(0, -sw) * mv;
      aL -= sw * 0.4 * mv * rm;
      aR += sw * 0.4 * mv * rm;
      rigRZ -= mo.turn * 0.02;
      fL += s.airborne * 0.5;
      fR += s.airborne * 0.5;
      sY -= 0.06 * mo.squash * rm;

      const r = s.reaction;
      if (r) {
        const k = r.t;
        switch (r.kind) {
          case 'celebrate': {
            // pounds its chest twice, the crystal flares
            const up = env(k, 0, 0.15, 0.8, 1);
            const beat = Math.max(bump(k, 0.2, 0.38), bump(k, 0.45, 0.63));
            aL -= up * 1.4;
            aR -= up * 1.4;
            aLZ += up * 0.6 + beat * 0.3;
            aRZ -= up * 0.6 + beat * 0.3;
            glow += beat * 2;
            hRX -= up * 0.2;
            break;
          }
          case 'disappointed': {
            const d = env(k, 0, 0.3, 0.8, 1);
            tRX += d * 0.25;
            hRX += d * 0.3;
            glow -= d * 0.7;
            lid = Math.max(lid, d * 0.5);
            break;
          }
          case 'excited': {
            const d = env(k, 0, 0.1, 0.8, 1);
            rigY += Math.abs(Math.sin(k * TAU * 3)) * 0.03 * d * rm;
            aL -= d * 2.2 + Math.sin(k * TAU * 3) * 0.3 * d;
            aR -= d * 2.2 - Math.sin(k * TAU * 3) * 0.3 * d;
            glow += d;
            break;
          }
          case 'jailIn': {
            // sits like a boulder: crouches, arms fold, the lanterns dim
            const d = env(k, 0, 0.35, 0.85, 1);
            sY -= d * 0.08;
            lid = Math.max(lid, d * 0.85);
            glow -= d * 0.6;
            aL -= d * 0.8;
            aR -= d * 0.8;
            aLZ += d * 0.6;
            aRZ -= d * 0.6;
            break;
          }
          case 'jailOut': {
            const b = bump(k, 0, 0.55);
            sY += b * 0.06 * rm;
            aL -= b * 2.6;
            aR -= b * 2.6;
            rigRZ += Math.sin(k * TAU * 5) * 0.05 * bump(k, 0.5, 1) * rm;
            glow += b;
            break;
          }
          case 'bankrupt': {
            // crumbles forward, the crystal goes dark
            const d = env(k, 0.05, 0.35, 0.85, 1);
            tRX += d * 0.35;
            sY -= d * 0.1;
            hRX += d * 0.35;
            glow -= d;
            lid = Math.max(lid, d * 0.7);
            rigRZ += Math.sin(k * TAU * 9) * 0.02 * win(k, 0.05, 0.3) * (1 - win(k, 0.3, 0.4)) * rm;
            break;
          }
          case 'victory': {
            const d = env(k, 0, 0.1, 0.85, 1);
            spinY += smooth(win(k, 0.12, 0.65)) * TAU;
            aL -= d * 2.8;
            aR -= d * 2.8;
            rigY += Math.abs(Math.sin(k * TAU * 2)) * 0.03 * d * rm;
            glow += d * 1.5;
            break;
          }
        }
      }

      lid = Math.max(lid, blink(t, seed, 0.2));
      spin.rotation.y = spinY;
      rig.position.y = rigY;
      rig.rotation.set(rigRX, 0, rigRZ);
      rig.scale.set(1, sY, 1);
      torso.rotation.x = tRX;
      torso.scale.set(1 + breath, 1 + breath * 0.5, 1 + breath);
      neck.rotation.set(hRX, hRY, 0);
      for (const e of eyes) e.scale.y = 0.012 * Math.max(0.1, 1 - lid);
      eyeMat.emissiveIntensity = 2.2 * Math.max(0.25, 1 - lid * 0.6);
      gemMat.emissiveIntensity = 1.1 * Math.max(0.05, glow);
      gem.rotation.y = t * 0.6;
      arms[0].rotation.set(aL, 0, -0.08 + aLZ);
      arms[1].rotation.set(aR, 0, 0.08 + aRZ);
      feet[0].position.y = 0.05 + fL * 0.035;
      feet[1].position.y = 0.05 + fR * 0.035;
      feet[0].rotation.x = -fL * 0.35;
      feet[1].rotation.x = -fR * 0.35;
    });
  },
};
