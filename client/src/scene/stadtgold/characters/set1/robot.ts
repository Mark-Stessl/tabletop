// 3 · Robot — small retro-futuristic tin robot: rounded brushed-metal shell, chrome limbs with dark
// ball joints, a glass visor with glowing eyes, a chest light strip and antenna bulb in the seat
// colour. Precise mechanical walk (feet stay flat), head scans in little stepped moves.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CharacterDef } from '../types';
import { Spring, TAU, at, blink, bump, ellipsoid, env, hash, lathe, limb, makeInstance, merge, node, part, sharedKit, smooth } from './lib';

const SEED = 4.1;
const HIP = 0.19;

const kit = sharedKit((bag) => {
  const g = <T extends THREE.BufferGeometry>(x: T) => bag.add(x);
  const mats = {
    shell: bag.add(new THREE.MeshPhysicalMaterial({ color: '#c3ccd6', metalness: 0.75, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 })),
    chrome: bag.add(new THREE.MeshPhysicalMaterial({ color: '#eef1f3', metalness: 1, roughness: 0.13 })),
    dark: bag.add(new THREE.MeshPhysicalMaterial({ color: '#3a3f46', metalness: 0.6, roughness: 0.42 })),
    visor: bag.add(new THREE.MeshPhysicalMaterial({ color: '#0d1317', metalness: 0.3, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 })),
  };
  const geos = {
    leg: g(limb(0.026, 0.024, 0.12)),
    foot: g(at(new RoundedBoxGeometry(0.062, 0.03, 0.084, 3, 0.012), 0, -0.012, 0.012)),
    hips: g(
      merge([
        at(new RoundedBoxGeometry(0.15, 0.05, 0.1, 3, 0.022), 0, 0.005, 0),
        at(new THREE.SphereGeometry(0.031, 18, 12), 0.055, 0, 0),
        at(new THREE.SphereGeometry(0.031, 18, 12), -0.055, 0, 0),
        at(new THREE.CylinderGeometry(0.06, 0.07, 0.04, 24), 0, 0.035, 0),
      ]),
    ),
    torso: g(
      lathe(
        [
          [0, 0.03],
          [0.08, 0.034],
          [0.106, 0.058],
          [0.116, 0.13],
          [0.113, 0.22],
          [0.1, 0.282],
          [0.068, 0.302],
          [0, 0.307],
        ],
        40,
        30,
      ),
    ),
    strip: g(new THREE.CylinderGeometry(0.1172, 0.1172, 0.022, 28, 1, true, -0.75, 1.5).translate(0, 0.205, 0)),
    chest: g(
      merge([
        at(new THREE.TorusGeometry(0.026, 0.0045, 8, 28), 0, 0.125, 0.114, 0, 0, 0),
        at(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 20), 0, 0.125, 0.112, Math.PI / 2, 0, 0),
        at(new THREE.SphereGeometry(0.008, 10, 8), 0.06, 0.13, 0.1),
        at(new THREE.SphereGeometry(0.008, 10, 8), -0.06, 0.13, 0.1),
        at(new THREE.SphereGeometry(0.008, 10, 8), 0.06, 0.09, 0.1),
        at(new THREE.SphereGeometry(0.008, 10, 8), -0.06, 0.09, 0.1),
      ]),
    ),
    joints: g(
      merge([
        at(new THREE.SphereGeometry(0.034, 18, 12), 0.122, 0.25, 0),
        at(new THREE.SphereGeometry(0.034, 18, 12), -0.122, 0.25, 0),
        at(new THREE.CylinderGeometry(0.028, 0.034, 0.05, 20), 0, 0.322, 0),
        at(new THREE.TorusGeometry(0.03, 0.006, 8, 24), 0, 0.335, 0, Math.PI / 2, 0, 0),
      ]),
    ),
    head: g(at(new RoundedBoxGeometry(0.2, 0.15, 0.17, 5, 0.05), 0, 0.085, 0)),
    visor: g(at(new RoundedBoxGeometry(0.168, 0.082, 0.03, 4, 0.014), 0, 0.09, 0.074)),
    eye: g(ellipsoid(0.022, 0.015, 0.006, 18, 10)),
    headChrome: g(
      merge([
        at(new THREE.CylinderGeometry(0.036, 0.036, 0.022, 24), 0.104, 0.085, 0, 0, 0, Math.PI / 2),
        at(new THREE.CylinderGeometry(0.036, 0.036, 0.022, 24), -0.104, 0.085, 0, 0, 0, Math.PI / 2),
        at(new THREE.CylinderGeometry(0.005, 0.006, 0.075, 10), 0, 0.195, 0),
        at(new THREE.CylinderGeometry(0.016, 0.02, 0.008, 18), 0, 0.162, 0),
      ]),
    ),
    bulb: g(new THREE.SphereGeometry(0.019, 18, 12)),
    upper: g(limb(0.022, 0.02, 0.078)),
    elbow: g(new THREE.SphereGeometry(0.025, 16, 12)),
    fore: g(limb(0.02, 0.018, 0.07)),
    claw: g(
      merge([
        at(new THREE.TorusGeometry(0.022, 0.007, 8, 18, Math.PI * 1.35), 0, -0.022, 0, 0, Math.PI / 2, Math.PI * 0.82),
        at(new THREE.CylinderGeometry(0.014, 0.016, 0.014, 14), 0, 0.0, 0),
      ]),
    ),
  };
  return { mats, geos };
});

function create({ color }: { color: string }) {
  const { kit: k } = kit.acquire();
  const { mats: M, geos: G } = k;
  const seat = new THREE.Color(color);
  const eyeBase = new THREE.Color('#9ff3ff');
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#d8fbff', emissive: eyeBase.clone(), emissiveIntensity: 2.2, roughness: 0.3 });
  const glowMat = new THREE.MeshStandardMaterial({ color: seat.clone(), emissive: seat.clone(), emissiveIntensity: 1.6, roughness: 0.35 });

  const root = new THREE.Group();
  root.name = 'robot';
  const body = node(root, 0, HIP, 0);
  part(body, G.hips, M.dark);
  const legs = [-1, 1].map((sx) => {
    const leg = node(body, sx * 0.055, 0, 0);
    part(leg, G.leg, M.chrome);
    const foot = node(leg, 0, -0.158, 0);
    part(foot, G.foot, M.dark);
    return { leg, foot };
  });
  const torso = node(body, 0, 0.02, 0);
  part(torso, G.torso, M.shell);
  part(torso, G.strip, glowMat, 0, 0, 0, false);
  part(torso, G.chest, M.chrome, 0, 0, 0, false);
  part(torso, G.joints, M.dark);
  const arms = [-1, 1].map((sx) => {
    const arm = node(torso, sx * 0.13, 0.25, 0);
    part(arm, G.upper, M.chrome);
    const fore = node(arm, 0, -0.09, 0);
    part(fore, G.elbow, M.dark);
    part(fore, G.fore, M.chrome);
    const claw = node(fore, 0, -0.085, 0);
    part(claw, G.claw, M.dark);
    return { arm, fore, claw };
  });
  const head = node(torso, 0, 0.335, 0);
  part(head, G.head, M.shell);
  part(head, G.visor, M.visor, 0, 0, 0, false);
  const eyes = [-1, 1].map((sx) => part(head, G.eye, eyeMat, sx * 0.042, 0.092, 0.091, false));
  part(head, G.headChrome, M.chrome);
  const bulb = node(head, 0, 0.24, 0);
  part(bulb, G.bulb, glowMat, 0, 0, 0, false);

  const headPop = new Spring(260, 9);
  const antenna = new Spring(200, 4);
  const red = new THREE.Color('#ff4b3a');
  const green = new THREE.Color('#7dffa8');
  const tmp = new THREE.Color();
  let prevTorsoY = 0;

  return makeInstance({
    root,
    ownedMats: [eyeMat, glowMat],
    release: kit.release,
    update(dt, s, d) {
      const t = d.time;
      const a = d.amp;
      const R = d.ramp;
      const walk = d.move * (1 - d.air * 0.8);
      const still = 1 - d.move;
      const g = d.steps * TAU * 2;
      // crisp swing: flattened sine so the legs "click" between positions
      const raw = Math.sin(g);
      const sw = Math.sign(raw) * Math.pow(Math.abs(raw), 0.55);
      const footfall = Math.pow(Math.abs(Math.cos(g)), 10);

      // idle head scan: stepped moves between random targets
      const k = Math.floor(t / 2.3);
      const from = (hash(k - 1 + SEED) - 0.5) * 1.1;
      const to = (hash(k + SEED) - 0.5) * 1.1;
      const scan = from + (to - from) * smooth(0, 0.32, t - k * 2.3);

      let bY = -footfall * 0.006 * walk + Math.sin(t * 5.2) * 0.0012 * a * still;
      let bRY = 0;
      let bRZ = -d.turn * 0.025 * d.move;
      let tX = 0.04 * walk;
      let tY = sw * 0.06 * walk * a;
      let hX = 0;
      let hY = scan * a * still - tY;
      let hZ = 0;
      let hDrop = 0;
      let legL = sw * 0.42 * walk - 0.35 * d.air;
      let legR = -sw * 0.42 * walk + 0.15 * d.air;
      let lF = -sw * 0.38 * walk;
      let rF = sw * 0.38 * walk;
      let lO = 0.12 + 0.3 * d.air;
      let rO = lO;
      let lE = -0.45;
      let rE = -0.45;
      let clawOpen = 0.15 + 0.1 * Math.sin(t * 0.9) * a;
      let eyeI = 2.2 + 0.25 * Math.sin(t * 2.1) + d.active * 0.5;
      let glowI = 1.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * 3)) + d.active * 0.5;
      let eyeShut = blink(t, SEED) > 0.5 ? 1 : 0;
      let eyeTint = 0;
      let tintCol: THREE.Color = red;
      let hue = -1;
      let jitter = 0;

      let x: number;
      if ((x = d.r('celebrate')) >= 0) {
        const e = env(x, 0.1, 0.85);
        const pump = Math.sin(x * TAU * 3) > 0 ? 1 : 0;
        lF += (-2.6 + pump * 0.6) * e;
        rF += (-2.0 - pump * 0.6) * e;
        lE += 0.3 * e;
        rE += 0.3 * e;
        hY += smooth(0.15, 0.7, x) * TAU;
        glowI += Math.sin(x * TAU * 6) > 0 ? 2.5 * e : 0;
        eyeI += 1.2 * e;
        bY += bump(0.05, 0.3, x) * 0.025 * R;
      } else if ((x = d.r('disappointed')) >= 0) {
        // power-down sag in clicks, then a reboot flicker
        const e = env(x, 0.35, 0.8);
        const q = Math.round(e * 4) / 4;
        hX += 0.42 * q;
        tX += 0.18 * q;
        lO += -0.1 * q;
        rO += -0.1 * q;
        lE += 0.35 * q;
        rE += 0.35 * q;
        clawOpen = 0;
        eyeI = 2.2 - 1.9 * q;
        glowI *= 1 - 0.8 * q;
        if (x > 0.78 && x < 0.92) eyeI *= Math.sin(t * 90) > 0 ? 1 : 0.1;
        bY += -0.012 * q;
      } else if ((x = d.r('excited')) >= 0) {
        const e = env(x, 0.08, 0.8);
        lO += 0.9 * e;
        rO += 0.9 * e;
        lF += -0.5 * e;
        rF += -0.5 * e;
        lE += -0.9 * e;
        rE += -0.9 * e;
        clawOpen = 0.15 + (Math.sin(x * TAU * 8) > 0 ? 0.5 : 0) * e;
        bY += (bump(0.05, 0.3, x) + bump(0.35, 0.6, x)) * 0.03 * R;
        hX += -0.1 * e;
        eyeI += 2 * e;
        glowI += 1.5 * e;
        jitter = 0.4 * e;
      } else if ((x = d.r('jailIn')) >= 0) {
        // head retracts, eyes go red, arms tuck in
        const e = env(x, 0.2, 0.85);
        hDrop = 0.055 * e;
        eyeTint = e;
        tintCol = red;
        lF += -0.5 * e;
        rF += -0.5 * e;
        lE += -1.3 * e;
        rE += -1.3 * e;
        lO += -0.1 * e;
        rO += -0.1 * e;
        glowI *= 1 - 0.6 * e;
        clawOpen = 0;
      } else if ((x = d.r('jailOut')) >= 0) {
        // head pops up on a spring, green flash
        const e = env(x, 0.05, 0.75);
        hDrop = x < 0.12 ? 0.05 : 0;
        eyeTint = e;
        tintCol = green;
        eyeI += 1.5 * e;
        lO += 0.5 * bump(0.15, 0.7, x);
        rO += 0.5 * bump(0.15, 0.7, x);
        lF += -0.4 * bump(0.15, 0.7, x);
        rF += -0.4 * bump(0.15, 0.7, x);
      } else if ((x = d.r('bankrupt')) >= 0) {
        // glitch, shut down, slump; reboots at the end
        const e = env(x, 0.25, 0.85);
        jitter = bump(0, 0.35, x) * 1.2;
        hX += 0.55 * e;
        hZ += 0.3 * e;
        tX += 0.35 * e;
        bY += -0.02 * e;
        lO += -0.12 * e;
        rO += -0.12 * e;
        lE += 0.4 * e;
        rE += 0.4 * e;
        lF += 0.2 * e;
        rF += 0.2 * e;
        clawOpen = 0.5 * e;
        const off = smooth(0.2, 0.4, x) * (1 - smooth(0.82, 0.9, x));
        eyeI = 2.2 * (1 - off) * (x < 0.3 && Math.sin(t * 70) > 0 ? 0.2 : 1);
        glowI *= 1 - off;
      } else if ((x = d.r('victory')) >= 0) {
        // disco: rainbow lights, "the robot" arm moves, a spin
        const e = env(x, 0.06, 0.92);
        hue = (x * 3) % 1;
        const step = Math.floor(x * 10) % 4;
        lF += (step === 0 || step === 3 ? -2.4 : -0.8) * e;
        rF += (step === 1 || step === 2 ? -2.4 : -0.8) * e;
        lE += (step % 2 === 0 ? -1.2 : 0) * e;
        rE += (step % 2 === 1 ? -1.2 : 0) * e;
        lO += 0.3 * e;
        rO += 0.3 * e;
        bRY += smooth(0.35, 0.75, x) * TAU;
        bY += (bump(0.35, 0.5, x) + bump(0.55, 0.7, x) + bump(0.8, 0.95, x)) * 0.03 * R;
        hY += Math.sin(x * TAU * 4) * 0.4 * e;
        eyeI += 1.5 * e;
        glowI += 1.5 * e;
        clawOpen = 0.15 + (Math.sin(x * TAU * 10) > 0 ? 0.4 : 0) * e;
      }

      const jt = jitter * a;
      body.position.set(Math.sin(t * 83) * 0.004 * jt, HIP + bY, 0);
      body.rotation.set(0, bRY, bRZ + Math.sin(t * 61) * 0.04 * jt);
      torso.rotation.set(tX, tY, 0);
      const pop = headPop.step(dt, -hDrop);
      head.position.y = 0.335 + pop;
      head.rotation.set(hX + Math.sin(t * 47) * 0.05 * jt, hY, hZ);
      legs[0].leg.rotation.x = legR;
      legs[1].leg.rotation.x = legL;
      legs[0].foot.rotation.x = -legR * 0.9;
      legs[1].foot.rotation.x = -legL * 0.9;
      const sides = [
        [rF, rO, rE],
        [lF, lO, lE],
      ];
      arms.forEach((m, i) => {
        const sx = i === 0 ? -1 : 1;
        m.arm.rotation.set(sides[i][0], 0, sx * sides[i][1]);
        m.fore.rotation.set(sides[i][2], 0, 0);
        m.claw.rotation.set(0, 0, sx * clawOpen);
      });
      // antenna bulb wobbles from vertical jolts
      const ty = bY + pop;
      const vy = (ty - prevTorsoY) / Math.max(dt, 1e-3);
      prevTorsoY = ty;
      const wob = antenna.step(dt, vy * 0.03 * a + d.turn * 0.02);
      bulb.position.set(wob * 0.3, 0.24, 0);

      // lights
      if (hue >= 0) {
        glowMat.emissive.setHSL(hue, 0.9, 0.55);
        glowMat.color.copy(glowMat.emissive);
        eyeMat.emissive.setHSL((hue + 0.5) % 1, 0.8, 0.65);
      } else {
        glowMat.emissive.copy(seat);
        glowMat.color.copy(seat);
        tmp.copy(eyeBase).lerp(tintCol, eyeTint);
        eyeMat.emissive.copy(tmp);
      }
      eyeMat.emissiveIntensity = Math.max(0.05, eyeI);
      glowMat.emissiveIntensity = Math.max(0.1, glowI);
      for (const e of eyes) e.scale.y = eyeShut ? 0.15 : 1;
      eyeShut = 0;
    },
  });
}

export const robot: CharacterDef = {
  id: 'robot',
  name: { de: 'Roboter', en: 'Robot' },
  tagline: { de: 'Rechnet jede Miete auf den Cent genau.', en: 'Calculates every rent to the cent.' },
  footprint: 0.17,
  height: 0.83,
  locomotion: 'mechWalk',
  voice: 'mech',
  create,
};
