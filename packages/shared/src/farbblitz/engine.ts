// Farbblitz — original colour-matching card game (shed all your cards first). Pure rules engine:
// the host keeps the full State; every player only gets a View (their own hand, the others' counts).
//
// Rules
// - 108 cards: in each of 4 colours one 0, two each of 1–9, two Aussetzen (skip), two Richtungswechsel
//   (reverse), two +2; plus 4 Farbwahl (wild) and 4 Farbwahl +4. 7 cards each; the first open card is
//   always a number card.
// - Play a card of the open colour, or of the same number / symbol; wild cards always fit (the player
//   picks the new colour). Skip: the next player sits out. Reverse: the direction flips (with two
//   players it works like a skip). +2 / +4: the next player draws that many and loses the turn.
// - Stacking: a +2 may be answered with a +2 (any colour), a +4 with a +4; the total goes on until a
//   player draws it. That player then goes on with a normal turn (play a fitting card or draw one).
// - Drawing: you draw one card. If it fits it may be played at once or kept (pass); if not, the turn passes.
// - Last card: whoever plays down to one card must have called "Farbblitz!" (before or right after
//   playing); otherwise any other player can catch them, and they draw 2. Calling late still counts
//   until somebody catches them; their exposure ends when their next turn starts.
// - First to play their last card wins; the others rank by cards left.

import type { Rng } from '../stadtgold/rng';

export const FB_COLORS = ['red', 'yellow', 'green', 'blue'] as const;
export type FbColor = (typeof FB_COLORS)[number];
export type FbKind = 'num' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

export interface Card {
  /** 0..107, unique in the deck */
  id: number;
  /** null for wild cards */
  color: FbColor | null;
  kind: FbKind;
  /** 0–9 for number cards */
  n?: number;
}

export const HAND_SIZE = 7;
/** cards a caught player draws */
export const CATCH_PENALTY = 2;
/** How long the table animates events (ms), shared so the host's bots wait for it. */
export const FB_ANIM = {
  /** a played card flying to the pile */
  play: 750,
  /** one drawn card flying into a hand */
  draw: 800,
  /** gap between drawn cards (shorter for big piles) */
  drawGap: (count: number) => (count > 6 ? 220 : 380),
  /** dealing: shuffling, then one card after the other round the table, then the first card turned up */
  shuffle: 1500,
  dealGap: 120,
  dealFly: 650,
  flip: 700,
  /** a new pile: the old discards slide over (one after the other, at most RESHUFFLE_SHOWN), then one shuffle */
  gather: 520,
  gatherGap: 70,
};

/** discards that visibly slide over to the new pile */
export const RESHUFFLE_SHOWN = 8;
/** time a reshuffle takes on the table */
export const reshuffleTime = (count: number) => FB_ANIM.gather + (Math.min(count, RESHUFFLE_SHOWN) - 1) * FB_ANIM.gatherGap + FB_ANIM.shuffle;

/** time the deal takes for `cards` cards in all */
export const dealTime = (cards: number) => FB_ANIM.shuffle + (cards - 1) * FB_ANIM.dealGap + FB_ANIM.dealFly + FB_ANIM.flip;

/** Time the table needs to show these events one after the other. */
export function animTime(events: GameEvent[]): number {
  let t = 0;
  for (const e of events) {
    if (e.type === 'played') t += FB_ANIM.play;
    else if (e.type === 'drew') t += FB_ANIM.draw + (e.count - 1) * FB_ANIM.drawGap(e.count);
    else if (e.type === 'dealt') t += dealTime(e.players.length * e.count);
    else if (e.type === 'reshuffled') t += reshuffleTime(e.count);
  }
  return t;
}

/** discards sent in a view (enough for the pile's look) */
const VIEW_TOP = 8;

export interface Player {
  id: string;
  name: string;
  /** seat colour (hex), not a card colour */
  color: string;
  hand: Card[];
  /** called "Farbblitz!" for their last card */
  called: boolean;
  /** played down to one card without calling: can be caught */
  exposed: boolean;
}

export interface State {
  phase: 'playing' | 'gameOver';
  players: Player[];
  /** draw pile, the top is the end */
  draw: Card[];
  /** discard pile, the top is the end */
  discard: Card[];
  current: number;
  /** 1 = seat order, -1 = reversed */
  dir: 1 | -1;
  activeColor: FbColor;
  /** stacked cards the current player has to draw (0 = none) */
  pending: number;
  pendingKind: 'draw2' | 'wild4' | null;
  /** id of the card the current player just drew and may play (else they pass) */
  drawn: number | null;
  /** ids, winner first (only when gameOver) */
  ranking: string[];
  /** bumps with every change; actions carry it so a stale click cannot act twice */
  seq: number;
}

export type Action =
  | { type: 'play'; seq: number; card: number; color?: FbColor; call?: boolean }
  | { type: 'draw'; seq: number }
  | { type: 'pass'; seq: number }
  | { type: 'call' }
  | { type: 'catch'; target: string };

export type GameEvent =
  /** a new game: `count` cards dealt to each of `players`, one by one in this order */
  | { type: 'dealt'; players: string[]; count: number }
  /** `color` = the colour picked for a wild card */
  | { type: 'played'; player: string; card: Card; color: FbColor }
  /** `cards` only in the drawer's own copy; `forced` = penalty (stack or caught) */
  | { type: 'drew'; player: string; count: number; forced: boolean; cards?: Card[] }
  | { type: 'skipped'; player: string }
  | { type: 'reversed'; dir: 1 | -1 }
  | { type: 'passed'; player: string }
  | { type: 'called'; player: string }
  | { type: 'caught'; player: string; by: string }
  /** the discards (all but the open card, `count` of them) were shuffled into a new draw pile */
  | { type: 'reshuffled'; count: number }
  | { type: 'won'; player: string };

export type Result = { state: State; events: GameEvent[] } | { error: 'NOT_YOUR_TURN' | 'ILLEGAL' | 'STALE'; message: string };

export function isError(r: Result): r is Extract<Result, { error: string }> {
  return 'error' in r;
}

// ---------- deck ----------

export function makeDeck(): Card[] {
  const out: Card[] = [];
  const add = (color: FbColor | null, kind: FbKind, n?: number) => out.push(n === undefined ? { id: out.length, color, kind } : { id: out.length, color, kind, n });
  for (const c of FB_COLORS) {
    add(c, 'num', 0);
    for (let n = 1; n <= 9; n++) {
      add(c, 'num', n);
      add(c, 'num', n);
    }
    for (const k of ['skip', 'reverse', 'draw2'] as const) {
      add(c, k);
      add(c, k);
    }
  }
  for (let i = 0; i < 4; i++) add(null, 'wild');
  for (let i = 0; i < 4; i++) add(null, 'wild4');
  return out;
}

// ---------- setup ----------

export function createGame(seats: { id: string; name: string; color: string }[], rng: Rng): State {
  const draw = rng.shuffle(makeDeck());
  const players: Player[] = seats.map((s) => ({ ...s, hand: draw.splice(draw.length - HAND_SIZE, HAND_SIZE), called: false, exposed: false }));
  // the first open card is a number card: others go to the bottom of the pile
  while (draw[draw.length - 1]!.kind !== 'num') draw.unshift(draw.pop()!);
  const first = draw.pop()!;
  return {
    phase: 'playing',
    players,
    draw,
    discard: [first],
    current: rng.int(0, players.length - 1),
    dir: 1,
    activeColor: first.color!,
    pending: 0,
    pendingKind: null,
    drawn: null,
    ranking: [],
    seq: 1,
  };
}

// ---------- queries ----------

export const top = (s: State): Card => s.discard[s.discard.length - 1]!;

/** May `card` be played now by the current player? */
export function canPlay(s: State, card: Card): boolean {
  if (s.phase !== 'playing') return false;
  if (s.drawn !== null) return card.id === s.drawn;
  if (s.pending > 0) return card.kind === s.pendingKind;
  if (card.kind === 'wild' || card.kind === 'wild4') return true;
  const t = top(s);
  if (card.color === s.activeColor) return true;
  return card.kind === t.kind && (card.kind !== 'num' || card.n === t.n);
}

export const nextIndex = (s: State, from = s.current, steps = 1): number => {
  const n = s.players.length;
  return (((from + s.dir * steps) % n) + n) % n;
};

// ---------- actions ----------

const fail = (error: 'NOT_YOUR_TURN' | 'ILLEGAL' | 'STALE', message: string): Result => ({ error, message });

const clone = (s: State): State => ({
  ...s,
  players: s.players.map((p) => ({ ...p, hand: [...p.hand] })),
  draw: [...s.draw],
  discard: [...s.discard],
  ranking: [...s.ranking],
});

/** Takes the top of the draw pile, reshuffling the discards (all but the open card) when it runs out. */
function takeCard(s: State, rng: Rng, events: GameEvent[]): Card | null {
  if (s.draw.length === 0 && s.discard.length > 1) {
    const open = s.discard.pop()!;
    s.draw = rng.shuffle(s.discard);
    s.discard = [open];
    events.push({ type: 'reshuffled', count: s.draw.length });
  }
  return s.draw.pop() ?? null;
}

/** The turn moves on `steps` seats; a new turn ends the new player's exposure. */
function advance(s: State, steps: number): void {
  s.current = nextIndex(s, s.current, steps);
  s.drawn = null;
  s.players[s.current]!.exposed = false;
}

function giveCards(s: State, p: Player, count: number, forced: boolean, rng: Rng, events: GameEvent[]): Card[] {
  const got: Card[] = [];
  for (let i = 0; i < count; i++) {
    const c = takeCard(s, rng, events);
    if (!c) break;
    got.push(c);
  }
  p.hand.push(...got);
  if (p.hand.length > 1) {
    p.called = false;
    p.exposed = false;
  }
  if (got.length) events.push({ type: 'drew', player: p.id, count: got.length, forced, cards: got });
  return got;
}

export function applyAction(state: State, playerId: string, action: Action, rng: Rng): Result {
  if (state.phase !== 'playing') return fail('ILLEGAL', 'Das Spiel ist vorbei.');
  const me = state.players.findIndex((p) => p.id === playerId);
  if (me < 0) return fail('ILLEGAL', 'Du spielst nicht mit.');
  const s = clone(state);
  const p = s.players[me]!;
  const events: GameEvent[] = [];

  if (action.type === 'call') {
    if (p.hand.length > 2) return fail('ILLEGAL', 'Erst bei zwei Karten oder weniger.');
    if (p.called) return fail('ILLEGAL', 'Schon gerufen.');
    p.called = true;
    p.exposed = false;
    events.push({ type: 'called', player: p.id });
  } else if (action.type === 'catch') {
    const t = s.players.find((x) => x.id === action.target);
    if (!t || t.id === p.id || !t.exposed) return fail('ILLEGAL', 'Da gibt es niemanden zu erwischen.');
    events.push({ type: 'caught', player: t.id, by: p.id });
    t.exposed = false;
    giveCards(s, t, CATCH_PENALTY, true, rng, events);
  } else {
    if (me !== s.current) return fail('NOT_YOUR_TURN', 'Du bist nicht dran.');
    if (action.seq !== s.seq) return fail('STALE', 'Das hat sich schon erledigt.');
    if (action.type === 'pass') {
      if (s.drawn === null) return fail('ILLEGAL', 'Erst ziehen.');
      events.push({ type: 'passed', player: p.id });
      advance(s, 1);
    } else if (action.type === 'draw') {
      if (s.drawn !== null) return fail('ILLEGAL', 'Spiel die gezogene Karte oder behalte sie.');
      if (s.pending > 0) {
        // take the penalty; the turn stays: afterwards a fitting card may be played (or one drawn)
        giveCards(s, p, s.pending, true, rng, events);
        s.pending = 0;
        s.pendingKind = null;
      } else {
        // draw one card: if it fits it may be played or kept, otherwise the turn passes
        const [c] = giveCards(s, p, 1, false, rng, events);
        if (c && canPlay(s, c)) s.drawn = c.id;
        else advance(s, 1);
      }
    } else if (action.type === 'play') {
      const i = p.hand.findIndex((c) => c.id === action.card);
      const card = p.hand[i];
      if (!card) return fail('ILLEGAL', 'Diese Karte hast du nicht.');
      if (!canPlay(s, card)) return fail('ILLEGAL', 'Diese Karte passt nicht.');
      const wild = card.kind === 'wild' || card.kind === 'wild4';
      if (wild && !(FB_COLORS as readonly string[]).includes(action.color ?? '')) return fail('ILLEGAL', 'Wähle eine Farbe.');
      if (action.call && p.hand.length <= 2 && !p.called) {
        p.called = true;
        events.push({ type: 'called', player: p.id });
      }
      p.hand.splice(i, 1);
      s.discard.push(card);
      s.activeColor = wild ? action.color! : card.color!;
      events.push({ type: 'played', player: p.id, card, color: s.activeColor });
      if (p.hand.length === 0) {
        s.phase = 'gameOver';
        s.drawn = null;
        s.pending = 0;
        s.pendingKind = null;
        const rest = s.players.filter((x) => x !== p).sort((a, b) => a.hand.length - b.hand.length);
        s.ranking = [p.id, ...rest.map((x) => x.id)];
        events.push({ type: 'won', player: p.id });
      } else {
        if (p.hand.length === 1 && !p.called) p.exposed = true;
        if (card.kind === 'skip') {
          events.push({ type: 'skipped', player: s.players[nextIndex(s)]!.id });
          advance(s, 2);
        } else if (card.kind === 'reverse') {
          s.dir = s.dir === 1 ? -1 : 1;
          events.push({ type: 'reversed', dir: s.dir });
          if (s.players.length === 2) {
            events.push({ type: 'skipped', player: s.players[nextIndex(s)]!.id });
            advance(s, 2);
          } else advance(s, 1);
        } else {
          if (card.kind === 'draw2' || card.kind === 'wild4') {
            s.pending += card.kind === 'draw2' ? 2 : 4;
            s.pendingKind = card.kind;
          }
          advance(s, 1);
        }
      }
    } else {
      return fail('ILLEGAL', 'Unbekannte Aktion.');
    }
  }
  s.seq += 1;
  return { state: s, events };
}

// ---------- views ----------

export interface ViewPlayer {
  id: string;
  name: string;
  color: string;
  count: number;
  called: boolean;
  exposed: boolean;
}

/** What one player may see. */
export interface View {
  phase: State['phase'];
  players: ViewPlayer[];
  /** the viewer's own hand ([] for a non-player) */
  hand: Card[];
  /** the last discards, open card last */
  top: Card[];
  discardCount: number;
  drawCount: number;
  current: number;
  dir: 1 | -1;
  activeColor: FbColor;
  pending: number;
  pendingKind: State['pendingKind'];
  /** the viewer's just-drawn card they may play (null otherwise) */
  drawn: number | null;
  /** the current player is deciding about a drawn card */
  deciding: boolean;
  ranking: string[];
  seq: number;
}

export function viewFor(s: State, viewerId: string | null): View {
  const mine = s.players.find((p) => p.id === viewerId);
  const isCurrent = !!mine && s.players[s.current] === mine;
  return {
    phase: s.phase,
    players: s.players.map((p) => ({ id: p.id, name: p.name, color: p.color, count: p.hand.length, called: p.called, exposed: p.exposed })),
    hand: mine ? [...mine.hand] : [],
    top: s.discard.slice(-VIEW_TOP),
    discardCount: s.discard.length,
    drawCount: s.draw.length,
    current: s.current,
    dir: s.dir,
    activeColor: s.activeColor,
    pending: s.pending,
    pendingKind: s.pendingKind,
    drawn: isCurrent ? s.drawn : null,
    deciding: s.drawn !== null,
    ranking: s.ranking,
    seq: s.seq,
  };
}

/** Events as one player may see them: drawn cards only for the drawer. */
export function eventsFor(events: GameEvent[], viewerId: string | null): GameEvent[] {
  return events.map((e) => (e.type === 'drew' && e.player !== viewerId ? { type: 'drew', player: e.player, count: e.count, forced: e.forced } : e));
}

// ---------- bot ----------

/** The colour the hand holds most of (ties: card colour order). */
export function bestColor(hand: Card[]): FbColor {
  const n = new Map<FbColor, number>();
  for (const c of hand) if (c.color) n.set(c.color, (n.get(c.color) ?? 0) + 1);
  let best: FbColor = FB_COLORS[0];
  for (const c of FB_COLORS) if ((n.get(c) ?? 0) > (n.get(best) ?? 0)) best = c;
  return best;
}

const RANK: Record<FbKind, number> = { num: 0, skip: 1, reverse: 1, draw2: 2, wild: 3, wild4: 4 };

/**
 * A sensible move for the current player: stack or take a +2/+4, keep wild cards for last, hit a
 * player close to winning with action cards, keep the colour it holds most of.
 * `forgetCall`: sometimes bots forget to call their last card, so there is someone to catch.
 */
export function botAction(s: State, forgetCall = false): Action | null {
  if (s.phase !== 'playing') return null;
  const p = s.players[s.current]!;
  const playable = p.hand.filter((c) => canPlay(s, c));
  if (playable.length === 0) return s.drawn !== null ? { type: 'pass', seq: s.seq } : { type: 'draw', seq: s.seq };
  const nextCount = s.players[nextIndex(s)]!.hand.length;
  const urgent = nextCount <= 2;
  const counts = new Map<FbColor, number>();
  for (const c of p.hand) if (c.color) counts.set(c.color, (counts.get(c.color) ?? 0) + 1);
  const score = (c: Card) => {
    const rank = RANK[c.kind];
    // wild cards last; action cards first when the next player is close to winning
    const base = rank >= 3 ? 100 + rank : urgent ? -rank * 10 : rank;
    return base - (c.color ? (counts.get(c.color) ?? 0) * 0.5 : 0) - (c.n ?? 0) * 0.01;
  };
  const card = [...playable].sort((a, b) => score(a) - score(b))[0]!;
  const wild = card.kind === 'wild' || card.kind === 'wild4';
  const rest = p.hand.filter((c) => c !== card);
  return {
    type: 'play',
    seq: s.seq,
    card: card.id,
    ...(wild ? { color: bestColor(rest) } : {}),
    call: p.hand.length === 2 && !forgetCall,
  };
}
