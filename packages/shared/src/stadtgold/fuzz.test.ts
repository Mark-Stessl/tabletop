// Random full games driven by a simple scripted policy; invariants are checked after every action.
import { describe, expect, it } from 'vitest';
import { applyAction, createGame, createRng, legalActions, timeoutAction, type Action, type ActionDraft, type Rng, type SettingsInput, type State } from './index';
import { checkInvariants, ids } from './testutil';

const MAX_ACTIONS = 3000;

function play(n: number, seed: number, settings: SettingsInput = {}, withTrades = true) {
  const gameRng = createRng(seed);
  const pol = createRng(seed * 7919 + 13);
  let s = createGame(
    ids(n).map((id, i) => ({ id, name: id, color: String(i), token: String(i) })),
    settings,
    gameRng,
  );
  let steps = 0;
  const stats = { trades: 0, bankruptcies: 0, builds: 0, auctions: 0, jail: 0 };

  const tryAct = (pid: string, draft: ActionDraft): boolean => {
    const r = applyAction(s, pid, { ...draft, seq: s.seq } as Action, gameRng);
    if ('error' in r) return false;
    s = r.state;
    steps++;
    for (const e of r.events) {
      if (e.type === 'tradeAccepted') stats.trades++;
      if (e.type === 'bankrupt') stats.bankruptcies++;
      if (e.type === 'built') stats.builds++;
      if (e.type === 'auctionStarted') stats.auctions++;
      if (e.type === 'sentToJail') stats.jail++;
    }
    checkInvariants(s, `seed ${seed}, step ${steps}, ${draft.type}`);
    return true;
  };

  while (s.phase !== 'gameOver' && steps < MAX_ACTIONS) {
    const pid = s.current;
    const p = s.players.find((x) => x.id === pid)!;
    const owned = s.owners.map((o, i) => (o === pid ? i : -1)).filter((i) => i >= 0);

    // random trade chatter by anyone (not during auctions)
    if (withTrades && s.phase !== 'auction' && pol.int(1, 12) === 1) {
      const others = s.players.filter((x) => !x.eliminated && x.id !== pid);
      const to = others[pol.int(0, others.length - 1)]!;
      const mine = owned.filter(() => pol.int(1, 3) === 1).slice(0, 2);
      tryAct(pid, {
        type: 'proposeTrade',
        to: to.id,
        give: { cash: pol.int(0, 80), spaces: mine, jailCards: p.getOutCards.length && pol.int(1, 2) === 1 ? 1 : 0 },
        get: { cash: pol.int(0, 80), spaces: [], jailCards: 0 },
      });
      const open = s.trades.find((t) => t.to !== pid) ?? s.trades[0];
      if (open) {
        const roll = pol.int(1, 3);
        if (roll === 1) tryAct(open.to, { type: 'acceptTrade', tradeId: open.id, unmortgage: [] });
        else if (roll === 2) tryAct(open.to, { type: 'declineTrade', tradeId: open.id });
      }
    }

    switch (s.phase) {
      case 'orderRoll':
      case 'awaitRoll':
      case 'jailDecision': {
        if (s.phase === 'jailDecision') {
          if (p.getOutCards.length && tryAct(pid, { type: 'useJailCard' })) break;
          if (pol.int(1, 4) === 1 && tryAct(pid, { type: 'payJailFine' })) break;
        }
        // occasionally manage first
        if (pol.int(1, 3) === 1) manage(pid, owned);
        if ((s.phase as string) === 'auction') break; // the owner put a property up for auction first
        if (!tryAct(pid, { type: 'roll' })) throw new Error('roll failed');
        break;
      }
      case 'awaitBuyDecision': {
        const price = (s.pendingBuy !== null && (require_price(s.pendingBuy))) || 0;
        if (pol.int(1, 5) > 1 && p.cash >= price + 50) tryAct(pid, { type: 'buy' });
        else tryAct(pid, { type: 'declineBuy' });
        break;
      }
      case 'auction': {
        const a = s.auction!;
        const live = a.participants.filter((id) => !a.passed.includes(id) && id !== a.highBidder);
        if (live.length === 0) throw new Error('auction stuck with only the high bidder remaining');
        const who = live[pol.int(0, live.length - 1)]!;
        const cash = s.players.find((x) => x.id === who)!.cash;
        const bid = a.currentBid + pol.int(1, 40);
        if (pol.int(1, 3) > 1 && bid <= cash && bid <= 300) {
          if (!tryAct(who, { type: 'bid', amount: bid })) tryAct(who, { type: 'passAuction' });
        } else tryAct(who, { type: 'passAuction' });
        break;
      }
      case 'raiseFunds': {
        const d = s.debt!;
        if (p.cash >= d.amount) {
          tryAct(pid, { type: 'payDebt' });
          break;
        }
        let acted = false;
        for (const i of owned) {
          if (tryAct(pid, { type: 'sellBuilding', space: i })) {
            acted = true;
            break;
          }
        }
        if (!acted)
          for (const i of owned) {
            if (tryAct(pid, { type: 'mortgage', space: i })) {
              acted = true;
              break;
            }
          }
        if (!acted) tryAct(pid, { type: 'declareBankruptcy' });
        break;
      }
      case 'awaitEndTurn': {
        manage(pid, owned);
        if ((s.phase as string) === 'auction') break;
        if (!tryAct(pid, { type: 'endTurn' })) throw new Error('endTurn failed');
        break;
      }
      default:
        throw new Error('unexpected phase ' + s.phase);
    }

    if (steps % 389 === 0) {
      // legalActions must only list executable actions
      for (const pl of s.players) {
        for (const a of legalActions(s, pl.id)) {
          const { maxAmount: _m, ...draft } = a;
          const r = applyAction(s, pl.id, { ...draft, seq: s.seq } as Action, createRng(1));
          expect('error' in r).toBe(false);
        }
      }
      expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    }
  }

  function require_price(i: number): number {
    const sp = createdBoard().spaces[i] as { price: number };
    return sp.price;
  }
  function manage(pid: string, owned: number[]) {
    if (s.phase === 'gameOver') return;
    for (const i of owned) {
      if (pol.int(1, 2) === 1) tryAct(pid, { type: 'build', space: i });
      else if (pol.int(1, 8) === 1) tryAct(pid, { type: 'unmortgage', space: i });
      else if (pol.int(1, 6) === 1 && tryAct(pid, { type: 'auctionProperty', space: i })) return;
    }
  }
  return { s, steps, stats };
}

import { getBoard } from './boards';
const createdBoard = () => getBoard('city-gold');

describe('random full games (scripted policy)', () => {
  const cases: [number, number, SettingsInput][] = [];
  for (let n = 2; n <= 8; n++) {
    cases.push([n, n * 11, {}]);
    cases.push([n, n * 11 + 1, { house: { startingMoney: 700, freeParkingJackpot: true } }]);
  }
  cases.push([4, 99, { house: { startingProperties: 4, startingMoney: 500 } }]);

  it.each(cases)('%i players, seed %i', (n, seed, settings) => {
    const { s, steps } = play(n, seed, settings);
    expect(steps).toBeGreaterThan(20);
    if (s.phase === 'gameOver') {
      expect(s.players.filter((p) => !p.eliminated)).toHaveLength(1);
      expect(s.winner).toBe(s.players.find((p) => !p.eliminated)!.id);
    }
    expect(s.history.length).toBeLessThanOrEqual(50);
    checkInvariants(s);
  });

  it('a decent share of games finish and exercise bankruptcies, auctions, trades and building', () => {
    let finished = 0;
    const totals = { trades: 0, bankruptcies: 0, builds: 0, auctions: 0, jail: 0 };
    for (let seed = 1; seed <= 12; seed++) {
      const { s, stats } = play(2 + (seed % 4), 1000 + seed, { house: { startingMoney: 400, startingProperties: 3 } });
      if (s.phase === 'gameOver') finished++;
      for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += stats[k];
    }
    expect(finished).toBeGreaterThan(3);
    expect(totals.bankruptcies).toBeGreaterThan(0);
    expect(totals.auctions).toBeGreaterThan(0);
    expect(totals.trades).toBeGreaterThan(0);
    expect(totals.jail).toBeGreaterThan(0);
  });

  it('timer timeouts alone can drive a game without errors', () => {
    const rng: Rng = createRng(5);
    let s: State = createGame(ids(4).map((id) => ({ id, name: id, color: 'x', token: 'y' })), { house: { turnTimerSeconds: 20 } }, rng, 0);
    for (let i = 0; i < 1500 && s.phase !== 'gameOver'; i++) {
      const t = timeoutAction(s)!;
      const r = applyAction(s, t.playerId, { ...t.action, seq: s.seq } as Action, rng, i * 1000);
      if ('error' in r) throw new Error(`${t.action.type}: ${r.message}`);
      s = r.state;
      checkInvariants(s, `timeout step ${i}`);
    }
  });
});
