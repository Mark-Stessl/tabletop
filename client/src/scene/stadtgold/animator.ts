// Stadtgold animation timeline (plain TS, no React). The game state is the truth; a batch of events
// is replayed as a queue of steps (dice roll, token moves, jail in/out, ownership and building
// changes), each starting when the previous one ends. While steps play, the "view" (where tokens
// stand, who owns what) runs a little behind the state; once the queue is empty the latest state is
// applied again, so the scene can never drift from the truth.
//
// Token motion: a move is a chain of hop arcs. Dice moves hop space by space (clockwise); occupied
// spaces are flown over in one longer arc instead of landed on; card and jail moves fly in one arc.
// Every arc is raised until the mover's sole clears all other tokens it passes over (sampled on the
// very curve that is rendered, see arcPoint).

import * as THREE from 'three';
import type { stadtgold } from '@tabletop/shared';
import {
  BOARD_SIZE,
  JAIL_INDEX,
  PRINT_Y,
  TOKEN_H,
  TOKEN_R,
  facingYaw,
  fromViewer,
  seatAzimuth,
  slotPositions,
  spacePosition,
  surfaceY,
  type SlotArea,
  type Vec3,
} from './geometry';

export type AnimationSpeed = stadtgold.Settings['animationSpeed'];

/** duration factor per speed setting */
export const SPEED_FACTOR: Record<AnimationSpeed, number> = { slow: 1.45, normal: 1, fast: 0.6 };

export const HOP_MS = 250;
export const DICE_MS = 1250;
const STEP_SETTLE_MS = 120;
const PROPS_STEP_MS = 170;
const SLIDE_MS = 320;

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
}

interface Arc {
  from: Vec3;
  to: Vec3;
  h: number;
  t0: number;
  ms: number;
}

export function easeInOutSine(u: number) {
  return 0.5 - 0.5 * Math.cos(Math.PI * u);
}
function easeInOutCubic(u: number) {
  return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
}

/** Point on a hop arc at u in [0,1] (horizontal eased, vertical parabola over the straight line). */
export function arcPoint(a: Vec3, b: Vec3, h: number, u: number, out: THREE.Vector3): THREE.Vector3 {
  const e = easeInOutSine(u);
  return out.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * u + h * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * e);
}

const tmp = new THREE.Vector3();

/** Lowest apex lift >= h at which the arc a -> b clears every obstacle token and the board edge. */
export function clearArc(a: Vec3, b: Vec3, h: number, obstacles: Vec3[]): number {
  let need = h;
  const reach = 2 * TOKEN_R * 0.97;
  const N = 48;
  for (let i = 1; i < N; i++) {
    const u = i / N;
    const para = 4 * u * (1 - u);
    arcPoint(a, b, 0, u, tmp);
    const base = tmp.y;
    const sy = surfaceY(tmp.x, tmp.z);
    if (base + need * para < sy + 0.005) need = Math.max(need, (sy + 0.005 - base) / para);
    for (const o of obstacles) {
      // tokens touching the take-off or landing spot can't be jumped over (they are making room)
      if (Math.hypot(a[0] - o[0], a[2] - o[2]) < reach || Math.hypot(b[0] - o[0], b[2] - o[2]) < reach) continue;
      const d = Math.hypot(tmp.x - o[0], tmp.z - o[2]);
      if (d < reach) {
        const req = (o[1] + TOKEN_H + 0.06 - base) / para;
        if (req > need) need = req;
      }
    }
  }
  return Math.min(need, 3.2);
}

export class TokenMotion {
  readonly pos = new THREE.Vector3();
  yaw = 0;
  rest: Vec3 = [0, 0, 0];
  restYaw = 0;
  arcs: Arc[] | null = null;
  pathStart = 0;
  slide: { from: Vec3; to: Vec3; t0: number; ms: number } | null = null;
  /** 0..1 visibility (eliminated tokens shrink away) */
  scale = 0;
  scaleTarget = 1;
  /** 0..1 landing squash, for the renderer */
  squash = 0;
  /** true while flying (renderer may tilt into the hop) */
  airborne = false;
  /** forward lean while airborne (radians) */
  lean = 0;
  private lastLand = -1e9;

  constructor(readonly id: string) {}

  /** where the token ends up once its current motion is done */
  endPos(): Vec3 {
    return this.rest;
  }

  snapTo(p: Vec3, yaw: number) {
    this.rest = p;
    this.restYaw = yaw;
    this.arcs = null;
    this.slide = null;
    this.pos.set(...p);
    this.yaw = yaw;
  }

  update(now: number, dt: number) {
    this.airborne = false;
    let targetYaw = this.restYaw;
    if (this.arcs) {
      const t = now - this.pathStart;
      const last = this.arcs[this.arcs.length - 1];
      if (t >= last.t0 + last.ms) {
        this.arcs = null;
        this.pos.set(...this.rest);
        this.lastLand = this.pathStart + last.t0 + last.ms;
      } else {
        let arc = this.arcs[0];
        for (const a of this.arcs) if (t >= a.t0) arc = a;
        const u = Math.min(1, Math.max(0, (t - arc.t0) / arc.ms));
        arcPoint(arc.from, arc.to, arc.h, u, this.pos);
        const dx = arc.to[0] - arc.from[0];
        const dz = arc.to[2] - arc.from[2];
        if (dx * dx + dz * dz > 1e-4) targetYaw = Math.atan2(dx, dz);
        this.airborne = u > 0 && u < 1;
        this.lean = Math.sin(Math.PI * u) * 0.18;
        if (arc !== this.arcs[0]) this.lastLand = this.pathStart + arc.t0;
      }
    } else if (this.slide) {
      const s = this.slide;
      const u = Math.min(1, Math.max(0, (now - s.t0) / s.ms));
      const e = easeInOutCubic(u);
      this.pos.set(s.from[0] + (s.to[0] - s.from[0]) * e, s.from[1] + (s.to[1] - s.from[1]) * e, s.from[2] + (s.to[2] - s.from[2]) * e);
      if (u >= 1) this.slide = null;
    } else {
      this.pos.set(...this.rest);
    }
    if (!this.airborne) this.lean = 0;
    // turn toward the travel direction / the space's outside, the short way round
    let d = targetYaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * (1 - Math.exp(-dt * 12));
    this.scale += (this.scaleTarget - this.scale) * (1 - Math.exp(-dt * 10));
    if (Math.abs(this.scale - this.scaleTarget) < 0.002) this.scale = this.scaleTarget;
    const since = now - this.lastLand;
    this.squash = since >= 0 && since < 160 ? Math.sin((Math.PI * since) / 160) : 0;
  }

  get moving() {
    return this.arcs != null || this.slide != null;
  }
}

type Step =
  | { kind: 'dice'; player: string; dice: [number, number] }
  | { kind: 'move'; player: string; from: number; to: number; reason: stadtgold.MoveReason }
  | { kind: 'jail'; player: string; inJail: boolean }
  | { kind: 'props'; apply: (p: PropsView) => void }
  | { kind: 'hide'; player: string };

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
  private lastFrame = -1;

  /** active / last dice roll (the dice renderer follows it) */
  dice: DiceRoll | null = null;
  /** values shown while idle */
  diceShown: [number, number] = [5, 2];
  diceAz = 0;
  private diceId = 0;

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

  /** Replay events, then settle on `truth`. */
  play(events: stadtgold.GameEvent[], truth: Truth) {
    const steps = this.stepsFor(events);
    // far behind (e.g. a background tab collected many snapshots): skip to the truth
    if (this.queue.length + steps.length > 60) {
      this.queue = [];
      this.current = null;
      this.applyTruth(truth, false);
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
      m.scaleTarget = p.hidden ? 0 : 1;
      if (!r) continue;
      if (fresh || snap) {
        m.snapTo(r.pos, r.yaw);
        if (snap) m.scale = m.scaleTarget;
      } else this.glide(m, r.pos, r.yaw, this.now);
    }
  }

  // ---------- layout ----------

  private seatIndex(id: string) {
    return this.order.indexOf(id);
  }
  seatAz(id: string) {
    return seatAzimuth(Math.max(0, this.seatIndex(id)), this.order.length);
  }

  /** rest position + yaw of every visible token for the current view */
  private layout(): Map<string, { pos: Vec3; yaw: number }> {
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
    const out = new Map<string, { pos: Vec3; yaw: number }>();
    for (const g of groups.values()) {
      if (g.area === 'lobby') {
        const n = g.ids.length;
        g.ids.forEach((id, i) => {
          const [x, z] = fromViewer((i - (n - 1) / 2) * 0.62, BOARD_SIZE / 2 + 0.75, this.viewAz);
          out.set(id, { pos: [x, 0, z], yaw: this.viewAz });
        });
        continue;
      }
      const slots = slotPositions(g.space, g.ids.length, g.area);
      const yaw = facingYaw(g.space);
      const assign = this.assignSlots(g.ids, slots);
      g.ids.forEach((id, i) => {
        const [x, z] = slots[assign[i]] ?? [spacePosition(g.space)[0], spacePosition(g.space)[2]];
        out.set(id, { pos: [x, PRINT_Y, z], yaw });
      });
    }
    return out;
  }

  /**
   * Slot index per token so the total travel is smallest (paths of an optimal assignment never
   * cross, so re-arranging tokens don't bump into each other). Exhaustive up to 7 tokens.
   */
  private assignSlots(ids: string[], slots: [number, number][]): number[] {
    const n = ids.length;
    const from = ids.map((id) => this.motions.get(id)?.endPos() ?? null);
    const cost = (i: number, s: number) => {
      const f = from[i];
      return f ? Math.hypot(f[0] - slots[s][0], f[2] - slots[s][1]) : 0;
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

  /** Move a resting token to a new rest: slide for small shuffles, a hop for anything further. */
  private glide(m: TokenMotion, to: Vec3, yaw: number, t0: number, ms = SLIDE_MS) {
    const from = m.endPos();
    m.restYaw = yaw;
    const d = Math.hypot(to[0] - from[0], to[2] - from[2]);
    if (d < 1e-3 && Math.abs(to[1] - from[1]) < 1e-3) return;
    if (m.arcs) {
      // mid-flight: land on the new spot instead
      const last = m.arcs[m.arcs.length - 1];
      last.to = to;
      m.rest = to;
      return;
    }
    const obstacles = this.obstacles(m.id);
    // a short shuffle that would brush past another token becomes a little hop over it
    const reach = 2 * TOKEN_R * 0.97;
    const blocked = obstacles.some((o) => {
      if (Math.hypot(o[0] - from[0], o[2] - from[2]) < reach || Math.hypot(o[0] - to[0], o[2] - to[2]) < reach) return false;
      const vx = to[0] - from[0];
      const vz = to[2] - from[2];
      const u = Math.max(0, Math.min(1, ((o[0] - from[0]) * vx + (o[2] - from[2]) * vz) / (vx * vx + vz * vz || 1)));
      return Math.hypot(from[0] + vx * u - o[0], from[2] + vz * u - o[2]) < reach;
    });
    if (blocked || d > 1.2 || Math.abs(to[1] - from[1]) > 0.01) {
      const ms2 = (380 + d * 40) * this.speed;
      const h = clearArc(from, to, blocked && d <= 1.2 ? 0.3 : 0.45 + d * 0.06, obstacles);
      m.arcs = [{ from: [...from], to, h, t0: 0, ms: ms2 }];
      m.pathStart = t0;
      m.slide = null;
    } else {
      const cur: Vec3 = m.slide ? [m.pos.x, m.pos.y, m.pos.z] : from;
      m.slide = { from: cur, to, t0, ms: ms * this.speed };
    }
    m.rest = to;
  }

  /** where the other tokens are or will be (both ends of a running slide) */
  private obstacles(except: string): Vec3[] {
    const out: Vec3[] = [];
    for (const [id, m] of this.motions) {
      if (id === except || m.scaleTarget === 0) continue;
      out.push(m.rest);
      if (m.slide) out.push(m.slide.from);
    }
    return out;
  }

  /** Re-layout after a view change; everyone except `mover` glides to their new spot. */
  private relayout(mover: string | null, t0: number, slideMs = SLIDE_MS) {
    const rests = this.layout();
    for (const [id, m] of this.motions) {
      if (id === mover) continue;
      const r = rests.get(id);
      if (r) this.glide(m, r.pos, r.yaw, t0, slideMs);
    }
    return rests;
  }

  // ---------- events -> steps ----------

  private stepsFor(events: stadtgold.GameEvent[]): Step[] {
    const steps: Step[] = [];
    const props = (apply: (p: PropsView) => void) => steps.push({ kind: 'props', apply });
    for (const e of events) {
      switch (e.type) {
        case 'diceRolled':
          steps.push({ kind: 'dice', player: e.player, dice: e.dice });
          break;
        case 'moved':
          steps.push({ kind: 'move', player: e.player, from: e.from, to: e.to, reason: e.reason });
          break;
        case 'sentToJail':
          steps.push({ kind: 'jail', player: e.player, inJail: true });
          break;
        case 'leftJail':
          steps.push({ kind: 'jail', player: e.player, inJail: false });
          break;
        case 'bought':
        case 'auctionWon':
          props((p) => (p.owners[e.space] = e.player));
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
        case 'built':
        case 'soldBuilding':
          props((p) => (p.buildings[e.space] = e.level));
          break;
        case 'bankrupt':
          steps.push({ kind: 'hide', player: e.player });
          break;
        default:
          break;
      }
    }
    return steps;
  }

  private diceRolling() {
    return !!this.dice && this.now < this.dice.start + this.dice.ms;
  }

  /** start a step at time t; returns its end time */
  private begin(step: Step, t: number): number {
    const sp = this.speed;
    switch (step.kind) {
      case 'dice': {
        const ms = DICE_MS * sp;
        this.diceAz = this.seatAz(step.player);
        this.dice = { id: ++this.diceId, values: step.dice, start: t, ms, az: this.diceAz };
        return t + ms + STEP_SETTLE_MS * sp;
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
        if (m) m.scaleTarget = 0;
        this.relayout(step.player, t + 200 * sp);
        return t + 400 * sp;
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
        const from = m.endPos();
        const ms = 420 * sp;
        m.arcs = [{ from: [...from], to: r.pos, h: clearArc(from, r.pos, 0.4, this.obstacles(step.player)), t0: 0, ms }];
        m.pathStart = t;
        m.slide = null;
        m.rest = r.pos;
        m.restYaw = r.yaw;
        return t + ms + STEP_SETTLE_MS * sp;
      }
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

    // occupied spaces (by anyone else, after the move) are flown over, not landed on
    const occupied = new Set<number>();
    for (const [id, vv] of this.view) if (id !== step.player && !vv.hidden && vv.space >= 0) occupied.add(vv.space);

    const touch: { p: Vec3; spans: number }[] = [{ p: start, spans: 0 }];
    if (step.reason === 'dice' && fromSpace >= 0) {
      const n = (step.to - fromSpace + 40) % 40;
      let spans = 0;
      for (let k = 1; k < n; k++) {
        const s = (fromSpace + k) % 40;
        spans++;
        if (occupied.has(s)) continue;
        if (s === JAIL_INDEX) {
          const [x, z] = slotPositions(JAIL_INDEX, 1, 'visiting')[0];
          touch.push({ p: [x, PRINT_Y, z], spans });
        } else touch.push({ p: spacePosition(s), spans });
        spans = 0;
      }
      touch.push({ p: r.pos, spans: spans + 1 });
    } else {
      touch.push({ p: r.pos, spans: 1 });
    }

    // the others: tokens on the target space make room first, the ones left behind close up later
    const obstacles: Vec3[] = [];
    for (const [id, om] of this.motions) {
      if (id === step.player || om.scaleTarget === 0) continue;
      obstacles.push([om.pos.x, om.pos.y, om.pos.z], om.endPos());
      const rr = rests.get(id);
      if (rr) obstacles.push(rr.pos);
    }
    const arcs: Arc[] = [];
    let tt = 0;
    const single = touch.length === 2 && step.reason !== 'dice';
    for (let i = 1; i < touch.length; i++) {
      const a = touch[i - 1].p;
      const b = touch[i].p;
      const d = Math.hypot(b[0] - a[0], b[2] - a[2]);
      let ms: number;
      let h: number;
      if (single) {
        ms = Math.min(1700, 480 + d * 45) * sp;
        h = Math.min(2.4, 0.6 + d * 0.11);
      } else {
        const spans = touch[i].spans;
        ms = HOP_MS * (1 + 0.5 * (spans - 1)) * sp;
        h = 0.3 + 0.09 * (spans - 1);
      }
      h = clearArc(a, b, h, obstacles);
      arcs.push({ from: a, to: b, h, t0: tt, ms });
      tt += ms;
    }
    m.arcs = arcs;
    m.pathStart = t;
    m.slide = null;
    m.rest = r.pos;
    m.restYaw = r.yaw;

    const firstMs = arcs[0]?.ms ?? 0;
    const lastMs = arcs[arcs.length - 1]?.ms ?? 0;
    for (const [id, om] of this.motions) {
      if (id === step.player) continue;
      const rr = rests.get(id);
      if (!rr) continue;
      const vv = this.view.get(id);
      const atTarget = vv?.space === step.to;
      if (atTarget) {
        // make room before the mover lands
        const ms = Math.max(160, Math.min(SLIDE_MS * sp, tt - lastMs));
        this.glide(om, rr.pos, rr.yaw, t + Math.max(0, tt - lastMs - ms), ms / sp);
      } else {
        this.glide(om, rr.pos, rr.yaw, t + firstMs * 0.6);
      }
    }
    return t + tt + STEP_SETTLE_MS * sp;
  }

  private finish(step: Step) {
    if (step.kind === 'dice') {
      this.diceShown = step.dice;
      this.onDiceSettled?.(step.dice);
    }
  }

  // ---------- frame ----------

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
    let moving = false;
    for (const m of this.motions.values()) {
      m.update(nowMs, dt);
      if (m.arcs) moving = true;
    }
    const busy = !!this.current || this.queue.length > 0 || moving || this.diceRolling();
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
