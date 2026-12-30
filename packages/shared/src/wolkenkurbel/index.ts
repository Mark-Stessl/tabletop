// Wolkenkurbel: 100 fields across four floating islands. Balloons carry you up, storms throw you back,
// and before each roll you may play one card. Whoever reaches field 100 first wins.

import type { Rng } from '../stadtgold/rng';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const GOAL = 100;
export const HAND_LIMIT = 6;

/** one colour per figure, in the order of the figures */
export const colors = ['#e33830', '#1161ec', '#31aa56', '#b442dc', '#f2871d', '#00a6c2'] as const;

/** the cards, by their number */
export const CARD = {
  chute: 0,
  turbine: 1,
  crane: 2,
  tools: 3,
  thunder: 4,
  reverse: 5,
  tuner: 6,
  pirates: 7,
  shield: 8,
  shift: 9,
  sun: 10,
  anchor: 11,
  double: 12,
  exact: 13,
  brake: 14,
  slipstream: 15,
  swap: 16,
  skids: 17,
  magnet: 18,
  trade: 19,
  whirl: 20,
  propeller: 21,
  balloon: 22,
} as const;
/** what a gold field gives */
export const GOLD: readonly number[] = [CARD.sun, CARD.anchor, CARD.magnet, CARD.trade, CARD.whirl, CARD.propeller, CARD.balloon];
const COMMON = [1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 17];

/** where a balloon or a storm leads */
export const rides: Readonly<Record<number, number>> = {
  4: 17, 9: 25, 12: 6, 16: 6, 23: 39, 28: 11, 33: 52, 38: 21, 44: 60, 49: 31, 56: 42,
  57: 76, 63: 43, 68: 86, 74: 55, 78: 93, 83: 65, 88: 69, 89: 97, 94: 72, 99: 80,
};

export type Field = 'free' | 'balloon' | 'storm' | 'card' | 'gold' | 'post' | 'wind' | 'toll' | 'goal';
const SPECIAL: [Field, number[]][] = [
  ['wind', [8, 37, 61, 92]],
  ['toll', [21, 51, 84]],
  ['post', [5, 29, 53, 79]],
  ['gold', [35, 71, 91]],
  ['card', [3, 7, 13, 19, 26, 32, 41, 47, 54, 59, 66, 73, 81, 87, 96]],
];
export function fieldAt(n: number): Field {
  if (n === GOAL) return 'goal';
  const to = rides[n];
  if (to) return to > n ? 'balloon' : 'storm';
  return SPECIAL.find(([, at]) => at.includes(n))?.[0] ?? 'free';
}

/** why a card is drawn */
export type Why = 'field' | 'gold' | 'post' | 'swap' | 'level' | 'fall' | 'round';

export type Event =
  /** who begins: the highest die; equals throw again in the next round (0 = no longer in it) */
  | { type: 'lots'; rounds: number[][] }
  | { type: 'turn'; p: number }
  /** a card leaves a hand for the discard pile */
  | { type: 'card'; p: number; card: number; as: 'play' | 'discard' | 'chute' | 'toll'; target?: number; field?: number; steps?: number }
  | { type: 'steal'; p: number; from: number; card?: number }
  | { type: 'draw'; p: number; why: Why; card?: number }
  /** the hand is full, so there is no card */
  | { type: 'full'; p: number; why: Why }
  | { type: 'roll'; p: number; dice: number[] }
  /** the steps after every card, with the wind taken off */
  | { type: 'steps'; p: number; n: number; braked: boolean }
  | { type: 'move'; p: number; from: number; to: number; by: 'step' | 'balloon' | 'storm' | 'lift' | 'crane' | 'reverse' | 'anchor' | 'trade' | 'whirl' }
  | { type: 'stay'; p: number; why: 'locked' | 'skids' | 'loop' | 'noCards' }
  | { type: 'wind'; p: number }
  | { type: 'win'; p: number };

/** what the player on turn still has to decide before the game goes on */
export type Ask =
  /** take the card from the pile */
  | { kind: 'draw'; why: 'field' | 'gold' | 'post' }
  | { kind: 'pick'; why: 'post' | 'swap'; cards: number[] }
  | { kind: 'steps'; options: number[]; dice: number[] }
  | { kind: 'chute'; from: number; to: number };

export interface Player {
  id: string;
  name: string;
  color: string;
  /** 0 = still on the jetty */
  pos: number;
  hand: number[];
  /** the next roll counts two less */
  wind: boolean;
  shield: boolean;
  /** highest level (every 20 fields) already rewarded */
  high: number;
}

export interface Played {
  card: number;
  p: number;
  as: 'play' | 'discard' | 'chute' | 'toll';
  target?: number;
  field?: number;
  steps?: number;
}

export interface State {
  phase: 'play' | 'gameOver';
  seq: number;
  players: Player[];
  current: number;
  /** turns played so far, over all players */
  turn: number;
  /** balloon or storm -> locked while `turn` is below this */
  locks: Record<number, number>;
  /** this turn's card is spent */
  used: boolean;
  /** the card that works this turn */
  active: number | null;
  rolled: boolean;
  /** Doppelwurf and Goldpropeller: the first die lies there, the second is still to be thrown */
  first?: number | null;
  ask: Ask | null;
  /** fields that already took effect in this chain */
  chain: number[];
  waste: Played[];
  winner: string | null;
  /** what the last action led to */
  events: Event[];
}

export type Action =
  | { seq: number; type: 'play'; card: number; target?: number; field?: number; steps?: number }
  | { seq: number; type: 'discard'; card: number }
  | { seq: number; type: 'roll' }
  | { seq: number; type: 'take' }
  | { seq: number; type: 'pick'; i: number }
  | { seq: number; type: 'steps'; n: number }
  | { seq: number; type: 'chute'; open: boolean };

export interface ViewPlayer extends Omit<Player, 'hand'> {
  cards: number;
}
export interface View extends Omit<State, 'players' | 'ask' | 'chain'> {
  players: ViewPlayer[];
  me: number;
  hand: number[];
  /** only for the player who decides */
  ask: Ask | null;
  /** what the player on turn is deciding, for everybody */
  asking: Ask['kind'] | null;
}

// ---------- cards ----------

export const isLocked = (s: Pick<State, 'locks' | 'turn'>, field: number) => (s.locks[field] ?? 0) > s.turn;

/** never a second parachute, and never `except` */
function deal(rng: Rng, hand: number[], except = -1): number {
  if (except !== CARD.chute && !hand.includes(CARD.chute) && rng.int(1, 40) === 1) return CARD.chute;
  const pool = COMMON.filter((c) => c !== except);
  return pool[rng.int(0, pool.length - 1)]!;
}
function dealFrom(rng: Rng, hand: number[], why: Why): number {
  return why === 'gold' ? GOLD[rng.int(0, GOLD.length - 1)]! : deal(rng, hand);
}
function dealTwo(rng: Rng, hand: number[]): number[] {
  const first = deal(rng, hand);
  return [first, deal(rng, hand, first)];
}

type Table = Pick<State, 'current' | 'locks' | 'turn'> & { players: { pos: number; shield: boolean; wind: boolean; cards: number }[] };
const tableOf = (s: State): Table => ({ ...s, players: s.players.map((p) => ({ ...p, cards: p.hand.length })) });

/** everything `card` can be played on right now: `null` = no target needed; empty = not playable */
export function choices(s: Table, card: number): ({ target: number } | { field: number } | { steps: number } | null)[] {
  const me = s.players[s.current]!;
  const others = (ok: (p: Table['players'][number]) => boolean) => s.players.flatMap((p, target) => (target !== s.current && !p.shield && ok(p) ? [{ target }] : []));
  const fields = (up: boolean) =>
    Object.keys(rides)
      .map(Number)
      .filter((f) => rides[f]! > f === up && !isLocked(s, f))
      .map((field) => ({ field }));
  switch (card) {
    case CARD.chute:
      return [];
    case CARD.crane:
    case CARD.magnet:
      return others((p) => p.pos > 1);
    case CARD.whirl:
      return others((p) => p.pos > 1).length ? [null] : [];
    case CARD.trade:
      return others((p) => p.pos > 0 && p.pos !== me.pos && Math.abs(p.pos - me.pos) <= TRADE_REACH);
    case CARD.pirates:
      return others((p) => p.cards > 0);
    case CARD.brake:
      return others((p) => !p.wind);
    case CARD.thunder:
      return fields(true);
    case CARD.shift:
      return fields(false);
    case CARD.reverse:
      return [1, 2, 3].filter((n) => n < me.pos).map((steps) => ({ steps }));
    case CARD.tools:
      return Object.keys(rides).some((f) => rides[+f]! > +f && isLocked(s, +f)) ? [null] : [];
    case CARD.slipstream:
      return s.players.some((p) => p.pos > me.pos) ? [null] : [];
    case CARD.anchor:
      return nextCrate(me.pos) ? [null] : [];
    case CARD.balloon:
      return nextBalloon(me.pos) ? [null] : [];
    default:
      return [null];
  }
}
/** how many fields away somebody may be to swap places with them */
export const TRADE_REACH = 10;
export function nextBalloon(pos: number): number | null {
  for (let f = pos + 1; f < GOAL; f++) if (fieldAt(f) === 'balloon') return f;
  return null;
}
export function nextCrate(pos: number): number | null {
  for (let f = pos + 1; f < GOAL; f++) if (fieldAt(f) === 'card') return f;
  return null;
}

/** the steps a roll is worth after the played card and the headwind */
export function stepsFor(active: number | null, wind: boolean, rolled: number): number {
  const n = rolled + (active === CARD.turbine ? 4 : active === CARD.slipstream ? 2 : 0);
  return wind && n > 0 ? Math.max(1, n - 2) : n;
}

/** where a storm ends when the wind has changed: as far up as it would have thrown you down */
export const liftFrom = (f: number) => Math.min(GOAL, 2 * f - rides[f]!);

/** where the crane and the magnet set somebody down */
export const pulledTo = (pos: number) => Math.max(1, pos - 3);

/** where somebody ends who is set down on `f` and has no parachute */
export function restFrom(s: Pick<State, 'locks' | 'turn'>, f: number): number {
  for (const seen = new Set<number>(); rides[f] && !seen.has(f); ) {
    seen.add(f);
    if (isLocked(s, f)) {
      if (fieldAt(f) === 'balloon') return f;
      f = liftFrom(f);
    } else f = rides[f]!;
  }
  return f;
}

// ---------- the game ----------

/** Everybody throws one die, the highest begins; equals throw again. */
export function castLots(n: number, rng: Rng): { rounds: number[][]; first: number } {
  const rounds: number[][] = [];
  let left = Array.from({ length: n }, (_, i) => i);
  while (left.length > 1) {
    const roll = Array.from({ length: n }, (_, i) => (left.includes(i) ? rng.int(1, 6) : 0));
    // a seventh throw would only bore: then the first of the equals begins
    const best = Math.max(...roll);
    rounds.push(roll);
    left = left.filter((i) => roll[i] === best);
    if (rounds.length === 6) break;
  }
  return { rounds, first: left[0]! };
}

export function createGame(seats: { id: string; name: string; color: string }[], rng: Rng): State {
  if (seats.length < MIN_PLAYERS || seats.length > MAX_PLAYERS) throw new Error('2 to 6 players');
  const { rounds, first } = castLots(seats.length, rng);
  const s: State = {
    phase: 'play',
    seq: 0,
    players: seats.map((p) => ({ ...p, pos: 0, hand: [], wind: false, shield: false, high: 0 })),
    current: first,
    turn: 0,
    locks: {},
    used: false,
    active: null,
    rolled: false,
    ask: null,
    chain: [],
    waste: [],
    winner: null,
    events: [{ type: 'lots', rounds }, { type: 'turn', p: first }],
  };
  for (const p of s.players) {
    const one = deal(rng, []);
    p.hand = [one, deal(rng, [one], one)];
  }
  return s;
}

function give(s: State, p: number, card: number, why: Why): void {
  s.players[p]!.hand.push(card);
  s.events.push({ type: 'draw', p, why, card });
}
function bonus(s: State, p: number, why: Why, rng: Rng): void {
  const hand = s.players[p]!.hand;
  if (hand.length >= HAND_LIMIT) s.events.push({ type: 'full', p, why });
  else give(s, p, deal(rng, hand), why);
}
function discard(s: State, e: Played): void {
  s.waste = [...s.waste, e].slice(-24);
  s.events.push({ type: 'card', ...e });
}
function travel(s: State, p: number, to: number, by: Extract<Event, { type: 'move' }>['by']): void {
  const who = s.players[p]!;
  if (to === who.pos) return;
  s.events.push({ type: 'move', p, from: who.pos, to, by });
  who.pos = to;
}

/**
 * The field a player stands on takes effect, and the next one after every ride, until something has to be decided.
 * Whoever was dragged there out of turn has nothing to decide: the parachute opens by itself, the cards just come.
 */
function land(s: State, rng: Rng, p = s.current): void {
  const me = s.players[p]!;
  const dragged = p !== s.current;
  const played = dragged ? null : s.active;
  const boards = played === CARD.tools || played === CARD.balloon;
  for (;;) {
    const at = me.pos;
    if (at === GOAL) return win(s, p);
    if (s.chain.includes(at)) {
      s.events.push({ type: 'stay', p, why: 'loop' });
      break;
    }
    s.chain.push(at);
    const field = fieldAt(at);
    if (field === 'balloon') {
      if (isLocked(s, at) && !boards) {
        s.events.push({ type: 'stay', p, why: 'locked' });
        break;
      }
      travel(s, p, rides[at]!, 'balloon');
      continue;
    }
    if (field === 'storm') {
      if (isLocked(s, at)) {
        travel(s, p, liftFrom(at), 'lift');
        continue;
      }
      if (me.hand.includes(CARD.chute)) {
        if (dragged) {
          openChute(s, p);
          break;
        }
        s.ask = { kind: 'chute', from: at, to: rides[at]! };
        return;
      }
      fall(s, rng, p);
      continue;
    }
    if (field === 'card' || field === 'gold' || field === 'post') {
      const why = field === 'card' ? 'field' : field;
      if (me.hand.length < HAND_LIMIT) {
        if (dragged) {
          give(s, p, dealFrom(rng, me.hand, why), why);
          break;
        }
        s.ask = { kind: 'draw', why };
        return;
      }
      s.events.push({ type: 'full', p, why });
    } else if (field === 'wind') {
      if (played === CARD.skids) s.events.push({ type: 'stay', p, why: 'skids' });
      else {
        me.wind = true;
        s.events.push({ type: 'wind', p });
      }
    } else if (field === 'toll') {
      if (played === CARD.skids) s.events.push({ type: 'stay', p, why: 'skids' });
      else if (!me.hand.length) s.events.push({ type: 'stay', p, why: 'noCards' });
      else discard(s, { card: me.hand.splice(rng.int(0, me.hand.length - 1), 1)[0]!, p, as: 'toll' });
    }
    break;
  }
  settle(s, rng, p);
}
function fall(s: State, rng: Rng, p = s.current): void {
  const at = s.players[p]!.pos;
  const to = rides[at]!;
  travel(s, p, to, 'storm');
  if (at - to > 15) bonus(s, p, 'fall', rng);
}
function openChute(s: State, p: number): void {
  const { hand } = s.players[p]!;
  hand.splice(hand.indexOf(CARD.chute), 1);
  discard(s, { card: CARD.chute, p, as: 'chute' });
}

/** the chain is over: reward new levels, then the next player (or back to the roll after a card) */
function settle(s: State, rng: Rng, p = s.current): void {
  const me = s.players[p]!;
  while (me.high < Math.floor((me.pos - 1) / 20)) {
    me.high += 1;
    bonus(s, p, 'level', rng);
  }
  s.chain = [];
  if (s.rolled) nextTurn(s, rng);
}
function nextTurn(s: State, rng: Rng): void {
  const n = s.players.length;
  s.turn += 1;
  s.current = (s.current + 1) % n;
  s.used = false;
  s.active = null;
  s.rolled = false;
  s.players[s.current]!.shield = false;
  s.events.push({ type: 'turn', p: s.current });
  // everybody gets a card after every three turns of their own
  if (s.turn >= 3 * n && s.turn % (3 * n) < n) bonus(s, s.current, 'round', rng);
}
function win(s: State, p: number): void {
  s.phase = 'gameOver';
  s.chain = [];
  s.winner = s.players[p]!.id;
  s.events.push({ type: 'win', p });
}

function walk(s: State, rolled: number, rng: Rng): void {
  const me = s.players[s.current]!;
  const n = stepsFor(s.active, me.wind, rolled);
  s.events.push({ type: 'steps', p: s.current, n, braked: me.wind });
  me.wind = false;
  s.rolled = true;
  if (!n) return settle(s, rng);
  travel(s, s.current, Math.min(GOAL, me.pos + n), 'step');
  land(s, rng);
}

/** The state after `a`, or null if `playerId` may not do that. */
export function applyAction(state: State, playerId: string, a: Action, rng: Rng): State | null {
  if (state.phase !== 'play' || a.seq !== state.seq || state.players[state.current]!.id !== playerId) return null;
  const s: State = { ...state, seq: state.seq + 1, players: state.players.map((p) => ({ ...p, hand: [...p.hand] })), locks: { ...state.locks }, chain: [...state.chain], events: [] };
  const p = s.current;
  const me = s.players[p]!;
  const ask = s.ask;
  if (ask) {
    s.ask = null;
    if (ask.kind === 'draw' && a.type === 'take') {
      if (ask.why === 'post') {
        s.ask = { kind: 'pick', why: 'post', cards: dealTwo(rng, me.hand) };
        return s;
      }
      give(s, p, dealFrom(rng, me.hand, ask.why), ask.why);
      settle(s, rng);
      return s;
    }
    if (ask.kind === 'pick' && a.type === 'pick') {
      const card = ask.cards[a.i];
      if (card === undefined) return null;
      give(s, p, card, ask.why);
      if (ask.why === 'post') settle(s, rng);
      return s;
    }
    if (ask.kind === 'steps' && a.type === 'steps') {
      if (!ask.options.includes(a.n)) return null;
      walk(s, a.n, rng);
      return s;
    }
    if (ask.kind === 'chute' && a.type === 'chute') {
      if (a.open) {
        openChute(s, p);
        settle(s, rng);
      } else {
        fall(s, rng);
        land(s, rng);
      }
      return s;
    }
    return null;
  }

  if (a.type === 'roll') {
    const die = rng.int(1, 6);
    s.events.push({ type: 'roll', p, dice: [die] });
    if ((s.active === CARD.double || s.active === CARD.propeller) && !s.first) {
      s.first = die;
      return s;
    }
    const dice = s.first ? [s.first, die] : [die];
    s.first = null;
    if (s.active === CARD.tuner) s.ask = { kind: 'steps', options: [die - 1, die, die + 1], dice };
    else if (s.active === CARD.propeller) walk(s, dice[0]! + dice[1]!, rng);
    else if (dice.length === 2 && dice[0] !== dice[1]) s.ask = { kind: 'steps', options: dice, dice };
    else walk(s, die, rng);
    return s;
  }

  if ((a.type !== 'play' && a.type !== 'discard') || s.used) return null;
  const card = me.hand[a.card];
  if (card === undefined || card === CARD.chute) return null;
  if (a.type === 'discard') {
    me.hand.splice(a.card, 1);
    s.used = true;
    discard(s, { card, p, as: 'discard' });
    return s;
  }
  const legal = choices(tableOf(s), card).some((c) =>
    c === null ? true : 'target' in c ? c.target === a.target : 'field' in c ? c.field === a.field : c.steps === a.steps,
  );
  if (!legal) return null;
  me.hand.splice(a.card, 1);
  s.used = true;
  s.active = card;
  const [target, field, steps] = [a.target!, a.field!, a.steps!];
  discard(s, {
    card,
    p,
    as: 'play',
    ...([CARD.crane, CARD.pirates, CARD.brake, CARD.magnet, CARD.trade].includes(card as 2) ? { target } : [CARD.thunder, CARD.shift].includes(card as 4) ? { field } : card === CARD.reverse ? { steps } : {}),
  });
  switch (card) {
    case CARD.crane:
      travel(s, target, pulledTo(s.players[target]!.pos), 'crane');
      break;
    case CARD.magnet:
      travel(s, target, pulledTo(s.players[target]!.pos), 'crane');
      land(s, rng, target);
      break;
    case CARD.trade: {
      const [mine, theirs] = [me.pos, s.players[target]!.pos];
      travel(s, p, theirs, 'trade');
      travel(s, target, mine, 'trade');
      break;
    }
    case CARD.whirl:
      s.players.forEach((x, i) => i !== p && !x.shield && x.pos > 1 && travel(s, i, Math.max(1, x.pos - 2), 'whirl'));
      break;
    case CARD.pirates: {
      const from = s.players[target]!.hand;
      const got = from.splice(rng.int(0, from.length - 1), 1)[0]!;
      me.hand.push(got);
      s.events.push({ type: 'steal', p, from: target, card: got });
      break;
    }
    case CARD.brake:
      s.players[target]!.wind = true;
      break;
    case CARD.thunder:
    case CARD.shift:
      s.locks[field] = s.turn + 2 * s.players.length + 1;
      break;
    case CARD.shield:
      me.shield = true;
      break;
    case CARD.swap:
      s.ask = { kind: 'pick', why: 'swap', cards: dealTwo(rng, me.hand) };
      break;
    // chosen instead of rolled, so there is nothing to wait for
    case CARD.sun:
    case CARD.exact:
      s.ask = { kind: 'steps', options: card === CARD.sun ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [1, 2, 3], dice: [] };
      break;
    // these two are flown instead of a roll: the turn ends with them
    case CARD.reverse:
      s.rolled = true;
      travel(s, p, me.pos - steps, 'reverse');
      land(s, rng);
      break;
    case CARD.anchor:
      travel(s, p, nextCrate(me.pos)!, 'anchor');
      land(s, rng);
      break;
    case CARD.balloon:
      s.rolled = true;
      travel(s, p, nextBalloon(me.pos)!, 'anchor');
      land(s, rng);
      break;
  }
  return s;
}

/** Everyone sees their own hand; of the others only how many cards they hold. */
export function viewFor(s: State, playerId: string): View {
  const me = s.players.findIndex((p) => p.id === playerId);
  const { players, ask, chain: _chain, events, ...open } = s;
  return {
    ...open,
    players: players.map(({ hand, ...p }) => ({ ...p, cards: hand.length })),
    me,
    hand: players[me]?.hand ?? [],
    ask: s.current === me ? ask : null,
    asking: ask?.kind ?? null,
    events: events.map((e) => {
      if ((e.type === 'draw' && e.p !== me) || (e.type === 'steal' && e.p !== me && e.from !== me)) {
        const { card: _card, ...hidden } = e;
        return hidden;
      }
      return e;
    }),
  };
}

// ---------- the bot ----------

/** how good it is to roll `n` */
function worth(s: State, n: number): number {
  const me = s.players[s.current]!;
  const at = Math.min(GOAL, me.pos + stepsFor(s.active, me.wind, n));
  const field = fieldAt(at);
  if (field === 'balloon') return isLocked(s, at) && s.active !== CARD.tools ? at : rides[at]!;
  if (field === 'storm') return isLocked(s, at) ? liftFrom(at) : rides[at]!;
  return field === 'wind' || field === 'toll' ? at - 3 : at;
}

/** the cards a bot likes to play, the best first */
const LIKES = [22, 19, 10, 11, 21, 18, 20, 1, 6, 12, 13, 15, 2, 7, 14, 16, 8, 4, 9, 17];

export function botAction(s: State): Action | null {
  if (s.phase !== 'play') return null;
  const seq = s.seq;
  if (s.ask) {
    switch (s.ask.kind) {
      case 'draw':
        return { seq, type: 'take' };
      case 'pick':
        return { seq, type: 'pick', i: 0 };
      case 'chute':
        return { seq, type: 'chute', open: true };
      case 'steps':
        return { seq, type: 'steps', n: [...s.ask.options].sort((a, b) => worth(s, b) - worth(s, a))[0]! };
    }
  }
  if (!s.used) {
    const me = s.players[s.current]!;
    const table = tableOf(s);
    for (const like of LIKES) {
      const card = me.hand.indexOf(like);
      if (card < 0) continue;
      // balloons to lock and storms to turn: only those still ahead
      let ways = choices(table, like).filter((x) => x === null || !('field' in x) || x.field > me.pos);
      if (like === CARD.magnet) {
        // whoever it throws back furthest; a balloon would only help them
        const loss = (x: (typeof ways)[number]) => (x && 'target' in x ? s.players[x.target]!.pos - restFrom(s, pulledTo(s.players[x.target]!.pos)) : 0);
        ways = ways.filter((x) => loss(x) > 0).sort((a, b) => loss(b) - loss(a));
      }
      if (like === CARD.trade) {
        // only forwards, and as far as possible
        const gain = (x: (typeof ways)[number]) => (x && 'target' in x ? s.players[x.target]!.pos - me.pos : 0);
        ways = ways.filter((x) => gain(x) > 0).sort((a, b) => gain(b) - gain(a));
      }
      const c = ways[0];
      if (c !== undefined) return { seq, type: 'play', card, ...c };
    }
  }
  return { seq, type: 'roll' };
}
