import { submerge } from './submerge';
import { mnHarbour } from './mnMap';
// Imperative animation timeline for the scene. React renders the scene once; per-frame motion is
// driven from useFrame by reading this object, so animations never cause React re-renders.
//
// While `busy`, pieces rest at `display` (the board as it was before the events, updated step by
// step). When idle, pieces rest at `truth` (= state.pieces): state is always the source of truth.

import * as THREE from 'three';
import { SIX_COLORS, THROW_MAX_SECONDS, boardColors, goalStart, isSafeField, type ActionKind, type BoardSize, type Color, type DiceThrow, type GameEvent } from '@tabletop/shared';
import { ACTION_MS } from './buoyArt';
import { heading, headingAt, planMove, sailPose, sailTurn, sailingArc, turnTo } from './sail';
import { play as playSound, type PlayOptions, type SoundName } from '../audio/sound';
import { nearestField, OVERBOARD } from './harbour/plan';
import { absoluteFieldOf, hopPath, piecePosition, progressOfField, type Vec3 } from './layout';
import {
  KNOCK_CUES,
  SIMPLE_KNOCK_MS,
  knockDuration,
  KNOCK_MS,
  knockPose,
  planKnock,
  prefersReducedMotion,
  type KnockPlan,
} from './capture/knock';
import {
  HOP_MS,
  POP_H,
  POP_TRAVEL,
  easeInOutCubic,
  flySampler,
  glidePlan,
  hopPose,
  planHops,
  popSampler,
  solveLift,
  ghostSpans,
  type Arc,
  type GhostSpan,
  type Obstacle,
} from './hops';

export type Pieces = Record<Color, number[]>;

export { HOP_MS, easeInOutCubic };
export const POP_MS = 460;
export const FLY_MS = 680;
/** apex of a plain capture's flight home */
const FLY_H = 2.3;
/** A roll step ends when the physical die rests (settleDice); this is only the safety net. */
export const ROLL_MAX_MS = (THROW_MAX_SECONDS + 6) * 1000;
/** a cue that is this late (tab was in the background) is dropped instead of played */
const CUE_STALE_MS = 250;

type Step =
  | { kind: 'roll'; value: number; color: Color; throw?: DiceThrow }
  | { kind: 'hop'; color: Color; piece: number; from: number; to: number; victim?: Victim }
  | { kind: 'fly'; color: Color; piece: number }
  | ({ kind: 'action' } & Omit<BuoyPopup, 'start'>)
  | { kind: 'sound'; name: SoundName };

/** a boat has reached a buoy: what floats up there, and whom the cannon fires at */
export interface BuoyPopup {
  start: number;
  action: ActionKind;
  field: number;
  color: Color;
  piece: number;
  done: boolean;
  target?: Victim;
}

interface SoundCue {
  at: number;
  name: SoundName;
  opts?: PlayOptions;
  /** piece key of a knock this cue belongs to (kept while that knock keeps playing) */
  owner?: string;
}

/** the piece a move knocks off its field */
interface Victim {
  color: Color;
  piece: number;
}

export interface PieceTween {
  /** glide: back to its rest spot after an animation was cut short */
  kind: 'hop' | 'pop' | 'fly' | 'knock' | 'glide';
  start: number;
  /** points[0] = start position, then one waypoint per field */
  points: THREE.Vector3[];
  stepMs: number;
  /** hop / glide: the airborne stretches (fields taken by other pieces are flown over, never landed on) */
  arcs?: Arc[];
  /** hop / glide: total duration (ms) */
  ms?: number;
  /** sea chart: which way the boat points at each of `points` */
  turns?: number[];
  /** pop / fly: apex height (raised to clear pieces on the way) */
  lift?: number;
  /** attacker: its last hop comes in with momentum and bumps the victim (ms from start) */
  impact?: { at: number; land: number; momentum: boolean };
  /** victim: the knock it plays (`start` = moment of impact) */
  knock?: KnockPlan;
}

/** reduced motion: the victim hops home first, the attacker sets off when it is nearly there */
const SIMPLE_LEAD_MS = SIMPLE_KNOCK_MS * 0.75;
/** see-through fallback: opacity and fade times */
const GHOST_ALPHA = 0.35;
const GHOST_IN_MS = 140;
const GHOST_OUT_MS = 220;

interface Ghost {
  key: string;
  /** fade-in starts (never before the fade was planned, so it cannot pop in) */
  in0: number;
  from: number;
  to: number;
  /** the tween this fade belongs to (kept while that tween keeps playing) */
  owner: string;
}
const LAND_SQUASH_MS = 110;

/** A roll the die has to act out (Dice.tsx): the step ends when the die rests (settleDice). */
export interface DiceRoll {
  start: number;
  value: number;
  color: Color;
  /** the thrower's recorded flight; absent → the die simulates its own throw */
  throw?: DiceThrow;
}

export const pieceKey = (color: Color, piece: number) => `${color}-${piece}`;

const clone = (p: Pieces): Pieces =>
  Object.fromEntries(SIX_COLORS.map((c) => [c, [...(p[c] ?? [])]])) as Pieces;

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const smooth01 = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

const v3 = (p: Vec3) => new THREE.Vector3(p[0], p[1], p[2]);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const scratchPos = new THREE.Vector3();
const scratchQuat = new THREE.Quaternion();
const scratchTurn = new THREE.Quaternion();

/** Board position before `events` were applied, derived backwards from the resulting state. */
export function piecesBefore(after: Pieces, events: GameEvent[], board?: BoardSize): Pieces {
  const pre = clone(after);
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.type === 'moved') pre[e.color][e.piece] = e.from;
    else if (e.type === 'captured') pre[e.color][e.piece] = e.from ?? -1;
  }
  return pre;
}

export class SceneAnimator {
  truth: Pieces;
  display: Pieces;
  busy = false;
  /** world positions per piece key, owned by the piece components */
  positions = new Map<string, THREE.Vector3>();
  tweens = new Map<string, PieceTween>();
  dice: DiceRoll | null = null;
  diceValue = 6;
  hovered: string | null = null;
  /** the die while it flies (set by Dice each frame): pieces it hits tip over and stand back up */
  flyingDie: THREE.Vector3 | null = null;
  /** its velocity (units/s) */
  flyingDieVel = new THREE.Vector3();
  /** knocks between pieces (chain reactions): contact point and velocity of the hitter, by piece key */
  pushes = new Map<string, { x: number; z: number; vx: number; vz: number }>();
  /** where each piece's body is right now, on the board plane: foot centre and head (equal when standing) */
  bodies = new Map<string, { fx: number; fz: number; hx: number; hz: number }>();
  onDiceSettled: ((value: number) => void) | undefined;
  /** a boat has just reached a buoy */
  onAction: ((popup: BuoyPopup) => void) | undefined;
  popup: BuoyPopup | null = null;
  /** play sound effects in step with the animations (off for decorative previews) */
  sounds = false;
  /** play the "your turn" chime as soon as the running animations are over */
  turnChime = false;

  private cues: SoundCue[] = [];
  private ghosts: Ghost[] = [];
  private queue: Step[] = [];
  private current: { step: Step; end: number } | null = null;
  private now = 0;

  constructor(
    pieces: Pieces,
    readonly board: BoardSize = 4,
  ) {
    this.truth = clone(pieces);
    this.display = clone(pieces);
  }

  /** The die acting out `roll` has come to rest: end the roll step (reveals the value). */
  settleDice(roll: DiceRoll) {
    if (this.dice !== roll || this.current?.step.kind !== 'roll') return;
    this.current.end = Math.min(this.current.end, this.now);
  }

  /** clock time (ms) of the last update() */
  get time() {
    return this.now;
  }

  /** where a piece stands at rest: on a safe field, several stand side by side */
  restPosition(color: Color, piece: number): Vec3 {
    const src = this.busy ? this.display : this.truth;
    return this.spot(color, piece, this.restProgress(color, piece), src);
  }

  /** the way a boat points where it stands */
  restTurn(color: Color, piece: number, out: THREE.Quaternion) {
    return turnTo(heading(color, this.restProgress(color, piece), piece, this.board), out);
  }

  private spot(color: Color, piece: number, progress: number, src: Pieces): Vec3 {
    const at = piecePosition(color, progress, piece, this.board);
    const field = absoluteFieldOf(color, progress, this.board);
    if (field === null || !isSafeField(field, this.board)) return at;
    const self = pieceKey(color, piece);
    const here = boardColors(this.board).flatMap((c) =>
      (src[c] ?? []).flatMap((p, i) => (pieceKey(c, i) === self || absoluteFieldOf(c, p, this.board) === field ? [pieceKey(c, i)] : [])),
    );
    if (here.length < 2) return at;
    // two stand across the path (seen from the middle), more in a little circle
    const turn = Math.atan2(at[2], at[0]) + Math.PI / 2 + (here.indexOf(self) / here.length) * Math.PI * 2;
    const r = here.length === 2 ? 0.3 : 0.4;
    return [at[0] + Math.cos(turn) * r, at[1], at[2] + Math.sin(turn) * r];
  }

  setTruth(pieces: Pieces) {
    this.truth = clone(pieces);
  }

  restProgress(color: Color, piece: number) {
    const src = this.busy ? this.display : this.truth;
    return src[color]?.[piece] ?? -1;
  }

  /** Replace whatever is playing with the animation of `events` (resulting in `after`). */
  play(events: GameEvent[], after: Pieces) {
    this.truth = clone(after);
    // cut short whatever is still playing, but never swallow a dice result the HUD waits for.
    // A die that is physically in flight keeps rolling: its result only counts once it rests.
    const flying = this.current?.step.kind === 'roll' ? this.current : null;
    const pending = this.queue.filter((s): s is Extract<Step, { kind: 'roll' }> => s.kind === 'roll');
    this.queue = [];
    this.current = flying;
    // a knocked piece finishes its tumble and hop home (it is cosmetic and ends at its base) unless
    // the new events move that very piece
    const cut = [...this.tweens.keys()];
    const knocks = [...this.tweens].filter(
      ([k, tw]) =>
        tw.kind === 'knock' &&
        this.now >= tw.start && // already hit (otherwise there is no knock to finish)
        !events.some((e) => (e.type === 'moved' || e.type === 'captured') && pieceKey(e.color, e.piece) === k),
    );
    this.tweens.clear();
    for (const [k, tw] of knocks) this.tweens.set(k, tw);
    const keptCues = this.cues.filter((c) => c.owner && this.tweens.has(c.owner));
    if (!flying) this.dice = null;
    this.cues = keptCues;
    // fades of cut-short moves restore now (smoothly)
    for (const g of this.ghosts) if (!this.tweens.has(g.owner)) g.to = Math.min(g.to, this.now);
    for (const s of pending) {
      this.diceValue = s.value;
      this.onDiceSettled?.(s.value);
    }

    const steps: Step[] = [];
    const handled = new Set<number>();
    events.forEach((e, i) => {
      if (handled.has(i)) return;
      if (e.type === 'rolled') steps.push({ kind: 'roll', value: e.value, color: e.color, throw: e.throw });
      else if (e.type === 'moved') {
        const hop: Extract<Step, { kind: 'hop' }> = { kind: 'hop', color: e.color, piece: e.piece, from: e.from, to: e.to };
        steps.push(hop);
        // the mover knocks the captured piece off its field (any further capture: plain hop home)
        for (let j = i + 1; j < events.length; j++) {
          const c = events[j];
          if (c.type === 'moved' || c.type === 'action') break;
          if (c.type === 'captured' && !c.shot) {
            handled.add(j);
            if (!hop.victim) hop.victim = { color: c.color, piece: c.piece };
            else steps.push({ kind: 'fly', color: c.color, piece: c.piece });
          }
        }
      } else if (e.type === 'action') {
        const shot = events[i + 1];
        const target = shot?.type === 'captured' && shot.shot ? { color: shot.color, piece: shot.piece } : undefined;
        steps.push({ kind: 'action', action: e.action, field: e.field, color: e.color, piece: e.piece, done: e.done, target });
      } else if (e.type === 'captured') steps.push({ kind: 'fly', color: e.color, piece: e.piece });
      else if (e.type === 'finished') steps.push({ kind: 'sound', name: 'finish' });
      else if (e.type === 'gameOver') steps.push({ kind: 'sound', name: 'gameOver' });
    });

    if (steps.length === 0) {
      this.busy = !!flying;
      if (flying) this.display = clone(after);
    } else {
      this.display = piecesBefore(after, events, this.board);
      this.queue = steps;
      this.busy = true;
    }
    this.glideHome(cut.filter((k) => !this.tweens.has(k)));
  }

  /**
   * Pieces whose animation was just cut short hop back to their rest spot in an arc that clears
   * the other pieces, instead of sliding through them. (A piece the new events move starts its
   * own move from wherever it is, which replaces this.)
   */
  private glideHome(keys: string[]) {
    const reduced = prefersReducedMotion();
    for (const key of keys) {
      const pos = this.positions.get(key);
      const dash = key.lastIndexOf('-');
      const color = key.slice(0, dash) as Color;
      const piece = Number(key.slice(dash + 1));
      if (!pos || !this.truth[color]) continue;
      const rest = v3(this.restPosition(color, piece));
      if (pos.distanceTo(rest) < 0.02) continue;
      const points = [pos.clone(), rest];
      const plan = glidePlan(points[0], rest, this.obstacles([key]), reduced);
      this.tweens.set(key, { kind: 'glide', start: this.now, points, stepMs: HOP_MS, arcs: plan.arcs, ms: plan.total });
      this.addGhosts(plan.ghosts, this.now, key);
    }
  }

  private gliding() {
    for (const tw of this.tweens.values()) if (tw.kind === 'glide') return true;
    return false;
  }

  /** Every other piece at its rest spot, as obstacles for a moving one. */
  private obstacles(exclude: string[]): Obstacle[] {
    const src = this.busy ? this.display : this.truth;
    const out: Obstacle[] = [];
    for (const c of boardColors(this.board)) {
      (src[c] ?? []).forEach((progress, i) => {
        const key = pieceKey(c, i);
        if (exclude.includes(key)) return;
        const [x, , z] = this.spot(c, i, progress, src);
        out.push({ key, x, z });
      });
    }
    return out;
  }

  private addGhosts(spans: GhostSpan[], start: number, owner: string) {
    for (const g of spans) {
      const from = start + g.t0;
      // fade in ahead of the overlap; if it starts right away, fade in as it begins (quickly)
      const in0 = Math.max(this.now, from - GHOST_IN_MS);
      this.ghosts.push({ key: g.key, in0, from: Math.max(from, in0 + GHOST_IN_MS * 0.6), to: start + g.t1, owner });
    }
  }

  /** Opacity of a piece (1 = solid): it only fades when another piece cannot fly clear of it. */
  ghostAlpha(key: string): number {
    let v = 0;
    for (const g of this.ghosts) {
      if (g.key !== key) continue;
      const fadeIn = smooth01((this.now - g.in0) / (g.from - g.in0));
      const fadeOut = 1 - smooth01((this.now - g.to) / GHOST_OUT_MS);
      v = Math.max(v, Math.min(fadeIn, fadeOut));
    }
    return 1 - (1 - GHOST_ALPHA) * v;
  }

  /** Advance the timeline. Call once per frame with the clock time in ms. */
  update(now: number) {
    this.now = now;
    this.advance(now);
    // knocks that outlived their move (cut short by newer events) end on their own
    for (const [k, tw] of this.tweens) {
      // (+100 ms: a knock still inside its own step is ended by finish(), which also rests it at base)
      if (tw.kind === 'knock' && now - tw.start >= knockDuration(tw.knock!) + 100) this.tweens.delete(k);
      if (tw.kind === 'glide' && now - tw.start >= (tw.ms ?? 0)) this.tweens.delete(k);
    }
    if (this.ghosts.length) this.ghosts = this.ghosts.filter((g) => now < g.to + GHOST_OUT_MS);
    if (this.sounds) this.playCues(now);
  }

  private advance(now: number) {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      if (this.current && now >= this.current.end) {
        this.finish(this.current.step);
        this.current = null;
      }
      if (this.current) return;
      // a piece still hopping back after a cut-short animation would cross the next move's path
      const head = this.queue[0];
      if (head && (head.kind === 'hop' || head.kind === 'fly') && this.gliding()) return;
      const next = this.queue.shift();
      if (!next) {
        if (this.busy) {
          this.busy = false;
          this.display = clone(this.truth);
        }
        if (this.turnChime && !this.dice) {
          this.turnChime = false;
          this.cue(now + 160, 'yourTurn');
        }
        return;
      }
      this.current = { step: next, end: now + this.begin(next, now) };
    }
  }

  private cue(at: number, name: SoundName, opts?: PlayOptions, owner?: string) {
    if (this.sounds) this.cues.push({ at, name, opts, owner });
  }

  private playCues(now: number) {
    if (!this.cues.length) return;
    this.cues = this.cues.filter((c) => {
      if (now < c.at) return true;
      if (now - c.at < CUE_STALE_MS) playSound(c.name, c.opts);
      return false;
    });
  }

  /** Sound cues for one step, timed to the tween that begin() sets up. */
  private cueStep(step: Step, now: number) {
    if (!this.sounds) return;
    if (step.kind === 'sound') {
      // the arpeggio follows the last hop; the game-over flourish lets it ring first
      this.cue(now + (step.name === 'gameOver' ? 650 : 60), step.name);
    } else if (step.kind === 'roll') {
      // the die's own flight plays its bounces and the settle knock (Dice.tsx)
    } else if (step.kind === 'action') {
      if (step.action === 'wind' || step.action === 'current') this.cue(now, 'whoosh');
      else if (step.action === 'cannon' && step.done) this.cue(now, 'hullStrike');
      else this.cue(now, 'goal', { note: step.done ? 2 : 0 });
    } else if (step.kind === 'fly') {
      const ms = this.tweens.get(pieceKey(step.color, step.piece))?.stepMs ?? FLY_MS;
      this.cue(now, 'capture');
      this.cue(now + 40, 'whoosh');
      this.cue(now + ms, 'baseLand');
    } else if (step.victim) {
      this.cueCapture(step);
    } else if (step.from < 0) {
      const ms = this.tweens.get(pieceKey(step.color, step.piece))?.stepMs ?? POP_MS;
      this.cue(now, 'lift');
      this.cue(now + ms * POP_TRAVEL, 'place');
      this.cue(now + ms, 'hop', { volume: 0.35 });
    } else {
      // one tock per touch-down (fields flown over make no sound), the landing on the last
      const arcs = this.tweens.get(pieceKey(step.color, step.piece))?.arcs ?? [];
      arcs.forEach((arc, i) => {
        if (arc.sail) this.cue(now + arc.t0 + 40, 'seaSplash', { volume: 0.3 });
        const at = now + arc.t0 + arc.ms;
        if (i < arcs.length - 1) this.cue(at, 'hop', { volume: 0.85 + Math.random() * 0.2 });
        else this.cue(at, 'hopLand');
      });
      const last = arcs[arcs.length - 1];
      if (last && step.to >= goalStart(this.board) && step.from < goalStart(this.board)) {
        this.cue(now + last.t0 + last.ms + 30, 'goal', { note: step.to - goalStart(this.board) });
      }
    }
  }

  /** Cues for a capturing move: approach, knock, the victim's tumble, its hop home and landing. */
  private cueCapture(step: Extract<Step, { kind: 'hop' }>) {
    const atw = this.tweens.get(pieceKey(step.color, step.piece));
    const vtw = step.victim && this.tweens.get(pieceKey(step.victim.color, step.victim.piece));
    const att = atw?.impact;
    const vic = vtw?.knock;
    if (!atw || !vtw || !att || !vic) return;
    // the attacker's clock (reduced motion: it sets off once the victim has left)
    const s = atw.start;
    if (step.from < 0) {
      this.cue(s, 'lift');
    } else {
      const arcs = atw.arcs ?? [];
      for (let i = 0; i < arcs.length - 1; i++) {
        this.cue(s + arcs[i].t0 + arcs[i].ms, 'hop', { volume: 0.85 + Math.random() * 0.2 });
      }
      if (arcs[0]?.sail) this.cue(s + 40, 'seaSplash', { volume: 0.3 });
    }
    const hit = vtw.start;
    this.cue(hit, vic.simple ? 'capture' : 'hullStrike');
    if (vic.simple) {
      const vk = pieceKey(step.victim!.color, step.victim!.piece);
      this.cue(hit + 30, 'whoosh', undefined, vk);
      this.cue(hit + knockDuration(vic), 'baseLand', undefined, vk);
      this.cue(s + att.land, 'hopLand', { volume: 0.8 });
      return;
    }
    // the victim's sounds stay with its knock, even if the next events cut the move short
    const vk = pieceKey(step.victim!.color, step.victim!.piece);
    if (mnHarbour()) this.cue(s + att.land, 'hopLand', { volume: 0.8 });
    this.cue(hit + knockDuration(vic)*.31, 'seaSplash', undefined, vk);
    this.cue(hit + knockDuration(vic)*.76, 'seaSplash', {volume:.45}, vk);
    this.cue(hit + KNOCK_CUES.land, 'baseLand', {volume:.22}, vk);
  }

  private begin(step: Step, now: number): number {
    const ms = this.beginTween(step, now);
    this.cueStep(step, now);
    return ms;
  }

  private beginTween(step: Step, now: number): number {
    if (step.kind === 'sound') return 0;
    if (step.kind === 'roll') {
      this.dice = { start: now, value: step.value, color: step.color, throw: step.throw };
      return ROLL_MAX_MS;
    }
    if (step.kind === 'action') {
      const { kind: _, ...popup } = step;
      this.popup = { ...popup, start: now };
      this.onAction?.(this.popup);
      return ACTION_MS;
    }
    const key = pieceKey(step.color, step.piece);
    const startPos = this.positions.get(key)?.clone()
      ?? v3(this.spot(step.color, step.piece, this.display[step.color][step.piece]!, this.display));
    if (step.kind === 'fly') {
      const to = v3(piecePosition(step.color, -1, step.piece, this.board));
      // at sea a cannoned boat goes down where it lies and comes up again in its harbour
      if (!prefersReducedMotion()) {
        const knock = planKnock(startPos, to, startPos.clone().setY(0), false, this.obstacles([key]), key);
        this.overboard(knock);
        const turns = this.homewardTurns(step.color, step.piece, startPos);
        this.tweens.set(key, { kind: 'knock', start: now, points: [startPos, to], turns, stepMs: KNOCK_MS, knock });
        this.addGhosts(knock.ghosts, now, key);
        return knockDuration(knock) + 40;
      }
      // tumbling home high over everything (higher still if a piece is in the way)
      const { h, ghosts } = solveLift(flySampler(startPos, to, 1), this.obstacles([key]), FLY_H, 3.4);
      const ms = FLY_MS * Math.max(1, Math.sqrt(h / FLY_H));
      const turns = this.homewardTurns(step.color, step.piece, startPos);
      this.tweens.set(key, { kind: 'fly', start: now, points: [startPos, to], turns, stepMs: ms, lift: h });
      this.addGhosts(ghostSpans(ghosts, 0, ms), now, key);
      return ms + 40;
    }
    const points = [startPos, ...hopPath(step.color, step.piece, step.from, step.to, this.board).map(v3)];
    // landing beside whoever already stands on a safe field
    points[points.length - 1] = v3(this.spot(step.color, step.piece, step.to, this.display));
    if (step.victim) return this.beginCapture(step, step.victim, now, points);
    const obstacles = this.obstacles([key]);
    if (step.from < 0) {
      const pop = this.planPop(points, obstacles);
      this.tweens.set(key, { kind: 'pop', start: now, points, stepMs: pop.ms, lift: pop.h });
      this.addGhosts(pop.ghosts, now, key);
      return pop.ms + 40;
    }
    const plan = planMove(points, this.waterLegs(step), obstacles, { reduced: prefersReducedMotion() });
    this.tweens.set(key, { kind: 'hop', start: now, points, turns: this.moveTurns(step, points), stepMs: HOP_MS, arcs: plan.arcs, ms: plan.total });
    this.addGhosts(plan.ghosts, now, key);
    return plan.total + 60;
  }

  private moveTurns(step: { color: Color; piece: number; from: number }, points: THREE.Vector3[]) {
    return points.map((_, i) => heading(step.color, step.from + i, step.piece, this.board));
  }

  /** where a thrown boat points: as it lay on the ring, then as it waits in its harbour */
  private homewardTurns(color: Color, piece: number, from: THREE.Vector3) {
    return [headingAt(from.x, from.z, this.board), heading(color, -1, piece, this.board)];
  }

  /** in the harbour town a thrown boat goes over the edge of the quay into the basin, clear of the jetties */
  private overboard(knock: KnockPlan) {
    if (!mnHarbour() || knock.simple) return;
    const spot = nearestField(knock.from.x, knock.from.z, this.board) % 10;
    const aside = spot === 9 ? (Math.random() < 0.5 ? 1 : -1) * 0.95 : spot === 0 ? 0.5 : spot === 8 ? -0.5 : 0;
    knock.dir.set(-knock.from.x, 0, -knock.from.z).normalize().applyAxisAngle(Y_AXIS, -aside);
    knock.axis.set(knock.dir.z, 0, -knock.dir.x);
    knock.ghosts.length = 0;
  }

  /** how many fields of this move are sailed: all on the sea chart's track, none on a jetty or the quay */
  private waterLegs(step: { from: number; to: number }) {
    if (mnHarbour() || step.from < 0) return 0;
    return Math.max(0, Math.min(step.to, goalStart(this.board) - 1) - step.from);
  }

  /** Out of the base onto the start field, over any piece in the way. */
  private planPop(points: THREE.Vector3[], obstacles: Obstacle[]) {
    const { h, ghosts } = solveLift(popSampler(points[0], points[points.length - 1]), obstacles, POP_H);
    const ms = POP_MS * Math.max(1, Math.sqrt(h / POP_H));
    return { h, ms, ghosts: ghostSpans(ghosts, 0, ms * POP_TRAVEL) };
  }

  /** The capturing move: attacker tween with an impact moment, victim knock starting at it. */
  private beginCapture(step: Extract<Step, { kind: 'hop' }>, victim: Victim, now: number, points: THREE.Vector3[]) {
    const simple = prefersReducedMotion();
    const key = pieceKey(step.color, step.piece);
    const vkey = pieceKey(victim.color, victim.piece);
    const obstacles = this.obstacles([key, vkey]);
    // reduced motion: no bump; the victim hops home first and the attacker follows
    const start = now + (simple ? SIMPLE_LEAD_MS : 0);
    // (out of the base too: one long arc that comes in from the side like any other capture, so
    // the victim is bumped over instead of being landed on)
    const plan = planMove(points, this.waterLegs(step), obstacles, { strike: !simple, reduced: simple });
    const last = plan.arcs[plan.arcs.length - 1];
    const land = plan.total;
    const at = last.strike ? last.t0 + last.strike.t1 : land;
    const lastFrom = points[last.a];
    this.tweens.set(key, {
      kind: 'hop',
      start,
      points,
      turns: this.moveTurns(step, points),
      stepMs: HOP_MS,
      arcs: plan.arcs,
      ms: plan.total,
      impact: { at, land, momentum: !simple && !last.sail },
    });
    this.addGhosts(plan.ghosts, start, key);

    const from = this.positions.get(vkey)?.clone()
      ?? v3(piecePosition(victim.color, this.display[victim.color][victim.piece]!, victim.piece, this.board));
    const home = v3(piecePosition(victim.color, -1, victim.piece, this.board));
    const travel = points[points.length - 1].clone().sub(lastFrom);
    // knocked: the attacker stands on the victim's field when it hops home. Reduced motion: the
    // attacker has not set off yet, so it is an ordinary obstacle where it stands.
    const knock = simple
      ? planKnock(from, home, travel, true, this.obstacles([vkey]))
      : planKnock(from, home, travel, false, obstacles, key);
    this.overboard(knock);
    const hit = simple ? now : start + at;
    this.tweens.set(vkey, { kind: 'knock', start: hit, points: [from, home], turns: this.homewardTurns(victim.color, victim.piece, from), stepMs: 0, knock });
    // from here on its knock tween places it; once that ends it rests at its base
    this.display[victim.color][victim.piece] = -1;
    this.addGhosts(knock.ghosts, hit, vkey);

    const end = Math.max(start - now + land + (simple ? 0 : LAND_SQUASH_MS), hit - now + knockDuration(knock));
    return end + 40;
  }

  private finish(step: Step) {
    if (step.kind === 'sound' || step.kind === 'action') return;
    if (step.kind === 'roll') {
      this.diceValue = step.value;
      this.dice = null;
      this.onDiceSettled?.(step.value);
      return;
    }
    const key = pieceKey(step.color, step.piece);
    this.tweens.delete(key);
    this.display[step.color][step.piece] = step.kind === 'fly' ? -1 : step.to;
    if (step.kind === 'hop' && step.victim) {
      this.tweens.delete(pieceKey(step.victim.color, step.victim.piece));
      this.display[step.victim.color][step.victim.piece] = -1;
    }
  }

  /** Writes the animated position of a piece into `out`; returns false when no tween is active. */
  tweenPosition(key: string, out: THREE.Vector3): boolean {
    const tw = this.tweens.get(key);
    if (!tw) return false;
    const elapsed = this.now - tw.start;
    const pts = tw.points;

    if (tw.kind === 'knock') {
      const plan = tw.knock!;
      if (plan.simple) knockPose(plan, elapsed, out, scratchQuat);
      else {
        const { home, drop, drift } = mnHarbour() ? submerge(elapsed / knockDuration(plan), OVERBOARD.deep, OVERBOARD.far) : submerge(elapsed / knockDuration(plan));
        out.copy(home ? plan.home : plan.from).addScaledVector(plan.dir, drift);
        out.y -= drop;
      }
      return true;
    }
    if (tw.kind === 'hop' || tw.kind === 'glide') {
      // (a reduced-motion attacker waits at its field until its start time)
      hopPose(tw.arcs ?? [], pts, Math.max(0, elapsed), out);
      return true;
    }
    if (tw.kind === 'pop') {
      const t = Math.min(Math.max(0, elapsed) / tw.stepMs, 1);
      const a = pts[0];
      const b = pts[pts.length - 1];
      const tm = Math.min(t / POP_TRAVEL, 1);
      out.lerpVectors(a, b, easeInOutCubic(tm));
      if (t < POP_TRAVEL) out.y += (tw.lift ?? POP_H) * 4 * tm * (1 - tm);
      else {
        const u = (t - POP_TRAVEL) / (1 - POP_TRAVEL);
        out.y += 0.14 * 4 * u * (1 - u);
      }
      return true;
    }
    // fly back to base
    const t = Math.min(Math.max(0, elapsed) / tw.stepMs, 1);
    out.lerpVectors(pts[0], pts[1], easeInOutCubic(t));
    out.y += (tw.lift ?? FLY_H) * 4 * t * (1 - t);
    return true;
  }

  /** Orientation of an animated piece; returns false when it should stand upright. */
  tweenOrientation(key: string, out: THREE.Quaternion): boolean {
    const tw = this.tweens.get(key);
    if (!tw) return false;
    if (tw.kind === 'knock') {
      const plan = tw.knock!;
      const t = (this.now - tw.start) / knockDuration(plan);
      if (plan.simple) {
        knockPose(plan, this.now - tw.start, scratchPos, out);
        out.multiply(turnTo(tw.turns![t < 0.5 ? 0 : 1]!, scratchTurn));
      } else {
        const sink = submerge(t);
        out.setFromAxisAngle(plan.axis, sink.tilt).multiply(turnTo(tw.turns![sink.home ? 1 : 0]!, scratchTurn));
      }
      return true;
    }
    if (tw.kind === 'hop') {
      const at = this.now - tw.start;
      const sail = sailingArc(tw.arcs, at);
      if (sail) {
        sailTurn(sail, at - sail.t0, tw.turns![sail.a]!, tw.turns![sail.b]!, out);
        return true;
      }
      // hopping: the boat comes round while it is in the air
      const arc = tw.arcs!.find((a) => at < a.t0 + a.ms) ?? tw.arcs![tw.arcs!.length - 1]!;
      turnTo(tw.turns![arc.a]!, out).slerp(turnTo(tw.turns![arc.b]!, scratchTurn), Math.min(1, Math.max(0, (at - arc.t0) / arc.ms)));
      return true;
    }
    if (tw.kind !== 'fly') return false;
    // a plain capture (no knock): the piece tumbles once on its way home
    const t = Math.min((this.now - tw.start) / tw.stepMs, 1);
    out.setFromAxisAngle(X_AXIS, Math.PI * 2 * easeInOutCubic(t));
    out.multiply(turnTo(tw.turns![t < 0.5 ? 0 : 1]!, scratchTurn));
    return true;
  }

  /** where a sailing boat was `back` ms ago, for its wake; false when it was not under way then */
  wakePoint(key: string, back: number, out: THREE.Vector3): boolean {
    const tw = this.tweens.get(key);
    if (tw?.kind !== 'hop') return false;
    const at = this.now - tw.start - back;
    const arc = sailingArc(tw.arcs, at);
    if (!arc) return false;
    sailPose(arc, at - arc.t0, out);
    return true;
  }

  /** Vertical squash (1 = none): the victim on impact and at its landing, the attacker on landing. */
  tweenSquash(key: string): number {
    const tw = this.tweens.get(key);
    if (!tw) return 1;
    const elapsed = this.now - tw.start;
    if (tw.kind === 'knock') return tw.knock!.simple ? knockPose(tw.knock!, elapsed, scratchPos, scratchQuat) : 1;
    const imp = tw.impact;
    if (!imp || !imp.momentum) return 1;
    const t = elapsed - imp.land;
    return t > 0 && t < LAND_SQUASH_MS ? 1 - 0.12 * Math.sin((Math.PI * t) / LAND_SQUASH_MS) : 1;
  }
}
