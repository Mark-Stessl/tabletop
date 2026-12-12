// 1 · Traveler — calm wanderer in a woven conical bamboo hat, a soft wrap jacket with cream trim,
// loose trousers and a sash in the seat colour. Same neutral face language as the other human.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CharacterDef } from '../types';
import { FORE_ARM, HumanPose, UPPER_ARM, applyHumanPose, eyeMaterial, humanBase, makeHumanRig, skinMaterial } from './human';
import {
  Spring,
  TAU,
  at,
  blink,
  bump,
  colorTex,
  ellipsoid,
  env,
  fuzzNormal,
  hash,
  lathe,
  limb,
  makeInstance,
  merge,
  node,
  normalFromHeight,
  part,
  sharedKit,
  smooth,
  staticTube,
} from './lib';

const SEED = 1.3;

function hatTextures() {
  // u = around the cone, v = along the profile (tip → rim → underside)
  const strands = 64;
  const rings = 16;
  // the weave fades out towards the tip and the middle of the underside, where all the strands run together: there it only shows as dark pinched streaks
  const calm = (v: number) => {
    const a = Math.min(1, Math.max(0, (v - 0.04) / 0.26));
    const b = Math.min(1, Math.max(0, (v - 0.86) / 0.1));
    return a * a * (3 - 2 * a) * (1 - b * b * (3 - 2 * b));
  };
  const ridge = (u: number, v: number) => {
    const fr = v * rings - Math.floor(v * rings);
    const ring = Math.pow(1 - Math.min(1, Math.abs(fr - 0.5) * 2), 6);
    const su = u * strands;
    const fs = su - Math.floor(su);
    return (Math.sin(fs * Math.PI) * 0.6 + ring * 0.9) * calm(v);
  };
  const map = colorTex(256, 256, (u, v, o) => {
    const su = u * strands;
    const strand = Math.floor(su);
    const fs = su - strand;
    const tone = 0.88 + hash(strand * 3.7) * 0.16;
    const seam = 0.86 + 0.14 * Math.sin(fs * Math.PI);
    const fr = v * rings - Math.floor(v * rings);
    const ring = 1 - 0.32 * Math.pow(1 - Math.min(1, Math.abs(fr - 0.5) * 2), 8);
    const k = 1 - (1 - tone * seam * ring) * calm(v);
    o[0] = 0.92 * k;
    o[1] = 0.76 * k;
    o[2] = 0.42 * k;
  });
  const normal = normalFromHeight(256, 256, ridge, 4);
  return { map, normal };
}

/**
 * The hat profile runs tip → rim → underside (downwards), so the lathe builds its triangles facing inwards and
 * the outer shell is culled: you see straight through the hat. Turn winding and normals round.
 */
function outward<T extends THREE.BufferGeometry>(geo: T): T {
  const idx = geo.getIndex();
  if (idx) {
    for (let k = 0; k < idx.count; k += 3) {
      const t = idx.getX(k + 1);
      idx.setX(k + 1, idx.getX(k + 2));
      idx.setX(k + 2, t);
    }
    idx.needsUpdate = true;
  }
  const n = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k));
  n.needsUpdate = true;
  return geo;
}

const kit = sharedKit((bag) => {
  const g = <T extends THREE.BufferGeometry>(x: T) => bag.add(x);
  const tex = hatTextures();
  bag.add(tex.map);
  bag.add(tex.normal);
  const cloth = bag.add(fuzzNormal(3));
  cloth.repeat.set(3, 3);

  const mats = {
    skin: bag.add(skinMaterial('#eac4a2')),
    eye: bag.add(eyeMaterial()),
    blush: bag.add(new THREE.MeshStandardMaterial({ color: '#eea397', roughness: 0.85 })),
    hair: bag.add(new THREE.MeshPhysicalMaterial({ color: '#2b211c', roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color('#6a5244') })),
    jacket: bag.add(
      new THREE.MeshPhysicalMaterial({ color: '#2f5f66', roughness: 0.78, normalMap: cloth, normalScale: new THREE.Vector2(0.25, 0.25), sheen: 0.7, sheenColor: new THREE.Color('#8fc2c4'), sheenRoughness: 0.5 }),
    ),
    trim: bag.add(new THREE.MeshPhysicalMaterial({ color: '#efe4cb', roughness: 0.7, sheen: 0.5, sheenColor: new THREE.Color('#ffffff') })),
    trousers: bag.add(
      new THREE.MeshPhysicalMaterial({ color: '#cdbf9f', roughness: 0.85, normalMap: cloth, normalScale: new THREE.Vector2(0.2, 0.2), sheen: 0.5, sheenColor: new THREE.Color('#fff4dc') }),
    ),
    shoe: bag.add(new THREE.MeshStandardMaterial({ color: '#3a2f29', roughness: 0.7 })),
    leather: bag.add(new THREE.MeshPhysicalMaterial({ color: '#7a4a2a', roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.5 })),
    hat: bag.add(new THREE.MeshPhysicalMaterial({ map: tex.map, normalMap: tex.normal, normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.7, sheen: 0.4, sheenColor: new THREE.Color('#fff0c8') })),
  };

  const geos = {
    leg: g(limb(0.042, 0.038, 0.2)),
    shoe: g(at(ellipsoid(0.034, 0.022, 0.052, 20, 12), 0, -0.262, 0.014)),
    jacket: g(
      lathe(
        [
          [0, -0.05],
          [0.1, -0.072],
          [0.107, -0.062],
          [0.098, 0.02],
          [0.09, 0.1],
          [0.094, 0.2],
          [0.097, 0.25],
          [0.083, 0.29],
          [0.05, 0.318],
          [0.03, 0.335],
          [0, 0.338],
        ],
        36,
        40,
      ),
    ),
    // wrap collar crossing left over right, plus the hem band
    trim: g(
      merge([
        staticTube(
          [
            [-0.05, 0.3, 0.06],
            [-0.066, 0.316, -0.002],
            [0, 0.33, -0.066],
            [0.066, 0.316, -0.002],
            [0.045, 0.29, 0.07],
            [0.0, 0.225, 0.1],
            [-0.05, 0.14, 0.086],
            [-0.072, 0.09, 0.064],
          ],
          (u) => 0.011 * Math.min(1, u * 12, (1 - u) * 12) + 0.002,
          40,
          8,
          new THREE.Vector3(0, 0, 1),
          0.45,
        ),
        at(new THREE.TorusGeometry(0.104, 0.006, 6, 40), 0, -0.064, 0, Math.PI / 2, 0, 0),
      ]),
    ),
    sash: g(
      merge([
        at(new THREE.TorusGeometry(0.095, 0.011, 8, 40), 0, 0.07, 0, Math.PI / 2, 0, 0, [1, 1, 1.9]),
        at(ellipsoid(0.022, 0.02, 0.014, 14, 10), 0.052, 0.07, 0.085, 0, 0.55, 0),
      ]),
    ),
    sashTail: g(
      staticTube(
        [
          [0, 0, 0],
          [0.006, -0.04, 0.006],
          [0.004, -0.08, 0.01],
          [0.01, -0.115, 0.012],
        ],
        (u) => 0.016 - u * 0.004,
        14,
        8,
        new THREE.Vector3(0, 0, 1),
        0.3,
      ),
    ),
    satchel: g(merge([at(new RoundedBoxGeometry(0.062, 0.054, 0.03, 2, 0.011), 0, 0, 0), at(ellipsoid(0.008, 0.008, 0.005, 10, 8), 0, 0.006, 0.016)])),
    upper: g(limb(0.031, 0.036, UPPER_ARM)),
    fore: g(limb(0.035, 0.032, FORE_ARM - 0.03)),
    hand: g(at(ellipsoid(0.026, 0.029, 0.024, 16, 12), 0, -FORE_ARM, 0)),
    head: g(merge([at(new THREE.SphereGeometry(0.105, 40, 28), 0, 0.1, 0), at(ellipsoid(0.012, 0.01, 0.01, 12, 8), 0, 0.084, 0.103)])),
    hair: g(merge([at(ellipsoid(0.11, 0.1, 0.104, 36, 24), 0, 0.118, -0.016), at(ellipsoid(0.036, 0.032, 0.031, 16, 12), 0, 0.094, -0.108)])),
    eye: g(ellipsoid(0.0125, 0.017, 0.008, 16, 12)),
    blush: g(merge([at(ellipsoid(0.017, 0.009, 0.004, 12, 8), 0.06, 0.08, 0.083, 0, 0.62, 0), at(ellipsoid(0.017, 0.009, 0.004, 12, 8), -0.06, 0.08, 0.083, 0, -0.62, 0)])),
    hat: g(
      outward(
        lathe(
          [
            [0, 0.112],
            [0.016, 0.106],
            [0.09, 0.056],
            [0.172, 0.006],
            [0.181, -0.001],
            [0.174, -0.007],
            [0.09, 0.038],
            [0.02, 0.078],
            [0, 0.082],
          ],
          48,
          48,
        ),
        ),
    ),
    strap: g(at(new THREE.TorusGeometry(0.108, 0.0035, 6, 32, Math.PI), 0, 0.12, 0.012, -0.32, 0, Math.PI)),
  };
  return { mats, geos };
});

function create({ color }: { color: string }) {
  const { kit: k, bag } = kit.acquire();
  const { mats: M, geos: G } = k;
  const sashMat = bag.key(`sash:${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, sheen: 0.8, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.5), sheenRoughness: 0.4 }));

  const root = new THREE.Group();
  root.name = 'traveler';
  const r = makeHumanRig(root);

  for (const leg of [r.legL, r.legR]) {
    part(leg, G.leg, M.trousers);
    part(leg, G.shoe, M.shoe);
  }
  part(r.spine, G.jacket, M.jacket);
  part(r.spine, G.trim, M.trim);
  part(r.spine, G.sash, sashMat);
  const tail = node(r.spine, 0.06, 0.06, 0.088);
  part(tail, G.sashTail, sashMat);
  const satchel = part(r.spine, G.satchel, M.leather, -0.094, 0.0, 0.035);
  satchel.rotation.set(0.08, -1.0, 0.06);
  for (const [arm, fore] of [
    [r.armL, r.foreL],
    [r.armR, r.foreR],
  ] as const) {
    part(arm, G.upper, M.jacket);
    part(fore, G.fore, M.jacket);
    part(fore, G.hand, M.skin);
  }
  part(r.head, G.head, M.skin);
  part(r.head, G.hair, M.hair);
  part(r.head, G.blush, M.blush, 0, 0, 0, false);
  const eyes = [-1, 1].map((sx) => {
    const e = part(r.head, G.eye, M.eye, sx * 0.036, 0.106, 0.094, false);
    e.rotation.y = sx * 0.36;
    return e;
  });
  part(r.head, G.strap, M.trim, 0, 0, 0, false);
  // high enough that the hair and bun stay inside the crown in every pose
  const hat = node(r.head, 0, 0.155, 0);
  part(hat, G.hat, M.hat);

  const pose = new HumanPose();
  const hatLift = new Spring(160, 11);
  const hatRoll = new Spring(90, 7);

  return makeInstance({
    root,
    release: kit.release,
    update(dt, s, d) {
      const p = pose.reset();
      const { gait, walk } = humanBase(d, p, { stride: 0.5, bounce: 0.012, arms: 0.85, lean: 0.05, seed: SEED });
      const t = d.time;
      const R = d.ramp;
      let hatY = 0;
      let hatX = 0;
      let hatTilt = 0;
      let hatSpin = 0;
      let squint = 0;

      let x: number;
      if ((x = d.r('celebrate')) >= 0) {
        // a courteous tip of the hat
        const e = env(x, 0.22, 0.72);
        p.rFwd += -2.25 * e;
        p.rOut += 0.25 * e;
        p.rElbow += -1.35 * e;
        const lift = bump(0.2, 0.8, x);
        hatY += 0.045 * lift;
        hatTilt += -0.3 * lift;
        p.headX += 0.16 * bump(0.35, 0.8, x);
        p.bodyY += 0.01 * bump(0.1, 0.5, x) * R;
        squint = bump(0.3, 0.85, x);
      } else if ((x = d.r('disappointed')) >= 0) {
        const e = env(x, 0.3, 0.75);
        p.headX += 0.36 * e;
        p.headY += Math.sin(x * TAU * 1.5) * 0.16 * e;
        p.spineX += 0.14 * e;
        p.bodyY += -0.012 * e * R;
        p.lOut -= 0.07 * e;
        p.rOut -= 0.07 * e;
        p.lElbow += 0.1 * e;
        p.rElbow += 0.1 * e;
        hatTilt += 0.16 * e;
      } else if ((x = d.r('excited')) >= 0) {
        const e = env(x, 0.12, 0.75);
        p.bodyY += (bump(0.02, 0.36, x) + bump(0.4, 0.72, x) * 0.7) * 0.05 * R;
        p.lFwd += -0.95 * e;
        p.rFwd += -0.95 * e;
        p.lElbow += -1.5 * e;
        p.rElbow += -1.5 * e;
        p.lOut += 0.15 * e;
        p.rOut += 0.15 * e;
        hatY += 0.02 * (bump(0.08, 0.42, x) + bump(0.46, 0.78, x) * 0.7) * R;
        p.headX += -0.12 * e;
      } else if ((x = d.r('jailIn')) >= 0) {
        // pulls the hat down and folds the arms
        const pull = env(x, 0.15, 0.45);
        const fold = env(x, 0.4, 0.82) * smooth(0.3, 0.5, x);
        p.rFwd += -2.1 * pull - 0.55 * fold;
        p.rElbow += -1.4 * pull - 1.75 * fold;
        p.rOut += 0.25 * pull - 0.2 * fold;
        p.lFwd += -0.55 * fold;
        p.lElbow += -1.85 * fold;
        p.lOut += -0.2 * fold;
        const down = env(x, 0.3, 0.85);
        hatY += -0.022 * down;
        hatTilt += 0.3 * down;
        p.headX += 0.22 * down;
      } else if ((x = d.r('jailOut')) >= 0) {
        // a long stretch, hat pushed back
        const e = env(x, 0.2, 0.7);
        p.lFwd += -2.9 * e;
        p.rFwd += -2.9 * e;
        p.lOut += 0.2 * e;
        p.rOut += 0.2 * e;
        p.lElbow += 0.15 * e;
        p.rElbow += 0.15 * e;
        p.spineX += -0.12 * e;
        p.headX += -0.22 * e;
        p.bodyY += 0.012 * e * R;
        hatTilt += -0.22 * e;
        squint = e;
      } else if ((x = d.r('bankrupt')) >= 0) {
        // sits down heavily, hunches, hat slides over the eyes
        const e = env(x, 0.18, 0.84);
        const land = bump(0.16, 0.3, x) * 0.015;
        p.bodyY += (-0.22 * e + land) * Math.max(0.5, R);
        p.legLX += -1.45 * e;
        p.legRX += -1.35 * e;
        p.legLZ += 0.12 * e;
        p.legRZ += 0.12 * e;
        p.spineX += 0.32 * e;
        p.headX += 0.38 * e;
        p.lFwd += -0.35 * e;
        p.rFwd += -0.35 * e;
        p.lElbow += -0.7 * e;
        p.rElbow += -0.7 * e;
        hatTilt += 0.45 * env(x, 0.3, 0.84);
        hatX += 0.012 * e;
        p.breathe += Math.sin(t * 2.2) * 1.5 * e;
      } else if ((x = d.r('victory')) >= 0) {
        // raises the hat high and spins it, turns once on the spot, then a calm bow
        const up = env(x, 0.08, 0.6);
        p.rFwd += -2.95 * up;
        p.rOut += 0.12 * up;
        p.rElbow += -0.1 * up;
        p.lOut += 0.35 * up;
        hatY += 0.115 * up;
        hatX += -0.045 * up;
        hatSpin = smooth(0.08, 0.6, x) * TAU * 2;
        p.bodyRY += smooth(0.28, 0.66, x) * TAU;
        p.bodyY += (bump(0.3, 0.46, x) + bump(0.48, 0.64, x)) * 0.025 * R;
        const bow = bump(0.68, 1.0, x);
        p.spineX += 0.42 * bow;
        p.headX += 0.18 * bow;
        p.lFwd += -0.6 * bow;
        p.lElbow += -1.7 * bow;
        p.lOut += -0.15 * bow;
        squint = env(x, 0.1, 0.9);
      }

      applyHumanPose(r, p);

      // hat: lags a little on hops, sways with the gait, follows the reaction offsets
      const lift = hatLift.step(dt, d.air * 0.012 * d.amp);
      const roll = hatRoll.step(dt, Math.sin(gait) * 0.035 * walk * d.amp - d.turn * 0.03 * d.move);
      hat.position.set(hatX, 0.155 + Math.max(-0.008, hatY) + lift, 0);
      hatTilt = Math.max(-0.3, Math.min(0.3, hatTilt));
      hat.rotation.set(hatTilt + Math.sin(gait * 2 + 0.6) * 0.02 * walk * d.amp, hatSpin, roll);

      // sash tail flutters with motion
      tail.rotation.x = -(0.28 * walk + 0.4 * d.air) * d.amp + Math.sin(t * 9) * 0.08 * walk * d.amp;
      tail.rotation.z = Math.sin(t * 7 + 1) * 0.07 * walk * d.amp + Math.sin(t * 1.3) * 0.03 * d.amp;

      const b = Math.max(blink(t, SEED), squint * 0.7);
      for (const e of eyes) e.scale.y = 1 - b * 0.88;
    },
  });
}

export const traveler: CharacterDef = {
  id: 'traveler',
  name: { de: 'Wanderer', en: 'Traveler' },
  tagline: { de: 'Ruhig, weitgereist und nie in Eile.', en: 'Calm, well-travelled and never in a hurry.' },
  footprint: 0.185,
  height: 0.86,
  locomotion: 'walk',
  voice: 'tap',
  create,
};
