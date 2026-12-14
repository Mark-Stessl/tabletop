// Stadtgold — state, actions, events and error types. Everything here is plain JSON.
import type { DeckId } from './board';
import type { Settings } from './settings';
import type { DiceThrow2 } from '../dice2';

/** Money endpoints: a player id, or the reserved ids 'bank' and 'pot' (Free Parking pot). */
export type Party = string;
export const BANK = 'bank';
export const POT = 'pot';

export type PlayerInit = { id: string; name: string; color: string; token: string };

export interface PlayerState extends PlayerInit {
  cash: number;
  position: number;
  inJail: boolean;
  /** Failed doubles attempts while in jail (0..maxJailTurns). */
  jailTurns: number;
  /** One entry per held "get out of jail free" card: the deck it came from. */
  getOutCards: DeckId[];
  eliminated: boolean;
  /** 1 for the first to go bankrupt, 2 for the next ... */
  outRank?: number;
}

export type Phase =
  | 'orderRoll' // game start: every player rolls once, the highest total starts (ties roll again)
  | 'awaitRoll' // current player must roll (also again after doubles)
  | 'jailDecision' // current player is in jail: payJailFine | useJailCard | roll
  | 'awaitBuyDecision' // landed on an unowned space: buy | declineBuy (stays with the bank, no auction)
  | 'auction' // an owner auctions a property: everyone else may bid / passAuction
  | 'raiseFunds' // a debt is pending: sell/mortgage/trade, then payDebt or declareBankruptcy
  | 'awaitEndTurn' // turn is done; management still possible; endTurn
  | 'gameOver';

export interface AuctionState {
  space: number;
  currentBid: number;
  highBidder: string | null;
  /** Players who withdrew (or can no longer outbid). */
  passed: string[];
  /** Players that were allowed to take part when the auction started. */
  participants: string[];
  /**
   * The owner who put the property up for auction (gets the winning bid, cannot bid).
   * Missing only in old saves where the bank auctioned an unbought property.
   */
  seller?: string;
  /** Phase the seller's turn returns to when the auction ends. */
  resume?: Phase;
}

/** Houses and hotels a player still has in their own supply. */
export interface BuildingSupply {
  houses: number;
  hotels: number;
}

export interface TradeSide {
  cash: number;
  spaces: number[];
  /** Number of get-out-of-jail cards. */
  jailCards: number;
}

/** `give` goes from -> to, `get` goes to -> from. */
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
  | 'mortgageInterest'
  | 'trade'
  | 'bankruptcy'
  | 'pot';

export interface Debt {
  debtor: string;
  /** Total owed. */
  amount: number;
  payees: { to: Party; amount: number }[];
  reason: PayReason;
  /** What happens once the debt is paid. */
  after: null | { kind: 'jailMove'; total: number };
}

export interface DeckState {
  draw: string[]; // card ids, next card first
  discard: string[];
}

export interface LoggedEvent {
  seq: number;
  turnId: number;
  event: GameEvent;
}

export interface State {
  version: 1;
  boardId: string;
  settings: Settings;
  /** Clockwise turn order (as given to createGame). */
  players: PlayerState[];
  /** Id of the player whose turn it is. */
  current: string;
  /** Increments when a new turn starts. */
  turnId: number;
  /** Increments with every accepted action; every Action must carry the current value. */
  seq: number;
  phase: Phase;
  /** Last dice roll of this turn (null before the first roll). */
  dice: [number, number] | null;
  doublesCount: number;
  /** True when the current player rolled doubles and gets another roll. */
  rollAgain: boolean;
  /** owners[i] = player id or null. Length 40. */
  owners: (string | null)[];
  /** 0..4 houses, 5 = hotel. */
  buildings: number[];
  mortgaged: boolean[];
  /**
   * Every player's own house/hotel supply (settings.official.houseSupply / hotelSupply each).
   * Old saves had one shared `housesLeft` / `hotelsLeft`; `migrateState` converts them.
   */
  supply: Record<string, BuildingSupply>;
  /** Net money issued by the bank (negative). sum(cash) + pot + bankBalance === 0 always. */
  bankBalance: number;
  /** Free Parking pot (only grows with the jackpot house rule). */
  pot: number;
  decks: Record<DeckId, DeckState>;
  /** Space the current player may buy (phase awaitBuyDecision). */
  pendingBuy: number | null;
  auction: AuctionState | null;
  trades: Trade[];
  nextTradeId: number;
  debt: Debt | null;
  /** ms timestamp by which the next action is due (null when the timer is off / no `now` given). */
  turnDeadline: number | null;
  /** ms timestamp of game start (given to createGame). */
  startedAt: number;
  winner: string | null;
  /** Opening roll (phase orderRoll): totals rolled this round by the players still in it. */
  startRolls?: Record<string, number>;
  /** Players still rolling for the start (ties roll again), in seat order. */
  startContenders?: string[];
  /** Last ~50 events. */
  history: LoggedEvent[];
}

// ---------- actions ----------

type A<T extends string, P = object> = { type: T; seq: number } & P;

export type Action =
  | A<'roll'> // awaitRoll or (in jail) jailDecision: try for doubles
  | A<'payJailFine'>
  | A<'useJailCard'>
  | A<'buy'>
  | A<'declineBuy'> // leave the property unowned with the bank (no auction)
  | A<'skipBuy'> // old name of declineBuy (kept for older clients)
  | A<'auctionProperty', { space: number }> // owner puts one of their properties up for auction
  | A<'bid', { amount: number }>
  | A<'passAuction'>
  | A<'endTurn'>
  | A<'build', { space: number }>
  | A<'sellBuilding', { space: number }>
  | A<'mortgage', { space: number }>
  | A<'unmortgage', { space: number }>
  | A<'proposeTrade', { to: string; give: TradeSide; get: TradeSide }>
  | A<'acceptTrade', { tradeId: number; unmortgage?: number[] }>
  | A<'declineTrade', { tradeId: number }>
  | A<'counterTrade', { tradeId: number; give: TradeSide; get: TradeSide }>
  | A<'cancelTrade', { tradeId: number }>
  | A<'payDebt'>
  | A<'declareBankruptcy'>
  | A<'timeUp', { now: number }>;

export type ActionType = Action['type'];

/** An action without the sequence number (used by legalActions / timeoutAction). */
export type ActionDraft = Action extends infer T ? (T extends Action ? Omit<T, 'seq'> : never) : never;

export type LegalAction = ActionDraft & { maxAmount?: number };

// ---------- errors ----------

export type ErrorCode =
  | 'stale' // seq mismatch
  | 'gameOver'
  | 'notYourTurn'
  | 'wrongPhase'
  | 'invalid' // malformed input
  | 'insufficientFunds'
  | 'notOwner'
  | 'notAllowed' // rule violation (even-building, mortgage restrictions, ...)
  | 'noSupply' // housing shortage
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

export function isError(r: ApplyResult): r is ActionError {
  return 'error' in r;
}

// ---------- events ----------

export type MoveReason = 'dice' | 'card' | 'jail';

export type GameEvent =
  | { type: 'turnStarted'; player: string; turnId: number }
  | { type: 'turnEnded'; player: string }
  /** `throw` = the roller's recorded physical throw (attached by the room host to the broadcast only) */
  | { type: 'diceRolled'; player: string; dice: [number, number]; doubles: boolean; forRent?: boolean; forStart?: boolean; throw?: DiceThrow2 }
  | { type: 'startRollTie'; players: string[]; total: number }
  | { type: 'startDecided'; player: string; rolls: Record<string, number> }
  | { type: 'moved'; player: string; from: number; to: number; passedGo: boolean; reason: MoveReason }
  | { type: 'rentWaived'; player: string; space: number; owner: string; reason: 'ownerInJail' }
  | { type: 'paid'; from: Party; to: Party; amount: number; reason: PayReason }
  | { type: 'bought'; player: string; space: number; price: number }
  | { type: 'buySkipped'; player: string; space: number }
  /** `seller` = the owner auctioning the property (missing only for old bank auctions) */
  | { type: 'auctionStarted'; space: number; participants: string[]; seller?: string }
  | { type: 'auctionBid'; player: string; amount: number }
  | { type: 'auctionPassed'; player: string; auto: boolean }
  /** the winner paid `price` to `seller` (to the bank when there is no seller) */
  | { type: 'auctionWon'; player: string; space: number; price: number; seller?: string }
  /** nobody bid: the property stays with `seller` (with the bank when there is no seller) */
  | { type: 'auctionNoSale'; space: number; seller?: string }
  | { type: 'cardDrawn'; player: string; deck: DeckId; cardId: string }
  | { type: 'sentToJail'; player: string; reason: 'space' | 'card' | 'tripleDoubles' }
  | { type: 'jailRollFailed'; player: string; jailTurns: number }
  | { type: 'leftJail'; player: string; how: 'fine' | 'card' | 'doubles' | 'forcedFine' }
  | { type: 'built'; player: string; space: number; level: number }
  | { type: 'soldBuilding'; player: string; space: number; level: number; levelsSold: number; proceeds: number }
  | { type: 'mortgaged'; player: string; space: number; amount: number }
  | { type: 'unmortgaged'; player: string; space: number; cost: number }
  | { type: 'propertyTransferred'; from: string; to: string; space: number; reason: 'trade' | 'bankruptcy' }
  | { type: 'jailCardTransferred'; from: string; to: string; deck: DeckId }
  | { type: 'jailCardReturned'; player: string; deck: DeckId }
  | { type: 'propertyReturnedToBank'; space: number }
  | { type: 'tradeProposed'; trade: Trade }
  | { type: 'tradeAccepted'; trade: Trade }
  | { type: 'tradeDeclined'; trade: Trade }
  | { type: 'tradeCountered'; oldTradeId: number; trade: Trade }
  | { type: 'tradeCancelled'; trade: Trade; why: 'proposer' | 'invalid' }
  | { type: 'raiseFunds'; player: string; amount: number; creditor: Party; reason: PayReason }
  | { type: 'bankrupt'; player: string; creditor: Party }
  | { type: 'potCollected'; player: string; amount: number }
  /** the sausage stand at the rest stop (snacks.ts) */
  | { type: 'snack'; player: string; snack: string }
  | { type: 'gameOver'; winner: string; reason: 'lastStanding' | 'timeLimit'; ranking: { player: string; netWorth: number }[] };

export type EventType = GameEvent['type'];
