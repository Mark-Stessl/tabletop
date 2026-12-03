// Computer players for Stadtgold. Pure: given a state, which bot must act and what it does.
// Plays a sensible, cautious game: buys when it keeps a cash reserve, bids up to ~80 % of the list
// price, builds evenly on full groups when rich, never trades (declines every offer).

import { isOwnable } from './board';
import { getBoard } from './boards';
import { getPlayer, legalActions, unmortgageCost } from './engine';
import type { ActionDraft, LegalAction, State } from './types';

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

  const decline = find('declineTrade')[0];
  if (decline) return strip(decline);

  switch (s.phase) {
    case 'auction': {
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
      if (has('skipBuy')) return { type: 'skipBuy' };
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
