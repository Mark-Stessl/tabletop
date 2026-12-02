// Several dice in one hand. The palm follows a target point (under the pointer, or along an
// automatic gesture) through a spring-damper, so it lags, overshoots and swings like a real hand.
// The dice sit loosely in a small invisible cup around the palm: each is pulled softly to its spot,
// lags behind when the hand accelerates, knocks against the cup wall and against the other die (both
// give a knock strength for the rattle sounds) and spins from rolling in the palm and from every
// knock. On release the hand's velocity over the last ~80 ms becomes the throw of every die.

import * as THREE from 'three';
import {
  DIE_HALF,
  HOLD_LIMIT,
  MAX_SPIN,
  MAX_THROW_SPEED,
  MIN_GAP,
  MIN_THROW_SPEED,
  surfaceAt,
} from './constants';
import type { ReleaseState } from './physics';

const K = 210; // palm spring stiffness (1/s²)
const C = 2 * Math.sqrt(K) * 0.5; // underdamped: a little swing
/** dice to their spot in the palm: soft, so they slosh when the hand moves */
const KD = 70;
const CD = 2 * Math.sqrt(KD) * 0.55;
/** dice centres stay within this distance of the palm centre */
const CUP_R = 0.52;
const WALL_BOUNCE = 0.35;
const DIE_BOUNCE = 0.5;
const UP = new THREE.Vector3(0, 1, 0);
const VEL_WINDOW = 0.08; // s
const HISTORY = 0.3; // s

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const rel = new THREE.Vector3();
const nrm = new THREE.Vector3();
const dq = new THREE.Quaternion();

export interface HandDie {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  quat: THREE.Quaternion;
  angVel: THREE.Vector3;
  /** resting spot relative to the palm */
  slot: THREE.Vector3;
}

export interface HandStep {
  /** strongest knock of a die against the hand this step, 0..1 */
  knock: number;
  /** strongest die-against-die clack this step, 0..1 */
  clack: number;
}

export class HandController {
  readonly palm: THREE.Vector3;
  readonly palmVel = new THREE.Vector3();
  readonly dice: HandDie[];
  target: THREE.Vector3;
  time = 0;

  private handVel = new THREE.Vector3();
  private handAcc = new THREE.Vector3();
  private prevTarget: THREE.Vector3;
  private history: { t: number; p: THREE.Vector3 }[] = [];
  private rng: () => number;

  /** `pos` / `quat`: where the dice are now (they are picked up from there) */
  constructor(pos: THREE.Vector3[], quat: THREE.Quaternion[], rng: () => number = Math.random) {
    this.rng = rng;
    const centre = new THREE.Vector3();
    for (const p of pos) centre.add(p);
    centre.divideScalar(Math.max(1, pos.length));
    this.palm = centre.clone();
    this.target = centre.clone();
    this.prevTarget = centre.clone();
    const n = pos.length;
    this.dice = pos.map((p, i) => {
      // side by side across the palm, a little staggered
      const a = n > 1 ? (i / n) * Math.PI * 2 + 0.4 : 0;
      const slot = n > 1 ? new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(MIN_GAP * 0.55) : new THREE.Vector3();
      slot.y = (i % 2) * 0.06;
      return { pos: p.clone(), vel: new THREE.Vector3(), quat: quat[i].clone(), angVel: new THREE.Vector3(), slot };
    });
  }

  setTarget(p: THREE.Vector3) {
    this.target.set(
      THREE.MathUtils.clamp(p.x, -HOLD_LIMIT, HOLD_LIMIT),
      p.y,
      THREE.MathUtils.clamp(p.z, -HOLD_LIMIT, HOLD_LIMIT),
    );
  }

  /** Advance by dt seconds (call with small steps, ≤ 1/60). */
  step(dt: number): HandStep {
    const out: HandStep = { knock: 0, clack: 0 };
    if (dt <= 0) return out;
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

    // the palm: spring-damper towards the hand target
    tmp.subVectors(this.target, this.palm).multiplyScalar(K).addScaledVector(this.palmVel, -C);
    this.palmVel.addScaledVector(tmp, dt);
    this.palm.addScaledVector(this.palmVel, dt);
    const lim = HOLD_LIMIT + 0.3;
    if (Math.abs(this.palm.x) > lim) {
      this.palm.x = Math.sign(this.palm.x) * lim;
      this.palmVel.x *= -0.3;
    }
    if (Math.abs(this.palm.z) > lim) {
      this.palm.z = Math.sign(this.palm.z) * lim;
      this.palmVel.z *= -0.3;
    }
    const palmFloor = surfaceAt(this.palm.x, this.palm.z) + DIE_HALF * 1.1;
    if (this.palm.y < palmFloor) {
      this.palm.y = palmFloor;
      if (this.palmVel.y < 0) this.palmVel.y = 0;
    }

    const shake = Math.min(1, this.handAcc.length() / 260);
    // a resting hand slowly turns the dice spots: they never look frozen
    const turn = dt * (0.35 + shake * 3);
    const cs = Math.cos(turn);
    const sn = Math.sin(turn);

    for (const d of this.dice) {
      d.slot.set(d.slot.x * cs - d.slot.z * sn, d.slot.y, d.slot.x * sn + d.slot.z * cs);
      // soft pull to the spot in the palm, damped relative to the palm (they ride along)
      tmp.addVectors(this.palm, d.slot).sub(d.pos).multiplyScalar(KD);
      rel.subVectors(d.vel, this.palmVel);
      tmp.addScaledVector(rel, -CD);
      d.vel.addScaledVector(tmp, dt);
      d.pos.addScaledVector(d.vel, dt);

      // the cup: knock against the hand
      rel.subVectors(d.pos, this.palm);
      const r = rel.length();
      if (r > CUP_R) {
        nrm.copy(rel).divideScalar(r);
        d.pos.copy(this.palm).addScaledVector(nrm, CUP_R);
        tmp.subVectors(d.vel, this.palmVel);
        const vn = tmp.dot(nrm);
        if (vn > 0) {
          d.vel.addScaledVector(nrm, -(1 + WALL_BOUNCE) * vn);
          const s = Math.min(1, vn / 7);
          if (s > 0.08) {
            out.knock = Math.max(out.knock, s);
            this.kick(d, s);
          }
        }
      }
      const floor = surfaceAt(d.pos.x, d.pos.z) + DIE_HALF * 1.05;
      if (d.pos.y < floor) {
        d.pos.y = floor;
        if (d.vel.y < 0) d.vel.y = 0;
      }
    }

    // die against die
    for (let i = 0; i < this.dice.length; i++) {
      for (let j = i + 1; j < this.dice.length; j++) {
        const a = this.dice[i];
        const b = this.dice[j];
        nrm.subVectors(b.pos, a.pos);
        const dist = nrm.length();
        if (dist >= MIN_GAP) continue;
        if (dist < 1e-4) nrm.set(1, 0, 0);
        else nrm.divideScalar(dist);
        const push = (MIN_GAP - dist) / 2;
        a.pos.addScaledVector(nrm, -push);
        b.pos.addScaledVector(nrm, push);
        const vn = tmp.subVectors(b.vel, a.vel).dot(nrm);
        if (vn < 0) {
          const j2 = (-(1 + DIE_BOUNCE) * vn) / 2;
          a.vel.addScaledVector(nrm, -j2);
          b.vel.addScaledVector(nrm, j2);
          const s = Math.min(1, -vn / 6);
          if (s > 0.06) {
            out.clack = Math.max(out.clack, s);
            this.kick(a, s);
            this.kick(b, s);
          }
        }
      }
    }

    // spin: rolling in the palm, and a gentle breathing so the dice never look frozen
    for (const d of this.dice) {
      const want = tmp.crossVectors(UP, d.vel).multiplyScalar(0.3 / DIE_HALF);
      want.addScaledVector(tmp2.crossVectors(UP, this.handAcc), 0.01);
      d.angVel.lerp(want, 1 - Math.exp(-dt * 4));
      d.angVel.x += Math.sin(t * 1.7 + d.slot.x * 5) * 0.02;
      d.angVel.z += Math.cos(t * 1.3 + d.slot.z * 5) * 0.02;
      if (d.angVel.length() > MAX_SPIN) d.angVel.setLength(MAX_SPIN);
      const w = d.angVel.length();
      if (w > 1e-5) {
        dq.setFromAxisAngle(tmp.copy(d.angVel).divideScalar(w), w * dt);
        d.quat.premultiply(dq).normalize();
      }
    }
    return out;
  }

  /** a knock makes the die tumble */
  private kick(d: HandDie, s: number) {
    const k = s * 14;
    d.angVel.x += (this.rng() - 0.5) * k;
    d.angVel.y += (this.rng() - 0.5) * k;
    d.angVel.z += (this.rng() - 0.5) * k;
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

  /** The throw: every die's position, orientation and velocities when the hand opens. */
  release(): ReleaseState[] {
    const v = this.handVelocity().multiplyScalar(0.85).addScaledVector(this.palmVel, 0.3);
    v.y = 0;
    let speed = v.length();
    if (speed < MIN_THROW_SPEED) {
      // barely moved: a gentle roll, towards the board centre
      const dir = tmp.set(-this.palm.x, 0, -this.palm.z);
      if (dir.lengthSq() < 0.01) dir.set(this.rng() - 0.5, 0, this.rng() - 0.5);
      dir.normalize();
      v.addScaledVector(dir, MIN_THROW_SPEED - speed);
      speed = v.length();
    }
    if (speed > MAX_THROW_SPEED) v.multiplyScalar(MAX_THROW_SPEED / speed);
    speed = Math.min(speed, MAX_THROW_SPEED);
    const side = tmp2.crossVectors(UP, v).normalize();

    return this.dice.map((d, i) => {
      // each die keeps a little of its own slosh, and they part slightly as the hand opens
      const own = rel.subVectors(d.vel, this.palmVel).multiplyScalar(0.3);
      own.y = 0;
      const dv = v.clone().add(own);
      const spread = (i - (this.dice.length - 1) / 2) * (0.35 + speed * 0.05);
      dv.addScaledVector(side, spread * (0.7 + this.rng() * 0.6));
      dv.multiplyScalar(0.92 + this.rng() * 0.16);
      const sp = Math.min(MAX_THROW_SPEED, dv.length());
      // the hand opens slightly upwards; hard throws go flatter and get slammed down a bit
      dv.y = 0.9 + 0.12 * sp - (sp > 12 ? (sp - 12) * 0.35 : 0);

      // fingers roll the dice off: spin about the axis across the throw, plus the hand's spin
      const w = new THREE.Vector3().crossVectors(UP, dv).normalize().multiplyScalar(sp * 0.9 + 2);
      w.add(d.angVel);
      w.x += (this.rng() - 0.5) * 7;
      w.y += (this.rng() - 0.5) * 7;
      w.z += (this.rng() - 0.5) * 7;
      if (w.length() > MAX_SPIN) w.setLength(MAX_SPIN);
      return { p: d.pos.clone(), q: d.quat.clone(), v: dv, w };
    });
  }
}

