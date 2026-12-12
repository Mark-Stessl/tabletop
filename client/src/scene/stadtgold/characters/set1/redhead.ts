// 6 · Redhead — relaxed, adventurous: tousled ginger hair, freckles, a fleece hoodie in the seat
// colour, jeans, white sneakers and a small canvas backpack. Natural walk, lively reactions.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CharacterDef } from '../types';
import { FORE_ARM, HumanPose, UPPER_ARM, applyHumanPose, eyeMaterial, humanBase, makeHumanRig, skinMaterial } from './human';
import { TAU, at, blink, bump, ellipsoid, env, fuzzNormal, lathe, limb, makeInstance, merge, part, sharedKit, smooth } from './lib';

const SEED = 6.4;
const HEAD_R = 0.105;

/** point on the head sphere (head-local, centre at y = 0.1) slightly above the surface */
function onHead(x: number, y: number, lift = 0.001): [number, number, number] {
  const dy = y - 0.1;
  return [x, y, Math.sqrt(Math.max(0, HEAD_R * HEAD_R - x * x - dy * dy)) + lift];
}

const kit = sharedKit((bag) => {
  const g = <T extends THREE.BufferGeometry>(x: T) => bag.add(x);
  const cloth = bag.add(fuzzNormal(8));
  cloth.repeat.set(3, 3);
  const mats = {
    skin: bag.add(skinMaterial('#f2cfb3')),
    eye: bag.add(eyeMaterial()),
    hair: bag.add(new THREE.MeshPhysicalMaterial({ color: '#c4532a', roughness: 0.5, sheen: 1, sheenColor: new THREE.Color('#ff9d63'), sheenRoughness: 0.45 })),
    brow: bag.add(new THREE.MeshStandardMaterial({ color: '#9c3e1f', roughness: 0.7 })),
    freckle: bag.add(new THREE.MeshStandardMaterial({ color: '#c98a5e', roughness: 0.9 })),
    jeans: bag.add(
      new THREE.MeshPhysicalMaterial({ color: '#3d5d8c', roughness: 0.82, normalMap: cloth, normalScale: new THREE.Vector2(0.35, 0.35), sheen: 0.4, sheenColor: new THREE.Color('#9fb6dc') }),
    ),
    sneaker: bag.add(new THREE.MeshPhysicalMaterial({ color: '#f4f3ee', roughness: 0.5, clearcoat: 0.2 })),
    lace: bag.add(new THREE.MeshStandardMaterial({ color: '#efe6d6', roughness: 0.7 })),
    canvas: bag.add(new THREE.MeshPhysicalMaterial({ color: '#6c7a4c', roughness: 0.85, normalMap: cloth, normalScale: new THREE.Vector2(0.3, 0.3), sheen: 0.4, sheenColor: new THREE.Color('#c4d39a') })),
  };

  const tufts: THREE.BufferGeometry[] = [];
  const tuftSpots: [number, number, number, number, number][] = [
    // x, y, z, tilt x, tilt z
    [0.0, 0.205, 0.02, -0.4, 0.2],
    [0.05, 0.195, -0.02, 0.1, -0.6],
    [-0.055, 0.19, 0.0, -0.1, 0.7],
    [0.02, 0.2, -0.06, 0.6, -0.2],
    [-0.03, 0.185, -0.08, 0.8, 0.4],
    [0.07, 0.16, 0.04, -0.3, -1.0],
    [-0.075, 0.155, 0.04, -0.3, 1.0],
  ];
  for (const [x, y, z, rx, rz] of tuftSpots) tufts.push(at(ellipsoid(0.04, 0.026, 0.05, 14, 10), x, y, z, rx, 0, rz));

  const freckles: THREE.BufferGeometry[] = [];
  for (const [x, y] of [
    [0.034, 0.076],
    [0.048, 0.082],
    [0.045, 0.068],
    [0.06, 0.074],
    [0.022, 0.082],
    [0.012, 0.088],
  ]) {
    freckles.push(at(new THREE.SphereGeometry(0.0034, 6, 4), ...onHead(x, y)));
    freckles.push(at(new THREE.SphereGeometry(0.0034, 6, 4), ...onHead(-x * 0.95, y - 0.002)));
  }

  // a shoulder strap follows the hoodie's surface from the pack up over the shoulder and down the chest
  const hoodR = (y: number) => {
    const p: [number, number][] = [[0.1, 0.092], [0.2, 0.097], [0.25, 0.098], [0.29, 0.085], [0.318, 0.05], [0.335, 0.03]];
    if (y <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) if (y <= p[i][0]) return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (y - p[i - 1][0])) / (p[i][0] - p[i - 1][0]);
    return p[p.length - 1][1];
  };
  const strap = (x: number): THREE.BufferGeometry => {
    const zs = (y: number) => Math.sqrt(Math.max(hoodR(y) ** 2 - x * x, 0)) + 0.009;
    const pts: THREE.Vector3[] = [];
    for (let y = 0.1; y <= 0.3; y += 0.04) pts.push(new THREE.Vector3(x, y, -zs(y)));
    pts.push(new THREE.Vector3(x, 0.322, 0));
    for (let y = 0.3; y >= 0.2; y -= 0.05) pts.push(new THREE.Vector3(x, y, zs(y)));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.0085, 8, false);
  };

  const geos = {
    leg: g(limb(0.04, 0.036, 0.2)),
    shoe: g(merge([at(ellipsoid(0.036, 0.024, 0.056, 20, 12), 0, -0.258, 0.016), at(ellipsoid(0.039, 0.01, 0.06, 20, 8), 0, -0.276, 0.016)])),
    laces: g(merge([at(ellipsoid(0.016, 0.008, 0.024, 10, 6), 0, -0.239, 0.03, -0.35, 0, 0)])),
    hoodie: g(
      merge([
        lathe(
          [
            [0, -0.04],
            [0.09, -0.052],
            [0.098, -0.04],
            [0.096, 0.02],
            [0.092, 0.1],
            [0.097, 0.2],
            [0.098, 0.25],
            [0.085, 0.29],
            [0.05, 0.318],
            [0.03, 0.335],
            [0, 0.338],
          ],
          36,
          40,
        ),
        at(new THREE.TorusGeometry(0.095, 0.011, 8, 40), 0, -0.04, 0, Math.PI / 2, 0, 0),
        at(ellipsoid(0.09, 0.056, 0.066, 24, 16), 0, 0.3, -0.072, 0.35, 0, 0),
        at(new THREE.TorusGeometry(0.06, 0.017, 10, 30), 0, 0.322, -0.03, Math.PI / 2 + 0.5, 0, 0),
        at(ellipsoid(0.07, 0.042, 0.02, 20, 12), 0, 0.06, 0.087),
      ]),
    ),
    strings: g(
      merge([
        at(new THREE.CylinderGeometry(0.0035, 0.0035, 0.06, 6), 0.02, 0.255, 0.097, -0.12, 0, 0),
        at(new THREE.CylinderGeometry(0.0035, 0.0035, 0.06, 6), -0.02, 0.255, 0.097, -0.12, 0, 0),
        at(new THREE.SphereGeometry(0.006, 8, 6), 0.02, 0.222, 0.1),
        at(new THREE.SphereGeometry(0.006, 8, 6), -0.02, 0.222, 0.1),
      ]),
    ),
    pack: g(merge([
      at(new RoundedBoxGeometry(0.15, 0.17, 0.07, 4, 0.03), 0, 0.15, -0.125),
      at(ellipsoid(0.07, 0.03, 0.04, 16, 10), 0, 0.227, -0.127),
      at(new RoundedBoxGeometry(0.09, 0.055, 0.02, 3, 0.01), 0, 0.105, -0.162),
      strap(-0.045),
      strap(0.045),
    ])),
    upper: g(limb(0.031, 0.029, UPPER_ARM)),
    fore: g(merge([limb(0.029, 0.027, FORE_ARM - 0.03), at(new THREE.TorusGeometry(0.026, 0.007, 6, 18), 0, -FORE_ARM + 0.032, 0, Math.PI / 2, 0, 0)])),
    hand: g(at(ellipsoid(0.026, 0.029, 0.024, 16, 12), 0, -FORE_ARM, 0)),
    head: g(
      merge([
        at(new THREE.SphereGeometry(HEAD_R, 40, 28), 0, 0.1, 0),
        at(ellipsoid(0.012, 0.01, 0.01, 12, 8), 0, 0.084, 0.103),
        at(ellipsoid(0.016, 0.024, 0.012, 12, 8), 0.103, 0.1, 0, 0, 0.3, 0),
        at(ellipsoid(0.016, 0.024, 0.012, 12, 8), -0.103, 0.1, 0, 0, -0.3, 0),
      ]),
    ),
    hair: g(
      merge([
        at(ellipsoid(0.113, 0.088, 0.108, 36, 24), 0, 0.137, -0.014),
        at(ellipsoid(0.1, 0.085, 0.062, 28, 18), 0, 0.1, -0.058),
        at(ellipsoid(0.04, 0.058, 0.06, 16, 12), 0.084, 0.11, -0.022, 0, 0, 0.15),
        at(ellipsoid(0.04, 0.058, 0.06, 16, 12), -0.084, 0.11, -0.022, 0, 0, -0.15),
        // swept fringe
        at(ellipsoid(0.075, 0.03, 0.045, 20, 12), 0.022, 0.178, 0.066, -0.55, 0.15, -0.3),
        at(ellipsoid(0.045, 0.025, 0.04, 16, 10), -0.045, 0.172, 0.07, -0.6, -0.2, 0.35),
        ...tufts,
      ]),
    ),
    eye: g(ellipsoid(0.0125, 0.017, 0.008, 16, 12)),
    brows: g(
      merge([
        at(new THREE.CapsuleGeometry(0.0042, 0.02, 4, 8), 0.037, 0.134, 0.099, -0.3, 0.35, Math.PI / 2 + 0.12),
        at(new THREE.CapsuleGeometry(0.0042, 0.02, 4, 8), -0.037, 0.134, 0.099, -0.3, -0.35, Math.PI / 2 - 0.12),
      ]),
    ),
    freckles: g(merge(freckles)),
  };
  return { mats, geos };
});

function create({ color }: { color: string }) {
  const { kit: k, bag } = kit.acquire();
  const { mats: M, geos: G } = k;
  const hoodMat = bag.key(
    `hoodie:${color}`,
    () =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.82,
        normalMap: M.jeans.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
        sheen: 0.9,
        sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.45),
        sheenRoughness: 0.5,
      }),
  );

  const root = new THREE.Group();
  root.name = 'redhead';
  const r = makeHumanRig(root);
  for (const leg of [r.legL, r.legR]) {
    part(leg, G.leg, M.jeans);
    part(leg, G.shoe, M.sneaker);
    part(leg, G.laces, M.lace, 0, 0, 0, false);
  }
  part(r.spine, G.hoodie, hoodMat);
  part(r.spine, G.strings, M.lace, 0, 0, 0, false);
  part(r.spine, G.pack, M.canvas);
  for (const [arm, fore] of [
    [r.armL, r.foreL],
    [r.armR, r.foreR],
  ] as const) {
    part(arm, G.upper, hoodMat);
    part(fore, G.fore, hoodMat);
    part(fore, G.hand, M.skin);
  }
  part(r.head, G.head, M.skin);
  part(r.head, G.hair, M.hair);
  part(r.head, G.freckles, M.freckle, 0, 0, 0, false);
  const brows = part(r.head, G.brows, M.brow, 0, 0, 0, false);
  const eyes = [-1, 1].map((sx) => {
    const e = part(r.head, G.eye, M.eye, sx * 0.036, 0.106, 0.094, false);
    e.rotation.y = sx * 0.36;
    return e;
  });

  const pose = new HumanPose();

  return makeInstance({
    root,
    release: kit.release,
    update(_dt, s, d) {
      const p = pose.reset();
      humanBase(d, p, { stride: 0.6, bounce: 0.018, arms: 1, lean: 0.07, seed: SEED });
      const t = d.time;
      const R = d.ramp;
      let browY = 0;
      let squint = 0;

      let x: number;
      if ((x = d.r('celebrate')) >= 0) {
        // fist pump with a knee lift
        const e = env(x, 0.12, 0.8);
        const pump = bump(0.25, 0.45, x) + bump(0.5, 0.7, x);
        p.rFwd += (-1.5 + pump * 0.45) * e;
        p.rOut += 0.2 * e;
        p.rElbow += (-1.9 + pump * 0.3) * e;
        p.legLX += -0.55 * pump * R;
        p.bodyY += 0.012 * pump * R;
        p.spineX += 0.08 * pump;
        p.headX += 0.08 * pump;
        browY = 0.006 * e;
        squint = e;
      } else if ((x = d.r('disappointed')) >= 0) {
        // facepalm: head tips back, hand to forehead, slump
        const e = env(x, 0.25, 0.8);
        p.rFwd += -2.05 * e;
        p.rOut += -0.3 * e;
        p.rElbow += -2.25 * e;
        p.headX += (-0.15 * bump(0.0, 0.35, x) + 0.28 * smooth(0.25, 0.5, x)) * e;
        p.spineX += 0.12 * e;
        p.lOut += -0.06 * e;
        p.bodyY += -0.01 * e * R;
        browY = -0.004 * e;
        squint = 0.8 * smooth(0.25, 0.45, x) * e;
      } else if ((x = d.r('excited')) >= 0) {
        // jump with both arms thrown up
        const e = env(x, 0.12, 0.8);
        const jump = bump(0.12, 0.62, x);
        p.bodyY += (jump * 0.09 - bump(0.0, 0.14, x) * 0.02 - bump(0.62, 0.78, x) * 0.02) * R;
        p.legLX += -0.5 * jump;
        p.legRX += 0.35 * jump;
        p.lFwd += -2.7 * e;
        p.rFwd += -2.7 * e;
        p.lOut += 0.5 * e;
        p.rOut += 0.5 * e;
        p.lElbow += 0.15 * e;
        p.rElbow += 0.15 * e;
        p.headX += -0.15 * e;
        browY = 0.008 * e;
      } else if ((x = d.r('jailIn')) >= 0) {
        // hands up "okay, okay" — then a resigned slump
        const up = env(x, 0.12, 0.5);
        const slump = env(x, 0.45, 0.85) * smooth(0.35, 0.55, x);
        p.lFwd += -1.25 * up;
        p.rFwd += -1.25 * up;
        p.lOut += 0.6 * up;
        p.rOut += 0.6 * up;
        p.lElbow += -1.3 * up;
        p.rElbow += -1.3 * up;
        p.headX += -0.1 * up + 0.3 * slump;
        p.spineX += 0.14 * slump;
        p.lOut += -0.05 * slump;
        p.rOut += -0.05 * slump;
        browY = 0.006 * up - 0.004 * slump;
      } else if ((x = d.r('jailOut')) >= 0) {
        // brushes off the shoulder, then a little hop
        const e = env(x, 0.12, 0.6);
        const brush = Math.sin(x * TAU * 4) * 0.25 * e;
        p.rFwd += -1.05 * e;
        p.rOut += -0.65 * e + brush;
        p.rElbow += -2.0 * e;
        p.headY += 0.3 * e;
        p.headX += 0.1 * e;
        const hop = bump(0.62, 0.9, x);
        p.bodyY += hop * 0.045 * R;
        p.legLX += -0.4 * hop;
        p.legRX += 0.2 * hop;
        browY = 0.004 * e;
        squint = 0.6 * e;
      } else if ((x = d.r('bankrupt')) >= 0) {
        // knees give way, sits, head in hands
        const e = env(x, 0.2, 0.84);
        p.bodyY += (-0.22 * e + bump(0.18, 0.3, x) * 0.015) * Math.max(0.5, R);
        p.legLX += -1.5 * e;
        p.legRX += -1.4 * e;
        p.legLZ += 0.15 * e;
        p.legRZ += 0.15 * e;
        p.spineX += 0.3 * e;
        p.headX += 0.42 * e;
        const hands = env(x, 0.3, 0.82);
        p.lFwd += -1.45 * hands;
        p.rFwd += -1.45 * hands;
        p.lOut += -0.32 * hands;
        p.rOut += -0.32 * hands;
        p.lElbow += -2.2 * hands;
        p.rElbow += -2.2 * hands;
        p.breathe += Math.sin(t * 2.4) * 1.5 * e;
        browY = -0.004 * e;
        squint = e;
      } else if ((x = d.r('victory')) >= 0) {
        // air guitar solo, a spin, then a jump with arms in a V
        const guitar = env(x, 0.06, 0.5) * (1 - smooth(0.48, 0.56, x));
        p.lFwd += -0.95 * guitar;
        p.lOut += 0.45 * guitar;
        p.lElbow += -1.2 * guitar;
        p.rFwd += (-0.55 + Math.sin(x * TAU * 12) * 0.22) * guitar;
        p.rOut += -0.25 * guitar;
        p.rElbow += -1.5 * guitar;
        p.headX += Math.max(0, Math.sin(x * TAU * 5)) * 0.25 * guitar * R;
        p.spineX += 0.1 * guitar;
        p.spineZ += -0.12 * guitar;
        p.bodyY += -0.015 * guitar;
        p.bodyRY += smooth(0.5, 0.72, x) * TAU;
        const jump = bump(0.72, 0.95, x);
        const v = env(x, 0.68, 0.92) * smooth(0.6, 0.72, x);
        p.bodyY += jump * 0.08 * R;
        p.legLX += -0.5 * jump;
        p.legRX += 0.3 * jump;
        p.lFwd += -2.75 * v;
        p.rFwd += -2.75 * v;
        p.lOut += 0.55 * v;
        p.rOut += 0.55 * v;
        browY = 0.006 * v;
        squint = 0.7 * guitar;
      }

      applyHumanPose(r, p);
      brows.position.y = browY;
      const b = Math.max(blink(t, SEED), squint * 0.7);
      for (const e of eyes) e.scale.y = 1 - b * 0.88;
    },
  });
}

export const redhead: CharacterDef = {
  id: 'redhead',
  name: { de: 'Rotschopf', en: 'Redhead' },
  tagline: { de: 'Locker drauf und immer für ein Abenteuer zu haben.', en: 'Easygoing and always up for an adventure.' },
  footprint: 0.185,
  height: 0.94,
  locomotion: 'walk',
  voice: 'tap',
  create,
};
