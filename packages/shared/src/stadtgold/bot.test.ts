import { describe, expect, it } from 'vitest';
import { applyAction, timeoutAction } from './engine';
import { isError } from './types';
import { createRng } from './rng';
import { botAction, botActor } from './bot';
import type { Action } from './types';
import { checkInvariants, edit, newGame } from './testutil';

/** plays an all-bot game; returns the final state and the number of actions */
function playOut(players: number, seed: number) {
  let s = newGame(players, { house: { timeLimitMinutes: 0 } }, seed);
  const bots = new Set(s.players.map((p) => p.id));
  const rng = createRng(seed * 7 + 1);
  let n = 0;
  for (; n < 1500 && s.phase !== 'gameOver'; n++) {
    const id = botActor(s, bots);
    expect(id).not.toBeNull();
    const draft = botAction(s, id!) ?? timeoutAction(s)!.action;
    const r = applyAction(s, id!, { ...draft, seq: s.seq } as Action, rng);
    if (isError(r)) throw new Error(`${draft.type}: ${r.message}`);
    s = r.state;
    if (n % 50 === 0) checkInvariants(s, `seed ${seed} step ${n}`);
  }
  return { s, n };
}

describe('Stadtgold bots', () => {
  it('play legal games without getting stuck (2–8 bots, several seeds)', { timeout: 30_000 }, () => {
    for (const [players, seed] of [[2, 1], [4, 3], [8, 5]] as const) {
      const { s, n } = playOut(players, seed);
      expect(n).toBeGreaterThan(10);
      // either finished or still moving after many turns (cautious bots can take long), never stuck
      checkInvariants(s);
    }
  });

  it('only bots that have to act are picked', () => {
    const s = newGame(3);
    expect(botActor(s, new Set(['p2']))).toBeNull(); // p1's turn, a human
    expect(botActor(s, new Set(['p1']))).toBe('p1');
    expect(botAction(s, 'p1')).toEqual({ type: 'roll' });
  });
});

describe('Stadtgold bots in owner auctions', () => {
  it('the seller is never asked to act; a bidding bot bids within its limit, then the turn goes back', () => {
    const s0 = edit(newGame(2), (c) => (c.owners[3] = 'p1'));
    const r = applyAction(s0, 'p1', { type: 'auctionProperty', space: 3, seq: s0.seq }, createRng(1));
    if (isError(r)) throw new Error(r.message);
    const bots = new Set(['p1', 'p2']);
    expect(botActor(r.state, bots)).toBe('p2');
    const bid = botAction(r.state, 'p2');
    expect(bid).toMatchObject({ type: 'bid' });
    const r2 = applyAction(r.state, 'p2', { ...bid!, seq: r.state.seq } as Action, createRng(1));
    if (isError(r2)) throw new Error(r2.message);
    expect(r2.state.owners[3]).toBe('p2');
    expect(r2.state.phase).toBe('awaitRoll');
    expect(botActor(r2.state, bots)).toBe('p1');
    checkInvariants(r2.state);
  });
});

describe('Stadtgold bot trades', () => {
  const offer = (give: number, getSpaces: number[], giveSpaces: number[] = []) =>
    edit(newGame(2), (c) => {
      c.owners[1] = 'p2';
      c.owners[3] = 'p2';
      c.owners[6] = 'p1';
      c.trades = [{ id: 1, from: 'p1', to: 'p2', give: { cash: give, spaces: giveSpaces, jailCards: 0 }, get: { cash: 0, spaces: getSpaces, jailCards: 0 } }];
    });
  it('accepts an offer that pays off', () => {
    const s = offer(400, [1]);
    expect(botActor(s, new Set(['p2']))).toBe('p2');
    expect(botAction(s, 'p2')).toMatchObject({ type: 'acceptTrade', tradeId: 1 });
  });
  it('declines a lowball offer', () => {
    expect(botAction(offer(10, [1]), 'p2')).toMatchObject({ type: 'declineTrade', tradeId: 1 });
  });
  it('accepts a gift', () => {
    const s = offer(0, [], [6]);
    expect(botAction(s, 'p2')).toMatchObject({ type: 'acceptTrade', tradeId: 1 });
  });
});
