// Stadtgold animation timeline (plain TS, no React). The game state is the truth; a batch of events
// is replayed as a queue of steps (dice roll, token moves, jail in/out, ownership and building
// changes), each starting when the previous one ends. While steps play, the "view" (where tokens
// stand, who owns what) runs a little behind the state; once the queue is empty the latest state is
// applied again, so the scene can never drift from the truth.
//
// Character motion: every figure has a profile (footprint, height, locomotion; see
// characters/runtime/resolve.ts). Ground types (walk, waddle, slither, roll, drive…) travel along a
// smooth track through the spaces they pass, with eased start/stop, stepping around figures in the
// way and lifting only to clear them; 'float' glides along the same track a little above the board;
// 'hop' types hop space to space (occupied spaces are flown over). Jail and long card moves are one
// big leap for everybody. What can't be cleared is ghosted (the standing figure fades while the mover
// passes). Reactions (celebrate, disappointed, …) are queued per figure after the related move.

import * as THREE from 'three';
import type { DiceThrow2, stadtgold } from '@tabletop/shared';
import {
  BOARD_SIZE,
  JAIL_INDEX,
  PIGGY_SLOT,
  standY,
  JAIL_FLOOR,
  SPACE_W,
  arrangeOnSpace,
  fromViewer,
  lanePoint,
  seatAzimuth,
  type SlotArea,
  type Vec3,
} from './geometry';
import { REACTION_SECONDS, type Locomotion, type ReactionKind } from './characters/types';
import { PAWN_PROFILE, type MotionProfile } from './characters/runtime/resolve';
import {
  arcPoint,
  buildTrack,
  clearArc,
  sampleTrack,
  travelDistance,
  travelTime,
  type Obstacle,
  type Track,
  type TrackSample,
} from './characters/runtime/path';
import { play } from '../../audio/sound';
import { cardReveal } from './cardReveal';

export type { MotionProfile } from './characters/runtime/resolve';

export type AnimationSpeed = stadtgold.Settings['animationSpeed'];

/** duration factor per speed setting */
export const SPEED_FACTOR: Record<AnimationSpeed, number> = { slow: 1.45, normal: 1, fast: 0.6 };

export const HOP_MS = 460;
export const DICE_MS = 1250;
const STEP_SETTLE_MS = 200;
const PROPS_STEP_MS = 230;
const SLIDE_MS = 420;

/** where a token is, as far as the view is concerned (space -1 = lobby, beside the board) */
export interface TokenTruth {
  id: string;
  space: number;
  inJail: boolean;
  hidden: boolean;
}

export interface Truth {
  /** in seat order (= turn order) */
  players: TokenTruth[];
  owners: (string | null)[];
  buildings: number[];
  mortgaged: boolean[];
  dice: [number, number] | null;
}

/** what the board decorations render (immutable snapshot, replaced on change) */
export interface PropsView {
  owners: (string | null)[];
  buildings: number[];
  mortgaged: boolean[];
}

export interface DiceRoll {
  id: number;
  values: [number, number];
  start: number;
  ms: number;
  /** azimuth of the roller's seat: dice are thrown from that side */
  az: number;
  /** the roller (physical dice: their own throw is confirmed by this roll) */
  player: string;
  /** recorded physical throw of both dice (absent: the dice renderer throws them itself) */
  throw?: DiceThrow2;
  /** physical dice: set by settleDice when both dice rest */
  settled?: boolean;
}

/** follow camera: how long it stays on the thrown dice, and how long its way back to the figure takes;
 *  the figure only sets off once the camera is with it again */
const DICE_LOOK_MS = 800;
const CAM_BACK_MS = 1200;

/** physical dice: a roll step ends when both dice rest (settleDice); this is only the safety net */
const DICE_WAIT_MAX_MS = 14_000;

interface Arc {
  from: Vec3;
  to: Vec3;
  h: number;
  t0: number;
  ms: number;
}

/** a ground / float journey along a track (see characters/runtime/path.ts) */
interface Travel {
  track: Track;
  /** absolute start (ms) */
  t0: number;
  /** cruise speed (units/s) and ramp length (s) */
  v: number;
  ramp: number;
  /** seconds */
  total: number;
  /** turn to face the travel direction (off for small shuffles) */
  face: boolean;
  float: boolean;
}

interface Reaction {
  kind: ReactionKind;
  start: number;
  ms: number;
}

/** one board space = one step (CharacterAnimState.stepPhase) */
const STRIDE = SPACE_W;
/** cruise speed of a dice move at normal animation speed (units/s) */
export const CRUISE = 2.3;
/** speed for making room / closing up on a space */
const SHUFFLE = 1.6;
const RAMP_S = 0.6;
/** a walk never takes longer than this (s, at normal speed) */
const WALK_CAP_S = 6.2;
const FLOAT_LIFT = 0.16;
export const GHOST_OPACITY = 0.35;

/** how high a ground character may lift its feet to clear another figure (else: ghosting) */
export function maxLiftFor(loc: Locomotion): number {
  switch (loc) {
    case 'walk':
    case 'waddle':
      return 1.15;
    case 'heavyWalk':
    case 'mechWalk':
      return 0.7;
    case 'float':
    case 'hop':
      return 3;
    default:
      // slither / roll / drive stay on the ground
      return 0.18;
  }
}

function wrapAngle(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

const sample: TrackSample = { x: 0, y: 0, z: 0, tx: 0, tz: 0, lift: 0, air: 0 };

export class TokenMotion {
  readonly pos = new THREE.Vector3();
  yaw = 0;
  rest: Vec3 = [0, 0, 0];
  restYaw = 0;
  arcs: Arc[] | null = null;
  pathStart = 0;
  travel: Travel | null = null;
  /** 0..1 visibility (eliminated tokens shrink away) */
  scale = 0;
  scaleTarget = 1;
  /** keep visible until this time (ms), e.g. while the bankrupt reaction plays */
  holdUntil = -1;
  /** shrink factor of a crowded space */
  layoutScale = 1;
  layoutScaleTarget = 1;
  profile: MotionProfile = PAWN_PROFILE;

  // ---- animation outputs (CharacterAnimState) ----
  /** travelling right now (a scheduled move that hasn't started yet doesn't count) */
  moving = false;
  stepPhase = 0;
  /** 0..1 fraction of the current hop's apex */
  airborne = 0;
  /** travel speed, 1 = cruise at normal animation speed */
  speedNorm = 0;
  /** rad/s */
  turnRate = 0;
  reaction: { kind: ReactionKind; t: number } | null = null;
  opacity = 1;
  /** set by the animator each frame: another figure passes through this one */
  ghost = false;

  private dist = 0;
  private reactQ: Reaction[] = [];
  private curReact: Reaction | null = null;

  constructor(readonly id: string) {}

  /** where the token ends up once its current motion is done */
  endPos(): Vec3 {
    return this.rest;
  }

  /** footprint radius / height as currently drawn */
  get radius() {
    return this.profile.footprint * this.layoutScale;
  }
  get height() {
    return this.profile.height * this.layoutScale;
  }

  snapTo(p: Vec3, yaw: number) {
    this.rest = p;
    this.restYaw = yaw;
    this.arcs = null;
    this.travel = null;
    this.pos.set(...p);
    this.yaw = yaw;
    this.layoutScale = this.layoutScaleTarget;
  }

  /** queue a reaction (plays once the figure stands still; duplicates are dropped) */
  react(kind: ReactionKind) {
    if (this.curReact?.kind === kind || this.reactQ.some((r) => r.kind === kind)) return;
    if (this.reactQ.length >= 2) this.reactQ.shift();
    this.reactQ.push({ kind, start: 0, ms: REACTION_SECONDS[kind] * 1000 });
  }

  get busy() {
    return this.arcs != null || this.travel != null;
  }

  update(now: number, dt: number) {
    const px = this.pos.x;
    const pz = this.pos.z;
    let targetYaw = this.restYaw;
    let rate = 5;
    this.airborne = 0;
    this.moving = false;
    if (this.arcs) {
      const t = now - this.pathStart;
      const last = this.arcs[this.arcs.length - 1];
      if (t >= last.t0 + last.ms) {
        this.arcs = null;
        this.pos.set(...this.rest);
      } else if (t >= 0) {
        let arc = this.arcs[0];
        for (const a of this.arcs) if (t >= a.t0) arc = a;
        const u = Math.min(1, Math.max(0, (t - arc.t0) / arc.ms));
        arcPoint(arc.from, arc.to, arc.h, u, this.pos);
        const dx = arc.to[0] - arc.from[0];
        const dz = arc.to[2] - arc.from[2];
        if (dx * dx + dz * dz > 1e-4) {
          targetYaw = Math.atan2(dx, dz);
          rate = 14;
        }
        this.airborne = arc.h > 1e-3 ? 4 * u * (1 - u) : 0;
        this.stepPhase = u;
        this.moving = true;
      }
    } else if (this.travel) {
      const tr = this.travel;
      const t = (now - tr.t0) / 1000;
      if (t >= tr.total) {
        this.travel = null;
        this.pos.set(...this.rest);
      } else if (t >= 0) {
        const L = tr.track.length;
        const s = travelDistance(t, L, tr.v, tr.ramp);
        sampleTrack(tr.track, s, sample);
        let y = sample.y + sample.lift;
        if (tr.float) {
          // rise into a glide, bob, settle again
          const env = Math.min(1, Math.min(s, L - s) / 0.45);
          const e = env * env * (3 - 2 * env);
          y += e * (FLOAT_LIFT + Math.sin(now * 0.007) * 0.025);
        }
        this.pos.set(sample.x, y, sample.z);
        if (tr.face && (sample.tx || sample.tz)) {
          targetYaw = Math.atan2(sample.tx, sample.tz);
          rate = 16;
        }
        this.airborne = sample.air;
        this.moving = true;
      }
    } else {
      this.pos.set(...this.rest);
    }

    // step phase + speed from the distance actually covered
    const step = Math.hypot(this.pos.x - px, this.pos.z - pz);
    const valid = step < 1.5 && dt > 0;
    if (this.travel && this.moving) {
      if (valid) this.dist += step;
      this.stepPhase = (this.dist / STRIDE) % 1;
    } else if (!this.moving) {
      this.dist = 0;
      this.stepPhase = 0;
    }
    const inst = valid && this.moving ? step / dt / CRUISE : 0;
    this.speedNorm += (Math.min(2, inst) - this.speedNorm) * (1 - Math.exp(-dt * 12));
    if (this.speedNorm < 1e-3) this.speedNorm = 0;

    // turn toward the travel direction / the viewer, the short way round
    const d = wrapAngle(targetYaw - this.yaw);
    const turn = d * (1 - Math.exp(-dt * rate));
    this.yaw = wrapAngle(this.yaw + turn);
    const tr = dt > 0 ? turn / dt : 0;
    this.turnRate += (tr - this.turnRate) * (1 - Math.exp(-dt * 10));

    const want = now < this.holdUntil ? 1 : this.scaleTarget;
    this.scale += (want - this.scale) * (1 - Math.exp(-dt * 10));
    if (Math.abs(this.scale - want) < 0.002) this.scale = want;
    this.layoutScale += (this.layoutScaleTarget - this.layoutScale) * (1 - Math.exp(-dt * 6));
    const op = this.ghost ? GHOST_OPACITY : 1;
    this.opacity += (op - this.opacity) * (1 - Math.exp(-dt * (this.ghost ? 18 : 6)));
    if (Math.abs(this.opacity - op) < 0.003) this.opacity = op;

    // reactions: one at a time, after the figure has come to rest
    if (this.curReact && now >= this.curReact.start + this.curReact.ms) this.curReact = null;
    if (!this.curReact && this.reactQ.length && !this.busy) {
      this.curReact = this.reactQ.shift()!;
      this.curReact.start = now;
    }
    this.reaction = this.curReact ? { kind: this.curReact.kind, t: Math.min(1, Math.max(0, (now - this.curReact.start) / this.curReact.ms)) } : null;
  }
}

type Step =
  | { kind: 'dice'; player: string; dice: [number, number]; throw?: DiceThrow2 }
  | { kind: 'move'; player: string; from: number; to: number; reason: stadtgold.MoveReason; passedGo: boolean }
  | { kind: 'jail'; player: string; inJail: boolean }
  | { kind: 'props'; apply: (p: PropsView) => void }
  | { kind: 'hide'; player: string }
  /** zero-length: queues a reaction on the figure (it plays once the figure stands still) */
  | { kind: 'react'; player: string; reaction: ReactionKind }
  /** visual/sound effect starting at t; returns when the queue may move on */
  | { kind: 'fx'; run: (t: number) => number }
  /** a card is due: the deck is marked and waits for its player to click it (others: a short beat) */
  | { kind: 'cardWait'; player: string; deck: stadtgold.DeckId }
  | { kind: 'cardRead' };

/** how long the local player's deck waits for a click before the card is drawn anyway */
const CARD_WAIT_MINE_MS = 10 * 60_000;   // practically never: my card is drawn by my click
const CARD_WAIT_OTHERS_MS = 1500;
/** the longest the board waits for me to close my card */
const CARD_READ_MAX_MS = 20_000;

/** coins flying from payer to payee (bank / pot = board centre) */
export interface CoinFx {
  from: Vec3;
  to: Vec3;
  start: number;
  ms: number;
  n: number;
}
/** a drawn card lifting off its deck, flipping and showing itself */
export interface CardFx {
  deck: stadtgold.DeckId;
  cardId: string;
  start: number;
  ms: number;
  /** someone else drew it: it is held up over the deck for a moment before it comes to me */
  held: boolean;
}
const COIN_MS = 1150;
// the card's flight from the deck to the camera; the big flat card then takes over (cardReveal.ts)
const CARD_MS = 950;
/** the route shows on the board this long before the figure sets off */
const PATH_PREVIEW_MS = 650;

/** the spaces passed on the way to `move.to` (a card's "go back 3" walks backwards); walk = step along the lane */
function routeOf(fromSpace: number, move: { to: number; reason: stadtgold.MoveReason; passedGo: boolean }) {
  let n = (move.to - fromSpace + 40) % 40;
  let dir = 1;
  if (move.reason === 'card' && !move.passedGo && n >= 37) {
    dir = -1;
    n = 40 - n;
  }
  const walk = fromSpace >= 0 && (move.reason === 'dice' || (move.reason === 'card' && n <= 12));
  const passed: number[] = [];
  if (walk) for (let k = 1; k < n; k++) passed.push((fromSpace + dir * k + 40) % 40);
  return { walk, passed };
}

/** what a token needs for layout and paths */
interface Rest {
  pos: Vec3;
  yaw: number;
  scale: number;
}

/** money received for these reasons makes a figure celebrate… */
const CHEER_REASONS = new Set<stadtgold.PayReason>(['go', 'rent', 'card', 'pot', 'auction']);
/** …paying for these makes it disappointed */
const SIGH_REASONS = new Set<stadtgold.PayReason>(['rent', 'tax', 'jailFine', 'card', 'mortgageInterest']);

interface ViewToken {
  space: number;
  inJail: boolean;
  hidden: boolean;
}

function sameArr<T>(a: readonly T[], b: readonly T[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export class SgAnimator {
  speed = 1;
  /** azimuth of the local viewer's seat (lobby line-up faces it) */
  viewAz = 0;
  onDiceSettled?: (dice: [number, number]) => void;
  onAnimatingChange?: (animating: boolean) => void;

  readonly motions = new Map<string, TokenMotion>();
  private order: string[] = [];
  private view = new Map<string, ViewToken>();
  private props: PropsView = { owners: [], buildings: [], mortgaged: [] };
  private listeners = new Set<() => void>();

  private queue: Step[] = [];
  private current: Step | null = null;
  private currentEnd = 0;
  private pendingTruth: Truth | null = null;
  private busy = false;
  private now = 0;
  /** animator time in ms (effects compare their start against it) */
  get clock() {
    return this.now;
  }
  private lastFrame = -1;

  /** running coin / card effects (SgFx renders them; finished ones are dropped there) */
  coinFx: CoinFx[] = [];
  /** the latest move: spaces stepped on (destination last), when it started and how long it takes */
  pathMarks: { player: string; from: number; spaces: number[]; start: number; ms: number } | null = null;
  cardFx: CardFx | null = null;
  /** the deck waiting to be drawn from (SgFx marks it; mine = the local player may click it) */
  cardWait: { player: string; deck: stadtgold.DeckId; start: number; mine: boolean } | null = null;
  private cardReadFrom = 0;
  /** the local player (set by the scene): only they draw their own cards by hand */
  localId: string | null = null;

  /** the local player clicked the waiting deck: draw now */
  pullCard() {
    if (this.current?.kind === 'cardWait' && this.cardWait?.mine) this.currentEnd = Math.min(this.currentEnd, this.now);
  }

  /** each player's money pile on the table (set by SgTable): coins fly to and from there */
  readonly moneySpots = new Map<string, Vec3>();
  /** where a party's money is (bank / pot: middle of the board) */
  private partyPos(p: string): Vec3 {
    const spot = this.moneySpots.get(p);
    if (spot && this.view.has(p)) return spot;
    const m = this.motions.get(p);
    return m && this.view.has(p) ? [m.pos.x, m.pos.y + 0.5, m.pos.z] : PIGGY_SLOT;
  }
  /** the bank (and the pot) is the piggy bank: when coins last landed in it / left it (SgPiggy reacts) */
  piggyIn = -1e9;
  piggyOut = -1e9;

  /** active / last dice roll (the dice renderer follows it) */
  dice: DiceRoll | null = null;
  /** values shown while idle */
  diceShown: [number, number] = [5, 2];
  diceAz = 0;
  private diceId = 0;
  /** set by the physical dice renderer: a roll step waits for settleDice instead of a fixed time */
  physicalDice = false;

  /** Physical dice: both dice of `roll` rest; the queue moves on (tokens start moving). */
  settleDice(roll: DiceRoll) {
    if (roll.settled) return;
    roll.settled = true;
    if (this.dice === roll && this.current?.kind === 'dice') {
      const rested = this.now + STEP_SETTLE_MS * this.speed;
      this.lookUntil = rested + (this.diceCam ? DICE_LOOK_MS : 0);
      this.currentEnd = Math.min(this.currentEnd, rested + this.diceCamMs);
    }
  }

  /** set by the scene: the camera follows the figure, so it also goes to look at the dice */
  diceCam = false;
  private lookUntil = 0;
  private get diceCamMs() {
    return this.diceCam ? DICE_LOOK_MS + CAM_BACK_MS : 0;
  }
  /** the tray (seat azimuth) whose thrown dice are worth looking at right now, else null */
  diceOnCamera(): number | null {
    return this.current?.kind === 'dice' && this.dice && this.now < this.lookUntil ? this.dice.az : null;
  }

  // ---------- React bindings ----------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getProps = () => this.props;
  private emit() {
    for (const l of this.listeners) l();
  }
  private setProps(p: PropsView) {
    this.props = p;
    this.emit();
  }

  get animating() {
    return this.busy;
  }

  // ---------- truth ----------

  /** Apply the state now (snap = jump, else glide). Deferred while a replay is running. */
  setTruth(truth: Truth, snap = false) {
    if (!snap && (this.current || this.queue.length)) {
      this.pendingTruth = truth;
      return;
    }
    this.applyTruth(truth, snap);
  }

  /** back from a hidden tab: drop what piled up and jump to the latest state (my own waiting card stays) */
  catchUp() {
    if (!this.current && this.queue.length === 0) return;
    if (this.current?.kind === 'cardWait' && this.cardWait?.mine) return;
    // my own card is still to be drawn by hand: let it play out instead of handing it over silently
    if (this.myCardAhead(this.queue)) return;
    this.queue = [];
    this.current = null;
    this.cardWait = null;
    cardReveal.waiting = false;
    const tr = this.pendingTruth;
    this.pendingTruth = null;
    if (tr) this.applyTruth(tr, false);
    this.onShown?.(this.latestSeq);
  }

  private myCardAhead(steps: Step[]): boolean {
    return !!this.localId && steps.some((s) => s.kind === 'cardWait' && s.player === this.localId);
  }

  /** a figure has just stepped onto (or over) Start */
  onPassGo?: (player: string) => void;
  /** called once the events of a batch have all been shown (its seq) */
  onShown?: (seq: number) => void;
  private latestSeq = 0;

  /** Replay events, then settle on `truth`. */
  play(events: stadtgold.GameEvent[], truth: Truth, seq = 0) {
    this.latestSeq = seq;
    const steps = this.stepsFor(events);
    // last step of the batch: tell the UI that what these events caused may now be announced
    steps.push({ kind: 'fx', run: (t) => (this.onShown?.(seq), t) });
    // far behind (e.g. a background tab collected many snapshots): skip to the truth
    if (this.queue.length + steps.length > 60 && !this.myCardAhead([...this.queue, ...steps])) {
      this.queue = [];
      this.current = null;
      this.cardWait = null;
      cardReveal.waiting = false;
      this.applyTruth(truth, false);
      this.onShown?.(seq);
      return;
    }
    this.queue.push(...steps);
    this.pendingTruth = truth;
  }

  private applyTruth(truth: Truth, snap: boolean) {
    this.order = truth.players.map((p) => p.id);
    const ids = new Set(this.order);
    for (const id of [...this.motions.keys()]) if (!ids.has(id)) this.motions.delete(id);
    for (const id of [...this.view.keys()]) if (!ids.has(id)) this.view.delete(id);
    for (const p of truth.players) this.view.set(p.id, { space: p.space, inJail: p.inJail, hidden: p.hidden });

    const prev = this.props;
    if (!sameArr(prev.owners, truth.owners) || !sameArr(prev.buildings, truth.buildings) || !sameArr(prev.mortgaged, truth.mortgaged)) {
      this.setProps({ owners: [...truth.owners], buildings: [...truth.buildings], mortgaged: [...truth.mortgaged] });
    }
    if (truth.dice && !this.diceRolling()) this.diceShown = truth.dice;

    const rests = this.layout();
    for (const p of truth.players) {
      let m = this.motions.get(p.id);
      const r = rests.get(p.id);
      const fresh = !m;
      if (!m) {
        m = new TokenMotion(p.id);
        this.motions.set(p.id, m);
      }
      m.profile = this.profileOf(p.id);
      m.scaleTarget = p.hidden ? 0 : 1;
      if (!r) continue;
      m.layoutScaleTarget = r.scale;
      if (fresh || snap) {
        m.snapTo(r.pos, r.yaw);
        if (snap) m.scale = m.scaleTarget;
      } else this.glide(m, r.pos, r.yaw, this.now);
    }
  }

  // ---------- character profiles ----------

  private profiles = new Map<string, MotionProfile>();

  private profileOf(id: string): MotionProfile {
    return this.profiles.get(id) ?? PAWN_PROFILE;
  }

  /**
   * Footprint / height / locomotion per player (from the chosen characters). Re-arranges the
   * figures when something changed: instantly before the first frame, else they shuffle over.
   */
  setProfiles(profiles: Map<string, MotionProfile>) {
    let changed = false;
    for (const [id, p] of profiles) {
      const old = this.profiles.get(id);
      if (!old || old.footprint !== p.footprint || old.height !== p.height || old.locomotion !== p.locomotion) changed = true;
    }
    if (!changed) return;
    this.profiles = new Map(profiles);
    for (const [id, m] of this.motions) m.profile = this.profileOf(id);
    if (this.current || this.queue.length) return; // the next truth re-arranges
    const rests = this.layout();
    for (const [id, m] of this.motions) {
      const r = rests.get(id);
      if (!r) continue;
      m.layoutScaleTarget = r.scale;
      if (this.lastFrame < 0) m.snapTo(r.pos, r.yaw);
      else this.glide(m, r.pos, r.yaw, this.now);
    }
  }

  // ---------- layout ----------

  private seatIndex(id: string) {
    return this.order.indexOf(id);
  }
  seatAz(id: string) {
    return seatAzimuth(Math.max(0, this.seatIndex(id)), this.order.length);
  }

  /** idle yaw at (x, z): turned toward the local viewer's seat (the board centre for the far side) */
  private idleYaw(x: number, z: number) {
    const [vx, vz] = fromViewer(0, 15, this.viewAz);
    return Math.atan2(vx - x, vz - z);
  }

  /** rest position, yaw and layout scale of every visible token for the current view */
  private layout(): Map<string, Rest> {
    const groups = new Map<string, { space: number; area: SlotArea | 'lobby'; ids: string[] }>();
    for (const id of this.order) {
      const v = this.view.get(id);
      if (!v) continue;
      const area: SlotArea | 'lobby' = v.space < 0 ? 'lobby' : v.space === JAIL_INDEX ? (v.inJail ? 'jail' : 'visiting') : 'space';
      // hidden tokens keep their spot (they shrink away there) but do not take a slot
      const key = v.hidden ? `hidden:${id}` : `${v.space}:${area}`;
      const g = groups.get(key) ?? { space: v.space, area, ids: [] };
      g.ids.push(id);
      groups.set(key, g);
    }
    const out = new Map<string, Rest>();
    for (const g of groups.values()) {
      const radii = g.ids.map((id) => this.profileOf(id).footprint);
      if (g.area === 'lobby') {
        // a line beside the board, facing the viewer
        const gap = 0.2;
        const total = radii.reduce((a, r) => a + 2 * r, 0) + gap * (radii.length - 1);
        let x = -total / 2;
        g.ids.forEach((id, i) => {
          const [wx, wz] = fromViewer(x + radii[i], BOARD_SIZE / 2 + 0.75, this.viewAz);
          x += 2 * radii[i] + gap;
          out.set(id, { pos: [wx, 0, wz], yaw: this.viewAz, scale: 1 });
        });
        continue;
      }
      const hidden = g.ids.length === 1 && this.view.get(g.ids[0])?.hidden;
      if (hidden) {
        // stays where it is while it shrinks away
        const m = this.motions.get(g.ids[0]);
        if (m) out.set(g.ids[0], { pos: m.endPos(), yaw: m.restYaw, scale: m.layoutScaleTarget });
        continue;
      }
      const { pts, scale } = arrangeOnSpace(g.space, radii, g.area);
      const assign = this.assignSlots(g.ids, pts, radii);
      g.ids.forEach((id, i) => {
        const [x, z] = pts[assign[i]];
        out.set(id, { pos: [x, standY(g.space) + (g.area === 'jail' ? JAIL_FLOOR : 0), z], yaw: this.idleYaw(x, z), scale });
      });
    }
    return out;
  }

  /**
   * Slot index per token so the total travel is smallest (paths of an optimal assignment never
   * cross, so re-arranging figures don't bump into each other). A figure only takes a slot made for
   * a footprint at least as big as its own. Exhaustive up to 7 tokens.
   */
  private assignSlots(ids: string[], slots: [number, number][], radii: number[]): number[] {
    const n = ids.length;
    const from = ids.map((id) => this.motions.get(id)?.endPos() ?? null);
    const cost = (i: number, s: number) => {
      const f = from[i];
      const misfit = radii[i] > radii[s] + 1e-6 ? 1e3 : 0;
      return misfit + (f ? Math.hypot(f[0] - slots[s][0], f[2] - slots[s][1]) : 0);
    };
    if (n <= 1 || from.every((f) => !f)) return ids.map((_, i) => i);
    if (n > 7) {
      // greedy, in seat order
      const used = new Set<number>();
      return ids.map((_, i) => {
        let best = -1;
        for (let s = 0; s < n; s++) if (!used.has(s) && (best < 0 || cost(i, s) < cost(i, best))) best = s;
        used.add(best);
        return best;
      });
    }
    let best: number[] = ids.map((_, i) => i);
    let bestCost = Infinity;
    const perm: number[] = [];
    const used = new Array<boolean>(n).fill(false);
    const rec = (i: number, acc: number) => {
      if (acc >= bestCost - 1e-9) return;
      if (i === n) {
        bestCost = acc;
        best = [...perm];
        return;
      }
      for (let s = 0; s < n; s++) {
        if (used[s]) continue;
        used[s] = true;
        perm.push(s);
        rec(i + 1, acc + cost(i, s));
        perm.pop();
        used[s] = false;
      }
    };
    rec(0, 0);
    return best;
  }

  /**
   * Move a resting figure to a new rest: hop types (and any change of level, e.g. lobby -> board)
   * hop; everybody else shuffles over, stepping around the others. `maxMs` = time budget.
   */
  private glide(m: TokenMotion, to: Vec3, yaw: number, t0: number, maxMs = SLIDE_MS) {
    m.restYaw = yaw;
    const from: Vec3 = m.busy ? [m.pos.x, m.arcs ? m.endPos()[1] : m.rest[1], m.pos.z] : m.endPos();
    const d = Math.hypot(to[0] - from[0], to[2] - from[2]);
    if (d < 1e-3 && Math.abs(to[1] - from[1]) < 1e-3) {
      m.rest = to;
      return;
    }
    if (m.arcs) {
      // mid-flight: land on the new spot instead
      const last = m.arcs[m.arcs.length - 1];
      last.to = to;
      m.rest = to;
      return;
    }
    const obstacles = this.obstacles(m.id);
    const p = m.profile;
    const sp = this.speed;
    const r = p.footprint * m.layoutScaleTarget;
    const elev = Math.abs(to[1] - from[1]) > 0.01;
    if (p.locomotion === 'hop' || elev) {
      const ms = Math.min(1100, (elev ? 420 : 260) + d * 70) * sp;
      const h = clearArc(from, to, elev ? 0.45 + d * 0.06 : 0.1 + d * 0.12, r, obstacles);
      m.arcs = [{ from, to, h, t0: 0, ms }];
      m.pathStart = t0;
      m.travel = null;
    } else {
      const track = buildTrack([from, to], r, maxLiftFor(p.locomotion), obstacles, true);
      let v = (d > 1.2 ? CRUISE : SHUFFLE) / sp;
      let ramp = Math.min(RAMP_S * sp, track.length / v);
      const budget = Math.max(maxMs * sp, 160) / 1000;
      let total = travelTime(track.length, v, ramp);
      if (d <= 1.2 && total > budget) {
        ramp = Math.min(ramp, budget / 3);
        v = track.length / Math.max(0.05, budget - ramp);
        total = travelTime(track.length, v, ramp);
      }
      m.travel = { track, t0, v, ramp, total, face: d > 0.55, float: p.locomotion === 'float' && d > 0.55 };
      m.arcs = null;
    }
    m.rest = to;
  }

  /** where the other figures are and will be */
  private obstacles(except: string): Obstacle[] {
    const out: Obstacle[] = [];
    for (const [id, m] of this.motions) {
      if (id === except || m.scaleTarget === 0) continue;
      const r = m.profile.footprint * m.layoutScaleTarget;
      const h = m.profile.height * m.layoutScaleTarget;
      out.push({ x: m.rest[0], y: m.rest[1], z: m.rest[2], r, h });
      if (m.busy) out.push({ x: m.pos.x, y: m.rest[1], z: m.pos.z, r, h });
    }
    return out;
  }

  /** Re-layout after a view change; everyone except `mover` glides to their new spot. */
  private relayout(mover: string | null, t0: number, slideMs = SLIDE_MS) {
    const rests = this.layout();
    for (const [id, m] of this.motions) {
      if (id === mover) continue;
      const r = rests.get(id);
      if (!r) continue;
      m.layoutScaleTarget = r.scale;
      this.glide(m, r.pos, r.yaw, t0, slideMs);
    }
    return rests;
  }

  // ---------- events -> steps ----------

  private stepsFor(events: stadtgold.GameEvent[]): Step[] {
    const steps: Step[] = [];
    const props = (apply: (p: PropsView) => void) => steps.push({ kind: 'props', apply });
    const react = (player: string, reaction: ReactionKind) => steps.push({ kind: 'react', player, reaction });
    const fx = (run: (t: number) => number) => steps.push({ kind: 'fx', run });
    const coins = (from: string, to: string, amount: number, reason?: stadtgold.PayReason) =>
      fx((t) => {
        const ms = COIN_MS * this.speed;
        const n = Math.max(2, Math.min(9, Math.round(amount / 60)));
        this.coinFx.push({ from: this.partyPos(from), to: this.partyPos(to), start: t, ms, n });
        if (!this.view.has(to)) this.piggyIn = t + ms;
        if (!this.view.has(from)) this.piggyOut = t;
        // building and Start have their own sounds; a purchase clinks once the coins are in the piggy bank
        if (reason === 'purchase') play('sgCoins', { delay: (ms * 0.85) / 1000, volume: from === this.localId ? 1 : 0.6 });
        else if (reason !== 'build' && reason !== 'go') {
          if (to === this.localId) play('sgGet', { delay: (ms * 0.85) / 1000 });
          else play('sgPay', { volume: from === this.localId ? 1 : 0.6 });
        }
        return t + (to === this.localId || from === this.localId ? ms + n * 60 : ms * 0.4);
      });
    for (const e of events) {
      switch (e.type) {
        case 'diceRolled':
          steps.push({ kind: 'dice', player: e.player, dice: e.dice, throw: e.throw });
          break;
        case 'moved':
          // first the whole route lights up on the board, then the figure sets off
          fx((t) => {
            const v = this.view.get(e.player);
            if (!v || v.space < 0 || e.reason === 'jail') return t;
            const { passed } = routeOf(v.space, e);
            const ms = PATH_PREVIEW_MS * this.speed;
            this.pathMarks = { player: e.player, from: v.space, spaces: [...passed, e.to], start: t + ms, ms: (passed.length + 1) * 320 * this.speed };
            return t + ms;
          });
          steps.push({ kind: 'move', player: e.player, from: e.from, to: e.to, reason: e.reason, passedGo: e.passedGo });
          break;
        case 'paid':
          if (e.amount > 0) coins(e.from, e.to, e.amount, e.reason);
          // only players have a view entry (not the bank / the pot); checked when the step starts
          if (e.amount > 0 && CHEER_REASONS.has(e.reason)) react(e.to, 'celebrate');
          if (e.amount > 0 && SIGH_REASONS.has(e.reason)) react(e.from, 'disappointed');
          break;
        case 'potCollected':
          coins('pot', e.player, e.amount);
          react(e.player, 'celebrate');
          break;
        case 'sentToJail':
          steps.push({ kind: 'jail', player: e.player, inJail: true });
          react(e.player, 'jailIn');
          break;
        case 'leftJail':
          react(e.player, 'jailOut');
          steps.push({ kind: 'jail', player: e.player, inJail: false });
          break;
        case 'bought':
        case 'auctionWon':
          props((p) => (p.owners[e.space] = e.player));
          react(e.player, 'excited');
          break;
        case 'propertyTransferred':
          props((p) => (p.owners[e.space] = e.to));
          break;
        case 'propertyReturnedToBank':
          props((p) => {
            p.owners[e.space] = null;
            p.buildings[e.space] = 0;
            p.mortgaged[e.space] = false;
          });
          break;
        case 'mortgaged':
          props((p) => (p.mortgaged[e.space] = true));
          break;
        case 'unmortgaged':
          props((p) => (p.mortgaged[e.space] = false));
          break;
        case 'cardDrawn':
          steps.push({ kind: 'cardWait', player: e.player, deck: e.deck });
          fx((t) => {
            const held = e.player !== this.localId;
            const ms = CARD_MS * (held ? 2.2 : 1) * this.speed;
            this.cardFx = { deck: e.deck, cardId: e.cardId, start: t, ms, held };
            return t + ms;
          });
          if (e.player === this.localId) steps.push({ kind: 'cardRead' });
          break;
        case 'built':
          fx((t) => {
            // as long as the pop-in lasts (houses 0.38 s one after another, the hotel waits for the houses to leave)
            const hotel = e.level >= 5;
            play('sgBuild', { delay: hotel ? 0.25 : 0.05, length: (hotel ? 0.55 : 0.45) * this.speed });
            return t;
          });
          props((p) => (p.buildings[e.space] = e.level));
          break;
        case 'soldBuilding':
          props((p) => (p.buildings[e.space] = e.level));
          break;
        case 'bankrupt':
          steps.push({ kind: 'hide', player: e.player });
          break;
        case 'gameOver':
          react(e.winner, 'victory');
          // everybody else gives a little round of applause
          for (const r of e.ranking) if (r.player !== e.winner) react(r.player, 'celebrate');
          break;
        default:
          break;
      }
    }
    return steps;
  }

  private diceRolling() {
    return !!this.dice && !this.dice.settled && this.now < this.dice.start + this.dice.ms;
  }

  /** start a step at time t; returns its end time */
  private begin(step: Step, t: number): number {
    const sp = this.speed;
    switch (step.kind) {
      case 'dice': {
        // physical dice: wait for settleDice (both dice at rest), at most DICE_WAIT_MAX_MS
        const ms = this.physicalDice ? DICE_WAIT_MAX_MS : DICE_MS * sp;
        this.diceAz = this.seatAz(step.player);
        this.dice = { id: ++this.diceId, values: step.dice, start: t, ms, az: this.diceAz, player: step.player, throw: step.throw };
        // physical dice: replaced by settleDice with the moment they really rest
        this.lookUntil = t + ms + (this.physicalDice ? 0 : STEP_SETTLE_MS * sp + DICE_LOOK_MS);
        return t + ms + STEP_SETTLE_MS * sp + (this.physicalDice ? 0 : this.diceCamMs);
      }
      case 'props': {
        const p = this.props;
        const next: PropsView = { owners: [...p.owners], buildings: [...p.buildings], mortgaged: [...p.mortgaged] };
        step.apply(next);
        this.setProps(next);
        return t + PROPS_STEP_MS * sp;
      }
      case 'hide': {
        const v = this.view.get(step.player);
        const m = this.motions.get(step.player);
        if (v) v.hidden = true;
        // the figure plays its bankrupt reaction, then shrinks away; the others close up afterwards
        const hold = REACTION_SECONDS.bankrupt * 1000 * 0.9;
        if (m) {
          m.react('bankrupt');
          m.holdUntil = t + hold;
          m.scaleTarget = 0;
        }
        this.relayout(step.player, t + hold + 200 * sp);
        return t + 400 * sp;
      }
      case 'react': {
        const m = this.motions.get(step.player);
        if (m && this.view.has(step.player) && !this.view.get(step.player)!.hidden) m.react(step.reaction);
        return t;
      }
      case 'jail': {
        const v = this.view.get(step.player);
        const m = this.motions.get(step.player);
        if (!v || !m || v.inJail === step.inJail) {
          if (v) v.inJail = step.inJail;
          return t;
        }
        v.inJail = step.inJail;
        if (v.space !== JAIL_INDEX) return t;
        const rests = this.relayout(step.player, t);
        const r = rests.get(step.player);
        if (!r) return t;
        // in / out of the cell: one hop for everybody (over the bars)
        const from = m.endPos();
        const ms = 460 * sp;
        m.layoutScaleTarget = r.scale;
        const h = clearArc(from, r.pos, 0.4, m.profile.footprint * r.scale, this.obstacles(step.player));
        m.arcs = [{ from: [...from], to: r.pos, h, t0: 0, ms }];
        m.pathStart = t;
        m.travel = null;
        m.rest = r.pos;
        m.restYaw = r.yaw;
        if (step.inJail) play('sgJail', { delay: Math.max(0, ms / 1000 - 0.32) });
        return t + ms + STEP_SETTLE_MS * sp;
      }
      case 'fx':
        return step.run(t);
      case 'cardWait': {
        const mine = !!this.localId && step.player === this.localId && this.view.has(step.player);
        this.cardWait = { player: step.player, deck: step.deck, start: t, mine };
        cardReveal.waiting = mine;
        return t + (mine ? CARD_WAIT_MINE_MS : CARD_WAIT_OTHERS_MS * this.speed);
      }
      case 'cardRead':
        this.cardReadFrom = t;
        return t + CARD_READ_MAX_MS;
      case 'move':
        return this.beginMove(step, t);
    }
  }

  private beginMove(step: Extract<Step, { kind: 'move' }>, t: number): number {
    const sp = this.speed;
    const v = this.view.get(step.player);
    const m = this.motions.get(step.player);
    if (!v || !m) return t;
    const fromSpace = v.space;
    v.space = step.to;
    v.inJail = step.reason === 'jail';
    const start = m.endPos();

    // where everyone will stand afterwards (mover included)
    const rests = this.layout();
    const r = rests.get(step.player);
    if (!r) return t;
    m.layoutScaleTarget = r.scale;
    const prof = m.profile;
    const rad = prof.footprint * r.scale;

    // the others: figures on the target space make room first (their new spots count), the ones
    // left behind close up once the mover has gone (their current spots count)
    const obstacles: Obstacle[] = [];
    for (const [id, om] of this.motions) {
      if (id === step.player || om.scaleTarget === 0) continue;
      const rr = rests.get(id);
      const sc = rr?.scale ?? om.layoutScaleTarget;
      const at = this.view.get(id)?.space === step.to && rr ? rr.pos : om.endPos();
      obstacles.push({ x: at[0], y: at[1], z: at[2], r: om.profile.footprint * sc, h: om.profile.height * sc });
    }

    const { walk, passed } = routeOf(fromSpace, step);

    let tt: number;
    let firstMs: number;
    let lastMs: number;
    if (!walk) {
      // jail, long card moves, the first move from the lobby: one big leap
      const d = Math.hypot(r.pos[0] - start[0], r.pos[2] - start[2]);
      const ms = Math.min(1700, 480 + d * 45) * sp;
      const h = clearArc(start, r.pos, Math.min(2.4, 0.6 + d * 0.11), rad, obstacles);
      m.arcs = [{ from: start, to: r.pos, h, t0: 0, ms }];
      m.travel = null;
      tt = firstMs = lastMs = ms;
    } else if (prof.locomotion === 'hop') {
      // hop space to space; spaces where somebody stands are flown over in one longer hop
      const occupied = new Set<number>();
      for (const [id, vv] of this.view) if (id !== step.player && !vv.hidden && vv.space >= 0) occupied.add(vv.space);
      const touch: { p: Vec3; spans: number }[] = [{ p: start, spans: 0 }];
      let spans = 0;
      for (const s of passed) {
        spans++;
        if (occupied.has(s)) continue;
        const [x, z] = lanePoint(s);
        touch.push({ p: [x, standY(s), z], spans });
        spans = 0;
      }
      touch.push({ p: r.pos, spans: spans + 1 });
      const arcs: Arc[] = [];
      tt = 0;
      for (let i = 1; i < touch.length; i++) {
        const a = touch[i - 1].p;
        const b = touch[i].p;
        const k = touch[i].spans;
        const ms = HOP_MS * (1 + 0.5 * (k - 1)) * sp;
        const h = clearArc(a, b, 0.3 + 0.09 * (k - 1), rad, obstacles);
        arcs.push({ from: a, to: b, h, t0: tt, ms });
        tt += ms;
      }
      m.arcs = arcs;
      m.travel = null;
      firstMs = arcs[0]?.ms ?? 0;
      lastMs = arcs[arcs.length - 1]?.ms ?? 0;
    } else {
      // walk / waddle / slither / roll / drive / float along the lane, around the others
      const pts: Vec3[] = [start];
      for (const s of passed) {
        const [x, z] = lanePoint(s);
        pts.push([x, standY(s), z]);
      }
      pts.push(r.pos);
      const track = buildTrack(pts, rad, maxLiftFor(prof.locomotion), obstacles, true);
      const ramp = RAMP_S * sp;
      let vel = CRUISE / sp;
      const cap = WALK_CAP_S * sp;
      if (travelTime(track.length, vel, ramp) > cap) vel = track.length / Math.max(0.3, cap - ramp);
      const total = travelTime(track.length, vel, ramp);
      m.travel = { track, t0: t, v: vel, ramp, total, face: true, float: prof.locomotion === 'float' };
      m.arcs = null;
      tt = total * 1000;
      firstMs = lastMs = Math.min(tt, (SPACE_W / vel + ramp) * 1000);
    }
    if (step.reason === 'jail') play('sgJail', { delay: Math.max(0, tt / 1000 - 0.32) });
    m.pathStart = t;
    m.rest = r.pos;
    m.restYaw = r.yaw;
    // step marks on the board (SgPathMarks) + the camera's follow zoom use this
    this.pathMarks = { player: step.player, from: step.from, spaces: [...passed, step.to], start: t, ms: tt };

    for (const [id, om] of this.motions) {
      if (id === step.player) continue;
      const rr = rests.get(id);
      if (!rr) continue;
      om.layoutScaleTarget = rr.scale;
      const vv = this.view.get(id);
      if (vv?.space === step.to) {
        // make room before the mover arrives
        const ms = Math.max(160, Math.min(SLIDE_MS * sp, tt - lastMs));
        this.glide(om, rr.pos, rr.yaw, t + Math.max(0, tt - lastMs - ms), ms / sp);
      } else {
        this.glide(om, rr.pos, rr.yaw, t + firstMs * 0.6);
      }
    }
    // the moment the figure steps onto Start: the salary is announced right then
    if (step.passedGo && this.onPassGo) {
      const route = [...passed, step.to];
      const k = walk ? route.indexOf(0) : route.length - 1;
      const at = t + (tt * (k < 0 ? route.length : k + 1)) / route.length;
      const who = step.player;
      setTimeout(() => this.onPassGo?.(who), Math.max(0, at - this.now));
    }
    return t + tt + STEP_SETTLE_MS * sp;
  }

  private finish(step: Step) {
    if (step.kind === 'cardWait') (this.cardWait = null), (cardReveal.waiting = false);
    if (step.kind === 'dice') {
      this.diceShown = step.dice;
      this.onDiceSettled?.(step.dice);
    }
  }

  // ---------- frame ----------

  /**
   * Last line of defence against figures passing through each other (a motorcycle can't jump a
   * bear): when a moving figure is about to overlap another one, the slower of the two fades to a
   * ghost until they are apart again. The trigger distance grows with speed so the fade is done in time.
   */
  private updateGhosts() {
    const list = [...this.motions.values()].filter((m) => m.scale > 0.05);
    for (const m of list) m.ghost = false;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!a.moving && !b.moving) continue;
        // a figure in mid-hop is planned to clear the other one: only a real touch counts then
        const hopping = a.airborne > 0.05 || b.airborne > 0.05;
        const v = Math.max(a.speedNorm, b.speedNorm);
        // fast movers fade the other one a little ahead of contact; shuffling neighbours only on a real touch
        const reach = a.radius + b.radius + (hopping || v < 0.6 ? 0 : 0.04 + 0.25 * v);
        if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) >= reach) continue;
        // above it (a hop over) is fine
        if (a.pos.y >= b.pos.y + b.height - 0.02 || b.pos.y >= a.pos.y + a.height - 0.02) continue;
        const ghost = a.moving && !b.moving ? b : b.moving && !a.moving ? a : a.speedNorm < b.speedNorm ? a : b;
        ghost.ghost = true;
      }
    }
  }

  update(nowMs: number) {
    const dt = this.lastFrame < 0 ? 0 : Math.min(0.1, (nowMs - this.lastFrame) / 1000);
    this.lastFrame = nowMs;
    this.now = nowMs;
    let chainT: number | null = null;
    for (let guard = 0; guard < 200; guard++) {
      if (!this.current) {
        const next = this.queue.shift();
        if (!next) break;
        this.current = next;
        this.currentEnd = this.begin(next, chainT ?? nowMs);
      }
      // my card has been closed again: go on (it needs a moment to appear first)
      if (this.current.kind === 'cardRead' && !cardReveal.open && nowMs > this.cardReadFrom + 600) this.currentEnd = Math.min(this.currentEnd, nowMs);
      if (nowMs >= this.currentEnd) {
        this.finish(this.current);
        chainT = this.currentEnd;
        this.current = null;
        continue;
      }
      break;
    }
    if (!this.current && this.queue.length === 0 && this.pendingTruth) {
      const tr = this.pendingTruth;
      this.pendingTruth = null;
      this.applyTruth(tr, false);
    }
    this.updateGhosts();
    let moving = false;
    for (const m of this.motions.values()) {
      m.update(nowMs, dt);
      if (m.busy) moving = true;
    }
    // my own card lying on its deck waiting for my click is not "animating": what happened before it
    // (the walk, Start money) may show meanwhile
    const waitingOnMe = this.current?.kind === 'cardWait' && !!this.cardWait?.mine && !moving;
    const busy = !waitingOnMe && (!!this.current || this.queue.length > 0 || moving || this.diceRolling());
    if (busy !== this.busy) {
      this.busy = busy;
      this.onAnimatingChange?.(busy);
    }
  }
}

/** Build the view truth from the game state (or the lobby seats). */
export function truthFrom(
  game: stadtgold.State | null,
  seats: { id: string }[],
): Truth {
  if (!game) {
    return {
      players: seats.map((s) => ({ id: s.id, space: -1, inJail: false, hidden: false })),
      owners: Array(40).fill(null),
      buildings: Array(40).fill(0),
      mortgaged: Array(40).fill(false),
      dice: null,
    };
  }
  return {
    players: game.players.map((p) => ({ id: p.id, space: p.position, inJail: p.inJail, hidden: p.eliminated })),
    owners: game.owners,
    buildings: game.buildings,
    mortgaged: game.mortgaged,
    dice: game.dice,
  };
}
