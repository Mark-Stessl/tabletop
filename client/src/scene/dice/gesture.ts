// Automatic throws (Roll button / Space, bots, older clients): a short, slightly random hand
// gesture fed into the same HoldController as a real pointer — pick up, a swirl or a shake, a
// small wind-up and a flick towards the board. The release then comes out of the hand's motion.

import * as THREE from 'three';
import { fromViewerSpace } from '../layout';
import { diceBoard, diceTown, HOLD_Y } from './constants';
import { HoldController } from './hold';
import { SIM_HZ, simulateThrow, type ReleaseState } from './physics';
import { POSE_SIZE, THROW_FPS } from '@tabletop/shared';

export interface Gesture {
  duration: number;
  /** hand position at time t (seconds) */
  at(t: number, out: THREE.Vector3): THREE.Vector3;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * A natural throwing gesture for the seat at `azimuth`, starting where the die lies.
 * `quick` = bots: shorter, so the game keeps its pace.
 */
export function makeGesture(from: THREE.Vector3, azimuth: number, rng: () => number = Math.random, quick = false): Gesture {
  const r = (a: number, b: number) => a + (b - a) * rng();
  // over the board, aimed somewhere at it, a bit off-centre; in the harbour town from above the near houses into the basin
  const hand = new THREE.Vector3(...fromViewerSpace(diceTown ? [r(-1.4, 1.4), HOLD_Y + 0.5, diceBoard === 6 ? r(5.4, 6) : r(3.9, 4.5)] : [r(-1.6, 1.8), HOLD_Y, r(5.4, 6.1)], azimuth));
  const aim = new THREE.Vector3(...fromViewerSpace(diceTown ? [r(-2.2, 2.2), HOLD_Y, r(-1, 1.6)] : [r(-2.5, 2.5), HOLD_Y, r(-1.5, 2)], azimuth));
  const dir = aim.clone().sub(hand).setY(0).normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);

  const lift = quick ? 0.3 : 0.34;
  const shake = quick ? r(0.18, 0.3) : r(0.4, 0.6);
  const windup = 0.12;
  const flick = r(0.08, 0.11);
  const swirl = rng() < 0.55;
  const turns = r(1.2, 2.2);
  const radius = r(0.25, 0.45);
  const throwLen = r(0.55, 1.15);
  const start = from.clone();
  const lifted = start.clone().setY(HOLD_Y);
  const total = lift + shake + windup + flick;

  return {
    duration: total,
    at(t, out) {
      if (t < lift) {
        // up from where it lies, to the hand
        const u = smooth(t / lift);
        out.lerpVectors(start, hand, u);
        out.y = THREE.MathUtils.lerp(start.y, lifted.y, Math.min(1, (t / lift) * 1.6));
        return out;
      }
      t -= lift;
      if (t < shake) {
        const u = t / shake;
        const fade = Math.sin(Math.PI * u);
        out.copy(hand);
        if (swirl) {
          const a = u * turns * Math.PI * 2;
          out.addScaledVector(dir, Math.sin(a) * radius * fade).addScaledVector(side, (Math.cos(a) - 1) * radius * fade);
        } else {
          // quick shakes along the throw direction
          out.addScaledVector(dir, Math.sin(u * Math.PI * 2 * turns * 1.5) * radius * 0.8 * fade);
        }
        return out;
      }
      t -= shake;
      if (t < windup) {
        out.copy(hand).addScaledVector(dir, -0.35 * smooth(t / windup));
        return out;
      }
      t -= windup;
      const u = Math.min(1, t / flick);
      return out.copy(hand).addScaledVector(dir, -0.35 + (throwLen + 0.35) * u);
    },
  };
}

export interface OfflineThrow {
  /** hand frames followed by the flight, POSE_SIZE floats each, at THROW_FPS */
  frames: number[];
  /** first frame of the free flight */
  flightStart: number;
  restQuat: THREE.Quaternion;
}

/** Runs a whole automatic throw offline (for rolls that came without a recording). */
export function simulateAutoThrow(
  pos: THREE.Vector3,
  quat: THREE.Quaternion,
  azimuth: number,
  obstacles: THREE.Vector3[],
  quick: boolean,
): OfflineThrow {
  const g = makeGesture(pos, azimuth, Math.random, quick);
  const hold = new HoldController(pos, quat);
  const frames: number[] = [];
  const dt = 1 / SIM_HZ;
  const per = SIM_HZ / THROW_FPS;
  const target = new THREE.Vector3();
  const steps = Math.ceil(g.duration * SIM_HZ);
  for (let i = 0; i < steps; i++) {
    if (i % per === 0) {
      frames.push(hold.pos.x, hold.pos.y, hold.pos.z, hold.quat.x, hold.quat.y, hold.quat.z, hold.quat.w);
    }
    hold.setTarget(g.at(i * dt, target));
    hold.step(dt);
  }
  const rel: ReleaseState = hold.release();
  const flightStart = frames.length / POSE_SIZE;
  const sim = simulateThrow(rel, obstacles);
  for (const x of sim.frames) frames.push(x);
  return { frames, flightStart, restQuat: sim.restQuat };
}
