// Bauland — simple computer player. Returns the next action a bot `id` wants to take, or null.
import { FIELDS, groupMembers } from './board';
import { canBuild, canMortgage, canSell, diceUnlockedFor, orderDieUnlockedFor, ownedBy, player } from './engine';
import type { ActionDraft, State } from './types';

const RESERVE = 150;

export function botAction(s: State, id: string): ActionDraft | null {
  const me = player(s, id);
  if (!me || me.eliminated) return null;
  if (s.phase === 'STARTING_ORDER') return orderDieUnlockedFor(s, id) ? { type: 'orderThrow' } : null;

  // trades offered to the bot: decline (keeps bots predictable)
  const offer = s.trades.find((t) => t.to === id);
  if (offer) return { type: 'declineTrade', tradeId: offer.id };

  if (s.phase === 'ACTIVE_AUCTION' && s.auction) {
    const a = s.auction;
    if (!a.participants.includes(id) || a.passed.includes(id) || a.highBidder === id) return null;
    const f = FIELDS[a.space]!;
    const worth = 'price' in f ? f.price : 0;
    const next = a.currentBid + 10;
    return next <= Math.min(worth, me.cash - RESERVE) ? { type: 'bid', amount: next } : { type: 'passAuction' };
  }

  if (s.current !== id) return null;

  if (s.debt?.debtor === id) {
    if (me.cash >= s.debt.amount) return { type: 'payDebt' };
    for (const i of ownedBy(s, id)) if (!canSell(s, id, i)) return { type: 'sellBuilding', space: i };
    for (const i of ownedBy(s, id)) if (!canMortgage(s, id, i)) return { type: 'mortgage', space: i };
    return { type: 'declareBankruptcy' };
  }

  switch (s.phase) {
    case 'JAIL_DECISION':
      if (me.jailCards.length) return { type: 'useJailCard' };
      if (me.cash > s.settings.jailFine + 400) return { type: 'payJailFine' };
      return diceUnlockedFor(s, id) ? { type: 'throw', rollId: s.rollId } : null;
    case 'READY_TO_ROLL':
      return diceUnlockedFor(s, id) ? { type: 'throw', rollId: s.rollId } : null;
    case 'DISPLAYING_CARD':
      return null; // let it be read, the host's timer dismisses it
    case 'AWAITING_PLAYER_DECISION':
      if (s.decision?.kind === 'buy') {
        if (s.decision.canAfford && me.cash - s.decision.price >= RESERVE / 2) return { type: 'buy' };
        return s.decision.skipAllowed ? { type: 'skipBuy' } : { type: 'startAuction' };
      }
      return null;
    case 'READY_TO_END_TURN': {
      for (const i of ownedBy(s, id)) {
        const f = FIELDS[i]!;
        if (f.kind !== 'street' || s.buildings[i]! >= 5) continue;
        if (!groupMembers(f.group).every((g) => s.owners[g] === id)) continue;
        if (me.cash - f.houseCost < RESERVE * 2) continue;
        if (!canBuild(s, id, i)) return { type: 'build', space: i };
      }
      return { type: 'endTurn' };
    }
    default:
      return null;
  }
}
