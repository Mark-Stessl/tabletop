// 10 · Raccoon — a small tycoon in a tailored suit (seat-colour tie), briefcase in hand. Confident strut.
import * as THREE from 'three';
import type { CharacterDef } from '../types';
import {
  Materials, Motion, TAU, blink, bump, capsule, colorByY, damp, easeOutBack, env, extrude, finish, geometryKit, lathe, mesh, node, pulse,
  roundedBox, skeleton, smooth, sphere, sphereCap, torus, win, bend,
} from './lib';

const tieShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.011, 0);
  s.lineTo(0.011, 0);
  s.lineTo(0.007, -0.016);
  s.lineTo(0.016, -0.082);
  s.lineTo(0, -0.098);
  s.lineTo(-0.016, -0.082);
  s.lineTo(-0.007, -0.016);
  s.closePath();
  return s;
})();

const RING_DARK = new THREE.Color('#2a2622');
const RING_LIGHT = new THREE.Color('#9a958e');

const kit = geometryKit(() => {
  const tie = extrude(tieShape, 0.004, 0.0018, 4);
  tie.computeBoundingBox();
  tie.translate(0, -tie.boundingBox!.max.y, 0); // pivot at the knot
  const tail = lathe([[0, 0], [0.028, 0.008], [0.043, 0.05], [0.048, 0.11], [0.043, 0.165], [0.028, 0.198], [0, 0.212]], 24, 48);
  colorByY(tail, (y, c) => {
    // soft-edged rings, dark tip
    const band = Math.sin((y / 0.044) * Math.PI);
    const k = y > 0.17 ? 1 : THREE.MathUtils.smoothstep(band, -0.25, 0.25);
    c.copy(RING_LIGHT).lerp(RING_DARK, k);
  });
  bend(tail, 4);
  return {
    torso: lathe([[0, 0.13], [0.095, 0.135], [0.12, 0.18], [0.13, 0.26], [0.125, 0.34], [0.1, 0.4], [0.06, 0.44], [0, 0.45]], 32, 36),
    ball: sphere(1, 28, 18),
    limb: capsule(1, 1, 6, 14),
    mask: sphereCap(1, Math.PI / 2, 2.3, Math.PI * 0.36, Math.PI * 0.17, 28, 6),
    tie,
    tail,
    case: roundedBox(0.1, 0.075, 0.03, 0.009),
    handle: torus(0.015, 0.0042, 8, 16, Math.PI),
    coin: new THREE.CylinderGeometry(0.022, 0.022, 0.005, 24),
  };
});

export const raccoon: CharacterDef = {
  id: 'raccoon',
  name: { de: 'Waschbär', en: 'Raccoon' },
  tagline: { de: 'Geschäft ist Geschäft.', en: 'Business is business.' },
  footprint: 0.18,
  height: 0.8,
  locomotion: 'walk',
  voice: 'tap',
  create({ color }) {
    const g = kit.acquire();
    const M = new Materials();
    const fur = M.fur('#8e8b86');
    const furDark = M.fur('#3b3733');
    const furWhite = M.fur('#eeebe6');
    const maskMat = M.fur('#24211f', 0.7);
    const suit = M.cloth('#2c3446', 0.7);
    const shirt = M.cloth('#f4f2ee', 0.75);
    const tieMat = M.phys({ color, roughness: 0.4, sheen: 0.5, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.4) });
    const shoe = M.gloss('#18120e', 0.25);
    const nose = M.gloss('#141210', 0.2);
    const eyeW = M.gloss('#f7f5f0', 0.25);
    const pupil = M.gloss('#0c0a09', 0.1);
    const leather = M.vinyl('#6b3f22', 0.5, 0.6);
    const brass = M.metal('#d8b25a', 0.32);
    const tailMat = M.fur('#ffffff');
    tailMat.vertexColors = true;
    const gold = M.metal('#f0c64a', 0.22);

    const { object, spin, rig } = skeleton();
    spin.scale.setScalar(1.12);

    const legs: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const leg = node(rig, sx * 0.055, 0.17, 0);
      mesh(leg, g.limb, suit, 0, -0.07, 0, 0.038, 0.08, 0.038);
      mesh(leg, g.ball, shoe, 0, -0.146, 0.022, 0.04, 0.025, 0.062);
      legs.push(leg);
    }
    const torso = mesh(rig, g.torso, suit, 0, 0, 0, 1, 1, 0.85);
    mesh(rig, g.ball, shirt, 0, 0.39, 0.083, 0.045, 0.06, 0.025);
    const tie = node(rig, 0, 0.428, 0.09);
    tie.rotation.x = -0.26;
    mesh(tie, g.tie, tieMat);

    const arms: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const arm = node(rig, sx * 0.125, 0.39, 0);
      mesh(arm, g.limb, suit, 0, -0.075, 0, 0.03, 0.1, 0.03);
      mesh(arm, g.ball, furDark, 0, -0.15, 0.004, 0.028, 0.028, 0.028);
      arms.push(arm);
    }
    // right hand (−x) carries the briefcase, left hand (+x) flicks the coin
    const bag = node(arms[0], 0, -0.168, 0);
    bag.rotation.order = 'ZYX'; // exact inverse of the arm's XYZ swing → hangs plumb
    const bagBody = node(bag, 0, -0.0875, 0); // pivot at the bottom edge so it can tip over
    const c = mesh(bagBody, g.case, leather, 0, 0.0375, 0);
    c.rotation.y = Math.PI / 2;
    const h = mesh(bagBody, g.handle, brass, 0, 0.075, 0);
    h.rotation.y = Math.PI / 2;
    // the coin lives in body space (in front of the raised left paw) so it flies straight up
    const coin = mesh(rig, g.coin, gold, 0.13, 0.33, 0.14);
    coin.visible = false;

    const neck = node(rig, 0, 0.44, 0);
    const head = node(neck, 0, 0.1, 0);
    mesh(head, g.ball, fur, 0, 0, 0, 0.12, 0.105, 0.11);
    mesh(head, g.mask, maskMat, 0, 0, 0, 0.1225, 0.1075, 0.1125);
    mesh(head, g.ball, furWhite, 0, -0.032, 0.083, 0.056, 0.04, 0.056);
    mesh(head, g.ball, nose, 0, -0.016, 0.137, 0.02, 0.015, 0.015);
    mesh(head, g.ball, furWhite, 0, 0.066, 0.083, 0.03, 0.016, 0.014);
    const eyes: THREE.Group[] = [];
    const ears: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const eye = node(head, sx * 0.045, 0.02, 0.097);
      mesh(eye, g.ball, eyeW, 0, 0, 0, 0.02);
      mesh(eye, g.ball, pupil, 0, 0, 0.013, 0.012);
      eyes.push(eye);
      const ear = node(head, sx * 0.078, 0.075, -0.015);
      const e = mesh(ear, g.ball, furDark, 0, 0.03, 0, 0.034, 0.045, 0.014);
      e.rotation.z = -sx * 0.3;
      ears.push(ear);
    }
    const tail = node(rig, 0, 0.17, -0.08);
    tail.rotation.order = 'YXZ';
    mesh(tail, g.tail, tailMat);

    const mo = new Motion();
    const seed = Math.random() * 10;
    let tieTug = 0;

    return finish(object, M, kit.release, (dt, s) => {
      mo.update(dt, s);
      const rm = s.reducedMotion ? 0.3 : 1;
      const t = s.time + seed;
      const mv = mo.move;
      const cyc = s.stepPhase * TAU;

      let spinY = 0, rigY = 0, rigRX = 0, rigRY = 0, rigRZ = 0, sY = 1, sXZ = 1;
      let hRX = -0.05, hRY = 0, hRZ = 0;
      let rAX = 0, rAZ = 0, lAX = 0, lAZ = 0; // right (briefcase) / left arm
      let lgL = 0, lgR = 0;
      let earRot = 0, tailY = 0, tailX = -0.85;
      let lid = 0;
      let tieRZ = 0, tieTarget = 0;
      let coinY = -1, coinSpin = 0; // coinY < 0 → hidden
      let bagY = 0, bagRZ = 0, bagS = 1;

      const breath = Math.sin(t * 1.9) * 0.01 * rm;
      tailY += Math.sin(t * 0.9) * 0.22 * rm;
      hRY += Math.sin(t * 0.37) * 0.12 * rm * (s.active ? 1.6 : 1);
      // now and then: a little tie straighten — he keeps up appearances
      const tp = pulse(t, 11, 1.1, 3);
      if (tp >= 0 && !s.moving && !s.reaction) {
        const d = bump(tp, 0, 1);
        lAX -= d * 1.25;
        lAZ += d * 0.75;
        tieTarget = Math.sin(tp * TAU * 2) * 0.12 * d;
        hRX += d * 0.15;
      }

      // confident strut
      const sw = Math.sin(cyc);
      lgL += sw * 0.5 * mv * rm;
      lgR -= sw * 0.5 * mv * rm;
      lAX -= sw * 0.45 * mv * rm;
      rAX += sw * 0.15 * mv * rm;
      rigY += Math.abs(Math.cos(cyc)) * 0.014 * mv * rm;
      rigRY += sw * 0.07 * mv * rm;
      rigRX += 0.03 * mv;
      hRX -= 0.04 * mv;
      tailY += sw * 0.3 * mv * rm - mo.turn * 0.15;
      rigRZ -= mo.turn * 0.03;
      lgL -= s.airborne * 0.5;
      lgR += s.airborne * 0.3;
      const sq = mo.squash * rm;
      sY -= 0.06 * sq;
      sXZ += 0.035 * sq;

      const r = s.reaction;
      if (r) {
        const k = r.t;
        switch (r.kind) {
          case 'celebrate': {
            // flicks a coin, follows it with his eyes, catches it
            const d = env(k, 0, 0.12, 0.85, 1);
            lAX -= d * 1.1;
            lAZ += d * 0.25;
            const a = win(k, 0.15, 0.78);
            coinY = Math.sin(a * Math.PI) * 0.24;
            coinSpin = a * TAU * 4;
            hRX -= Math.sin(a * Math.PI) * 0.35 * rm;
            tailY += Math.sin(k * TAU * 3) * 0.3 * d;
            rigY += bump(k, 0.78, 0.95) * 0.015 * rm;
            break;
          }
          case 'disappointed': {
            // loosens the collar, shakes his head
            const d = env(k, 0, 0.2, 0.8, 1);
            lAX -= d * 1.45;
            lAZ += d * 0.6;
            tieTarget = 0.25 * d;
            hRY += Math.sin(k * TAU * 2.5) * 0.25 * d * rm;
            hRX += d * 0.2;
            sY -= d * 0.035;
            earRot += d * 0.5;
            tailX += d * 0.5;
            break;
          }
          case 'excited': {
            // a sharp tug on the tie, a nod, briefcase up
            const d = env(k, 0, 0.12, 0.8, 1);
            lAX -= d * 1.3;
            lAZ += d * 0.7;
            tieTarget = Math.sin(win(k, 0.2, 0.5) * Math.PI * 3) * 0.15;
            hRX += bump(k, 0.5, 0.75) * 0.25 * rm;
            rAX -= bump(k, 0.35, 1) * 0.8;
            rigY += bump(k, 0.5, 0.7) * 0.02 * rm;
            tailX -= d * 0.3;
            break;
          }
          case 'jailIn': {
            // hands up, ears back
            const d = env(k, 0, 0.2, 0.8, 1);
            lAX -= d * 2.6;
            rAX -= d * 2.6;
            lAZ += d * 0.25;
            rAZ -= d * 0.25;
            earRot += d * 0.7;
            tailX += d * 0.5;
            sY -= d * 0.03;
            lid = Math.max(lid, d * 0.4);
            break;
          }
          case 'jailOut': {
            // brushes off the lapels, straightens the tie, walks off like nothing happened
            const a = bump(k, 0, 0.45);
            lAX -= a * 1.0 + Math.sin(k * TAU * 4) * 0.25 * a;
            lAZ += a * 0.9;
            rAX -= a * 1.0 - Math.sin(k * TAU * 4) * 0.25 * a;
            rAZ -= a * 0.9;
            const b = bump(k, 0.45, 0.9);
            lAX -= b * 1.25;
            lAZ += b * 0.7;
            tieTarget = Math.sin(win(k, 0.5, 0.85) * Math.PI * 2) * 0.12;
            hRX -= b * 0.12;
            break;
          }
          case 'bankrupt': {
            // the briefcase slips and falls over; he slumps; it's back in hand at the end
            const d = env(k, 0.05, 0.3, 0.82, 1);
            sY -= d * 0.06;
            rigRX += d * 0.18;
            hRX += d * 0.45;
            earRot += d * 0.8;
            tailX += d * 0.7;
            tieTarget = 0.3 * d;
            lid = Math.max(lid, d * 0.6);
            const fall = win(k, 0.08, 0.3);
            if (k < 0.84) {
              const tip = smooth(win(k, 0.28, 0.42));
              bagY = -fall * fall * 0.13 + tip * 0.015;
              bagRZ = tip * 1.5;
              bagS = 1 - win(k, 0.74, 0.84);
            } else bagS = easeOutBack(win(k, 0.84, 1));
            break;
          }
          case 'victory': {
            const d = env(k, 0, 0.1, 0.85, 1);
            rAX -= d * 2.7;
            rAZ -= d * 0.2;
            lAX -= d * 1.0;
            const a = (k * 3) % 1;
            coinY = k < 0.85 ? Math.sin(a * Math.PI) * 0.2 : -1;
            coinSpin = a * TAU * 3;
            rigY += Math.abs(Math.sin(k * TAU * 2)) * 0.02 * d * rm;
            spinY += smooth(win(k, 0.1, 0.45)) * TAU;
            rigRX += bump(k, 0.78, 1) * 0.3 * rm; // a little bow
            tailY += Math.sin(k * TAU * 4) * 0.35 * d;
            break;
          }
        }
      }

      tieTug = damp(tieTug, tieTarget, 14, dt);
      tieRZ += tieTug;
      lid = Math.max(lid, blink(t, seed));

      spin.rotation.y = spinY;
      rig.position.y = rigY;
      rig.rotation.set(rigRX, rigRY, rigRZ);
      rig.scale.set(sXZ, sY, sXZ);
      torso.scale.set(1 + breath, 1 + breath * 0.4, 0.85 * (1 + breath));
      neck.rotation.set(hRX, hRY, hRZ);
      for (const e of eyes) e.scale.y = Math.max(0.1, 1 - lid);
      ears[0].rotation.x = -earRot;
      ears[1].rotation.x = -earRot;
      arms[0].rotation.set(rAX, 0, -0.1 + rAZ);
      arms[1].rotation.set(lAX, 0, 0.1 + lAZ);
      legs[0].rotation.x = -lgL;
      legs[1].rotation.x = -lgR;
      tie.rotation.z = tieRZ;
      tail.rotation.set(tailX, tailY, 0);
      // the briefcase hangs plumb from the hand
      bag.rotation.set(-rAX, 0, -(-0.1 + rAZ));
      bagBody.position.y = -0.0875 + bagY;
      bagBody.rotation.z = bagRZ;
      bagBody.scale.setScalar(Math.max(0.0001, bagS));
      coin.visible = coinY >= 0;
      if (coin.visible) {
        coin.position.set(0.13, 0.33 + coinY, 0.14);
        coin.rotation.set(coinSpin, 0, 0);
      }
    });
  },
};
