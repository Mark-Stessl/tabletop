// Shared, mutable view model of the Bauland scene. React writes the latest snapshot into it; the
// frame loop of every scene part reads it. Everything time-based is derived from the AUTHORITATIVE
// phase stamps (phaseStartedAt / phaseEndsAt, host clock) mapped through hostNow(), so every client
// shows the same moment of a move and nobody waits for anybody's animation.

import * as THREE from 'three';
import { bauland, type BlSeat } from '@tabletop/shared';
import { hostNow } from '../../net/blLink';
import { slotOffset, tileCenter, walkYaw } from './layout';

type State = bauland.State;
type GameEvent = bauland.GameEvent;

export interface Figure {
  id: string;
  /** smoothed world position / yaw, written by BlTokens every frame */
  pos: THREE.Vector3;
  yaw: number;
  moving: boolean;
  stepPhase: number;
  airborne: number;
  opacity: number;
  /** field the figure is drawn on */
  field: number;
}

export type CameraMode = 'follow' | 'free';

export class BlView {
  game: State | null = null;
  seats: BlSeat[] = [];
  myId: string | null = null;
  /** player id → seat index (money tray, colours) */
  seatOf = new Map<string, number>();
  colors = new Map<string, string>();
  figures = new Map<string, Figure>();
  /** local clock (ms, performance) when each lot's construction started; absent = finished */
  construction = new Map<number, number>();
  /** piggy squash / hop triggers (performance ms) */
  piggyIn = -1e9;
  piggyOut = -1e9;
  cameraMode: CameraMode = 'follow';
  /** set while a building is focused (construction), the camera glances at it */
  focus: { pos: THREE.Vector3; until: number } | null = null;
  private listeners = new Set<(e: GameEvent[]) => void>();

  now(): number {
    return hostNow();
  }

  setSnapshot(game: State | null, seats: BlSeat[], myId: string | null) {
    const prev = this.game;
    this.game = game;
    this.seats = seats;
    this.myId = myId;
    const ids = game ? game.players.map((p) => p.id) : seats.map((s) => s.id);
    this.seatOf = new Map(ids.map((id, i) => [id, i]));
    this.colors = new Map(game ? game.players.map((p) => [p.id, p.color]) : seats.map((s) => [s.id, s.color]));
    // a lot that was empty and now has an owner starts building
    if (prev && game) {
      for (let i = 0; i < 40; i++) {
        if (!prev.owners[i] && game.owners[i]) this.construction.set(i, performance.now());
      }
    }
  }

  emit(events: GameEvent[]) {
    if (events.length) this.listeners.forEach((fn) => fn(events));
  }
  onEvents(fn: (e: GameEvent[]) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  /** 0..1 progress of the current timed phase (1 when untimed) */
  phaseProgress(): number {
    const g = this.game;
    if (!g || g.phaseEndsAt === null) return 1;
    const span = Math.max(1, g.phaseEndsAt - g.phaseStartedAt);
    return Math.min(1, Math.max(0, (this.now() - g.phaseStartedAt) / span));
  }

  /** the figure to follow: the mover while a path is shown / walked, else the current player */
  focusId(): string | null {
    const g = this.game;
    if (!g) return this.myId;
    if (g.phase === 'STARTING_ORDER' || g.phase === 'GAME_OVER') return null;
    return g.current;
  }
}

export interface FigureTarget {
  pos: THREE.Vector3;
  yaw: number;
  moving: boolean;
  stepPhase: number;
  airborne: number;
  opacity: number;
  field: number;
  /** true: snap (walking), false: ease into place (slot changes) */
  exact: boolean;
}

const HOP = 2.2;

/** where a figure should be right now (authoritative timeline) */
export function figureTarget(view: BlView, id: string): FigureTarget | null {
  const g = view.game;
  const ids = g ? g.players.filter((p) => !p.eliminated).map((p) => p.id) : view.seats.map((s) => s.id);
  if (!ids.includes(id)) return null;
  const fieldOf = (pid: string): number => {
    if (!g) return 0;
    const p = g.players.find((x) => x.id === pid)!;
    return p.position;
  };
  const p = g?.players.find((x) => x.id === id);
  const walking = !!g && !!g.path && g.current === id && g.phase === 'CHARACTER_MOVING';
  if (walking && g.path) {
    const path = g.path;
    const u = view.phaseProgress();
    if (path.teleport) {
      // fade out at the start, in at the target
      const at = u < 0.5 ? path.from : path.to;
      const base = tileCenter(at);
      return {
        pos: base,
        yaw: walkYaw(at),
        moving: false,
        stepPhase: 0,
        airborne: 0,
        opacity: Math.abs(u - 0.5) * 2,
        field: at,
        exact: true,
      };
    }
    const pts = [path.from, ...path.steps];
    const n = pts.length - 1;
    const f = Math.min(n - 1e-6, u * n);
    const k = Math.floor(f);
    const t = f - k;
    const a = tileCenter(pts[k]!);
    const b = tileCenter(pts[k + 1]!);
    const e = t * t * (3 - 2 * t);
    const pos = a.clone().lerp(b, e);
    pos.y += Math.sin(Math.PI * t) * HOP;
    return {
      pos,
      yaw: Math.atan2(b.x - a.x, b.z - a.z),
      moving: true,
      stepPhase: t,
      airborne: Math.sin(Math.PI * t),
      opacity: 1,
      field: pts[k + 1]!,
      exact: true,
    };
  }
  const field = p ? p.position : 0;
  // everyone resting on this field, seat order → slot
  const here = ids.filter((x) => {
    if (g && g.path && g.current === x && g.phase === 'CHARACTER_MOVING') return false;
    return fieldOf(x) === field;
  });
  const slot = Math.max(0, here.indexOf(id));
  const pos = tileCenter(field).add(slotOffset(field, slot, here.length));
  return { pos, yaw: walkYaw(field), moving: false, stepPhase: 0, airborne: 0, opacity: 1, field, exact: false };
}
