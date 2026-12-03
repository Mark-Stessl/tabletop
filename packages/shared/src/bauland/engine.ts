// Bauland — pure rules engine and turn-state machine. No I/O, no clocks of its own: the caller
// passes `now` (host clock, ms) and an Rng. applyAction never mutates its input.
//
//   STARTING_ORDER → GAME_LOADING → TURN_ANNOUNCEMENT → READY_TO_ROLL|JAIL_DECISION
//   → HOLDING_DICE → DICE_ROLLING → DISPLAYING_MOVEMENT_PATH → CHARACTER_MOVING → CHARACTER_LANDING
//   → (field) DISPLAYING_CARD | AWAITING_PLAYER_DECISION | ACTIVE_AUCTION | another path …
//   → EXTRA_ROLL_ANNOUNCEMENT → READY_TO_ROLL   or   READY_TO_END_TURN → next TURN_ANNOUNCEMENT
//
// Timed phases carry `phaseEndsAt`; the host sends `tick` when it passes (see nextWakeAt).

import type { Rng } from '../stadtgold/rng';
import {
  DECKS, FIELDS, FIELD_COUNT, GO_TO_JAIL_INDEX, JAIL_INDEX, cardText, fieldAt, findCard, groupMembers, isOwnable,
  type Card, type DeckId, type OwnableField, type StreetField,
} from './board';
import { type Settings } from './settings';
import { BASE_MS, cardDuration, moveDuration, ms } from './timing';
import {
  BANK, DICE_UNLOCKED_PHASES, type Action, type ActionDraft, type ApplyResult, type Debt, type ErrorCode, type GameEvent,
  type MovePath, type Party, type PayReason, type Phase, type PlayerInit, type PlayerState, type State, type TradeSide,
} from './types';

/** actor id the host uses for `tick` / `disconnect` (never a player id) */
export const HOST_ACTOR = '#host';
const HISTORY_CAP = 400;

class Fail extends Error {
  constructor(public code: ErrorCode, message: string) {
    super(message);
  }
}
const fail = (code: ErrorCode, message: string): never => {
  throw new Fail(code, message);
};

// ---------- creation ----------

export function createGame(players: PlayerInit[], settings: Settings, rng: Rng, now: number): State {
  if (players.length < 2 || players.length > 8) throw new Error('Bauland braucht 2–8 Spieler');
  const decks = {
    zufall: { draw: rng.shuffle(DECKS.zufall.map((c) => c.id)), discard: [] },
    stadtkasse: { draw: rng.shuffle(DECKS.stadtkasse.map((c) => c.id)), discard: [] },
  };
  const ps: PlayerState[] = players.map((p) => ({
    ...p, cash: settings.startingMoney, position: 0, inJail: false, jailTurns: 0, jailCards: [], eliminated: false,
  }));
  return {
    version: 1,
    settings,
    players: ps,
    order: ps.map((p) => p.id),
    current: ps[0]!.id,
    turnId: 0,
    seq: 0,
    rollId: 1,
    phase: 'STARTING_ORDER',
    phaseEndsAt: null,
    phaseStartedAt: now,
    holder: null,
    grabFrom: null,
    dice: null,
    doublesCount: 0,
    rollAgain: false,
    path: null,
    card: null,
    decision: null,
    debt: null,
    rentMod: null,
    owners: FIELDS.map(() => null),
    buildings: FIELDS.map(() => 0),
    mortgaged: FIELDS.map(() => false),
    housesLeft: settings.houseSupply,
    hotelsLeft: settings.hotelSupply,
    bankBalance: -settings.startingMoney * ps.length,
    decks,
    auction: null,
    trades: [],
    nextTradeId: 1,
    startOrder: { buckets: [ps.map((p) => p.id)], rolls: Object.fromEntries(ps.map((p) => [p.id, null])), holding: [] },
    turnDeadline: null,
    startedAt: now,
    winner: null,
    history: [],
  };
}

// ---------- queries ----------

export const player = (s: State, id: string): PlayerState | undefined => s.players.find((p) => p.id === id);
const req = (s: State, id: string): PlayerState => player(s, id) ?? fail('unknownPlayer', 'Unbekannter Spieler');
export const activePlayers = (s: State): PlayerState[] => s.players.filter((p) => !p.eliminated);

/** May `id` touch / throw the dice right now? (the single dice-lock rule, used by host and clients) */
export function diceUnlockedFor(s: State, id: string): boolean {
  return s.current === id && DICE_UNLOCKED_PHASES.includes(s.phase) && !s.debt && !s.auction && !s.decision;
}

/** Players who still have to throw their single starting-order die. */
export function orderContenders(s: State): string[] {
  if (s.phase !== 'STARTING_ORDER' || !s.startOrder) return [];
  return s.startOrder.buckets.filter((b) => b.length > 1).flat();
}
export function orderDieUnlockedFor(s: State, id: string): boolean {
  return orderContenders(s).includes(id) && s.startOrder!.rolls[id] === null;
}

export function ownedBy(s: State, id: string): number[] {
  return s.owners.flatMap((o, i) => (o === id ? [i] : []));
}

export function ownsGroup(s: State, id: string, group: string): boolean {
  return groupMembers(group).every((i) => s.owners[i] === id);
}

export function rentFor(s: State, index: number, diceTotal: number, mod: State['rentMod'] = null): number {
  const f = fieldAt(index);
  const owner = s.owners[index];
  if (!owner || !isOwnable(f) || s.mortgaged[index]) return 0;
  if (f.kind === 'street') {
    const lvl = s.buildings[index]!;
    if (lvl > 0) return f.rent[lvl]!;
    return ownsGroup(s, owner, f.group) ? f.rent[0] * 2 : f.rent[0];
  }
  if (f.kind === 'station') {
    const n = FIELDS.filter((g) => g.kind === 'station' && s.owners[g.index] === owner).length;
    return f.rent[n - 1]! * (mod === 'double' ? 2 : 1);
  }
  const n = FIELDS.filter((g) => g.kind === 'utility' && s.owners[g.index] === owner).length;
  return diceTotal * (mod === 'tenX' ? 10 : f.multipliers[n - 1]!);
}

export function unmortgageCost(s: State, f: OwnableField): number {
  return Math.ceil(f.mortgage * (1 + s.settings.mortgageInterestPercent / 100));
}

export function netWorth(s: State, id: string): number {
  const p = player(s, id);
  if (!p || p.eliminated) return 0;
  let w = p.cash;
  for (const i of ownedBy(s, id)) {
    const f = fieldAt(i) as OwnableField;
    w += s.mortgaged[i] ? f.price - f.mortgage : f.price;
    if (f.kind === 'street') {
      const lvl = s.buildings[i]!;
      w += lvl === 5 ? 4 * f.houseCost + f.hotelCost : lvl * f.houseCost;
    }
  }
  return w;
}

/** Earliest host time at which a `tick` is due (timed phase, auction timer, turn timer), or null. */
export function nextWakeAt(s: State): number | null {
  if (s.phase === 'GAME_OVER') return null;
  const t = [s.phaseEndsAt, s.turnDeadline].filter((x): x is number => x !== null);
  return t.length ? Math.min(...t) : null;
}

/** Why is something possible / not — used by the UI to grey out buttons with a reason. */
export function canBuild(s: State, id: string, index: number): string | null {
  return explain(() => checkBuild(s, id, index));
}
export function canSell(s: State, id: string, index: number): string | null {
  return explain(() => checkSell(s, id, index));
}
export function canMortgage(s: State, id: string, index: number): string | null {
  return explain(() => checkMortgage(s, id, index));
}
export function canUnmortgage(s: State, id: string, index: number): string | null {
  return explain(() => checkUnmortgage(s, id, index));
}
function explain(f: () => void): string | null {
  try {
    f();
    return null;
  } catch (e) {
    if (e instanceof Fail) return e.message;
    throw e;
  }
}

// ---------- apply ----------

interface Ctx {
  s: State;
  ev: GameEvent[];
  rng: Rng;
  now: number;
}

export function applyAction(state: State, actor: string, action: Action, rng: Rng, now: number): ApplyResult {
  if (state.phase === 'GAME_OVER') return { error: 'gameOver', message: 'Das Spiel ist vorbei.' };
  if (action.seq !== state.seq) return { error: 'stale', message: 'Veraltete Aktion.' };
  const s = structuredClone(state) as State;
  const c: Ctx = { s, ev: [], rng, now };
  try {
    run(c, actor, action);
  } catch (e) {
    if (e instanceof Fail) return { error: e.code, message: e.message };
    throw e;
  }
  s.seq++;
  for (const event of c.ev) s.history.push({ seq: s.seq, turnId: s.turnId, at: now, event });
  if (s.history.length > HISTORY_CAP) s.history.splice(0, s.history.length - HISTORY_CAP);
  return { state: s, events: c.ev };
}

function run(c: Ctx, actor: string, a: Action): void {
  const { s } = c;
  if (a.type === 'tick' || a.type === 'disconnect') {
    if (actor !== HOST_ACTOR) fail('notAllowed', 'Nur der Host.');
    return a.type === 'tick' ? tick(c) : onDisconnect(c, a.player);
  }
  const me = req(s, actor);
  if (me.eliminated) fail('notAllowed', 'Du bist ausgeschieden.');

  switch (a.type) {
    // ----- starting order -----
    case 'orderGrab': {
      if (!orderDieUnlockedFor(s, actor)) fail('diceLocked', 'Dein Würfel ist gerade gesperrt.');
      if (!s.startOrder!.holding.includes(actor)) s.startOrder!.holding.push(actor);
      return;
    }
    case 'orderCancelGrab': {
      if (s.phase !== 'STARTING_ORDER') fail('wrongPhase', 'Nicht jetzt.');
      s.startOrder!.holding = s.startOrder!.holding.filter((x) => x !== actor);
      return;
    }
    case 'orderThrow':
      return orderThrow(c, actor, a.throw);

    // ----- dice -----
    case 'grab': {
      if (!diceUnlockedFor(s, actor)) fail('diceLocked', 'Die Würfel sind gerade gesperrt.');
      s.grabFrom = s.phase;
      setPhase(c, 'HOLDING_DICE', null);
      s.holder = actor;
      c.ev.push({ type: 'diceGrabbed', player: actor });
      return;
    }
    case 'cancelGrab': {
      if (s.phase !== 'HOLDING_DICE' || s.holder !== actor) fail('wrongPhase', 'Du hältst die Würfel nicht.');
      releaseGrab(c, actor);
      return;
    }
    case 'throw': {
      const holding = s.phase === 'HOLDING_DICE' && s.holder === actor;
      if (!holding && !diceUnlockedFor(s, actor)) fail('diceLocked', 'Die Würfel sind gerade gesperrt.');
      if (a.rollId !== s.rollId) fail('stale', 'Dieser Wurf ist schon vorbei.');
      return commitThrow(c, actor, a.throw);
    }

    case 'dismissCard': {
      if (s.phase !== 'DISPLAYING_CARD' || s.card?.player !== actor) fail('wrongPhase', 'Keine Karte offen.');
      return applyCard(c);
    }

    // ----- jail -----
    case 'payJailFine': {
      mustBeCurrent(s, actor);
      if (s.phase !== 'JAIL_DECISION') fail('wrongPhase', 'Du bist nicht im Gefängnis.');
      if (me.cash < s.settings.jailFine) fail('insufficientFunds', 'Nicht genug Geld.');
      transfer(c, actor, BANK, s.settings.jailFine, 'jailFine');
      me.inJail = false;
      me.jailTurns = 0;
      c.ev.push({ type: 'leftJail', player: actor, how: 'fine' });
      readyToRoll(c);
      return;
    }
    case 'useJailCard': {
      mustBeCurrent(s, actor);
      if (s.phase !== 'JAIL_DECISION') fail('wrongPhase', 'Du bist nicht im Gefängnis.');
      const deck = me.jailCards.shift() ?? fail('notAllowed', 'Du hast keine Freikarte.');
      returnJailCard(s, deck);
      me.inJail = false;
      me.jailTurns = 0;
      c.ev.push({ type: 'leftJail', player: actor, how: 'card' });
      readyToRoll(c);
      return;
    }

    // ----- purchase / auction -----
    case 'buy': {
      const d = buyDecision(s, actor);
      if (!d.canAfford) fail('insufficientFunds', 'Nicht genug Geld.');
      transfer(c, actor, BANK, d.price, 'purchase', d.space);
      s.owners[d.space] = actor;
      s.buildings[d.space] = 0;
      c.ev.push({ type: 'bought', player: actor, space: d.space, price: d.price });
      s.decision = null;
      return finishResolution(c);
    }
    case 'startAuction': {
      const d = buyDecision(s, actor);
      if (!d.auctionAllowed) fail('notAllowed', 'Auktion ist nicht möglich.');
      s.decision = null;
      return startAuction(c, d.space);
    }
    case 'skipBuy': {
      const d = buyDecision(s, actor);
      if (!d.skipAllowed) fail('notAllowed', 'Ohne Hausregel muss versteigert werden.');
      s.decision = null;
      c.ev.push({ type: 'buySkipped', player: actor, space: d.space });
      return finishResolution(c);
    }
    case 'bid':
      return bid(c, actor, a.amount);
    case 'passAuction':
      return passAuction(c, actor);

    // ----- turn end -----
    case 'endTurn': {
      mustBeCurrent(s, actor);
      if (s.phase !== 'READY_TO_END_TURN') fail('wrongPhase', 'Du kannst den Zug noch nicht beenden.');
      return nextTurn(c);
    }

    // ----- management -----
    case 'build':
      return build(c, actor, a.space);
    case 'sellBuilding':
      return sellBuilding(c, actor, a.space);
    case 'mortgage':
      return mortgage(c, actor, a.space);
    case 'unmortgage':
      return unmortgage(c, actor, a.space);

    // ----- trades -----
    case 'proposeTrade':
      return proposeTrade(c, actor, a.to, a.give, a.get);
    case 'acceptTrade':
      return acceptTrade(c, actor, a.tradeId);
    case 'declineTrade': {
      const t = s.trades.find((x) => x.id === a.tradeId && x.to === actor) ?? fail('notFound', 'Angebot nicht gefunden.');
      s.trades = s.trades.filter((x) => x !== t);
      c.ev.push({ type: 'tradeDeclined', trade: t });
      return;
    }
    case 'cancelTrade': {
      const t = s.trades.find((x) => x.id === a.tradeId && x.from === actor) ?? fail('notFound', 'Angebot nicht gefunden.');
      s.trades = s.trades.filter((x) => x !== t);
      c.ev.push({ type: 'tradeCancelled', trade: t });
      return;
    }

    // ----- debt -----
    case 'payDebt': {
      const d = s.debt;
      if (!d || d.debtor !== actor) fail('wrongPhase', 'Keine offene Schuld.');
      if (me.cash < d!.amount) fail('insufficientFunds', 'Noch nicht genug Geld.');
      s.debt = null;
      s.decision = null;
      for (const p of d!.payees) transfer(c, actor, p.to, p.amount, d!.reason, d!.space);
      if (d!.after?.kind === 'jailMove') {
        me.inJail = false;
        me.jailTurns = 0;
        c.ev.push({ type: 'leftJail', player: actor, how: 'forcedFine' });
        return walk(c, actor, d!.after.total, 'dice');
      }
      return finishResolution(c);
    }
    case 'declareBankruptcy': {
      const d = s.debt;
      if (!d || d.debtor !== actor) fail('wrongPhase', 'Keine offene Schuld.');
      return bankrupt(c, actor, d!);
    }
  }
  fail('invalid', 'Unbekannte Aktion.');
}

function mustBeCurrent(s: State, id: string): void {
  if (s.current !== id) fail('notYourTurn', 'Du bist nicht am Zug.');
}

// ---------- phases ----------

function setPhase(c: Ctx, phase: Phase, durationMs: number | null): void {
  const { s, now } = c;
  s.phase = phase;
  s.phaseStartedAt = now;
  s.phaseEndsAt = durationMs === null ? null : now + durationMs;
  s.turnDeadline = null;
  if (s.settings.turnTimerSeconds > 0 && ['READY_TO_ROLL', 'JAIL_DECISION', 'AWAITING_PLAYER_DECISION', 'READY_TO_END_TURN', 'HOLDING_DICE', 'DISPLAYING_CARD'].includes(phase)) {
    s.turnDeadline = now + s.settings.turnTimerSeconds * 1000;
  }
  c.ev.push({ type: 'phase', phase, endsAt: s.phaseEndsAt });
}

const speed = (s: State) => s.settings.animationSpeed;

function tick(c: Ctx): void {
  const { s, now } = c;
  // turn timer: auto-play the current player's pending decision
  if (s.turnDeadline !== null && now >= s.turnDeadline && (s.phaseEndsAt === null || now < s.phaseEndsAt)) {
    const draft = timeoutDraft(s);
    if (draft) return run(c, s.phase === 'ACTIVE_AUCTION' ? HOST_ACTOR : s.current, { ...draft, seq: s.seq } as Action);
  }
  if (s.phaseEndsAt === null || now < s.phaseEndsAt) fail('wrongPhase', 'Noch nicht fällig.');
  switch (s.phase) {
    case 'GAME_LOADING':
      return announce(c);
    case 'TURN_ANNOUNCEMENT': {
      const me = req(s, s.current);
      if (me.inJail) {
        setPhase(c, 'JAIL_DECISION', null);
        return;
      }
      return readyToRoll(c);
    }
    case 'EXTRA_ROLL_ANNOUNCEMENT':
      return readyToRoll(c);
    case 'DICE_ROLLING':
      return resolveRoll(c);
    case 'DISPLAYING_MOVEMENT_PATH':
      if (s.path!.teleport) return arrive(c);
      setPhase(c, 'CHARACTER_MOVING', moveDuration(speed(s), s.path!));
      return;
    case 'CHARACTER_MOVING':
      return arrive(c);
    case 'CHARACTER_LANDING':
      return resolveField(c);
    case 'DISPLAYING_CARD':
      return applyCard(c);
    case 'ACTIVE_AUCTION':
      return closeAuction(c);
    default:
      fail('wrongPhase', 'Nichts zu tun.');
  }
}

/** What auto-play does for the current player when the turn timer runs out (or after a long disconnect). */
export function timeoutDraft(s: State): ActionDraft | null {
  switch (s.phase) {
    case 'READY_TO_ROLL':
    case 'JAIL_DECISION':
    case 'HOLDING_DICE':
      return { type: 'throw', rollId: s.rollId };
    case 'DISPLAYING_CARD':
      return { type: 'dismissCard' };
    case 'AWAITING_PLAYER_DECISION':
      if (s.decision?.kind === 'buy') return s.decision.skipAllowed ? { type: 'skipBuy' } : { type: 'startAuction' };
      if (s.debt) return s.players.find((p) => p.id === s.debt!.debtor)!.cash >= s.debt.amount ? { type: 'payDebt' } : { type: 'declareBankruptcy' };
      return null;
    case 'READY_TO_END_TURN':
      return { type: 'endTurn' };
    default:
      return null;
  }
}

function announce(c: Ctx): void {
  const { s } = c;
  s.turnId++;
  s.dice = null;
  s.doublesCount = 0;
  s.rollAgain = false;
  s.path = null;
  s.card = null;
  s.rentMod = null;
  c.ev.push({ type: 'turnStarted', player: s.current, turnId: s.turnId });
  setPhase(c, 'TURN_ANNOUNCEMENT', ms(speed(s), BASE_MS.announcement));
}

function readyToRoll(c: Ctx): void {
  c.s.holder = null;
  c.s.grabFrom = null;
  setPhase(c, 'READY_TO_ROLL', null);
}

function releaseGrab(c: Ctx, id: string): void {
  const { s } = c;
  const back = s.grabFrom ?? 'READY_TO_ROLL';
  s.holder = null;
  s.grabFrom = null;
  setPhase(c, back, null);
  c.ev.push({ type: 'diceReleased', player: id, cancelled: true });
}

function onDisconnect(c: Ctx, id: string): void {
  const { s } = c;
  if (s.phase === 'HOLDING_DICE' && s.holder === id) return releaseGrab(c, id);
  if (s.phase === 'STARTING_ORDER' && s.startOrder?.holding.includes(id)) {
    s.startOrder.holding = s.startOrder.holding.filter((x) => x !== id);
    return;
  }
  fail('wrongPhase', 'Nichts abzubrechen.');
}

// ---------- starting order ----------

function orderThrow(c: Ctx, id: string, recorded: unknown): void {
  const { s } = c;
  if (!orderDieUnlockedFor(s, id)) fail('diceLocked', 'Dein Würfel ist gerade gesperrt.');
  const so = s.startOrder!;
  const value = c.rng.int(1, 6);
  so.rolls[id] = value;
  so.holding = so.holding.filter((x) => x !== id);
  c.ev.push({ type: 'orderRolled', player: id, value, ...(recorded ? { throw: recorded as never } : {}) });
  const contenders = orderContenders(s);
  if (contenders.some((p) => so.rolls[p] === null)) return;
  // everyone in this round threw: split every tied bucket by value (high first)
  const next: string[][] = [];
  for (const b of so.buckets) {
    if (b.length === 1) {
      next.push(b);
      continue;
    }
    const byVal = new Map<number, string[]>();
    for (const p of b) byVal.set(so.rolls[p]!, [...(byVal.get(so.rolls[p]!) ?? []), p]);
    for (const v of [...byVal.keys()].sort((x, y) => y - x)) {
      const grp = byVal.get(v)!;
      next.push(grp);
      if (grp.length > 1) c.ev.push({ type: 'orderTie', players: grp, value: v });
    }
  }
  so.buckets = next;
  for (const p of Object.keys(so.rolls)) if (next.some((b) => b.length > 1 && b.includes(p))) so.rolls[p] = null;
  if (next.every((b) => b.length === 1)) {
    s.order = next.flat();
    s.current = s.order[0]!;
    c.ev.push({ type: 'orderDecided', order: s.order });
    setPhase(c, 'GAME_LOADING', ms(speed(s), BASE_MS.intro));
  }
}

// ---------- rolling and moving ----------

function commitThrow(c: Ctx, id: string, recorded: unknown): void {
  const { s } = c;
  const d1 = c.rng.int(1, 6);
  const d2 = c.rng.int(1, 6);
  s.dice = [d1, d2];
  const rollId = s.rollId;
  s.rollId++;
  if (s.grabFrom === null) s.grabFrom = s.phase; // thrown with button/space straight from the ready phase
  const from = s.grabFrom;
  s.holder = null;
  c.ev.push({ type: 'diceReleased', player: id, cancelled: false });
  c.ev.push({ type: 'diceRolled', player: id, dice: [d1, d2], doubles: d1 === d2, rollId, ...(recorded ? { throw: recorded as never } : {}) });
  setPhase(c, 'DICE_ROLLING', ms(speed(s), BASE_MS.diceRoll));
  // remember where the throw came from (jail roll vs normal roll)
  s.grabFrom = from;
}

function resolveRoll(c: Ctx): void {
  const { s } = c;
  const me = req(s, s.current);
  const [d1, d2] = s.dice!;
  const total = d1 + d2;
  const doubles = d1 === d2;
  const fromJail = s.grabFrom === 'JAIL_DECISION';
  s.grabFrom = null;
  if (fromJail) {
    if (doubles) {
      me.inJail = false;
      me.jailTurns = 0;
      c.ev.push({ type: 'leftJail', player: me.id, how: 'doubles' });
      s.rollAgain = false; // doubles that open the cell do not give another roll
      return walk(c, me.id, total, 'dice');
    }
    me.jailTurns++;
    c.ev.push({ type: 'jailRollFailed', player: me.id, jailTurns: me.jailTurns });
    if (me.jailTurns >= s.settings.maxJailTurns) {
      // last attempt failed: pay the fine (perhaps after raising money), then walk
      const fine = s.settings.jailFine;
      if (me.cash < fine) {
        return openDebt(c, { debtor: me.id, amount: fine, payees: [{ to: BANK, amount: fine }], reason: 'jailFine', after: { kind: 'jailMove', total } });
      }
      transfer(c, me.id, BANK, fine, 'jailFine');
      me.inJail = false;
      me.jailTurns = 0;
      c.ev.push({ type: 'leftJail', player: me.id, how: 'forcedFine' });
      return walk(c, me.id, total, 'dice');
    }
    setPhase(c, 'READY_TO_END_TURN', null);
    return;
  }
  if (doubles) {
    s.doublesCount++;
    if (s.doublesCount >= s.settings.maxDoubles) {
      s.rollAgain = false;
      return sendToJail(c, me.id, 'tripleDoubles');
    }
  }
  s.rollAgain = doubles;
  walk(c, me.id, total, 'dice');
}

function walk(c: Ctx, id: string, n: number, reason: MovePath['reason']): void {
  const me = req(c.s, id);
  const dir: 1 | -1 = n < 0 ? -1 : 1;
  const steps: number[] = [];
  let pos = me.position;
  let passesGo = false;
  for (let k = 0; k < Math.abs(n); k++) {
    pos = (pos + dir + FIELD_COUNT) % FIELD_COUNT;
    if (dir === 1 && pos === 0) passesGo = true;
    steps.push(pos);
  }
  showPath(c, { from: me.position, to: pos, steps, dir, passesGo, reason, teleport: false });
}

function walkTo(c: Ctx, id: string, target: number): void {
  const me = req(c.s, id);
  const n = (target - me.position + FIELD_COUNT) % FIELD_COUNT || FIELD_COUNT;
  walk(c, id, n, 'card');
}

function sendToJail(c: Ctx, id: string, reason: 'space' | 'card' | 'tripleDoubles'): void {
  const me = req(c.s, id);
  c.ev.push({ type: 'sentToJail', player: id, reason });
  c.s.rollAgain = false;
  showPath(c, { from: me.position, to: JAIL_INDEX, steps: [], dir: 1, passesGo: false, reason: 'jail', teleport: true });
}

function showPath(c: Ctx, path: MovePath): void {
  c.s.path = path;
  c.ev.push({ type: 'pathShown', player: c.s.current, path });
  setPhase(c, 'DISPLAYING_MOVEMENT_PATH', ms(speed(c.s), BASE_MS.path));
}

function arrive(c: Ctx): void {
  const { s } = c;
  const me = req(s, s.current);
  const path = s.path!;
  me.position = path.to;
  c.ev.push({ type: 'arrived', player: me.id, space: path.to });
  if (path.reason === 'jail') {
    me.inJail = true;
    me.jailTurns = 0;
    s.doublesCount = 0;
    setPhase(c, 'CHARACTER_LANDING', ms(speed(s), BASE_MS.landing));
    return;
  }
  if (path.passesGo) transfer(c, BANK, me.id, s.settings.goSalary, 'go', 0);
  setPhase(c, 'CHARACTER_LANDING', ms(speed(s), BASE_MS.landing));
}

// ---------- field resolution (only after the landing animation) ----------

function resolveField(c: Ctx): void {
  const { s } = c;
  const me = req(s, s.current);
  const path = s.path;
  s.path = null;
  if (path?.reason === 'jail') return finishResolution(c);
  const f = fieldAt(me.position);
  const mod = s.rentMod;
  s.rentMod = null;
  if (isOwnable(f)) {
    const owner = s.owners[f.index];
    if (!owner) {
      const canAfford = me.cash >= f.price;
      s.decision = {
        kind: 'buy', space: f.index, price: f.price, canAfford,
        auctionAllowed: true,
        skipAllowed: s.settings.optionalAuction,
      };
      setPhase(c, 'AWAITING_PLAYER_DECISION', null);
      return;
    }
    if (owner !== me.id && !s.mortgaged[f.index]) {
      const ownerP = req(s, owner);
      if (s.settings.noRentInJail && ownerP.inJail) return finishResolution(c);
      const total = (s.dice?.[0] ?? 0) + (s.dice?.[1] ?? 0);
      const rent = rentFor(s, f.index, total, mod);
      if (rent > 0) return charge(c, me.id, [{ to: owner, amount: rent }], 'rent', f.index);
    }
    return finishResolution(c);
  }
  switch (f.kind) {
    case 'card':
      return drawCard(c, f.deck);
    case 'tax':
      return charge(c, me.id, [{ to: BANK, amount: f.amount }], 'tax', f.index);
    case 'goToJail':
      return sendToJail(c, me.id, 'space');
    default:
      return finishResolution(c);
  }
}

/** Everything of this landing is done: extra roll, or end of turn. */
function finishResolution(c: Ctx): void {
  const { s } = c;
  if (s.phase === 'GAME_OVER') return;
  const me = req(s, s.current);
  if (me.eliminated) return nextTurn(c);
  if (s.rollAgain && !me.inJail) {
    s.rollAgain = false;
    c.ev.push({ type: 'extraRoll', player: me.id });
    setPhase(c, 'EXTRA_ROLL_ANNOUNCEMENT', ms(speed(s), BASE_MS.extraRoll));
    return;
  }
  s.rollAgain = false;
  setPhase(c, 'READY_TO_END_TURN', null);
}

function nextTurn(c: Ctx): void {
  const { s } = c;
  c.ev.push({ type: 'turnEnded', player: s.current });
  if (checkGameEnd(c)) return;
  const idx = s.order.indexOf(s.current);
  for (let k = 1; k <= s.order.length; k++) {
    const id = s.order[(idx + k) % s.order.length]!;
    if (!req(s, id).eliminated) {
      s.current = id;
      break;
    }
  }
  s.decision = null;
  s.debt = null;
  announce(c);
}

function checkGameEnd(c: Ctx): boolean {
  const { s, now } = c;
  const alive = activePlayers(s);
  const timeUp = s.settings.timeLimitMinutes > 0 && now >= s.startedAt + s.settings.timeLimitMinutes * 60_000;
  if (alive.length > 1 && !timeUp) return false;
  const ranking = alive.map((p) => ({ player: p.id, netWorth: netWorth(s, p.id) })).sort((a, b) => b.netWorth - a.netWorth);
  s.winner = ranking[0]!.player;
  c.ev.push({ type: 'gameOver', winner: s.winner, ranking });
  setPhase(c, 'GAME_OVER', null);
  s.turnDeadline = null;
  return true;
}

// ---------- cards ----------

function drawCard(c: Ctx, deck: DeckId): void {
  const { s } = c;
  const d = s.decks[deck];
  if (d.draw.length === 0) {
    d.draw = c.rng.shuffle(d.discard);
    d.discard = [];
  }
  const cardId = d.draw.shift()!;
  const card = findCard(deck, cardId)!;
  s.card = { deck, cardId, player: s.current };
  c.ev.push({ type: 'cardDrawn', player: s.current, deck, cardId });
  setPhase(c, 'DISPLAYING_CARD', cardDuration(speed(s), card.title.length + cardText(card, s.settings.currency).length));
}

function applyCard(c: Ctx): void {
  const { s } = c;
  const shown = s.card!;
  const card = findCard(shown.deck, shown.cardId) as Card;
  const me = req(s, shown.player);
  s.card = null;
  c.ev.push({ type: 'cardDismissed', player: me.id, deck: shown.deck, cardId: shown.cardId });
  const e = card.effect;
  if (e.kind === 'jailCard') {
    me.jailCards.push(shown.deck);
    c.ev.push({ type: 'jailCardGained', player: me.id, deck: shown.deck });
  } else {
    s.decks[shown.deck].discard.push(shown.cardId);
  }
  const others = activePlayers(s).filter((p) => p.id !== me.id);
  switch (e.kind) {
    case 'jailCard':
      return finishResolution(c);
    case 'moveTo':
      return walkTo(c, me.id, e.space);
    case 'moveBy':
      return walk(c, me.id, e.n, 'card');
    case 'nearest': {
      for (let k = 1; k <= FIELD_COUNT; k++) {
        const f = fieldAt(me.position + k);
        if (f.kind === e.target) {
          s.rentMod = e.target === 'station' ? 'double' : 'tenX';
          return walkTo(c, me.id, f.index);
        }
      }
      return finishResolution(c);
    }
    case 'collect':
      transfer(c, BANK, me.id, e.amount, 'card');
      return finishResolution(c);
    case 'pay':
      return charge(c, me.id, [{ to: BANK, amount: e.amount }], 'card');
    case 'payEach':
      return charge(c, me.id, others.map((p) => ({ to: p.id, amount: e.amount })), 'card');
    case 'collectEach':
      // a player who cannot pay in full gives what they have (they are never bankrupted by a gift)
      for (const p of others) {
        const amt = Math.min(e.amount, p.cash);
        if (amt > 0) transfer(c, p.id, me.id, amt, 'card');
      }
      return finishResolution(c);
    case 'repairs': {
      let cost = 0;
      for (const i of ownedBy(s, me.id)) {
        const lvl = s.buildings[i]!;
        cost += lvl === 5 ? e.perHotel : lvl * e.perHouse;
      }
      if (cost === 0) return finishResolution(c);
      return charge(c, me.id, [{ to: BANK, amount: cost }], 'card');
    }
    case 'goToJail':
      return sendToJail(c, me.id, 'card');
  }
}

function returnJailCard(s: State, deck: DeckId): void {
  const id = s.decks[deck].draw.concat(s.decks[deck].discard);
  const card = DECKS[deck].find((x) => x.effect.kind === 'jailCard' && !id.includes(x.id) && x.id);
  if (card) s.decks[deck].discard.push(card.id);
}

// ---------- money ----------

function transfer(c: Ctx, from: Party, to: Party, amount: number, reason: PayReason, space?: number): void {
  if (amount <= 0) return;
  const { s } = c;
  if (from === BANK) s.bankBalance -= amount;
  else req(s, from).cash -= amount;
  if (to === BANK) s.bankBalance += amount;
  else req(s, to).cash += amount;
  c.ev.push({ type: 'paid', from, to, amount, reason, ...(space !== undefined ? { space } : {}) });
}

/** Charge the current player; opens a debt (raise money or go bankrupt) when cash is short. */
function charge(c: Ctx, debtor: string, payees: Debt['payees'], reason: PayReason, space?: number): void {
  const me = req(c.s, debtor);
  const amount = payees.reduce((a, p) => a + p.amount, 0);
  if (amount <= 0) return finishResolution(c);
  if (me.cash >= amount) {
    for (const p of payees) transfer(c, debtor, p.to, p.amount, reason, space);
    return finishResolution(c);
  }
  openDebt(c, { debtor, amount, payees, reason, ...(space !== undefined ? { space } : {}), after: null });
}

function openDebt(c: Ctx, d: Debt): void {
  c.s.debt = d;
  c.s.decision = { kind: 'debt', amount: d.amount };
  setPhase(c, 'AWAITING_PLAYER_DECISION', null);
}

function bankrupt(c: Ctx, id: string, d: Debt): void {
  const { s } = c;
  const me = req(s, id);
  const creditor: Party = d.payees.length === 1 && d.payees[0]!.to !== BANK ? d.payees[0]!.to : BANK;
  c.ev.push({ type: 'bankrupt', player: id, creditor });
  // buildings go back to the bank at half price (to the debtor, then on)
  for (const i of ownedBy(s, id)) {
    const f = fieldAt(i);
    const lvl = s.buildings[i]!;
    if (f.kind === 'street' && lvl > 0) {
      const proceeds = Math.floor((lvl === 5 ? 4 * f.houseCost + f.hotelCost : lvl * f.houseCost) / 2);
      if (lvl === 5) s.hotelsLeft++;
      else s.housesLeft += lvl;
      s.buildings[i] = 0;
      transfer(c, BANK, id, proceeds, 'sellBuilding', i);
    }
  }
  if (me.cash > 0) transfer(c, id, creditor, me.cash, 'bankruptcy');
  for (const i of ownedBy(s, id)) {
    if (creditor === BANK) {
      s.owners[i] = null;
      s.mortgaged[i] = false;
      c.ev.push({ type: 'propertyReturnedToBank', space: i });
    } else {
      s.owners[i] = creditor;
      c.ev.push({ type: 'propertyTransferred', from: id, to: creditor, space: i, reason: 'bankruptcy' });
    }
  }
  for (const deck of me.jailCards) {
    if (creditor === BANK) returnJailCard(s, deck);
    else req(s, creditor).jailCards.push(deck);
  }
  me.jailCards = [];
  me.eliminated = true;
  me.inJail = false;
  s.debt = null;
  s.decision = null;
  s.trades = s.trades.filter((t) => t.from !== id && t.to !== id);
  if (s.current === id) return nextTurn(c);
  checkGameEnd(c);
}

// ---------- purchase / auction ----------

function buyDecision(s: State, id: string) {
  mustBeCurrent(s, id);
  if (s.phase !== 'AWAITING_PLAYER_DECISION' || s.decision?.kind !== 'buy') fail('wrongPhase', 'Gerade gibt es nichts zu kaufen.');
  const d = s.decision as Extract<NonNullable<State['decision']>, { kind: 'buy' }>;
  return { ...d, canAfford: req(s, id).cash >= d.price };
}

function startAuction(c: Ctx, space: number): void {
  const { s } = c;
  const participants = activePlayers(s).map((p) => p.id);
  s.auction = { space, currentBid: 0, highBidder: null, passed: [], participants };
  c.ev.push({ type: 'auctionStarted', space, participants });
  setPhase(c, 'ACTIVE_AUCTION', s.settings.auctionSeconds > 0 ? s.settings.auctionSeconds * 1000 : null);
}

function bid(c: Ctx, id: string, amount: number): void {
  const { s } = c;
  const a = s.auction;
  if (s.phase !== 'ACTIVE_AUCTION' || !a) fail('wrongPhase', 'Keine Auktion.');
  if (!a!.participants.includes(id) || a!.passed.includes(id)) fail('notAllowed', 'Du bietest nicht mehr mit.');
  if (!Number.isInteger(amount) || amount <= a!.currentBid) fail('invalid', 'Das Gebot muss höher sein.');
  if (amount > req(s, id).cash) fail('insufficientFunds', 'So viel Geld hast du nicht.');
  a!.currentBid = amount;
  a!.highBidder = id;
  c.ev.push({ type: 'auctionBid', player: id, amount });
  if (s.settings.auctionSeconds > 0) s.phaseEndsAt = c.now + s.settings.auctionSeconds * 1000;
  maybeCloseAuction(c);
}

function passAuction(c: Ctx, id: string): void {
  const { s } = c;
  const a = s.auction;
  if (s.phase !== 'ACTIVE_AUCTION' || !a) fail('wrongPhase', 'Keine Auktion.');
  if (!a!.participants.includes(id) || a!.passed.includes(id)) fail('notAllowed', 'Du bietest nicht mehr mit.');
  if (a!.highBidder === id) fail('notAllowed', 'Du hast das höchste Gebot.');
  a!.passed.push(id);
  c.ev.push({ type: 'auctionPassed', player: id });
  maybeCloseAuction(c);
}

function maybeCloseAuction(c: Ctx): void {
  const a = c.s.auction!;
  const left = a.participants.filter((p) => !a.passed.includes(p));
  if (left.length === 0 || (left.length === 1 && a.highBidder === left[0])) closeAuction(c);
}

function closeAuction(c: Ctx): void {
  const { s } = c;
  const a = s.auction!;
  s.auction = null;
  if (a.highBidder) {
    transfer(c, a.highBidder, BANK, a.currentBid, 'auction', a.space);
    s.owners[a.space] = a.highBidder;
    s.buildings[a.space] = 0;
    c.ev.push({ type: 'auctionWon', player: a.highBidder, space: a.space, price: a.currentBid });
  } else {
    c.ev.push({ type: 'auctionNoSale', space: a.space });
  }
  finishResolution(c);
}

// ---------- management ----------

const MANAGE_BLOCKED: Phase[] = ['STARTING_ORDER', 'GAME_LOADING', 'GAME_OVER'];

function street(s: State, id: string, index: number): StreetField {
  if (MANAGE_BLOCKED.includes(s.phase)) fail('wrongPhase', 'Gerade nicht möglich.');
  const f = FIELDS[index];
  if (!f || f.kind !== 'street') fail('invalid', 'Das ist keine Straße.');
  if (s.owners[index] !== id) fail('notOwner', 'Die Straße gehört dir nicht.');
  return f as StreetField;
}

function checkBuild(s: State, id: string, index: number): { f: StreetField; hotel: boolean } {
  const f = street(s, id, index);
  const lvl = s.buildings[index]!;
  if (lvl >= 5) fail('notAllowed', 'Hier steht schon ein Hotel.');
  if (s.settings.requireFullGroup && !ownsGroup(s, id, f.group)) fail('notAllowed', 'Dir fehlt noch die ganze Farbgruppe.');
  if (groupMembers(f.group).some((i) => s.mortgaged[i])) fail('notAllowed', 'Eine Straße der Gruppe ist belastet.');
  if (!s.settings.freeBuilding) {
    const min = Math.min(...groupMembers(f.group).map((i) => s.buildings[i]!));
    if (lvl > min) fail('notAllowed', 'Baue gleichmäßig in der Farbgruppe.');
  }
  const hotel = lvl === 4;
  if (hotel ? s.hotelsLeft <= 0 : s.housesLeft <= 0) fail('noSupply', hotel ? 'Keine Hotels mehr in der Bank.' : 'Keine Häuser mehr in der Bank.');
  const cost = hotel ? f.hotelCost : f.houseCost;
  if (req(s, id).cash < cost) fail('insufficientFunds', 'Nicht genug Geld.');
  return { f, hotel };
}

function build(c: Ctx, id: string, index: number): void {
  const { s } = c;
  const { f, hotel } = checkBuild(s, id, index);
  transfer(c, id, BANK, hotel ? f.hotelCost : f.houseCost, 'build', index);
  if (hotel) {
    s.hotelsLeft--;
    s.housesLeft += 4;
  } else s.housesLeft--;
  s.buildings[index]!++;
  c.ev.push({ type: 'built', player: id, space: index, level: s.buildings[index]! });
}

function checkSell(s: State, id: string, index: number): StreetField {
  const f = street(s, id, index);
  const lvl = s.buildings[index]!;
  if (lvl === 0) fail('notAllowed', 'Hier gibt es nichts zu verkaufen.');
  if (!s.settings.freeBuilding) {
    const max = Math.max(...groupMembers(f.group).map((i) => s.buildings[i]!));
    if (lvl < max) fail('notAllowed', 'Verkaufe gleichmäßig in der Farbgruppe.');
  }
  return f;
}

function sellBuilding(c: Ctx, id: string, index: number): void {
  const { s } = c;
  const f = checkSell(s, id, index);
  const lvl = s.buildings[index]!;
  let proceeds: number;
  if (lvl === 5) {
    proceeds = Math.floor(f.hotelCost / 2);
    s.hotelsLeft++;
    if (s.housesLeft >= 4) {
      s.housesLeft -= 4;
      s.buildings[index] = 4;
    } else {
      // not enough houses in the bank to step down: the hotel is sold off entirely
      proceeds += Math.floor((4 * f.houseCost) / 2);
      s.buildings[index] = 0;
    }
  } else {
    proceeds = Math.floor(f.houseCost / 2);
    s.housesLeft++;
    s.buildings[index] = lvl - 1;
  }
  transfer(c, BANK, id, proceeds, 'sellBuilding', index);
  c.ev.push({ type: 'soldBuilding', player: id, space: index, level: s.buildings[index]!, proceeds });
}

function ownable(s: State, id: string, index: number): OwnableField {
  if (MANAGE_BLOCKED.includes(s.phase)) fail('wrongPhase', 'Gerade nicht möglich.');
  const f = FIELDS[index];
  if (!f || !isOwnable(f)) fail('invalid', 'Das kann man nicht besitzen.');
  if (s.owners[index] !== id) fail('notOwner', 'Das gehört dir nicht.');
  return f as OwnableField;
}

function checkMortgage(s: State, id: string, index: number): OwnableField {
  const f = ownable(s, id, index);
  if (s.mortgaged[index]) fail('notAllowed', 'Schon belastet.');
  if (f.kind === 'street' && groupMembers(f.group).some((i) => s.buildings[i]! > 0)) fail('notAllowed', 'Verkaufe zuerst die Häuser der Gruppe.');
  return f;
}

function mortgage(c: Ctx, id: string, index: number): void {
  const f = checkMortgage(c.s, id, index);
  c.s.mortgaged[index] = true;
  transfer(c, BANK, id, f.mortgage, 'mortgage', index);
  c.ev.push({ type: 'mortgaged', player: id, space: index, amount: f.mortgage });
}

function checkUnmortgage(s: State, id: string, index: number): OwnableField {
  const f = ownable(s, id, index);
  if (!s.mortgaged[index]) fail('notAllowed', 'Nicht belastet.');
  if (req(s, id).cash < unmortgageCost(s, f)) fail('insufficientFunds', 'Nicht genug Geld.');
  return f;
}

function unmortgage(c: Ctx, id: string, index: number): void {
  const f = checkUnmortgage(c.s, id, index);
  const cost = unmortgageCost(c.s, f);
  c.s.mortgaged[index] = false;
  transfer(c, id, BANK, cost, 'unmortgage', index);
  c.ev.push({ type: 'unmortgaged', player: id, space: index, cost });
}

// ---------- trades ----------

function cleanSide(v: TradeSide): TradeSide {
  if (!v || typeof v !== 'object') fail('invalid', 'Ungültiges Angebot.');
  const cash = v.cash;
  const jailCards = v.jailCards;
  if (!Number.isInteger(cash) || cash < 0 || !Number.isInteger(jailCards) || jailCards < 0) fail('invalid', 'Ungültiges Angebot.');
  if (!Array.isArray(v.spaces) || v.spaces.some((i) => !Number.isInteger(i) || i < 0 || i >= FIELD_COUNT)) fail('invalid', 'Ungültiges Angebot.');
  return { cash, jailCards, spaces: [...new Set(v.spaces)] };
}

function checkSide(s: State, id: string, side: TradeSide): void {
  const p = req(s, id);
  if (p.cash < side.cash) fail('insufficientFunds', `${p.name} hat nicht genug Geld.`);
  if (p.jailCards.length < side.jailCards) fail('notAllowed', `${p.name} hat nicht so viele Freikarten.`);
  for (const i of side.spaces) {
    if (s.owners[i] !== id) fail('notOwner', `${FIELDS[i]!.name} gehört nicht ${p.name}.`);
    const f = FIELDS[i]!;
    if (f.kind === 'street' && groupMembers(f.group).some((g) => s.buildings[g]! > 0)) fail('notAllowed', `Auf der Gruppe von ${f.name} stehen Häuser.`);
  }
}

function proposeTrade(c: Ctx, id: string, to: string, give: TradeSide, get: TradeSide): void {
  const { s } = c;
  if (MANAGE_BLOCKED.includes(s.phase)) fail('wrongPhase', 'Gerade nicht möglich.');
  if (to === id) fail('invalid', 'Nicht mit dir selbst.');
  const other = req(s, to);
  if (other.eliminated) fail('notAllowed', 'Ausgeschieden.');
  const g = cleanSide(give);
  const r = cleanSide(get);
  if (g.cash + g.spaces.length + g.jailCards + r.cash + r.spaces.length + r.jailCards === 0) fail('invalid', 'Leeres Angebot.');
  checkSide(s, id, g);
  checkSide(s, to, r);
  if (s.trades.filter((t) => t.from === id).length >= 3) fail('notAllowed', 'Höchstens drei offene Angebote.');
  const trade = { id: s.nextTradeId++, from: id, to, give: g, get: r };
  s.trades.push(trade);
  c.ev.push({ type: 'tradeProposed', trade });
}

function acceptTrade(c: Ctx, id: string, tradeId: number): void {
  const { s } = c;
  if (MANAGE_BLOCKED.includes(s.phase)) fail('wrongPhase', 'Gerade nicht möglich.');
  const t = s.trades.find((x) => x.id === tradeId && x.to === id) ?? fail('notFound', 'Angebot nicht gefunden.');
  checkSide(s, t.from, t.give);
  checkSide(s, t.to, t.get);
  s.trades = s.trades.filter((x) => x.id !== tradeId);
  const move = (from: string, to: string, side: TradeSide) => {
    if (side.cash) transfer(c, from, to, side.cash, 'trade');
    for (const i of side.spaces) {
      s.owners[i] = to;
      c.ev.push({ type: 'propertyTransferred', from, to, space: i, reason: 'trade' });
    }
    const fp = req(s, from);
    for (let k = 0; k < side.jailCards; k++) req(s, to).jailCards.push(fp.jailCards.shift()!);
  };
  move(t.from, t.to, t.give);
  move(t.to, t.from, t.get);
  c.ev.push({ type: 'tradeAccepted', trade: t });
  // drop other offers that are no longer possible
  s.trades = s.trades.filter((x) => {
    try {
      checkSide(s, x.from, x.give);
      checkSide(s, x.to, x.get);
      return true;
    } catch {
      return false;
    }
  });
}

/** For tests / debugging: money conservation (sum of cash + bank balance must be 0). */
export function moneyBalance(s: State): number {
  return s.players.reduce((a, p) => a + p.cash, 0) + s.bankBalance;
}

export { GO_TO_JAIL_INDEX };
