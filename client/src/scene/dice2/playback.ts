// Replays a recorded flight of several dice: interpolates every track between its samples (lerp +
// slerp), derives the impact sounds from the motion itself (so every client hears the same bounces
// and the same clacks of the dice against each other), and picks, per die, the moment its pip
// offset is swapped in: the fastest spin early in the flight, where the eye can't follow it.

import * as THREE from 'three';
import { POSE_SIZE } from '@tabletop/shared';
import type { SoundName } from '../../audio/sound';
import { DIE_HALF, DIE_SIZE, surfaceAt } from './constants';

export interface Cue {
  t: number; // seconds into the playback
  name: SoundName;
  /** impact strength 0..1 (drives loudness, brightness and length of the click) */
  strength: number;
}

const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const tmpP = new THREE.Vector3();

export class MultiPlayback {
  readonly tracks: ArrayLike<number>[];
  readonly fps: number;
  readonly count: number;
  /** seconds from first to last frame */
  readonly duration: number;
  /** per die: frame from which its new pip offset is shown */
  readonly swapFrames: number[];
  readonly cues: Cue[];

  /** `flightStart` = first frame of the free flight (earlier frames are the dice in the hand) */
  constructor(tracks: ArrayLike<number>[], fps: number, readonly flightStart = 0) {
    this.tracks = tracks;
    this.fps = fps;
    this.count = Math.max(1, Math.min(...tracks.map((f) => Math.floor(f.length / POSE_SIZE))));
    this.duration = (this.count - 1) / fps;
    this.swapFrames = tracks.map((_, d) => this.findSwap(d, flightStart));
    const cues = tracks.flatMap((_, d) => this.findCues(d, flightStart));
    cues.push(...this.findClacks(flightStart));
    cues.sort((a, b) => a.t - b.t);
    cues.push({ t: this.duration, name: 'diceSettle', strength: 0.25 });
    this.cues = cues;
  }

  pose(d: number, i: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
    const f = this.tracks[d];
    const o = Math.min(Math.max(i, 0), this.count - 1) * POSE_SIZE;
    pos.set(f[o], f[o + 1], f[o + 2]);
    quat.set(f[o + 3], f[o + 4], f[o + 5], f[o + 6]).normalize();
  }

  /** Pose of die `d` at `t` seconds; returns the (fractional) frame index. */
  sample(d: number, t: number, pos: THREE.Vector3, quat: THREE.Quaternion): number {
    const x = Math.min(Math.max(t * this.fps, 0), this.count - 1);
    const i = Math.floor(x);
    const u = x - i;
    if (u < 1e-6 || i >= this.count - 1) {
      this.pose(d, i, pos, quat);
      return x;
    }
    const f = this.tracks[d];
    const a = i * POSE_SIZE;
    const b = a + POSE_SIZE;
    pos.set(f[a] + (f[b] - f[a]) * u, f[a + 1] + (f[b + 1] - f[a + 1]) * u, f[a + 2] + (f[b + 2] - f[a + 2]) * u);
    qa.set(f[a + 3], f[a + 4], f[a + 5], f[a + 6]).normalize();
    qb.set(f[b + 3], f[b + 4], f[b + 5], f[b + 6]).normalize();
    quat.slerpQuaternions(qa, qb, u);
    return x;
  }

  private at(d: number, i: number, k: number) {
    return this.tracks[d][i * POSE_SIZE + k];
  }

  private findSwap(d: number, start: number): number {
    const end = Math.min(this.count - 1, start + Math.round(this.fps * 0.6));
    let best = Math.min(start + 1, this.count - 1);
    let bestAngle = -1;
    for (let i = start + 1; i <= end; i++) {
      this.pose(d, i - 1, tmpP, qa);
      this.pose(d, i, tmpP, qb);
      const ang = qa.angleTo(qb);
      if (ang > bestAngle) {
        bestAngle = ang;
        best = i;
      }
    }
    return best;
  }

  /** bounces on the table / board and tumbles over edges of one die */
  private findCues(d: number, start: number): Cue[] {
    const cues: Cue[] = [];
    const fps = this.fps;
    const at = (i: number, k: number) => this.at(d, i, k);
    let lastTick = -1;
    for (let i = Math.max(1, start + 1); i < this.count - 1; i++) {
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
        cues.push({ t, name: strength > 0.15 ? 'diceHit' : 'diceRattle', strength });
        lastTick = t;
      } else if (low && dv > 2.2 && t - lastTick > 0.07) {
        // tumbling over an edge / glancing off a wall: softer than a real bounce
        const strength = Math.min(1, (dv - 2.2) / 12);
        cues.push({ t, name: strength > 0.45 ? 'diceHit' : 'diceRattle', strength: strength * 0.8 });
        lastTick = t;
      } else if (low && t - lastTick > 0.11) {
        this.pose(d, i - 1, tmpP, qa);
        this.pose(d, i, tmpP, qb);
        if (qa.angleTo(qb) > 0.35) {
          cues.push({ t, name: 'diceRattle', strength: 0.15 });
          lastTick = t;
        }
      }
    }
    return cues;
  }

  /** the dice knocking into each other: close together while their relative velocity jumps */
  private findClacks(start: number): Cue[] {
    const cues: Cue[] = [];
    const n = this.tracks.length;
    const fps = this.fps;
    const near = DIE_SIZE * 1.3;
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        let last = -1;
        const rel = (i: number, k: number) => this.at(b, i, k) - this.at(a, i, k);
        for (let i = Math.max(1, start + 1); i < this.count - 1; i++) {
          const dist = Math.hypot(rel(i, 0), rel(i, 1), rel(i, 2));
          if (dist > near) continue;
          // change of the relative velocity across frame i
          const dvx = (rel(i + 1, 0) - 2 * rel(i, 0) + rel(i - 1, 0)) * fps;
          const dvy = (rel(i + 1, 1) - 2 * rel(i, 1) + rel(i - 1, 1)) * fps;
          const dvz = (rel(i + 1, 2) - 2 * rel(i, 2) + rel(i - 1, 2)) * fps;
          const dv = Math.hypot(dvx, dvy, dvz);
          const t = i / fps;
          if (dv > 1.8 && t - last > 0.09) {
            const strength = Math.min(1, (dv - 1.8) / 10);
            cues.push({ t, name: strength > 0.3 ? 'diceHit' : 'diceRattle', strength: 0.25 + strength * 0.75 });
            last = t;
          }
        }
      }
    }
    return cues;
  }
}
