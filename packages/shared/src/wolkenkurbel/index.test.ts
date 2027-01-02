import { describe, expect, it } from 'vitest';
import { createRng, scriptedRng } from '../stadtgold/rng';
import { castLots, CARD, GOAL, GOLD, HAND_LIMIT, applyAction, botAction, choices, createGame, fieldAt, rides, viewFor, type Action, type State } from './index';

const seats = ['a', 'b', 'c'].map((id, i) => ({ id, name: id, color: '#' + i }));
type Plain<T> = T extends unknown ? Omit<T, 'seq'> : never;

/** a match in which it is a's turn */
function table(set: (s: State) => void = () => {}): State {
  const s = createGame(seats, createRng(3));
  s.current = 0;
  for (const p of s.players) p.hand = [];
  set(s);
  return s;
}
function act(s: State, a: Plain<Action>, dice: number[] = []): State {
  const r = applyAction(s, s.players[s.current]!.id, { ...a, seq: s.seq } as Action, scriptedRng(dice, createRng(5)));
  expect(r).not.toBeNull();
  return r!;
}

describe('wolkenkurbel rules', () => {
  it('has a hundred fields, and no ride leads out of the board', () => {
    for (const [from, to] of Object.entries(rides)) {
      expect(fieldAt(+from)).toBe(to > +from ? 'balloon' : 'storm');
      expect(to).toBeGreaterThan(0);
      expect(to).toBeLessThan(GOAL);
    }
    expect(fieldAt(GOAL)).toBe('goal');
  });

  it('walks, takes the balloon and hands the turn on', () => {
    const s = act(table(), { type: 'roll' }, [4]);
    expect(s.players[0]!.pos).toBe(17);
    expect(s.events.map((e) => e.type)).toEqual(['roll', 'steps', 'move', 'move', 'turn']);
    expect(s.current).toBe(1);
  });

  it('waits for the player to take the card, and for the choice at the post', () => {
    let s = act(table(), { type: 'roll' }, [3]);
    expect(s.ask).toEqual({ kind: 'draw', why: 'field' });
    expect(viewFor(s, 'b')).toMatchObject({ ask: null, asking: 'draw' });
    s = act(s, { type: 'take' });
    expect(s.players[0]!.hand).toHaveLength(1);
    expect(viewFor(s, 'b').events.find((e) => e.type === 'draw')).not.toHaveProperty('card');
    s = act(table(), { type: 'roll' }, [5]);
    s = act(s, { type: 'take' });
    const ask = s.ask!;
    expect(ask.kind).toBe('pick');
    s = act(s, { type: 'pick', i: 1 });
    expect(s.players[0]!.hand).toEqual([ask.kind === 'pick' && ask.cards[1]]);
    expect(s.current).toBe(1);
  });

  it('offers the parachute in a storm', () => {
    const start = table((s) => {
      s.players[0]!.pos = 27;
      s.players[0]!.high = 4;
      s.players[0]!.hand = [CARD.chute];
    });
    const s = act(start, { type: 'roll' }, [1]);
    expect(s.ask).toEqual({ kind: 'chute', from: 28, to: 11 });
    expect(act(s, { type: 'chute', open: true }).players[0]).toMatchObject({ pos: 28, hand: [] });
    const fell = act(s, { type: 'chute', open: false });
    expect(fell.players[0]!.pos).toBe(11);
    // a long fall is worth a card
    expect(fell.players[0]!.hand).toHaveLength(2);
  });

  it('allows one card before the roll, and only where it works', () => {
    const s = table((x) => {
      x.players[0]!.hand = [CARD.crane, CARD.turbine];
      x.players[1]!.pos = 10;
      x.players[2]!.pos = 20;
      x.players[2]!.shield = true;
    });
    expect(applyAction(s, 'a', { seq: 0, type: 'play', card: 0, target: 2 }, createRng(1))).toBeNull();
    const after = act(s, { type: 'play', card: 0, target: 1 });
    expect(after.players[1]!.pos).toBe(7);
    expect(after.ask).toBeNull();
    expect(applyAction(after, 'a', { seq: 1, type: 'play', card: 0 }, createRng(1))).toBeNull();
    expect(act(after, { type: 'roll' }, [2]).players[0]!.pos).toBe(2);
  });

  describe('Goldmagnet', () => {
    const pull = (pos: number, set: (s: State) => void = () => {}) => {
      const s = table((x) => {
        x.players[0]!.hand = [CARD.magnet];
        x.players[1]!.pos = pos;
        x.players[1]!.high = 4;
        set(x);
      });
      const after = act(s, { type: 'play', card: 0, target: 1 });
      // it is still a's turn, and a may roll
      if (after.phase === 'play') expect(after).toMatchObject({ current: 0, rolled: false, ask: null, chain: [] });
      return after;
    };

    it('sets somebody three fields back, and the storm there throws them on', () => {
      const s = pull(31);
      expect(s.events.filter((e) => e.type === 'move')).toMatchObject([{ p: 1, from: 31, to: 28, by: 'crane' }, { p: 1, from: 28, to: 11, by: 'storm' }]);
      expect(s.players[1]!.pos).toBe(11);
      // a long fall is worth a card, as always
      expect(s.players[1]!.hand).toHaveLength(1);
    });

    it('opens their parachute by itself', () => {
      const s = pull(31, (x) => (x.players[1]!.hand = [CARD.chute]));
      expect(s.players[1]).toMatchObject({ pos: 28, hand: [] });
      expect(s.waste.at(-1)).toMatchObject({ card: CARD.chute, p: 1, as: 'chute' });
    });

    it('every other field works on them too', () => {
      expect(pull(7).players[1]!.pos).toBe(17);
      expect(pull(10).players[1]).toMatchObject({ pos: 7, hand: [expect.any(Number)] });
      expect(pull(8).players[1]).toMatchObject({ pos: 5, hand: [expect.any(Number)] });
      expect(GOLD).toContain(pull(38).players[1]!.hand[0]);
      expect(pull(11).players[1]).toMatchObject({ pos: 8, wind: true });
      expect(pull(24, (x) => (x.players[1]!.hand = [CARD.turbine])).players[1]).toMatchObject({ pos: 21, hand: [] });
      expect(pull(3).players[1]!.pos).toBe(1);
    });

    it('does not reach anybody behind a shield, and nobody else sees the card they get', () => {
      const s = table((x) => {
        x.players[0]!.hand = [CARD.magnet];
        x.players[1]!.pos = 31;
        x.players[1]!.shield = true;
      });
      expect(applyAction(s, 'a', { seq: 0, type: 'play', card: 0, target: 1 }, createRng(1))).toBeNull();
      expect(viewFor(pull(10), 'a').events.find((e) => e.type === 'draw')).not.toHaveProperty('card');
    });

    it('may even carry them home when the storm is turned', () => {
      const s = pull(97, (x) => (x.locks[94] = 9));
      expect(s).toMatchObject({ phase: 'gameOver', winner: 'b' });
    });

    it('a bot does not lift anybody up with it', () => {
      const s = table((x) => {
        x.players[0]!.hand = [CARD.magnet];
        x.players[1]!.pos = 7;
        x.players[2]!.pos = 31;
      });
      expect(botAction(s)).toMatchObject({ type: 'play', target: 2 });
      s.players[2]!.pos = 0;
      expect(botAction(s)).toMatchObject({ type: 'roll' });
    });
  });

  describe('the other gold cards', () => {
    const holding = (card: number, pos: number[], set: (s: State) => void = () => {}) =>
      table((x) => {
        x.players[0]!.hand = [card];
        x.players.forEach((p, i) => Object.assign(p, { pos: pos[i], high: 4 }));
        set(x);
      });
    const at = (s: State) => s.players.map((p) => p.pos);
    const refused = (s: State, target?: number) => expect(applyAction(s, 'a', { seq: 0, type: 'play', card: 0, target }, createRng(1))).toBeNull();

    it('Goldtausch swaps two places without any field taking effect', () => {
      const s = act(holding(CARD.trade, [18, 28, 40]), { type: 'play', card: 0, target: 1 });
      expect(at(s)).toEqual([28, 18, 40]);
      expect(s).toMatchObject({ current: 0, rolled: false, ask: null });
      expect(s.waste.at(-1)).toMatchObject({ card: CARD.trade, target: 1 });
    });

    it('Goldtausch reaches ten fields, nobody at the start and nobody behind a shield', () => {
      refused(holding(CARD.trade, [18, 29, 40]), 1);
      refused(holding(CARD.trade, [5, 0, 40]), 1);
      refused(holding(CARD.trade, [18, 20, 40], (x) => (x.players[1]!.shield = true)), 1);
    });

    it('Goldwirbel blows everybody else back, but not behind a shield and never off the path', () => {
      const s = act(holding(CARD.whirl, [30, 30, 2]), { type: 'play', card: 0 });
      // 28 is a storm and does nothing
      expect(at(s)).toEqual([30, 28, 1]);
      expect(at(act(holding(CARD.whirl, [30, 30, 9], (x) => (x.players[1]!.shield = true)), { type: 'play', card: 0 }))).toEqual([30, 30, 7]);
      refused(holding(CARD.whirl, [30, 1, 0]));
    });

    it('Goldpropeller adds two throws, the headwind counts once', () => {
      let s = act(holding(CARD.propeller, [40, 0, 0], (x) => (x.players[0]!.wind = true)), { type: 'play', card: 0 });
      s = act(s, { type: 'roll' }, [5]);
      expect(s).toMatchObject({ first: 5, rolled: false, current: 0 });
      s = act(s, { type: 'roll' }, [5]);
      expect(s).toMatchObject({ first: null, current: 1 });
      expect(at(s)[0]).toBe(48);
    });

    it('Goldballon boards the next balloon even if it is locked, instead of the roll', () => {
      const s = act(holding(CARD.balloon, [52, 0, 0], (x) => (x.locks = { 57: 9, 78: 9 })), { type: 'play', card: 0 });
      expect(at(s)[0]).toBe(76);
      expect(s).toMatchObject({ current: 1, rolled: false, ask: null, chain: [] });
      refused(holding(CARD.balloon, [90, 0, 0]));
    });

    it('Rückwärtsgang takes the place of the roll', () => {
      const s = act(holding(CARD.reverse, [40, 0, 0]), { type: 'play', card: 0, steps: 2 });
      expect(at(s)[0]).toBeLessThan(40);
      expect(s).toMatchObject({ current: 1, rolled: false });
    });

    it('a bot only swaps forwards', () => {
      expect(botAction(holding(CARD.trade, [18, 25, 22]))).toMatchObject({ type: 'play', target: 1 });
      expect(botAction(holding(CARD.trade, [18, 10, 40]))).toMatchObject({ type: 'roll' });
    });
  });

  it('locks balloons and turns storms for two rounds', () => {
    let s = table((x) => (x.players[0]!.hand = [CARD.thunder]));
    s = act(s, { type: 'play', card: 0, field: 4 });
    s = act(s, { type: 'roll' }, [4]);
    expect(s.players[0]!.pos).toBe(4);
    let t = table((x) => {
      x.players[0]!.hand = [CARD.shift];
      x.players[0]!.pos = 10;
    });
    t = act(t, { type: 'play', card: 0, field: 12 });
    t = act(t, { type: 'roll' }, [2]);
    expect(t.players[0]!.pos).toBe(18);
    expect(choices({ ...t, players: t.players.map((p) => ({ ...p, cards: 0 })) }, CARD.tools)).toEqual([]);
  });

  it('brakes the next roll by two, but never below one step', () => {
    const s = act(
      table((x) => {
        x.players[0]!.wind = true;
        x.players[0]!.pos = 1;
      }),
      { type: 'roll' },
      [2],
    );
    expect(s.players[0]).toMatchObject({ pos: 2, wind: false });
  });

  it('chooses the steps after the throw', () => {
    let s = table((x) => (x.players[0]!.hand = [CARD.tuner]));
    s = act(s, { type: 'play', card: 0 });
    s = act(s, { type: 'roll' }, [1]);
    expect(s.ask).toMatchObject({ options: [0, 1, 2] });
    expect(applyAction(s, 'a', { seq: s.seq, type: 'steps', n: 5 }, createRng(1))).toBeNull();
    s = act(s, { type: 'steps', n: 0 });
    expect(s.players[0]!.pos).toBe(0);
    expect(s.current).toBe(1);
  });

  it('Doppelwurf: both dice are thrown by hand, then one of them is chosen', () => {
    let s = act(table((x) => (x.players[0]!.hand = [CARD.double, CARD.turbine])), { type: 'play', card: 0 });
    s = act(s, { type: 'roll' }, [2]);
    expect(s).toMatchObject({ first: 2, ask: null, rolled: false, current: 0 });
    expect(s.players[0]!.pos).toBe(0);
    // nothing but the second throw is possible
    expect(applyAction(s, 'a', { seq: s.seq, type: 'play', card: 0 }, createRng(1))).toBeNull();
    expect(botAction(s)).toMatchObject({ type: 'roll' });
    const same = act(s, { type: 'roll' }, [2]);
    expect(same).toMatchObject({ ask: null, first: null, current: 1 });
    s = act(s, { type: 'roll' }, [1]);
    expect(s.ask).toEqual({ kind: 'steps', options: [2, 1], dice: [2, 1] });
    s = act(s, { type: 'steps', n: 1 });
    expect(s).toMatchObject({ first: null, current: 1 });
    expect(s.players[0]!.pos).toBe(1);
  });

  it('asks for the steps as soon as Sonnenwind or Punktlandung is played, without a roll', () => {
    for (const [card, options] of [[CARD.sun, [1, 2, 3, 4, 5, 6, 7, 8, 9]], [CARD.exact, [1, 2, 3]]] as const) {
      let s = act(table((x) => (x.players[0]!.hand = [card])), { type: 'play', card: 0 });
      expect(s.ask).toEqual({ kind: 'steps', options, dice: [] });
      s = act(s, { type: 'steps', n: 2 });
      expect(s.players[0]!.pos).toBe(2);
      expect(s.current).toBe(1);
    }
  });

  it('ends on field 100, more steps are lost', () => {
    const s = act(
      table((x) => {
        x.players[0]!.pos = 98;
        x.players[0]!.high = 4;
      }),
      { type: 'roll' },
      [6],
    );
    expect(s).toMatchObject({ phase: 'gameOver', winner: 'a' });
    expect(applyAction(s, 'a', { seq: s.seq, type: 'roll' }, createRng(1))).toBeNull();
  });

  it('bots finish every match with legal hands', () => {
    for (let seed = 0; seed < 150; seed++) {
      const rng = createRng(seed);
      let s = createGame(seats, rng);
      for (let i = 0; s.phase === 'play'; i++) {
        expect(i).toBeLessThan(5000);
        const next = applyAction(s, s.players[s.current]!.id, botAction(s)!, rng);
        expect(next).not.toBeNull();
        s = next!;
        for (const p of s.players) {
          expect(p.hand.length).toBeLessThanOrEqual(HAND_LIMIT);
          expect(p.hand.filter((c) => c === CARD.chute).length).toBeLessThanOrEqual(2);
        }
      }
    }
  });
});

describe('who begins', () => {
  it('lets equals throw again until one is highest', () => {
    expect(castLots(3, scriptedRng([5, 5, 2, 3, 6], createRng(1)))).toEqual({ rounds: [[5, 5, 2], [3, 6, 0]], first: 1 });
  });
  it('is fair', () => {
    const rng = createRng(4), wins = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) wins[castLots(4, rng).first]!++;
    for (const w of wins) expect(w).toBeGreaterThan(850);
  });
});
