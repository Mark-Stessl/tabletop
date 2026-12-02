// Shared skeleton + base motion for the two human figures (traveler, redhead). Characters hang
// their own meshes on the groups and add their reactions on top of the base pose.
//
// Rig (body-local, figure faces +z, its left is +x):
//   body (hips, y = HIP_Y) ─ spine ─ head (neck)
//                         │        └ armL / armR (shoulder) ─ foreL / foreR (elbow)
//                         └ legL / legR (hip joints)

import * as THREE from 'three';
import { TAU, wander, type Driver } from './lib';

export const HIP_Y = 0.29;
export const SHOULDER = { x: 0.093, y: 0.268 };
export const NECK_Y = 0.318;
export const UPPER_ARM = 0.1;
export const FORE_ARM = 0.088;
export const LEG_X = 0.047;

export interface HumanRig {
  body: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  foreL: THREE.Group;
  foreR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
}

export function makeHumanRig(root: THREE.Object3D): HumanRig {
  const g = (p: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const n = new THREE.Group();
    n.position.set(x, y, z);
    p.add(n);
    return n;
  };
  const body = g(root, 0, HIP_Y, 0);
  const spine = g(body);
  const head = g(spine, 0, NECK_Y, 0);
  const armL = g(spine, SHOULDER.x, SHOULDER.y, 0);
  const armR = g(spine, -SHOULDER.x, SHOULDER.y, 0);
  const foreL = g(armL, 0, -UPPER_ARM - 0.012, 0);
  const foreR = g(armR, 0, -UPPER_ARM - 0.012, 0);
  const legL = g(body, LEG_X, 0, 0);
  const legR = g(body, -LEG_X, 0, 0);
  return { body, spine, head, armL, armR, foreL, foreR, legL, legR };
}

/** Additive pose. Arms: `fwd` < 0 swings the arm forward/up, `out` > 0 lifts it sideways, `elbow` < 0 bends forward. */
export class HumanPose {
  bodyX = 0;
  bodyY = 0;
  bodyZ = 0;
  bodyRX = 0;
  bodyRY = 0;
  bodyRZ = 0;
  spineX = 0;
  spineY = 0;
  spineZ = 0;
  breathe = 0;
  headX = 0;
  headY = 0;
  headZ = 0;
  lFwd = 0;
  lOut = 0;
  lTwist = 0;
  lElbow = 0;
  rFwd = 0;
  rOut = 0;
  rTwist = 0;
  rElbow = 0;
  legLX = 0;
  legRX = 0;
  legLZ = 0;
  legRZ = 0;

  reset(): this {
    this.bodyX = this.bodyY = this.bodyZ = this.bodyRX = this.bodyRY = this.bodyRZ = 0;
    this.spineX = this.spineY = this.spineZ = this.breathe = 0;
    this.headX = this.headY = this.headZ = 0;
    this.lFwd = this.lOut = this.lTwist = this.lElbow = 0;
    this.rFwd = this.rOut = this.rTwist = this.rElbow = 0;
    this.legLX = this.legRX = this.legLZ = this.legRZ = 0;
    return this;
  }
}

export interface HumanStyle {
  /** stride swing (rad) */
  stride: number;
  /** vertical bounce per step */
  bounce: number;
  /** arm swing factor */
  arms: number;
  /** forward lean while walking */
  lean: number;
  seed: number;
}

/** idle (breathing, weight shift, glances) + walk cycle + hop pose */
export function humanBase(d: Driver, p: HumanPose, st: HumanStyle): { gait: number; walk: number } {
  const t = d.time;
  const a = d.amp;
  const walk = d.move * (1 - d.air * 0.85);
  const still = 1 - d.move;
  const g = d.steps * TAU * 2;
  const sw = Math.sin(g);

  // idle
  p.breathe = Math.sin(t * 1.7 + st.seed) * a;
  p.bodyX += Math.sin(t * 0.45 + st.seed) * 0.005 * a * still;
  p.bodyRZ += Math.sin(t * 0.45 + st.seed) * 0.018 * a * still;
  p.headY += wander(t * 0.8, st.seed) * 0.32 * a * still;
  p.headX += (wander(t * 0.6, st.seed + 4) * 0.07 - 0.02) * a * still;
  p.headZ += wander(t * 0.5, st.seed + 9) * 0.05 * a * still;
  const sway = Math.sin(t * 1.7 + st.seed + 0.6) * 0.03 * a;
  p.lOut += 0.08 + sway * 0.5;
  p.rOut += 0.08 + sway * 0.5;
  p.lElbow += -0.18 - sway;
  p.rElbow += -0.18 - sway;
  // a little extra life while it is this player's turn
  p.bodyY += Math.max(0, Math.sin(t * 3.2)) * 0.004 * d.active * a * still;

  // walk
  p.legLX += sw * st.stride * walk;
  p.legRX += -sw * st.stride * walk;
  p.lFwd += sw * st.stride * st.arms * 0.8 * walk;
  p.rFwd += -sw * st.stride * st.arms * 0.8 * walk;
  p.lElbow += -0.25 * walk;
  p.rElbow += -0.25 * walk;
  p.bodyY += (Math.abs(Math.cos(g)) * st.bounce - st.bounce * 0.4) * walk * a;
  p.bodyRZ += sw * 0.025 * walk * a;
  p.spineY += sw * 0.09 * walk * a;
  p.headY += -sw * 0.06 * walk * a;
  p.spineX += st.lean * walk;

  // hop: tuck legs, open arms
  const air = d.air;
  p.legLX += -0.45 * air;
  p.legRX += 0.2 * air;
  p.lOut += 0.35 * air;
  p.rOut += 0.35 * air;
  p.lElbow += -0.3 * air;
  p.rElbow += -0.3 * air;
  p.spineX += 0.06 * air;

  // lean into turns
  p.bodyRZ += -d.turn * 0.035 * d.move;
  return { gait: g, walk };
}

export function applyHumanPose(r: HumanRig, p: HumanPose): void {
  r.body.position.set(p.bodyX, HIP_Y + p.bodyY, p.bodyZ);
  r.body.rotation.set(p.bodyRX, p.bodyRY, p.bodyRZ);
  r.spine.rotation.set(p.spineX, p.spineY, p.spineZ);
  const b = 1 + p.breathe * 0.012;
  r.spine.scale.set(1 + p.breathe * 0.008, b, 1 + p.breathe * 0.008);
  r.head.rotation.set(p.headX, p.headY, p.headZ);
  r.head.scale.set(1 / (1 + p.breathe * 0.008), 1 / b, 1 / (1 + p.breathe * 0.008));
  r.armL.rotation.set(p.lFwd, p.lTwist, p.lOut);
  r.armR.rotation.set(p.rFwd, -p.rTwist, -p.rOut);
  r.foreL.rotation.set(p.lElbow, 0, 0);
  r.foreR.rotation.set(p.rElbow, 0, 0);
  r.legL.rotation.set(p.legLX, 0, p.legLZ);
  r.legR.rotation.set(p.legRX, 0, -p.legRZ);
}

/** shared human face bits */
export function eyeMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color: '#231a15', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
}
export function skinMaterial(color: string): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#ffd9c4'), sheenRoughness: 0.6 });
}
