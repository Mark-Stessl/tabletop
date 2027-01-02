// State machine of the one physical die on the table. Owns its pose (body position/orientation)
// and the pip offset (which pips are painted where), and switches between:
//   rest    lying where it last landed; it is picked up from there
//   hold    in my hand, following the pointer (HoldController)
//   auto    in my hand, following an automatic gesture (Roll button / Space / a tap)
//   waiting released / roll announced, the flight is being prepared (physics still loading)
//   flight  playing a recorded flight (mine, someone else's, or one simulated here)
//   remote  in another player's hand, following their live poses
// It never decides a value: a flight is steered to the host's pre-rolled value (my throw) or to the
// value of the 'rolled' event (everything else), see ./steer.ts.

import * as THREE from 'three';
import { POSE_SIZE, THROW_FPS, type Color, type DiceThrow } from '@tabletop/shared';
import { play as playSound } from '../../audio/sound';
import type { DiceRoll, SceneAnimator } from '../animator';
import { viewAzimuth } from '../layout';
import { onBoard } from './constants';
import { makeGesture, simulateAutoThrow, type Gesture } from './gesture';
import { HoldController } from './hold';
import { loadPhysics, physicsReady, simulateThrow, type ReleaseState } from './physics';
import { Playback } from './playback';
import { chooseFaceOffset } from './steer';

export interface DieEnv {
  animator: SceneAnimator;
  myColor: Color | null;
  /** my seat's camera azimuth (automatic throws start from my side) */
  azimuth: number;
  canRoll: boolean;
  /** host's pre-rolled value for my pending roll */
  preroll: number | null;
  onThrowStart?: () => void;
  onThrow?: (t: DiceThrow | null) => void;
  onDicePose?: (p: number[]) => void;
}

export type DieMode = 'rest' | 'hold' | 'auto' | 'waiting' | 'flight' | 'remote';

interface Flight {
  pb: Playback;
  frames: number[];
  /** clock ms when the playback started */
  start: number;
  /** my own throw out of my hand (recorded here, sent to the host) */
  local: boolean;
  restQuat: THREE.Quaternion;
  /** pip offset before this flight (steering keeps as many pips in place as possible) */
  prevPip: THREE.Quaternion;
  offset: THREE.Quaternion | null;
  value: number | null;
  swapped: boolean;
  roll: DiceRoll | null;
  sent: boolean;
  releasedAt: number;
  cue: number;
  done: boolean;
  blendFrom: { pos: THREE.Vector3; quat: THREE.Quaternion } | null;
}

/** pose messages while holding: ~12/s */
const POSE_INTERVAL_MS = 85;
/** no pre-roll this long after the release: send a plain roll and adopt the rolled value */
const PREROLL_WAIT_MS = 1500;
/** smooth hand-over from the current pose into a received recording */
const BLEND_S = 0.16;
/** another player's die is shown this far in the past, so there are always two poses to blend */
const REMOTE_DELAY_MS = 140;
/** another player's die hangs without news this long: it drops out of their hand */
const REMOTE_TIMEOUT_MS = 3000;
const RATTLE_GAP_MS = 55;
const HAND_STEP = 1 / 120;

const r4 = (n: number) => Math.round(n * 10000) / 10000;
const smooth = (t: number) => t * t * (3 - 2 * t);
const IDENTITY = new THREE.Quaternion();

export class DieController {
  readonly pos = new THREE.Vector3();
  readonly quat = new THREE.Quaternion();
  /** rotation of the pip mesh inside the body */
  readonly pip = new THREE.Quaternion();
  mode: DieMode = 'rest';
  env: DieEnv;

  private hold: HoldController | null = null;
  private gesture: Gesture | null = null;
  private gestureT = 0;
  private flight: Flight | null = null;
  private handled: DiceRoll | null = null;
  private now = 0;
  private poseSentAt = -1e9;
  private rattleAt = -1e9;
  private remote: { t: number; p: number[] }[] = [];
  private remoteLast = 0;
  private remoteTarget = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };

  constructor(env: DieEnv, restPos: THREE.Vector3, yaw: number, value: number) {
    this.env = env;
    this.pos.copy(restPos);
    this.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.pip.copy(chooseFaceOffset(value, this.quat, IDENTITY));
    // the roll that is already on the table when we mount is not ours to act out again
    this.handled = env.animator.dice;
  }

  get inHand() {
    return this.mode === 'hold' || this.mode === 'auto';
  }

  /** in somebody's hand, also in the part of a recording before the die is let go */
  get carried() {
    return this.mode !== 'rest' && (this.mode !== 'flight' || (!!this.flight && this.now - this.flight.start < (this.flight.pb.flightStart / THROW_FPS) * 1000));
  }

  canPickUp(): boolean {
    const a = this.env.animator;
    return this.env.canRoll && this.mode === 'rest' && !a.busy && !a.dice;
  }

  /** Pointer down on the die. */
  pickUp(): boolean {
    if (!this.canPickUp()) return false;
    this.hold = new HoldController(this.pos, this.quat);
    this.mode = 'hold';
    this.env.onThrowStart?.();
    return true;
  }

  /** Point under the pointer at hand height. */
  setHandTarget(p: THREE.Vector3) {
    if (this.mode === 'hold') this.hold?.setTarget(p);
  }

  /** Pointer up. A short tap without moving becomes an automatic throw. */
  letGo(tap: boolean) {
    if (this.mode !== 'hold' || !this.hold) return;
    if (tap) {
      this.gesture = makeGesture(this.hold.pos, this.env.azimuth);
      this.gestureT = 0;
      this.mode = 'auto';
      return;
    }
    this.release();
  }

  /** Roll button / Space: pick the die up and throw it with a natural gesture. */
  autoThrow(): boolean {
    if (!this.canPickUp()) return false;
    this.hold = new HoldController(this.pos, this.quat);
    this.gesture = makeGesture(this.pos, this.env.azimuth);
    this.gestureT = 0;
    this.mode = 'auto';
    this.env.onThrowStart?.();
    return true;
  }

  /** Live pose of the die in another player's hand. */
  onRemotePose(color: Color, p: number[]) {
    if (color === this.env.myColor || p.length !== POSE_SIZE || !p.every(Number.isFinite)) return;
    if (this.mode !== 'rest' && this.mode !== 'remote') return;
    if (this.env.animator.dice) return;
    if (this.mode === 'rest') this.remote = [];
    this.mode = 'remote';
    this.remote.push({ t: this.now, p });
    while (this.remote.length > 2 && this.remote[0].t < this.now - 1000) this.remote.shift();
    this.remoteLast = this.now;
  }

  /** Once per frame: `now` = clock ms, `dt` = seconds since the last frame. */
  update(now: number, dt: number) {
    this.now = now;
    dt = Math.min(dt, 0.05);
    const roll = this.env.animator.dice;
    if (roll && roll !== this.handled) this.onRoll(roll);
    if (this.flight?.local && (!this.flight.sent || this.flight.offset === null || this.flight.done)) this.resolveLocal();

    if (this.mode === 'hold' || this.mode === 'auto') this.stepHand(dt);
    else if (this.mode === 'flight') this.stepFlight();
    else if (this.mode === 'remote') this.stepRemote(dt);
  }

  // ---------------------------------------------------------------------------------------------

  private stepHand(dt: number) {
    const hold = this.hold!;
    const n = Math.max(1, Math.round(dt / HAND_STEP));
    const h = dt / n;
    let knock = 0;
    const target = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      if (this.mode === 'auto' && this.gesture) {
        this.gestureT += h;
        hold.setTarget(this.gesture.at(this.gestureT, target));
      }
      knock = Math.max(knock, hold.step(h).knock);
    }
    this.pos.copy(hold.pos);
    this.quat.copy(hold.quat);

    if (knock > 0 && this.env.animator.sounds && this.now - this.rattleAt > RATTLE_GAP_MS) {
      this.rattleAt = this.now;
      playSound('diceHand', { strength: knock });
    }
    if (this.now - this.poseSentAt >= POSE_INTERVAL_MS) {
      this.poseSentAt = this.now;
      this.env.onDicePose?.(this.poseArray());
    }
    if (this.mode === 'auto' && this.gesture && this.gestureT >= this.gesture.duration) this.release();
  }

  private poseArray(): number[] {
    const { pos: p, quat: q } = this;
    return [p.x, p.y, p.z, q.x, q.y, q.z, q.w].map(r4);
  }

  private release() {
    const hold = this.hold;
    if (!hold) return;
    const rel = hold.release();
    this.hold = null;
    this.gesture = null;
    this.mode = 'waiting';
    const releasedAt = this.now;
    const go = () => this.startLocalFlight(rel, releasedAt);
    if (physicsReady()) go();
    else
      loadPhysics().then(go, () => {
        // no physics at all: still never pick a value here — plain roll, the host decides
        this.mode = 'rest';
        this.env.onThrow?.(null);
      });
  }

  private obstacles(): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    for (const p of this.env.animator.positions.values()) {
      if (onBoard(p.x, p.z)) out.push(p.clone());
    }
    return out;
  }

  private startLocalFlight(rel: ReleaseState, releasedAt: number) {
    const sim = simulateThrow(rel, this.obstacles());
    this.flight = this.newFlight(sim.frames, 0, sim.restQuat, { local: true, releasedAt });
    this.mode = 'flight';
    this.resolveLocal();
  }

  private newFlight(
    frames: number[],
    flightStart: number,
    restQuat: THREE.Quaternion,
    o: Partial<Pick<Flight, 'local' | 'releasedAt' | 'roll' | 'offset' | 'value' | 'blendFrom'>>,
  ): Flight {
    return {
      pb: new Playback(frames, THROW_FPS, flightStart),
      frames,
      start: this.now,
      local: o.local ?? false,
      restQuat,
      prevPip: this.pip.clone(),
      offset: o.offset ?? null,
      value: o.value ?? null,
      swapped: false,
      roll: o.roll ?? null,
      sent: !o.local,
      releasedAt: o.releasedAt ?? this.now,
      cue: 0,
      done: false,
      blendFrom: o.blendFrom ?? null,
    };
  }

  /** My throw: steer it to the host's value and send it, as soon as the value is known. */
  private resolveLocal() {
    const f = this.flight;
    if (!f || !f.local) return;
    // once the throw is sent, the pre-roll on offer is already the next one's: only the roll counts then
    const value = f.roll?.value ?? (f.sent ? null : this.env.preroll);
    if (value != null && f.value !== value) {
      f.value = value;
      f.offset = chooseFaceOffset(value, f.restQuat, f.prevPip);
      if (f.swapped) this.pip.copy(f.offset);
    }
    if (!f.sent) {
      if (f.offset && !f.roll && this.env.preroll != null) {
        f.sent = true;
        const o = f.offset;
        this.env.onThrow?.({ fps: THROW_FPS, frames: f.frames, faceOffset: [r4(o.x), r4(o.y), r4(o.z), r4(o.w)] });
      } else if (this.now - f.releasedAt > PREROLL_WAIT_MS) {
        f.sent = true;
        this.env.onThrow?.(null);
      }
    }
    if (f.done && f.offset) {
      if (!f.swapped) {
        f.swapped = true;
        this.pip.copy(f.offset);
      }
      if (f.roll) this.env.animator.settleDice(f.roll);
    }
  }

  private onRoll(roll: DiceRoll) {
    this.handled = roll;
    const f = this.flight;
    if (f && f.local && !f.roll && roll.color === this.env.myColor) {
      // the host confirmed my own throw: this flight is the roll
      f.roll = roll;
      this.resolveLocal();
      return;
    }
    // a roll that isn't the throw in my hand (e.g. after a reload): let go of it
    this.hold = null;
    this.gesture = null;
    const t = roll.throw;
    if (t && t.frames.length >= POSE_SIZE && t.frames.length % POSE_SIZE === 0 && t.fps > 0) {
      const frames = t.frames;
      const n = frames.length;
      const restQuat = new THREE.Quaternion(frames[n - 4], frames[n - 3], frames[n - 2], frames[n - 1]).normalize();
      const offset = new THREE.Quaternion(...t.faceOffset).normalize();
      this.flight = this.newFlight(frames, 0, restQuat, {
        roll,
        offset,
        value: roll.value,
        blendFrom: { pos: this.pos.clone(), quat: this.quat.clone() },
      });
      if (t.fps !== THROW_FPS) this.flight.pb = new Playback(frames, t.fps);
      this.mode = 'flight';
      return;
    }
    // no recording (bots, older clients, rejected recordings): throw it here, naturally
    this.mode = 'waiting';
    const go = () => {
      if (this.handled !== roll) return;
      const quick = roll.color !== this.env.myColor;
      const sim = simulateAutoThrow(this.pos, this.quat, viewAzimuth(roll.color, this.env.animator.board), this.obstacles(), quick);
      const offset = chooseFaceOffset(roll.value, sim.restQuat, this.pip);
      this.flight = this.newFlight(sim.frames, sim.flightStart, sim.restQuat, { roll, offset, value: roll.value });
      this.mode = 'flight';
    };
    if (physicsReady()) go();
    else
      loadPhysics().then(go, () => {
        if (this.handled !== roll) return;
        this.pip.copy(chooseFaceOffset(roll.value, this.quat, this.pip));
        this.mode = 'rest';
        this.env.animator.settleDice(roll);
      });
  }

  private stepFlight() {
    const f = this.flight;
    if (!f) {
      this.mode = 'rest';
      return;
    }
    const t = (this.now - f.start) / 1000;
    const idx = f.pb.sample(t, this.pos, this.quat);
    if (f.blendFrom && t < BLEND_S) {
      const k = smooth(t / BLEND_S);
      this.pos.lerpVectors(f.blendFrom.pos, this.pos, k);
      this.quat.slerpQuaternions(f.blendFrom.quat, this.quat, k);
    }
    if (!f.swapped && f.offset && idx >= f.pb.swapFrame) {
      f.swapped = true;
      this.pip.copy(f.offset);
    }
    const cues = f.pb.cues;
    while (f.cue < cues.length && cues[f.cue].t <= t) {
      const c = cues[f.cue++];
      if (this.env.animator.sounds && t - c.t < 0.25) playSound(c.name, { volume: c.volume, strength: c.strength });
    }
    if (t < f.pb.duration) return;

    // at rest: the die stays where it landed
    f.pb.pose(f.pb.count - 1, this.pos, this.quat);
    f.done = true;
    this.mode = 'rest';
    if (f.offset && !f.swapped) {
      f.swapped = true;
      this.pip.copy(f.offset);
    }
    if (f.roll && (!f.local || f.offset)) this.env.animator.settleDice(f.roll);
  }

  private stepRemote(dt: number) {
    if (this.now - this.remoteLast > REMOTE_TIMEOUT_MS) {
      this.dropRemote();
      return;
    }
    const buf = this.remote;
    if (!buf.length) return;
    const rt = this.now - REMOTE_DELAY_MS;
    const tgt = this.remoteTarget;
    let i = buf.length - 1;
    while (i > 0 && buf[i].t > rt) i--;
    const a = buf[i];
    const b = buf[Math.min(i + 1, buf.length - 1)];
    const u = b === a ? 0 : THREE.MathUtils.clamp((rt - a.t) / (b.t - a.t), 0, 1);
    tgt.pos.set(a.p[0], a.p[1], a.p[2]).lerp(new THREE.Vector3(b.p[0], b.p[1], b.p[2]), u);
    tgt.quat
      .set(a.p[3], a.p[4], a.p[5], a.p[6])
      .normalize()
      .slerp(new THREE.Quaternion(b.p[3], b.p[4], b.p[5], b.p[6]).normalize(), u);
    const k = 1 - Math.exp(-dt * 16);
    this.pos.lerp(tgt.pos, k);
    this.quat.slerp(tgt.quat, k);
  }

  /** The other player stopped sending poses without throwing: the die falls out of their hand. */
  private dropRemote() {
    this.remote = [];
    if (!physicsReady()) {
      this.mode = 'rest';
      return;
    }
    const rel: ReleaseState = {
      p: this.pos.clone(),
      q: this.quat.clone(),
      v: new THREE.Vector3(),
      w: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(4),
    };
    const sim = simulateThrow(rel, this.obstacles());
    this.flight = this.newFlight(sim.frames, 0, sim.restQuat, {});
    this.mode = 'flight';
  }
}
