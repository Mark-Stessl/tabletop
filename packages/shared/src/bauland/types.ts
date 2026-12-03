// Bauland — authoritative game state, actions, events. Plain JSON only.
//
// The HOST's browser owns the state (like every tabletop game). Timed presentation phases
// (announcement, path, movement, landing, card reading) are part of the AUTHORITATIVE state: the
// engine stamps `phaseEndsAt` (ms, host clock) from the shared durations in ./timing.ts and the host
// sends `tick` when it passes. Clients never acknowledge animations, so a missing client can never
// block the match and a client can never unlock dice early. Landing interactions (buy, rent, tax,
// cards, jail) are only resolved AFTER the CHARACTER_LANDING phase ends, so their events reach
// clients only once the figure has arrived.
//
// Invariant: sum(players.cash) + bankBalance === 0 + pot (money is never created by animations).

import type { DiceThrow2 } from '../dice2';
import type { DiceThrow } from '../mensch/types';
import type { DeckId } from './board';
import type { Settings } from './settings';

/** money endpoints: a player id, or 'bank' (the piggy bank) */
export type Party = string;
export const BANK = 'bank';

export type PlayerInit = { id: string; name: string; color: string; token: string };

export interface PlayerState extends PlayerInit {
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  /** one entry per held "Freikarte" (get out of jail free), the deck it came from */
  jailCards: DeckId[];
  eliminated: boolean;
}

/** The centralized turn-state machine (spec §33). Lobby / character selection live in the room, not here. */
export type Phase =
  | 'STARTING_ORDER' // every contender throws ONE die; highest starts, ties re-roll among themselves
  | 'GAME_LOADING' // city intro (timed, phaseEndsAt)
  | 'TURN_ANNOUNCEMENT' // "Du bist dran!" (timed) — dice locked
  | 'READY_TO_ROLL' // dice unlocked for `current` only
  | 'HOLDING_DICE' // `current` holds/shakes the dice; only they may throw or cancel
  | 'DICE_ROLLING' // throw committed, result fixed by the host, dice in flight (timed)
  | 'JAIL_DECISION' // current is in jail: payJailFine | useJailCard | grab+roll for doubles
  | 'DISPLAYING_MOVEMENT_PATH' // glowing path + landing marker shown (timed)
  | 'CHARACTER_MOVING' // figure walks the path (timed, length depends on steps)
  | 'CHARACTER_LANDING' // landing animation (timed); THEN the field resolves
  | 'DISPLAYING_CARD' // drawn card is face up; `card` set; effect NOT applied yet (timed or dismissCard)
  | 'AWAITING_PLAYER_DECISION' // `decision` describes what is asked (buy/auction/skip, card choice, debt)
  | 'ACTIVE_AUCTION'
  | 'EXTRA_ROLL_ANNOUNCEMENT' // "PASCH! NOCH MAL!" (timed) — dice locked
  | 'READY_TO_END_TURN' // management allowed, `endTurn`
  | 'GAME_OVER';

/** Phases in which the dice may be touched by `current` (single source of truth, client and host). */
export const DICE_UNLOCKED_PHASES: readonly Phase[] = ['READY_TO_ROLL', 'JAIL_DECISION'];

export interface MovePath {
  from: number;
  to: number;
  /** every field index the figure steps on, in order, ending with `to` (empty for a teleport) */
  steps: number[];
  /** +1 forward, -1 backward (cards) */
  dir: 1 | -1;
  passesGo: boolean;
  reason: 'dice' | 'card' | 'jail';
  /** true when the figure is moved directly (to jail) instead of walking */
  teleport: boolean;
}

export type Decision =
  | { kind: 'buy'; space: number; price: number; canAfford: boolean; auctionAllowed: boolean; skipAllowed: boolean }
  | { kind: 'debt'; amount: number };

export interface Debt {
  debtor: string;
  amount: number;
  payees: { to: Party; amount: number }[];
  reason: PayReason;
  space?: number;
  /** what happens once paid: leave jail and walk `total` */
  after: null | { kind: 'jailMove'; total: number };
}

export interface AuctionState {
  space: number;
  currentBid: number;
  highBidder: string | null;
  passed: string[];
  participants: string[];
}

export interface TradeSide {
  cash: number;
  spaces: number[];
  jailCards: number;
}
export interface Trade {
  id: number;
  from: string;
  to: string;
  give: TradeSide;
  get: TradeSide;
}

export type PayReason =
  | 'go'
  | 'rent'
  | 'tax'
  | 'card'
  | 'jailFine'
  | 'purchase'
  | 'auction'
  | 'build'
  | 'sellBuilding'
  | 'mortgage'
  | 'unmortgage'
  | 'trade'
  | 'bankruptcy';

export interface DeckState {
  draw: string[];
  discard: string[];
}

/** A face-up card (phase DISPLAYING_CARD). The card itself is the FIRST reveal of its outcome. */
export interface ShownCard {
  deck: DeckId;
  cardId: string;
  player: string;
}

export interface LoggedEvent {
  seq: number;
  turnId: number;
  at: number;
  event: GameEvent;
}

export interface State {
  version: 1;
  settings: Settings;
  players: PlayerState[];
  /** turn order (player ids) decided in STARTING_ORDER; `players` keeps seat order */
  order: string[];
  current: string;
  /** increments every new turn */
  turnId: number;
  /** increments with every accepted action; every Action must carry the current value */
  seq: number;
  /** increments every committed throw (one roll attempt = one id); a throw must name the live one */
  rollId: number;
  phase: Phase;
  /** host-clock ms at which the timed phase ends (null for untimed phases) */
  phaseEndsAt: number | null;
  /** host-clock ms at which the current phase began */
  phaseStartedAt: number;
  /** id of the player holding the dice (HOLDING_DICE) */
  holder: string | null;
  dice: [number, number] | null;
  doublesCount: number;
  /** current rolled doubles and may roll again once everything is resolved */
  rollAgain: boolean;
  path: MovePath | null;
  card: ShownCard | null;
  decision: Decision | null;
  /** property index → owner id or null; length 40 */
  owners: (string | null)[];
  /** 0 = just the purchased building, 1..4 houses, 5 = hotel */
  buildings: number[];
  mortgaged: boolean[];
  housesLeft: number;
  hotelsLeft: number;
  bankBalance: number;
  decks: Record<DeckId, DeckState>;
  auction: AuctionState | null;
  trades: Trade[];
  nextTradeId: number;
  /** phase to return to when a grab is cancelled (READY_TO_ROLL or JAIL_DECISION) */
  grabFrom: Phase | null;
  /** pending debt of the current player (decision kind 'debt') */
  debt: Debt | null;
  /** rent modifier set by a card for the next landing ('double' station rent, 'tenX' utility) */
  rentMod: 'double' | 'tenX' | null;
  /**
   * Starting order: ordered buckets of players. A bucket with one player is placed; players in a
   * bucket of 2+ are tied and (re-)roll ONE die; their die this round in `rolls` (null = not yet).
   * Already placed players keep their position.
   */
  startOrder: { buckets: string[][]; rolls: Record<string, number | null>; holding: string[] } | null;
  turnDeadline: number | null;
  startedAt: number;
  winner: string | null;
  /** full game history (transactions, cards, purchases …) — capped at 400 entries */
  history: LoggedEvent[];
}

// ---------- actions ----------

type A<T extends string, P = object> = { type: T; seq: number } & P;

export type Action =
  // starting order (one die each, own die only)
  | A<'orderGrab'>
  | A<'orderCancelGrab'>
  | A<'orderThrow', { throw?: DiceThrow }>
  // dice
  | A<'grab'> // READY_TO_ROLL / JAIL_DECISION → HOLDING_DICE
  | A<'cancelGrab'> // HOLDING_DICE → back, no roll consumed
  | A<'throw', { rollId: number; throw?: DiceThrow2 }> // HOLDING_DICE (or button/space roll straight from READY) → DICE_ROLLING
  | A<'dismissCard'>
  | A<'payJailFine'>
  | A<'useJailCard'>
  | A<'buy'>
  | A<'startAuction'>
  | A<'skipBuy'>
  | A<'bid', { amount: number }>
  | A<'passAuction'>
  | A<'endTurn'>
  | A<'build', { space: number }>
  | A<'sellBuilding', { space: number }>
  | A<'mortgage', { space: number }>
  | A<'unmortgage', { space: number }>
  | A<'proposeTrade', { to: string; give: TradeSide; get: TradeSide }>
  | A<'acceptTrade', { tradeId: number }>
  | A<'declineTrade', { tradeId: number }>
  | A<'cancelTrade', { tradeId: number }>
  | A<'payDebt'>
  | A<'declareBankruptcy'>
  // host-only: advances timed phases / timers; never sent by guests
  | A<'tick', { now: number }>
  // host-only: a holder disconnected → cancel uncommitted grab
  | A<'disconnect', { player: string }>;

export type ActionType = Action['type'];
export type ActionDraft = Action extends infer T ? (T extends Action ? Omit<T, 'seq'> : never) : never;

export type ErrorCode =
  | 'stale'
  | 'gameOver'
  | 'notYourTurn'
  | 'wrongPhase'
  | 'diceLocked'
  | 'invalid'
  | 'insufficientFunds'
  | 'notOwner'
  | 'notAllowed'
  | 'noSupply'
  | 'unknownPlayer'
  | 'notFound';

export interface ActionError {
  error: ErrorCode;
  message: string;
}
export interface ActionOk {
  state: State;
  events: GameEvent[];
}
export type ApplyResult = ActionOk | ActionError;
export const isError = (r: ApplyResult): r is ActionError => 'error' in r;

// ---------- events ----------

export type GameEvent =
  | { type: 'phase'; phase: Phase; endsAt: number | null }
  | { type: 'orderRolled'; player: string; value: number; throw?: DiceThrow }
  | { type: 'orderTie'; players: string[]; value: number }
  | { type: 'orderDecided'; order: string[] }
  | { type: 'turnStarted'; player: string; turnId: number }
  | { type: 'diceGrabbed'; player: string }
  | { type: 'diceReleased'; player: string; cancelled: boolean }
  | { type: 'diceRolled'; player: string; dice: [number, number]; doubles: boolean; rollId: number; throw?: DiceThrow2 }
  | { type: 'pathShown'; player: string; path: MovePath }
  | { type: 'arrived'; player: string; space: number }
  /** money moved; `space` = field it concerns (rent, purchase, build …) */
  | { type: 'paid'; from: Party; to: Party; amount: number; reason: PayReason; space?: number }
  | { type: 'bought'; player: string; space: number; price: number }
  | { type: 'buySkipped'; player: string; space: number }
  | { type: 'auctionStarted'; space: number; participants: string[] }
  | { type: 'auctionBid'; player: string; amount: number }
  | { type: 'auctionPassed'; player: string }
  | { type: 'auctionWon'; player: string; space: number; price: number }
  | { type: 'auctionNoSale'; space: number }
  | { type: 'cardDrawn'; player: string; deck: DeckId; cardId: string }
  | { type: 'cardDismissed'; player: string; deck: DeckId; cardId: string }
  | { type: 'jailCardGained'; player: string; deck: DeckId }
  | { type: 'sentToJail'; player: string; reason: 'space' | 'card' | 'tripleDoubles' }
  | { type: 'jailRollFailed'; player: string; jailTurns: number }
  | { type: 'leftJail'; player: string; how: 'fine' | 'card' | 'doubles' | 'forcedFine' }
  | { type: 'extraRoll'; player: string }
  | { type: 'built'; player: string; space: number; level: number }
  | { type: 'soldBuilding'; player: string; space: number; level: number; proceeds: number }
  | { type: 'mortgaged'; player: string; space: number; amount: number }
  | { type: 'unmortgaged'; player: string; space: number; cost: number }
  | { type: 'propertyTransferred'; from: string; to: string; space: number; reason: 'trade' | 'bankruptcy' }
  | { type: 'propertyReturnedToBank'; space: number }
  | { type: 'tradeProposed'; trade: Trade }
  | { type: 'tradeAccepted'; trade: Trade }
  | { type: 'tradeDeclined'; trade: Trade }
  | { type: 'tradeCancelled'; trade: Trade }
  | { type: 'bankrupt'; player: string; creditor: Party }
  | { type: 'turnEnded'; player: string }
  | { type: 'gameOver'; winner: string; ranking: { player: string; netWorth: number }[] };

export type EventType = GameEvent['type'];
