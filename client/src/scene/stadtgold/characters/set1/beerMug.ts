// 5 · Beer mug — a little glass mug (stylised clear glass with a thick base and rim, no
// transmission pass), golden beer with rising bubbles, a domed foam head spilling over the rim, a
// seat-colour enamel badge. Hops and wobbles; the beer sloshes level-ish inside. Decorative only.

import * as THREE from 'three';
import type { CharacterDef } from '../types';
import { Spring, TAU, at, bump, ellipsoid, env, fuzzNormal, lathe, makeInstance, merge, node, part, sharedKit, smooth } from './lib';

const SEED = 7.3;
const BASE_R = 0.112;
const BUBBLES: [number, number, number][] = [
  [0.04, 0.01, 0.0],
  [-0.05, 0.035, 0.37],
  [0.01, -0.06, 0.61],
  [-0.02, 0.05, 0.83],
];

const kit = sharedKit((bag) => {
  const g = <T extends THREE.BufferGeometry>(x: T) => bag.add(x);
  const foamN = bag.add(fuzzNormal(11));
  foamN.repeat.set(3, 2);
  const mats = {
    glass: bag.add(
      new THREE.MeshPhysicalMaterial({
        color: '#eef8ff',
        roughness: 0.04,
        metalness: 0,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        ior: 1.5,
        specularIntensity: 1,
        envMapIntensity: 1.6,
      }),
    ),
    beer: bag.add(
      new THREE.MeshPhysicalMaterial({ color: '#f2a91e', emissive: '#7a4300', emissiveIntensity: 0.35, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.88 }),
    ),
    foam: bag.add(
      new THREE.MeshPhysicalMaterial({ color: '#fffaf0', roughness: 0.88, normalMap: foamN, normalScale: new THREE.Vector2(0.6, 0.6), sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.4 }),
    ),
    bubble: bag.add(new THREE.MeshStandardMaterial({ color: '#fff4d0', emissive: '#ffe7a0', emissiveIntensity: 0.4, roughness: 0.2 })),
  };
  const geos = {
    glass: g(
      lathe(
        [
          [0, 0],
          [0.1, 0],
          [0.109, 0.003],
          [0.113, 0.012],
          [0.115, 0.03],
          [0.118, 0.25],
          [0.121, 0.425],
          [0.1205, 0.437],
          [0.117, 0.442],
          [0.1125, 0.439],
          [0.11, 0.425],
          [0.1065, 0.25],
          [0.103, 0.055],
          [0.095, 0.045],
          [0, 0.043],
        ],
        56,
      ),
    ),
    handle: g(at(new THREE.TorusGeometry(0.068, 0.016, 14, 32, Math.PI), 0.108, 0.24, 0, 0, 0, -Math.PI / 2, [1.45, 1, 1])),
    // beer, pivoted at the middle of the liquid (y = 0.2)
    beer: g(
      lathe(
        [
          [0, -0.156],
          [0.095, -0.156],
          [0.0995, -0.148],
          [0.1015, 0.17],
          [0, 0.17],
        ],
        40,
      ),
    ),
    foam: g(
      merge([
        lathe(
          [
            [0, 0.16],
            [0.1015, 0.16],
            [0.104, 0.228],
            [0.119, 0.243],
            [0.124, 0.262],
            [0.113, 0.285],
            [0.08, 0.303],
            [0.03, 0.311],
            [0, 0.312],
          ],
          40,
          28,
        ),
        ...[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * TAU + 0.4;
          return at(ellipsoid(0.042, 0.034, 0.042, 16, 12), Math.sin(a) * 0.075, 0.272 + (i % 2) * 0.01, Math.cos(a) * 0.075);
        }),
        at(ellipsoid(0.05, 0.035, 0.05, 18, 12), 0.01, 0.3, -0.01),
      ]).translate(0, -0.17, 0),
    ),
    drip: g(merge([at(ellipsoid(0.02, 0.045, 0.014, 14, 12), 0, -0.04, 0), at(new THREE.SphereGeometry(0.019, 14, 10), 0, -0.072, 0.002)])),
    bubble: g(new THREE.SphereGeometry(0.0075, 10, 8)),
    badge: g(new THREE.CylinderGeometry(0.1195, 0.1195, 0.085, 18, 1, true, -0.48, 0.96).translate(0, 0.21, 0)),
    badgeRim: g(
      merge([
        new THREE.CylinderGeometry(0.1205, 0.1205, 0.006, 18, 1, true, -0.5, 1.0).translate(0, 0.255, 0),
        new THREE.CylinderGeometry(0.1185, 0.1185, 0.006, 18, 1, true, -0.5, 1.0).translate(0, 0.165, 0),
      ]),
    ),
  };
  return { mats, geos };
});

function create({ color }: { color: string }) {
  const { kit: k, bag } = kit.acquire();
  const { mats: M, geos: G } = k;
  const badgeMat = bag.key(`badge:${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }));
  const goldMat = bag.key('gold', () => new THREE.MeshPhysicalMaterial({ color: '#e2b75a', metalness: 1, roughness: 0.25, side: THREE.DoubleSide }));

  const root = new THREE.Group();
  root.name = 'beerMug';
  const tip = node(root); // rotates about a point on the base rim (tipping, coin wobble)
  const mug = node(tip); // squash & stretch, hops
  const glass = part(mug, G.glass, M.glass);
  glass.renderOrder = 2;
  const handle = part(mug, G.handle, M.glass);
  handle.renderOrder = 2;
  part(mug, G.badge, badgeMat, 0, 0, 0, false);
  part(mug, G.badgeRim, goldMat, 0, 0, 0, false);
  const beer = node(mug, 0, 0.2, 0);
  const beerMesh = part(beer, G.beer, M.beer, 0, 0, 0, false);
  beerMesh.renderOrder = 1;
  const foam = node(beer, 0, 0.17, 0);
  part(foam, G.foam, M.foam);
  const drip = node(mug, -0.072, 0.44, 0.1);
  drip.rotation.set(0.12, 0, 0.1);
  part(drip, G.drip, M.foam, 0, 0, 0, false);
  const bubbles = BUBBLES.map(([x, z]) => part(beer, G.bubble, M.bubble, x, 0, z, false));

  const wobX = new Spring(110, 5);
  const wobZ = new Spring(110, 5);
  const sloshX = new Spring(60, 4);
  const sloshZ = new Spring(60, 4);
  const foamY = new Spring(150, 7);
  const q = new THREE.Quaternion();
  const eul = new THREE.Euler();
  const P = new THREE.Vector3();
  const RP = new THREE.Vector3();
  let airSeen = 0;
  let prevAir = 0;
  let prevHop = 0;
  let bubbleT = 0;

  return makeInstance({
    root,
    release: kit.release,
    update(dt, s, d) {
      const t = d.time;
      const a = d.amp;
      const R = d.ramp;
      airSeen = Math.max(d.air > 0.02 ? 1 : 0, airSeen - dt * 0.8);
      const own = d.move * (1 - airSeen);
      // own little hops (two per board space) when the integration is not hopping us already
      const h = (d.steps * 2) % 1;
      let hopY = Math.sin(Math.PI * h) * 0.055 * own * a;
      const contact = (1 - smooth(0, 0.14, Math.min(h, 1 - h))) * own;
      let sy = 1 + Math.sin(t * 1.5 + SEED) * 0.006 * a - contact * 0.07 * a + (Math.sin(Math.PI * h) * 0.04 * own + d.air * 0.05) * a;
      let rx = 0.07 * d.move * a;
      let rz = -d.turn * 0.04 * d.move;
      let tipX = 0;
      let tipZ = 0;
      let slideZ = 0;
      let foamS = 1 + Math.sin(t * 2.1) * 0.012 * a;
      let level = 1;
      let dripS = 0.6 + 0.08 * Math.sin(t * 0.8);
      let bubbleSpeed = 0.35 + 0.15 * d.active;
      let spinY = 0;

      // landing kicks
      if (prevAir > 0.15 && d.air < 0.05) {
        wobX.v += 2.2 * a;
        foamY.v -= 0.8 * a;
      }
      prevAir = d.air;
      if (own > 0.2 && prevHop > 0.02 && hopY <= 0.004) {
        wobZ.v += (Math.sin(t * 13) > 0 ? 1.4 : -1.4) * a;
        foamY.v -= 0.5 * a;
      }
      prevHop = hopY;

      let x: number;
      if ((x = d.r('celebrate')) >= 0) {
        // "Prost!" — two clinking tilts toward the table
        const c = bump(0.12, 0.42, x) + bump(0.48, 0.78, x);
        tipX += 0.32 * c * R;
        foamS += 0.12 * env(x, 0.1, 0.8);
        bubbleSpeed += 1.2 * env(x);
        sy += 0.03 * bump(0.0, 0.15, x) * R;
      } else if ((x = d.r('disappointed')) >= 0) {
        const e = env(x, 0.3, 0.8);
        foamS -= 0.4 * e;
        level -= 0.1 * e;
        tipZ += 0.12 * e * R;
        sy -= 0.05 * e * R;
        bubbleSpeed *= 1 - 0.8 * e;
        dripS *= 1 - e;
      } else if ((x = d.r('excited')) >= 0) {
        const e = env(x, 0.1, 0.85);
        hopY += (bump(0.04, 0.36, x) + bump(0.42, 0.74, x) * 0.8) * 0.07 * R;
        sy += (bump(0.04, 0.36, x) + bump(0.42, 0.74, x)) * 0.06 * R - (bump(0.36, 0.44, x) + bump(0.74, 0.84, x)) * 0.1 * R;
        dripS = dripS + 1.5 * e;
        foamS += 0.18 * e;
        bubbleSpeed += 2 * e;
        rz += Math.sin(x * TAU * 3) * 0.08 * e * R;
      } else if ((x = d.r('jailIn')) >= 0) {
        const e = env(x, 0.2, 0.85);
        sy -= 0.12 * e * R;
        slideZ -= 0.04 * e;
        foamS -= 0.3 * e;
        tipX -= 0.08 * e;
        bubbleSpeed *= 1 - 0.9 * e;
      } else if ((x = d.r('jailOut')) >= 0) {
        const e = env(x, 0.05, 0.7);
        hopY += bump(0.05, 0.45, x) * 0.07 * R;
        sy += (bump(0.05, 0.4, x) * 0.12 - bump(0.45, 0.6, x) * 0.08) * R;
        foamS += 0.2 * e;
        bubbleSpeed += 1.5 * e;
      } else if ((x = d.r('bankrupt')) >= 0) {
        // tips over onto its side, beer level drops, then rights itself with a bounce
        const fall = smooth(0.08, 0.3, x) * (1 - smooth(0.72, 0.9, x));
        const bounce = bump(0.3, 0.4, x) * 0.12 + bump(0.9, 1, x) * 0.05;
        tipZ += (1.32 * fall - bounce) * Math.max(0.4, R);
        level -= 0.45 * smooth(0.2, 0.45, x) * (1 - smooth(0.8, 1, x));
        foamS -= 0.6 * smooth(0.15, 0.4, x) * (1 - smooth(0.8, 1, x));
        dripS *= 1 - env(x, 0.1, 0.9);
        bubbleSpeed = 0;
      } else if ((x = d.r('victory')) >= 0) {
        // coin-style wobble around the base rim, then a proud hop
        const e = env(x, 0.1, 0.7) * R;
        const w = x * TAU * 3.5;
        tipX += Math.sin(w) * 0.2 * e;
        tipZ += Math.cos(w) * 0.2 * e;
        spinY = smooth(0.05, 0.75, x) * TAU;
        hopY += bump(0.75, 0.95, x) * 0.09 * R;
        sy += (bump(0.72, 0.8, x) * -0.1 + bump(0.78, 0.92, x) * 0.1) * R;
        foamS += 0.2 * env(x, 0.1, 0.9);
        bubbleSpeed += 2.5 * env(x);
        dripS += env(x, 0.2, 0.8);
      }

      // wobble springs: settle toward the lean, ring after kicks
      const wx = wobX.step(dt, rx);
      const wz = wobZ.step(dt, rz);
      const ax = tipX;
      const az = tipZ;
      const len = Math.hypot(ax, az);
      // tip about a point on the base rim in the direction of the tilt
      if (len > 1e-4) P.set((-az / len) * BASE_R * Math.sin(Math.min(1, len * 4)), 0, (ax / len) * BASE_R * Math.sin(Math.min(1, len * 4)));
      else P.set(0, 0, 0);
      eul.set(ax, 0, az);
      q.setFromEuler(eul);
      RP.copy(P).applyQuaternion(q);
      tip.quaternion.copy(q);
      tip.position.set(P.x - RP.x, P.y - RP.y, P.z - RP.z + slideZ);

      mug.position.y = hopY;
      mug.rotation.set(wx, spinY, wz);
      const sq = Math.max(0.7, sy);
      const side = 1 / Math.sqrt(sq);
      mug.scale.set(side, sq, side);

      // beer stays roughly level: counter-rotate with a lagging slosh
      const sx = sloshX.step(dt, -(wx + ax) * 0.6);
      const sz = sloshZ.step(dt, -(wz + az) * 0.6);
      beer.rotation.set(sx, 0, sz);
      beer.scale.set(1, level, 1);
      beer.position.y = 0.2 - (1 - level) * 0.156;
      const fy = foamY.step(dt, 0);
      foam.scale.set(foamS * (1 - fy * 2), Math.max(0.2, foamS) * (1 + fy * 3) / level, foamS * (1 - fy * 2));
      drip.scale.set(1, Math.max(0.01, dripS), 1);
      drip.visible = dripS > 0.03;

      bubbleT += dt * bubbleSpeed * (0.4 + 0.6 * a);
      bubbles.forEach((b, i) => {
        const ph = (bubbleT + BUBBLES[i][2]) % 1;
        b.position.y = -0.14 + ph * 0.3;
        b.scale.setScalar(0.6 + ph * 0.6);
      });
    },
  });
}

export const beerMug: CharacterDef = {
  id: 'beerMug',
  name: { de: 'Bierkrug', en: 'Beer Mug' },
  tagline: { de: 'Hat immer etwas zu feiern. Prost!', en: 'Always has something to celebrate. Cheers!' },
  footprint: 0.19,
  height: 0.53,
  locomotion: 'hop',
  voice: 'glass',
  create,
};
