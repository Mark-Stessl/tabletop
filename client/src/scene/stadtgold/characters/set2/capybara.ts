// 9 · Capybara — round, unbothered, a little yuzu balanced on its head. Slow heavy walk.
import * as THREE from 'three';
import type { CharacterDef } from '../types';
import {
  Materials, Motion, TAU, blink, blob, bump, capsule, damp, easeOutBack, env, extrude, finish, geometryKit, lathe, mesh, node, pulse,
  skeleton, smooth, sphere, torus, win,
} from './lib';

const leafShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.022, 0.012, 0.04, 0);
  s.quadraticCurveTo(0.022, -0.012, 0, 0);
  return s;
})();

const kit = geometryKit(() => ({
  body: lathe([[0, 0.04], [0.11, 0.045], [0.155, 0.1], [0.168, 0.2], [0.16, 0.3], [0.14, 0.38], [0.11, 0.44], [0.075, 0.48], [0, 0.5]], 36, 40),
  // blocky, long head with a blunt square snout
  head: blob(0.1, 0.092, 0.14, 2.7, (v, u) => {
    v.x *= 1 - 0.1 * u.y - 0.06 * Math.max(0, u.z);
    v.y *= 1 - 0.08 * Math.max(0, u.z);
  }),
  ball: sphere(1, 24, 16),
  limb: capsule(1, 1, 6, 14),
  yuzu: blob(0.042, 0.038, 0.042, 2, (v, u) => v.multiplyScalar(1 + 0.012 * Math.sin(u.x * 23) * Math.sin(u.y * 19) * Math.sin(u.z * 17))),
  leaf: extrude(leafShape, 0.002, 0.0015, 10),
  stem: capsule(0.005, 0.012, 3, 6),
  scarf: torus(0.1, 0.024, 12, 40),
}));

export const capybara: CharacterDef = {
  id: 'capybara',
  name: { de: 'Capybara', en: 'Capybara' },
  tagline: { de: 'Bleibt ruhig. Immer.', en: 'Stays calm. Always.' },
  footprint: 0.17,
  height: 0.78,
  locomotion: 'heavyWalk',
  voice: 'tap',
  create({ color }) {
    const g = kit.acquire();
    const M = new Materials();
    const fur = M.fur('#8f603a');
    const furDark = M.fur('#6c4629');
    const furLight = M.fur('#b68859');
    const nose = M.gloss('#3a271b', 0.3);
    const eyeMat = M.gloss('#140d09', 0.12);
    const yuzuMat = M.vinyl('#f4a21c', 0.55, 0.5);
    const leafMat = M.vinyl('#4f8a2b', 0.5);
    const scarfMat = M.cloth(color);

    const { object, spin, rig } = skeleton();
    spin.scale.setScalar(1.06);
    const body = mesh(rig, g.body, fur, 0, 0, 0, 1, 1, 0.92);
    mesh(rig, g.ball, furLight, 0, 0.22, 0.1, 0.11, 0.15, 0.06);
    const scarf = mesh(rig, g.scarf, scarfMat, 0, 0.445, 0.008);
    scarf.rotation.x = Math.PI / 2 + 0.08;

    const neck = node(rig, 0, 0.44, 0.02);
    mesh(neck, g.head, fur, 0, 0.09, 0.035);
    mesh(neck, g.ball, nose, 0, 0.1, 0.172, 0.046, 0.028, 0.014);
    const eyes: THREE.Mesh[] = [];
    const ears: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      eyes.push(mesh(neck, g.ball, eyeMat, sx * 0.084, 0.13, 0.085, 0.017, 0.017, 0.014));
      const ear = node(neck, sx * 0.07, 0.172, -0.03);
      const e = mesh(ear, g.ball, furDark, 0, 0.018, 0, 0.028, 0.03, 0.013);
      e.rotation.z = -sx * 0.35;
      ears.push(ear);
    }
    const yuzu = node(neck, 0, 0.176, 0.01);
    const yuzuBody = node(yuzu, 0, 0.038, 0); // spins/rolls about its own centre
    mesh(yuzuBody, g.yuzu, yuzuMat);
    mesh(yuzuBody, g.stem, leafMat, 0, 0.042, 0);
    const leaf = mesh(yuzuBody, g.leaf, leafMat, 0.02, 0.043, 0.004);
    leaf.rotation.set(0.2, 0.4, 0.35);

    const arms: THREE.Group[] = [];
    const feet: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const arm = node(rig, sx * 0.138, 0.36, 0.035);
      mesh(arm, g.limb, fur, 0, -0.055, 0.01, 0.034, 0.05, 0.034);
      arms.push(arm);
      const foot = node(rig, sx * 0.075, 0.04, 0.03);
      const f = mesh(foot, g.limb, furDark, 0, 0, 0.035, 0.04, 0.045, 0.036);
      f.rotation.x = Math.PI / 2;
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

      let spinY = 0, rigY = 0, rigRX = 0, rigRZ = 0, sY = 1, sXZ = 1;
      let hRX = 0, hRY = 0, hRZ = 0;
      let aL = 0, aR = 0, aLZ = 0, aRZ = 0;
      let fL = 0, fR = 0;
      let earL = 0, earR = 0;
      let lid = 0.3; // capybaras look pleasantly sleepy
      let yx = 0, yy = 0, yFlip = 0, ySpin = 0, yRoll = 0, yTilt = 0, yS = 1;

      // idle: slow breathing, a contented sigh now and then, ear twitches, slow look-around
      const breath = Math.sin(t * 1.5) * 0.012 * rm;
      const sp = pulse(t, 9.5, 2.4);
      if (sp >= 0) {
        const sigh = bump(sp, 0, 1);
        rigY += sigh * 0.01 * rm;
        hRX -= sigh * 0.12 * rm;
        lid = Math.max(lid, sigh * 0.85);
      }
      const e1 = pulse(t, 4.3, 0.35, 0.7);
      if (e1 >= 0) earL += Math.sin(e1 * Math.PI * 3) * (1 - e1) * 0.5 * rm;
      const e2 = pulse(t, 5.9, 0.35, 2.2);
      if (e2 >= 0) earR -= Math.sin(e2 * Math.PI * 3) * (1 - e2) * 0.5 * rm;
      look = damp(look, (Math.sin(t * 0.31) * 0.25 + (s.active ? Math.sin(t * 0.83) * 0.12 : 0)) * rm, 2, dt);
      hRY += look * (1 - mv);

      // heavy walk: slow side rock, feet plod, arms swing a little, yuzu wobbles behind the beat
      const sw = Math.sin(c);
      rigRZ += sw * 0.07 * mv * rm;
      rigY += Math.abs(sw) * 0.014 * mv * rm;
      rigRX += 0.05 * mv;
      fL += Math.max(0, sw) * mv;
      fR += Math.max(0, -sw) * mv;
      aL += sw * 0.35 * mv * rm;
      aR -= sw * 0.35 * mv * rm;
      yTilt += Math.sin(c - 0.7) * 0.12 * mv * rm;
      rigRZ -= mo.turn * 0.025;
      // hops: a small stretch, feet dangle; landing: soft squash
      sY += 0.04 * s.airborne * rm;
      fL += s.airborne * 0.6;
      fR += s.airborne * 0.6;
      const sq = mo.squash * rm;
      sY -= 0.07 * sq;
      sXZ += 0.04 * sq;
      yy -= 0.01 * sq;

      const r = s.reaction;
      if (r) {
        const k = r.t;
        switch (r.kind) {
          case 'celebrate': {
            // the yuzu pops up, flips once and lands back; a happy little bounce
            const a = win(k, 0.08, 0.62);
            yy += Math.sin(a * Math.PI) * 0.16 * rm;
            yFlip += smooth(a) * TAU;
            rigY += (bump(k, 0, 0.22) * 0.035 + bump(k, 0.6, 0.78) * 0.015) * rm;
            const up = env(k, 0, 0.15, 0.75, 1);
            aL -= up * 2.1;
            aR -= up * 2.1;
            lid = Math.max(lid, up * 0.8);
            hRX -= up * 0.15;
            break;
          }
          case 'disappointed': {
            const d = env(k, 0, 0.3, 0.8, 1);
            sY -= d * 0.05;
            hRX += d * 0.35;
            earL -= d * 0.5;
            earR += d * 0.5;
            lid = Math.max(lid, 0.55 + d * 0.3);
            yTilt += d * 0.25;
            aL += d * 0.15;
            aR += d * 0.15;
            break;
          }
          case 'excited': {
            const d = env(k, 0, 0.1, 0.8, 1);
            spinY += Math.sin(k * TAU * 4) * 0.22 * d * rm;
            rigY += Math.abs(Math.sin(k * TAU * 3)) * 0.025 * d * rm;
            aL -= d * 1.3 + Math.sin(k * TAU * 4) * 0.4 * d;
            aR -= d * 1.3 - Math.sin(k * TAU * 4) * 0.4 * d;
            yy += Math.abs(Math.sin(k * TAU * 3 - 0.6)) * 0.03 * d * rm;
            lid = 0.05;
            break;
          }
          case 'jailIn': {
            // zen acceptance: settles down, eyes closed, paws folded
            const d = env(k, 0, 0.35, 0.85, 1);
            sY -= d * 0.07;
            sXZ += d * 0.03;
            lid = Math.max(lid, d);
            hRX -= d * 0.1;
            aL -= d * 0.9;
            aR -= d * 0.9;
            aLZ += d * 0.5;
            aRZ -= d * 0.5;
            break;
          }
          case 'jailOut': {
            const st = bump(k, 0, 0.55);
            sY += st * 0.08 * rm;
            aL -= st * 2.6;
            aR -= st * 2.6;
            lid = Math.max(lid, st * 0.9);
            const sh = bump(k, 0.5, 1);
            rigRZ += Math.sin(k * TAU * 6) * 0.06 * sh * rm;
            earL += Math.sin(k * TAU * 6) * 0.4 * sh;
            earR -= Math.sin(k * TAU * 6) * 0.4 * sh;
            break;
          }
          case 'bankrupt': {
            // the yuzu rolls off and away; a slow slump; the yuzu reappears at the end
            const d = env(k, 0.1, 0.35, 0.82, 1);
            rigRX += d * 0.22;
            sY -= d * 0.07;
            hRX += d * 0.4;
            lid = Math.max(lid, d * 0.8);
            earL -= d * 0.6;
            earR += d * 0.6;
            const a = win(k, 0.05, 0.5);
            if (k < 0.84) {
              yx = smooth(a) * 0.2;
              yy = a < 0.35 ? Math.sin((a / 0.35) * Math.PI * 0.5) * 0.03 : 0.03 - ((a - 0.35) / 0.65) * 0.6;
              yRoll = -a * 9;
              yS = 1 - win(k, 0.74, 0.84);
            } else yS = easeOutBack(win(k, 0.84, 1));
            break;
          }
          case 'victory': {
            const d = env(k, 0, 0.1, 0.85, 1);
            spinY += smooth(win(k, 0.12, 0.65)) * TAU;
            rigY += Math.abs(Math.sin(k * TAU * 2.5)) * 0.03 * d * rm;
            aL -= d * 2.4 + Math.sin(k * TAU * 3) * 0.3 * d;
            aR -= d * 2.4 - Math.sin(k * TAU * 3) * 0.3 * d;
            yy += Math.abs(Math.sin(k * TAU * 3)) * 0.06 * d * rm;
            ySpin += k * TAU * 2;
            lid = Math.max(lid, d * 0.75);
            break;
          }
        }
      }

      lid = Math.max(lid, blink(t, seed, 0.3));
      spin.rotation.y = spinY;
      rig.position.y = rigY;
      rig.rotation.set(rigRX, 0, rigRZ);
      rig.scale.set(sXZ, sY, sXZ);
      body.scale.set(1 + breath, 1 + breath * 0.5, 0.92 * (1 + breath));
      neck.position.y = 0.44 + breath * 0.3;
      neck.rotation.set(hRX, hRY, hRZ);
      for (const e of eyes) e.scale.y = 0.017 * Math.max(0.08, 1 - lid);
      ears[0].rotation.z = earL;
      ears[1].rotation.z = earR;
      arms[0].rotation.set(aL, 0, -0.15 + aLZ);
      arms[1].rotation.set(aR, 0, 0.15 + aRZ);
      feet[0].position.y = 0.04 + fL * 0.03;
      feet[1].position.y = 0.04 + fR * 0.03;
      feet[0].rotation.x = -fL * 0.4;
      feet[1].rotation.x = -fR * 0.4;
      // yuzu offsets are meant upright: undo the head/body tilt so a falling yuzu falls straight down
      const tilt = hRX + rigRX;
      yuzu.position.set(yx, 0.176 + yy * Math.cos(tilt), 0.01 - yy * Math.sin(tilt));
      yuzu.rotation.z = yTilt;
      yuzuBody.rotation.set(yFlip, ySpin, yRoll);
      yuzu.scale.setScalar(Math.max(0.0001, yS));
    });
  },
};
