// 12 · Fox — quick, clever, never still. Big white-tipped tail that swings with every turn.
import * as THREE from 'three';
import type { CharacterDef } from '../types';
import {
  Materials, Motion, TAU, bend, blink, blob, bump, capsule, colorBy, colorByY, damp, env, finish, geometryKit, lathe, mesh, node, pulse,
  skeleton, smooth, sphere, torus, win,
} from './lib';

const ORANGE = new THREE.Color('#e0702a');
const CREAM = new THREE.Color('#f6efe4');
const DARK = new THREE.Color('#33241d');
const ss = THREE.MathUtils.smoothstep;

const kit = geometryKit(() => {
  const head = blob(0.105, 0.095, 0.095, 2, (v, u) => {
    v.x *= 1 + 0.28 * Math.max(0, -u.y + 0.15) * u.x * u.x; // cheek ruff
  });
  colorBy(head, (x, y, z, c) => {
    // white cheeks and jaw rising toward the sides, orange crown and back
    const w = ss(-y + 0.03 * Math.abs(x) / 0.1 - 0.005, -0.012, 0.012) * ss(z, -0.04, 0.0);
    c.copy(ORANGE).lerp(CREAM, w);
  });
  const snout = lathe([[0, 0], [0.045, 0.012], [0.04, 0.05], [0.022, 0.085], [0, 0.095]], 24, 24);
  colorBy(snout, (_x, _y, z, c) => c.copy(ORANGE).lerp(CREAM, ss(z, -0.012, 0.004))); // local +z faces down once turned
  snout.rotateX(Math.PI / 2);
  const ear = lathe([[0, 0], [0.042, 0.006], [0.036, 0.05], [0.013, 0.088], [0, 0.1]], 18, 20);
  colorByY(ear, (y, c) => c.copy(ORANGE).lerp(DARK, ss(y, 0.062, 0.078)));
  const arm = capsule(1, 1, 6, 12);
  colorByY(arm, (y, c) => c.copy(ORANGE).lerp(DARK, ss(-y, 0.25, 0.4)));
  const tail = lathe([[0, 0], [0.03, 0.01], [0.058, 0.055], [0.072, 0.12], [0.068, 0.185], [0.048, 0.24], [0.02, 0.275], [0, 0.285]], 26, 48);
  colorByY(tail, (y, c) => c.copy(ORANGE).lerp(CREAM, ss(y, 0.2, 0.225)));
  bend(tail, 3.5);
  return {
    body: lathe([[0, 0.13], [0.085, 0.135], [0.105, 0.19], [0.105, 0.28], [0.088, 0.35], [0.055, 0.4], [0, 0.41]], 30, 32),
    ball: sphere(1, 24, 16),
    limb: capsule(1, 1, 6, 12),
    head,
    snout,
    ear,
    arm,
    tail,
    scarf: torus(0.062, 0.019, 10, 32),
  };
});

export const fox: CharacterDef = {
  id: 'fox',
  name: { de: 'Fuchs', en: 'Fox' },
  tagline: { de: 'Immer einen Schritt voraus.', en: 'Always one step ahead.' },
  footprint: 0.18,
  height: 0.78,
  locomotion: 'walk',
  voice: 'tap',
  create({ color }) {
    const g = kit.acquire();
    const M = new Materials();
    const painted = M.fur('#ffffff', 0.72);
    painted.vertexColors = true;
    const orange = M.fur(ORANGE, 0.72);
    const cream = M.fur(CREAM, 0.75);
    const dark = M.fur(DARK, 0.8);
    const gloss = M.gloss('#120d0b', 0.12);
    const scarfMat = M.cloth(color);

    const { object, spin, rig } = skeleton();
    spin.scale.setScalar(1.15);
    const legs: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const leg = node(rig, sx * 0.05, 0.16, 0);
      mesh(leg, g.limb, dark, 0, -0.075, 0, 0.03, 0.09, 0.03);
      mesh(leg, g.ball, dark, 0, -0.14, 0.02, 0.034, 0.022, 0.05);
      legs.push(leg);
    }
    const body = mesh(rig, g.body, orange, 0, 0, 0, 1, 1, 0.9);
    mesh(rig, g.ball, cream, 0, 0.31, 0.073, 0.06, 0.085, 0.035);
    const scarf = mesh(rig, g.scarf, scarfMat, 0, 0.392, 0.004);
    scarf.rotation.x = Math.PI / 2 + 0.12;
    const arms: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const arm = node(rig, sx * 0.098, 0.37, 0);
      mesh(arm, g.arm, painted, 0, -0.065, 0, 0.026, 0.045, 0.026);
      arms.push(arm);
    }

    const neck = node(rig, 0, 0.4, 0.01);
    const head = node(neck, 0, 0.1, 0);
    mesh(head, g.head, painted);
    mesh(head, g.snout, painted, 0, -0.025, 0.062);
    mesh(head, g.ball, gloss, 0, -0.022, 0.157, 0.017, 0.014, 0.013);
    const eyes: THREE.Mesh[] = [];
    const ears: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const e = mesh(head, g.ball, gloss, sx * 0.043, 0.014, 0.083, 0.016, 0.021, 0.01);
      e.rotation.set(0, sx * 0.4, -sx * 0.4);
      eyes.push(e);
      const ear = node(head, sx * 0.058, 0.068, -0.012);
      ear.rotation.z = -sx * 0.28;
      const outer = mesh(ear, g.ear, painted, 0, 0, 0, 1, 1, 0.45);
      outer.rotation.x = -0.1;
      const inner = mesh(ear, g.ear, cream, 0, 0.006, 0.009, 0.62, 0.78, 0.3);
      inner.rotation.x = -0.1;
      ears.push(ear);
    }
    const tail = node(rig, 0, 0.17, -0.072);
    tail.rotation.order = 'YXZ'; // swing about the vertical, after tilting back
    mesh(tail, g.tail, painted);

    const mo = new Motion();
    const seed = Math.random() * 10;
    let tailSwing = 0;

    return finish(object, M, kit.release, (dt, s) => {
      mo.update(dt, s);
      const rm = s.reducedMotion ? 0.3 : 1;
      const t = s.time + seed;
      const mv = mo.move;
      const cyc = s.stepPhase * TAU;

      let spinY = 0, rigY = 0, rigRX = 0, rigRZ = 0, sY = 1, sXZ = 1;
      let hRX = 0, hRY = 0, hRZ = 0;
      let aLX = 0, aRX = 0, aZ = 0, lgL = 0, lgR = 0;
      let earX = 0, earZ = 0, lid = 0;
      let tX = -1.1, tY = 0, tZ = 0, tailTarget = 0;

      // idle: restless weight shift, tail swish, ear flicks, curious head tilts
      const breath = Math.sin(t * 2.3) * 0.011 * rm;
      const lively = s.active ? 1.5 : 1;
      rigRZ += Math.sin(t * 1.3) * 0.025 * rm;
      tailTarget += Math.sin(t * 1.7 * lively) * 0.35 * rm;
      tZ += Math.sin(t * 1.7 * lively - 1) * 0.12 * rm;
      const ef = pulse(t, 3.9, 0.3, 0.5);
      if (ef >= 0) earZ += Math.sin(ef * Math.PI * 2) * 0.25 * rm;
      const ht = pulse(t, 6.3, 1.6, 2);
      if (ht >= 0) {
        hRZ += bump(ht, 0, 1) * 0.28 * rm;
        hRY += bump(ht, 0, 1) * 0.2 * rm;
      }
      hRY += Math.sin(t * 0.5) * 0.12 * rm;
      if (s.active && !s.moving && !s.reaction) {
        const tip = pulse(t, 4.4, 0.5, 1);
        if (tip >= 0) rigY += bump(tip, 0, 1) * 0.02 * rm;
      }

      // energetic trot; the tail streams behind and swings out of turns
      const sw = Math.sin(cyc);
      lgL += sw * 0.6 * mv * rm;
      lgR -= sw * 0.6 * mv * rm;
      aLX -= sw * 0.55 * mv * rm;
      aRX += sw * 0.55 * mv * rm;
      rigY += Math.abs(Math.cos(cyc)) * 0.022 * mv * rm;
      rigRX += 0.1 * mv;
      hRX -= 0.08 * mv;
      tX -= 0.35 * mv;
      tailTarget += sw * 0.3 * mv * rm - mo.turn * 0.32;
      rigRZ -= mo.turn * 0.04;
      earX -= 0.25 * mv;
      lgL -= s.airborne * 0.6;
      lgR += s.airborne * 0.4;
      tX -= s.airborne * 0.3;
      const sq = mo.squash * rm;
      sY -= 0.07 * sq;
      sXZ += 0.04 * sq;

      const r = s.reaction;
      if (r) {
        const k = r.t;
        switch (r.kind) {
          case 'celebrate': {
            // a quick jump-spin, the tail sweeping round behind
            const h = bump(k, 0.08, 0.62);
            rigY += h * 0.1 * rm;
            spinY += smooth(win(k, 0.1, 0.6)) * TAU;
            tailTarget += Math.sin(win(k, 0.1, 0.75) * Math.PI) * 0.9;
            aLX -= h * 2.4;
            aRX -= h * 2.4;
            sY += h * 0.05 * rm - bump(k, 0.6, 0.75) * 0.06 * rm;
            lid = Math.max(lid, bump(k, 0.6, 1) * 0.6);
            break;
          }
          case 'disappointed': {
            const d = env(k, 0, 0.25, 0.8, 1);
            earX -= d * 0.9;
            tX -= d * 0.75;
            hRX += d * 0.32;
            sY -= d * 0.035;
            lid = Math.max(lid, d * 0.5);
            aZ -= d * 0.05;
            break;
          }
          case 'excited': {
            const d = env(k, 0, 0.1, 0.8, 1);
            tailTarget += Math.sin(k * TAU * 6) * 0.55 * d;
            rigY += Math.abs(Math.sin(k * TAU * 3.5)) * 0.03 * d * rm;
            earX += d * 0.2;
            aLX -= d * 1.0;
            aRX -= d * 1.0;
            hRZ += Math.sin(k * TAU * 2) * 0.15 * d;
            break;
          }
          case 'jailIn': {
            // sits small and wraps the tail around itself
            const d = env(k, 0, 0.35, 0.85, 1);
            sY -= d * 0.08;
            sXZ += d * 0.02;
            tailTarget += d * 2.2;
            tX -= d * 0.55;
            earX -= d * 0.8;
            hRX += d * 0.2;
            lid = Math.max(lid, d * 0.55);
            break;
          }
          case 'jailOut': {
            // shakes it off and gives a sly little hop
            const sh = bump(k, 0, 0.55);
            rigRZ += Math.sin(k * TAU * 7) * 0.12 * sh * rm;
            earZ += Math.sin(k * TAU * 7 + 1) * 0.4 * sh;
            tailTarget += Math.sin(k * TAU * 7 + 2) * 0.5 * sh;
            rigY += bump(k, 0.6, 0.9) * 0.05 * rm;
            hRZ += bump(k, 0.55, 1) * 0.2;
            break;
          }
          case 'bankrupt': {
            const d = env(k, 0.05, 0.35, 0.82, 1);
            sY -= d * 0.1;
            sXZ += d * 0.03;
            hRX += d * 0.45;
            hRY += Math.sin(k * TAU * 1.5) * 0.18 * d;
            earX -= d * 1.0;
            earZ -= d * 0.35;
            tX -= d * 0.9;
            tailTarget *= 1 - d;
            aZ -= d * 0.1;
            lid = Math.max(lid, d * 0.75);
            break;
          }
          case 'victory': {
            // mouse-pounce: crouch, arc up and dive, then a proud pose with the tail high
            const crouch = bump(k, 0, 0.22);
            sY -= crouch * 0.1 * rm;
            const a = win(k, 0.18, 0.55);
            rigY += Math.sin(a * Math.PI) * 0.14 * rm;
            rigRX += (a > 0 && a < 1 ? -0.45 + a * 0.9 : 0) * rm;
            aLX -= Math.sin(a * Math.PI) * 2.0;
            aRX -= Math.sin(a * Math.PI) * 2.0;
            const proud = env(k, 0.6, 0.7, 0.92, 1);
            aLX -= proud * 2.6;
            aRX -= proud * 0.4;
            hRX -= proud * 0.2;
            tX += proud * 0.5;
            tailTarget += Math.sin(k * TAU * 5) * 0.45 * proud;
            earX += proud * 0.2;
            break;
          }
        }
      }

      tailSwing = damp(tailSwing, tailTarget, 9, dt);
      tY += tailSwing;
      lid = Math.max(lid, blink(t, seed));

      spin.rotation.y = spinY;
      rig.position.y = rigY;
      rig.rotation.set(rigRX, 0, rigRZ);
      rig.scale.set(sXZ, sY, sXZ);
      body.scale.set(1 + breath, 1 + breath * 0.5, 0.9 * (1 + breath));
      neck.rotation.set(hRX, hRY, hRZ);
      for (let i = 0; i < 2; i++) {
        const sx = i === 0 ? -1 : 1;
        eyes[i].scale.y = 0.021 * Math.max(0.1, 1 - lid);
        ears[i].rotation.set(earX, 0, -sx * 0.28 + (i === 0 ? earZ : -earZ));
        legs[i].rotation.x = -(i === 0 ? lgL : lgR);
      }
      arms[0].rotation.set(aRX, 0, -0.12 - aZ);
      arms[1].rotation.set(aLX, 0, 0.12 + aZ);
      tail.rotation.set(tX, tY, tZ);
    });
  },
};
