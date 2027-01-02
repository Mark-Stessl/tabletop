// State machine of a set of physical dice that are always thrown together (Stadtgold: two). Owns
// every die's pose (body position / orientation) and pip offset (which pips are painted where), and
// switches between:
//   rest    lying where they last landed; they are picked up from there (one grab takes all); when the
//           turn passes they slide over to the next player's dice tray (moveTo)
//   hold    in my hand, following the pointer (HandController)
//   auto    in my hand, following an automatic gesture (Roll button / a tap)
//   waiting released / roll announced, the flight is being prepared (physics still loading)
//   flight  playing a recorded flight (mine, someone else's, or one simulated here)
//   remote  in another player's hand, following their live poses
// It never decides a value: a flight is steered to the host's pre-rolled values (my throw) or to the
// values of the roll event (everything else); each die independently, see ../dice/steer.ts.

import * as THREE from 'three';
import { POSE_SIZE, THROW_FPS, type DiceThrow2, type DieTrack } from '@tabletop/shared';
import { play as playSound } from '../../audio/sound';
import { chooseFaceOffset } from '../dice/steer';
import { makeGesture, simulateAutoThrow, type Gesture } from './gesture';
import { HandController } from './hand';
import { loadPhysics, physicsReady, simulateThrow, type ReleaseState } from './physics';
import { MultiPlayback } from './playback';

/** A roll the dice act out. Compared by identity: a new object = a new roll. */
export interface DiceRollRef {
  player: string;
  values: readonly number[];
  throw?: DiceThrow2;
}

/** What the controller needs from the scene's animation timeline. */
export interface DiceHost {
  /** the latest roll (stays set after it settled) */
  readonly dice: DiceRollRef | null;
  /** a roll is being acted out / waited for */
  readonly diceRolling: boolean;
  /** anything (tokens, dice) still animating */
  readonly animating: boolean;
  /** the dice of `roll` came to rest: the timeline may move on */
  settleDice(roll: DiceRollRef): void;
  /** seat azimuth of a player (automatic throws come from their side) */
  seatAz(playerId: string): number;
}

export interface DiceEnv {
  host: DiceHost;
  myId: string | null;
  /** my seat's camera azimuth (automatic throws start from my side) */
  azimuth: number;
  canRoll: boolean;
  /** host's pre-rolled values for my pending roll */
  preroll: readonly number[] | null;
  sounds: boolean;
  /** token positions the dice bump into */
  obstacles: () => THREE.Vector3[];
  onThrowStart?: () => void;
  onThrow?: (t: DiceThrow2 | null) => void;
  onDicePose?: (p: number[]) => void;
}

export type DiceMode = 'rest' | 'hold' | 'auto' | 'waiting' | 'flight' | 'remote';

interface Flight {
  pb: MultiPlayback;
  frames: number[][];
  /** clock ms when the playback started */
  start: number;
  /** my own throw out of my hand (recorded here, sent to the host) */
  local: boolean;
  restQuats: THREE.Quaternion[];
  /** pip offsets before this flight (steering keeps as many pips in place as possible) */
  prevPips: THREE.Quaternion[];
  offsets: THREE.Quaternion[] | null;
  values: readonly number[] | null;
  swapped: boolean[];
  roll: DiceRollRef | null;
  sent: boolean;
  releasedAt: number;
  cue: number;
  done: boolean;
  blendFrom: { pos: THREE.Vector3[]; quat: THREE.Quaternion[] } | null;
}

/** pose messages while holding: ~12/s */
const POSE_INTERVAL_MS = 85;
/** no pre-roll this long after the release: send a plain roll and adopt the rolled values */
const PREROLL_WAIT_MS = 1500;
/** smooth hand-over from the current pose into a received recording */
const BLEND_S = 0.16;
/** other players' dice are shown this far in the past, so there are always two poses to blend */
const REMOTE_DELAY_MS = 140;
/** other players' dice hang without news this long: they drop out of their hand */
const REMOTE_TIMEOUT_MS = 3000;
const RATTLE_GAP_MS = 55;
const HAND_STEP = 1 / 120;
/** dice sliding over to the next player's tray */
const GLIDE_MS = 900;

const r4 = (n: number) => Math.round(n * 10000) / 10000;
const smooth = (t: number) => t * t * (3 - 2 * t);
const IDENTITY = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();

function validTrack(d: DieTrack | undefined): d is DieTrack {
  return !!d && Array.isArray(d.frames) && d.frames.length >= POSE_SIZE && d.frames.length % POSE_SIZE === 0;
}

function restOf(frames: number[]): THREE.Quaternion {
  const n = frames.length;
  return new THREE.Quaternion(frames[n - 4], frames[n - 3], frames[n - 2], frames[n - 1]).normalize();
}

export class DiceSetController {
  readonly count: number;
  readonly pos: THREE.Vector3[];
  readonly quat: THREE.Quaternion[];
  /** rotation of each die's pip mesh inside its body */
  readonly pip: THREE.Quaternion[];
  mode: DiceMode = 'rest';
  env: DiceEnv;

  private hand: HandController | null = null;
  private gesture: Gesture | null = null;
  private gestureT = 0;
  private flight: Flight | null = null;
  private handled: DiceRollRef | null = null;
  private now = 0;
  private poseSentAt = -1e9;
  private rattleAt = -1e9;
  private clackAt = -1e9;
  private remote: { t: number; p: number[] }[] = [];
  private remoteLast = 0;
  private remoteFrom: string | null = null;
  private glide: { from: THREE.Vector3[]; to: THREE.Vector3[]; t0: number } | null = null;

  /** `rest` = where each die lies, `yaw` its turn about the vertical, `values` what it shows */
  constructor(env: DiceEnv, rest: THREE.Vector3[], yaw: number[], values: readonly number[]) {
    this.env = env;
    this.count = rest.length;
    this.pos = rest.map((p) => p.clone());
    this.quat = yaw.map((y) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), y));
    this.pip = this.quat.map((q, i) => chooseFaceOffset(values[i] ?? 1, q, IDENTITY));
    // the roll that is already on the table when we mount is not ours to act out again
    this.handled = env.host.dice;
  }

  get inHand() {
    return this.mode === 'hold' || this.mode === 'auto';
  }

  /** in somebody's hand, also in the part of a recording before the dice are let go */
  get carried() {
    const f = this.flight;
    return this.mode !== 'rest' && (this.mode !== 'flight' || (!!f && this.now - f.start < (f.pb.flightStart / f.pb.fps) * 1000));
  }

  canPickUp(): boolean {
    const h = this.env.host;
    return this.env.canRoll && this.mode === 'rest' && !this.glide && !h.diceRolling && !h.animating;
  }

  get gliding() {
    return !!this.glide;
  }

  /** Resting dice hop over to `to` (the tray of the player whose turn it is). */
  moveTo(to: THREE.Vector3[]) {
    if (this.mode !== 'rest' || this.glide) return;
    this.glide = { from: this.pos.map((p) => p.clone()), to: to.map((p) => p.clone()), t0: this.now };
  }

  private stepGlide() {
    const g = this.glide!;
    const u = Math.min(1, (this.now - g.t0) / GLIDE_MS);
    const e = smooth(u);
    for (let i = 0; i < this.count; i++) {
      const to = g.to[i] ?? g.to[0];
      this.pos[i].lerpVectors(g.from[i], to, e);
      this.pos[i].y += Math.sin(Math.PI * e) * Math.min(1.6, g.from[i].distanceTo(to) * 0.08);
    }
    if (u >= 1) this.glide = null;
  }

  private endGlide() {
    if (!this.glide) return;
    this.glide.t0 = -1e9;
    this.stepGlide();
  }

  /** Show values while resting (e.g. the scene mounted after a roll): re-steer the pips in place. */
  showValues(values: readonly number[]) {
    if (this.mode !== 'rest') return;
    for (let i = 0; i < this.count; i++) {
      if (values[i] != null) this.pip[i].copy(chooseFaceOffset(values[i], this.quat[i], this.pip[i]));
    }
  }

  /** Pointer down on any of the dice: the hand takes all of them. */
  pickUp(): boolean {
    if (!this.canPickUp()) return false;
    this.hand = new HandController(this.pos, this.quat);
    this.mode = 'hold';
    this.env.onThrowStart?.();
    return true;
  }

  /** Point under the pointer at hand height. */
  setHandTarget(p: THREE.Vector3) {
    if (this.mode === 'hold') this.hand?.setTarget(p);
  }

  /** Pointer up. A short tap without moving becomes an automatic throw. */
  letGo(tap: boolean) {
    if (this.mode !== 'hold' || !this.hand) return;
    if (tap) {
      this.gesture = makeGesture(this.hand.palm, this.env.azimuth);
      this.gestureT = 0;
      this.mode = 'auto';
      return;
    }
    this.release();
  }

  /** Roll button: pick the dice up and throw them with a natural gesture. */
  autoThrow(): boolean {
    if (!this.canPickUp()) return false;
    this.hand = new HandController(this.pos, this.quat);
    this.gesture = makeGesture(this.hand.palm, this.env.azimuth);
    this.gestureT = 0;
    this.mode = 'auto';
    this.env.onThrowStart?.();
    return true;
  }

  /** Live pose of the dice in another player's hand (POSE_SIZE floats per die). */
  onRemotePose(playerId: string, p: number[]) {
    if (playerId === this.env.myId || p.length !== this.count * POSE_SIZE || !p.every(Number.isFinite)) return;
    if (this.mode !== 'rest' && this.mode !== 'remote') return;
    if (this.env.host.diceRolling) return;
    this.endGlide();
    if (this.mode === 'rest' || this.remoteFrom !== playerId) this.remote = [];
    this.mode = 'remote';
    this.remoteFrom = playerId;
    this.remote.push({ t: this.now, p });
    while (this.remote.length > 2 && this.remote[0].t < this.now - 1000) this.remote.shift();
    this.remoteLast = this.now;
  }

  /** Once per frame: `now` = clock ms, `dt` = seconds since the last frame. */
  update(now: number, dt: number) {
    this.now = now;
    dt = Math.min(dt, 0.05);
    const roll = this.env.host.dice;
    if (roll && roll !== this.handled) this.onRoll(roll);
    if (this.flight?.local && (!this.flight.sent || this.flight.offsets === null || this.flight.done)) this.resolveLocal();

    if (this.glide && this.mode === 'rest') this.stepGlide();
    if (this.mode === 'hold' || this.mode === 'auto') this.stepHand(dt);
    else if (this.mode === 'flight') this.stepFlight();
    else if (this.mode === 'remote') this.stepRemote(dt);
  }

  // ---------------------------------------------------------------------------------------------

  private stepHand(dt: number) {
    const hand = this.hand!;
    const n = Math.max(1, Math.round(dt / HAND_STEP));
    const h = dt / n;
    let knock = 0;
    let clack = 0;
    const target = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      if (this.mode === 'auto' && this.gesture) {
        this.gestureT += h;
        hand.setTarget(this.gesture.at(this.gestureT, target));
      }
      const s = hand.step(h);
      knock = Math.max(knock, s.knock);
      clack = Math.max(clack, s.clack);
    }
    hand.dice.forEach((d, i) => {
      this.pos[i].copy(d.pos);
      this.quat[i].copy(d.quat);
    });

    if (this.env.sounds) {
      if (knock > 0 && this.now - this.rattleAt > RATTLE_GAP_MS) {
        this.rattleAt = this.now;
        playSound('diceHand', { strength: knock });
      }
      if (clack > 0 && this.now - this.clackAt > RATTLE_GAP_MS) {
        this.clackAt = this.now;
        playSound('diceRattle', { strength: 0.2 + clack * 0.6 });
      }
    }
    if (this.now - this.poseSentAt >= POSE_INTERVAL_MS) {
      this.poseSentAt = this.now;
      this.env.onDicePose?.(this.poseArray());
    }
    if (this.mode === 'auto' && this.gesture && this.gestureT >= this.gesture.duration) this.release();
  }

  private poseArray(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.count; i++) {
      const p = this.pos[i];
      const q = this.quat[i];
      out.push(r4(p.x), r4(p.y), r4(p.z), r4(q.x), r4(q.y), r4(q.z), r4(q.w));
    }
    return out;
  }

  private release() {
    const hand = this.hand;
    if (!hand) return;
    const rels = hand.release();
    this.hand = null;
    this.gesture = null;
    this.mode = 'waiting';
    const releasedAt = this.now;
    const go = () => this.startLocalFlight(rels, releasedAt);
    if (physicsReady()) go();
    else
      loadPhysics().then(go, () => {
        // no physics at all: still never pick values here; plain roll, the host decides
        this.mode = 'rest';
        this.env.onThrow?.(null);
      });
  }

  private startLocalFlight(rels: ReleaseState[], releasedAt: number) {
    const sim = simulateThrow(rels, this.env.obstacles());
    this.flight = this.newFlight(sim.frames, 0, sim.restQuats, { local: true, releasedAt });
    this.mode = 'flight';
    this.resolveLocal();
  }

  private newFlight(
    frames: number[][],
    flightStart: number,
    restQuats: THREE.Quaternion[],
    o: Partial<Pick<Flight, 'local' | 'releasedAt' | 'roll' | 'offsets' | 'values' | 'blendFrom'>>,
    fps = THROW_FPS,
  ): Flight {
    return {
      pb: new MultiPlayback(frames, fps, flightStart),
      frames,
      start: this.now,
      local: o.local ?? false,
      restQuats,
      prevPips: this.pip.map((p) => p.clone()),
      offsets: o.offsets ?? null,
      values: o.values ?? null,
      swapped: frames.map(() => false),
      roll: o.roll ?? null,
      sent: !o.local,
      releasedAt: o.releasedAt ?? this.now,
      cue: 0,
      done: false,
      blendFrom: o.blendFrom ?? null,
    };
  }

  private steer(values: readonly number[], restQuats: THREE.Quaternion[], prev: THREE.Quaternion[]) {
    return restQuats.map((q, i) => chooseFaceOffset(values[i] ?? 1, q, prev[i] ?? IDENTITY));
  }

  /** My throw: steer it to the host's values and send it, as soon as they are known. */
  private resolveLocal() {
    const f = this.flight;
    if (!f || !f.local) return;
    // once the throw is sent, the pre-roll on offer is already the next one's: only the roll counts then
    const values = f.roll?.values ?? (f.sent ? null : this.env.preroll);
    if (values && values.length >= this.count && (!f.values || f.values.some((v, i) => v !== values[i]))) {
      f.values = values;
      f.offsets = this.steer(values, f.restQuats, f.prevPips);
      f.offsets.forEach((o, i) => {
        if (f.swapped[i]) this.pip[i].copy(o);
      });
    }
    if (!f.sent) {
      if (f.offsets && !f.roll && this.env.preroll) {
        f.sent = true;
        this.env.onThrow?.({
          fps: THROW_FPS,
          dice: f.frames.map((frames, i) => {
            const o = f.offsets![i];
            return { frames, faceOffset: [r4(o.x), r4(o.y), r4(o.z), r4(o.w)] };
          }) as DiceThrow2['dice'],
        });
      } else if (this.now - f.releasedAt > PREROLL_WAIT_MS) {
        f.sent = true;
        this.env.onThrow?.(null);
      }
    }
    if (f.done && f.offsets) {
      f.offsets.forEach((o, i) => {
        if (!f.swapped[i]) {
          f.swapped[i] = true;
          this.pip[i].copy(o);
        }
      });
      if (f.roll) this.env.host.settleDice(f.roll);
    }
  }

  private onRoll(roll: DiceRollRef) {
    this.handled = roll;
    this.endGlide();
    const f = this.flight;
    if (f && f.local && !f.roll && roll.player === this.env.myId) {
      // the host confirmed my own throw: this flight is the roll
      f.roll = roll;
      this.resolveLocal();
      return;
    }
    // a roll that isn't the throw in my hand (e.g. a timed-out turn): let go of it
    this.hand = null;
    this.gesture = null;
    this.remote = [];
    const t = roll.throw;
    const tracks = t?.dice;
    if (
      t &&
      t.fps > 0 &&
      Array.isArray(tracks) &&
      tracks.length === this.count &&
      tracks.every(validTrack) &&
      tracks.every((d) => d.frames.length === tracks[0].frames.length)
    ) {
      const frames = tracks.map((d) => d.frames);
      this.flight = this.newFlight(
        frames,
        0,
        frames.map(restOf),
        {
          roll,
          offsets: tracks.map((d) => new THREE.Quaternion(...d.faceOffset).normalize()),
          values: roll.values,
          blendFrom: { pos: this.pos.map((p) => p.clone()), quat: this.quat.map((q) => q.clone()) },
        },
        t.fps,
      );
      this.mode = 'flight';
      return;
    }
    // no recording (timeouts, older clients, rejected recordings, rent rolls): throw them here, naturally
    this.mode = 'waiting';
    const go = () => {
      if (this.handled !== roll) return;
      const quick = roll.player !== this.env.myId;
      const sim = simulateAutoThrow(this.pos, this.quat, this.env.host.seatAz(roll.player), this.env.obstacles(), quick);
      const offsets = this.steer(roll.values, sim.restQuats, this.pip);
      this.flight = this.newFlight(sim.frames, sim.flightStart, sim.restQuats, { roll, offsets, values: roll.values });
      this.mode = 'flight';
    };
    if (physicsReady()) go();
    else
      loadPhysics().then(go, () => {
        if (this.handled !== roll) return;
        this.showValuesNow(roll.values);
        this.mode = 'rest';
        this.env.host.settleDice(roll);
      });
  }

  private showValuesNow(values: readonly number[]) {
    for (let i = 0; i < this.count; i++) this.pip[i].copy(chooseFaceOffset(values[i] ?? 1, this.quat[i], this.pip[i]));
  }

  private stepFlight() {
    const f = this.flight;
    if (!f) {
      this.mode = 'rest';
      return;
    }
    const t = (this.now - f.start) / 1000;
    for (let i = 0; i < this.count; i++) {
      const idx = f.pb.sample(i, t, this.pos[i], this.quat[i]);
      if (f.blendFrom && t < BLEND_S) {
        const k = smooth(t / BLEND_S);
        this.pos[i].lerpVectors(f.blendFrom.pos[i], this.pos[i], k);
        this.quat[i].slerpQuaternions(f.blendFrom.quat[i], this.quat[i], k);
      }
      if (!f.swapped[i] && f.offsets && idx >= f.pb.swapFrames[i]) {
        f.swapped[i] = true;
        this.pip[i].copy(f.offsets[i]);
      }
    }
    const cues = f.pb.cues;
    while (f.cue < cues.length && cues[f.cue].t <= t) {
      const c = cues[f.cue++];
      if (this.env.sounds && t - c.t < 0.25) playSound(c.name, { strength: c.strength });
    }
    if (t < f.pb.duration) return;

    // at rest: the dice stay where they landed
    for (let i = 0; i < this.count; i++) {
      f.pb.pose(i, f.pb.count - 1, this.pos[i], this.quat[i]);
      if (f.offsets && !f.swapped[i]) {
        f.swapped[i] = true;
        this.pip[i].copy(f.offsets[i]);
      }
    }
    f.done = true;
    this.mode = 'rest';
    if (f.roll && (!f.local || f.offsets)) this.env.host.settleDice(f.roll);
  }

  private stepRemote(dt: number) {
    if (this.now - this.remoteLast > REMOTE_TIMEOUT_MS) {
      this.dropRemote();
      return;
    }
    const buf = this.remote;
    if (!buf.length) return;
    const rt = this.now - REMOTE_DELAY_MS;
    let i = buf.length - 1;
    while (i > 0 && buf[i].t > rt) i--;
    const a = buf[i];
    const b = buf[Math.min(i + 1, buf.length - 1)];
    const u = b === a ? 0 : THREE.MathUtils.clamp((rt - a.t) / (b.t - a.t), 0, 1);
    const k = 1 - Math.exp(-dt * 16);
    for (let d = 0; d < this.count; d++) {
      const o = d * POSE_SIZE;
      tmpV.set(a.p[o], a.p[o + 1], a.p[o + 2]).lerp(new THREE.Vector3(b.p[o], b.p[o + 1], b.p[o + 2]), u);
      tmpQ
        .set(a.p[o + 3], a.p[o + 4], a.p[o + 5], a.p[o + 6])
        .normalize()
        .slerp(new THREE.Quaternion(b.p[o + 3], b.p[o + 4], b.p[o + 5], b.p[o + 6]).normalize(), u);
      this.pos[d].lerp(tmpV, k);
      this.quat[d].slerp(tmpQ, k);
    }
  }

  /** The other player stopped sending poses without throwing: the dice fall out of their hand. */
  private dropRemote() {
    this.remote = [];
    this.remoteFrom = null;
    if (!physicsReady()) {
      this.mode = 'rest';
      return;
    }
    const rels: ReleaseState[] = this.pos.map((p, i) => ({
      p: p.clone(),
      q: this.quat[i].clone(),
      v: new THREE.Vector3(),
      w: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(4),
    }));
    const sim = simulateThrow(rels, this.env.obstacles());
    this.flight = this.newFlight(sim.frames, 0, sim.restQuats, {});
    this.mode = 'flight';
  }
}
