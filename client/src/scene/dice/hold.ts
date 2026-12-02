// The die in the hand: it follows a target point (under the pointer, or along an automatic
// gesture) through a spring-damper, so it lags, overshoots and swings like something with weight.
// Its spin is driven by the hand: moving rolls it in the palm, swirls make it tumble around a
// turning axis, sharp shakes and direction changes kick it. On release the hand's velocity over the
// last ~80 ms becomes the throw.

import * as THREE from 'three';
import {
  DIE_HALF,
  HOLD_LIMIT,
  MAX_SPIN,
  MAX_THROW_SPEED,
  MIN_THROW_SPEED,
  surfaceAt,
} from './constants';
import type { ReleaseState } from './physics';

const K = 210; // spring stiffness (1/s²)
const C = 2 * Math.sqrt(K) * 0.5; // underdamped: a little swing
const UP = new THREE.Vector3(0, 1, 0);
const VEL_WINDOW = 0.08; // s
const HISTORY = 0.3; // s

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const dq = new THREE.Quaternion();

export interface HoldStep {
  /** shake intensity 0..1 when the die knocks against the palm this step (for the rattle), else 0 */
  knock: number;
}

export class HoldController {
  pos: THREE.Vector3;
  vel = new THREE.Vector3();
  quat: THREE.Quaternion;
  angVel = new THREE.Vector3();
  target: THREE.Vector3;
  time = 0;

  private handVel = new THREE.Vector3();
  private handAcc = new THREE.Vector3();
  private prevTarget: THREE.Vector3;
  private prevAccDir = new THREE.Vector3();
  private history: { t: number; p: THREE.Vector3 }[] = [];
  private rng: () => number;

  constructor(pos: THREE.Vector3, quat: THREE.Quaternion, rng: () => number = Math.random) {
    this.pos = pos.clone();
    this.quat = quat.clone();
    this.target = pos.clone();
    this.prevTarget = pos.clone();
    this.rng = rng;
  }

  setTarget(p: THREE.Vector3) {
    this.target.set(
      THREE.MathUtils.clamp(p.x, -HOLD_LIMIT, HOLD_LIMIT),
      p.y,
      THREE.MathUtils.clamp(p.z, -HOLD_LIMIT, HOLD_LIMIT),
    );
  }

  /** Advance by dt seconds (call with small steps, ≤ 1/60). */
  step(dt: number): HoldStep {
    if (dt <= 0) return { knock: 0 };
    this.time += dt;
    const t = this.time;

    // hand velocity / acceleration (smoothed)
    tmp.subVectors(this.target, this.prevTarget).divideScalar(dt);
    this.prevTarget.copy(this.target);
    tmp2.copy(this.handVel);
    this.handVel.lerp(tmp, 1 - Math.exp(-dt * 30));
    tmp2.subVectors(this.handVel, tmp2).divideScalar(dt);
    this.handAcc.lerp(tmp2, 1 - Math.exp(-dt * 25));
    this.history.push({ t, p: this.target.clone() });
    while (this.history.length > 2 && this.history[0].t < t - HISTORY) this.history.shift();

    // spring-damper towards the hand
    tmp.subVectors(this.target, this.pos).multiplyScalar(K).addScaledVector(this.vel, -C);
    this.vel.addScaledVector(tmp, dt);
    this.pos.addScaledVector(this.vel, dt);
    const lim = HOLD_LIMIT + 0.3;
    if (Math.abs(this.pos.x) > lim) {
      this.pos.x = Math.sign(this.pos.x) * lim;
      this.vel.x *= -0.3;
    }
    if (Math.abs(this.pos.z) > lim) {
      this.pos.z = Math.sign(this.pos.z) * lim;
      this.vel.z *= -0.3;
    }
    const floor = surfaceAt(this.pos.x, this.pos.z) + DIE_HALF * 1.05;
    if (this.pos.y < floor) {
      this.pos.y = floor;
      if (this.vel.y < 0) this.vel.y = 0;
    }

    // spin from the hand: rolling in the palm + kicks from acceleration
    const want = tmp.crossVectors(UP, this.vel).multiplyScalar(0.9 / DIE_HALF * 0.35);
    want.addScaledVector(tmp2.crossVectors(UP, this.handAcc), 0.012);
    this.angVel.lerp(want, 1 - Math.exp(-dt * 4));

    let knock = 0;
    const acc = this.handAcc.length();
    if (acc > 35) {
      // shaking: the die knocks around in the hand
      const dir = tmp2.copy(this.handAcc).divideScalar(acc);
      const reversed = dir.dot(this.prevAccDir) < -0.1;
      this.prevAccDir.copy(dir);
      const s = Math.min(1, acc / 260);
      this.angVel.x += (this.rng() - 0.5) * s * 40 * dt * 6;
      this.angVel.y += (this.rng() - 0.5) * s * 40 * dt * 6;
      this.angVel.z += (this.rng() - 0.5) * s * 40 * dt * 6;
      this.pos.x += (this.rng() - 0.5) * 0.02 * s;
      this.pos.z += (this.rng() - 0.5) * 0.02 * s;
      if (reversed) knock = s;
    }
    // a resting hand still breathes a little
    this.angVel.x += Math.sin(t * 1.7) * 0.02;
    this.angVel.z += Math.cos(t * 1.3) * 0.02;
    if (this.angVel.length() > MAX_SPIN) this.angVel.setLength(MAX_SPIN);

    const w = this.angVel.length();
    if (w > 1e-5) {
      dq.setFromAxisAngle(tmp.copy(this.angVel).divideScalar(w), w * dt);
      this.quat.premultiply(dq).normalize();
    }
    return { knock };
  }

  /** Hand velocity over the last ~80 ms. */
  handVelocity(out = new THREE.Vector3()): THREE.Vector3 {
    const h = this.history;
    if (h.length < 2) return out.set(0, 0, 0);
    const last = h[h.length - 1];
    let first = h[0];
    for (let i = h.length - 1; i >= 0; i--) {
      first = h[i];
      if (last.t - h[i].t >= VEL_WINDOW) break;
    }
    const dt = last.t - first.t;
    if (dt < 1e-4) return out.set(0, 0, 0);
    return out.subVectors(last.p, first.p).divideScalar(dt);
  }

  /** The throw: position, orientation and velocities when the hand opens. */
  release(): ReleaseState {
    const v = this.handVelocity().multiplyScalar(0.85).addScaledVector(this.vel, 0.3);
    v.y = 0;
    let speed = v.length();
    if (speed < MIN_THROW_SPEED) {
      // barely moved: a gentle roll, towards the board centre
      const dir = tmp.set(-this.pos.x, 0, -this.pos.z);
      if (dir.lengthSq() < 0.01) dir.set(this.rng() - 0.5, 0, this.rng() - 0.5);
      dir.normalize();
      v.addScaledVector(dir, MIN_THROW_SPEED - speed);
      speed = v.length();
    }
    if (speed > MAX_THROW_SPEED) v.multiplyScalar(MAX_THROW_SPEED / speed);
    speed = Math.min(speed, MAX_THROW_SPEED);
    // the hand opens slightly upwards; hard throws go flatter and get slammed down a bit
    v.y = 0.9 + 0.12 * speed - (speed > 11 ? (speed - 11) * 0.35 : 0);

    // fingers roll the die off: spin about the axis across the throw direction, plus the hand's spin
    const w = tmp2.crossVectors(UP, v).normalize().multiplyScalar(speed * 0.9 + 2);
    w.add(this.angVel);
    w.x += (this.rng() - 0.5) * 6;
    w.y += (this.rng() - 0.5) * 6;
    w.z += (this.rng() - 0.5) * 6;
    if (w.length() > MAX_SPIN) w.setLength(MAX_SPIN);

    return { p: this.pos.clone(), q: this.quat.clone(), v: v.clone(), w: w.clone() };
  }
}
