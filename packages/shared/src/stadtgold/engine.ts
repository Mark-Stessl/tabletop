// Stadtgold rules engine — pure, deterministic, never mutates its input.
//
// API
//   createGame(players, settings, rng, now?) -> State
//   applyAction(state, playerId, action, rng, now?) -> { state, events } | { error, message }
//   legalActions(state, playerId) -> LegalAction[]           (UI hints; found by dry-running candidates)
//   timeoutAction(state) -> { playerId, action } | null      (what to apply when the turn timer expires)
//   netWorth(state, playerId), rentFor(state, space, diceTotal?, opts?)
//
// Conventions
//  * Errors are RETURNED ({ error: ErrorCode, message }), never thrown; the input state is untouched.
//  * Every action carries `seq` == state.seq (stale / duplicated actions -> error 'stale').
//    Every accepted action increments state.seq by one. A new turn increments state.turnId.
//  * Money endpoints are player ids or 'bank' / 'pot'. sum(cash) + pot + bankBalance === 0 at all times.
//
// Turn structure (phases) — see types.ts `Phase`:
//   orderRoll (house rule rollForStart, on by default): each player rolls once in seat order (`roll`), the
//     highest total starts; tied leaders roll again. No movement. Then the winner's awaitRoll.
//   awaitRoll -> (roll) -> [awaitBuyDecision | auction | raiseFunds]* -> awaitRoll (doubles) | awaitEndTurn
//   jailDecision: payJailFine | useJailCard (both -> awaitRoll) | roll (doubles: leave & move, no extra roll;
//     failure: jailTurns++, on the 3rd failure the fine is forced and the player moves by that roll)
//   Cards are resolved automatically (there is no awaitCard phase); the cardDrawn event carries the card.
//
// Who may do what, and when
//  * roll / payJailFine / useJailCard / buy / declineBuy / endTurn / build / sellBuilding / mortgage /
//    unmortgage / payDebt / declareBankruptcy: the current player only.
//  * build, unmortgage: phases awaitRoll, awaitEndTurn, jailDecision. sellBuilding: raiseFunds only (to pay a debt).
//    mortgage: raiseFunds only (to pay a debt).
//    (Not while buying/auctioning; "mid-resolution" is closed to management.)
//  * auctionProperty: the current player, phases awaitRoll / awaitEndTurn / jailDecision (not while in debt).
//  * Auction: any participating player, any time (bid / passAuction).
//  * Trades: proposeTrade / acceptTrade / declineTrade / counterTrade / cancelTrade by any player in any phase
//    except auction and gameOver, never with a player who is in debt. A trade is validated against the CURRENT state when accepted and applied atomically.
//    Trades whose assets became invalid are silently removed (tradeCancelled, why 'invalid').
//
// Rules choices (documented where the standard rules are ambiguous)
//  * Double rent: an unimproved property in a COMPLETE colour group owned by one player pays double base rent,
//    even if some property of the group is mortgaged (official behaviour). Mortgaged properties collect nothing.
//  * Stations count mortgaged ones too. Utilities: 4x / 10x the dice total of the roll that moved the player.
//  * Debts: if the player lacks cash, phase becomes raiseFunds with state.debt; they sell/mortgage/trade, then
//    payDebt, or declareBankruptcy. Paying a debt is always explicit.
//  * Bankruptcy to a single player: buildings are sold to the bank at half price, then cash, properties (mortgage
//    status kept, 10% interest paid by the creditor immediately, waived to what he can afford) and get-out cards go
//    to the creditor. Debt to the bank/pot, or to several players at once (payEach card): everything goes back to the
//    bank — properties are returned unowned and unmortgaged (no auction), cards back to their decks.
//  * Card "collectEach": every other player pays what they can afford at most (no debt state for non-current players).
//  * Declining to buy (declineBuy) leaves the property unowned with the bank; there is no auction.
//  * Auction (auctionProperty): the owner puts an unmortgaged property without buildings in its colour group up
//    for auction during their own turn. All other non-eliminated players bid; players who can no longer outbid are
//    auto-passed; it ends when only the high bidder is left (sale: the winner pays the SELLER) or nobody is left
//    (no sale, the property stays with its owner). The high bidder cannot pass. Afterwards the seller's turn
//    continues in the phase it was in.
//  * Trading mortgaged property: the receiver pays the 10% interest at once and keeps it mortgaged; the accepter may
//    lift the mortgage immediately (`unmortgage: [spaces]` on acceptTrade) paying principal + the same 10% once.
//    Lifting later costs principal + 10% again (normal unmortgage).
//  * Houses/hotels: every player has an own supply (houseSupply / hotelSupply each, default 32 / 12) in
//    state.supply[playerId]. Building takes from the builder's supply; a hotel returns its 4 houses to it;
//    selling gives them back to the owner's supply.
//  * Sold hotel with a house shortage (< 4 houses in the owner's supply): the hotel is sold down to as many houses
//    as the owner has left (possibly 0), paying half price for every level removed.
//  * Free parking jackpot (house rule): taxes, jail fines and card payments to the bank go to the pot;
//    landing on the Rest Stop collects it.
//  * Time limit: `timeUp {now}` is accepted from any player when now >= startedAt + limit; richest net worth wins.
//  * Turn timer: state.turnDeadline (ms) is refreshed after every accepted action when `now` is passed. When it
//    expires the caller applies `timeoutAction(state)`: roll / declineBuy / endTurn / pass in the auction /
//    payDebt-or-declareBankruptcy while raising funds.
//  * Net worth = cash + price of unmortgaged properties + mortgage value of mortgaged ones + build cost of buildings.

import { getBoard } from './boards';
import { isOwnable, type Board, type Card, type DeckId, type OwnableSpace, type PropertySpace } from './board';
import { mergeSettings, type SettingsInput } from './settings';
import { rollDice, createRng, type Rng } from './rng';
import { SNACKS } from './snacks';
import {
  BANK,
  POT,
  type Action,
  type ActionDraft,
  type BuildingSupply,
  type ApplyResult,
  type Debt,
  type ErrorCode,
  type GameEvent,
  type LegalAction,
  type Party,
  type PayReason,
  type Phase,
  type PlayerInit,
  type PlayerState,
  type State,
  type Trade,
  type TradeSide,
} from './types';

const HISTORY_LIMIT = 50;
const MAX_TRADES_PER_PLAYER = 8;

class EngineError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}
const fail = (code: ErrorCode, message: string): never => {
  throw new EngineError(code, message);
};

interface Ctx {
  s: State;
  ev: GameEvent[];
  rng: Rng;
  board: Board;
}

// ============================================================================
// Public helpers
// ============================================================================

export function getPlayer(s: State, id: string): PlayerState | undefined {
  return s.players.find((p) => p.id === id);
}

export function activePlayers(s: State): PlayerState[] {
  return s.players.filter((p) => !p.eliminated);
}

export function groupSpaces(board: Board, group: string): PropertySpace[] {
  return board.spaces.filter((x): x is PropertySpace => x.kind === 'property' && x.group === group);
}

export function ownedSpaces(s: State, playerId: string): number[] {
  const r: number[] = [];
  s.owners.forEach((o, i) => {
    if (o === playerId) r.push(i);
  });
  return r;
}

/** True if `owner` owns every property of `group` (mortgaged or not). */
export function ownsFullGroup(s: State, owner: string, group: string): boolean {
  return groupSpaces(getBoard(s.boardId), group).every((p) => s.owners[p.index] === owner);
}

export function netWorth(s: State, playerId: string): number {
  const board = getBoard(s.boardId);
  const p = getPlayer(s, playerId);
  if (!p) return 0;
  let total = p.cash;
  for (const i of ownedSpaces(s, playerId)) {
    const sp = board.spaces[i] as OwnableSpace;
    total += s.mortgaged[i] ? sp.mortgage : sp.price;
    if (sp.kind === 'property') total += sp.houseCost * (s.buildings[i] ?? 0);
  }
  return total;
}

/**
 * Rent a visitor would pay on `space` right now (0 if unowned or mortgaged).
 * `diceTotal` is used for utilities (defaults to the last roll of the turn, else 0).
 * `opts.nearest` applies the card rule: 'station' = double rent, 'utility' = 10x dice.
 */
export function rentFor(
  s: State,
  space: number,
  diceTotal?: number,
  opts: { nearest?: 'station' | 'utility' } = {},
): number {
  const board = getBoard(s.boardId);
  const sp = board.spaces[space];
  const owner = s.owners[space];
  if (!sp || !owner || s.mortgaged[space]) return 0;
  if (s.settings.house.noRentInJail && s.players.find((x) => x.id === owner)?.inJail) return 0;
  if (sp.kind === 'property') {
    const lvl = s.buildings[space] ?? 0;
    if (lvl > 0) return sp.rent[lvl]!;
    return ownsFullGroup(s, owner, sp.group) ? sp.rent[0] * 2 : sp.rent[0];
  }
  if (sp.kind === 'station') {
    const count = board.spaces.filter((x) => x.kind === 'station' && s.owners[x.index] === owner).length;
    return sp.rent[Math.max(0, count - 1)]! * (opts.nearest === 'station' ? 2 : 1);
  }
  if (sp.kind === 'utility') {
    const count = board.spaces.filter((x) => x.kind === 'utility' && s.owners[x.index] === owner).length;
    const mult = opts.nearest === 'utility' ? 10 : sp.multipliers[Math.max(0, count - 1)]!;
    const total = diceTotal ?? (s.dice ? s.dice[0] + s.dice[1] : 0);
    return mult * total;
  }
  return 0;
}

const interest = (s: State, mortgageValue: number) =>
  Math.ceil((mortgageValue * s.settings.official.mortgageInterestPercent) / 100);

/** Cost to lift a mortgage on `space`: mortgage value + interest (rounded up). */
export function unmortgageCost(s: State, space: number): number {
  const sp = getBoard(s.boardId).spaces[space] as OwnableSpace;
  return sp.mortgage + interest(s, sp.mortgage);
}

/** A fresh, full supply for one player. */
function fullSupply(s: Pick<State, 'settings'>): BuildingSupply {
  return { houses: s.settings.official.houseSupply, hotels: s.settings.official.hotelSupply };
}

/** `playerId`'s own house/hotel supply (a full one if missing). */
export function supplyOf(s: State, playerId: string): BuildingSupply {
  return s.supply?.[playerId] ?? fullSupply(s);
}

/**
 * Bring an older saved state up to date (returns the same object when nothing changed):
 * the shared bank supply (housesLeft / hotelsLeft) becomes a per-player supply, each player's
 * computed from their own buildings.
 */
export function migrateState(s: State): State {
  const old = s as State & { housesLeft?: number; hotelsLeft?: number };
  if (s.supply && s.players.every((p) => s.supply[p.id])) return s;
  const out: State & { housesLeft?: number; hotelsLeft?: number } = { ...old, supply: { ...(s.supply ?? {}) } };
  delete out.housesLeft;
  delete out.hotelsLeft;
  for (const p of s.players) {
    if (out.supply[p.id]) continue;
    let houses = 0;
    let hotels = 0;
    s.owners.forEach((o, i) => {
      if (o !== p.id) return;
      const l = s.buildings[i] ?? 0;
      if (l === 5) hotels++;
      else houses += l;
    });
    const full = fullSupply(s);
    out.supply[p.id] = { houses: Math.max(0, full.houses - houses), hotels: Math.max(0, full.hotels - hotels) };
  }
  return out;
}

// ============================================================================
// createGame
// ============================================================================

export function createGame(
  players: PlayerInit[],
  settingsInput: SettingsInput,
  rng: Rng,
  now = 0,
): State {
  const settings = mergeSettings(settingsInput);
  const board = getBoard(settings.boardId);
  if (players.length < 2 || players.length > 8) throw new Error('Stadtgold needs 2-8 players');
  const ids = new Set(players.map((p) => p.id));
  if (ids.size !== players.length) throw new Error('Duplicate player ids');
  if (ids.has(BANK) || ids.has(POT)) throw new Error("Player ids 'bank' and 'pot' are reserved");

  const start = settings.house.startingMoney;
  const s: State = {
    version: 1,
    boardId: board.id,
    settings,
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      token: p.token,
      cash: start,
      position: 0,
      inJail: false,
      jailTurns: 0,
      getOutCards: [],
      eliminated: false,
    })),
    current: players[0]!.id,
    turnId: 1,
    seq: 0,
    phase: settings.house.rollForStart ? 'orderRoll' : 'awaitRoll',
    ...(settings.house.rollForStart ? { startRolls: {}, startContenders: players.map((p) => p.id) } : {}),
    dice: null,
    doublesCount: 0,
    rollAgain: false,
    owners: board.spaces.map(() => null),
    buildings: board.spaces.map(() => 0),
    mortgaged: board.spaces.map(() => false),
    supply: Object.fromEntries(players.map((p) => [p.id, { houses: settings.official.houseSupply, hotels: settings.official.hotelSupply }])),
    bankBalance: -start * players.length,
    pot: 0,
    decks: {
      chance: { draw: rng.shuffle(board.chance.map((c) => c.id)), discard: [] },
      community: { draw: rng.shuffle(board.community.map((c) => c.id)), discard: [] },
    },
    pendingBuy: null,
    auction: null,
    trades: [],
    nextTradeId: 1,
    debt: null,
    turnDeadline: settings.house.turnTimerSeconds > 0 ? now + settings.house.turnTimerSeconds * 1000 : null,
    startedAt: now,
    winner: null,
    history: [],
  };

  // Starting properties, dealt for free, round-robin from a shuffled list of ownable spaces.
  const n = settings.house.startingProperties;
  if (n > 0) {
    const pool = rng.shuffle(board.spaces.filter(isOwnable).map((x) => x.index));
    let k = 0;
    for (let round = 0; round < n; round++) {
      for (const p of s.players) {
        if (k < pool.length) s.owners[pool[k++]!] = p.id;
      }
    }
  }
  return s;
}

// ============================================================================
// applyAction
// ============================================================================

export function applyAction(
  state: State,
  playerId: string,
  action: Action,
  rng: Rng,
  now?: number,
): ApplyResult {
  const s = structuredClone(migrateState(state));
  const c: Ctx = { s, ev: [], rng, board: getBoard(s.boardId) };
  try {
    if (action.seq !== s.seq) fail('stale', `Stale action: expected seq ${s.seq}, got ${action.seq}`);
    if (s.phase === 'gameOver') fail('gameOver', 'The game is over');
    if (!getPlayer(s, playerId)) fail('unknownPlayer', `Unknown player ${playerId}`);
    if (getPlayer(s, playerId)!.eliminated) fail('notYourTurn', 'Eliminated players cannot act');
    dispatch(c, playerId, action);
    pruneTrades(c);
  } catch (e) {
    if (e instanceof EngineError) return { error: e.code, message: e.message };
    throw e;
  }
  s.seq += 1;
  for (const event of c.ev) s.history.push({ seq: s.seq, turnId: s.turnId, event });
  if (s.history.length > HISTORY_LIMIT) s.history.splice(0, s.history.length - HISTORY_LIMIT);
  // auctions run on their own (usually shorter) bid clock; older saves have no auctionSeconds
  const auctionSecs = s.settings.house.auctionSeconds ?? 0;
  const secs = s.phase === 'auction' && auctionSecs > 0 ? auctionSecs : s.settings.house.turnTimerSeconds;
  if (s.phase === 'gameOver' || secs <= 0) s.turnDeadline = null;
  else if (now !== undefined) s.turnDeadline = now + secs * 1000;
  return { state: s, events: c.ev };
}

function dispatch(c: Ctx, pid: string, a: Action): void {
  const s = c.s;
  switch (a.type) {
    case 'roll':
      return doRoll(c, pid);
    case 'payJailFine':
      return doPayJailFine(c, pid);
    case 'useJailCard':
      return doUseJailCard(c, pid);
    case 'buy':
      return doBuy(c, pid);
    case 'declineBuy':
    case 'skipBuy': {
      // not buying leaves the property with the bank; there is no auction
      requireCurrent(c, pid, ['awaitBuyDecision']);
      const space = s.pendingBuy!;
      s.pendingBuy = null;
      c.ev.push({ type: 'buySkipped', player: pid, space });
      return proceed(c);
    }
    case 'auctionProperty':
      return doAuctionProperty(c, pid, a.space);
    case 'bid':
      return doBid(c, pid, a.amount);
    case 'passAuction':
      return doPassAuction(c, pid);
    case 'endTurn':
      requireCurrent(c, pid, ['awaitEndTurn']);
      c.ev.push({ type: 'turnEnded', player: pid });
      return advanceTurn(c);
    case 'build':
      return doBuild(c, pid, a.space);
    case 'sellBuilding':
      return doSellBuilding(c, pid, a.space);
    case 'mortgage':
      return doMortgage(c, pid, a.space);
    case 'unmortgage':
      return doUnmortgage(c, pid, a.space);
    case 'proposeTrade':
      return doProposeTrade(c, pid, a.to, a.give, a.get);
    case 'acceptTrade':
      return doAcceptTrade(c, pid, a.tradeId, a.unmortgage ?? []);
    case 'declineTrade': {
      requireTradePhase(c);
      const t = findTrade(c, a.tradeId);
      if (t.to !== pid) fail('notAllowed', 'Only the recipient can decline');
      s.trades = s.trades.filter((x) => x.id !== t.id);
      c.ev.push({ type: 'tradeDeclined', trade: t });
      return;
    }
    case 'counterTrade':
      return doCounterTrade(c, pid, a.tradeId, a.give, a.get);
    case 'cancelTrade': {
      requireTradePhase(c);
      const t = findTrade(c, a.tradeId);
      if (t.from !== pid) fail('notAllowed', 'Only the proposer can cancel');
      s.trades = s.trades.filter((x) => x.id !== t.id);
      c.ev.push({ type: 'tradeCancelled', trade: t, why: 'proposer' });
      return;
    }
    case 'payDebt':
      return doPayDebt(c, pid);
    case 'declareBankruptcy':
      requireCurrent(c, pid, ['raiseFunds']);
      return bankrupt(c, pid);
    case 'timeUp':
      return doTimeUp(c, a.now);
    default:
      return fail('invalid', 'Unknown action');
  }
}

function requireCurrent(c: Ctx, pid: string, phases: Phase[]): PlayerState {
  if (pid !== c.s.current) fail('notYourTurn', 'Not your turn');
  if (!phases.includes(c.s.phase)) fail('wrongPhase', `Not allowed in phase ${c.s.phase}`);
  return getPlayer(c.s, pid)!;
}

const MANAGE_PHASES: Phase[] = ['awaitRoll', 'awaitEndTurn', 'jailDecision'];

// ============================================================================
// Money
// ============================================================================

function transfer(c: Ctx, from: Party, to: Party, amount: number, reason: PayReason): void {
  if (amount <= 0) return;
  const s = c.s;
  const take = (who: Party) => {
    if (who === BANK) s.bankBalance -= amount;
    else if (who === POT) s.pot -= amount;
    else {
      const p = getPlayer(s, who)!;
      if (p.cash < amount) throw new Error(`Engine bug: ${who} cannot pay ${amount}`);
      p.cash -= amount;
    }
  };
  const give = (who: Party) => {
    if (who === BANK) s.bankBalance += amount;
    else if (who === POT) s.pot += amount;
    else getPlayer(s, who)!.cash += amount;
  };
  take(from);
  give(to);
  c.ev.push({ type: 'paid', from, to, amount, reason });
}

/** Where fees/taxes to "the bank" go: the Free Parking pot when the jackpot rule is on. */
const feeTarget = (s: State): Party => (s.settings.house.freeParkingJackpot ? POT : BANK);

/**
 * Pay now if affordable, else open a debt (raiseFunds). Returns true if paid immediately.
 */
function charge(
  c: Ctx,
  debtor: PlayerState,
  payees: { to: Party; amount: number }[],
  reason: PayReason,
  after: Debt['after'] = null,
): boolean {
  const list = payees.filter((x) => x.amount > 0);
  const total = list.reduce((a, x) => a + x.amount, 0);
  if (total === 0) return true;
  if (debtor.cash >= total) {
    for (const x of list) transfer(c, debtor.id, x.to, x.amount, reason);
    return true;
  }
  c.s.debt = { debtor: debtor.id, amount: total, payees: list, reason, after };
  c.ev.push({
    type: 'raiseFunds',
    player: debtor.id,
    amount: total,
    creditor: list.length === 1 ? list[0]!.to : BANK,
    reason,
  });
  return false;
}

function doPayDebt(c: Ctx, pid: string): void {
  const s = c.s;
  requireCurrent(c, pid, ['raiseFunds']);
  const d = s.debt!;
  const p = getPlayer(s, pid)!;
  if (p.cash < d.amount) fail('insufficientFunds', `Need ${d.amount} Taler, have ${p.cash}`);
  for (const x of d.payees) transfer(c, pid, x.to, x.amount, d.reason);
  s.debt = null;
  if (d.after?.kind === 'jailMove') completeJailMove(c, p, d.after.total);
  proceed(c);
}

// ============================================================================
// Turn flow
// ============================================================================

function checkGameOver(c: Ctx): boolean {
  const s = c.s;
  const alive = activePlayers(s);
  if (alive.length > 1) return false;
  endGame(c, alive[0]!.id, 'lastStanding');
  return true;
}

function endGame(c: Ctx, winner: string, reason: 'lastStanding' | 'timeLimit'): void {
  const s = c.s;
  s.phase = 'gameOver';
  s.winner = winner;
  s.pendingBuy = null;
  s.auction = null;
  s.debt = null;
  s.turnDeadline = null;
  const ranking = s.players
    .filter((p) => !p.eliminated)
    .map((p) => ({ player: p.id, netWorth: netWorth(s, p.id) }))
    .sort((a, b) => b.netWorth - a.netWorth);
  c.ev.push({ type: 'gameOver', winner, reason, ranking });
}

/** Decide the phase after a resolution step finished. */
function proceed(c: Ctx): void {
  const s = c.s;
  if (checkGameOver(c)) return;
  const p = getPlayer(s, s.current)!;
  if (s.debt) s.phase = 'raiseFunds';
  else if (s.pendingBuy !== null) s.phase = 'awaitBuyDecision';
  else if (s.auction) s.phase = 'auction';
  else s.phase = s.rollAgain && !p.inJail && !p.eliminated ? 'awaitRoll' : 'awaitEndTurn';
}

function advanceTurn(c: Ctx): void {
  const s = c.s;
  const n = s.players.length;
  let i = s.players.findIndex((p) => p.id === s.current);
  do {
    i = (i + 1) % n;
  } while (s.players[i]!.eliminated);
  const p = s.players[i]!;
  s.current = p.id;
  s.turnId += 1;
  s.doublesCount = 0;
  s.rollAgain = false;
  s.pendingBuy = null;
  s.dice = null;
  s.phase = p.inJail ? 'jailDecision' : 'awaitRoll';
  c.ev.push({ type: 'turnStarted', player: p.id, turnId: s.turnId });
}

// ============================================================================
// Movement and landing
// ============================================================================

function moveTo(c: Ctx, p: PlayerState, to: number, passedGo: boolean, reason: 'dice' | 'card' | 'jail'): void {
  const from = p.position;
  p.position = to;
  c.ev.push({ type: 'moved', player: p.id, from, to, passedGo, reason });
  if (passedGo) {
    // house rule: landing exactly on GO (to === 0) pays double
    const double = c.s.settings.house.doubleGoOnLanding && to === 0 && reason !== 'jail';
    transfer(c, BANK, p.id, c.s.settings.official.goSalary * (double ? 2 : 1), 'go');
  }
}

function moveForward(c: Ctx, p: PlayerState, steps: number, reason: 'dice' | 'card'): void {
  const len = c.board.spaces.length;
  const raw = p.position + steps;
  moveTo(c, p, raw % len, raw >= len, reason);
}

function sendToJail(c: Ctx, p: PlayerState, reason: 'space' | 'card' | 'tripleDoubles'): void {
  const s = c.s;
  if (p.position !== c.board.jailIndex) moveTo(c, p, c.board.jailIndex, false, 'jail');
  p.inJail = true;
  p.jailTurns = 0;
  s.rollAgain = false;
  c.ev.push({ type: 'sentToJail', player: p.id, reason });
}

function land(c: Ctx, p: PlayerState, nearest?: 'station' | 'utility'): void {
  const s = c.s;
  const sp = c.board.spaces[p.position]!;
  switch (sp.kind) {
    case 'property':
    case 'station':
    case 'utility': {
      const owner = s.owners[sp.index];
      if (owner === null) {
        s.pendingBuy = sp.index;
      } else if (owner !== p.id && !s.mortgaged[sp.index]) {
        if (s.settings.house.noRentInJail && s.players.find((x) => x.id === owner)?.inJail) {
          c.ev.push({ type: 'rentWaived', player: p.id, space: sp.index, owner: owner!, reason: 'ownerInJail' });
          return;
        }
        let total: number | undefined;
        if (sp.kind === 'utility') {
          if (nearest === 'utility') {
            const d = rollDice(c.rng);
            c.ev.push({ type: 'diceRolled', player: p.id, dice: d, doubles: d[0] === d[1], forRent: true });
            total = d[0] + d[1];
          } else total = s.dice ? s.dice[0] + s.dice[1] : 0;
        }
        const amount = rentFor(s, sp.index, total, { nearest });
        charge(c, p, [{ to: owner!, amount }], 'rent');
      }
      return;
    }
    case 'tax':
      charge(c, p, [{ to: feeTarget(s), amount: sp.amount }], 'tax');
      return;
    case 'chance':
      return drawCard(c, p, 'chance');
    case 'community':
      return drawCard(c, p, 'community');
    case 'goToJail':
      return sendToJail(c, p, 'space');
    case 'freeParking':
      if (s.settings.house.freeParkingJackpot && s.pot > 0) {
        const amount = s.pot;
        transfer(c, POT, p.id, amount, 'pot');
        c.ev.push({ type: 'potCollected', player: p.id, amount });
      }
      return sausageStand(c, p);
    default:
      return;
  }
}

/** The rest stop's little surprise. Others only give what they have; my own costs can leave a debt. */
function sausageStand(c: Ctx, p: PlayerState): void {
  const s = c.s;
  const snack = SNACKS[c.rng.int(0, SNACKS.length - 1)]!;
  c.ev.push({ type: 'snack', player: p.id, snack: snack.id });
  const others = s.players.filter((o) => o.id !== p.id && !o.eliminated);
  if (snack.kind === 'gain') transfer(c, BANK, p.id, snack.amount, 'card');
  else if (snack.kind === 'fromAll') {
    for (const o of others) {
      const amount = Math.min(snack.amount, o.cash);
      if (amount > 0) transfer(c, o.id, p.id, amount, 'card');
    }
  } else if (snack.kind === 'pay') charge(c, p, [{ to: feeTarget(s), amount: snack.amount }], 'card');
  else charge(c, p, others.map((o) => ({ to: o.id, amount: snack.amount })), 'card');
}

// ============================================================================
// Rolling, jail
// ============================================================================

/** Opening roll: record the total, hand the dice on; once everyone rolled, the highest starts. */
function doStartRoll(c: Ctx, pid: string): void {
  const s = c.s;
  requireCurrent(c, pid, ['orderRoll']);
  const dice = rollDice(c.rng);
  const rolls = (s.startRolls ??= {});
  const contenders = (s.startContenders ??= s.players.filter((p) => !p.eliminated).map((p) => p.id));
  rolls[pid] = dice[0] + dice[1];
  s.dice = dice;
  c.ev.push({ type: 'diceRolled', player: pid, dice, doubles: dice[0] === dice[1], forStart: true });
  const next = contenders.find((id) => rolls[id] === undefined);
  if (next) {
    s.current = next;
    return;
  }
  const best = Math.max(...contenders.map((id) => rolls[id]!));
  const top = contenders.filter((id) => rolls[id] === best);
  if (top.length > 1) {
    c.ev.push({ type: 'startRollTie', players: top, total: best });
    s.startContenders = top;
    s.startRolls = {};
    s.current = top[0]!;
    return;
  }
  c.ev.push({ type: 'startDecided', player: top[0]!, rolls: { ...rolls } });
  delete s.startRolls;
  delete s.startContenders;
  s.current = top[0]!;
  s.phase = 'awaitRoll';
  s.dice = null;
  c.ev.push({ type: 'turnStarted', player: top[0]!, turnId: s.turnId });
}

function doRoll(c: Ctx, pid: string): void {
  const s = c.s;
  if (s.phase === 'orderRoll') return doStartRoll(c, pid);
  const p = requireCurrent(c, pid, ['awaitRoll', 'jailDecision']);
  const dice = rollDice(c.rng);
  const doubles = dice[0] === dice[1];
  const total = dice[0] + dice[1];
  s.dice = dice;
  c.ev.push({ type: 'diceRolled', player: pid, dice, doubles });
  s.rollAgain = false;

  if (s.phase === 'jailDecision') {
    if (doubles) {
      p.inJail = false;
      p.jailTurns = 0;
      c.ev.push({ type: 'leftJail', player: pid, how: 'doubles' });
      moveForward(c, p, total, 'dice');
      land(c, p);
    } else {
      p.jailTurns += 1;
      c.ev.push({ type: 'jailRollFailed', player: pid, jailTurns: p.jailTurns });
      if (p.jailTurns >= s.settings.official.maxJailTurns) {
        const fine = s.settings.official.jailFine;
        const paid = charge(c, p, [{ to: feeTarget(s), amount: fine }], 'jailFine', { kind: 'jailMove', total });
        if (paid) completeJailMove(c, p, total);
      }
    }
    return proceed(c);
  }

  if (doubles) {
    s.doublesCount += 1;
    if (s.doublesCount >= s.settings.official.maxDoubles) {
      sendToJail(c, p, 'tripleDoubles');
      return proceed(c);
    }
  }
  s.rollAgain = doubles;
  moveForward(c, p, total, 'dice');
  land(c, p);
  proceed(c);
}

/** After the forced fine was paid: leave jail and move by the failed roll. */
function completeJailMove(c: Ctx, p: PlayerState, total: number): void {
  p.inJail = false;
  p.jailTurns = 0;
  c.s.rollAgain = false;
  c.ev.push({ type: 'leftJail', player: p.id, how: 'forcedFine' });
  moveForward(c, p, total, 'dice');
  land(c, p);
}

function doPayJailFine(c: Ctx, pid: string): void {
  const s = c.s;
  const p = requireCurrent(c, pid, ['jailDecision']);
  const fine = s.settings.official.jailFine;
  if (p.cash < fine) fail('insufficientFunds', `The fine is ${fine} Taler`);
  transfer(c, pid, feeTarget(s), fine, 'jailFine');
  p.inJail = false;
  p.jailTurns = 0;
  c.ev.push({ type: 'leftJail', player: pid, how: 'fine' });
  s.phase = 'awaitRoll';
}

function jailCardId(c: Ctx, deck: DeckId): string {
  const cards = deck === 'chance' ? c.board.chance : c.board.community;
  const d = c.s.decks[deck];
  const held = cards.find((x) => x.effect.kind === 'jailCard' && !d.draw.includes(x.id) && !d.discard.includes(x.id));
  return held ? held.id : cards.find((x) => x.effect.kind === 'jailCard')!.id;
}

function doUseJailCard(c: Ctx, pid: string): void {
  const s = c.s;
  const p = requireCurrent(c, pid, ['jailDecision']);
  if (p.getOutCards.length === 0) fail('notAllowed', 'You have no get-out-of-jail card');
  const deck = p.getOutCards.shift()!;
  s.decks[deck].discard.push(jailCardId(c, deck));
  c.ev.push({ type: 'jailCardReturned', player: pid, deck });
  p.inJail = false;
  p.jailTurns = 0;
  c.ev.push({ type: 'leftJail', player: pid, how: 'card' });
  s.phase = 'awaitRoll';
}

// ============================================================================
// Cards
// ============================================================================

function drawCard(c: Ctx, p: PlayerState, deck: DeckId): void {
  const s = c.s;
  const d = s.decks[deck];
  if (d.draw.length === 0) {
    d.draw = c.rng.shuffle(d.discard);
    d.discard = [];
  }
  const id = d.draw.shift()!;
  const cards = deck === 'chance' ? c.board.chance : c.board.community;
  const card: Card = cards.find((x) => x.id === id)!;
  c.ev.push({ type: 'cardDrawn', player: p.id, deck, cardId: id });
  const e = card.effect;
  if (e.kind === 'jailCard') {
    p.getOutCards.push(deck);
    return;
  }
  d.discard.push(id);
  const others = () => activePlayers(s).filter((x) => x.id !== p.id);
  const len = c.board.spaces.length;
  switch (e.kind) {
    case 'moveTo':
      moveTo(c, p, e.space, e.space < p.position, 'card');
      return land(c, p);
    case 'moveBy': {
      const raw = p.position + e.n;
      moveTo(c, p, ((raw % len) + len) % len, e.n > 0 && raw >= len, 'card');
      return land(c, p);
    }
    case 'nearest': {
      let i = p.position;
      do {
        i = (i + 1) % len;
      } while (c.board.spaces[i]!.kind !== e.target);
      moveTo(c, p, i, i < p.position, 'card');
      return land(c, p, e.target);
    }
    case 'collect':
      return transfer(c, BANK, p.id, e.amount, 'card');
    case 'pay':
      charge(c, p, [{ to: feeTarget(s), amount: e.amount }], 'card');
      return;
    case 'payEach':
      charge(c, p, others().map((x) => ({ to: x.id, amount: e.amount })), 'card');
      return;
    case 'collectEach':
      for (const o of others()) transfer(c, o.id, p.id, Math.min(e.amount, o.cash), 'card');
      return;
    case 'repairs': {
      let houses = 0;
      let hotels = 0;
      for (const i of ownedSpaces(s, p.id)) {
        const l = s.buildings[i]!;
        if (l === 5) hotels++;
        else houses += l;
      }
      charge(c, p, [{ to: feeTarget(s), amount: houses * e.perHouse + hotels * e.perHotel }], 'card');
      return;
    }
    case 'goToJail':
      return sendToJail(c, p, 'card');
  }
}

// ============================================================================
// Buying and auctions
// ============================================================================

function doBuy(c: Ctx, pid: string): void {
  const s = c.s;
  const p = requireCurrent(c, pid, ['awaitBuyDecision']);
  const idx = s.pendingBuy!;
  const sp = c.board.spaces[idx] as OwnableSpace;
  if (p.cash < sp.price) fail('insufficientFunds', `${sp.name.en} costs ${sp.price} Taler`);
  transfer(c, pid, BANK, sp.price, 'purchase');
  s.owners[idx] = pid;
  s.pendingBuy = null;
  c.ev.push({ type: 'bought', player: pid, space: idx, price: sp.price });
  proceed(c);
}

/** Why `owner` cannot auction `space` right now (null = allowed). Same asset rules as trading. */
function auctionProblem(s: State, board: Board, owner: string, space: number): string | null {
  const sp = board.spaces[space];
  if (!Number.isInteger(space) || !sp || !isOwnable(sp)) return 'Not a property';
  if (s.owners[space] !== owner) return 'You do not own that space';
  if (s.mortgaged[space]) return 'Mortgaged properties cannot be auctioned';
  if (sp.kind === 'property' && groupSpaces(board, sp.group).some((g) => s.buildings[g.index]! > 0))
    return 'Sell all buildings of the group first';
  return null;
}

/** The owner puts one of their properties up for auction; the others bid, the winner pays the owner. */
function doAuctionProperty(c: Ctx, pid: string, space: number): void {
  const s = c.s;
  requireCurrent(c, pid, MANAGE_PHASES);
  if (s.auction) fail('wrongPhase', 'An auction is already running');
  const problem = auctionProblem(s, c.board, pid, space);
  if (problem) fail(problem === 'You do not own that space' ? 'notOwner' : problem === 'Not a property' ? 'invalid' : 'notAllowed', problem);
  const participants = activePlayers(s)
    .filter((p) => p.id !== pid)
    .map((p) => p.id);
  const resume = s.phase;
  s.auction = { space, currentBid: 0, highBidder: null, passed: [], participants, seller: pid, resume };
  s.phase = 'auction';
  c.ev.push({ type: 'auctionStarted', space, participants, seller: pid });
  settleAuction(c);
  afterAuctionStep(c, resume);
}

/** Phase after a bid / pass / start: still bidding, back to the seller's turn, or (old bank auction) proceed. */
function afterAuctionStep(c: Ctx, resume: Phase | undefined): void {
  const s = c.s;
  if (s.auction) s.phase = 'auction';
  else if (resume) s.phase = s.debt ? 'raiseFunds' : resume;
  else proceed(c);
}

/** Auto-pass players who cannot outbid, then close the auction if decided. */
function settleAuction(c: Ctx): void {
  const s = c.s;
  const a = s.auction;
  if (!a) return;
  for (const id of a.participants) {
    if (a.passed.includes(id) || id === a.highBidder) continue;
    if (getPlayer(s, id)!.cash <= a.currentBid) {
      a.passed.push(id);
      c.ev.push({ type: 'auctionPassed', player: id, auto: true });
    }
  }
  const remaining = a.participants.filter((id) => !a.passed.includes(id));
  const seller = a.seller && getPlayer(s, a.seller) && !getPlayer(s, a.seller)!.eliminated ? a.seller : undefined;
  if (remaining.length === 0) {
    // nobody bid: the property stays where it is (with the seller, or the bank in old bank auctions)
    c.ev.push(seller ? { type: 'auctionNoSale', space: a.space, seller } : { type: 'auctionNoSale', space: a.space });
    s.auction = null;
  } else if (a.highBidder && remaining.every((id) => id === a.highBidder)) {
    transfer(c, a.highBidder, seller ?? BANK, a.currentBid, 'auction');
    s.owners[a.space] = a.highBidder;
    c.ev.push(
      seller
        ? { type: 'auctionWon', player: a.highBidder, space: a.space, price: a.currentBid, seller }
        : { type: 'auctionWon', player: a.highBidder, space: a.space, price: a.currentBid },
    );
    s.auction = null;
  }
}

function requireAuctionBidder(c: Ctx, pid: string) {
  const a = c.s.auction;
  if (c.s.phase !== 'auction' || !a) return fail('wrongPhase', 'No auction is running');
  if (!a.participants.includes(pid) || a.passed.includes(pid)) fail('notAllowed', 'You are not in this auction');
  return a;
}

function doBid(c: Ctx, pid: string, amount: number): void {
  const a = requireAuctionBidder(c, pid);
  if (!Number.isInteger(amount) || amount <= a.currentBid) fail('invalid', `Bid must be an integer above ${a.currentBid}`);
  if (a.highBidder === pid) fail('notAllowed', 'You already hold the highest bid');
  if (amount > getPlayer(c.s, pid)!.cash) fail('insufficientFunds', 'You cannot bid more than your cash');
  a.currentBid = amount;
  a.highBidder = pid;
  c.ev.push({ type: 'auctionBid', player: pid, amount });
  settleAuction(c);
  afterAuctionStep(c, a.resume);
}

function doPassAuction(c: Ctx, pid: string): void {
  const a = requireAuctionBidder(c, pid);
  if (a.highBidder === pid) fail('notAllowed', 'The highest bidder cannot withdraw');
  a.passed.push(pid);
  c.ev.push({ type: 'auctionPassed', player: pid, auto: false });
  settleAuction(c);
  afterAuctionStep(c, a.resume);
}

// ============================================================================
// Buildings and mortgages
// ============================================================================

function ownedProperty(c: Ctx, pid: string, space: number): PropertySpace {
  const sp = c.board.spaces[space];
  if (!sp || !isOwnable(sp)) return fail('invalid', 'Not a property');
  if (c.s.owners[space] !== pid) fail('notOwner', 'You do not own that space');
  return sp as PropertySpace;
}

function doBuild(c: Ctx, pid: string, space: number): void {
  const s = c.s;
  const p = requireCurrent(c, pid, MANAGE_PHASES);
  if (p.inJail && s.settings.house.noBuildInJail) fail('notAllowed', 'You cannot build while in jail');
  const sp = ownedProperty(c, pid, space);
  if (sp.kind !== 'property') fail('notAllowed', 'Only city properties can be built on');
  const group = groupSpaces(c.board, sp.group);
  if (!group.every((g) => s.owners[g.index] === pid)) fail('notAllowed', 'You need the complete colour group');
  if (group.some((g) => s.mortgaged[g.index])) fail('notAllowed', 'A property of the group is mortgaged');
  const lvl = s.buildings[space]!;
  if (lvl >= 5) fail('notAllowed', 'Already a hotel');
  if (!s.settings.house.freeBuilding && lvl > Math.min(...group.map((g) => s.buildings[g.index]!))) fail('notAllowed', 'Build evenly across the group');
  const sup = (s.supply[pid] ??= fullSupply(s));
  if (lvl < 4 && sup.houses < 1) fail('noSupply', 'You have no houses left');
  if (lvl === 4 && sup.hotels < 1) fail('noSupply', 'You have no hotels left');
  if (p.cash < sp.houseCost) fail('insufficientFunds', `Building costs ${sp.houseCost} Taler`);
  transfer(c, pid, BANK, sp.houseCost, 'build');
  if (lvl < 4) sup.houses -= 1;
  else {
    sup.hotels -= 1;
    sup.houses += 4;
  }
  s.buildings[space] = lvl + 1;
  c.ev.push({ type: 'built', player: pid, space, level: lvl + 1 });
}

function doSellBuilding(c: Ctx, pid: string, space: number): void {
  const s = c.s;
  requireCurrent(c, pid, ['raiseFunds']);
  const sp = ownedProperty(c, pid, space);
  if (sp.kind !== 'property') fail('notAllowed', 'No buildings here');
  const lvl = s.buildings[space]!;
  if (lvl === 0) fail('notAllowed', 'No buildings to sell');
  const group = groupSpaces(c.board, sp.group);
  if (!s.settings.house.freeBuilding && lvl < Math.max(...group.map((g) => s.buildings[g.index]!))) fail('notAllowed', 'Sell evenly across the group');
  const houses = supplyOf(s, pid).houses;
  sellLevels(c, pid, sp, lvl === 5 && houses < 4 ? 5 - houses : 1);
}

/** Remove `levels` building levels from a property (back to the owner's own supply; hotel -> houses takes from it). */
function sellLevels(c: Ctx, pid: string, sp: PropertySpace, levels: number): void {
  const s = c.s;
  const sup = (s.supply[pid] ??= fullSupply(s));
  const lvl = s.buildings[sp.index]!;
  const newLvl = lvl - levels;
  if (lvl === 5) {
    sup.hotels += 1;
    sup.houses -= newLvl;
  } else {
    sup.houses += levels;
  }
  s.buildings[sp.index] = newLvl;
  const proceeds = (levels * sp.houseCost) / 2;
  transfer(c, BANK, pid, proceeds, 'sellBuilding');
  c.ev.push({ type: 'soldBuilding', player: pid, space: sp.index, level: newLvl, levelsSold: levels, proceeds });
}

function doMortgage(c: Ctx, pid: string, space: number): void {
  const s = c.s;
  // only to raise money that is owed, never just for spending
  requireCurrent(c, pid, ['raiseFunds']);
  const sp = ownedProperty(c, pid, space) as OwnableSpace;
  if (s.mortgaged[space]) fail('notAllowed', 'Already mortgaged');
  if (sp.kind === 'property' && groupSpaces(c.board, sp.group).some((g) => s.buildings[g.index]! > 0))
    fail('notAllowed', 'Sell all buildings of the group first');
  s.mortgaged[space] = true;
  transfer(c, BANK, pid, sp.mortgage, 'mortgage');
  c.ev.push({ type: 'mortgaged', player: pid, space, amount: sp.mortgage });
}

function doUnmortgage(c: Ctx, pid: string, space: number): void {
  const s = c.s;
  const p = requireCurrent(c, pid, MANAGE_PHASES);
  ownedProperty(c, pid, space);
  if (!s.mortgaged[space]) fail('notAllowed', 'Not mortgaged');
  const cost = unmortgageCost(s, space);
  if (p.cash < cost) fail('insufficientFunds', `Lifting the mortgage costs ${cost} Taler`);
  transfer(c, pid, BANK, cost, 'unmortgage');
  s.mortgaged[space] = false;
  c.ev.push({ type: 'unmortgaged', player: pid, space, cost });
}

// ============================================================================
// Trading
// ============================================================================

function requireTradePhase(c: Ctx): void {
  if (c.s.phase === 'auction') fail('wrongPhase', 'No trading during an auction');
}

/** Whoever cannot pay a debt may not move anything to or from other players (no give-aways before going broke). */
function requireNoDebtor(c: Ctx, a: string, b: string): void {
  const debtor = c.s.debt?.debtor;
  if (debtor === a || debtor === b) fail('notAllowed', 'No trading with a player who is in debt');
}

function findTrade(c: Ctx, id: number): Trade {
  const t = c.s.trades.find((x) => x.id === id);
  return t ?? fail('notFound', `No such trade ${id}`);
}

function cleanSide(x: TradeSide): TradeSide {
  const ok =
    x &&
    Number.isInteger(x.cash) &&
    x.cash >= 0 &&
    Number.isInteger(x.jailCards) &&
    x.jailCards >= 0 &&
    Array.isArray(x.spaces) &&
    x.spaces.every((i) => Number.isInteger(i)) &&
    new Set(x.spaces).size === x.spaces.length;
  if (!ok) fail('invalid', 'Malformed trade side');
  return { cash: x.cash, jailCards: x.jailCards, spaces: [...x.spaces] };
}

/** Asset checks (ownership, no buildings in group, jail cards); cash is checked separately. */
function sideAssetProblem(s: State, board: Board, giver: string, side: TradeSide): string | null {
  const p = getPlayer(s, giver);
  if (!p || p.eliminated) return 'Player is out of the game';
  if (side.jailCards > p.getOutCards.length) return 'Not enough get-out-of-jail cards';
  for (const i of side.spaces) {
    const sp = board.spaces[i];
    if (!sp || !isOwnable(sp)) return 'Not a property';
    if (s.owners[i] !== giver) return 'A property is not owned by the giver';
    if (sp.kind === 'property' && groupSpaces(board, sp.group).some((g) => s.buildings[g.index]! > 0))
      return 'Buildings must be sold before trading a property of that group';
  }
  return null;
}

function checkTradeAssets(c: Ctx, t: Trade): void {
  const a = sideAssetProblem(c.s, c.board, t.from, t.give);
  const b = sideAssetProblem(c.s, c.board, t.to, t.get);
  if (a ?? b) fail('notAllowed', (a ?? b)!);
}

function doProposeTrade(c: Ctx, pid: string, to: string, give: TradeSide, get: TradeSide): void {
  const s = c.s;
  requireTradePhase(c);
  requireNoDebtor(c, pid, to);
  const other = getPlayer(s, to);
  if (!other || other.eliminated || to === pid) fail('invalid', 'Invalid trade partner');
  const t: Trade = { id: s.nextTradeId, from: pid, to, give: cleanSide(give), get: cleanSide(get) };
  const empty = (x: TradeSide) => x.cash === 0 && x.jailCards === 0 && x.spaces.length === 0;
  if (empty(t.give) && empty(t.get)) fail('invalid', 'Empty trade');
  if (s.trades.filter((x) => x.from === pid).length >= MAX_TRADES_PER_PLAYER) fail('notAllowed', 'Too many open offers');
  checkTradeAssets(c, t);
  if (t.give.cash > getPlayer(s, pid)!.cash) fail('insufficientFunds', 'You cannot offer more cash than you have');
  s.nextTradeId += 1;
  s.trades.push(t);
  c.ev.push({ type: 'tradeProposed', trade: t });
}

function doCounterTrade(c: Ctx, pid: string, tradeId: number, give: TradeSide, get: TradeSide): void {
  const s = c.s;
  requireTradePhase(c);
  const old = findTrade(c, tradeId);
  if (old.to !== pid) fail('notAllowed', 'Only the recipient can counter');
  requireNoDebtor(c, pid, old.from);
  const t: Trade = { id: s.nextTradeId, from: pid, to: old.from, give: cleanSide(give), get: cleanSide(get) };
  checkTradeAssets(c, t);
  if (t.give.cash > getPlayer(s, pid)!.cash) fail('insufficientFunds', 'You cannot offer more cash than you have');
  s.nextTradeId += 1;
  s.trades = s.trades.filter((x) => x.id !== old.id);
  s.trades.push(t);
  c.ev.push({ type: 'tradeCountered', oldTradeId: old.id, trade: t });
}

function doAcceptTrade(c: Ctx, pid: string, tradeId: number, lift: number[]): void {
  const s = c.s;
  requireTradePhase(c);
  const t = findTrade(c, tradeId);
  if (t.to !== pid) fail('notAllowed', 'Only the recipient can accept');
  requireNoDebtor(c, pid, t.from);
  checkTradeAssets(c, t);
  for (const i of lift) if (!t.give.spaces.includes(i) || !s.mortgaged[i]) fail('invalid', 'Cannot lift that mortgage');

  // fees for received mortgaged spaces
  const fee = (spaces: number[], liftSet: number[]) => {
    let total = 0;
    for (const i of spaces) {
      if (!s.mortgaged[i]) continue;
      const sp = c.board.spaces[i] as OwnableSpace;
      total += interest(s, sp.mortgage) + (liftSet.includes(i) ? sp.mortgage : 0);
    }
    return total;
  };
  const feeTo = fee(t.give.spaces, lift); // accepter receives `give`
  const feeFrom = fee(t.get.spaces, []); // proposer receives `get`
  const net = t.give.cash - t.get.cash; // from -> to
  const from = getPlayer(s, t.from)!;
  const to = getPlayer(s, t.to)!;
  if (from.cash - net - feeFrom < 0) fail('insufficientFunds', 'The proposer can no longer afford this trade');
  if (to.cash + net - feeTo < 0) fail('insufficientFunds', 'You cannot afford this trade (cash and mortgage interest)');

  s.trades = s.trades.filter((x) => x.id !== t.id);
  if (net > 0) transfer(c, t.from, t.to, net, 'trade');
  else if (net < 0) transfer(c, t.to, t.from, -net, 'trade');

  const move = (spaces: number[], source: string, dest: string, liftSet: number[]) => {
    for (const i of spaces) {
      s.owners[i] = dest;
      c.ev.push({ type: 'propertyTransferred', from: source, to: dest, space: i, reason: 'trade' });
      if (s.mortgaged[i]) {
        const sp = c.board.spaces[i] as OwnableSpace;
        transfer(c, dest, BANK, interest(s, sp.mortgage), 'mortgageInterest');
        if (liftSet.includes(i)) {
          transfer(c, dest, BANK, sp.mortgage, 'unmortgage');
          s.mortgaged[i] = false;
          c.ev.push({ type: 'unmortgaged', player: dest, space: i, cost: sp.mortgage + interest(s, sp.mortgage) });
        }
      }
    }
  };
  move(t.give.spaces, t.from, t.to, lift);
  move(t.get.spaces, t.to, t.from, []);

  const cards = (n: number, source: PlayerState, dest: PlayerState) => {
    for (let k = 0; k < n; k++) {
      const deck = source.getOutCards.shift()!;
      dest.getOutCards.push(deck);
      c.ev.push({ type: 'jailCardTransferred', from: source.id, to: dest.id, deck });
    }
  };
  cards(t.give.jailCards, from, to);
  cards(t.get.jailCards, to, from);
  c.ev.push({ type: 'tradeAccepted', trade: t });
}

/** Remove trades whose assets are no longer valid. */
function pruneTrades(c: Ctx): void {
  const s = c.s;
  const keep: Trade[] = [];
  for (const t of s.trades) {
    const bad =
      sideAssetProblem(s, c.board, t.from, t.give) !== null || sideAssetProblem(s, c.board, t.to, t.get) !== null;
    if (bad) c.ev.push({ type: 'tradeCancelled', trade: t, why: 'invalid' });
    else keep.push(t);
  }
  s.trades = keep;
}

// ============================================================================
// Bankruptcy and time limit
// ============================================================================

function bankrupt(c: Ctx, pid: string): void {
  const s = c.s;
  const d = s.debt!;
  const p = getPlayer(s, pid)!;
  const payeePlayers = new Set(d.payees.map((x) => x.to));
  const only = payeePlayers.size === 1 ? [...payeePlayers][0]! : null;
  const creditor = only && getPlayer(s, only) ? only : null;

  // 1. buildings back to the bank at half price
  for (const i of ownedSpaces(s, pid)) {
    const sp = c.board.spaces[i]!;
    if (sp.kind === 'property' && s.buildings[i]! > 0) sellLevels(c, pid, sp, s.buildings[i]!);
  }
  // 2. cash
  const dest: Party = creditor ?? BANK;
  transfer(c, pid, dest, p.cash, 'bankruptcy');
  // 3. properties
  for (const i of ownedSpaces(s, pid)) {
    if (creditor) {
      s.owners[i] = creditor;
      c.ev.push({ type: 'propertyTransferred', from: pid, to: creditor, space: i, reason: 'bankruptcy' });
      if (s.mortgaged[i]) {
        const sp = c.board.spaces[i] as OwnableSpace;
        const cr = getPlayer(s, creditor)!;
        transfer(c, creditor, BANK, Math.min(interest(s, sp.mortgage), cr.cash), 'mortgageInterest');
      }
    } else {
      s.owners[i] = null;
      s.mortgaged[i] = false;
      c.ev.push({ type: 'propertyReturnedToBank', space: i });
    }
  }
  // 4. cards
  for (const deck of p.getOutCards) {
    if (creditor) {
      getPlayer(s, creditor)!.getOutCards.push(deck);
      c.ev.push({ type: 'jailCardTransferred', from: pid, to: creditor, deck });
    } else {
      s.decks[deck].discard.push(jailCardId(c, deck));
      c.ev.push({ type: 'jailCardReturned', player: pid, deck });
    }
  }
  p.getOutCards = [];
  p.outRank = s.players.filter((x) => x.eliminated).length + 1;
  p.eliminated = true;
  p.inJail = false;
  s.debt = null;
  s.pendingBuy = null;
  c.ev.push({ type: 'bankrupt', player: pid, creditor: dest });
  if (checkGameOver(c)) return;
  c.ev.push({ type: 'turnEnded', player: pid });
  advanceTurn(c);
}

function doTimeUp(c: Ctx, now: number): void {
  const s = c.s;
  const limit = s.settings.house.timeLimitMinutes;
  if (limit <= 0) fail('notAllowed', 'No time limit is set');
  if (!Number.isFinite(now) || now < s.startedAt + limit * 60_000) fail('notAllowed', 'Time is not up yet');
  const ranking = activePlayers(s)
    .map((p) => ({ id: p.id, w: netWorth(s, p.id) }))
    .sort((a, b) => b.w - a.w);
  endGame(c, ranking[0]!.id, 'timeLimit');
}

// ============================================================================
// Hints for UI / timers
// ============================================================================

/** The action the caller should apply when the turn timer expired (null if none). */
export function timeoutAction(s: State): { playerId: string; action: ActionDraft } | null {
  switch (s.phase) {
    case 'orderRoll':
    case 'awaitRoll':
    case 'jailDecision':
      return { playerId: s.current, action: { type: 'roll' } };
    case 'awaitBuyDecision':
      return { playerId: s.current, action: { type: 'declineBuy' } };
    case 'awaitEndTurn':
      return { playerId: s.current, action: { type: 'endTurn' } };
    case 'raiseFunds': {
      const p = getPlayer(s, s.current)!;
      return {
        playerId: s.current,
        action: { type: p.cash >= s.debt!.amount ? 'payDebt' : 'declareBankruptcy' },
      };
    }
    case 'auction': {
      const a = s.auction!;
      const id = a.participants.find((x) => !a.passed.includes(x) && x !== a.highBidder);
      return id ? { playerId: id, action: { type: 'passAuction' } } : null;
    }
    default:
      return null;
  }
}

/**
 * Actions `playerId` could take right now (found by dry-running candidates against the engine).
 * Not enumerated (always allowed when the phase is not auction/gameOver): proposeTrade, counterTrade.
 * 'bid' lists the minimum amount and `maxAmount` (the player's cash).
 */
export function legalActions(s: State, playerId: string): LegalAction[] {
  if (s.phase === 'gameOver') return [];
  const p = getPlayer(s, playerId);
  if (!p || p.eliminated) return [];
  const board = getBoard(s.boardId);
  const cand: LegalAction[] = [];
  const add = (a: ActionDraft, maxAmount?: number) => cand.push(maxAmount === undefined ? a : { ...a, maxAmount });
  for (const t of ['roll', 'payJailFine', 'useJailCard', 'buy', 'declineBuy', 'passAuction', 'endTurn', 'payDebt', 'declareBankruptcy'] as const)
    add({ type: t });
  if (s.auction) add({ type: 'bid', amount: s.auction.currentBid + 1 }, p.cash);
  for (const sp of board.spaces) {
    if (!isOwnable(sp) || s.owners[sp.index] !== playerId) continue;
    add({ type: 'build', space: sp.index });
    add({ type: 'sellBuilding', space: sp.index });
    add({ type: 'mortgage', space: sp.index });
    add({ type: 'unmortgage', space: sp.index });
    add({ type: 'auctionProperty', space: sp.index });
  }
  for (const t of s.trades) {
    if (t.to === playerId) {
      add({ type: 'acceptTrade', tradeId: t.id });
      add({ type: 'declineTrade', tradeId: t.id });
    }
    if (t.from === playerId) add({ type: 'cancelTrade', tradeId: t.id });
  }
  add({ type: 'timeUp', now: s.startedAt + s.settings.house.timeLimitMinutes * 60_000 });
  const rng = createRng(0);
  return cand.filter((a) => {
    const { maxAmount: _m, ...draft } = a;
    const r = applyAction(s, playerId, { ...draft, seq: s.seq } as Action, rng);
    return !('error' in r);
  });
}
