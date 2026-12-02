// Imperative animation timeline for the scene. React renders the scene once; per-frame motion is
// driven from useFrame by reading this object, so animations never cause React re-renders.
//
// While `busy`, pieces rest at `display` (the board as it was before the events, updated step by
// step). When idle, pieces rest at `truth` (= state.pieces): state is always the source of truth.

import * as THREE from 'three';
import { COLORS, GOAL_START, THROW_MAX_SECONDS, type Color, type DiceThrow, type GameEvent } from '@tabletop/shared';
import { play as playSound, type PlayOptions, type SoundName } from '../audio/sound';
import { absoluteFieldOf, hopPath, piecePosition, progressOfField, type Vec3 } from './layout';
import {
  KNOCK_CUES,
  knockDuration,
  knockPose,
  planKnock,
  prefersReducedMotion,
  type KnockPlan,
} from './capture/knock';

export type Pieces = Record<Color, number[]>;

export const HOP_MS = 125;
export const POP_MS = 460;
export const FLY_MS = 680;
/** A roll step ends when the physical die rests (settleDice); this is only the safety net. */
export const ROLL_MAX_MS = (THROW_MAX_SECONDS + 6) * 1000;
/** a cue that is this late (tab was in the background) is dropped instead of played */
const CUE_STALE_MS = 250;

type Step =
  | { kind: 'roll'; value: number; color: Color; throw?: DiceThrow }
  | { kind: 'hop'; color: Color; piece: number; from: number; to: number; victim?: Victim }
  | { kind: 'fly'; color: Color; piece: number }
  | { kind: 'sound'; name: SoundName };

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
  kind: 'hop' | 'pop' | 'fly' | 'knock';
  start: number;
  /** points[0] = start position, then one waypoint per field */
  points: THREE.Vector3[];
  stepMs: number;
  /** attacker: its last hop comes in with momentum and bumps the victim (ms from start) */
  impact?: { at: number; land: number; momentum: boolean };
  /** victim: the knock it plays (`start` = moment of impact) */
  knock?: KnockPlan;
}

/** the capturing hop: last segment is longer and bumps the victim part-way through */
const LAST_HOP_MS = HOP_MS * 1.7;
const IMPACT_U = 0.48;
const IMPACT_X = 0.5;
const POP_IMPACT = 0.52;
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
  Object.fromEntries(COLORS.map((c) => [c, [...(p[c] ?? [])]])) as Pieces;

export const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

const v3 = (p: Vec3) => new THREE.Vector3(p[0], p[1], p[2]);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const scratchPos = new THREE.Vector3();
const scratchQuat = new THREE.Quaternion();

/** Board position before `events` were applied, derived backwards from the resulting state. */
export function piecesBefore(after: Pieces, events: GameEvent[]): Pieces {
  const pre = clone(after);
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.type === 'moved') pre[e.color][e.piece] = e.from;
    else if (e.type === 'captured') {
      const mover = findCapturingMove(events, i, e.by);
      const field = mover ? absoluteFieldOf(mover.color, mover.to) : null;
      pre[e.color][e.piece] = field == null ? -1 : progressOfField(e.color, field);
    }
  }
  return pre;
}

function findCapturingMove(events: GameEvent[], idx: number, by: Color) {
  let best: Extract<GameEvent, { type: 'moved' }> | null = null;
  let bestDist = Infinity;
  events.forEach((e, j) => {
    if (e.type === 'moved' && e.color === by && Math.abs(j - idx) < bestDist) {
      best = e;
      bestDist = Math.abs(j - idx);
    }
  });
  return best as Extract<GameEvent, { type: 'moved' }> | null;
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
  onDiceSettled: ((value: number) => void) | undefined;
  /** play sound effects in step with the animations (off for decorative previews) */
  sounds = false;
  /** play the "your turn" chime as soon as the running animations are over */
  turnChime = false;

  private cues: SoundCue[] = [];
  private queue: Step[] = [];
  private current: { step: Step; end: number } | null = null;
  private now = 0;

  constructor(pieces: Pieces) {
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
        events.forEach((c, j) => {
          if (c.type === 'captured' && c.by === e.color && !handled.has(j)) {
            handled.add(j);
            if (!hop.victim) hop.victim = { color: c.color, piece: c.piece };
            else steps.push({ kind: 'fly', color: c.color, piece: c.piece });
          }
        });
      } else if (e.type === 'captured') steps.push({ kind: 'fly', color: e.color, piece: e.piece });
      else if (e.type === 'finished') steps.push({ kind: 'sound', name: 'finish' });
      else if (e.type === 'gameOver') steps.push({ kind: 'sound', name: 'gameOver' });
    });

    if (steps.length === 0) {
      this.busy = !!flying;
      if (flying) this.display = clone(after);
      return;
    }
    this.display = piecesBefore(after, events);
    this.queue = steps;
    this.busy = true;
  }

  /** Advance the timeline. Call once per frame with the clock time in ms. */
  update(now: number) {
    this.now = now;
    this.advance(now);
    // knocks that outlived their move (cut short by newer events) end on their own
    for (const [k, tw] of this.tweens) {
      // (+100 ms: a knock still inside its own step is ended by finish(), which also rests it at base)
      if (tw.kind === 'knock' && now - tw.start >= knockDuration(tw.knock!) + 100) this.tweens.delete(k);
    }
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
  private cueStep(step: Step, now: number, points: number) {
    if (!this.sounds) return;
    if (step.kind === 'sound') {
      // the arpeggio follows the last hop; the game-over flourish lets it ring first
      this.cue(now + (step.name === 'gameOver' ? 650 : 60), step.name);
    } else if (step.kind === 'roll') {
      // the die's own flight plays its bounces and the settle knock (Dice.tsx)
    } else if (step.kind === 'fly') {
      this.cue(now, 'capture');
      this.cue(now + 40, 'whoosh');
      this.cue(now + FLY_MS, 'baseLand');
    } else if (step.victim) {
      this.cueCapture(step, now, points);
    } else if (step.from < 0) {
      this.cue(now, 'lift');
      this.cue(now + POP_MS * 0.72, 'place');
      this.cue(now + POP_MS, 'hop', { volume: 0.35 });
    } else {
      // one tock per field (a waypoint is reached at the end of each HOP_MS segment)
      for (let i = 1; i <= points; i++) {
        const at = now + i * HOP_MS;
        if (i < points) this.cue(at, 'hop', { volume: 0.85 + Math.random() * 0.2 });
        else this.cue(at, 'hopLand');
      }
      if (step.to >= GOAL_START && step.from < GOAL_START) {
        this.cue(now + points * HOP_MS + 30, 'goal', { note: step.to - GOAL_START });
      }
    }
  }

  /** Cues for a capturing move: approach, knock, the victim's tumble, its hop home and landing. */
  private cueCapture(step: Extract<Step, { kind: 'hop' }>, now: number, points: number) {
    const att = this.tweens.get(pieceKey(step.color, step.piece))?.impact;
    const vic = step.victim && this.tweens.get(pieceKey(step.victim.color, step.victim.piece))?.knock;
    if (!att || !vic) return;
    if (step.from < 0) {
      this.cue(now, 'lift');
    } else {
      for (let i = 1; i < points; i++) this.cue(now + i * HOP_MS, 'hop', { volume: 0.85 + Math.random() * 0.2 });
    }
    const hit = now + att.at;
    this.cue(hit, 'capture');
    if (vic.simple) {
      const vk = pieceKey(step.victim!.color, step.victim!.piece);
      this.cue(hit + 30, 'whoosh', undefined, vk);
      this.cue(hit + knockDuration(vic), 'baseLand', undefined, vk);
      return;
    }
    this.cue(now + att.land, 'hopLand', { volume: 0.8 });
    // the victim's sounds stay with its knock, even if the next events cut the move short
    const vk = pieceKey(step.victim!.color, step.victim!.piece);
    this.cue(hit + KNOCK_CUES.ground, 'hop', { volume: 0.6 }, vk);
    this.cue(hit + KNOCK_CUES.rebound, 'hop', { volume: 0.22 }, vk);
    this.cue(hit + KNOCK_CUES.stand, 'lift', { volume: 0.5 }, vk);
    this.cue(hit + KNOCK_CUES.takeoff, 'whoosh', undefined, vk);
    this.cue(hit + KNOCK_CUES.land, 'baseLand', undefined, vk);
  }

  private begin(step: Step, now: number): number {
    const ms = this.beginTween(step, now);
    const segs = step.kind === 'hop' ? (this.tweens.get(pieceKey(step.color, step.piece))?.points.length ?? 1) - 1 : 0;
    this.cueStep(step, now, segs);
    return ms;
  }

  private beginTween(step: Step, now: number): number {
    if (step.kind === 'sound') return 0;
    if (step.kind === 'roll') {
      this.dice = { start: now, value: step.value, color: step.color, throw: step.throw };
      return ROLL_MAX_MS;
    }
    const key = pieceKey(step.color, step.piece);
    const startPos = this.positions.get(key)?.clone()
      ?? v3(piecePosition(step.color, this.display[step.color][step.piece], step.piece));
    if (step.kind === 'fly') {
      const to = v3(piecePosition(step.color, -1, step.piece));
      this.tweens.set(key, { kind: 'fly', start: now, points: [startPos, to], stepMs: FLY_MS });
      return FLY_MS + 40;
    }
    const path = hopPath(step.color, step.piece, step.from, step.to).map(v3);
    if (step.victim) return this.beginCapture(step, step.victim, now, [startPos, ...path]);
    if (step.from < 0) {
      this.tweens.set(key, { kind: 'pop', start: now, points: [startPos, ...path], stepMs: POP_MS });
      return POP_MS + 40;
    }
    this.tweens.set(key, { kind: 'hop', start: now, points: [startPos, ...path], stepMs: HOP_MS });
    return path.length * HOP_MS + 60;
  }

  /** The capturing move: attacker tween with an impact moment, victim knock starting at it. */
  private beginCapture(step: Extract<Step, { kind: 'hop' }>, victim: Victim, now: number, points: THREE.Vector3[]) {
    const simple = prefersReducedMotion();
    const pop = step.from < 0;
    const segs = points.length - 1;
    const pre = (segs - 1) * HOP_MS;
    const land = pop ? POP_MS * 0.72 : simple ? segs * HOP_MS : pre + LAST_HOP_MS;
    const at = simple ? land : pop ? POP_MS * POP_IMPACT : pre + LAST_HOP_MS * IMPACT_U;
    this.tweens.set(pieceKey(step.color, step.piece), {
      kind: pop ? 'pop' : 'hop',
      start: now,
      points,
      stepMs: pop ? POP_MS : HOP_MS,
      impact: { at, land, momentum: !simple && !pop },
    });

    const vkey = pieceKey(victim.color, victim.piece);
    const from = this.positions.get(vkey)?.clone()
      ?? v3(piecePosition(victim.color, this.display[victim.color][victim.piece], victim.piece));
    const home = v3(piecePosition(victim.color, -1, victim.piece));
    const travel = points[segs].clone().sub(points[pop ? 0 : segs - 1]);
    const knock = planKnock(from, home, travel, simple);
    this.tweens.set(vkey, { kind: 'knock', start: now + at, points: [from, home], stepMs: 0, knock });

    const end = Math.max(land + (simple ? 0 : LAND_SQUASH_MS), at + knockDuration(knock));
    return end + 40;
  }

  private finish(step: Step) {
    if (step.kind === 'sound') return;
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
    const segs = pts.length - 1;

    if (tw.kind === 'knock') {
      knockPose(tw.knock!, elapsed, out, scratchQuat);
      return true;
    }
    if (tw.kind === 'hop' && tw.impact?.momentum && elapsed >= (segs - 1) * tw.stepMs) {
      // capturing hop: speeds in, bumps the victim at IMPACT_U, loses its momentum and plops down
      const a = pts[segs - 1];
      const b = pts[segs];
      const u = Math.min((elapsed - (segs - 1) * tw.stepMs) / LAST_HOP_MS, 1);
      let x: number;
      let y: number;
      if (u < IMPACT_U) {
        x = IMPACT_X * Math.pow(u / IMPACT_U, 1.4);
        const q = u / 0.6;
        y = 0.5 * 4 * q * (1 - q);
      } else {
        const v = (u - IMPACT_U) / (1 - IMPACT_U);
        x = IMPACT_X + (1 - IMPACT_X) * easeInOutSine(v);
        const q = IMPACT_U / 0.6;
        const y0 = 0.5 * 4 * q * (1 - q);
        y = (1 - v) * (1 - v) * y0 + 2 * v * (1 - v) * (y0 + 0.06);
      }
      out.lerpVectors(a, b, x);
      out.y += y;
      return true;
    }
    if (tw.kind === 'hop') {
      const f = Math.min(elapsed / tw.stepMs, segs);
      const i = Math.min(Math.floor(f), segs - 1);
      const u = Math.min(f - i, 1);
      out.lerpVectors(pts[i], pts[i + 1], easeInOutSine(u));
      out.y += 0.42 * 4 * u * (1 - u);
      return true;
    }
    if (tw.kind === 'pop') {
      const t = Math.min(elapsed / tw.stepMs, 1);
      const a = pts[0];
      const b = pts[pts.length - 1];
      const tm = Math.min(t / 0.72, 1);
      out.lerpVectors(a, b, easeInOutCubic(tm));
      if (t < 0.72) out.y += 1.1 * 4 * tm * (1 - tm);
      else {
        const u = (t - 0.72) / 0.28;
        out.y += 0.14 * 4 * u * (1 - u);
      }
      return true;
    }
    // fly back to base
    const t = Math.min(elapsed / tw.stepMs, 1);
    out.lerpVectors(pts[0], pts[1], easeInOutCubic(t));
    out.y += 2.3 * 4 * t * (1 - t);
    return true;
  }

  /** Orientation of an animated piece; returns false when it should stand upright. */
  tweenOrientation(key: string, out: THREE.Quaternion): boolean {
    const tw = this.tweens.get(key);
    if (!tw) return false;
    if (tw.kind === 'knock') {
      knockPose(tw.knock!, this.now - tw.start, scratchPos, out);
      return true;
    }
    if (tw.kind !== 'fly') return false;
    // a plain capture (no knock): the piece tumbles once on its way home
    const t = Math.min((this.now - tw.start) / tw.stepMs, 1);
    out.setFromAxisAngle(X_AXIS, Math.PI * 2 * easeInOutCubic(t));
    return true;
  }

  /** Vertical squash (1 = none): the victim on impact and at its landing, the attacker on landing. */
  tweenSquash(key: string): number {
    const tw = this.tweens.get(key);
    if (!tw) return 1;
    const elapsed = this.now - tw.start;
    if (tw.kind === 'knock') return knockPose(tw.knock!, elapsed, scratchPos, scratchQuat);
    const imp = tw.impact;
    if (!imp || !imp.momentum) return 1;
    const t = elapsed - imp.land;
    return t > 0 && t < LAND_SQUASH_MS ? 1 - 0.12 * Math.sin((Math.PI * t) / LAND_SQUASH_MS) : 1;
  }
}
