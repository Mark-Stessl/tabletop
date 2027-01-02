// Replays a recorded flight: interpolates between the samples (lerp + slerp), derives the impact
// sounds from the motion itself (so every client hears the same bounces), and picks the moment the
// pip offset is swapped in — the fastest spin early in the flight, where the eye can't follow it.

import * as THREE from 'three';
import { POSE_SIZE } from '@tabletop/shared';
import type { SoundName } from '../../audio/sound';
import { surfaceAt, DIE_HALF } from './constants';

export interface Cue {
  t: number; // seconds into the playback
  name: SoundName;
  volume: number;
  /** impact strength 0..1 (drives loudness, brightness and length of the click) */
  strength: number;
}

const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();

export class Playback {
  readonly frames: ArrayLike<number>;
  readonly fps: number;
  readonly count: number;
  /** seconds from first to last frame */
  readonly duration: number;
  /** frame from which the new pip offset is shown */
  readonly swapFrame: number;
  readonly cues: Cue[];

  /** `flightStart` = first frame of the free flight (earlier frames are the die in the hand) */
  constructor(frames: ArrayLike<number>, fps: number, readonly flightStart = 0) {
    this.frames = frames;
    this.fps = fps;
    this.count = Math.max(1, Math.floor(frames.length / POSE_SIZE));
    this.duration = (this.count - 1) / fps;
    this.swapFrame = this.findSwap(flightStart);
    this.cues = this.findCues(flightStart);
  }

  pose(i: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
    const f = this.frames;
    const o = Math.min(Math.max(i, 0), this.count - 1) * POSE_SIZE;
    pos.set(f[o], f[o + 1], f[o + 2]);
    quat.set(f[o + 3], f[o + 4], f[o + 5], f[o + 6]).normalize();
  }

  /** Pose at `t` seconds; returns the (fractional) frame index. */
  sample(t: number, pos: THREE.Vector3, quat: THREE.Quaternion): number {
    const x = Math.min(Math.max(t * this.fps, 0), this.count - 1);
    const i = Math.floor(x);
    const u = x - i;
    if (u < 1e-6 || i >= this.count - 1) {
      this.pose(i, pos, quat);
      return x;
    }
    const f = this.frames;
    const a = i * POSE_SIZE;
    const b = a + POSE_SIZE;
    pos.set(f[a] + (f[b] - f[a]) * u, f[a + 1] + (f[b + 1] - f[a + 1]) * u, f[a + 2] + (f[b + 2] - f[a + 2]) * u);
    qa.set(f[a + 3], f[a + 4], f[a + 5], f[a + 6]).normalize();
    qb.set(f[b + 3], f[b + 4], f[b + 5], f[b + 6]).normalize();
    quat.slerpQuaternions(qa, qb, u);
    return x;
  }

  private findSwap(start: number): number {
    const end = Math.min(this.count - 1, start + Math.round(this.fps * 0.6));
    let best = Math.min(start + 1, this.count - 1);
    let bestAngle = -1;
    for (let i = start + 1; i <= end; i++) {
      this.pose(i - 1, tmpP, qa);
      this.pose(i, tmpP, qb);
      const ang = qa.angleTo(qb);
      if (ang > bestAngle) {
        bestAngle = ang;
        best = i;
      }
    }
    return best;
  }

  private findCues(start: number): Cue[] {
    const cues: Cue[] = [];
    const n = this.count;
    const fps = this.fps;
    const f = this.frames;
    let lastTick = -1;
    const at = (i: number, k: number) => f[i * POSE_SIZE + k];
    for (let i = Math.max(1, start + 1); i < n - 1; i++) {
      const vy0 = (at(i, 1) - at(i - 1, 1)) * fps;
      const vy1 = (at(i + 1, 1) - at(i, 1)) * fps;
      const vx0 = (at(i, 0) - at(i - 1, 0)) * fps;
      const vx1 = (at(i + 1, 0) - at(i, 0)) * fps;
      const vz0 = (at(i, 2) - at(i - 1, 2)) * fps;
      const vz1 = (at(i + 1, 2) - at(i, 2)) * fps;
      const dv = Math.hypot(vx1 - vx0, vy1 - vy0, vz1 - vz0);
      const low = at(i, 1) - surfaceAt(at(i, 0), at(i, 2)) < DIE_HALF * 1.9;
      const t = i / fps;
      if (vy0 < -1.2 && vy1 - vy0 > 2.5) {
        // falling, then pushed up: a bounce; strength from the vertical speed change
        const strength = Math.min(1, (vy1 - vy0 - 2.5) / 9);
        cues.push({ t, name: strength > 0.15 ? 'diceHit' : 'diceRattle', volume: 1, strength });
        lastTick = t;
      } else if (low && dv > 2.2 && t - lastTick > 0.07) {
        // tumbling over an edge / glancing off a wall: softer than a real bounce
        const strength = Math.min(1, (dv - 2.2) / 12);
        cues.push({ t, name: strength > 0.45 ? 'diceHit' : 'diceRattle', volume: 1, strength: strength * 0.8 });
        lastTick = t;
      } else if (low && t - lastTick > 0.11) {
        this.pose(i - 1, tmpP, qa);
        this.pose(i, tmpP, qb);
        if (qa.angleTo(qb) > 0.35) {
          cues.push({ t, name: 'diceRattle', volume: 1, strength: 0.15 });
          lastTick = t;
        }
      }
    }
    cues.push({ t: this.duration, name: 'diceSettle', volume: 1, strength: 0.25 });
    return cues;
  }
}

const tmpP = new THREE.Vector3();
