// Orakel — original trick-taking game in a star tower. Pure rules engine (the host keeps the state;
// hands are secret: viewFor / eventsFor give each player only what they may see).
//
// Rules
// - 3–6 players. 60 cards: 1–13 in four suits (Wald, Stern, Feuer, Sonne), 4 Orakel (always win),
//   4 Narren (always lose).
// - Round r deals r cards to everyone; a game has 60 / players rounds, in a room 10 (OR_ROUNDS).
// - The next card of the deck is turned up for trump: a suit is trump; a Narr means no trump; an
//   Orakel lets the dealer pick a suit. When every card is dealt (round 60 / players): no trump.
// - Bids, one after another from the dealer's left, the dealer last: how many tricks you will take.
//   Together the bids must reach at least the number of cards dealt: the dealer, bidding last, has
//   to bid at least the tricks still missing (exactly equal is allowed).
// - Round 1 is played blind: nobody sees a card of their hand until it is played.
// - Tricks: the player left of the dealer leads, then whoever took the last trick. You must follow
//   the led suit if you can; an Orakel or a Narr may always be played. The first card that is not a
//   Narr sets the led suit; if that is an Orakel, anything may follow.
// - The first Orakel takes the trick, else the highest trump, else the highest card of the led suit;
//   only Narren: the first Narr.
// - Scoring: exactly your bid: 20 + 10 per trick; otherwise −10 per trick you are off.
// - In a room every second round stands under a sky sign that changes one rule (Sky).

import type { Rng } from '../stadtgold/rng';

export const OR_MIN_PLAYERS = 3;
export const OR_MAX_PLAYERS = 6;
export const SUITS = ['wald', 'stern', 'feuer', 'sonne'] as const;
export type Suit = (typeof SUITS)[number];
export const SUIT_NAMES: Record<Suit, string> = { wald: 'Wald', stern: 'Stern', feuer: 'Feuer', sonne: 'Sonne' };
/** rank of a Narr / an Orakel (suits are 1..13) */
export const NARR = 0;
export const ORAKEL = 14;
export const DECK_SIZE = 60;

export interface Card {
  /** 0..59, unique */
  id: number;
  /** null for Orakel and Narr */
  suit: Suit | null;
  /** 1..13, NARR or ORAKEL */
  rank: number;
}

export const isOrakel = (c: Card) => c.rank === ORAKEL;
export const isNarr = (c: Card) => c.rank === NARR;

/** The 60 cards in a fixed order (ids are stable, the views refer to them). */
export function makeDeck(): Card[] {
  const d: Card[] = [];
  for (const suit of SUITS) for (let rank = 1; rank <= 13; rank++) d.push({ id: d.length, suit, rank });
  for (let i = 0; i < 4; i++) d.push({ id: d.length, suit: null, rank: ORAKEL });
  for (let i = 0; i < 4; i++) d.push({ id: d.length, suit: null, rank: NARR });
  return d;
}
const DECK = makeDeck();
export const cardById = (id: number): Card => DECK[id]!;

export const roundsFor = (players: number) => Math.floor(DECK_SIZE / players);
/** rounds of a game in a room: long enough to turn it around, short enough for one evening's table */
export const OR_ROUNDS = 10;

/** rounds played blind: hands stay face down until a card is played */
export const isBlind = (round: number) => round === 1;
/** the card id a blind player sends to play their (unseen) card */
export const BLIND_CARD = -1;

/** How long the table animates events (ms), shared so the host's bots wait for it. */
export const OR_ANIM = {
  /** the table is empty for a moment, then the cards go round one by one */
  dealBase: 300,
  dealGap: 120,
  dealFly: 920,
  /** a late round deals faster, so that dealing never takes longer than this */
  dealMax: 4200,
  trump: 900,
  bid: 320,
  play: 680,
  /** an Orakel hangs over the table before it comes down */
  oracle: 1150,
  /** a Narr ducks away first */
  fool: 760,
  trick: 1350,
  scored: 4200,
  /** the sign over a round shows itself before the cards are dealt */
  sky: 3900,
  /** everyone draws a card, the highest one begins, and the cards are mixed again */
  opening: 7100,
};

export interface RoundResult {
  bid: number;
  tricks: number;
  delta: number;
}

/** A sky sign that changes one round (only in games started with `skies`):
 *  doppelmond: all points count twice; sonnenwende: the lowest card takes the trick;
 *  wandelstern: trump moves on after every trick; sternschnuppe: the last trick is worth 20 points. */
export const SKIES = ['doppelmond', 'sonnenwende', 'wandelstern', 'sternschnuppe'] as const;
export type Sky = (typeof SKIES)[number];
export const SHOOTING_STAR = 20;

export interface GameOptions {
  /** fewer rounds than the deck allows */
  rounds?: number;
  /** every second round stands under a sky sign */
  skies?: boolean;
}

export interface Player {
  id: string;
  name: string;
  /** sky sign (seat symbol) */
  sign: string;
  hand: Card[];
  /** null until bid this round */
  bid: number | null;
  tricks: number;
  score: number;
  /** one entry per finished round */
  history: RoundResult[];
}

export interface Play {
  player: string;
  card: Card;
}

/** trump: the dealer picks a suit (an Orakel was turned up); bid; play; gameOver */
export type Phase = 'trump' | 'bid' | 'play' | 'gameOver';

export interface State {
  players: Player[];
  phase: Phase;
  /** 1-based */
  round: number;
  rounds: number;
  dealer: number;
  /** whose action is due */
  current: number;
  /** the turned-up card (null in the last round) */
  trumpCard: Card | null;
  trump: Suit | null;
  /** cards of the running trick, in play order */
  trick: Play[];
  /** the last finished trick and who took it (for the table to show) */
  lastTrick: { winner: string; plays: Play[] } | null;
  /** tricks played this round */
  trickNo: number;
  /** undealt cards (secret) */
  deck: Card[];
  winners: string[];
  /** bumps with every accepted action */
  seq: number;
  skies?: boolean;
  /** the sign over this round */
  sky?: Sky | null;
  lastSky?: Sky;
}

export type Action = { type: 'bid'; seq: number; bid: number } | { type: 'trump'; seq: number; suit: Suit } | { type: 'play'; seq: number; card: number };

export type GameEvent =
  | { type: 'started'; players: string[] }
  /** `hand` only in the viewer's own copy (eventsFor) */
  | { type: 'dealt'; round: number; dealer: string; players: number; count: number; trumpCard: Card | null; trump: Suit | null; sky?: Sky | null; hand?: Card[] }
  | { type: 'trumpChosen'; player: string; suit: Suit }
  | { type: 'trumpMoved'; suit: Suit }
  | { type: 'bid'; player: string; bid: number }
  | { type: 'played'; player: string; card: Card }
  | { type: 'trickWon'; player: string; plays: Play[]; trickNo: number }
  | { type: 'scored'; round: number; results: ({ player: string; score: number } & RoundResult)[] }
  | { type: 'gameOver'; winners: string[] };

export type Result = { state: State; events: GameEvent[] } | { error: 'NOT_YOUR_TURN' | 'ILLEGAL' | 'STALE'; message: string };

export function isError(r: Result): r is Extract<Result, { error: string }> {
  return 'error' in r;
}

/** ms between two cards when `cards` are dealt in all */
export const dealGap = (cards: number) => Math.min(OR_ANIM.dealGap, OR_ANIM.dealMax / Math.max(1, cards));
/** until the last card lies in its hand */
export const dealTime = (cards: number) => OR_ANIM.dealBase + (cards - 1) * dealGap(cards) + OR_ANIM.dealFly;

export function animTime(events: GameEvent[]): number {
  let t = 0;
  for (const e of events) {
    if (e.type === 'dealt') t += dealTime(e.players * e.count) + (e.trumpCard ? OR_ANIM.trump : 0) + (e.sky ? OR_ANIM.sky : 0);
    else if (e.type === 'trumpChosen' || e.type === 'trumpMoved') t += OR_ANIM.trump;
    else if (e.type === 'bid') t += OR_ANIM.bid;
    else if (e.type === 'played') t += e.card.rank === ORAKEL ? OR_ANIM.oracle : e.card.rank === NARR ? OR_ANIM.fool : OR_ANIM.play;
    else if (e.type === 'trickWon') t += OR_ANIM.trick;
    else if (e.type === 'scored') t += OR_ANIM.scored;
    else if (e.type === 'started') t += OR_ANIM.opening;
  }
  return t;
}

// ---------- setup ----------

export function createGame(seats: { id: string; name: string; sign: string }[], rng: Rng, opts: GameOptions = {}): { state: State; events: GameEvent[] } {
  const n = seats.length;
  const base: State = {
    players: seats.map((s) => ({ id: s.id, name: s.name, sign: s.sign, hand: [], bid: null, tricks: 0, score: 0, history: [] })),
    phase: 'bid',
    round: 0,
    rounds: Math.min(roundsFor(n), opts.rounds ?? DECK_SIZE),
    skies: !!opts.skies,
    sky: null,
    // dealRound moves the dealer on: start one before a random seat
    dealer: (rng.int(0, n - 1) + n - 1) % n,
    current: 0,
    trumpCard: null,
    trump: null,
    trick: [],
    lastTrick: null,
    trickNo: 0,
    deck: [],
    winners: [],
    seq: 0,
  };
  const events: GameEvent[] = [{ type: 'started', players: seats.map((s) => s.id) }];
  return { state: dealRound(base, rng, events), events };
}

const left = (s: State, i: number) => (i + 1) % s.players.length;

/** Next round: the dealer moves on, cards are dealt, trump is turned up. */
function dealRound(prev: State, rng: Rng, events: GameEvent[]): State {
  const s: State = { ...prev, round: prev.round + 1, dealer: left(prev, prev.dealer), trick: [], lastTrick: null, trickNo: 0 };
  const deck = rng.shuffle(DECK);
  const count = s.round;
  s.players = s.players.map((p, i) => ({ ...p, hand: sortHand(deck.slice(i * count, (i + 1) * count)), bid: null, tricks: 0 }));
  s.deck = deck.slice(s.players.length * count);
  s.trumpCard = s.deck.length ? s.deck[0]! : null;
  s.trump = s.trumpCard && s.trumpCard.suit ? s.trumpCard.suit : null;
  // without a trump there is nothing that could wander
  const others = SKIES.filter((k) => k !== s.lastSky && (k !== 'wandelstern' || s.trump || (s.trumpCard && isOrakel(s.trumpCard))));
  s.sky = s.skies && s.round % 2 === 0 ? others[rng.int(0, others.length - 1)]! : null;
  if (s.sky) s.lastSky = s.sky;
  if (s.trumpCard && isOrakel(s.trumpCard)) {
    s.phase = 'trump';
    s.current = s.dealer;
  } else {
    s.phase = 'bid';
    s.current = left(s, s.dealer);
  }
  events.push({ type: 'dealt', round: s.round, dealer: s.players[s.dealer]!.id, players: s.players.length, count, trumpCard: s.trumpCard, trump: s.trump, sky: s.sky });
  return s;
}

/** Hand order: suits in SUITS order, low to high, then Narren, Orakel last. */
export function sortHand(cards: Card[]): Card[] {
  const key = (c: Card) => (c.suit ? SUITS.indexOf(c.suit) * 20 + c.rank : c.rank === NARR ? 90 : 95);
  return [...cards].sort((a, b) => key(a) - key(b) || a.id - b.id);
}

// ---------- rules ----------

/** The suit that must be followed in this trick (null: none yet, or an Orakel led the way). */
export function ledSuit(trick: Play[]): Suit | null {
  for (const p of trick) {
    if (isNarr(p.card)) continue;
    return p.card.suit; // null for an Orakel
  }
  return null;
}

export function canPlay(hand: Card[], trick: Play[], card: Card): boolean {
  if (!hand.some((c) => c.id === card.id)) return false;
  if (card.suit === null) return true;
  const led = ledSuit(trick);
  if (!led || card.suit === led) return true;
  return !hand.some((c) => c.suit === led);
}

/** Index (into `trick`) of the card that takes it. */
export function trickWinner(trick: Play[], trump: Suit | null, lowest = false): number {
  const orakel = trick.findIndex((p) => isOrakel(p.card));
  if (orakel >= 0) return orakel;
  const best = (suit: Suit) => {
    let at = -1;
    trick.forEach((p, i) => {
      if (p.card.suit === suit && (at < 0 || (lowest ? p.card.rank < trick[at]!.card.rank : p.card.rank > trick[at]!.card.rank))) at = i;
    });
    return at;
  };
  if (trump) {
    const t = best(trump);
    if (t >= 0) return t;
  }
  const led = ledSuit(trick);
  if (led) {
    const l = best(led);
    if (l >= 0) return l;
  }
  return 0; // only Narren
}

/** The lowest bid the current player may make: 0, except for the dealer (last bidder), who must
 *  bring the bids up to at least the round's card count. */
export function minBid(s: State): number {
  if (s.phase !== 'bid' || s.current !== s.dealer) return 0;
  const sum = s.players.reduce((a, p) => a + (p.bid ?? 0), 0);
  return Math.max(0, s.round - sum);
}

export function scoreFor(bid: number, tricks: number): number {
  return bid === tricks ? 20 + 10 * tricks : -10 * Math.abs(bid - tricks);
}

export function applyAction(prev: State, playerId: string, a: Action, rng: Rng): Result {
  if (prev.phase === 'gameOver') return { error: 'ILLEGAL', message: 'Das Spiel ist vorbei.' };
  const me = prev.players[prev.current]!;
  if (me.id !== playerId) return { error: 'NOT_YOUR_TURN', message: 'Du bist nicht dran.' };
  if (a.seq !== prev.seq) return { error: 'STALE', message: 'Veraltete Aktion.' };
  const events: GameEvent[] = [];
  let s: State = { ...prev, seq: prev.seq + 1 };

  if (a.type === 'trump') {
    if (s.phase !== 'trump') return { error: 'ILLEGAL', message: 'Jetzt wird kein Trumpf gewählt.' };
    if (!SUITS.includes(a.suit)) return { error: 'ILLEGAL', message: 'Unbekannte Farbe.' };
    s.trump = a.suit;
    s.phase = 'bid';
    s.current = left(s, s.dealer);
    events.push({ type: 'trumpChosen', player: me.id, suit: a.suit });
    return { state: s, events };
  }

  if (a.type === 'bid') {
    if (s.phase !== 'bid') return { error: 'ILLEGAL', message: 'Jetzt wird nicht angesagt.' };
    if (!Number.isInteger(a.bid) || a.bid < 0 || a.bid > s.round) return { error: 'ILLEGAL', message: 'Ungültige Ansage.' };
    const min = minBid(prev);
    if (a.bid < min) return { error: 'ILLEGAL', message: `Es fehlen noch ${min} Stich${min === 1 ? '' : 'e'}: sag mindestens ${min} an.` };
    s.players = s.players.map((p, i) => (i === s.current ? { ...p, bid: a.bid } : p));
    events.push({ type: 'bid', player: me.id, bid: a.bid });
    if (s.current === s.dealer) {
      s.phase = 'play';
      s.current = left(s, s.dealer);
    } else s.current = left(s, s.current);
    return { state: s, events };
  }

  if (a.type === 'play') {
    if (s.phase !== 'play') return { error: 'ILLEGAL', message: 'Jetzt wird nicht gespielt.' };
    const card = a.card === BLIND_CARD && isBlind(s.round) ? me.hand.find((c) => canPlay(me.hand, s.trick, c)) : me.hand.find((c) => c.id === a.card);
    if (!card || !canPlay(me.hand, s.trick, card)) return { error: 'ILLEGAL', message: 'Du musst die ausgespielte Farbe bedienen.' };
    s.players = s.players.map((p, i) => (i === s.current ? { ...p, hand: p.hand.filter((c) => c.id !== card.id) } : p));
    s.trick = [...s.trick, { player: me.id, card }];
    events.push({ type: 'played', player: me.id, card });
    if (s.trick.length < s.players.length) {
      s.current = left(s, s.current);
      return { state: s, events };
    }
    // the trick is complete
    const w = s.trick[trickWinner(s.trick, s.trump, s.sky === 'sonnenwende')]!.player;
    const wi = s.players.findIndex((p) => p.id === w);
    s.trickNo += 1;
    events.push({ type: 'trickWon', player: w, plays: s.trick, trickNo: s.trickNo });
    s.players = s.players.map((p, i) => (i === wi ? { ...p, tricks: p.tricks + 1 } : p));
    s.lastTrick = { winner: w, plays: s.trick };
    s.trick = [];
    s.current = wi;
    if (s.trickNo < s.round) {
      if (s.sky === 'wandelstern' && s.trump) {
        s.trump = SUITS[(SUITS.indexOf(s.trump) + 1) % SUITS.length]!;
        events.push({ type: 'trumpMoved', suit: s.trump });
      }
      return { state: s, events };
    }
    // the round is over: score it
    const results = s.players.map((p) => {
      const delta = scoreFor(p.bid ?? 0, p.tricks) * (s.sky === 'doppelmond' ? 2 : 1) + (s.sky === 'sternschnuppe' && p.id === w ? SHOOTING_STAR : 0);
      return { player: p.id, bid: p.bid ?? 0, tricks: p.tricks, delta, score: p.score + delta };
    });
    s.players = s.players.map((p, i) => ({ ...p, score: results[i]!.score, history: [...p.history, { bid: results[i]!.bid, tricks: results[i]!.tricks, delta: results[i]!.delta }] }));
    events.push({ type: 'scored', round: s.round, results });
    if (s.round >= s.rounds) {
      const top = Math.max(...s.players.map((p) => p.score));
      s.winners = s.players.filter((p) => p.score === top).map((p) => p.id);
      s.phase = 'gameOver';
      events.push({ type: 'gameOver', winners: s.winners });
      return { state: s, events };
    }
    s = dealRound(s, rng, events);
    return { state: s, events };
  }
  return { error: 'ILLEGAL', message: 'Unbekannte Aktion.' };
}

// ---------- views ----------

export interface ViewPlayer {
  id: string;
  name: string;
  sign: string;
  count: number;
  bid: number | null;
  tricks: number;
  score: number;
  history: RoundResult[];
}

/** What one player may see. */
export interface View {
  phase: Phase;
  round: number;
  rounds: number;
  dealer: number;
  current: number;
  players: ViewPlayer[];
  /** the viewer's own hand ([] for a non-player, and in a blind round) */
  hand: Card[];
  /** a blind round: the hand is face down (`hidden` cards); play one with BLIND_CARD */
  blind: boolean;
  hidden: number;
  /** ids of the hand's cards the viewer may play now (empty unless it is their turn to play);
   *  [BLIND_CARD] in a blind round */
  playable: number[];
  /** the lowest bid the viewer may make now (the dealer must bring the bids up to the round) */
  minBid: number;
  trumpCard: Card | null;
  trump: Suit | null;
  trick: Play[];
  lastTrick: State['lastTrick'];
  trickNo: number;
  winners: string[];
  seq: number;
  sky: Sky | null;
}

export function viewFor(s: State, viewerId: string | null): View {
  const mine = s.players.find((p) => p.id === viewerId);
  const myTurn = !!mine && s.players[s.current] === mine;
  const blind = isBlind(s.round) && s.phase !== 'gameOver';
  return {
    phase: s.phase,
    round: s.round,
    rounds: s.rounds,
    dealer: s.dealer,
    current: s.current,
    players: s.players.map((p) => ({ id: p.id, name: p.name, sign: p.sign, count: p.hand.length, bid: p.bid, tricks: p.tricks, score: p.score, history: p.history })),
    hand: mine && !blind ? [...mine.hand] : [],
    blind,
    hidden: mine && blind ? mine.hand.length : 0,
    playable: myTurn && s.phase === 'play' ? (blind ? [BLIND_CARD] : mine!.hand.filter((c) => canPlay(mine!.hand, s.trick, c)).map((c) => c.id)) : [],
    minBid: myTurn ? minBid(s) : 0,
    trumpCard: s.trumpCard,
    trump: s.trump,
    trick: s.trick,
    lastTrick: s.lastTrick,
    trickNo: s.trickNo,
    winners: s.winners,
    seq: s.seq,
    sky: s.sky ?? null,
  };
}

/** Each player's copy of the events: their own new hand rides along with 'dealt'. */
export function eventsFor(events: GameEvent[], viewerId: string | null, s: State): GameEvent[] {
  const mine = s.players.find((p) => p.id === viewerId);
  // a 'dealt' always comes last in its action, so the state's hand is exactly what was dealt
  return events.map((e) => (e.type === 'dealt' && mine && e.round === s.round && !isBlind(e.round) ? { ...e, hand: [...mine.hand] } : e));
}

// ---------- bot ----------

/** Rough number of tricks a card is worth. */
function strength(c: Card, trump: Suit | null, players: number): number {
  if (isOrakel(c)) return 1;
  if (isNarr(c)) return 0;
  const crowd = 4 / players; // the more players, the less a high card holds
  if (c.suit === trump) return Math.min(1, c.rank >= 11 ? 0.9 : c.rank >= 7 ? 0.55 * crowd + 0.15 : 0.2 * crowd);
  if (c.rank === 13) return 0.75 * crowd;
  if (c.rank === 12) return 0.5 * crowd;
  if (c.rank === 11) return 0.3 * crowd;
  return 0;
}

export function botBid(s: State): number {
  const p = s.players[s.current]!;
  // blind: no peeking at the own hand; one card among n players rarely takes the trick
  const est = isBlind(s.round) ? s.round / s.players.length : p.hand.reduce((a, c) => a + strength(s.sky === 'sonnenwende' && c.suit ? { ...c, rank: 14 - c.rank } : c, s.trump, s.players.length), 0);
  const bid = Math.max(0, Math.min(s.round, Math.round(est)));
  return Math.max(bid, minBid(s));
}

export function botTrump(s: State): Suit {
  const p = s.players[s.current]!;
  let best: Suit = SUITS[0];
  let bestScore = -1;
  for (const suit of SUITS) {
    const sc = p.hand.filter((c) => c.suit === suit).reduce((a, c) => a + 1 + c.rank / 13, 0);
    if (sc > bestScore) {
      bestScore = sc;
      best = suit;
    }
  }
  return best;
}

/** Plays to make the bid: win cheaply while tricks are missing, dodge once the bid is reached. */
export function botPlay(s: State): number {
  const p = s.players[s.current]!;
  const legal = p.hand.filter((c) => canPlay(p.hand, s.trick, c));
  const low = s.sky === 'sonnenwende';
  const face = (c: Card): Card => (low && c.suit ? { ...c, rank: 14 - c.rank } : c);
  const wins = (c: Card) => s.trick.length === 0 ? strength(face(c), s.trump, s.players.length) >= 0.5 : trickWinner([...s.trick, { player: p.id, card: c }], s.trump, low) === s.trick.length;
  const power = (c: Card) => (isOrakel(c) ? 100 : isNarr(c) ? -1 : c.suit === s.trump ? 50 + face(c).rank : face(c).rank);
  const byPower = [...legal].sort((a, b) => power(a) - power(b));
  const want = (p.bid ?? 0) > p.tricks;
  if (want) {
    const winners = byPower.filter(wins);
    // last to play: the cheapest winner is enough; otherwise a solid one
    if (winners.length) return (s.trick.length === s.players.length - 1 ? winners[0]! : winners[winners.length - 1]!).id;
    return byPower[0]!.id; // cannot win: throw the weakest
  }
  const losers = byPower.filter((c) => !wins(c));
  if (losers.length) return losers[losers.length - 1]!.id; // the strongest card that still loses
  return byPower[0]!.id;
}

export function botAction(s: State): Action | null {
  if (s.phase === 'trump') return { type: 'trump', seq: s.seq, suit: botTrump(s) };
  if (s.phase === 'bid') return { type: 'bid', seq: s.seq, bid: botBid(s) };
  if (s.phase === 'play') return { type: 'play', seq: s.seq, card: isBlind(s.round) ? BLIND_CARD : botPlay(s) };
  return null;
}
