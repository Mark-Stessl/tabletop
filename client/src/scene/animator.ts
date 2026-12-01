// Imperative animation timeline for the scene. React renders the scene once; per-frame motion is
// driven from useFrame by reading this object, so animations never cause React re-renders.
//
// While `busy`, pieces rest at `display` (the board as it was before the events, updated step by
// step). When idle, pieces rest at `truth` (= state.pieces): state is always the source of truth.

import * as THREE from 'three';
import { COLORS, GOAL_START, type Color, type GameEvent } from '@tabletop/shared';
import { play as playSound, type PlayOptions, type SoundName } from '../audio/sound';
import { absoluteFieldOf, hopPath, piecePosition, progressOfField, type Vec3 } from './layout';

export type Pieces = Record<Color, number[]>;

export const HOP_MS = 125;
export const POP_MS = 460;
export const FLY_MS = 680;
export const ROLL_MS = 900;

/** Moments (fraction of ROLL_MS) where the die touches the board — zeros of the bounce in Dice.tsx. */
const DICE_BOUNCES = [0.147, 0.441, 0.735].map((k) => ({ t: k, v: Math.exp(-3.2 * k) * 1.6 }));
/** a cue that is this late (tab was in the background) is dropped instead of played */
const CUE_STALE_MS = 250;

type Step =
  | { kind: 'roll'; value: number; color: Color }
  | { kind: 'hop'; color: Color; piece: number; from: number; to: number }
  | { kind: 'fly'; color: Color; piece: number }
  | { kind: 'sound'; name: SoundName };

interface SoundCue {
  at: number;
  name: SoundName;
  opts?: PlayOptions;
}

export interface PieceTween {
  kind: 'hop' | 'pop' | 'fly';
  start: number;
  /** points[0] = start position, then one waypoint per field */
  points: THREE.Vector3[];
  stepMs: number;
}

export interface DiceTween {
  start: number;
  value: number;
  from: THREE.Vector3;
  axis: THREE.Vector3;
  spin: number;
}

export const pieceKey = (color: Color, piece: number) => `${color}-${piece}`;

const clone = (p: Pieces): Pieces =>
  Object.fromEntries(COLORS.map((c) => [c, [...(p[c] ?? [])]])) as Pieces;

export const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

const v3 = (p: Vec3) => new THREE.Vector3(p[0], p[1], p[2]);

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
  dice: DiceTween | null = null;
  diceValue = 6;
  diceYaw = 0.4;
  dicePressAt = -1e9;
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
    // cut short whatever is still playing, but never swallow a dice result the HUD waits for
    const pending = [this.current?.step, ...this.queue].filter(
      (s): s is Extract<Step, { kind: 'roll' }> => s?.kind === 'roll',
    );
    this.queue = [];
    this.current = null;
    this.tweens.clear();
    this.dice = null;
    this.cues = [];
    for (const s of pending) {
      this.diceValue = s.value;
      this.onDiceSettled?.(s.value);
    }

    const steps: Step[] = [];
    const handled = new Set<number>();
    events.forEach((e, i) => {
      if (handled.has(i)) return;
      if (e.type === 'rolled') steps.push({ kind: 'roll', value: e.value, color: e.color });
      else if (e.type === 'moved') {
        steps.push({ kind: 'hop', color: e.color, piece: e.piece, from: e.from, to: e.to });
        events.forEach((c, j) => {
          if (c.type === 'captured' && c.by === e.color && !handled.has(j)) {
            handled.add(j);
            steps.push({ kind: 'fly', color: c.color, piece: c.piece });
          }
        });
      } else if (e.type === 'captured') steps.push({ kind: 'fly', color: e.color, piece: e.piece });
      else if (e.type === 'finished') steps.push({ kind: 'sound', name: 'finish' });
      else if (e.type === 'gameOver') steps.push({ kind: 'sound', name: 'gameOver' });
    });

    if (steps.length === 0) {
      this.busy = false;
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

  private cue(at: number, name: SoundName, opts?: PlayOptions) {
    if (this.sounds) this.cues.push({ at, name, opts });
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
      DICE_BOUNCES.forEach((b, i) => {
        this.cue(now + b.t * ROLL_MS, 'diceHit', { volume: Math.min(1, b.v) });
        // the tumbling die clicks a few times between bounces
        const next = DICE_BOUNCES[i + 1]?.t ?? 0.9;
        const ticks = 3 - i;
        for (let k = 0; k < ticks; k++) {
          const t = b.t + (next - b.t) * (0.2 + 0.65 * Math.random());
          this.cue(now + t * ROLL_MS, 'diceRattle', { volume: 1 - i * 0.3 });
        }
      });
      this.cue(now + ROLL_MS * 0.93, 'diceSettle');
    } else if (step.kind === 'fly') {
      this.cue(now, 'capture');
      this.cue(now + 40, 'whoosh');
      this.cue(now + FLY_MS, 'baseLand');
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

  private begin(step: Step, now: number): number {
    const ms = this.beginTween(step, now);
    const segs = step.kind === 'hop' ? (this.tweens.get(pieceKey(step.color, step.piece))?.points.length ?? 1) - 1 : 0;
    this.cueStep(step, now, segs);
    return ms;
  }

  private beginTween(step: Step, now: number): number {
    if (step.kind === 'sound') return 0;
    if (step.kind === 'roll') {
      this.dice = {
        start: now,
        value: step.value,
        from: new THREE.Vector3(),
        axis: new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.4, Math.random() - 0.5).normalize(),
        spin: Math.PI * (4.5 + Math.random() * 1.5),
      };
      this.diceYaw = (Math.random() - 0.5) * 1.2;
      return ROLL_MS;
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
    if (step.from < 0) {
      this.tweens.set(key, { kind: 'pop', start: now, points: [startPos, ...path], stepMs: POP_MS });
      return POP_MS + 40;
    }
    this.tweens.set(key, { kind: 'hop', start: now, points: [startPos, ...path], stepMs: HOP_MS });
    return path.length * HOP_MS + 60;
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
  }

  /** Writes the animated position of a piece into `out`; returns false when no tween is active. */
  tweenPosition(key: string, out: THREE.Vector3): boolean {
    const tw = this.tweens.get(key);
    if (!tw) return false;
    const elapsed = this.now - tw.start;
    const pts = tw.points;
    const segs = pts.length - 1;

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

  /** Spin (radians) of a flying piece — captured pieces tumble a bit on their way home. */
  tweenTilt(key: string): number {
    const tw = this.tweens.get(key);
    if (!tw || tw.kind !== 'fly') return 0;
    const t = Math.min((this.now - tw.start) / tw.stepMs, 1);
    return Math.PI * 2 * easeInOutCubic(t);
  }
}
