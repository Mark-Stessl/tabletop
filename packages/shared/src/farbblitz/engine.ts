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
// - Whoever plays their last card is finished (1st, 2nd, ...) and sits out from then on; the game goes on
//   until only one player still holds cards. That last one takes the last place.
//
// Mode "Gnadenlos" (mode = 'gnadenlos') adds to that:
// - 40 more cards: per colour two "Alle aussetzen" (everybody else sits out, you play again) and two
//   "Alles ablegen" (also lays down every other card of that colour from your hand); four Farbwahl +6,
//   four Farbwahl +10, eight Umkehr +4 (wild: reverses the direction, then the next player in the new
//   direction draws 4) and eight Farbroulette (wild: the next player names a colour and draws until a
//   card of that colour comes, which becomes the open colour; then they may play).
// - Stacking: on a draw card any draw card of equal or higher value may be laid (+2 < +4 < +6 < +10);
//   whoever takes the stack loses the turn.
// - Drawing: you draw until a card fits; it may be played or kept.
// - A 7 swaps your hand with a player of your choice; a 0 passes every hand on in the play direction.
// - Whoever holds 25 or more cards is out: their cards go under the draw pile. The last one left wins.

import type { Rng } from '../stadtgold/rng';

export const FB_COLORS = ['red', 'yellow', 'green', 'blue'] as const;
export type FbColor = (typeof FB_COLORS)[number];
export type FbKind = 'num' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4' | 'skipAll' | 'discardAll' | 'wild4r' | 'wild6' | 'wild10' | 'roulette';
export type FbMode = 'classic' | 'gnadenlos';
export const FB_MODES: readonly FbMode[] = ['classic', 'gnadenlos'];
export type DrawKind = 'draw2' | 'wild4' | 'wild4r' | 'wild6' | 'wild10';

export interface Card {
  /** unique in the deck */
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
/** Gnadenlos: whoever holds this many cards is out */
export const MERCY_LIMIT = 25;

const WILD = new Set<FbKind>(['wild', 'wild4', 'wild4r', 'wild6', 'wild10', 'roulette']);
export const isWild = (k: FbKind) => WILD.has(k);
/** wild cards whose player picks the colour (Farbroulette leaves it to the next player) */
export const needsColor = (k: FbKind) => WILD.has(k) && k !== 'roulette';
export const DRAW_VALUE: Partial<Record<FbKind, number>> = { draw2: 2, wild4: 4, wild4r: 4, wild6: 6, wild10: 10 };
export const isDraw = (k: FbKind): k is DrawKind => DRAW_VALUE[k] !== undefined;

/** How long the table animates events (ms), shared so the host's bots wait for it. */
export const FB_ANIM = {
  /** a played card flying to the pile */
  play: 750,
  /** one drawn card flying into a hand */
  draw: 800,
  /** gap between drawn cards (shorter for big piles) */
  drawGap: (count: number) => (count > 12 ? 140 : count > 6 ? 220 : 380),
  /** dealing: shuffling, then one card after the other round the table, then the first card turned up */
  shuffle: 1500,
  dealGap: 120,
  dealFly: 650,
  flip: 700,
  /** a new pile: the old discards slide over (one after the other, at most RESHUFFLE_SHOWN), then one shuffle */
  gather: 520,
  gatherGap: 70,
  /** Alles ablegen: the extra cards follow one after the other */
  discardGap: 170,
  /** hands changing places (7 / 0) */
  swap: 1100,
  /** the cards of a swapped hand leave one after the other over at most this long */
  swapSpread: 600,
  /** a player knocked out: their hand slides under the draw pile */
  out: 1300,
};

/** discards that visibly slide over to the new pile */
export const RESHUFFLE_SHOWN = 8;

/** a penalty that knocks its player out is not dealt: the number stands this long, then the hand is laid down */
export const DOOMED_MS = 900;
/** is the draw at `i` one its player does not survive? */
export const doomed = (events: GameEvent[], i: number) => {
  const d = events[i]!;
  return d.type === 'drew' && events.some((e, j) => j > i && e.type === 'out' && e.player === d.player);
};
/** time a reshuffle takes on the table */
export const reshuffleTime = (count: number) => FB_ANIM.gather + (Math.min(count, RESHUFFLE_SHOWN) - 1) * FB_ANIM.gatherGap + FB_ANIM.shuffle;

/** time the deal takes for `cards` cards in all */
export const dealTime = (cards: number) => FB_ANIM.shuffle + (cards - 1) * FB_ANIM.dealGap + FB_ANIM.dealFly + FB_ANIM.flip;

/** Time the table needs to show these events one after the other. */
export function animTime(events: GameEvent[]): number {
  let t = 0;
  for (const [i, e] of events.entries()) {
    if (e.type === 'played') t += FB_ANIM.play;
    else if (doomed(events, i)) t += DOOMED_MS;
    else if (e.type === 'drew') t += FB_ANIM.draw + (e.count - 1) * FB_ANIM.drawGap(e.count);
    else if (e.type === 'dealt') t += dealTime(e.players.length * e.count);
    else if (e.type === 'reshuffled') t += reshuffleTime(e.count);
    else if (e.type === 'discardedAll') t += e.cards.length * FB_ANIM.discardGap + FB_ANIM.play * 0.5;
    else if (e.type === 'swapped' || e.type === 'rotated') t += FB_ANIM.swap + 2 * FB_ANIM.swapSpread;
    else if (e.type === 'out') t += FB_ANIM.out;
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
  /** Gnadenlos: knocked out (too many cards) */
  out?: boolean;
  /** played the last card: finished, sits out while the others play on */
  done?: boolean;
}

export interface State {
  phase: 'playing' | 'gameOver';
  /** absent in games saved before modes existed (= classic) */
  mode?: FbMode;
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
  /** the last draw card on the stack */
  pendingKind: DrawKind | null;
  /** id of the card the current player just drew and may play (else they pass) */
  drawn: number | null;
  /** Gnadenlos: the current player was hit by a Farbroulette and has to name a colour */
  roulette?: boolean;
  /** Gnadenlos: knocked-out players, first out first */
  outOrder?: string[];
  /** players who played their last card, first finisher first */
  finishOrder?: string[];
  /** ids, winner first (only when gameOver) */
  ranking: string[];
  /** bumps with every change; actions carry it so a stale click cannot act twice */
  seq: number;
}

export type Action =
  /** `target`: Gnadenlos 7, the player to swap hands with */
  | { type: 'play'; seq: number; card: number; color?: FbColor; call?: boolean; target?: string }
  | { type: 'draw'; seq: number }
  | { type: 'pass'; seq: number }
  /** Gnadenlos: the colour named when hit by a Farbroulette */
  | { type: 'roulette'; seq: number; color: FbColor }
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
  /** Alle aussetzen: everybody else sits out */
  | { type: 'skippedAll'; player: string }
  /** Alles ablegen: these cards went down after the played one */
  | { type: 'discardedAll'; player: string; cards: Card[] }
  | { type: 'reversed'; dir: 1 | -1 }
  | { type: 'passed'; player: string }
  | { type: 'called'; player: string }
  /** down to ONE card (called or not): announced automatically; the catch rule still applies to a player who did not call */
  | { type: 'lastCard'; player: string }
  /** a +2 / +4 was played: `player` must now draw `amount` (unless they stack) */
  | { type: 'threat'; player: string; amount: number }
  | { type: 'caught'; player: string; by: string }
  /** a 7: `a` and `b` swapped hands */
  | { type: 'swapped'; a: string; b: string }
  /** a 0: every hand moved one seat on, in this order (each to the next) */
  | { type: 'rotated'; players: string[] }
  /** a Farbroulette victim named `color` (their draws follow) */
  | { type: 'roulette'; player: string; color: FbColor }
  /** knocked out with `count` cards */
  | { type: 'out'; player: string; count: number }
  /** played the last card: `place` (1 = first) */
  | { type: 'finished'; player: string; place: number }
  /** the discards (all but the open card, `count` of them) were shuffled into a new draw pile */
  | { type: 'reshuffled'; count: number }
  | { type: 'won'; player: string };

export type Result = { state: State; events: GameEvent[] } | { error: 'NOT_YOUR_TURN' | 'ILLEGAL' | 'STALE'; message: string };

export function isError(r: Result): r is Extract<Result, { error: string }> {
  return 'error' in r;
}

export const modeOf = (s: { mode?: FbMode }): FbMode => s.mode ?? 'classic';

// ---------- deck ----------

export function makeDeck(mode: FbMode = 'classic'): Card[] {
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
  if (mode === 'gnadenlos') {
    for (const c of FB_COLORS) for (const k of ['skipAll', 'skipAll', 'discardAll', 'discardAll'] as const) add(c, k);
    for (let i = 0; i < 4; i++) add(null, 'wild6');
    for (let i = 0; i < 4; i++) add(null, 'wild10');
    for (let i = 0; i < 8; i++) add(null, 'wild4r');
    for (let i = 0; i < 8; i++) add(null, 'roulette');
  }
  return out;
}

// ---------- setup ----------

export function createGame(seats: { id: string; name: string; color: string }[], rng: Rng, mode: FbMode = 'classic'): State {
  const draw = rng.shuffle(makeDeck(mode));
  const players: Player[] = seats.map((s) => ({ ...s, hand: draw.splice(draw.length - HAND_SIZE, HAND_SIZE), called: false, exposed: false, out: false }));
  // the first open card is a number card: others go to the bottom of the pile
  while (draw[draw.length - 1]!.kind !== 'num') draw.unshift(draw.pop()!);
  const first = draw.pop()!;
  return {
    phase: 'playing',
    mode,
    players,
    draw,
    discard: [first],
    current: rng.int(0, players.length - 1),
    dir: 1,
    activeColor: first.color!,
    pending: 0,
    pendingKind: null,
    drawn: null,
    roulette: false,
    outOrder: [],
    ranking: [],
    seq: 1,
  };
}

// ---------- queries ----------

export const top = (s: State): Card => s.discard[s.discard.length - 1]!;

/** What deciding whether a card fits needs (a State and a View both carry it). */
export interface FitCtx {
  phase: State['phase'];
  mode?: FbMode;
  drawn: number | null;
  pending: number;
  pendingKind: DrawKind | null;
  roulette?: boolean;
  activeColor: FbColor;
  /** the open card */
  open: Card | undefined;
}

/** May `card` be played now by the current player? */
export function fits(x: FitCtx, card: Card): boolean {
  if (x.phase !== 'playing' || x.roulette) return false;
  if (x.drawn !== null) return card.id === x.drawn;
  if (x.pending > 0) {
    if (modeOf(x) === 'gnadenlos') return isDraw(card.kind) && DRAW_VALUE[card.kind]! >= (DRAW_VALUE[x.pendingKind ?? 'draw2'] ?? 0);
    return card.kind === x.pendingKind;
  }
  if (isWild(card.kind)) return true;
  if (card.color === x.activeColor) return true;
  const t = x.open;
  if (!t) return true;
  return card.kind === t.kind && (card.kind !== 'num' || card.n === t.n);
}

export const canPlay = (s: State, card: Card): boolean => fits({ ...s, open: top(s) }, card);

export const isActive = (p: Player | { out?: boolean; done?: boolean }) => !p.out && !p.done;
export const activeCount = (s: State) => s.players.filter(isActive).length;

/** the seat `steps` turns on from `from`, skipping knocked-out players */
export const nextIndex = (s: State, from = s.current, steps = 1): number => {
  const n = s.players.length;
  let i = from;
  for (let k = 0; k < steps; k++) {
    let guard = 0;
    do i = (((i + s.dir) % n) + n) % n;
    while ((s.players[i]!.out || s.players[i]!.done) && ++guard < n);
  }
  return i;
};

// ---------- actions ----------

const fail = (error: 'NOT_YOUR_TURN' | 'ILLEGAL' | 'STALE', message: string): Result => ({ error, message });

const clone = (s: State): State => ({
  ...s,
  players: s.players.map((p) => ({ ...p, hand: [...p.hand] })),
  draw: [...s.draw],
  discard: [...s.discard],
  ranking: [...s.ranking],
  outOrder: [...(s.outOrder ?? [])],
  finishOrder: [...(s.finishOrder ?? [])],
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

/** Ends the game: the finishers in order, whoever is left by cards held, knocked-out players last (last out first). */
function finish(s: State, events: GameEvent[]): void {
  s.phase = 'gameOver';
  s.drawn = null;
  s.pending = 0;
  s.pendingKind = null;
  s.roulette = false;
  const rest = s.players.filter((x) => !x.out && !x.done).sort((a, b) => a.hand.length - b.hand.length);
  s.ranking = [...(s.finishOrder ?? []), ...rest.map((x) => x.id), ...[...(s.outOrder ?? [])].reverse()];
  events.push({ type: 'won', player: s.ranking[0]! });
}

/** Only bots are left in the game: end it now, ranked by cards held (fewest first). */
export function endNow(state: State): Result {
  const s = structuredClone(state);
  const events: GameEvent[] = [];
  if (s.phase === 'playing') finish(s, events);
  s.seq += 1;
  return { state: s, events };
}

/** Gnadenlos: knock out everybody at the limit; the last one left wins. */
function checkMercy(s: State, rng: Rng, events: GameEvent[]): void {
  if (modeOf(s) !== 'gnadenlos' || s.phase !== 'playing') return;
  for (const p of s.players) {
    if (p.out || p.hand.length < MERCY_LIMIT) continue;
    events.push({ type: 'out', player: p.id, count: p.hand.length });
    // the hand is shuffled back into the draw pile
    s.draw = rng.shuffle([...s.draw, ...p.hand]);
    p.hand = [];
    p.out = true;
    p.called = p.exposed = false;
    (s.outOrder ??= []).push(p.id);
  }
  if (s.players.filter(isActive).length <= 1) finish(s, events);
}

function giveCards(s: State, p: Player, count: number, forced: boolean, rng: Rng, events: GameEvent[]): Card[] {
  const got: Card[] = [];
  // Gnadenlos: nobody draws past the limit, the rest of a penalty is dropped
  if (modeOf(s) === 'gnadenlos') count = Math.min(count, Math.max(0, MERCY_LIMIT - p.hand.length));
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

/** draws one card after the other until `stop` says so, the pile is empty or the player hits the limit */
function drawUntil(s: State, p: Player, forced: boolean, rng: Rng, events: GameEvent[], stop: (c: Card) => boolean): Card | null {
  const got: Card[] = [];
  let hit: Card | null = null;
  const limit = modeOf(s) === 'gnadenlos' ? MERCY_LIMIT : Infinity;
  while (!hit && p.hand.length + got.length < limit) {
    const c = takeCard(s, rng, events);
    if (!c) break;
    got.push(c);
    if (stop(c)) hit = c;
  }
  p.hand.push(...got);
  if (p.hand.length > 1) {
    p.called = false;
    p.exposed = false;
  }
  if (got.length) events.push({ type: 'drew', player: p.id, count: got.length, forced, cards: got });
  return hit;
}

export function applyAction(state: State, playerId: string, action: Action, rng: Rng): Result {
  if (state.phase !== 'playing') return fail('ILLEGAL', 'Das Spiel ist vorbei.');
  const me = state.players.findIndex((p) => p.id === playerId);
  if (me < 0) return fail('ILLEGAL', 'Du spielst nicht mit.');
  if (state.players[me]!.out) return fail('ILLEGAL', 'Du bist ausgeschieden.');
  if (state.players[me]!.done) return fail('ILLEGAL', 'Du bist schon fertig.');
  const s = clone(state);
  const p = s.players[me]!;
  const events: GameEvent[] = [];
  const harsh = modeOf(s) === 'gnadenlos';

  if (action.type === 'call') {
    if (p.hand.length !== 1) return fail('ILLEGAL', 'Farbblitz gibt es erst bei der letzten Karte.');
    if (p.called) return fail('ILLEGAL', 'Schon gerufen.');
    p.called = true;
    p.exposed = false;
    events.push({ type: 'called', player: p.id });
  } else if (action.type === 'catch') {
    const t = s.players.find((x) => x.id === action.target);
    if (!t || t.id === p.id || !t.exposed || t.out) return fail('ILLEGAL', 'Da gibt es niemanden zu erwischen.');
    events.push({ type: 'caught', player: t.id, by: p.id });
    t.exposed = false;
    giveCards(s, t, CATCH_PENALTY, true, rng, events);
  } else {
    if (me !== s.current) return fail('NOT_YOUR_TURN', 'Du bist nicht dran.');
    if (action.seq !== s.seq) return fail('STALE', 'Das hat sich schon erledigt.');
    if (s.roulette && action.type !== 'roulette') return fail('ILLEGAL', 'Nenn erst eine Farbe fürs Roulette.');
    if (action.type === 'roulette') {
      if (!s.roulette) return fail('ILLEGAL', 'Gerade gibt es kein Roulette.');
      if (!(FB_COLORS as readonly string[]).includes(action.color)) return fail('ILLEGAL', 'Wähle eine Farbe.');
      s.roulette = false;
      s.activeColor = action.color;
      events.push({ type: 'roulette', player: p.id, color: action.color });
      // they draw until the colour comes, and the turn stays with them: that card (or any other that fits) may follow
      drawUntil(s, p, true, rng, events, (c) => c.color === action.color);
    } else if (action.type === 'pass') {
      if (s.drawn === null) return fail('ILLEGAL', 'Erst ziehen.');
      events.push({ type: 'passed', player: p.id });
      advance(s, 1);
    } else if (action.type === 'draw') {
      if (s.drawn !== null) return fail('ILLEGAL', 'Spiel die gezogene Karte oder behalte sie.');
      if (s.pending > 0) {
        // take the penalty; the turn stays, so a fitting card may still follow
        giveCards(s, p, s.pending, true, rng, events);
        s.pending = 0;
        s.pendingKind = null;
      } else if (harsh) {
        // draw until a card fits; it may be played or kept
        const fit = drawUntil(s, p, false, rng, events, (c) => canPlay(s, c));
        if (fit) s.drawn = fit.id;
        else advance(s, 1);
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
      if (needsColor(card.kind) && !(FB_COLORS as readonly string[]).includes(action.color ?? '')) return fail('ILLEGAL', 'Wähle eine Farbe.');
      const swap = harsh && card.kind === 'num' && card.n === 7 && p.hand.length > 1;
      const target = swap ? s.players.find((x) => x.id === action.target && x !== p && !x.out && !x.done) : undefined;
      if (swap && !target) return fail('ILLEGAL', 'Wähle, mit wem du tauschst.');
      if (action.call && p.hand.length <= 2 && !p.called) {
        p.called = true;
        events.push({ type: 'called', player: p.id });
      }
      p.hand.splice(i, 1);
      // Alles ablegen: every other card of that colour goes down first, the played card stays on top
      const extra = card.kind === 'discardAll' ? p.hand.filter((c) => c.color === card.color) : [];
      if (extra.length) p.hand = p.hand.filter((c) => !extra.includes(c));
      s.discard.push(...extra, card);
      if (needsColor(card.kind)) s.activeColor = action.color!;
      else if (card.color) s.activeColor = card.color;
      events.push({ type: 'played', player: p.id, card, color: s.activeColor });
      if (extra.length) events.push({ type: 'discardedAll', player: p.id, cards: extra });
      if (p.hand.length === 0) {
        // the last card: finished, the others play on
        p.done = true;
        p.called = p.exposed = false;
        (s.finishOrder ??= []).push(p.id);
        events.push({ type: 'finished', player: p.id, place: s.finishOrder.length });
      }
      if (p.done && activeCount(s) <= 1) finish(s, events);
      else {
        if (p.hand.length === 1) {
          if (!p.called) p.exposed = true;
          events.push({ type: 'lastCard', player: p.id });
        }
        const two = !p.done && activeCount(s) === 2;
        if (card.kind === 'skip') {
          events.push({ type: 'skipped', player: s.players[nextIndex(s)]!.id });
          advance(s, 2);
        } else if (card.kind === 'skipAll') {
          // everybody else sits out: the same player goes again
          events.push({ type: 'skippedAll', player: p.id });
          if (p.done) advance(s, 1);
          else s.drawn = null;
        } else if (card.kind === 'reverse') {
          s.dir = s.dir === 1 ? -1 : 1;
          events.push({ type: 'reversed', dir: s.dir });
          if (two) {
            events.push({ type: 'skipped', player: s.players[nextIndex(s)]!.id });
            advance(s, 2);
          } else advance(s, 1);
        } else if (card.kind === 'roulette') {
          s.roulette = true;
          advance(s, 1);
        } else if (swap && target) {
          [p.hand, target.hand] = [target.hand, p.hand];
          for (const x of [p, target]) x.called = x.exposed = false;
          events.push({ type: 'swapped', a: p.id, b: target.id });
          checkMercy(s, rng, events);
          if (s.phase === 'playing') advance(s, 1);
        } else if (harsh && card.kind === 'num' && card.n === 0 && !p.done) {
          // every hand moves one seat on, in the play direction
          const order: Player[] = [];
          let k = s.current;
          do {
            order.push(s.players[k]!);
            k = nextIndex(s, k);
          } while (k !== s.current);
          const hands = order.map((x) => x.hand);
          order.forEach((x, j) => {
            x.hand = hands[(j - 1 + order.length) % order.length]!;
            x.called = x.exposed = false;
          });
          events.push({ type: 'rotated', players: order.map((x) => x.id) });
          checkMercy(s, rng, events);
          if (s.phase === 'playing') advance(s, 1);
        } else {
          if (isDraw(card.kind)) {
            if (card.kind === 'wild4r') {
              s.dir = s.dir === 1 ? -1 : 1;
              events.push({ type: 'reversed', dir: s.dir });
            }
            s.pending += DRAW_VALUE[card.kind]!;
            s.pendingKind = card.kind;
          }
          advance(s, 1);
          if (isDraw(card.kind)) events.push({ type: 'threat', player: s.players[s.current]!.id, amount: s.pending });
        }
      }
    } else {
      return fail('ILLEGAL', 'Unbekannte Aktion.');
    }
  }
  checkMercy(s, rng, events);
  // a knocked-out player's turn moves on
  if (s.phase === 'playing' && (s.players[s.current]!.out || s.players[s.current]!.done)) {
    s.pending = 0;
    s.pendingKind = null;
    s.roulette = false;
    advance(s, 1);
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
  out: boolean;
  /** played the last card */
  done: boolean;
  /** 1 = finished first, 2 = second, ... (0 = still playing) */
  place: number;
  /** Gnadenlos: 1 = the first to be out, 2 = the second, ... (0 = not out) */
  outAt: number;
}

/** What one player may see. */
export interface View {
  phase: State['phase'];
  mode: FbMode;
  /** the current player has to name a colour for a Farbroulette */
  roulette: boolean;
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
    mode: modeOf(s),
    roulette: !!s.roulette,
    players: s.players.map((p) => ({ id: p.id, name: p.name, color: p.color, count: p.hand.length, called: p.called, exposed: p.exposed, out: !!p.out, done: !!p.done, place: (s.finishOrder ?? []).indexOf(p.id) + 1, outAt: (s.outOrder ?? []).indexOf(p.id) + 1 })),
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

const RANK: Record<FbKind, number> = { num: 0, skip: 1, reverse: 1, skipAll: 1, discardAll: 1, draw2: 2, wild: 3, wild4: 4, wild4r: 4, roulette: 4.5, wild6: 5, wild10: 6 };

/**
 * A sensible move for the current player: stack or take a +2/+4, keep wild cards for last, hit a
 * player close to winning with action cards, keep the colour it holds most of.
 * `forgetCall`: sometimes bots forget to call their last card, so there is someone to catch.
 */
export function botAction(s: State, forgetCall = false): Action | null {
  if (s.phase !== 'playing') return null;
  const p = s.players[s.current]!;
  // named for a Farbroulette: the colour it holds most of (it will come soon enough)
  if (s.roulette) return { type: 'roulette', seq: s.seq, color: bestColor(p.hand) };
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
    // Alles ablegen is worth more the more cards of its colour go with it
    const shed = c.kind === 'discardAll' ? (counts.get(c.color!) ?? 0) * 2 : 0;
    return base - shed - (c.color ? (counts.get(c.color) ?? 0) * 0.5 : 0) - (c.n ?? 0) * 0.01;
  };
  const card = [...playable].sort((a, b) => score(a) - score(b))[0]!;
  const rest = p.hand.filter((c) => c !== card);
  // a 7 swaps with whoever holds the fewest cards
  const swapWith =
    modeOf(s) === 'gnadenlos' && card.kind === 'num' && card.n === 7 && rest.length > 0
      ? s.players.filter((x) => x !== p && !x.out && !x.done).sort((a, b) => a.hand.length - b.hand.length)[0]?.id
      : undefined;
  return {
    type: 'play',
    seq: s.seq,
    card: card.id,
    ...(needsColor(card.kind) ? { color: bestColor(rest) } : {}),
    ...(swapWith ? { target: swapWith } : {}),
    call: p.hand.length === 2 && !forgetCall,
  };
}
