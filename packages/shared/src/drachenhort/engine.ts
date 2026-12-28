// Drachenhort: pure rules. The ruin is built from a seed, so every table builds the same one. The physics runs
// in the browser of whoever is at work (the player on turn, or the host for a bot), which reports where every
// stone came to rest. The rules read from that whether the ruin stood.
//
// Rules
// - 2-6 players. On your turn you pull one piece out of the ruin with the mouse.
// - "Klassisch": the piece goes back on top of the ruin. Whoever makes anything else fall loses.
// - "Schatzjagd": three nights, each with a fresh ruin and the dragon asleep on top. On your turn you pull as many
//   pieces as you dare (beam 1, stone 2, gold 5); some hide a treasure or a curse. All of it is only yours once you
//   secure it, which ends your turn. Every piece makes the dragon more restless, each further one in a turn more
//   than the last. Now and then it opens its eyes: whoever moves then is caught, loses what is not secured and the
//   turn. If it wakes, or anything falls, the night is over and the haul is gone. The most secured loot wins.

import { castLots } from '../lots';
import { createRng, type Rng } from '../stadtgold/rng';

export const DH_MIN_PLAYERS = 2;
export const DH_MAX_PLAYERS = 6;
export const DH_MODES = ['schatz', 'klassisch'] as const;
export type Mode = (typeof DH_MODES)[number];

export type Kind = 'stein' | 'balken' | 'quader' | 'gold' | 'platte' | 'drache';
export type Vec = { x: number; y: number; z: number };
export interface Piece {
  kind: Kind;
  size: Vec;
  pos: Vec;
  points: number;
  /** storey of the fresh ruin, counted from the floor; -1 for the plate and the dragon */
  layer: number;
}

/** half the width of the ruin's footprint */
export const FOOT = 1.5;
/** numbers per piece in a pose list: x, y, z and a quaternion */
export const POSE = 7;
const GAP = 0.03;

export const POINTS: Record<Kind, number> = { stein: 2, balken: 1, quader: 2, gold: 5, platte: 0, drache: 0 };

type Layer = 'balken' | 'stein' | 'schatz' | 'quader';
const LAYERS: Layer[] = ['stein', 'balken', 'schatz', 'quader', 'balken', 'stein', 'schatz', 'balken', 'quader', 'balken', 'stein', 'schatz', 'balken', 'quader', 'balken'];
const HEIGHT: Record<Layer, number> = { balken: 0.5, stein: 0.72, schatz: 0.66, quader: 0.8 };

/**
 * The fresh ruin, bottom to top. In Schatzjagd a stone plate with the sleeping dragon sits on it (the last
 * two pieces); in Klassisch the top stays open, because pulled pieces are stacked there.
 */
export function layout(mode: Mode, seed: number): Piece[] {
  const rng = createRng(seed);
  const out: Piece[] = [];
  let y = 0;
  LAYERS.forEach((layer, l) => {
    const h = HEIGHT[layer];
    const turned = l % 2 === 1;
    const add = (kind: Kind, x: number, z: number, w: number, d: number, loose: number) => {
      // a few pieces sit a hair lower than their neighbours: those slide out easily
      const size = turned ? { x: d, y: h - loose, z: w } : { x: w, y: h - loose, z: d };
      out.push({ kind, size, pos: { x: turned ? z : x, y: y + (h - loose) / 2, z: turned ? x : z }, points: POINTS[kind], layer: l });
    };
    if (layer === 'quader') {
      const s = FOOT - GAP;
      // one, or two across from each other, carry nothing
      const low = rng.int(0, 3);
      const pair = rng.int(0, 1) === 1;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], i) => add('quader', (a! * FOOT) / 2, (b! * FOOT) / 2, s, s, l > 0 && (i === low || (pair && i === 3 - low)) ? 0.015 : 0));
    } else {
      const widths = layer === 'schatz' ? [1.05, 0.9, 1.05] : layer === 'stein' ? [0.8, 1.4, 0.8] : [1, 1, 1];
      // every storey has one or two pieces that carry nothing
      const low = rng.int(0, 2);
      const carries = rng.int(0, 1) ? (low + 1 + rng.int(0, 1)) % 3 : -1;
      let x = -FOOT;
      widths.forEach((w, i) => {
        const kind: Kind = layer === 'schatz' ? (i === 1 ? 'gold' : 'stein') : layer;
        add(kind, x + w / 2, 0, w - GAP, FOOT * 2, l > 0 && (carries < 0 ? i === low : i !== carries) ? 0.015 : 0);
        x += w;
      });
    }
    y += h;
  });
  if (mode === 'schatz') {
    out.push({ kind: 'platte', size: { x: 3.2, y: 0.3, z: 3.2 }, pos: { x: 0, y: y + 0.15, z: 0 }, points: 0, layer: -1 });
    out.push({ kind: 'drache', size: { x: 1.1, y: 1.3, z: 1.1 }, pos: { x: 0, y: y + 0.3 + 0.65, z: 0 }, points: 0, layer: -1 });
  }
  return out;
}

// ---------- Schatzjagd ----------

export const NIGHTS = 3;
/** what can be hidden in a piece */
export type Find = 'juwel' | 'krone' | 'ei' | 'fluch';
/** what a find adds to the haul; the curse takes half of the haul instead */
export const FIND_POINTS: Record<Find, number> = { juwel: 3, krone: 6, ei: 10, fluch: 0 };
/** the egg is the dragon's own: taking it disturbs it a good deal */
export const EGG_WAKE = 15;

/** which pieces hide what this night */
export function hidden(pieces: Piece[], seed: number): (Find | null)[] {
  const rng = createRng(seed ^ 0x5eed);
  const bag = pieces.flatMap((p, i) => (p.layer >= 0 && p.kind !== 'gold' ? [i] : []));
  const out: (Find | null)[] = pieces.map(() => null);
  const put = (find: Find, times: number) => {
    for (let k = 0; k < times; k++) out[bag.splice(rng.int(0, bag.length - 1), 1)[0]!] = find;
  };
  put('juwel', 8);
  put('krone', 3);
  put('ei', 1);
  put('fluch', 5);
  return out;
}

/** how much one more piece disturbs the dragon: each one in the same turn more than the last */
export const stirs = (kind: Kind, drawn: number) => 4 + drawn * 3 + (kind === 'gold' ? 3 : 0);
/** from here on it may wake at any piece; at 100 it certainly does */
export const RESTLESS = 60;
/** where it wakes this night; the screen only ever shows how restless it is */
const wakesAt = (seed: number) => RESTLESS + (seed % (101 - RESTLESS));

/** does a bot pull one more piece, or secure what it has */
export function botDares(g: State, rng: Rng): boolean {
  if (g.mode !== 'schatz' || !g.drawn) return true;
  const next = g.wake + stirs('stein', g.drawn);
  const danger = Math.min(1, Math.max(0, next - RESTLESS) / Math.max(1, 100 - Math.max(RESTLESS, g.wake)));
  // the ruin itself may fall as well, and more easily the more is missing
  const loss = (danger + 0.06 + g.gone.length * 0.004) * (g.haul + 3);
  return loss < 1.1 + rng.int(0, 10) / 10;
}

export function freshPoses(pieces: Piece[]): number[] {
  return pieces.flatMap((p) => [p.pos.x, p.pos.y, p.pos.z, 0, 0, 0, 1]);
}

export interface Player {
  id: string;
  name: string;
  color: string;
}

export interface State {
  seq: number;
  mode: Mode;
  seed: number;
  players: Player[];
  current: number;
  phase: 'play' | 'gameOver';
  /** Schatzjagd: which night it is, from 1 */
  night: number;
  /** what the player on turn has pulled but not secured yet, and from how many pieces */
  haul: number;
  drawn: number;
  /** how restless the dragon is, 0 to 100 */
  wake: number;
  /** secured loot per player (Schatzjagd) */
  points: number[];
  /** pieces pulled per player */
  pulls: number[];
  /** pieces that left the table for good (Schatzjagd) */
  gone: number[];
  /** where every piece came to rest after the last turn; null while the ruin is fresh */
  poses: number[] | null;
  /** Klassisch: who brought it down */
  loser: string | null;
  winners: string[];
  /** the dice for who begins: one round per throw, a face per player (0: not in that round) */
  startRolls?: number[][];
}

/** nothing is secret */
export type View = State;

export type Action =
  /** the ruin after a pull: where every piece rests and which one the player took (null: it fell before that) */
  | { type: 'settle'; seq: number; poses: number[]; taken: number | null }
  /** Schatzjagd: the dragon looked while the hand moved; `held` is the piece it was at, which may hang out by now */
  | { type: 'caught'; seq: number; poses: number[]; held: number | null }
  /** Schatzjagd: the haul goes to the hoard and the turn ends */
  | { type: 'secure'; seq: number };

/** how a night ended: the dragon woke, the ruin fell, it fell while the dragon caught somebody, or nothing was left to take */
export type Dawn = 'woke' | 'fell' | 'caught' | 'empty';

export type GameEvent =
  | { type: 'started'; players: string[] }
  | { type: 'took'; player: string; piece: number; points: number; find?: Find }
  | { type: 'secured'; player: string; points: number }
  | { type: 'caught'; player: string; lost: number }
  | { type: 'dawn'; player: string; why: Dawn; lost: number; night: number }
  | { type: 'fell'; player: string };

export type Result = { state: State; events: GameEvent[] } | { error: string };

export function createGame(players: Player[], mode: Mode, rng: Rng): State {
  return {
    seq: 0,
    mode,
    seed: rng.int(1, 999_999_999),
    players: players.map((p) => ({ id: p.id, name: p.name, color: p.color })),
    current: 0,
    phase: 'play',
    night: 1,
    haul: 0,
    drawn: 0,
    wake: 0,
    points: players.map(() => 0),
    pulls: players.map(() => 0),
    gone: [],
    poses: null,
    loser: null,
    winners: [],
  };
}

/** a die for everybody: the highest begins */
export function rollForStart(g: State, rng: Rng): State {
  const { rounds, first } = castLots(g.players.length, rng);
  return { ...g, current: first, startRolls: rounds };
}

export function posesOf(g: State): number[] {
  return g.poses ?? freshPoses(layout(g.mode, g.seed));
}

/** the pieces that may be pulled: everything but the plate, the dragon and whatever lies right at the top */
export function takable(mode: Mode, pieces: Piece[], poses: number[], gone: number[]): number[] {
  const loose = pieces.map((p, i) => ({ p, i, y: poses[i * POSE + 1]! })).filter((x) => x.p.layer >= 0 && !gone.includes(x.i));
  const top = Math.max(0, ...loose.map((x) => x.y));
  // Klassisch keeps the storey under a freshly laid piece shut as well
  const shut = mode === 'klassisch' ? 0.9 : 0.35;
  return loose.filter((x) => x.y < top - shut).map((x) => x.i);
}

/** a piece laid back (Klassisch) may lie this far below the highest one */
export const LAID = 2.4;

/**
 * Did anything fall? No piece but the one in hand may end up lower than it was. Sliding a piece along its
 * storey is allowed, also leaving it half pulled: only what drops counts. A piece laid back (Klassisch) has to stay
 * up there: anywhere near the top will do, also in a gap below the highest piece.
 */
export function collapsed(mode: Mode, pieces: Piece[], before: number[], after: number[], gone: number[], taken: number | null): boolean {
  let top = 0;
  for (let i = 0; i < pieces.length; i++) {
    if (i === taken || gone.includes(i)) continue;
    const o = i * POSE;
    if (pieces[i]!.layer >= 0) top = Math.max(top, before[o + 1]!);
    if (before[o + 1]! - after[o + 1]! > 0.45) return true;
  }
  if (mode !== 'klassisch' || taken === null) return false;
  const o = taken * POSE;
  return after[o + 1]! < top - LAID;
}

export function applyAction(g: State, action: Action): Result {
  if (g.phase !== 'play') return { error: 'Das Spiel läuft nicht.' };
  if (action.seq !== g.seq) return { error: 'Das war schon überholt.' };
  const who = g.players[g.current]!.id;
  const s: State = { ...g, seq: g.seq + 1, points: [...g.points], pulls: [...g.pulls], gone: [...g.gone] };
  const events: GameEvent[] = [];
  const pass = () => {
    s.haul = s.drawn = 0;
    s.current = (g.current + 1) % g.players.length;
  };
  if (action.type === 'secure') {
    if (g.mode !== 'schatz' || !g.drawn) return { error: 'Zieh erst ein Teil.' };
    s.points[g.current]! += g.haul;
    events.push({ type: 'secured', player: who, points: g.haul });
    pass();
    return { state: s, events };
  }

  const pieces = layout(g.mode, g.seed);
  const before = posesOf(g);
  const { poses } = action;
  const taken = action.type === 'settle' ? action.taken : null;
  if (poses.length !== pieces.length * POSE || !poses.every((n) => Number.isFinite(n) && Math.abs(n) < 60)) return { error: 'Ungültiger Turm.' };
  if (taken !== null && !takable(g.mode, pieces, before, g.gone).includes(taken)) return { error: 'Dieses Teil darfst du nicht ziehen.' };
  s.poses = [...poses];
  const fell = collapsed(g.mode, pieces, before, poses, g.gone, action.type === 'caught' ? action.held : taken);

  if (g.mode === 'schatz') {
    /** the night is over: a fresh ruin for the next one, or the end after the last */
    const dawn = (why: Dawn) => {
      if (why === 'empty') s.points[g.current]! += s.haul;
      events.push({ type: 'dawn', player: who, why, lost: why === 'empty' ? 0 : s.haul, night: g.night });
      pass();
      s.wake = 0;
      if (g.night >= NIGHTS) s.phase = 'gameOver';
      else Object.assign(s, { night: g.night + 1, seed: createRng(g.seed).int(1, 999_999_999), gone: [], poses: null });
    };
    if (fell) dawn(action.type === 'caught' ? 'caught' : 'fell');
    else if (action.type === 'caught') {
      // the hand jerks back: the next one gets the ruin as it stood before
      s.poses = g.poses;
      events.push({ type: 'caught', player: who, lost: g.haul });
      pass();
    } else {
      if (taken === null) return { error: 'Es wurde nichts gezogen.' };
      const piece = pieces[taken]!;
      const find = hidden(pieces, g.seed)[taken];
      let haul = g.haul + piece.points;
      if (find === 'fluch') haul = Math.floor(haul / 2);
      else if (find) haul += FIND_POINTS[find];
      s.haul = haul;
      s.wake = Math.min(100, g.wake + stirs(piece.kind, g.drawn) + (find === 'ei' ? EGG_WAKE : 0));
      s.drawn = g.drawn + 1;
      s.pulls[g.current]! += 1;
      s.gone.push(taken);
      events.push({ type: 'took', player: who, piece: taken, points: haul - g.haul, ...(find && { find }) });
      if (s.wake >= wakesAt(g.seed)) dawn('woke');
      else if (!takable(g.mode, pieces, poses, s.gone).length) dawn('empty');
    }
  } else if (action.type === 'caught') return { error: 'Hier schläft kein Drache.' };
  else if (fell) {
    s.phase = 'gameOver';
    s.loser = who;
    events.push({ type: 'fell', player: who });
  } else {
    if (taken === null) return { error: 'Es wurde nichts gezogen.' };
    s.pulls[g.current]! += 1;
    events.push({ type: 'took', player: who, piece: taken, points: 0 });
    pass();
    // nothing left to pull: the round is over
    if (!takable(s.mode, pieces, poses, s.gone).length) s.phase = 'gameOver';
  }
  if (s.phase === 'gameOver') s.winners = winnersOf(s);
  return { state: s, events };
}

/** Klassisch: everybody but the one who brought it down; Schatzjagd: the richest */
function winnersOf(g: State): string[] {
  const left = g.players.map((p, i) => ({ id: p.id, points: g.points[i]! })).filter((p) => p.id !== g.loser);
  const best = Math.max(...left.map((p) => p.points));
  return left.filter((p) => g.mode === 'klassisch' || p.points === best).map((p) => p.id);
}

/**
 * What a bot goes for: a piece from a storey that is still whole, best one that sits a hair lower than its
 * neighbours and so carries nothing, now and then a daring one. `sign` is the end it pulls at.
 */
export function botPick(g: State, rng: Rng, not: number[] = []): { piece: number; sign: 1 | -1 } | null {
  const pieces = layout(g.mode, g.seed);
  const poses = posesOf(g);
  const all = takable(g.mode, pieces, poses, g.gone).filter((i) => !not.includes(i));
  if (!all.length) return null;
  const missing = (i: number) => g.gone.includes(i) || Math.hypot(poses[i * POSE]! - pieces[i]!.pos.x, poses[i * POSE + 2]! - pieces[i]!.pos.z) > 1;
  const whole = all.filter((i) => !pieces.some((p, k) => p.layer === pieces[i]!.layer && missing(k)));
  const pool = whole.length && rng.int(0, 9) > 0 ? whole : all;
  const loose = (i: number) => pieces.some((p) => p.layer === pieces[i]!.layer && p.size.y > pieces[i]!.size.y);
  const bag = pool.flatMap((i) => Array.from({ length: (loose(i) ? 12 : 1) * (g.mode === 'schatz' ? 1 + Math.floor(pieces[i]!.points / 2) : 1) }, () => i));
  const piece = bag[rng.int(0, bag.length - 1)]!;
  return { piece, sign: rng.int(0, 1) ? 1 : -1 };
}
