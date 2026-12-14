import { describe, expect, it } from 'vitest';
import {
  CITY_GOLD_BOARD,
  SPACE,
  applyAction,
  SNACKS,
  createGame,
  createRng,
  legalActions,
  mergeSettings,
  migrateState,
  netWorth,
  rentFor,
  rollDice,
  scriptedRng,
  timeoutAction,
  unmortgageCost,
  type Action,
  type GameEvent,
  type State,
} from './index';
import { act, actErr, checkInvariants, edit, give, ids, newGame, pl, topCard, turnOf } from './testutil';

const find = <T extends GameEvent['type']>(ev: GameEvent[], type: T) =>
  ev.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

const GROUP_SKY = [SPACE.MUEHLBACH, SPACE.FISCHERGASSE, SPACE.HAFENKAI];
const GROUP_MOSS = [SPACE.LINDENGASSE, SPACE.BRUNNENWEG];

describe('board data', () => {
  const sp = CITY_GOLD_BOARD.spaces;
  it('has 40 ordered spaces with the expected kinds', () => {
    expect(sp).toHaveLength(40);
    sp.forEach((s, i) => expect(s.index).toBe(i));
    expect(sp.filter((s) => s.kind === 'property')).toHaveLength(22);
    expect(sp.filter((s) => s.kind === 'station')).toHaveLength(4);
    expect(sp.filter((s) => s.kind === 'utility')).toHaveLength(2);
    expect(sp.filter((s) => s.kind === 'chance')).toHaveLength(3);
    expect(sp.filter((s) => s.kind === 'community')).toHaveLength(3);
    expect(sp.filter((s) => s.kind === 'tax')).toHaveLength(2);
    expect(sp[0]!.kind).toBe('go');
    expect(sp[SPACE.JAIL]!.kind).toBe('jail');
    expect(sp[SPACE.GO_TO_JAIL]!.kind).toBe('goToJail');
    expect(sp[SPACE.FREE_PARKING]!.kind).toBe('freeParking');
  });
  it('has 8 colour groups of 2-3, sensible mortgage values and German+English names', () => {
    const groups = new Map<string, number>();
    for (const s of sp) {
      expect(s.name.de.length).toBeGreaterThan(0);
      expect(s.name.en.length).toBeGreaterThan(0);
      if (s.kind === 'property') {
        groups.set(s.group, (groups.get(s.group) ?? 0) + 1);
        expect(s.mortgage * 2).toBe(s.price);
        expect(s.rent).toHaveLength(6);
        expect(s.rent).toEqual([...s.rent].sort((a, b) => a - b));
      }
    }
    expect(groups.size).toBe(8);
    for (const n of groups.values()) expect([2, 3]).toContain(n);
  });
  it('has 16 unique cards per deck with both languages and never uses forbidden words', () => {
    for (const deck of [CITY_GOLD_BOARD.chance, CITY_GOLD_BOARD.community]) {
      expect(deck).toHaveLength(16);
      expect(new Set(deck.map((c) => c.id)).size).toBe(16);
      expect(deck.filter((c) => c.effect.kind === 'jailCard')).toHaveLength(1);
    }
    expect(JSON.stringify(CITY_GOLD_BOARD)).not.toMatch(/monopoly|hasbro|dollar|\$/i);
  });
});

describe('settings, rng, createGame', () => {
  it('defaults and validation', () => {
    const d = mergeSettings();
    expect(d.house.startingMoney).toBe(1500);
    expect(d.official.goSalary).toBe(200);
    expect(d.house.freeParkingJackpot).toBe(false);
    expect(() => mergeSettings({ house: { startingMoney: 0 } })).toThrow();
    expect(() => mergeSettings({ house: { turnTimerSeconds: 1.5 } })).toThrow();
  });
  it('rollDice takes two rng.int(1,6) calls', () => {
    const calls: [number, number][] = [];
    const rng = { int: (a: number, b: number) => (calls.push([a, b]), calls.length), shuffle: <T,>(x: readonly T[]) => [...x] };
    expect(rollDice(rng)).toEqual([1, 2]);
    expect(calls).toEqual([
      [1, 6],
      [1, 6],
    ]);
  });
  it('creates a conserving initial state', () => {
    const s = newGame(4, { house: { startingMoney: 1000 } });
    expect(s.players.map((p) => p.cash)).toEqual([1000, 1000, 1000, 1000]);
    for (const p of s.players) expect(s.supply[p.id]).toEqual({ houses: 32, hotels: 12 });
    expect(s.phase).toBe('awaitRoll');
    expect(s.current).toBe('p1');
    checkInvariants(s);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
  it('rejects bad player lists', () => {
    const mk = (id: string) => ({ id, name: id, color: 'red', token: 't' });
    const rng = createRng(1);
    expect(() => createGame([mk('a')], {}, rng)).toThrow();
    expect(() => createGame(ids(9).map(mk), {}, rng)).toThrow();
    expect(() => createGame([mk('a'), mk('a')], {}, rng)).toThrow();
    expect(() => createGame([mk('a'), mk('bank')], {}, rng)).toThrow();
    expect(createGame(ids(8).map(mk), {}, rng).players).toHaveLength(8);
  });
  it('deals starting properties', () => {
    const s = newGame(4, { house: { startingProperties: 3 } }, 7);
    for (const id of ids(4)) expect(s.owners.filter((o) => o === id)).toHaveLength(3);
    checkInvariants(s);
  });
});

describe('action safety', () => {
  it('rejects stale and duplicated actions, wrong players and phases', () => {
    const s = newGame();
    const r1 = act(s, 'p1', { type: 'roll' }, [1, 2]);
    expect(r1.state.seq).toBe(1);
    // duplicate: same seq again
    const dup = applyAction(r1.state, 'p1', { type: 'roll', seq: 0 }, scriptedRng([1, 2]));
    expect('error' in dup && dup.error).toBe('stale');
    expect(actErr(s, 'p2', { type: 'roll' }).error).toBe('notYourTurn');
    expect(actErr(s, 'p1', { type: 'buy' }).error).toBe('wrongPhase');
    expect(actErr(s, 'p1', { type: 'endTurn' }).error).toBe('wrongPhase');
    expect(actErr(s, 'nobody', { type: 'roll' }).error).toBe('unknownPlayer');
  });
  it('never mutates the input state and returns JSON-serialisable output', () => {
    const s = newGame();
    const before = JSON.stringify(s);
    const r = act(s, 'p1', { type: 'roll' }, [1, 2]);
    expect(JSON.stringify(s)).toBe(before);
    expect(JSON.parse(JSON.stringify(r.state))).toEqual(r.state);
  });
  it('rejects every action after game over', () => {
    const s = edit(newGame(), (c) => {
      c.phase = 'gameOver';
    });
    expect(actErr(s, 'p1', { type: 'roll' }).error).toBe('gameOver');
  });
  it('keeps at most 50 history entries', () => {
    let s = newGame(2);
    for (let i = 0; i < 40; i++) {
      s = act(s, s.current, { type: 'roll' }, [1, 2]).state;
      if (s.phase === 'awaitBuyDecision') s = act(s, s.current, { type: 'declineBuy' }).state;
      while (s.phase === 'auction') s = act(s, s.auction!.participants.find((p) => !s.auction!.passed.includes(p))!, { type: 'passAuction' }).state;
      if (s.phase === 'awaitEndTurn') s = act(s, s.current, { type: 'endTurn' }).state;
    }
    expect(s.history.length).toBeLessThanOrEqual(50);
    expect(s.history.length).toBeGreaterThan(0);
  });
});

describe('movement and buying', () => {
  it('moves, offers a purchase, buys, and ends the turn clockwise', () => {
    let s = newGame();
    let r = act(s, 'p1', { type: 'roll' }, [1, 2]);
    expect(find(r.events, 'diceRolled')[0]).toMatchObject({ dice: [1, 2], doubles: false });
    expect(find(r.events, 'moved')[0]).toMatchObject({ from: 0, to: 3, passedGo: false });
    expect(r.state.phase).toBe('awaitBuyDecision');
    expect(r.state.pendingBuy).toBe(SPACE.BRUNNENWEG);
    s = act(r.state, 'p1', { type: 'buy' }).state;
    expect(s.owners[3]).toBe('p1');
    expect(pl(s, 'p1').cash).toBe(1440);
    expect(s.phase).toBe('awaitEndTurn');
    r = act(s, 'p1', { type: 'endTurn' });
    expect(r.state.current).toBe('p2');
    expect(r.state.turnId).toBe(s.turnId + 1);
    expect(r.state.phase).toBe('awaitRoll');
    checkInvariants(r.state);
  });
  it('cannot buy without enough cash', () => {
    let s = act(newGame(), 'p1', { type: 'roll' }, [1, 2]).state;
    s = edit(s, (c) => (pl(c, 'p1').cash = 30));
    expect(actErr(s, 'p1', { type: 'buy' }).error).toBe('insufficientFunds');
    expect(legalActions(s, 'p1').map((a) => a.type)).not.toContain('buy');
    expect(legalActions(s, 'p1').map((a) => a.type)).toContain('declineBuy');
  });
  it('pays GO when passing and when landing on it', () => {
    let s = turnOf(newGame(), 'p1', 38);
    let r = act(s, 'p1', { type: 'roll' }, [1, 2]);
    expect(find(r.events, 'moved')[0]).toMatchObject({ to: 1, passedGo: true });
    expect(pl(r.state, 'p1').cash).toBe(1700);
    s = turnOf(newGame(), 'p1', 36);
    r = act(s, 'p1', { type: 'roll' }, [1, 3]);
    expect(r.state.players[0]!.position).toBe(0);
    expect(pl(r.state, 'p1').cash).toBe(1900); // house rule: exact landing pays double
    const off = newGame(3, { house: { doubleGoOnLanding: false } });
    r = act(turnOf(off, 'p1', 36), 'p1', { type: 'roll' }, [1, 3]);
    expect(pl(r.state, 'p1').cash).toBe(1700);
    checkInvariants(r.state);
  });
  it('doubles give another roll and three doubles in a row send you to jail', () => {
    let s = newGame();
    let r = act(s, 'p1', { type: 'roll' }, [1, 1]); // to 2 (community)
    expect(r.state.rollAgain).toBe(true);
    s = r.state;
    if (s.phase === 'awaitBuyDecision') s = act(s, 'p1', { type: 'declineBuy' }).state;
    expect(s.phase).toBe('awaitRoll');
    expect(s.doublesCount).toBe(1);
    r = act(s, 'p1', { type: 'roll' }, [2, 2]);
    s = r.state;
    while (s.phase === 'auction') s = act(s, s.auction!.participants.find((p) => !s.auction!.passed.includes(p))!, { type: 'passAuction' }).state;
    if (s.phase === 'awaitBuyDecision') s = act(s, 'p1', { type: 'declineBuy' }).state;
    while (s.phase === 'auction') s = act(s, s.auction!.participants.find((p) => !s.auction!.passed.includes(p))!, { type: 'passAuction' }).state;
    expect(s.phase).toBe('awaitRoll');
    r = act(s, 'p1', { type: 'roll' }, [3, 3]);
    expect(find(r.events, 'sentToJail')[0]).toMatchObject({ reason: 'tripleDoubles' });
    expect(find(r.events, 'moved').filter((e) => e.reason === 'dice')).toHaveLength(0); // does not move on the third double
    expect(pl(r.state, 'p1')).toMatchObject({ inJail: true, position: 10 });
    expect(r.state.phase).toBe('awaitEndTurn');
    expect(r.state.rollAgain).toBe(false);
  });
  it('doubles that send you to jail do not grant another roll', () => {
    const s = turnOf(newGame(), 'p1', 24);
    const r = act(s, 'p1', { type: 'roll' }, [3, 3]); // 24 + 6 = 30 go to jail
    expect(pl(r.state, 'p1').inJail).toBe(true);
    expect(r.state.phase).toBe('awaitEndTurn');
  });
  it('tax goes to the bank; free parking jackpot collects it', () => {
    let s = turnOf(newGame(), 'p1', 0);
    let r = act(s, 'p1', { type: 'roll' }, [1, 3]);
    expect(pl(r.state, 'p1').cash).toBe(1300);
    expect(r.state.pot).toBe(0);
    s = turnOf(newGame(3, { house: { freeParkingJackpot: true } }), 'p1', 0);
    r = act(s, 'p1', { type: 'roll' }, [1, 3]);
    expect(r.state.pot).toBe(200);
    expect(find(r.events, 'paid')[0]).toMatchObject({ to: 'pot', reason: 'tax' });
    checkInvariants(r.state);
    const s2 = turnOf(r.state, 'p2', 14);
    const r2 = act(s2, 'p2', { type: 'roll' }, [2, 4]);
    expect(find(r2.events, 'paid')[0]).toMatchObject({ from: 'pot', to: 'p2', amount: 200 });
    expect(find(r2.events, 'snack')).toHaveLength(1);
    expect(find(r2.events, 'potCollected')[0]).toMatchObject({ amount: 200 });
    checkInvariants(r2.state);
  });
});

describe('declining and owner auctions', () => {
  const landed = () => act(newGame(3), 'p1', { type: 'roll' }, [1, 2]).state;
  /** p1 owns Brunnenweg (3), start of p1's turn */
  const owned = (n = 3) => give(newGame(n), 'p1', [3]);
  it('declining leaves the property with the bank and starts no auction (skipBuy is the same)', () => {
    for (const type of ['declineBuy', 'skipBuy'] as const) {
      const r = act(landed(), 'p1', { type });
      expect(r.state.auction).toBeNull();
      expect(r.state.owners[3]).toBeNull();
      expect(find(r.events, 'auctionStarted')).toHaveLength(0);
      expect(find(r.events, 'buySkipped')[0]).toMatchObject({ player: 'p1', space: 3 });
      expect(r.state.phase).toBe('awaitEndTurn');
      checkInvariants(r.state);
    }
  });
  it('owner auction: the others bid, the winner pays the seller, the turn goes on where it was', () => {
    let r = act(owned(), 'p1', { type: 'auctionProperty', space: 3 });
    expect(r.state.phase).toBe('auction');
    expect(r.state.auction).toMatchObject({ space: 3, seller: 'p1', resume: 'awaitRoll', participants: ['p2', 'p3'] });
    expect(find(r.events, 'auctionStarted')[0]).toMatchObject({ space: 3, seller: 'p1', participants: ['p2', 'p3'] });
    let s = act(r.state, 'p2', { type: 'bid', amount: 10 }).state;
    expect(actErr(s, 'p3', { type: 'bid', amount: 10 }).error).toBe('invalid'); // must exceed
    expect(actErr(s, 'p3', { type: 'bid', amount: 5000 }).error).toBe('insufficientFunds');
    expect(actErr(s, 'p2', { type: 'bid', amount: 20 }).error).toBe('notAllowed'); // high bidder
    expect(actErr(s, 'p2', { type: 'passAuction' }).error).toBe('notAllowed');
    s = act(s, 'p3', { type: 'bid', amount: 11 }).state;
    r = act(s, 'p2', { type: 'passAuction' });
    expect(find(r.events, 'auctionWon')[0]).toMatchObject({ player: 'p3', price: 11, space: 3, seller: 'p1' });
    expect(find(r.events, 'paid')[0]).toMatchObject({ from: 'p3', to: 'p1', amount: 11, reason: 'auction' });
    expect(r.state.owners[3]).toBe('p3');
    expect(pl(r.state, 'p1').cash).toBe(1511);
    expect(pl(r.state, 'p3').cash).toBe(1489);
    expect(r.state.auction).toBeNull();
    expect(r.state.phase).toBe('awaitRoll'); // p1 has not rolled yet
    expect(r.state.current).toBe('p1');
    checkInvariants(r.state);
  });
  it('the owner cannot bid or pass; with no bids the property stays with the owner', () => {
    let s = act(owned(), 'p1', { type: 'auctionProperty', space: 3 }).state;
    expect(actErr(s, 'p1', { type: 'bid', amount: 10 }).error).toBe('notAllowed');
    expect(actErr(s, 'p1', { type: 'passAuction' }).error).toBe('notAllowed');
    expect(legalActions(s, 'p1')).toEqual([]);
    s = act(s, 'p2', { type: 'passAuction' }).state;
    const r = act(s, 'p3', { type: 'passAuction' });
    expect(find(r.events, 'auctionNoSale')[0]).toMatchObject({ space: 3, seller: 'p1' });
    expect(r.state.owners[3]).toBe('p1');
    expect(r.state.players.map((p) => p.cash)).toEqual([1500, 1500, 1500]);
    expect(r.state.phase).toBe('awaitRoll');
    checkInvariants(r.state);
  });
  it('is refused for mortgaged property, a built group, foreign property, outside your turn or mid-resolution', () => {
    expect(actErr(edit(owned(), (c) => (c.mortgaged[3] = true)), 'p1', { type: 'auctionProperty', space: 3 }).error).toBe('notAllowed');
    const built = edit(give(newGame(), 'p1', GROUP_MOSS), (c) => (c.buildings[1] = 1));
    expect(actErr(built, 'p1', { type: 'auctionProperty', space: 3 }).error).toBe('notAllowed');
    expect(actErr(owned(), 'p1', { type: 'auctionProperty', space: 5 }).error).toBe('notOwner');
    expect(actErr(owned(), 'p1', { type: 'auctionProperty', space: 0 }).error).toBe('invalid');
    expect(actErr(owned(), 'p1', { type: 'auctionProperty', space: 99 }).error).toBe('invalid');
    expect(actErr(owned(), 'p2', { type: 'auctionProperty', space: 3 }).error).toBe('notYourTurn');
    const buying = act(owned(), 'p1', { type: 'roll' }, [2, 4]).state; // lands on 6, unowned
    expect(buying.phase).toBe('awaitBuyDecision');
    expect(actErr(buying, 'p1', { type: 'auctionProperty', space: 3 }).error).toBe('wrongPhase');
    const running = act(give(owned(), 'p1', [5]), 'p1', { type: 'auctionProperty', space: 3 }).state;
    expect(actErr(running, 'p1', { type: 'auctionProperty', space: 5 }).error).toBe('wrongPhase');
    expect(legalActions(owned(), 'p1')).toContainEqual({ type: 'auctionProperty', space: 3 });
  });
  it('auto-passes players who cannot outbid and ends the auction', () => {
    let s = edit(owned(), (c) => {
      pl(c, 'p3').cash = 5;
    });
    s = act(s, 'p1', { type: 'auctionProperty', space: 3 }).state;
    const r = act(s, 'p2', { type: 'bid', amount: 50 });
    expect(find(r.events, 'auctionPassed').some((e) => e.player === 'p3' && e.auto)).toBe(true);
    expect(r.state.owners[3]).toBe('p2');
    expect(pl(r.state, 'p1').cash).toBe(1550);
    checkInvariants(r.state);
  });
  it('blocks management and trades during an auction', () => {
    const s = act(owned(), 'p1', { type: 'auctionProperty', space: 3 }).state;
    expect(actErr(s, 'p1', { type: 'roll' }).error).toBe('wrongPhase');
    expect(actErr(s, 'p1', { type: 'mortgage', space: 3 }).error).toBe('wrongPhase');
    expect(
      actErr(s, 'p1', { type: 'proposeTrade', to: 'p2', give: { cash: 1, spaces: [], jailCards: 0 }, get: { cash: 0, spaces: [], jailCards: 0 } }).error,
    ).toBe('wrongPhase');
  });
  it('works after the roll, but not while raising funds', () => {
    const end = act(act(owned(), 'p1', { type: 'roll' }, [2, 4]).state, 'p1', { type: 'declineBuy' }).state;
    expect(end.phase).toBe('awaitEndTurn');
    let s = act(end, 'p1', { type: 'auctionProperty', space: 3 }).state;
    s = act(s, 'p2', { type: 'bid', amount: 40 }).state;
    s = act(s, 'p3', { type: 'passAuction' }).state;
    expect(s.phase).toBe('awaitEndTurn');
    expect(s.owners[3]).toBe('p2');
    const debt = edit(owned(), (c) => {
      c.phase = 'raiseFunds';
      pl(c, 'p1').cash = 10;
      c.debt = { debtor: 'p1', amount: 50, payees: [{ to: 'bank', amount: 50 }], reason: 'tax', after: null };
    });
    expect(actErr(debt, 'p1', { type: 'auctionProperty', space: 3 }).error).toBe('wrongPhase');
  });
  it('a two-player owner auction has a single bidder who wins at once', () => {
    const s = act(owned(2), 'p1', { type: 'auctionProperty', space: 3 }).state;
    expect(s.auction!.participants).toEqual(['p2']);
    const r = act(s, 'p2', { type: 'bid', amount: 1 });
    expect(r.state.owners[3]).toBe('p2');
    expect(r.state.phase).toBe('awaitRoll');
  });
  it('an old bank auction (no seller) from a saved game still finishes: paid to the bank', () => {
    const old = edit(landed(), (c) => {
      c.pendingBuy = null;
      c.phase = 'auction';
      c.auction = { space: 3, currentBid: 0, highBidder: null, passed: [], participants: ['p1', 'p2', 'p3'] };
    });
    let s = act(old, 'p2', { type: 'bid', amount: 20 }).state;
    s = act(s, 'p1', { type: 'passAuction' }).state;
    const r = act(s, 'p3', { type: 'passAuction' });
    expect(find(r.events, 'paid')[0]).toMatchObject({ from: 'p2', to: 'bank', amount: 20 });
    expect(r.state.owners[3]).toBe('p2');
    expect(r.state.phase).toBe('awaitEndTurn');
    checkInvariants(r.state);
  });
});

describe('rent', () => {
  const landOn3 = (s: State) => act(turnOf(s, 'p2', 0), 'p2', { type: 'roll' }, [1, 2]);
  it('base rent, double on a complete unimproved group, even with a mortgaged member', () => {
    let s = give(newGame(), 'p1', [3]);
    expect(rentFor(s, 3)).toBe(4);
    let r = landOn3(s);
    expect(pl(r.state, 'p2').cash).toBe(1496);
    expect(pl(r.state, 'p1').cash).toBe(1504);
    expect(find(r.events, 'paid')[0]).toMatchObject({ from: 'p2', to: 'p1', amount: 4, reason: 'rent' });
    s = give(s, 'p1', GROUP_MOSS);
    expect(rentFor(s, 3)).toBe(8);
    s = edit(s, (c) => (c.mortgaged[1] = true)); // official: still doubled
    expect(rentFor(s, 3)).toBe(8);
    r = landOn3(s);
    expect(pl(r.state, 'p1').cash).toBe(1508);
    checkInvariants(r.state);
  });
  it('houses and hotels', () => {
    const s = edit(give(newGame(), 'p1', GROUP_MOSS), (c) => (c.buildings[3] = 3));
    expect(rentFor(s, 3)).toBe(180);
    const h = edit(s, (c) => (c.buildings[3] = 5));
    expect(rentFor(h, 3)).toBe(450);
  });
  it('no rent on mortgaged or own property', () => {
    let s = edit(give(newGame(), 'p1', [3]), (c) => (c.mortgaged[3] = true));
    expect(rentFor(s, 3)).toBe(0);
    let r = landOn3(s);
    expect(pl(r.state, 'p2').cash).toBe(1500);
    s = give(newGame(), 'p2', [3]);
    r = landOn3(s);
    expect(pl(r.state, 'p2').cash).toBe(1500);
    expect(r.state.phase).toBe('awaitEndTurn');
  });
  it('stations scale 25/50/100/200', () => {
    const st = [5, 15, 25, 35];
    [25, 50, 100, 200].forEach((rent, i) => {
      const s = give(newGame(), 'p1', st.slice(0, i + 1));
      expect(rentFor(s, 5)).toBe(rent);
    });
    const r = act(give(turnOf(newGame(), 'p2', 0), 'p1', [5, 15]), 'p2', { type: 'roll' }, [2, 3]);
    expect(pl(r.state, 'p2').cash).toBe(1450);
  });
  it('utilities pay 4x or 10x the dice', () => {
    let s = give(newGame(), 'p1', [12]);
    expect(rentFor(s, 12, 7)).toBe(28);
    s = give(s, 'p1', [28]);
    expect(rentFor(s, 12, 7)).toBe(70);
    const r = act(turnOf(s, 'p2', 0), 'p2', { type: 'roll' }, [5, 6, 0].slice(0, 2)); // 11 -> position 11 (not utility)
    expect(r.state.players[1]!.position).toBe(11);
    const r2 = act(turnOf(s, 'p2', 6), 'p2', { type: 'roll' }, [2, 4]); // 12
    expect(pl(r2.state, 'p2').cash).toBe(1500 - 60);
  });
});

describe('jail', () => {
  const jailed = (extra?: (c: State) => void) =>
    edit(newGame(), (c) => {
      const p = pl(c, 'p1');
      p.inJail = true;
      p.position = 10;
      c.phase = 'jailDecision';
      extra?.(c);
    });
  it('landing on the go-to-jail space sends you to jail', () => {
    const r = act(turnOf(newGame(), 'p1', 24), 'p1', { type: 'roll' }, [2, 4]);
    expect(find(r.events, 'sentToJail')[0]).toMatchObject({ reason: 'space' });
    expect(pl(r.state, 'p1')).toMatchObject({ inJail: true, position: 10 });
    expect(r.state.phase).toBe('awaitEndTurn');
    expect(pl(r.state, 'p1').cash).toBe(1500); // no GO
    const n = act(r.state, 'p1', { type: 'endTurn' });
    expect(n.state.current).toBe('p2');
  });
  it('a jailed player starts in jailDecision', () => {
    let s = turnOf(newGame(), 'p2', 10);
    s = edit(s, (c) => {
      pl(c, 'p2').inJail = true;
      c.current = 'p1';
      c.phase = 'awaitEndTurn';
    });
    expect(act(s, 'p1', { type: 'endTurn' }).state.phase).toBe('jailDecision');
  });
  it('exit 1: pay the fine, then roll normally', () => {
    const s = jailed();
    const r = act(s, 'p1', { type: 'payJailFine' });
    expect(pl(r.state, 'p1')).toMatchObject({ inJail: false, cash: 1450 });
    expect(r.state.phase).toBe('awaitRoll');
    expect(find(r.events, 'leftJail')[0]).toMatchObject({ how: 'fine' });
    const r2 = act(r.state, 'p1', { type: 'roll' }, [1, 2]);
    expect(pl(r2.state, 'p1').position).toBe(13);
    expect(actErr(edit(s, (c) => (pl(c, 'p1').cash = 49)), 'p1', { type: 'payJailFine' }).error).toBe('insufficientFunds');
  });
  it('exit 2: get-out card goes back to its deck', () => {
    const s = jailed((c) => {
      pl(c, 'p1').getOutCards = ['chance'];
      c.decks.chance.draw = c.decks.chance.draw.filter((x) => x !== 'ch11');
    });
    checkInvariants(edit(s, () => {})); // 16 cards: 15 in the deck + 1 held
    const r = act(s, 'p1', { type: 'useJailCard' });
    expect(pl(r.state, 'p1')).toMatchObject({ inJail: false, cash: 1500 });
    expect(pl(r.state, 'p1').getOutCards).toEqual([]);
    expect(r.state.decks.chance.discard).toContain('ch11');
    expect(r.state.phase).toBe('awaitRoll');
    expect(actErr(jailed(), 'p1', { type: 'useJailCard' }).error).toBe('notAllowed');
    checkInvariants(r.state);
  });
  it('exit 3: doubles frees you and moves, without an extra roll', () => {
    const r = act(jailed(), 'p1', { type: 'roll' }, [2, 2]);
    expect(pl(r.state, 'p1')).toMatchObject({ inJail: false, position: 14 });
    expect(find(r.events, 'leftJail')[0]).toMatchObject({ how: 'doubles' });
    expect(r.state.rollAgain).toBe(false);
    expect(r.state.phase).toBe('awaitBuyDecision');
    const s2 = act(r.state, 'p1', { type: 'buy' }).state;
    expect(s2.phase).toBe('awaitEndTurn');
  });
  it('failed attempts count up; the 3rd failure forces the fine and moves by that roll', () => {
    let s = jailed();
    let r = act(s, 'p1', { type: 'roll' }, [1, 2]);
    expect(pl(r.state, 'p1')).toMatchObject({ inJail: true, jailTurns: 1 });
    expect(r.state.phase).toBe('awaitEndTurn');
    s = jailed((c) => (pl(c, 'p1').jailTurns = 2));
    r = act(s, 'p1', { type: 'roll' }, [1, 2]);
    expect(pl(r.state, 'p1')).toMatchObject({ inJail: false, cash: 1450, position: 13, jailTurns: 0 });
    expect(find(r.events, 'leftJail')[0]).toMatchObject({ how: 'forcedFine' });
    expect(r.state.phase).toBe('awaitBuyDecision');
    checkInvariants(r.state);
  });
  it('forced fine you cannot afford opens raiseFunds and resumes the move after paying', () => {
    const s = jailed((c) => {
      pl(c, 'p1').jailTurns = 2;
      pl(c, 'p1').cash = 20;
      c.owners[1] = 'p1';
    });
    let r = act(s, 'p1', { type: 'roll' }, [1, 2]);
    expect(r.state.phase).toBe('raiseFunds');
    expect(r.state.debt).toMatchObject({ amount: 50, after: { kind: 'jailMove', total: 3 } });
    expect(actErr(r.state, 'p1', { type: 'payDebt' }).error).toBe('insufficientFunds');
    r = act(r.state, 'p1', { type: 'mortgage', space: 1 });
    r = act(r.state, 'p1', { type: 'payDebt' });
    expect(pl(r.state, 'p1')).toMatchObject({ inJail: false, position: 13, cash: 0 });
    expect(r.state.phase).toBe('awaitBuyDecision');
    checkInvariants(r.state);
  });
  it('jail fine goes to the pot with the jackpot rule', () => {
    const s = edit(newGame(3, { house: { freeParkingJackpot: true } }), (c) => {
      pl(c, 'p1').inJail = true;
      pl(c, 'p1').position = 10;
      c.phase = 'jailDecision';
    });
    expect(act(s, 'p1', { type: 'payJailFine' }).state.pot).toBe(50);
  });
});

describe('cards', () => {
  const onChance = (s: State, pid = 'p1') => turnOf(s, pid, 0); // roll 3+4 -> chance space 7
  const draw = (id: string, s = newGame(), dice = [3, 4]) =>
    act(topCard(onChance(s), 'chance', id), 'p1', { type: 'roll' }, dice);

  it('advance to GO collects 200 once', () => {
    const r = draw('ch01');
    expect(find(r.events, 'cardDrawn')[0]).toMatchObject({ deck: 'chance', cardId: 'ch01' });
    expect(pl(r.state, 'p1')).toMatchObject({ position: 0, cash: 1900 }); // landing on GO: double
    const off = draw('ch01', newGame(3, { house: { doubleGoOnLanding: false } }));
    expect(pl(off.state, 'p1')).toMatchObject({ position: 0, cash: 1700 });
    expect(find(r.events, 'moved').at(-1)).toMatchObject({ passedGo: true, reason: 'card' });
    expect(r.state.decks.chance.discard).toContain('ch01');
    checkInvariants(r.state);
  });
  it('moving past GO via a card pays; moving back does not', () => {
    const s = turnOf(newGame(), 'p1', 26);
    const r = act(topCard(s, 'chance', 'ch15'), 'p1', { type: 'roll' }, [4, 6]); // 36 chance -> station 5, passes GO
    expect(pl(r.state, 'p1')).toMatchObject({ position: 5, cash: 1700 });
    expect(r.state.phase).toBe('awaitBuyDecision');
    const back = draw('ch09'); // 7 -> 4 (tax)
    expect(pl(back.state, 'p1')).toMatchObject({ position: 4, cash: 1300 });
    expect(find(back.events, 'paid').filter((e) => e.reason === 'go')).toHaveLength(0);
  });
  it('moving back can land on another card space', () => {
    const s = turnOf(newGame(), 'p1', 26);
    let t = topCard(s, 'chance', 'ch09');
    t = topCard(t, 'community', 'co02');
    const r = act(t, 'p1', { type: 'roll' }, [4, 6]);
    expect(find(r.events, 'cardDrawn').map((e) => e.cardId)).toEqual(['ch09', 'co02']);
    expect(pl(r.state, 'p1')).toMatchObject({ position: 33, cash: 1700 });
  });
  it('nearest station: double rent when owned, purchase when free', () => {
    const owned = draw('ch04', give(newGame(), 'p2', [15]));
    expect(pl(owned.state, 'p1')).toMatchObject({ position: 15, cash: 1450 });
    expect(pl(owned.state, 'p2').cash).toBe(1550);
    const bigger = draw('ch04', give(newGame(), 'p2', [15, 25]));
    expect(pl(bigger.state, 'p1').cash).toBe(1400); // 50 * 2
    const free = draw('ch04');
    expect(free.state.phase).toBe('awaitBuyDecision');
    expect(free.state.pendingBuy).toBe(15);
  });
  it('nearest utility: 10x a fresh roll when owned', () => {
    const r = draw('ch06', give(newGame(), 'p2', [12]), [3, 4, 2, 5]);
    expect(pl(r.state, 'p1')).toMatchObject({ position: 12, cash: 1500 - 70 });
    const rolls = find(r.events, 'diceRolled');
    expect(rolls).toHaveLength(2);
    expect(rolls[1]).toMatchObject({ forRent: true, dice: [2, 5] });
    const both = draw('ch06', give(newGame(), 'p2', [12, 28]), [3, 4, 1, 1]);
    expect(pl(both.state, 'p1').cash).toBe(1500 - 20); // still 10x, not 4x/10x by count
    expect(draw('ch06').state.phase).toBe('awaitBuyDecision');
  });
  it('collect / pay / repairs / go to jail / get-out card', () => {
    expect(pl(draw('ch07').state, 'p1').cash).toBe(1550);
    expect(pl(draw('ch14').state, 'p1').cash).toBe(1485);
    const jail = draw('ch10');
    expect(pl(jail.state, 'p1')).toMatchObject({ inJail: true, position: 10, cash: 1500 });
    expect(find(jail.events, 'sentToJail')[0]).toMatchObject({ reason: 'card' });
    const keep = draw('ch11');
    expect(pl(keep.state, 'p1').getOutCards).toEqual(['chance']);
    expect(keep.state.decks.chance.draw).not.toContain('ch11');
    expect(keep.state.decks.chance.discard).not.toContain('ch11');
    checkInvariants(keep.state);
    const rep = edit(give(newGame(), 'p1', GROUP_SKY), (c) => (c.buildings = c.buildings.map((_, i) => (i === 6 ? 2 : i === 8 ? 1 : i === 9 ? 5 : 0))));
    // 3 houses * 25 + 1 hotel * 100 = 175 (invariant-only edit; supply is not touched here)
    expect(pl(draw('ch12', rep).state, 'p1').cash).toBe(1500 - 175);
  });
  it('pay each player / collect from each player', () => {
    const pay = draw('ch13');
    expect(pay.state.players.map((p) => p.cash)).toEqual([1400, 1550, 1550]);
    const collect = draw('ch16', edit(newGame(), (c) => (pl(c, 'p3').cash = 5)));
    expect(collect.state.players.map((p) => p.cash)).toEqual([1500 + 20 + 5, 1480, 0]);
    checkInvariants(collect.state);
  });
  it('paying several players you cannot afford raises funds; bankruptcy then goes to the bank', () => {
    const s = edit(newGame(), (c) => (pl(c, 'p1').cash = 60));
    let r = draw('ch13', s);
    expect(r.state.phase).toBe('raiseFunds');
    expect(r.state.debt!.payees).toHaveLength(2);
    r = act(r.state, 'p1', { type: 'declareBankruptcy' });
    expect(pl(r.state, 'p1').eliminated).toBe(true);
    expect(r.state.players.map((p) => p.cash)).toEqual([0, 1500, 1500]);
    expect(r.state.current).toBe('p2');
    checkInvariants(r.state);
  });
  it('reshuffles the discard pile when the deck runs out', () => {
    const s = edit(onChance(newGame()), (c) => {
      c.decks.chance.discard = c.decks.chance.draw.filter((x) => x !== 'ch07');
      c.decks.chance.draw = ['ch07'];
      c.decks.chance.discard.reverse();
    });
    let r = act(s, 'p1', { type: 'roll' }, [3, 4]);
    expect(pl(r.state, 'p1').cash).toBe(1550);
    expect(r.state.decks.chance.draw).toHaveLength(0);
    expect(r.state.decks.chance.discard).toHaveLength(16);
    r = act(act(r.state, 'p1', { type: 'endTurn' }).state, 'p2', { type: 'roll' }, [3, 4]);
    expect(find(r.events, 'cardDrawn')).toHaveLength(1);
    expect(r.state.decks.chance.draw).toHaveLength(15);
    checkInvariants(r.state);
  });
});

/** p1 owes the bank more than they have: the only time houses are sold */
// (a plain copy: edit() would recount the house supply the test has just set)
const owing = (s: State): State => ({
  ...structuredClone(s),
  phase: 'raiseFunds',
  debt: { debtor: 'p1', amount: 9999, payees: [{ to: 'bank', amount: 9999 }], reason: 'tax', after: null },
});

describe('building', () => {
  const sky = (extra?: (c: State) => void) => edit(give(newGame(), 'p1', GROUP_SKY), (c) => extra?.(c));
  it('house rule freeBuilding: build and sell on one property alone, up to a hotel', () => {
    let s = sky((c) => (c.settings.house.freeBuilding = true));
    for (let i = 0; i < 5; i++) s = act(s, 'p1', { type: 'build', space: 6 }).state;
    expect([s.buildings[6], s.buildings[8], s.buildings[9]]).toEqual([5, 0, 0]);
    expect(s.supply.p1!.hotels).toBe(11);
    s = act(s, 'p1', { type: 'build', space: 9 }).state;
    // houses are only sold to pay a debt
    expect(actErr(s, 'p1', { type: 'sellBuilding', space: 9 }).error).toBe('wrongPhase');
    s = act(owing(s), 'p1', { type: 'sellBuilding', space: 9 }).state;
    expect(s.buildings[9]).toBe(0);
    checkInvariants(s);
  });
  it('needs the complete group and cash', () => {
    expect(actErr(give(newGame(), 'p1', [6, 8]), 'p1', { type: 'build', space: 6 }).error).toBe('notAllowed');
    expect(actErr(sky((c) => (pl(c, 'p1').cash = 10)), 'p1', { type: 'build', space: 6 }).error).toBe('insufficientFunds');
    expect(actErr(sky(), 'p2', { type: 'build', space: 6 }).error).toBe('notYourTurn');
    expect(actErr(sky(), 'p1', { type: 'build', space: 5 }).error).toBe('notOwner');
    expect(actErr(give(newGame(), 'p1', [5]), 'p1', { type: 'build', space: 5 }).error).toBe('notAllowed');
  });
  it('classic rules: enforces the even-building rule for building and selling', () => {
    let s = act(sky((c) => (c.settings.house.freeBuilding = false)), 'p1', { type: 'build', space: 6 }).state;
    expect(s.buildings[6]).toBe(1);
    expect(s.supply.p1!.houses).toBe(31);
    expect(pl(s, 'p1').cash).toBe(1450);
    expect(actErr(s, 'p1', { type: 'build', space: 6 }).error).toBe('notAllowed');
    s = act(s, 'p1', { type: 'build', space: 8 }).state;
    s = act(s, 'p1', { type: 'build', space: 9 }).state;
    s = act(s, 'p1', { type: 'build', space: 6 }).state;
    s = owing(s);
    expect(actErr(s, 'p1', { type: 'sellBuilding', space: 8 }).error).toBe('notAllowed');
    const r = act(s, 'p1', { type: 'sellBuilding', space: 6 });
    expect(pl(r.state, 'p1').cash).toBe(pl(s, 'p1').cash + 25);
    expect(r.state.supply.p1!.houses).toBe(s.supply.p1!.houses + 1);
    expect(find(r.events, 'soldBuilding')[0]).toMatchObject({ level: 1, proceeds: 25 });
    checkInvariants(r.state);
  });
  it('housing shortage blocks building', () => {
    const s = sky((c) => (c.supply.p1!.houses = 1));
    const r = act(s, 'p1', { type: 'build', space: 6 });
    expect(r.state.supply.p1!.houses).toBe(0);
    expect(actErr(r.state, 'p1', { type: 'build', space: 8 }).error).toBe('noSupply');
  });
  it('hotel replaces four houses (returned to the bank) and needs a hotel in supply', () => {
    const s = sky((c) => {
      for (const i of GROUP_SKY) c.buildings[i] = 4;
    });
    const r = act(s, 'p1', { type: 'build', space: 6 });
    expect(r.state.buildings[6]).toBe(5);
    expect(r.state.supply.p1).toEqual({ houses: 24, hotels: 11 });
    checkInvariants(r.state);
    expect(actErr(edit(s, (c) => (c.supply.p1!.hotels = 0)), 'p1', { type: 'build', space: 6 }).error).toBe('noSupply');
  });
  it('selling a hotel returns it and takes 4 houses from the bank', () => {
    const s = owing(sky((c) => {
      for (const i of GROUP_SKY) c.buildings[i] = 5;
    }));
    const r = act(s, 'p1', { type: 'sellBuilding', space: 6 });
    expect(r.state.buildings[6]).toBe(4);
    expect(r.state.supply.p1).toEqual({ houses: 28, hotels: 10 });
    checkInvariants(r.state);
  });
  it('selling a hotel during a house shortage downgrades only as far as houses are available', () => {
    const s = owing(sky((c) => {
      for (const i of GROUP_SKY) c.buildings[i] = 5;
      c.supply.p1 = { houses: 2, hotels: 9 };
    }));
    const r = act(s, 'p1', { type: 'sellBuilding', space: 6 });
    expect(r.state.buildings[6]).toBe(2);
    expect(r.state.supply.p1).toEqual({ houses: 0, hotels: 10 });
    expect(find(r.events, 'soldBuilding')[0]).toMatchObject({ level: 2, levelsSold: 3, proceeds: 75 });
    expect(pl(r.state, 'p1').cash).toBe(1575);
    const none = act(owing(sky((c) => {
      for (const i of GROUP_SKY) c.buildings[i] = 5;
      c.supply.p1 = { houses: 0, hotels: 9 };
    })), 'p1', { type: 'sellBuilding', space: 6 });
    expect(none.state.buildings[6]).toBe(0);
    expect(pl(none.state, 'p1').cash).toBe(1500 + 125);
  });
  it('every player has an own supply: one player running out does not stop another', () => {
    const base = give(give(newGame(), 'p1', GROUP_SKY), 'p2', GROUP_MOSS);
    const out = (c: State) => (c.supply.p1 = { houses: 0, hotels: 12 });
    expect(actErr(edit(base, out), 'p1', { type: 'build', space: 6 }).error).toBe('noSupply');
    const s = edit(turnOf(base, 'p2'), out);
    const r = act(s, 'p2', { type: 'build', space: 3 });
    expect(r.state.supply.p2).toEqual({ houses: 31, hotels: 12 });
    expect(r.state.supply.p1).toEqual({ houses: 0, hotels: 12 });
  });
  it('the per-player supply follows the settings (32 / 12 each by default)', () => {
    const s = newGame(2, { official: { houseSupply: 3, hotelSupply: 1 } });
    expect(s.supply).toEqual({ p1: { houses: 3, hotels: 1 }, p2: { houses: 3, hotels: 1 } });
    let b = give(s, 'p1', GROUP_MOSS);
    for (let i = 0; i < 3; i++) b = act(b, 'p1', { type: 'build', space: 1 }).state;
    expect(actErr(b, 'p1', { type: 'build', space: 3 }).error).toBe('noSupply');
    expect(actErr(b, 'p1', { type: 'build', space: 1 }).error).toBe('noSupply');
    expect(b.supply.p2).toEqual({ houses: 3, hotels: 1 });
  });
  it('migrates an old save with one shared supply to a per-player supply', () => {
    const s = edit(give(give(newGame(), 'p1', GROUP_SKY), 'p2', GROUP_MOSS), (c) => {
      c.buildings[6] = 5;
      c.buildings[8] = 2;
      c.buildings[1] = 3;
    });
    const old = structuredClone(s) as State & { housesLeft?: number; hotelsLeft?: number };
    delete (old as Partial<State>).supply;
    old.housesLeft = 32 - 5;
    old.hotelsLeft = 11;
    const m = migrateState(old as State);
    expect(m.supply).toEqual({ p1: { houses: 30, hotels: 11 }, p2: { houses: 29, hotels: 12 }, p3: { houses: 32, hotels: 12 } });
    expect('housesLeft' in m).toBe(false);
    checkInvariants(m);
    // the engine migrates on its own, too
    const r = act(old as State, 'p1', { type: 'build', space: 8 });
    expect(r.state.supply.p1).toEqual({ houses: 29, hotels: 11 });
    checkInvariants(r.state);
    expect(migrateState(r.state)).toBe(r.state);
  });
  it('is not possible mid-resolution or when a group member is mortgaged', () => {
    const rolled = edit(act(sky(), 'p1', { type: 'roll' }, [1, 2]).state, () => {});
    expect(rolled.phase).toBe('awaitBuyDecision');
    expect(actErr(rolled, 'p1', { type: 'build', space: 6 }).error).toBe('wrongPhase');
    expect(actErr(sky((c) => (c.mortgaged[8] = true)), 'p1', { type: 'build', space: 6 }).error).toBe('notAllowed');
  });
  it('is possible after the roll, before ending the turn', () => {
    const s = act(sky(), 'p1', { type: 'roll' }, [1, 2]).state;
    const decl = act(act(s, 'p1', { type: 'buy' }).state, 'p1', { type: 'build', space: 6 });
    expect(decl.state.buildings[6]).toBe(1);
  });
});

describe('mortgages', () => {
  /** p1 owes more than they have: the only time a mortgage is allowed */
  const owing = (s: State) =>
    edit(s, (c) => {
      c.phase = 'raiseFunds';
      c.debt = { debtor: 'p1', amount: 5000, payees: [{ to: 'bank', amount: 5000 }], reason: 'tax', after: null };
    });
  it('is only possible to raise money that is owed', () => {
    const s = give(newGame(), 'p1', GROUP_SKY);
    expect(actErr(s, 'p1', { type: 'mortgage', space: 6 }).error).toBe('wrongPhase');
  });
  it('mortgage pays half price; only without buildings in the group; mortgaged space cannot be mortgaged twice', () => {
    const s = owing(give(newGame(), 'p1', GROUP_SKY));
    const r = act(s, 'p1', { type: 'mortgage', space: 6 });
    expect(pl(r.state, 'p1').cash).toBe(1550);
    expect(r.state.mortgaged[6]).toBe(true);
    expect(actErr(r.state, 'p1', { type: 'mortgage', space: 6 }).error).toBe('notAllowed');
    const built = edit(s, (c) => {
      c.buildings[8] = 1;
      c.buildings[6] = 1;
      c.buildings[9] = 1;
    });
    expect(actErr(built, 'p1', { type: 'mortgage', space: 6 }).error).toBe('notAllowed');
    expect(actErr(s, 'p2', { type: 'mortgage', space: 6 }).error).toBe('notYourTurn');
    expect(actErr(s, 'p1', { type: 'mortgage', space: 7 }).error).toBe('invalid');
  });
  it('unmortgage costs mortgage + 10% rounded up', () => {
    let s = give(newGame(), 'p1', [6, 12]);
    const paid = act(act(owing(s), 'p1', { type: 'mortgage', space: 6 }).state, 'p1', { type: 'mortgage', space: 12 }).state;
    // the debt is settled: lifting happens on a normal turn
    s = edit(paid, (c) => {
      c.phase = 'awaitRoll';
      c.debt = null;
    });
    expect(unmortgageCost(s, 6)).toBe(55);
    expect(unmortgageCost(s, 12)).toBe(83); // 75 + ceil(7.5)
    const r = act(s, 'p1', { type: 'unmortgage', space: 12 });
    expect(pl(r.state, 'p1').cash).toBe(pl(s, 'p1').cash - 83);
    expect(r.state.mortgaged[12]).toBe(false);
    expect(actErr(r.state, 'p1', { type: 'unmortgage', space: 12 }).error).toBe('notAllowed');
    expect(actErr(edit(s, (c) => (pl(c, 'p1').cash = 54)), 'p1', { type: 'unmortgage', space: 6 }).error).toBe('insufficientFunds');
    checkInvariants(r.state);
  });
});

describe('trading', () => {
  const side = (cash = 0, spaces: number[] = [], jailCards = 0) => ({ cash, spaces, jailCards });
  const propose = (s: State, give = side(), get = side(), from = 'p1', to = 'p2') =>
    act(s, from, { type: 'proposeTrade', to, give, get });

  it('proposes, accepts atomically (cash + property + card), any phase but auction, recipient may be off-turn', () => {
    let s = edit(give(give(newGame(), 'p1', [1, 3]), 'p2', [6]), (c) => (pl(c, 'p1').getOutCards = ['community']));
    s = edit(s, (c) => (c.decks.community.draw = c.decks.community.draw.filter((x) => x !== 'co05')));
    let r = propose(s, side(0, [1], 1), side(50, [6]));
    expect(find(r.events, 'tradeProposed')).toHaveLength(1);
    const id = r.state.trades[0]!.id;
    expect(legalActions(r.state, 'p2').map((a) => a.type)).toEqual(expect.arrayContaining(['acceptTrade', 'declineTrade']));
    expect(legalActions(r.state, 'p1').map((a) => a.type)).toContain('cancelTrade');
    expect(actErr(r.state, 'p1', { type: 'acceptTrade', tradeId: id }).error).toBe('notAllowed');
    r = act(r.state, 'p2', { type: 'acceptTrade', tradeId: id });
    expect(r.state.owners[1]).toBe('p2');
    expect(r.state.owners[6]).toBe('p1');
    expect(pl(r.state, 'p1')).toMatchObject({ cash: 1550, getOutCards: [] });
    expect(pl(r.state, 'p2')).toMatchObject({ cash: 1450, getOutCards: ['community'] });
    expect(r.state.trades).toHaveLength(0);
    expect(find(r.events, 'tradeAccepted')).toHaveLength(1);
    checkInvariants(r.state);
  });
  it('validates at accept time (cash) and leaves everything untouched on failure', () => {
    const s = give(newGame(), 'p1', [1]);
    let r = propose(s, side(0, [1]), side(400));
    const poor = edit(r.state, (c) => (pl(c, 'p2').cash = 100));
    expect(actErr(poor, 'p2', { type: 'acceptTrade', tradeId: r.state.trades[0]!.id }).error).toBe('insufficientFunds');
    expect(actErr(s, 'p1', { type: 'proposeTrade', to: 'p2', give: side(9999), get: side() }).error).toBe('insufficientFunds');
    expect(actErr(s, 'p1', { type: 'proposeTrade', to: 'p2', give: side(0, [3]), get: side() }).error).toBe('notAllowed');
    expect(actErr(s, 'p1', { type: 'proposeTrade', to: 'p1', give: side(5), get: side() }).error).toBe('invalid');
    expect(actErr(s, 'p1', { type: 'proposeTrade', to: 'p2', give: side(), get: side() }).error).toBe('invalid');
    expect(actErr(s, 'p1', { type: 'proposeTrade', to: 'p2', give: side(-5), get: side(1) }).error).toBe('invalid');
    r = propose(s, side(0, [1]), side());
    // owner changed through another trade -> stale offer is pruned and cannot be accepted
    const other = act(r.state, 'p1', { type: 'proposeTrade', to: 'p3', give: side(0, [1]), get: side() });
    const done = act(other.state, 'p3', { type: 'acceptTrade', tradeId: other.state.trades[1]!.id });
    expect(done.state.trades).toHaveLength(0);
    expect(find(done.events, 'tradeCancelled')[0]).toMatchObject({ why: 'invalid' });
    expect(actErr(done.state, 'p2', { type: 'acceptTrade', tradeId: r.state.trades[0]!.id }).error).toBe('notFound');
  });
  it('refuses properties of groups with buildings, and drops open offers when buildings appear', () => {
    const s = give(newGame(), 'p1', GROUP_SKY);
    const r = propose(s, side(0, [6]), side(10));
    const built = act(r.state, 'p1', { type: 'build', space: 6 });
    expect(built.state.trades).toHaveLength(0);
    expect(find(built.events, 'tradeCancelled')).toHaveLength(1);
    expect(actErr(built.state, 'p1', { type: 'proposeTrade', to: 'p2', give: side(0, [8]), get: side() }).error).toBe('notAllowed');
  });
  it('decline, cancel and counter', () => {
    const s = give(give(newGame(), 'p1', [1]), 'p2', [6]);
    const r = propose(s, side(0, [1]), side(0, [6]));
    const id = r.state.trades[0]!.id;
    expect(actErr(r.state, 'p1', { type: 'declineTrade', tradeId: id }).error).toBe('notAllowed');
    expect(actErr(r.state, 'p2', { type: 'cancelTrade', tradeId: id }).error).toBe('notAllowed');
    expect(act(r.state, 'p2', { type: 'declineTrade', tradeId: id }).state.trades).toHaveLength(0);
    expect(find(act(r.state, 'p1', { type: 'cancelTrade', tradeId: id }).events, 'tradeCancelled')[0]).toMatchObject({ why: 'proposer' });
    const c = act(r.state, 'p2', { type: 'counterTrade', tradeId: id, give: side(0, [6]), get: side(100, [1]) });
    expect(c.state.trades).toHaveLength(1);
    expect(c.state.trades[0]).toMatchObject({ from: 'p2', to: 'p1', give: { spaces: [6] }, get: { cash: 100, spaces: [1] } });
    expect(find(c.events, 'tradeCountered')[0]!.oldTradeId).toBe(id);
    const fin = act(c.state, 'p1', { type: 'acceptTrade', tradeId: c.state.trades[0]!.id });
    expect(fin.state.owners[1]).toBe('p2');
    expect(fin.state.owners[6]).toBe('p1');
    expect(pl(fin.state, 'p1').cash).toBe(1400);
    checkInvariants(fin.state);
  });
  it('mortgaged property: receiver pays 10% at once and keeps the mortgage by default', () => {
    const s = edit(give(newGame(), 'p1', [6]), (c) => (c.mortgaged[6] = true));
    const r = propose(s, side(0, [6]), side(0));
    const a = act(r.state, 'p2', { type: 'acceptTrade', tradeId: 1 });
    expect(a.state.owners[6]).toBe('p2');
    expect(a.state.mortgaged[6]).toBe(true);
    expect(pl(a.state, 'p2').cash).toBe(1495);
    expect(find(a.events, 'paid').some((e) => e.reason === 'mortgageInterest' && e.amount === 5)).toBe(true);
    // lifting later costs principal + another 10%
    expect(unmortgageCost(a.state, 6)).toBe(55);
    checkInvariants(a.state);
  });
  it('mortgaged property: may be lifted immediately for principal + 10% once; rounds up; needs the cash', () => {
    const s = edit(give(newGame(), 'p1', [6, 12]), (c) => {
      c.mortgaged[6] = true;
      c.mortgaged[12] = true;
    });
    const r = propose(s, side(0, [6, 12]), side(0));
    const a = act(r.state, 'p2', { type: 'acceptTrade', tradeId: 1, unmortgage: [6] });
    expect(a.state.mortgaged[6]).toBe(false);
    expect(a.state.mortgaged[12]).toBe(true);
    expect(pl(a.state, 'p2').cash).toBe(1500 - 5 - 50 - 8);
    expect(actErr(r.state, 'p2', { type: 'acceptTrade', tradeId: 1, unmortgage: [7] }).error).toBe('invalid');
    const poor = edit(r.state, (c) => (pl(c, 'p2').cash = 12));
    expect(actErr(poor, 'p2', { type: 'acceptTrade', tradeId: 1 }).error).toBe('insufficientFunds'); // 5 + 8 = 13
    checkInvariants(a.state);
  });
  it('nobody trades with a player who is in debt (no give-aways before going broke)', () => {
    let s = edit(give(newGame(), 'p2', [37]), (c) => {
      pl(c, 'p1').cash = 100;
    });
    s = turnOf(s, 'p1', 0);
    let r = act(s, 'p1', { type: 'roll' }, [1, 3]); // tax 200
    expect(r.state.phase).toBe('raiseFunds');
    expect(actErr(r.state, 'p3', { type: 'proposeTrade', to: 'p1', give: side(300), get: side() }).error).toBe('notAllowed');
    expect(actErr(r.state, 'p1', { type: 'proposeTrade', to: 'p3', give: side(50), get: side() }).error).toBe('notAllowed');
    // the others still trade among themselves
    r = act(r.state, 'p3', { type: 'proposeTrade', to: 'p2', give: side(10), get: side() });
    expect(r.state.trades).toHaveLength(1);
    checkInvariants(r.state);
  });
});

describe('debts and bankruptcy', () => {
  it('raise funds by mortgaging, then pay', () => {
    let s = edit(give(newGame(), 'p1', [6, 8]), (c) => (pl(c, 'p1').cash = 100));
    let r = act(turnOf(s, 'p1', 0), 'p1', { type: 'roll' }, [1, 3]);
    expect(r.state.phase).toBe('raiseFunds');
    expect(find(r.events, 'raiseFunds')[0]).toMatchObject({ amount: 200, creditor: 'bank', reason: 'tax' });
    expect(actErr(r.state, 'p1', { type: 'payDebt' }).error).toBe('insufficientFunds');
    expect(actErr(r.state, 'p1', { type: 'roll' }).error).toBe('wrongPhase');
    expect(actErr(r.state, 'p1', { type: 'endTurn' }).error).toBe('wrongPhase');
    expect(actErr(r.state, 'p1', { type: 'build', space: 6 }).error).toBe('wrongPhase');
    expect(actErr(r.state, 'p2', { type: 'payDebt' }).error).toBe('notYourTurn');
    r = act(r.state, 'p1', { type: 'mortgage', space: 6 });
    r = act(r.state, 'p1', { type: 'mortgage', space: 8 });
    expect(pl(r.state, 'p1').cash).toBe(200);
    r = act(r.state, 'p1', { type: 'payDebt' });
    expect(pl(r.state, 'p1').cash).toBe(0);
    expect(r.state.debt).toBeNull();
    expect(r.state.phase).toBe('awaitEndTurn');
    s = r.state;
    checkInvariants(s);
  });
  it('selling buildings in raiseFunds', () => {
    const s = edit(give(newGame(), 'p1', GROUP_SKY), (c) => {
      for (const i of GROUP_SKY) c.buildings[i] = 1;
      pl(c, 'p1').cash = 100;
    });
    let r = act(turnOf(s, 'p1', 0), 'p1', { type: 'roll' }, [1, 3]);
    r = act(r.state, 'p1', { type: 'sellBuilding', space: 6 });
    r = act(r.state, 'p1', { type: 'sellBuilding', space: 8 });
    r = act(r.state, 'p1', { type: 'sellBuilding', space: 9 });
    expect(pl(r.state, 'p1').cash).toBe(175);
    r = act(r.state, 'p1', { type: 'mortgage', space: 6 });
    r = act(r.state, 'p1', { type: 'payDebt' });
    expect(pl(r.state, 'p1').cash).toBe(25);
    checkInvariants(r.state);
  });
  it('bankruptcy to a player: buildings sold, everything to the creditor, mortgage interest paid, turn moves on', () => {
    const s = edit(give(give(newGame(), 'p1', [6, 11, 13, 14]), 'p2', [37, 39]), (c) => {
      c.mortgaged[6] = true;
      for (const i of [11, 13, 14]) c.buildings[i] = 1;
      for (const i of [37, 39]) c.buildings[i] = 0;
      c.buildings[39] = 5;
      c.buildings[37] = 4;
      pl(c, 'p1').cash = 10;
      pl(c, 'p1').getOutCards = ['community'];
      c.decks.community.draw = c.decks.community.draw.filter((x) => x !== 'co05');
    });
    checkInvariants(s);
    let r = act(turnOf(s, 'p1', 35), 'p1', { type: 'roll' }, [1, 3]); // -> 39, hotel rent 2000
    expect(r.state.phase).toBe('raiseFunds');
    expect(r.state.debt).toMatchObject({ amount: 2000, payees: [{ to: 'p2', amount: 2000 }] });
    r = act(r.state, 'p1', { type: 'declareBankruptcy' });
    expect(pl(r.state, 'p1')).toMatchObject({ eliminated: true, cash: 0 });
    expect(r.state.owners.filter((o) => o === 'p1')).toHaveLength(0);
    for (const i of [6, 11, 13, 14]) expect(r.state.owners[i]).toBe('p2');
    expect(r.state.mortgaged[6]).toBe(true);
    expect(r.state.buildings.slice(11, 15)).toEqual([0, 0, 0, 0]);
    expect(pl(r.state, 'p2').cash).toBe(1500 + 10 + 150 - 5);
    expect(pl(r.state, 'p2').getOutCards).toEqual(['community']);
    expect(find(r.events, 'bankrupt')[0]).toMatchObject({ player: 'p1', creditor: 'p2' });
    expect(r.state.current).toBe('p2');
    expect(r.state.phase).toBe('awaitRoll');
    expect(r.state.winner).toBeNull();
    checkInvariants(r.state);
  });
  it('bankruptcy to the bank returns properties unowned and cards to the decks', () => {
    const s = edit(give(newGame(), 'p1', [6, 11]), (c) => {
      c.mortgaged[6] = true;
      pl(c, 'p1').cash = 10;
      pl(c, 'p1').getOutCards = ['chance'];
      c.decks.chance.draw = c.decks.chance.draw.filter((x) => x !== 'ch11');
    });
    let r = act(turnOf(s, 'p1', 0), 'p1', { type: 'roll' }, [1, 3]);
    r = act(r.state, 'p1', { type: 'declareBankruptcy' });
    expect(r.state.owners[6]).toBeNull();
    expect(r.state.owners[11]).toBeNull();
    expect(r.state.mortgaged[6]).toBe(false);
    expect(r.state.decks.chance.discard).toContain('ch11');
    expect(find(r.events, 'propertyReturnedToBank')).toHaveLength(2);
    expect(r.state.players.map((p) => p.cash)).toEqual([0, 1500, 1500]);
    checkInvariants(r.state);
  });
  it('eliminated players are skipped and the last survivor wins', () => {
    let s = edit(newGame(3), (c) => (pl(c, 'p2').eliminated = true));
    s = turnOf(s, 'p1', 0);
    let r = act(act(s, 'p1', { type: 'roll' }, [1, 3]).state, 'p1', { type: 'endTurn' }).state;
    expect(r.current).toBe('p3');
    r = act(r, 'p3', { type: 'roll' }, [1, 2]).state;
    expect(actErr(r, 'p2', { type: 'endTurn' }).error).toBe('notYourTurn');

    // game over: 2 players, one goes bankrupt
    const two = edit(newGame(2), (c) => (pl(c, 'p1').cash = 10));
    let g = act(turnOf(two, 'p1', 0), 'p1', { type: 'roll' }, [1, 3]);
    g = act(g.state, 'p1', { type: 'declareBankruptcy' });
    expect(g.state.phase).toBe('gameOver');
    expect(g.state.winner).toBe('p2');
    expect(find(g.events, 'gameOver')[0]).toMatchObject({ winner: 'p2', reason: 'lastStanding' });
    expect(legalActions(g.state, 'p2')).toEqual([]);
    expect(actErr(g.state, 'p2', { type: 'roll' }).error).toBe('gameOver');
    checkInvariants(g.state);
  });
});

describe('time limits and timers', () => {
  it('timeUp ends the game with the richest player winning, only when time is up', () => {
    const s = edit(give(newGame(3, { house: { timeLimitMinutes: 10 } }, 1, 1000), 'p2', [39, 37]), () => {});
    expect(actErr(s, 'p1', { type: 'timeUp', now: 1000 + 9 * 60_000 }).error).toBe('notAllowed');
    expect(actErr(newGame(), 'p1', { type: 'timeUp', now: 1e12 }).error).toBe('notAllowed'); // no limit set
    const r = act(s, 'p1', { type: 'timeUp', now: 1000 + 10 * 60_000 });
    expect(r.state.phase).toBe('gameOver');
    expect(r.state.winner).toBe('p2');
    expect(find(r.events, 'gameOver')[0]).toMatchObject({ reason: 'timeLimit' });
    expect(find(r.events, 'gameOver')[0]!.ranking[0]).toMatchObject({ player: 'p2', netWorth: 1500 + 750 });
  });
  it('turn deadline follows `now`; timeoutAction picks the safe default per phase', () => {
    let s = give(newGame(3, { house: { turnTimerSeconds: 30 } }, 1, 1000), 'p1', [1]);
    expect(s.turnDeadline).toBe(31_000);
    const r = applyAction(s, 'p1', { type: 'roll', seq: 0 }, scriptedRng([1, 2]), 5000);
    if ('error' in r) throw new Error(r.message);
    expect(r.state.turnDeadline).toBe(35_000);
    expect(timeoutAction(s)).toEqual({ playerId: 'p1', action: { type: 'roll' } });
    expect(timeoutAction(r.state)).toEqual({ playerId: 'p1', action: { type: 'declineBuy' } });
    const a = act(act(r.state, 'p1', { type: 'declineBuy' }).state, 'p1', { type: 'auctionProperty', space: 1 }).state;
    expect(timeoutAction(a)).toEqual({ playerId: 'p2', action: { type: 'passAuction' } });
    s = edit(newGame(), (c) => {
      c.phase = 'awaitEndTurn';
    });
    expect(timeoutAction(s)!.action.type).toBe('endTurn');
    const debt = edit(newGame(), (c) => {
      c.phase = 'raiseFunds';
      c.debt = { debtor: 'p1', amount: 5000, payees: [{ to: 'bank', amount: 5000 }], reason: 'tax', after: null };
    });
    expect(timeoutAction(debt)!.action.type).toBe('declareBankruptcy');
    expect(timeoutAction(edit(debt, (c) => (c.debt!.amount = 5)))!.action.type).toBe('payDebt');
    expect(timeoutAction(edit(s, (c) => (c.phase = 'gameOver')))).toBeNull();
    expect(newGame().turnDeadline).toBeNull();
  });
  it('auctions run on their own bid clock, restarted by every bid', () => {
    const s = give(newGame(3, { house: { auctionSeconds: 10 } }, 1, 1000), 'p1', [3]);
    expect(s.turnDeadline).toBeNull(); // no turn timer outside auctions
    const a = applyAction(s, 'p1', { type: 'auctionProperty', space: 3, seq: s.seq }, scriptedRng([]), 3000);
    if ('error' in a) throw new Error(a.message);
    expect(a.state.phase).toBe('auction');
    expect(a.state.turnDeadline).toBe(13_000);
    const b = applyAction(a.state, 'p2', { type: 'bid', amount: 10, seq: a.state.seq }, scriptedRng([]), 7000);
    if ('error' in b) throw new Error(b.message);
    expect(b.state.turnDeadline).toBe(17_000);
    // when it runs out, everyone but the leader passes (the room applies timeoutAction in a loop)
    let t = b.state;
    for (let i = 0; i < 5 && t.phase === 'auction'; i++) t = act(t, timeoutAction(t)!.playerId, timeoutAction(t)!.action).state;
    expect(t.phase).toBe('awaitRoll');
    expect(t.owners[3]).toBe('p2');
    expect(t.turnDeadline).toBeNull(); // back to the (switched off) turn timer
  });
  it('the timeout actions are actually legal', () => {
    let s = newGame(3, { house: { turnTimerSeconds: 30 } });
    for (let i = 0; i < 20 && s.phase !== 'gameOver'; i++) {
      const t = timeoutAction(s)!;
      s = act(s, t.playerId, t.action, [1, 2]).state;
    }
    checkInvariants(s);
  });
  it('net worth counts cash, property, mortgages and buildings', () => {
    let s = give(newGame(), 'p1', GROUP_SKY);
    expect(netWorth(s, 'p1')).toBe(1500 + 100 + 100 + 120);
    s = edit(s, (c) => {
      c.mortgaged[6] = true;
      c.buildings[8] = 2;
    });
    expect(netWorth(s, 'p1')).toBe(1500 + 50 + 100 + 120 + 100);
  });
});

describe('legalActions', () => {
  it('reflects the phase', () => {
    const s = newGame();
    expect(legalActions(s, 'p1').map((a) => a.type)).toEqual(['roll']);
    expect(legalActions(s, 'p2')).toEqual([]);
    const buy = act(s, 'p1', { type: 'roll' }, [1, 2]).state;
    expect(legalActions(buy, 'p1').map((a) => a.type).sort()).toEqual(['buy', 'declineBuy']);
    const auction = act(give(s, 'p1', [1]), 'p1', { type: 'auctionProperty', space: 1 }).state;
    const l = legalActions(auction, 'p2');
    expect(l.map((a) => a.type).sort()).toEqual(['bid', 'passAuction']);
    expect(l.find((a) => a.type === 'bid')).toMatchObject({ amount: 1, maxAmount: 1500 });
  });
  it('lists build/mortgage options on your turn', () => {
    const s = give(newGame(), 'p1', GROUP_SKY);
    const types = legalActions(s, 'p1').map((a) => a.type);
    expect(types).toEqual(expect.arrayContaining(['roll', 'build']));
    expect(types).not.toContain('mortgage');
    expect(types).not.toContain('sellBuilding');
  });
});

describe('jail house rules', () => {
  const jail = (s: State, pid: string, on = true) =>
    edit(s, (c) => {
      pl(c, pid).inJail = on;
      pl(c, pid).position = on ? 10 : pl(c, pid).position;
    });

  it('noBuildInJail blocks building (and legalActions) while jailed, on and off', () => {
    const base = give(newGame(), 'p1', GROUP_SKY);
    const j = edit(jail(base, 'p1'), (c) => {
      c.current = 'p1';
      c.phase = 'jailDecision';
    });
    expect(actErr(j, 'p1', { type: 'build', space: 6 }).error).toBe('notAllowed');
    expect(legalActions(j, 'p1').some((a) => a.type === 'build')).toBe(false);
    const free = edit(j, (c) => (c.settings.house.noBuildInJail = false));
    expect(legalActions(free, 'p1').some((a) => a.type === 'build')).toBe(true);
    expect(act(free, 'p1', { type: 'build', space: 6 }).state.buildings[6]).toBe(1);
    // released: building allowed again
    const out = act(j, 'p1', { type: 'payJailFine' }).state;
    expect(act(out, 'p1', { type: 'build', space: 6 }).state.buildings[6]).toBe(1);
  });

  it('doubleGoOnLanding: dice landing doubles, passing does not, off keeps normal', () => {
    const land = act(turnOf(newGame(), 'p1', 36), 'p1', { type: 'roll' }, [2, 2]);
    expect(find(land.events, 'paid').filter((e) => e.reason === 'go')[0]!.amount).toBe(400);
    const pass = act(turnOf(newGame(), 'p1', 38), 'p1', { type: 'roll' }, [1, 2]);
    expect(find(pass.events, 'paid').filter((e) => e.reason === 'go')[0]!.amount).toBe(200);
    const off = newGame(3, { house: { doubleGoOnLanding: false } });
    const l2 = act(turnOf(off, 'p1', 36), 'p1', { type: 'roll' }, [2, 2]);
    expect(find(l2.events, 'paid').filter((e) => e.reason === 'go')[0]!.amount).toBe(200);
    checkInvariants(land.state);
  });

  it('noRentInJail waives rent while the owner is jailed and charges after release', () => {
    const s = jail(give(newGame(), 'p1', [3]), 'p1');
    expect(rentFor(s, 3)).toBe(0);
    const r = act(turnOf(s, 'p2', 0), 'p2', { type: 'roll' }, [1, 2]);
    expect(pl(r.state, 'p2').cash).toBe(1500);
    expect(find(r.events, 'rentWaived')[0]).toMatchObject({ player: 'p2', space: 3, owner: 'p1', reason: 'ownerInJail' });
    expect(find(r.events, 'paid')).toHaveLength(0);
    expect(r.state.phase).toBe('awaitEndTurn');
    const freed = jail(give(newGame(), 'p1', [3]), 'p1', false);
    expect(rentFor(freed, 3)).toBe(4);
    const r2 = act(turnOf(freed, 'p2', 0), 'p2', { type: 'roll' }, [1, 2]);
    expect(pl(r2.state, 'p2').cash).toBe(1496);
    expect(find(r2.events, 'rentWaived')).toHaveLength(0);
    // rule off: rent is paid even if jailed
    const off = edit(s, (c) => (c.settings.house.noRentInJail = false));
    const r3 = act(turnOf(off, 'p2', 0), 'p2', { type: 'roll' }, [1, 2]);
    expect(pl(r3.state, 'p2').cash).toBe(1496);
    checkInvariants(r.state);
  });
});

// make the Action type used (compile-time check that drafts are assignable)
const _typecheck: Action = { type: 'roll', seq: 0 };
void _typecheck;

describe('opening roll (rollForStart)', () => {
  const start = (n = 3) => newGame(n, { house: { rollForStart: true } });

  it('starts in orderRoll; each player rolls once in seat order without moving', () => {
    let s = start();
    expect(s.phase).toBe('orderRoll');
    expect(s.current).toBe('p1');
    expect(actErr(s, 'p2', { type: 'roll' }).error).toBe('notYourTurn');
    s = act(s, 'p1', { type: 'roll' }, [3, 4]).state;
    expect(s.current).toBe('p2');
    expect(s.players.every((p) => p.position === 0)).toBe(true);
    expect(actErr(s, 'p2', { type: 'buy' }).error).toBe('wrongPhase');
  });

  it('the highest total starts and gets a normal first turn', () => {
    let s = start();
    s = act(s, 'p1', { type: 'roll' }, [1, 2]).state;
    s = act(s, 'p2', { type: 'roll' }, [6, 5]).state;
    const r = act(s, 'p3', { type: 'roll' }, [2, 2]);
    expect(r.events.map((e) => e.type)).toEqual(['diceRolled', 'startDecided', 'turnStarted']);
    expect(r.state.phase).toBe('awaitRoll');
    expect(r.state.current).toBe('p2');
    expect(r.state.startRolls).toBeUndefined();
    const t = act(r.state, 'p2', { type: 'roll' }, [1, 2]).state;
    expect(pl(t, 'p2').position).toBe(3);
  });

  it('tied leaders roll again, the others are out', () => {
    let s = start();
    s = act(s, 'p1', { type: 'roll' }, [6, 4]).state;
    s = act(s, 'p2', { type: 'roll' }, [1, 1]).state;
    const tie = act(s, 'p3', { type: 'roll' }, [5, 5]);
    expect(tie.events.some((e) => e.type === 'startRollTie')).toBe(true);
    s = tie.state;
    expect(s.phase).toBe('orderRoll');
    expect(s.startContenders).toEqual(['p1', 'p3']);
    expect(s.current).toBe('p1');
    s = act(s, 'p1', { type: 'roll' }, [1, 2]).state;
    s = act(s, 'p3', { type: 'roll' }, [2, 2]).state;
    expect(s.phase).toBe('awaitRoll');
    expect(s.current).toBe('p3');
  });

  it('the timer and bots roll for the start', () => {
    const s = start();
    expect(timeoutAction(s)).toEqual({ playerId: 'p1', action: { type: 'roll' } });
  });
});

describe('sausage stand at the rest stop', () => {
  it.each(SNACKS.map((x, i) => [x.id, i] as const))('%s moves the money it says', (id, i) => {
    const s = edit(newGame(), (c) => (pl(c, 'p1').position = 17));
    const dice = [1, 2];
    const rng = { ...createRng(1), int: (_min: number, max: number) => (max === 6 ? dice.shift()! : i) };
    const r = applyAction(s, 'p1', { type: 'roll', seq: s.seq }, rng);
    if ('error' in r) throw new Error(r.message);
    expect(r.events).toContainEqual({ type: 'snack', player: 'p1', snack: id });
    const snack = SNACKS[i]!;
    const others = s.players.length - 1;
    const want = { gain: snack.amount, pay: -snack.amount, fromAll: snack.amount * others, toAll: -snack.amount * others }[snack.kind];
    expect(pl(r.state, 'p1').cash - pl(s, 'p1').cash).toBe(want);
    checkInvariants(r.state);
  });
});
