// Hoppelstumpf — original rabbit race up an old tree stump. Pure rules engine (the host keeps the
// state; nothing is secret but the order of the deck, which views leave out).
//
// Rules
// - Everyone rolls a die first; the highest number starts (ties roll again among themselves).
// - 2–4 players, 4 rabbits each, waiting in the meadow at the foot of the stump (position 0).
// - The path spirals up the stump: spaces 1..PATH_LEN, then the acorn on top (TOP). Some spaces are
//   loose bark (TRAP_SPACES): when the acorn turns, a few of them open (depending on the notch it
//   stops on) and any rabbit sitting there falls into the stump and is out of the race.
// - On your turn you draw a card:
//   * a hop card (1, 2 or 3 hops): move ONE of your rabbits that many spaces up the path. Spaces with
//     another rabbit on them are hopped over and not counted. Landing on an open hole: it falls.
//     Reaching or passing the top: that rabbit sits on the acorn and its player wins.
//   * a turn card: the acorn turns one notch; holes open and close; rabbits on open holes fall.
// - The deck is reshuffled from the discards as soon as it runs out.
// - A player whose rabbits have all fallen is out. If only one player has rabbits left, they win.

import type { Rng } from '../stadtgold/rng';

export const PATH_LEN = 24;
/** position of a rabbit on the acorn (finished) */
export const TOP = PATH_LEN + 1;
/** position of a rabbit that fell into the stump */
export const FELL = -1;
export const RABBITS = 4;
export const HP_MIN_PLAYERS = 2;
export const HP_MAX_PLAYERS = 4;

/** loose-bark spaces that may open */
export const TRAP_SPACES = [3, 6, 9, 11, 14, 17, 20, 22] as const;
/** the acorn's notches: which trap spaces are open when it stops there */
export const NOTCHES: readonly (readonly number[])[] = [
  [],
  [6, 17],
  [3, 14, 22],
  [9, 20],
  [11, 17, 3],
  [14, 6, 22],
  [20, 9],
  [22, 11],
];

export type HpCard = 'hop1' | 'hop2' | 'hop3' | 'turn';
export const DECK_MIX: Record<HpCard, number> = { hop1: 11, hop2: 7, hop3: 4, turn: 8 };
export const hops = (c: HpCard) => (c === 'hop1' ? 1 : c === 'hop2' ? 2 : c === 'hop3' ? 3 : 0);

/** How long the table animates events (ms), shared so the host's bots wait for it. */
export const HP_ANIM = {
  draw: 900,
  hop: 760,
  turn: 1500,
  fall: 900,
  /** the dice for who starts, and each tie that rolls again */
  startRoll: 3300,
  reroll: 2000,
};

export interface Player {
  id: string;
  name: string;
  color: string;
  /** per rabbit: 0 meadow, 1..PATH_LEN path, TOP acorn, FELL fallen */
  rabbits: number[];
  out: boolean;
  /** 1 for the first to drop out, 2 for the next ... */
  outRank?: number;
}

/** draw a card; 'turn': an acorn card waits for the player to turn the acorn; 'move': a hop card waits for a rabbit */
export type Phase = 'draw' | 'turn' | 'move' | 'gameOver';

export interface State {
  players: Player[];
  current: number;
  phase: Phase;
  /** the hop card waiting to be used (phase 'move') */
  card: HpCard | null;
  deck: HpCard[];
  discard: HpCard[];
  notch: number;
  winner: string | null;
  /** bumps with every accepted action */
  seq: number;
  /** the dice for who starts: one round per throw, a face per player (0: not in that round) */
  startRolls?: number[][];
}

export type Action = { type: 'draw'; seq: number } | { type: 'turn'; seq: number } | { type: 'move'; seq: number; rabbit: number };

export interface Fallen {
  player: string;
  rabbit: number;
  space: number;
}

export type GameEvent =
  | { type: 'started'; players: string[] }
  | { type: 'startRoll'; rounds: number[][]; first: string }
  | { type: 'drew'; player: string; card: HpCard }
  | { type: 'reshuffled'; count: number }
  | { type: 'turned'; notch: number; open: number[]; fell: Fallen[] }
  | { type: 'moved'; player: string; rabbit: number; from: number; to: number; path: number[]; fell: boolean }
  | { type: 'out'; player: string }
  | { type: 'won'; player: string }
  | { type: 'turnStarted'; player: string };

export type Result = { state: State; events: GameEvent[] } | { error: 'NOT_YOUR_TURN' | 'ILLEGAL' | 'STALE'; message: string };

export function isError(r: Result): r is Extract<Result, { error: string }> {
  return 'error' in r;
}

export const openHoles = (notch: number): number[] => [...NOTCHES[notch % NOTCHES.length]!];

export function makeDeck(): HpCard[] {
  const d: HpCard[] = [];
  for (const [c, n] of Object.entries(DECK_MIX) as [HpCard, number][]) for (let i = 0; i < n; i++) d.push(c);
  return d;
}

export function createGame(seats: { id: string; name: string; color: string }[], rng: Rng): State {
  return {
    players: seats.map((s) => ({ ...s, rabbits: Array(RABBITS).fill(0), out: false })),
    current: 0,
    phase: 'draw',
    card: null,
    deck: rng.shuffle(makeDeck()),
    discard: [],
    notch: 0,
    winner: null,
    seq: 0,
  };
}

/** Roll for who starts: highest wins, a tie is rolled again by the tied players only. */
export function rollForStart(s: State, rng: Rng): { state: State; event: GameEvent } {
  const rounds: number[][] = [];
  let tied = s.players.map((_, i) => i);
  while (tied.length > 1) {
    const faces = s.players.map((_, i) => (tied.includes(i) ? rng.int(1, 6) : 0));
    rounds.push(faces);
    const best = Math.max(...faces);
    tied = tied.filter((i) => faces[i] === best);
  }
  const first = tied[0]!;
  return { state: { ...s, current: first, startRolls: rounds }, event: { type: 'startRoll', rounds, first: s.players[first]!.id } };
}

const clone = (s: State): State => ({ ...s, players: s.players.map((p) => ({ ...p, rabbits: [...p.rabbits] })), deck: [...s.deck], discard: [...s.discard] });

/** every rabbit on the path (not meadow, not top, not fallen) */
function occupied(s: State): Set<number> {
  const o = new Set<number>();
  for (const p of s.players) for (const r of p.rabbits) if (r >= 1 && r <= PATH_LEN) o.add(r);
  return o;
}

/** Where `rabbit` of `player` gets with `n` hops: the spaces it lands on one by one (occupied ones skipped). */
export function hopPath(s: State, playerIdx: number, rabbit: number, n: number): number[] {
  const from = s.players[playerIdx]!.rabbits[rabbit]!;
  if (from < 0 || from >= TOP || n <= 0) return [];
  const occ = occupied(s);
  occ.delete(from);
  const path: number[] = [];
  let pos = from;
  for (let i = 0; i < n && pos < TOP; i++) {
    pos++;
    while (pos <= PATH_LEN && occ.has(pos)) pos++;
    path.push(Math.min(pos, TOP));
    if (pos >= TOP) break;
  }
  return path;
}

/** rabbits of the current player that may move with the waiting card */
export function movable(s: State): number[] {
  if (s.phase !== 'move' || !s.card) return [];
  const p = s.players[s.current]!;
  return p.rabbits.flatMap((r, i) => (r >= 0 && r < TOP ? [i] : []));
}

const alive = (p: Player) => p.rabbits.some((r) => r >= 0);

export function applyAction(state: State, playerId: string, action: Action, rng: Rng): Result {
  if (state.phase === 'gameOver') return { error: 'ILLEGAL', message: 'Das Spiel ist vorbei.' };
  if (state.players[state.current]!.id !== playerId) return { error: 'NOT_YOUR_TURN', message: 'Du bist nicht dran.' };
  if (action.seq !== state.seq) return { error: 'STALE', message: 'Das war schon erledigt.' };
  const s = clone(state);
  const events: GameEvent[] = [];
  const me = s.players[s.current]!;

  if (action.type === 'draw') {
    if (s.phase !== 'draw') return { error: 'ILLEGAL', message: 'Erst den Hasen setzen.' };
    if (!s.deck.length) {
      s.deck = rng.shuffle(s.discard);
      events.push({ type: 'reshuffled', count: s.deck.length });
      s.discard = [];
    }
    const card = s.deck.pop()!;
    events.push({ type: 'drew', player: me.id, card });
    s.card = card;
    s.phase = card === 'turn' ? 'turn' : 'move';
  } else if (action.type === 'turn') {
    if (s.phase !== 'turn' || s.card !== 'turn') return { error: 'ILLEGAL', message: 'Erst eine Karte ziehen.' };
    {
      s.discard.push('turn');
      s.card = null;
      refill(s, events, rng);
      s.notch = (s.notch + 1) % NOTCHES.length;
      const open = openHoles(s.notch);
      const fell: Fallen[] = [];
      for (const p of s.players)
        p.rabbits.forEach((r, i) => {
          if (open.includes(r)) {
            fell.push({ player: p.id, rabbit: i, space: r });
            p.rabbits[i] = FELL;
          }
        });
      events.push({ type: 'turned', notch: s.notch, open, fell });
      endTurn(s, events);
    }
  } else {
    if (s.phase !== 'move' || !s.card) return { error: 'ILLEGAL', message: 'Erst eine Karte ziehen.' };
    const r = action.rabbit;
    if (!Number.isInteger(r) || !movable(s).includes(r)) return { error: 'ILLEGAL', message: 'Dieser Hase kann nicht hoppeln.' };
    const path = hopPath(s, s.current, r, hops(s.card));
    const from = me.rabbits[r]!;
    const to = path[path.length - 1]!;
    const fell = to <= PATH_LEN && openHoles(s.notch).includes(to);
    me.rabbits[r] = fell ? FELL : to;
    s.discard.push(s.card);
    s.card = null;
    events.push({ type: 'moved', player: me.id, rabbit: r, from, to, path, fell });
    refill(s, events, rng);
    if (to >= TOP) {
      s.phase = 'gameOver';
      s.winner = me.id;
      events.push({ type: 'won', player: me.id });
    } else endTurn(s, events);
  }
  s.seq += 1;
  return { state: s, events };
}

/** an empty deck is shuffled from the used cards right away, so the next player can draw */
function refill(s: State, events: GameEvent[], rng: Rng) {
  if (s.deck.length || !s.discard.length) return;
  s.deck = rng.shuffle(s.discard);
  s.discard = [];
  events.push({ type: 'reshuffled', count: s.deck.length });
}

/** players knocked out, last one standing, next player */
function endTurn(s: State, events: GameEvent[]) {
  for (const p of s.players)
    if (!p.out && !alive(p)) {
      p.outRank = s.players.filter((x) => x.out).length + 1;
      p.out = true;
      events.push({ type: 'out', player: p.id });
    }
  const left = s.players.filter((p) => !p.out);
  if (left.length <= 1) {
    s.phase = 'gameOver';
    s.winner = left[0]?.id ?? null;
    if (s.winner) events.push({ type: 'won', player: s.winner });
    return;
  }
  s.phase = 'draw';
  s.card = null;
  let i = s.current;
  do i = (i + 1) % s.players.length;
  while (s.players[i]!.out);
  s.current = i;
  events.push({ type: 'turnStarted', player: s.players[i]!.id });
}

// ---------- views ----------

/** what the players see: everything but the deck's order */
export type View = Omit<State, 'deck' | 'discard'> & { deckCount: number; discardTop: HpCard | null; open: number[] };

export function viewFor(s: State): View {
  const { deck, discard, ...rest } = s;
  return { ...rest, deckCount: deck.length, discardTop: discard[discard.length - 1] ?? null, open: openHoles(s.notch) };
}

/** Time the table needs to show these events. */
export function animTime(events: GameEvent[]): number {
  let t = 0;
  for (const e of events) {
    if (e.type === 'startRoll') t += HP_ANIM.startRoll + (e.rounds.length - 1) * HP_ANIM.reroll;
    else if (e.type === 'drew') t += HP_ANIM.draw;
    else if (e.type === 'turned') t += HP_ANIM.turn + (e.fell.length ? HP_ANIM.fall : 0);
    // from the meadow it takes a few more hops round the stump's foot
    else if (e.type === 'moved') t += (e.path.length + (e.from === 0 ? 4 : 0)) * HP_ANIM.hop + (e.fell ? HP_ANIM.fall : 0);
  }
  return t;
}

// ---------- bot ----------

/** A sensible move: win if possible, keep off open holes, prefer firm ground, push the front rabbit. */
export function botAction(s: State): Action | null {
  if (s.phase === 'gameOver') return null;
  if (s.phase === 'draw') return { type: 'draw', seq: s.seq };
  if (s.phase === 'turn') return { type: 'turn', seq: s.seq };
  const open = openHoles(s.notch);
  let best = -Infinity;
  let pick = -1;
  for (const r of movable(s)) {
    const path = hopPath(s, s.current, r, hops(s.card!));
    const to = path[path.length - 1]!;
    const from = s.players[s.current]!.rabbits[r]!;
    let score = to * 3;
    if (to >= TOP) score += 1000;
    if (to <= PATH_LEN && open.includes(to)) score -= 500;
    if ((TRAP_SPACES as readonly number[]).includes(to)) score -= 25;
    if ((TRAP_SPACES as readonly number[]).includes(from)) score += 15; // leaving loose bark is good
    if (from === 0) score -= 4;
    if (score > best) {
      best = score;
      pick = r;
    }
  }
  return pick < 0 ? null : { type: 'move', seq: s.seq, rabbit: pick };
}
