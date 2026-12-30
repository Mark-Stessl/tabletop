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
//   * carrot: hop 1, 2 or 3 spaces, your choice. * pair: two of your rabbits hop 1 space each.
//   * rewind: the acorn turns one notch back. * plank: covers a loose space for the next two turns of the acorn.
//   * push: any rabbit on the path goes 1 space up or down (nobody is pushed onto the acorn by others).
//   * rope: one of your fallen rabbits is back on the meadow.
//   A push or rope card that nobody can use is a plain hop of 1.
// - Every rabbit has a skill (the same four for everybody, by its number):
//   * 0 runner: with a 1 it may hop 2. * 1 heavy: holds on at its first hole.
//   * 2 digger: at its first hole it digs its way out at the next loose space below (or the meadow).
//   * 3 rascal: counts spaces with other players' rabbits; landing on one shoves that rabbit 1 space down.
// - The deck is reshuffled from the discards as soon as it runs out.
// - A player whose rabbits have all fallen is out. If only one player has rabbits left, they win.

import type { Rng } from '../stadtgold/rng';
import { castLots } from '../lots';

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

export type HpCard = 'hop1' | 'hop2' | 'hop3' | 'turn' | 'carrot' | 'pair' | 'rewind' | 'plank' | 'push' | 'rope';
export const DECK_MIX: Record<HpCard, number> = { hop1: 7, hop2: 6, hop3: 3, turn: 9, carrot: 3, pair: 2, rewind: 2, plank: 2, push: 4, rope: 2 };

/** the skill of each of a player's rabbits, by its number */
export const RUNNER = 0;
export const HEAVY = 1;
export const DIGGER = 2;
export const RASCAL = 3;
/** a plank holds this many turns of the acorn */
export const PLANK_TURNS = 2;
export const hops = (c: HpCard) => (c === 'hop1' ? 1 : c === 'hop2' ? 2 : c === 'hop3' ? 3 : 0);

/** How long the table animates events (ms), shared so the host's bots wait for it. */
export const HP_ANIM = {
  draw: 900,
  hop: 760,
  turn: 1500,
  fall: 900,
  /** heavy holding on at the rim, a plank laid down, the rope pulled up */
  save: 900,
  /** the digger down one hole and out of another */
  dig: 1500,
  /** the rope pulls a rabbit up */
  rope: 1260,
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
  /** per rabbit: its one-time skill (heavy, digger) is used up */
  used: boolean[];
  out: boolean;
  /** 1 for the first to drop out, 2 for the next ... */
  outRank?: number;
}

export interface Plank {
  space: number;
  /** turns of the acorn it still holds */
  left: number;
}

/** draw a card; 'turn': an acorn card waits for the player to turn the acorn; 'move': a hop card waits for a rabbit;
 * 'plank', 'push', 'rope': the card waits for a space or a rabbit */
export type Phase = 'draw' | 'turn' | 'move' | 'plank' | 'push' | 'rope' | 'gameOver';

export interface State {
  players: Player[];
  current: number;
  phase: Phase;
  /** the hop card waiting to be used (phase 'move') */
  card: HpCard | null;
  deck: HpCard[];
  discard: HpCard[];
  notch: number;
  planks: Plank[];
  /** my rabbits that have hopped with the 'pair' card on the table */
  moved: number[];
  winner: string | null;
  /** bumps with every accepted action */
  seq: number;
  /** the dice for who starts: one round per throw, a face per player (0: not in that round) */
  startRolls?: number[][];
}

export type Action = { type: 'draw'; seq: number } | { type: 'turn'; seq: number } | { type: 'move'; seq: number; rabbit: number; steps?: number }
  | { type: 'plank'; seq: number; space: number }
  | { type: 'push'; seq: number; player: string; rabbit: number; dir: 1 | -1 }
  | { type: 'rope'; seq: number; rabbit: number };

export interface Fallen {
  player: string;
  rabbit: number;
  space: number;
}
/** what an open hole did to a rabbit: gone, held on at the rim, or dug out again at `to` */
export type Drop = Fallen & { how: 'fell' | 'held' | 'dug'; to: number };

export type GameEvent =
  | { type: 'started'; players: string[] }
  | { type: 'startRoll'; rounds: number[][]; first: string }
  | { type: 'drew'; player: string; card: HpCard }
  | { type: 'reshuffled'; count: number }
  | { type: 'turned'; notch: number; back: boolean; open: number[]; fell: Fallen[]; saved: Drop[]; broke: number[] }
  | { type: 'moved'; player: string; rabbit: number; from: number; to: number; path: number[]; fell: boolean; drop?: Drop; shoved?: Shove }
  | ({ type: 'pushed'; by: string } & Shove)
  | { type: 'planked'; player: string; space: number }
  | { type: 'roped'; player: string; rabbit: number }
  | { type: 'out'; player: string }
  | { type: 'won'; player: string }
  | { type: 'turnStarted'; player: string };

/** a rabbit moved one space by somebody else */
export interface Shove {
  player: string;
  rabbit: number;
  from: number;
  to: number;
  drop?: Drop;
}

export type Result = { state: State; events: GameEvent[] } | { error: 'NOT_YOUR_TURN' | 'ILLEGAL' | 'STALE'; message: string };

export function isError(r: Result): r is Extract<Result, { error: string }> {
  return 'error' in r;
}

export const openHoles = (notch: number): number[] => [...NOTCHES[notch % NOTCHES.length]!];

/** the holes a rabbit can really fall into: open and without a plank */
export const danger = (s: { notch: number; planks: Plank[] }): number[] => openHoles(s.notch).filter((h) => !s.planks.some((p) => p.space === h));

export function makeDeck(): HpCard[] {
  const d: HpCard[] = [];
  for (const [c, n] of Object.entries(DECK_MIX) as [HpCard, number][]) for (let i = 0; i < n; i++) d.push(c);
  return d;
}

export function createGame(seats: { id: string; name: string; color: string }[], rng: Rng): State {
  return {
    players: seats.map((s) => ({ ...s, rabbits: Array(RABBITS).fill(0), used: Array(RABBITS).fill(false), out: false })),
    current: 0,
    phase: 'draw',
    card: null,
    deck: rng.shuffle(makeDeck()),
    discard: [],
    notch: 0,
    planks: [],
    moved: [],
    winner: null,
    seq: 0,
  };
}

/** Roll for who starts: highest wins, a tie is rolled again by the tied players only. */
export function rollForStart(s: State, rng: Rng): { state: State; event: GameEvent } {
  const { rounds, first } = castLots(s.players.length, rng);
  return { state: { ...s, current: first, startRolls: rounds }, event: { type: 'startRoll', rounds, first: s.players[first]!.id } };
}

const clone = (s: State): State => ({ ...s, players: s.players.map((p) => ({ ...p, rabbits: [...p.rabbits], used: [...p.used] })), planks: s.planks.map((p) => ({ ...p })), moved: [...s.moved], deck: [...s.deck], discard: [...s.discard] });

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
  // the rascal does not hop over other players' rabbits
  const occ = rabbit === RASCAL ? new Set(s.players[playerIdx]!.rabbits) : occupied(s);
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

/** how far this rabbit may hop with the waiting card */
export function stepsOf(s: State, rabbit: number): number[] {
  if (s.card === 'carrot') return [1, 2, 3];
  const n = s.card ? hops(s.card) || 1 : 0;
  return rabbit === RUNNER && s.card === 'hop1' ? [1, 2] : [n];
}

/** where a push takes a rabbit; null: not that way */
export function pushTo(s: State, by: number, playerIdx: number, rabbit: number, dir: 1 | -1): number | null {
  const from = s.players[playerIdx]!.rabbits[rabbit]!;
  if (from < 1 || from > PATH_LEN) return null;
  const occ = occupied(s);
  let pos = from + dir;
  while (pos >= 1 && pos <= PATH_LEN && occ.has(pos)) pos += dir;
  return pos > PATH_LEN && by !== playerIdx ? null : pos;
}

/** every push there is */
export function pushes(s: State): { player: number; rabbit: number; dir: 1 | -1; to: number }[] {
  return s.players.flatMap((p, player) =>
    p.rabbits.flatMap((_, rabbit) =>
      ([1, -1] as const).flatMap((dir) => {
        const to = pushTo(s, s.current, player, rabbit, dir);
        return to === null ? [] : [{ player, rabbit, dir, to }];
      }),
    ),
  );
}

/** the loose spaces a plank can go on */
export const plankSpaces = (s: { planks: Plank[] }): number[] => TRAP_SPACES.filter((t) => !s.planks.some((p) => p.space === t));

/** rabbits of the current player that may move with the waiting card */
export function movable(s: State): number[] {
  if (s.phase !== 'move' || !s.card) return [];
  const p = s.players[s.current]!;
  return p.rabbits.flatMap((r, i) => (r >= 0 && r < TOP && !s.moved.includes(i) ? [i] : []));
}

/** an open hole under a rabbit: heavy holds on once, the digger comes out below once, everyone else falls */
function drop(s: State, playerIdx: number, rabbit: number): Drop | undefined {
  const p = s.players[playerIdx]!;
  const space = p.rabbits[rabbit]!;
  if (!danger(s).includes(space)) return;
  const at = { player: p.id, rabbit, space };
  if (rabbit === HEAVY && !p.used[rabbit]) {
    p.used[rabbit] = true;
    return { ...at, how: 'held', to: space };
  }
  if (rabbit === DIGGER && !p.used[rabbit]) {
    p.used[rabbit] = true;
    const occ = occupied(s);
    const to = [...TRAP_SPACES].reverse().find((t) => t < space && !occ.has(t)) ?? 0;
    p.rabbits[rabbit] = to;
    return { ...at, how: 'dug', to };
  }
  p.rabbits[rabbit] = FELL;
  return { ...at, how: 'fell', to: FELL };
}

function shove(s: State, by: number, playerIdx: number, rabbit: number, dir: 1 | -1): Shove {
  const p = s.players[playerIdx]!;
  const from = p.rabbits[rabbit]!;
  const to = pushTo(s, by, playerIdx, rabbit, dir)!;
  p.rabbits[rabbit] = to;
  const d = drop(s, playerIdx, rabbit);
  return { player: p.id, rabbit, from, to, ...(d ? { drop: d } : {}) };
}

/** what a drawn card asks for (a card nobody can use is a plain hop) */
function phaseOf(s: State, card: HpCard): Phase {
  if (card === 'turn' || card === 'rewind') return 'turn';
  if (card === 'plank' && plankSpaces(s).length) return 'plank';
  if (card === 'push' && pushes(s).length) return 'push';
  if (card === 'rope' && s.players[s.current]!.rabbits.includes(FELL)) return 'rope';
  return 'move';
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
    s.moved = [];
    s.phase = phaseOf(s, card);
  } else if (action.type === 'turn') {
    if (s.phase !== 'turn' || !s.card) return { error: 'ILLEGAL', message: 'Erst eine Karte ziehen.' };
    {
      const back = s.card === 'rewind';
      s.discard.push(s.card);
      s.card = null;
      refill(s, events, rng);
      s.notch = (s.notch + (back ? NOTCHES.length - 1 : 1)) % NOTCHES.length;
      // a worn-out plank breaks before the holes open
      const broke = s.planks.filter((p) => p.left <= 0).map((p) => p.space);
      s.planks = s.planks.filter((p) => p.left > 0).map((p) => ({ ...p, left: p.left - 1 }));
      const open = openHoles(s.notch);
      const holes = danger(s);
      // first who stands on one now: a digger coming out somewhere else is not caught again
      const drops = s.players.flatMap((p, k) => p.rabbits.flatMap((r, i) => (holes.includes(r) ? [[k, i] as const] : []))).map(([k, i]) => drop(s, k, i)!);
      const fell = drops.filter((d) => d.how === 'fell').map(({ player, rabbit, space }) => ({ player, rabbit, space }));
      events.push({ type: 'turned', notch: s.notch, back, open, fell, saved: drops.filter((d) => d.how !== 'fell'), broke });
      endTurn(s, events);
    }
  } else if (action.type === 'plank') {
    if (s.phase !== 'plank' || !plankSpaces(s).includes(action.space)) return { error: 'ILLEGAL', message: 'Da passt das Brett nicht hin.' };
    s.planks.push({ space: action.space, left: PLANK_TURNS });
    events.push({ type: 'planked', player: me.id, space: action.space });
    finishCard(s, events, rng);
  } else if (action.type === 'push') {
    const k = s.players.findIndex((p) => p.id === action.player);
    if (s.phase !== 'push' || !pushes(s).some((p) => p.player === k && p.rabbit === action.rabbit && p.dir === action.dir)) return { error: 'ILLEGAL', message: 'Diesen Hasen kannst du so nicht schieben.' };
    const e = shove(s, s.current, k, action.rabbit, action.dir);
    events.push({ type: 'pushed', by: me.id, ...e });
    if (e.to >= TOP) win(s, events);
    else finishCard(s, events, rng);
  } else if (action.type === 'rope') {
    if (s.phase !== 'rope' || me.rabbits[action.rabbit] !== FELL) return { error: 'ILLEGAL', message: 'Dieser Hase ist nicht gefallen.' };
    me.rabbits[action.rabbit] = 0;
    events.push({ type: 'roped', player: me.id, rabbit: action.rabbit });
    finishCard(s, events, rng);
  } else {
    if (s.phase !== 'move' || !s.card) return { error: 'ILLEGAL', message: 'Erst eine Karte ziehen.' };
    const r = action.rabbit;
    if (!Number.isInteger(r) || !movable(s).includes(r)) return { error: 'ILLEGAL', message: 'Dieser Hase kann nicht hoppeln.' };
    const steps = action.steps ?? stepsOf(s, r)[0]!;
    if (!stepsOf(s, r).includes(steps)) return { error: 'ILLEGAL', message: 'So weit kann der Hase nicht hoppeln.' };
    const path = hopPath(s, s.current, r, steps);
    const from = me.rabbits[r]!;
    const to = path[path.length - 1]!;
    me.rabbits[r] = to;
    // the rascal on somebody else's space
    const k = to <= PATH_LEN ? s.players.findIndex((p, i) => i !== s.current && p.rabbits.includes(to)) : -1;
    const shoved = k < 0 ? undefined : shove(s, s.current, k, s.players[k]!.rabbits.indexOf(to), -1);
    const d = drop(s, s.current, r);
    events.push({ type: 'moved', player: me.id, rabbit: r, from, to, path, fell: d?.how === 'fell', ...(d ? { drop: d } : {}), ...(shoved ? { shoved } : {}) });
    s.moved.push(r);
    if (to >= TOP) win(s, events);
    // the second rabbit of a pair
    else if (!(s.card === 'pair' && s.moved.length < 2 && movable(s).length)) finishCard(s, events, rng);
  }
  s.seq += 1;
  return { state: s, events };
}

function win(s: State, events: GameEvent[]) {
  s.discard.push(s.card!);
  s.card = null;
  s.phase = 'gameOver';
  s.winner = s.players[s.current]!.id;
  events.push({ type: 'won', player: s.winner });
}

/** the card is done: onto the pile, next player */
function finishCard(s: State, events: GameEvent[], rng: Rng) {
  s.discard.push(s.card!);
  s.card = null;
  refill(s, events, rng);
  endTurn(s, events);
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
    // the last rabbits of all fell in the same turn: whoever turned the acorn wins
    s.winner = (left[0] ?? s.players[s.current]!).id;
    events.push({ type: 'won', player: s.winner });
    return;
  }
  s.phase = 'draw';
  s.card = null;
  s.moved = [];
  let i = s.current;
  do i = (i + 1) % s.players.length;
  while (s.players[i]!.out);
  s.current = i;
  events.push({ type: 'turnStarted', player: s.players[i]!.id });
}

// ---------- views ----------

/** what the players see: everything but the deck's order */
export type View = Omit<State, 'deck' | 'discard'> & { deckCount: number; discardTop: HpCard | null; /** the holes one can fall into (without those under a plank) */ open: number[] };

export function viewFor(s: State): View {
  const { deck, discard, ...rest } = s;
  return { ...rest, deckCount: deck.length, discardTop: discard[discard.length - 1] ?? null, open: danger(s) };
}

const dropTime = (d?: Drop) => (!d ? 0 : d.how === 'fell' ? HP_ANIM.fall : d.how === 'held' ? HP_ANIM.save : HP_ANIM.dig);
/** back to the meadow it takes the burrow */
const shoveTime = (e: Shove) => (e.to === 0 ? 2 : 1) * HP_ANIM.hop + dropTime(e.drop);

/** Time the table needs to show these events. */
export function animTime(events: GameEvent[]): number {
  let t = 0;
  for (const e of events) {
    if (e.type === 'startRoll') t += HP_ANIM.startRoll + (e.rounds.length - 1) * HP_ANIM.reroll;
    else if (e.type === 'drew') t += HP_ANIM.draw;
    else if (e.type === 'turned') t += HP_ANIM.turn + Math.max(e.fell.length ? HP_ANIM.fall : 0, ...e.saved.map(dropTime));
    else if (e.type === 'planked') t += HP_ANIM.save;
    else if (e.type === 'roped') t += HP_ANIM.rope;
    else if (e.type === 'pushed') t += shoveTime(e);
    // from the meadow it takes a few more hops round the stump's foot
    else if (e.type === 'moved') t += (e.path.length + (e.from === 0 ? 4 : 0)) * HP_ANIM.hop + dropTime(e.drop) + (e.shoved ? shoveTime(e.shoved) : 0);
  }
  return t;
}

// ---------- bot ----------

/** how good it is for a rabbit's owner to have it on this space */
function worth(s: State, playerIdx: number, rabbit: number, to: number): number {
  if (to >= TOP) return 1000;
  if (to < 0) return -60;
  let v = to * 3;
  const p = s.players[playerIdx]!;
  const safe = (rabbit === HEAVY || rabbit === DIGGER) && !p.used[rabbit];
  if (danger(s).includes(to)) v -= rabbit === HEAVY && safe ? 30 : safe ? 45 : 500;
  else if ((TRAP_SPACES as readonly number[]).includes(to) && !s.planks.some((k) => k.space === to)) v -= safe ? 8 : 25;
  return v;
}

/** A sensible move: win if possible, keep off open holes, prefer firm ground, push the front rabbit. */
export function botAction(s: State): Action | null {
  const seq = s.seq;
  const me = s.current;
  const mine = s.players[me]!;
  const now = (p: number, r: number) => worth(s, p, r, s.players[p]!.rabbits[r]!);
  const best = <T,>(list: T[], score: (x: T) => number): T | undefined => list.map((x) => [x, score(x)] as const).sort((a, b) => b[1] - a[1])[0]?.[0];
  switch (s.phase) {
    case 'gameOver':
      return null;
    case 'draw':
    case 'turn':
      return { type: s.phase, seq };
    case 'plank': {
      // under a rabbit of mine first, then just ahead of one, never a favour to others
      const space = best(plankSpaces(s), (t) => {
        const own = mine.rabbits.includes(t) ? 100 + t : 0;
        const other = s.players.some((p, i) => i !== me && p.rabbits.includes(t)) ? -80 : 0;
        const ahead = mine.rabbits.some((r) => r >= 0 && t > r && t - r <= 3) ? 20 + t : 0;
        return own + other + ahead;
      })!;
      return { type: 'plank', seq, space };
    }
    case 'rope':
      return { type: 'rope', seq, rabbit: mine.rabbits.indexOf(FELL) };
    case 'push': {
      const p = best(pushes(s), (x) => (worth(s, x.player, x.rabbit, x.to) - now(x.player, x.rabbit)) * (x.player === me ? 1 : -1) + (x.player === me ? 0 : s.players[x.player]!.rabbits[x.rabbit]! / 4))!;
      return { type: 'push', seq, player: s.players[p.player]!.id, rabbit: p.rabbit, dir: p.dir };
    }
    default: {
      const m = best(
        movable(s).flatMap((rabbit) => stepsOf(s, rabbit).map((steps) => ({ rabbit, steps, to: hopPath(s, me, rabbit, steps).at(-1)! }))),
        (x) => {
          const from = mine.rabbits[x.rabbit]!;
          const hit = x.rabbit === RASCAL && s.players.some((p, i) => i !== me && x.to <= PATH_LEN && p.rabbits.includes(x.to));
          return worth(s, me, x.rabbit, x.to) + ((TRAP_SPACES as readonly number[]).includes(from) ? 15 : 0) - (from === 0 ? 4 : 0) + (hit ? 8 : 0);
        },
      );
      return m ? { type: 'move', seq, rabbit: m.rabbit, steps: m.steps } : null;
    }
  }
}
