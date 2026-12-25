// Donnerbalken: the medieval outhouse card game. Everybody has their own row of waiting guests and four houses;
// on your turn you have two actions (let the front guest in, clean, build) and may play one card.
// After the last player of a round the bell strikes: stays tick down and departing guests pay.
// A die each decides who begins, then everybody takes turns in the same order.
// Eight bells, the most gold wins. Pure rules; the view lives in client/public/donnerbalken.

import type { Rng } from '../stadtgold/rng';

export const ROUNDS = 8;
export const ROW = 6;
export const HOUSES = 4;
export const HAND = 3;
export const HAND_MAX = 5;
export const MAX_PLAYERS = 4;

/** name, bells the stay takes, gold paid. The index is the guest's id (the view draws them by it). */
export const GUESTS: readonly (readonly [string, number, number])[] = [
  ['Ritter', 3, 8], ['König', 2, 12], ['Hofnarr', 1, 3], ['Zecher', 2, 7], ['Händlerin', 2, 6], ['Söldner', 2, 5], ['Alchemist', 1, 7], ['Mönch', 1, 3],
  ['Bardin', 2, 5], ['Schmied', 3, 9], ['Kräuterfrau', 2, 5], ['Bäcker', 1, 4], ['Diebin', 2, 4], ['Magier', 2, 6], ['Jägerin', 1, 3], ['Zöllner', 2, 6], ['Wirtin', 2, 6], ['Pilger', 1, 2],
];

/** action cards, one of each in the pack; the index is the card's id */
export const CARDS = [
  'Dietrich', 'Holzwurm', 'Hofputz', 'Geheimgang', 'Freibier', 'Siegel', 'Bestechung', 'Baumeister', 'Überstunden', 'Gnadenfrist',
  'Schlüsselbund', 'Ausgleich', 'Aufgebot', 'Doppelbrief', 'Schutzbrief', 'Eilbote', 'Karren', 'Nachtwache', 'Kronengeld', 'Regenguss',
] as const;

export const UPGRADES = ['Rüsthaus', 'Brunnen', 'Prunksitz', 'Eilgang'] as const;
const ROMAN = ['I', 'II', 'III', 'IV'];
const KING = 1;
const ZECHER = 3;
const GEHEIMGANG = 3;

export interface Guest {
  id: number;
  /** bells left */
  t: number;
  v: number;
  /** round the guest came in */
  arrival: number;
}

export interface House {
  g: Guest | null;
  /** 0 clean, 1 used, 2 locked */
  d: number;
  u: boolean;
  /** Holzwurm: closed until the end of its owner's next turn */
  block: boolean;
  /** Schutzbrief: stays clean after this departure */
  protected15: boolean;
}

export interface Seat {
  id: string;
  name: string;
  color: string;
  isBot?: boolean;
}

export interface Player extends Seat {
  cash: number;
  h: House[];
  hand: number[];
}

export type Event =
  | { type: 'admit'; seat: number; house: number; j: number; guest: number; card: boolean }
  /** the throw for who begins, once, when the match opens */
  | { type: 'dice' }
  /** target, house and gold say whom a card hits: Holzwurm shuts a rival's house, the thief takes their gold */
  | { type: 'card'; seat: number; card: number; target?: number; house?: number; gold?: number }
  | { type: 'pay'; seat: number; house: number; guest: Guest }
  | { type: 'draw'; seat: number; card: number }
  | { type: 'mix'; deck: 0 | 1 }
  | { type: 'round'; round: number };

export interface State {
  seq: number;
  phase: 'play' | 'gameOver';
  round: number;
  current: number;
  /** who threw highest and begins every round */
  first: number;
  /** what each player threw to decide that */
  dice: number[];
  turnsDone: number;
  ap: number;
  played: boolean;
  players: Player[];
  /** the guests waiting at each player's gate, front first */
  rows: number[][];
  guestStock: number[];
  guestUsed: number[];
  pack: number[];
  cardUsed: number[];
  cycles: [number, number];
  /** what the last action did, for the animations */
  events: Event[];
  /** the chronicle, one entry per round, the current round last */
  log: { round: number; entries: string[] }[];
}

export type Action =
  | { seq: number; type: 'admit'; house: number }
  | { seq: number; type: 'card'; card: number; house?: number; target?: number; j?: number }
  | { seq: number; type: 'wash'; house: number; hired: boolean }
  | { seq: number; type: 'build'; house: number }
  | { seq: number; type: 'bell' };

export type View = Pick<State, 'seq' | 'phase' | 'round' | 'current' | 'first' | 'dice' | 'ap' | 'played' | 'rows' | 'guestUsed' | 'cardUsed' | 'cycles' | 'log' | 'events'> & {
  /** my seat, -1 for a spectator */
  me: number;
  players: (Omit<Player, 'hand'> & { cards: number })[];
  hand: number[];
  /** my own row */
  q: number[];
  /** cards left in the guest stock and in the action pack */
  stock: [number, number];
};

const emptyHouse = (): House => ({ g: null, d: 0, u: false, block: false, protected15: false });

/** one die each; who ties for the highest throws again, so the highest stands alone */
function rollForStart(n: number, rng: Rng): number[] {
  const dice = Array.from({ length: n }, () => rng.int(1, 6));
  for (;;) {
    const top = Math.max(...dice);
    const tied = dice.flatMap((d, i) => (d === top ? [i] : []));
    if (tied.length === 1) return dice;
    for (const i of tied) dice[i] = rng.int(1, 6);
  }
}

export function createGame(seats: Seat[], rng: Rng): State {
  if (seats.length < 2 || seats.length > MAX_PLAYERS) throw new Error('2 bis 4 Spieler.');
  let pack = rng.shuffle(CARDS.map((_, i) => i));
  const players: Player[] = seats.map((s) => {
    // bots play without cards, as the three courts of the tavern always did
    const hand = s.isBot ? [] : pack.slice(0, HAND);
    if (!s.isBot) pack = pack.slice(HAND);
    return { ...s, cash: 5, h: Array.from({ length: HOUSES }, emptyHouse), hand };
  });
  // every row takes six out of the pile, so a bigger table needs a bigger pile
  const copies = Math.max(2, seats.length);
  const guestStock = rng.shuffle(Array.from({ length: GUESTS.length * copies }, (_, i) => i % GUESTS.length));
  const rows = players.map(() => {
    const q: number[] = [];
    while (q.length < ROW) {
      const at = guestStock.findIndex((id) => !q.includes(id) && (q.length > 0 || id !== KING));
      q.push(...guestStock.splice(at < 0 ? 0 : at, 1));
    }
    return q;
  });
  const dice = rollForStart(seats.length, rng);
  const first = dice.indexOf(Math.max(...dice));
  return {
    seq: 1,
    phase: 'play',
    round: 1,
    current: first,
    first,
    dice,
    turnsDone: 0,
    ap: 2,
    played: false,
    players,
    rows,
    guestStock,
    guestUsed: [],
    pack,
    cardUsed: [],
    cycles: [0, 0],
    events: [{ type: 'dice' }, { type: 'round', round: 1 }],
    log: [{ round: 1, entries: [] }],
  };
}

// ---------- reading the table ----------

const note = (s: State, text: string) => s.log[s.log.length - 1]!.entries.push(text);

/** may this guest move into that house? The King wants free houses on both sides. */
export function canAdmit(p: Player, house: number, guest: number): boolean {
  const h = p.h[house];
  if (!h || h.g || h.block || h.d >= 2) return false;
  return p.h.every((o, k) => Math.abs(house - k) !== 1 || !o.g || (guest !== KING && o.g.id !== KING));
}

/** what the guest at row place j would pay in that house, and for how long */
export function bid(s: State, seat: number, house: number, j: number, rng?: Rng): Guest {
  const p = s.players[seat]!;
  const h = p.h[house]!;
  const id = s.rows[seat]![j]!;
  let [, t, v] = GUESTS[id]!;
  const beside = (k: number) => Math.abs(house - k) === 1;
  if (id === ZECHER && rng) t = rng.int(1, 3);
  if (id === 4 && j === 0) v += 3;
  if (id === 8) v += 2 * p.h.filter((o, k) => o.g && beside(k)).length;
  if (id === 9 && h.u) t = 1;
  if (id === 14 && (house === 0 || house === HOUSES - 1)) v += 4;
  if (id === 15) v += s.players.filter((o) => o !== p).reduce((sum, o) => sum + o.h.filter((x) => !x.g && !x.block && x.d < 2).length, 0);
  if (id === 16) v += 2 * p.h.filter((x) => x.d > 0).length;
  if (id === 17 && !h.d) v += 3;
  if (s.round === 2 && (id === 0 || id === 5)) v += 3;
  if (s.round === 4 && id === ZECHER) v *= 2;
  if (s.round === 5 && j === 0) v += 3;
  if (s.round === 6 && id === KING) v += 5;
  if (h.u && house === 2) v += 3;
  if (h.u && house === 0 && id === 0) t = 1;
  t = Math.max(1, t - Number(h.u && house === 3) - Number(s.round === 7));
  return { id, t, v, arrival: s.round };
}

const richestRival = (s: State, seat: number): Player => s.players.filter((_, i) => i !== seat).sort((a, b) => b.cash - a.cash)[0]!;

/** whether playing this card would do anything right now */
export function cardUsable(s: State, seat: number, card: number): boolean {
  const p = s.players[seat]!;
  switch (card) {
    case 0:
    case 5:
    case 9:
    case 12:
      return p.h.some((h) => h.g);
    case 1:
      return s.players.some((o, i) => i !== seat && o.h.some((h) => !h.g && !h.block && h.d < 2));
    case 2:
      return p.h.some((h) => h.d);
    case 3:
      return s.rows[seat]!.some((id) => p.h.some((_, i) => canAdmit(p, i, id)));
    case 6:
      return richestRival(s, seat).cash > 0;
    case 7:
      return p.h.some((h) => !h.g && !h.u);
    case 4:
    case 8:
      return true;
    case 10:
      return p.h.some((h) => !h.g && h.d === 2);
    case 11:
      return richestRival(s, seat).cash > p.cash;
    case 13:
      return p.hand.length <= HAND_MAX - 1;
    case 14:
      return p.h.some((h) => h.g && !h.protected15);
    case 15:
      return p.cash >= 3;
    case 16:
      return s.rows[seat]!.length > 1;
    case 17:
      return p.h.some((h) => h.g && h.g.t > 1);
    case 18:
      return p.h.some((h) => h.u);
    case 19:
      return s.players.some((o) => o.h.some((h) => h.d));
    default:
      return false;
  }
}

// ---------- moving pieces (all on a private copy of the state) ----------

function recycle(s: State, deck: 0 | 1, rng: Rng) {
  const stock = deck ? s.pack : s.guestStock;
  const used = deck ? s.cardUsed : s.guestUsed;
  if (stock.length || !used.length) return;
  stock.push(...rng.shuffle(used.splice(0)));
  s.cycles[deck]++;
  s.events.push({ type: 'mix', deck });
  note(s, `${deck ? 'Aktionskarten' : 'Gäste'} neu gemischt.`);
}

function draw(s: State, seat: number, rng: Rng) {
  const p = s.players[seat]!;
  if (p.isBot || p.hand.length >= HAND_MAX) return;
  recycle(s, 1, rng);
  const card = s.pack.pop();
  if (card === undefined) return;
  p.hand.push(card);
  s.events.push({ type: 'draw', seat, card });
}

function refill(s: State, seat: number, rng: Rng) {
  const q = s.rows[seat]!;
  while (q.length < ROW) {
    recycle(s, 0, rng);
    if (!s.guestStock.length) break;
    const at = s.guestStock.findIndex((id) => !q.includes(id));
    q.push(...s.guestStock.splice(at < 0 ? 0 : at, 1));
  }
}

function take(s: State, from: Player, to: Player, most: number) {
  const gold = Math.min(most, from.cash);
  from.cash -= gold;
  to.cash += gold;
  note(s, `${to.name} · ${gold} Gold von ${from.name}`);
}

function moveIn(s: State, seat: number, house: number, j: number, rng: Rng, byCard: boolean) {
  const p = s.players[seat]!;
  s.events.push({ type: 'admit', seat, house, j, guest: s.rows[seat]![j]!, card: byCard });
  const g = bid(s, seat, house, j, rng);
  s.rows[seat]!.splice(j, 1);
  const h = p.h[house]!;
  h.g = g;
  note(s, `${p.name} · ${GUESTS[g.id]![0]} in Haus ${ROMAN[house]} (${g.t} ${g.t === 1 ? 'Glocke' : 'Glocken'}, ${g.v} Gold)`);
  if (g.id === 5) take(s, richestRival(s, seat), p, 2);
  if (g.id === 11) for (const o of p.h) if (o !== h && o.g) o.g.v++;
  if (g.id === 12) for (const o of s.players) if (o !== p) take(s, o, p, 2);
  if (g.id === 13) p.h.forEach((o, k) => o.g && Math.abs(k - house) === 1 && (o.g.t = Math.max(1, o.g.t - 1)));
  if (g.id === 2) draw(s, seat, rng);
}

function pay(s: State, seat: number, house: number) {
  const p = s.players[seat]!;
  const h = p.h[house]!;
  const g = h.g!;
  s.events.push({ type: 'pay', seat, house, guest: { ...g } });
  s.guestUsed.push(g.id);
  p.cash += g.v;
  h.d = h.protected15 || g.id === 7 || (house === 1 && h.u) ? 0 : g.id === 17 ? h.d : g.id === 6 ? 2 : Math.min(2, h.d + 1);
  h.protected15 = false;
  if (g.id === 10) p.h.forEach((o, k) => Math.abs(k - house) === 1 && (o.d = 0));
  h.g = null;
  note(s, `${p.name} · ${GUESTS[g.id]![0]} zahlt ${g.v} Gold`);
  if (h.d === 2) note(s, `${p.name} · Haus ${ROMAN[house]} gesperrt.`);
}

/** end of the current player's turn; after the last one of the round the bell strikes */
function ringBell(s: State, rng: Rng) {
  const ended = s.current;
  for (const h of s.players[ended]!.h) h.block = false;
  s.turnsDone++;
  if (s.turnsDone < s.players.length) {
    s.current = (s.current + 1) % s.players.length;
  } else {
    for (let k = 0; k < s.players.length; k++) {
      const seat = (s.first + k) % s.players.length;
      s.players[seat]!.h.forEach((h, i) => h.g && --h.g.t === 0 && pay(s, seat, i));
    }
    if (s.round === ROUNDS) {
      s.phase = 'gameOver';
      s.ap = 0;
      return;
    }
    s.round++;
    s.current = s.first;
    s.turnsDone = 0;
    s.log.push({ round: s.round, entries: [] });
    s.events.push({ type: 'round', round: s.round });
    // Wolkenbruch: the empty houses are washed
    if (s.round === 3) for (const p of s.players) for (const h of p.h) if (!h.g) h.d = 0;
  }
  s.ap = 2;
  s.played = false;
  refill(s, ended, rng);
  while (!s.players[s.current]!.isBot && s.players[s.current]!.hand.length < HAND) {
    const before = s.players[s.current]!.hand.length;
    draw(s, s.current, rng);
    if (s.players[s.current]!.hand.length === before) break;
  }
}

function playCard(s: State, seat: number, a: Extract<Action, { type: 'card' }>, rng: Rng): boolean {
  const p = s.players[seat]!;
  const card = a.card;
  if (s.played || !p.hand.includes(card) || !cardUsable(s, seat, card)) return false;
  const h = a.house === undefined ? undefined : p.h[a.house];
  // the card needs the right kind of target
  if ((card === 0 || card === 5 || card === 9) && !h?.g) return false;
  if (card === 7 && (!h || h.g || h.u)) return false;
  if (card === 10 && (!h || h.g || h.d !== 2)) return false;
  if (card === 14 && (!h?.g || h.protected15)) return false;
  if (card === GEHEIMGANG && (!h || !Number.isInteger(a.j) || s.rows[seat]![a.j!] === undefined || !canAdmit(p, a.house!, s.rows[seat]![a.j!]!))) return false;
  let shut: House | undefined;
  if (card === 1) {
    const rival = a.target === undefined || a.target === seat ? undefined : s.players[a.target];
    shut = rival?.h.find((x) => !x.g && !x.block && x.d < 2);
    if (!shut) return false;
  }

  p.hand.splice(p.hand.indexOf(card), 1);
  s.cardUsed.push(card);
  s.played = true;
  const victim = card === 1 ? a.target! : card === 6 ? s.players.indexOf(richestRival(s, seat)) : undefined;
  s.events.push({
    type: 'card',
    seat,
    card,
    ...(card === 1 && { target: victim, house: s.players[victim!]!.h.indexOf(shut!) }),
    ...(card === 6 && { target: victim, gold: Math.min(5, s.players[victim!]!.cash) }),
  });
  note(s, `${p.name} · Karte ${CARDS[card]}`);
  let gold = 0;

  switch (card) {
    case 0:
      h!.g!.t -= 2;
      if (h!.g!.t <= 0) pay(s, seat, a.house!);
      break;
    case 1:
      shut!.block = true;
      break;
    case 2:
      for (const x of p.h) x.d = 0;
      break;
    case 3:
      moveIn(s, seat, a.house!, a.j!, rng, true);
      break;
    case 4: {
      const q = s.rows[seat]!;
      s.guestUsed.push(...q.splice(0));
      refill(s, seat, rng);
      if (!q.includes(ZECHER)) {
        const pool = [s.guestStock, s.guestUsed].find((x) => x.includes(ZECHER));
        if (pool) {
          const at = pool.indexOf(ZECHER);
          pool[at] = q[0]!;
          q[0] = ZECHER;
        }
      }
      break;
    }
    case 5:
      h!.g!.v *= 2;
      break;
    case 6:
      take(s, richestRival(s, seat), p, 5);
      break;
    case 7:
      h!.u = true;
      break;
    case 8:
      s.ap++;
      break;
    case 9:
      pay(s, seat, a.house!);
      break;
    case 10:
      h!.u = true;
      h!.d = 0;
      break;
    case 11:
      gold = Math.min(7, Math.ceil((richestRival(s, seat).cash - p.cash) / 2));
      break;
    case 12:
      for (const x of p.h) if (x.g) x.g.v += 3;
      break;
    case 13:
      draw(s, seat, rng);
      draw(s, seat, rng);
      break;
    case 14:
      h!.protected15 = true;
      break;
    case 15:
      p.cash -= 3;
      s.ap += 2;
      break;
    case 16:
      s.rows[seat]!.unshift(s.rows[seat]!.pop()!);
      break;
    case 17:
      for (const x of p.h) if (x.g) x.g.t = Math.max(1, x.g.t - 1);
      break;
    case 18:
      gold = 3 * p.h.filter((x) => x.u).length;
      break;
    case 19:
      for (const o of s.players)
        for (const x of o.h)
          if (x.d) {
            x.d = 0;
            gold += 2;
          }
      break;
  }
  p.cash += gold;
  return true;
}

/** the new state, or null when the move is not allowed */
export function applyAction(state: State, playerId: string, a: Action, rng: Rng): State | null {
  if (state.phase === 'gameOver' || a.seq !== state.seq) return null;
  const seat = state.current;
  if (state.players[seat]!.id !== playerId) return null;
  const s: State = structuredClone(state);
  s.events = [];
  const p = s.players[seat]!;
  const house = 'house' in a && a.house !== undefined ? p.h[a.house] : undefined;

  switch (a.type) {
    case 'admit':
      if (!s.ap || s.rows[seat]![0] === undefined || !canAdmit(p, a.house, s.rows[seat]![0]!)) return null;
      s.ap--;
      moveIn(s, seat, a.house, 0, rng, false);
      break;
    case 'wash': {
      const price = a.hired ? 2 : 0;
      const actions = a.hired ? 1 : 2;
      if (!house || !house.d || house.g || p.cash < price || s.ap < actions) return null;
      house.d = 0;
      p.cash -= price;
      s.ap -= actions;
      note(s, `${p.name} · Haus ${ROMAN[a.house]} sauber (${a.hired ? 'Knecht' : 'selbst geputzt'})`);
      break;
    }
    case 'build':
      if (!house || !s.ap || house.g || house.u || p.cash < 4) return null;
      house.u = true;
      p.cash -= 4;
      s.ap--;
      note(s, `${p.name} · ${UPGRADES[a.house]} gebaut`);
      break;
    case 'card':
      if (!playCard(s, seat, a, rng)) return null;
      break;
    case 'bell':
      ringBell(s, rng);
      break;
    default:
      return null;
  }
  s.seq++;
  return s;
}

/** what a bot (or the stand-in for somebody who left) does next: let guests in, unlock, ring */
export function botAction(s: State): Action | null {
  if (s.phase === 'gameOver') return null;
  const seat = s.current;
  const p = s.players[seat]!;
  const front = s.rows[seat]![0];
  if (s.ap > 0 && front !== undefined) {
    // every other court likes quick coin more than patient money
    const patience = seat % 2 ? 0.55 : 0.22;
    let best = -1;
    let score = 0;
    p.h.forEach((_, i) => {
      if (!canAdmit(p, i, front)) return;
      const g = bid(s, seat, i, 0);
      let value = (g.v + (g.id === 5 ? 2 : 0)) / (1 + (g.t - 1) * patience) - (g.id === KING && (i === 1 || i === 2) ? 2 : 0);
      if (g.t > ROUNDS + 1 - s.round && g.id !== ZECHER) value = 0;
      if (value > score) {
        best = i;
        score = value;
      }
    });
    if (best >= 0) return { seq: s.seq, type: 'admit', house: best };
    const locked = p.h.findIndex((h) => !h.g && h.d === 2);
    if (locked >= 0 && s.round < ROUNDS) {
      if (p.cash >= 2) return { seq: s.seq, type: 'wash', house: locked, hired: true };
      if (s.ap >= 2) return { seq: s.seq, type: 'wash', house: locked, hired: false };
    }
  }
  return { seq: s.seq, type: 'bell' };
}

/** the table as one player may see it: other hands and the order of the piles stay hidden */
export function viewFor(s: State, playerId: string): View {
  const me = s.players.findIndex((p) => p.id === playerId);
  return {
    seq: s.seq,
    phase: s.phase,
    round: s.round,
    current: s.current,
    first: s.first,
    dice: s.dice,
    ap: s.ap,
    played: s.played,
    rows: s.rows,
    q: s.rows[me < 0 ? s.current : me]!,
    guestUsed: s.guestUsed,
    cardUsed: s.cardUsed,
    cycles: s.cycles,
    log: s.log,
    events: s.events.map((e) => (e.type === 'draw' && e.seat !== me ? { ...e, card: -1 } : e)),
    me,
    players: s.players.map(({ hand, ...p }) => ({ ...p, cards: hand.length })),
    hand: me < 0 ? [] : s.players[me]!.hand,
    stock: [s.guestStock.length, s.pack.length],
  };
}
