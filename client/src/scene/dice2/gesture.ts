// Automatic throws (Roll button, a tap on the dice, rolls without a recording): a short, slightly
// random hand gesture fed into the same HandController as a real pointer: scoop the dice up, a
// swirl or a shake, a small wind-up and a flick towards the board. The release then comes out of
// the hand's motion.

import * as THREE from 'three';
import { POSE_SIZE, THROW_FPS } from '@tabletop/shared';
import { fromViewer } from '../stadtgold/geometry';
import { HOLD_Y } from './constants';
import { HandController } from './hand';
import { SIM_HZ, simulateThrow } from './physics';

export interface Gesture {
  duration: number;
  /** hand position at time t (seconds) */
  at(t: number, out: THREE.Vector3): THREE.Vector3;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

const viewer = (x: number, y: number, z: number, az: number) => {
  const [wx, wz] = fromViewer(x, z, az);
  return new THREE.Vector3(wx, y, wz);
};

/**
 * A natural throwing gesture for the seat at `azimuth`, starting where the dice lie (`from` = their
 * centre). `quick` = shorter, for throws acted out on someone else's behalf.
 */
export function makeGesture(from: THREE.Vector3, azimuth: number, rng: () => number = Math.random, quick = false): Gesture {
  const r = (a: number, b: number) => a + (b - a) * rng();
  // the hand comes in over the near edge of the board, then throws towards the middle
  const hand = viewer(r(-2.2, 2.2), HOLD_Y, r(7.2, 8.2), azimuth);
  const aim = viewer(r(-3, 3), HOLD_Y, r(-2.5, 2.2), azimuth);
  const dir = aim.clone().sub(hand).setY(0).normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);

  const lift = quick ? 0.32 : 0.38;
  const shake = quick ? r(0.22, 0.34) : r(0.45, 0.7);
  const windup = 0.13;
  const flick = r(0.08, 0.11);
  const swirl = rng() < 0.55;
  const turns = r(1.3, 2.4);
  const radius = r(0.25, 0.45);
  const throwLen = r(0.6, 1.3);
  const start = from.clone();
  const total = lift + shake + windup + flick;

  return {
    duration: total,
    at(t, out) {
      if (t < lift) {
        // up from where they lie, to the hand
        const u = smooth(t / lift);
        out.lerpVectors(start, hand, u);
        out.y = THREE.MathUtils.lerp(start.y, HOLD_Y, Math.min(1, (t / lift) * 1.6));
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
          // quick shakes along the throw direction: the dice clack together
          out.addScaledVector(dir, Math.sin(u * Math.PI * 2 * turns * 1.6) * radius * 0.85 * fade);
        }
        return out;
      }
      t -= shake;
      if (t < windup) {
        out.copy(hand).addScaledVector(dir, -0.38 * smooth(t / windup));
        return out;
      }
      t -= windup;
      const u = Math.min(1, t / flick);
      return out.copy(hand).addScaledVector(dir, -0.38 + (throwLen + 0.38) * u);
    },
  };
}

export interface OfflineThrow {
  /** per die: hand frames followed by the flight, POSE_SIZE floats each, at THROW_FPS */
  frames: number[][];
  /** first frame of the free flight */
  flightStart: number;
  restQuats: THREE.Quaternion[];
}

/** Runs a whole automatic throw offline (for rolls that came without a recording). */
export function simulateAutoThrow(
  pos: THREE.Vector3[],
  quat: THREE.Quaternion[],
  azimuth: number,
  obstacles: THREE.Vector3[],
  quick: boolean,
): OfflineThrow {
  const centre = pos.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(Math.max(1, pos.length));
  const g = makeGesture(centre, azimuth, Math.random, quick);
  const hand = new HandController(pos, quat);
  const frames: number[][] = pos.map(() => []);
  const dt = 1 / SIM_HZ;
  const per = SIM_HZ / THROW_FPS;
  const target = new THREE.Vector3();
  const steps = Math.ceil(g.duration * SIM_HZ);
  for (let i = 0; i < steps; i++) {
    if (i % per === 0) {
      hand.dice.forEach((d, k) => frames[k].push(d.pos.x, d.pos.y, d.pos.z, d.quat.x, d.quat.y, d.quat.z, d.quat.w));
    }
    hand.setTarget(g.at(i * dt, target));
    hand.step(dt);
  }
  const flightStart = frames[0].length / POSE_SIZE;
  const sim = simulateThrow(hand.release(), obstacles);
  sim.frames.forEach((f, k) => {
    for (const x of f) frames[k].push(x);
  });
  return { frames, flightStart, restQuats: sim.restQuats };
}
