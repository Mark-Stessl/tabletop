// 2 · Polar bear — a round, soft-looking bear (fuzzy micro-normal + sheen) in a knitted beanie in
// the seat colour. Heavy, relaxed walk with a side-to-side roll; playful reactions.

import * as THREE from 'three';
import type { CharacterDef } from '../types';
import {
  Spring,
  TAU,
  at,
  blink,
  bump,
  ellipsoid,
  env,
  fuzzNormal,
  hash,
  knitNormal,
  lathe,
  limb,
  makeInstance,
  merge,
  node,
  part,
  sharedKit,
  smooth,
  wander,
} from './lib';

const SEED = 2.7;
const HIP = 0.135;

const kit = sharedKit((bag) => {
  const g = <T extends THREE.BufferGeometry>(x: T) => bag.add(x);
  const fuzz = bag.add(fuzzNormal(5));
  fuzz.repeat.set(5, 5);
  const knit = bag.add(knitNormal());
  knit.repeat.set(3, 1);
  const mats = {
    fur: bag.add(
      new THREE.MeshPhysicalMaterial({
        color: '#f3f1ea',
        roughness: 0.9,
        normalMap: fuzz,
        normalScale: new THREE.Vector2(0.35, 0.35),
        sheen: 1,
        sheenColor: new THREE.Color('#ffffff'),
        sheenRoughness: 0.45,
      }),
    ),
    cream: bag.add(new THREE.MeshPhysicalMaterial({ color: '#fbf5e6', roughness: 0.85, sheen: 0.8, sheenColor: new THREE.Color('#fffaf0'), sheenRoughness: 0.5 })),
    dark: bag.add(new THREE.MeshPhysicalMaterial({ color: '#1e1a1a', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 })),
    blush: bag.add(new THREE.MeshStandardMaterial({ color: '#f4b2b0', roughness: 0.9 })),
  };
  const geos = {
    leg: g(merge([limb(0.052, 0.05, 0.06), at(ellipsoid(0.052, 0.032, 0.066, 20, 12), 0, -0.104, 0.016)])),
    body: g(
      lathe(
        [
          [0, -0.06],
          [0.1, -0.046],
          [0.14, 0.03],
          [0.146, 0.12],
          [0.128, 0.22],
          [0.098, 0.3],
          [0.06, 0.336],
          [0, 0.346],
        ],
        40,
        36,
      ),
    ),
    tail: g(ellipsoid(0.032, 0.03, 0.026, 14, 10)),
    belly: g(ellipsoid(0.098, 0.12, 0.05, 28, 18)),
    arm: g(limb(0.044, 0.046, 0.11)),
    head: g(at(ellipsoid(0.13, 0.115, 0.12, 40, 28), 0, 0.11, 0)),
    muzzle: g(at(ellipsoid(0.058, 0.044, 0.05, 24, 16), 0, 0.074, 0.104)),
    nose: g(at(ellipsoid(0.022, 0.016, 0.014, 16, 10), 0, 0.098, 0.152)),
    mouth: g(at(new THREE.TorusGeometry(0.012, 0.0028, 6, 16, Math.PI), 0, 0.072, 0.148, -0.25, 0, Math.PI)),
    eye: g(ellipsoid(0.014, 0.018, 0.009, 16, 12)),
    ear: g(ellipsoid(0.036, 0.033, 0.021, 18, 12)),
    blush: g(merge([at(ellipsoid(0.02, 0.011, 0.005, 12, 8), 0.075, 0.09, 0.093, 0, 0.7, 0), at(ellipsoid(0.02, 0.011, 0.005, 12, 8), -0.075, 0.09, 0.093, 0, -0.7, 0)])),
    beanie: g(
      lathe(
        [
          [0.118, 0.148],
          [0.135, 0.13],
          [0.143, 0.142],
          [0.142, 0.168],
          [0.131, 0.176],
          [0.127, 0.2],
          [0.1, 0.24],
          [0.055, 0.262],
          [0, 0.268],
        ],
        40,
        32,
      ),
    ),
    pom: g(new THREE.SphereGeometry(0.032, 20, 14)),
  };
  return { mats, geos, knit };
});

function create({ color }: { color: string }) {
  const { kit: k, bag } = kit.acquire();
  const { mats: M, geos: G } = k;
  const wool = bag.key(
    `wool:${color}`,
    () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.85, normalMap: k.knit, normalScale: new THREE.Vector2(0.7, 0.7), sheen: 0.8, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.5), sheenRoughness: 0.5 }),
  );

  const root = new THREE.Group();
  root.name = 'polarBear';
  const body = node(root, 0, HIP, 0);
  const legL = node(body, 0.062, 0, 0);
  const legR = node(body, -0.062, 0, 0);
  part(legL, G.leg, M.fur);
  part(legR, G.leg, M.fur);
  const torso = node(body);
  part(torso, G.body, M.fur);
  part(torso, G.belly, M.cream, 0, 0.1, 0.104);
  part(torso, G.tail, M.fur, 0, 0.0, -0.135);
  const armL = node(torso, 0.118, 0.245, 0);
  const armR = node(torso, -0.118, 0.245, 0);
  part(armL, G.arm, M.fur);
  part(armR, G.arm, M.fur);
  const head = node(torso, 0, 0.325, 0);
  part(head, G.head, M.fur);
  part(head, G.muzzle, M.cream);
  part(head, G.nose, M.dark, 0, 0, 0, false);
  part(head, G.mouth, M.dark, 0, 0, 0, false);
  part(head, G.blush, M.blush, 0, 0, 0, false);
  const eyes = [-1, 1].map((sx) => {
    const e = part(head, G.eye, M.dark, sx * 0.05, 0.136, 0.106, false);
    e.rotation.y = sx * 0.4;
    return e;
  });
  const ears = [-1, 1].map((sx) => {
    // the ears sit just under the beanie's rim, close to the head, so they no longer poke out of the knit
    const e = part(head, G.ear, M.fur, sx * 0.112, 0.098, -0.004);
    e.rotation.set(0, sx * 0.35, -sx * 0.5);
    return e;
  });
  part(head, G.beanie, wool);
  const pom = node(head, 0, 0.285, -0.004);
  part(pom, G.pom, wool);

  const pomY = new Spring(140, 6);
  const pomRoll = new Spring(80, 5);
  let prevBodyY = 0;

  return makeInstance({
    root,
    release: kit.release,
    update(dt, s, d) {
      const t = d.time;
      const a = d.amp;
      const R = d.ramp;
      const walk = d.move * (1 - d.air * 0.8);
      const still = 1 - d.move;
      const g = d.steps * TAU * 1.5;
      const sw = Math.sin(g);
      const breathe = Math.sin(t * 1.4 + SEED) * a;

      let bY = (Math.abs(Math.cos(g)) * 0.018 - 0.008) * walk * a + Math.max(0, Math.sin(t * 2.8)) * 0.004 * d.active * still * a;
      let bX = 0;
      let bRX = 0.03 * walk;
      let bRY = 0;
      let bRZ = sw * 0.09 * walk * a + Math.sin(t * 0.5 + SEED) * 0.02 * a * still - d.turn * 0.04 * d.move;
      let hX = wander(t * 0.6, SEED) * 0.08 * a * still;
      let hY = wander(t * 0.7, SEED + 3) * 0.3 * a * still - sw * 0.05 * walk;
      let hZ = -bRZ * 0.6 + wander(t * 0.5, SEED + 7) * 0.08 * a * still;
      let lF = sw * 0.35 * walk - 0.35 * d.air;
      let rF = -sw * 0.35 * walk - 0.35 * d.air;
      let lO = 0.22 + Math.sin(t * 1.4 + SEED + 0.5) * 0.03 * a + 0.1 * walk + 0.45 * d.air;
      let rO = lO;
      let legLX = sw * 0.42 * walk - 0.4 * d.air;
      let legRX = -sw * 0.42 * walk + 0.15 * d.air;
      let sqY = 1;
      let earDroop = 0;
      let squint = 0;
      // ear twitch now and then
      const tw = Math.floor(t / 2.9);
      const twitch = hash(tw + SEED) > 0.6 ? bump(0, 0.25, t - tw * 2.9 - 1) : 0;

      let x: number;
      if ((x = d.r('celebrate')) >= 0) {
        const e = env(x, 0.12, 0.8);
        const clap = 0.5 + 0.5 * Math.cos(x * TAU * 4);
        lF += -1.25 * e;
        rF += -1.25 * e;
        lO += (-0.55 + 0.45 * clap) * e;
        rO += (-0.55 + 0.45 * clap) * e;
        bY += Math.abs(Math.sin(x * TAU * 2)) * 0.02 * e * R;
        hZ += Math.sin(x * TAU) * 0.15 * e;
        squint = e;
      } else if ((x = d.r('disappointed')) >= 0) {
        const e = env(x, 0.25, 0.78);
        bY += (-0.06 * e + bump(0.2, 0.32, x) * 0.008) * Math.max(0.5, R);
        legLX += -1.1 * e;
        legRX += -1.1 * e;
        bRX += 0.12 * e;
        hX += 0.35 * e;
        lO += -0.12 * e;
        rO += -0.12 * e;
        lF += -0.25 * e;
        rF += -0.25 * e;
        earDroop = e;
      } else if ((x = d.r('excited')) >= 0) {
        const e = env(x, 0.1, 0.8);
        const h1 = bump(0.05, 0.4, x);
        const h2 = bump(0.42, 0.75, x);
        bY += (h1 + h2 * 0.8) * 0.05 * R;
        sqY += ((h1 + h2) * 0.06 - (bump(0.0, 0.08, x) + bump(0.38, 0.45, x) + bump(0.73, 0.82, x)) * 0.08) * R;
        lF += -2.5 * e + Math.sin(x * TAU * 5) * 0.2 * e;
        rF += -2.5 * e - Math.sin(x * TAU * 5) * 0.2 * e;
        lO += 0.15 * e;
        rO += 0.15 * e;
        hX += -0.15 * e;
        squint = e;
      } else if ((x = d.r('jailIn')) >= 0) {
        // peek-a-boo: paws over the eyes
        const e = env(x, 0.2, 0.85);
        lF += -2.55 * e;
        rF += -2.55 * e;
        lO += -0.62 * e;
        rO += -0.62 * e;
        hX += 0.28 * e;
        bRX += 0.08 * e;
        earDroop = e * 0.7;
        squint = e;
      } else if ((x = d.r('jailOut')) >= 0) {
        // wet-dog shake, then a happy stretch
        const shake = bump(0, 0.6, x) * Math.sin(x * TAU * 7);
        bRY += shake * 0.35 * R;
        hY += -shake * 0.45 * R;
        hZ += shake * 0.15 * R;
        const st = bump(0.55, 1, x);
        lF += -2.7 * st;
        rF += -2.7 * st;
        lO += 0.25 * st;
        rO += 0.25 * st;
        hX += -0.2 * st;
        bY += 0.015 * st * R;
        squint = Math.max(bump(0, 0.6, x), st);
      } else if ((x = d.r('bankrupt')) >= 0) {
        // flops onto its back like a starfish, then rolls back up
        const e = env(x, 0.22, 0.82);
        bY += -0.075 * e * Math.max(0.5, R);
        bRX += -0.85 * e * Math.max(0.5, R);
        legLX += -1.2 * e;
        legRX += -1.2 * e;
        lO += 0.95 * e;
        rO += 0.95 * e;
        lF += -0.6 * e;
        rF += -0.6 * e;
        hX += -0.1 * e + Math.sin(x * TAU * 3) * 0.06 * e;
        earDroop = e;
        squint = e;
        // a little rock while lying there
        bRZ += Math.sin(x * TAU * 2) * 0.1 * e * R;
      } else if ((x = d.r('victory')) >= 0) {
        // happy dance: sway, alternating paws in the air, one twirl, big finish
        const e = env(x, 0.08, 0.9);
        const beat = Math.sin(x * TAU * 4);
        bX += beat * 0.025 * e * R;
        bRZ += beat * 0.12 * e * R;
        bY += Math.abs(beat) * 0.02 * e * R;
        const wave = smooth(0, 0.1, x) * (1 - smooth(0.65, 0.75, x));
        lF += (-2.3 + Math.max(0, beat) * -0.5) * wave;
        rF += (-2.3 + Math.max(0, -beat) * -0.5) * wave;
        bRY += smooth(0.35, 0.65, x) * TAU;
        const fin = env(x, 0.75, 0.95) * smooth(0.65, 0.78, x);
        lF += -2.9 * fin;
        rF += -2.9 * fin;
        lO += 0.45 * fin;
        rO += 0.45 * fin;
        bY += bump(0.72, 0.88, x) * 0.05 * R;
        hX += -0.15 * e;
        squint = e;
      }

      body.position.set(bX, HIP + bY, 0);
      body.rotation.set(bRX, bRY, bRZ);
      torso.scale.set(1 + breathe * 0.012 + (1 - sqY) * 0.5, (1 + breathe * 0.015) * sqY, 1 + breathe * 0.012 + (1 - sqY) * 0.5);
      head.rotation.set(hX, hY, hZ);
      armL.rotation.set(lF, 0, lO);
      armR.rotation.set(rF, 0, -rO);
      legL.rotation.x = legLX;
      legR.rotation.x = legRX;
      ears.forEach((e, i) => {
        const sx = i === 0 ? -1 : 1;
        e.rotation.x = earDroop * 0.6 + (i === 1 ? twitch * 0.5 * a : 0);
        e.rotation.z = -sx * (0.5 + earDroop * 0.5);
      });

      // pompom: springy bounce from body motion
      const vy = (bY - prevBodyY) / Math.max(dt, 1e-3);
      prevBodyY = bY;
      pom.position.y = 0.285 + pomY.step(dt, -vy * 0.012 * a);
      pom.rotation.z = pomRoll.step(dt, -bRZ * 0.8 - hZ * 0.6);

      const b = Math.max(blink(t, SEED), squint * 0.75);
      for (const e of eyes) e.scale.y = 1 - b * 0.88;
    },
  });
}

export const polarBear: CharacterDef = {
  id: 'polarBear',
  name: { de: 'Eisbär', en: 'Polar Bear' },
  tagline: { de: 'Gemütlich, flauschig und immer gut gelaunt.', en: 'Cozy, fluffy and always in a good mood.' },
  footprint: 0.17,
  height: 0.76,
  locomotion: 'heavyWalk',
  voice: 'heavy',
  create,
};
