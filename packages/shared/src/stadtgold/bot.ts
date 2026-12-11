// Computer players for Stadtgold. Pure: given a state, which bot must act and what it does.
// Plays a sensible, cautious game: buys when it keeps a cash reserve, bids up to ~80 % of the list
// price, builds evenly on full groups when rich, and accepts trade offers that are worth more to it than
// what it gives (a colour group it completes counts extra, handing someone else a full group costs extra).

import { isOwnable } from './board';
import { getBoard } from './boards';
import { getPlayer, legalActions, unmortgageCost } from './engine';
import type { ActionDraft, LegalAction, State, Trade, TradeSide } from './types';

/** cash a bot keeps after buying / bidding / building */
const BUY_RESERVE = 200;
const BID_RESERVE = 150;
const BUILD_MIN_CASH = 500;
const BUILD_RESERVE = 300;
const UNMORTGAGE_MIN_CASH = 700;

/** The bot that has to act now for the game to go on (null = nobody, or a human). */
export function botActor(s: State, bots: ReadonlySet<string>): string | null {
  if (s.phase === 'gameOver') return null;
  const offered = s.trades.find((t) => bots.has(t.to));
  if (offered) return offered.to;
  if (s.phase === 'auction' && s.auction) {
    const a = s.auction;
    return a.participants.find((id) => bots.has(id) && !a.passed.includes(id) && id !== a.highBidder) ?? null;
  }
  return bots.has(s.current) ? s.current : null;
}

const strip = (a: LegalAction): ActionDraft => {
  const { maxAmount: _m, ...d } = a;
  return d as ActionDraft;
};

/** What bot `id` does now (null = nothing legal; the caller falls back to timeoutAction). */
export function botAction(s: State, id: string): ActionDraft | null {
  const me = getPlayer(s, id);
  if (!me || me.eliminated || s.phase === 'gameOver') return null;
  const legal = legalActions(s, id);
  const find = <T extends LegalAction['type']>(t: T) => legal.filter((a) => a.type === t) as Extract<LegalAction, { type: T }>[];
  const has = (t: LegalAction['type']) => legal.some((a) => a.type === t);
  const board = getBoard(s.boardId);

  // an offer to me: take it when it pays off, otherwise say no
  const offer = s.trades.find((t) => t.to === id);
  if (offer) {
    const accept = find('acceptTrade').find((a) => a.tradeId === offer.id);
    if (accept && tradeGain(s, id, offer) > 0) return { type: 'acceptTrade', tradeId: offer.id };
    const decline = find('declineTrade').find((a) => a.tradeId === offer.id) ?? find('declineTrade')[0];
    if (decline) return strip(decline);
  }
  const decline = find('declineTrade')[0];
  if (decline) return strip(decline);

  switch (s.phase) {
    case 'auction': {
      // an owner auctions a property (the seller is never a participant); bots never sell this way
      const a = s.auction!;
      const sp = board.spaces[a.space];
      const limit = isOwnable(sp) ? Math.floor(sp.price * 0.8) : 0;
      const bid = find('bid')[0];
      const step = Math.max(10, Math.round(limit * 0.05));
      const amount = Math.max(bid?.amount ?? 0, a.currentBid + step);
      if (bid && amount <= limit && amount <= (bid.maxAmount ?? me.cash) && me.cash - amount >= BID_RESERVE) return { type: 'bid', amount };
      return has('passAuction') ? { type: 'passAuction' } : null;
    }
    case 'jailDecision': {
      if (has('useJailCard')) return { type: 'useJailCard' };
      // early on (much land still free) it is worth getting out to buy; later sitting is cheaper
      const free = s.owners.filter((o, i) => o === null && isOwnable(board.spaces[i])).length;
      if (has('payJailFine') && free > 8 && me.cash >= s.settings.official.jailFine + BUY_RESERVE) return { type: 'payJailFine' };
      return has('roll') ? { type: 'roll' } : null;
    }
    case 'orderRoll':
    case 'awaitRoll':
      return has('roll') ? { type: 'roll' } : null;
    case 'awaitBuyDecision': {
      const sp = s.pendingBuy !== null ? board.spaces[s.pendingBuy] : null;
      if (sp && isOwnable(sp) && has('buy') && me.cash - sp.price >= BUY_RESERVE) return { type: 'buy' };
      // not buying leaves it with the bank (no auction)
      return has('declineBuy') ? { type: 'declineBuy' } : null;
    }
    case 'raiseFunds': {
      if (has('payDebt')) return { type: 'payDebt' };
      // sell the most built-up house first, then mortgage the cheapest land
      const sell = find('sellBuilding').sort((x, y) => (s.buildings[y.space] ?? 0) - (s.buildings[x.space] ?? 0))[0];
      if (sell) return strip(sell);
      const mort = find('mortgage').sort((x, y) => mortgageOf(s, x.space) - mortgageOf(s, y.space))[0];
      if (mort) return strip(mort);
      return has('declareBankruptcy') ? { type: 'declareBankruptcy' } : null;
    }
    case 'awaitEndTurn': {
      if (me.cash >= UNMORTGAGE_MIN_CASH) {
        const un = find('unmortgage').sort((x, y) => unmortgageCost(s, x.space) - unmortgageCost(s, y.space))[0];
        if (un) return strip(un);
      }
      if (me.cash >= BUILD_MIN_CASH) {
        // build evenly: the lowest level first; only if the reserve stays
        const build = find('build')
          .filter((b) => {
            const sp = board.spaces[b.space];
            return sp.kind === 'property' && me.cash - sp.houseCost >= BUILD_RESERVE;
          })
          .sort((x, y) => (s.buildings[x.space] ?? 0) - (s.buildings[y.space] ?? 0))[0];
        if (build) return strip(build);
      }
      return has('endTurn') ? { type: 'endTurn' } : null;
    }
    default:
      return null;
  }
}

function mortgageOf(s: State, space: number): number {
  const sp = getBoard(s.boardId).spaces[space];
  return isOwnable(sp) ? sp.mortgage : 0;
}

/** what the spaces in `spaces` are worth to `who` (a full colour group is worth much more) */
function holdingValue(s: State, who: string, spaces: Set<number>): number {
  const board = getBoard(s.boardId);
  let v = 0;
  const groups = new Map<string, { have: number; total: number; price: number }>();
  for (const sp of board.spaces) {
    if (!isOwnable(sp)) continue;
    const key = sp.kind === 'property' ? sp.group : sp.kind;
    const g = groups.get(key) ?? { have: 0, total: 0, price: 0 };
    g.total++;
    if (spaces.has(sp.index)) {
      g.have++;
      g.price += sp.price;
      v += s.mortgaged[sp.index] ? sp.price - sp.mortgage * 1.1 : sp.price;
    }
    groups.set(key, g);
  }
  for (const [key, g] of groups) {
    if (g.have < 2) continue;
    const full = g.have === g.total;
    // a complete street group can be built on: worth about double; stations / works add up too
    if (key === 'station' || key === 'utility') v += g.price * 0.25 * (g.have - 1);
    else v += full ? g.price * 1.0 : g.price * 0.2;
  }
  return v;
}

const sideCash = (t: TradeSide) => t.cash + t.jailCards * 50;

/**
 * How much bot `id` gains by accepting `t` (offered to it), in Taler, after a small margin: its own
 * holdings before vs after, plus what the other player gains in groups (that counts against it).
 */
export function tradeGain(s: State, id: string, t: Trade): number {
  const other = t.from;
  const own = (who: string) => new Set(s.owners.flatMap((o, i) => (o === who ? [i] : [])));
  const mine = own(id);
  const theirs = own(other);
  const mineAfter = new Set([...mine].filter((i) => !t.get.spaces.includes(i)).concat(t.give.spaces));
  const theirsAfter = new Set([...theirs].filter((i) => !t.give.spaces.includes(i)).concat(t.get.spaces));
  const myGain = holdingValue(s, id, mineAfter) - holdingValue(s, id, mine) + sideCash(t.give) - sideCash(t.get);
  // the other side's group bonus beyond the plain land they get is a threat to me
  const theirLand = t.get.spaces.reduce((v, i) => {
    const sp = getBoard(s.boardId).spaces[i];
    return v + (isOwnable(sp) ? sp.price : 0);
  }, 0);
  const theirBonus = holdingValue(s, other, theirsAfter) - holdingValue(s, other, theirs) - theirLand;
  const me = getPlayer(s, id);
  // never trade itself into having no cash cushion
  if (!me || me.cash - t.get.cash < BID_RESERVE / 2) return -1;
  const margin = 20 + 0.05 * (sideCash(t.get) + theirLand);
  return myGain - Math.max(0, theirBonus) * 0.8 - margin;
}
