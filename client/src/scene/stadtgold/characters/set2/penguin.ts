// 14 · Penguin — small, round, a knitted beanie in the seat colour. Waddles; belly-slides when happy.
import * as THREE from 'three';
import type { CharacterDef } from '../types';
import {
  Materials, Motion, TAU, blink, bump, env, extrude, finish, geometryKit, lathe, mesh, node, pulse, skeleton, smooth, sphere, torus,
  win,
} from './lib';

const flipperShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.02, 0);
  s.quadraticCurveTo(0, 0.014, 0.022, 0);
  s.quadraticCurveTo(0.03, -0.07, 0.008, -0.145);
  s.quadraticCurveTo(0, -0.155, -0.008, -0.14);
  s.quadraticCurveTo(-0.026, -0.07, -0.02, 0);
  return s;
})();

const kit = geometryKit(() => {
  const flipper = extrude(flipperShape, 0.006, 0.004, 12);
  flipper.computeBoundingBox();
  flipper.translate(0, -flipper.boundingBox!.max.y + 0.004, 0); // pivot at the shoulder
  flipper.rotateY(Math.PI / 2); // flat side faces out
  return {
    body: lathe([[0, 0.04], [0.1, 0.045], [0.145, 0.1], [0.16, 0.2], [0.15, 0.3], [0.125, 0.39], [0.09, 0.45], [0, 0.48]], 34, 40),
    ball: sphere(1, 28, 18),
    beak: lathe([[0, 0], [0.024, 0.005], [0.02, 0.025], [0, 0.046]], 16, 12).rotateX(Math.PI / 2),
    flipper,
    hat: lathe([[0.114, 0], [0.115, 0.015], [0.106, 0.045], [0.088, 0.07], [0.06, 0.088], [0, 0.1]], 30, 24),
    cuff: torus(0.113, 0.017, 10, 36),
  };
});

const SCALE = 1.08;

export const penguin: CharacterDef = {
  id: 'penguin',
  name: { de: 'Pinguin', en: 'Penguin' },
  tagline: { de: 'Rutscht gern auf dem Bauch zum Ziel.', en: 'Prefers to belly-slide to the finish.' },
  footprint: 0.18,
  height: 0.79,
  locomotion: 'waddle',
  voice: 'squeak',
  create({ color }) {
    const g = kit.acquire();
    const M = new Materials();
    const black = M.vinyl('#1c212d', 0.4, 0.45);
    const white = M.vinyl('#f5f3ee', 0.45, 0.35);
    const orange = M.vinyl('#f08a24', 0.38, 0.5);
    const eyeMat = M.gloss('#0b0c10', 0.1);
    const knit = M.cloth(color, 0.9);
    const pom = M.fur('#f4f0e8', 0.9);

    const { object, spin, rig } = skeleton();
    spin.scale.setScalar(SCALE);
    const body = mesh(rig, g.body, black, 0, 0, 0, 1, 1, 0.92);
    mesh(rig, g.ball, white, 0, 0.22, 0.096, 0.115, 0.17, 0.06);
    const tail = mesh(rig, g.ball, black, 0, 0.06, -0.135, 0.05, 0.018, 0.05);
    tail.rotation.x = 0.5;

    const neck = node(rig, 0, 0.44, 0);
    const head = node(neck, 0, 0.1, 0);
    mesh(head, g.ball, black, 0, 0, 0, 0.115, 0.109, 0.109);
    mesh(head, g.ball, white, 0, -0.02, 0.065, 0.08, 0.07, 0.06);
    const eyes: THREE.Mesh[] = [];
    for (const sx of [-1, 1]) {
      const e = mesh(head, g.ball, eyeMat, sx * 0.035, 0.005, 0.112, 0.015, 0.02, 0.01);
      e.rotation.y = sx * 0.3;
      eyes.push(e);
    }
    mesh(head, g.beak, orange, 0, -0.025, 0.116, 1, 0.7, 1);
    const hat = node(head, 0, 0.035, 0);
    hat.rotation.x = -0.12;
    mesh(hat, g.hat, knit);
    const cuff = mesh(hat, g.cuff, knit);
    cuff.rotation.x = Math.PI / 2;
    const pompom = node(hat, 0, 0.122, 0);
    mesh(pompom, g.ball, pom, 0, 0, 0, 0.03);

    const flippers: THREE.Group[] = [];
    const feet: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const f = node(rig, sx * 0.138, 0.35, 0);
      mesh(f, g.flipper, black);
      flippers.push(f);
      const foot = node(rig, sx * 0.06, 0.02, 0.03);
      mesh(foot, g.ball, orange, 0, -0.004, 0.04, 0.045, 0.018, 0.065);
      foot.rotation.y = sx * 0.25;
      feet.push(foot);
    }

    const mo = new Motion();
    const seed = Math.random() * 10;
    let pomY = 0, pomV = 0, lastRigY = 0;

    return finish(object, M, kit.release, (dt, s) => {
      mo.update(dt, s);
      const rm = s.reducedMotion ? 0.3 : 1;
      const t = s.time + seed;
      const mv = mo.move;
      const cyc = s.stepPhase * TAU * 2; // two waddle steps per space

      let spinY = 0, rigX = 0, rigY = 0, rigZ = 0, rigRX = 0, rigRY = 0, rigRZ = 0, sY = 1, sXZ = 1;
      let hRX = 0, hRY = 0, hRZ = 0;
      let fZ = 0.12, fX = 0, flap = 0;
      let ftL = 0, ftR = 0, ftX = 0;
      let lid = 0;

      // idle: breathing, a look around, flipper fidget, a tiny tap-dance shuffle when it's their turn
      const breath = Math.sin(t * 2) * 0.012 * rm;
      hRY += Math.sin(t * 0.45) * 0.2 * rm;
      hRZ += Math.sin(t * 0.7) * 0.06 * rm;
      const fid = pulse(t, 5.5, 0.6, 1);
      if (fid >= 0) flap += Math.sin(fid * TAU * 2) * 0.3 * (1 - fid) * rm;
      if (s.active && !s.moving && !s.reaction) {
        const tap = pulse(t, 4, 0.8, 2);
        if (tap >= 0) {
          const w = Math.sin(tap * TAU * 2) * bump(tap, 0, 1);
          rigRZ += w * 0.07 * rm;
          ftL += Math.max(0, w) * 0.6;
          ftR += Math.max(0, -w) * 0.6;
        }
      }

      // waddle: side rock, lift the unweighted foot, flippers out for balance
      const sw = Math.sin(cyc * 0.5);
      rigRZ += sw * 0.14 * mv * rm;
      rigRY += sw * 0.1 * mv * rm;
      rigY += Math.abs(Math.cos(cyc * 0.5)) * 0.012 * mv * rm;
      ftL += Math.max(0, -sw) * mv;
      ftR += Math.max(0, sw) * mv;
      fZ += 0.35 * mv;
      flap += sw * 0.2 * mv * rm;
      hRZ -= sw * 0.1 * mv * rm;
      rigRZ -= mo.turn * 0.04;
      fZ += s.airborne * 0.6;
      flap += Math.sin(t * 22) * s.airborne * 0.25 * rm;
      const sq = mo.squash * rm;
      sY -= 0.07 * sq;
      sXZ += 0.04 * sq;

      // belly slide pose helper (0..1): lies forward on the white belly, flippers back, feet up
      let slide = 0;
      let slideZ = 0;
      const r = s.reaction;
      if (r) {
        const k = r.t;
        switch (r.kind) {
          case 'celebrate': {
            slide = env(k, 0.05, 0.25, 0.72, 0.92);
            slideZ = -0.18 + smooth(win(k, 0.2, 0.75)) * 0.28;
            flap += bump(k, 0.8, 1) * Math.sin(k * TAU * 8) * 0.5;
            lid = Math.max(lid, bump(k, 0.2, 0.75) * 0.7);
            break;
          }
          case 'disappointed': {
            const d = env(k, 0, 0.3, 0.8, 1);
            fZ -= d * 0.1;
            hRX += d * 0.4;
            rigRZ += Math.sin(k * TAU * 1.5) * 0.06 * d;
            sY -= d * 0.04;
            lid = Math.max(lid, d * 0.5);
            break;
          }
          case 'excited': {
            const d = env(k, 0, 0.1, 0.85, 1);
            fZ += d * 0.7;
            flap += Math.sin(k * TAU * 7) * 0.5 * d;
            rigY += Math.abs(Math.sin(k * TAU * 3)) * 0.035 * d * rm;
            hRX -= d * 0.15;
            break;
          }
          case 'jailIn': {
            // plops back onto its bottom, feet up
            const d = env(k, 0, 0.25, 0.8, 1);
            rigRX -= d * 0.4 * (s.reducedMotion ? 0.4 : 1);
            rigZ += d * 0.02;
            ftX -= d * 0.8;
            fZ += d * 0.5;
            hRX += d * 0.2;
            lid = Math.max(lid, d * 0.4);
            break;
          }
          case 'jailOut': {
            const sh = bump(k, 0, 0.6);
            rigRZ += Math.sin(k * TAU * 6) * 0.1 * sh * rm;
            flap += Math.sin(k * TAU * 6 + 1) * 0.5 * sh;
            fZ += sh * 0.5;
            rigY += bump(k, 0.6, 0.9) * 0.05 * rm;
            break;
          }
          case 'bankrupt': {
            // slowly tips over sideways, lies there a moment, rights itself with a wobble
            const over = smooth(win(k, 0.08, 0.4));
            const up = smooth(win(k, 0.72, 0.9));
            const d = over * (1 - up) * (s.reducedMotion ? 0.35 : 1);
            rigRZ += d * 1.35 + Math.sin(win(k, 0.4, 0.55) * Math.PI) * 0.06 * (1 - up);
            rigX += d * 0.2;
            rigY += d * 0.12;
            fZ -= d * 0.1;
            lid = Math.max(lid, d * 0.9);
            rigRZ += Math.sin(win(k, 0.88, 1) * TAU * 1.5) * 0.12 * (1 - win(k, 0.88, 1)) * rm;
            break;
          }
          case 'victory': {
            slide = env(k, 0.04, 0.18, 0.62, 0.78);
            slideZ = -0.12 + Math.sin(win(k, 0.15, 0.65) * Math.PI) * 0.12;
            spinY += smooth(win(k, 0.15, 0.65)) * TAU;
            const after = env(k, 0.72, 0.8, 0.95, 1);
            fZ += after * 1.1;
            flap += Math.sin(k * TAU * 9) * 0.5 * after;
            rigY += Math.abs(Math.sin(k * TAU * 4)) * 0.04 * after * rm;
            lid = Math.max(lid, after * 0.6);
            break;
          }
        }
      }
      if (slide > 0) {
        const sl = slide * (s.reducedMotion ? 0.3 : 1);
        rigRX += sl * 1.38;
        rigY += sl * 0.14;
        rigZ += sl * slideZ - sl * 0.2;
        fZ = fZ * (1 - sl) + sl * 0.15;
        fX += sl * 1.2;
        ftX += sl * 1.4;
        hRX -= sl * 0.9;
      }

      lid = Math.max(lid, blink(t, seed));
      spin.rotation.y = spinY;
      rig.position.set(rigX, rigY, rigZ);
      rig.rotation.set(rigRX, rigRY, rigRZ);
      rig.scale.set(sXZ, sY, sXZ);
      body.scale.set(1 + breath, 1 + breath * 0.5, 0.92 * (1 + breath));
      neck.rotation.set(hRX, hRY, hRZ);
      for (const e of eyes) e.scale.y = 0.02 * Math.max(0.1, 1 - lid);
      flippers[0].rotation.set(fX, 0, -(fZ + flap));
      flippers[1].rotation.set(fX, 0, fZ + flap);
      feet[0].position.y = 0.02 + ftL * 0.025;
      feet[1].position.y = 0.02 + ftR * 0.025;
      feet[0].rotation.x = -ftL * 0.3 + ftX;
      feet[1].rotation.x = -ftR * 0.3 + ftX;
      // pompom: a little spring that lags behind vertical motion
      const vy = dt > 0 ? (rigY - lastRigY) / dt : 0;
      lastRigY = rigY;
      const n = Math.ceil(dt / 0.01);
      const h = dt / Math.max(1, n);
      for (let i = 0; i < n; i++) {
        pomV += (-pomY * 260 - pomV * 14 - vy * 3 * rm) * h; // semi-implicit Euler, small steps
        pomY += pomV * h;
      }
      pomY = Math.max(-0.02, Math.min(0.02, pomY));
      pompom.position.y = 0.122 + pomY - mo.squash * 0.006 * rm;
    });
  },
};
