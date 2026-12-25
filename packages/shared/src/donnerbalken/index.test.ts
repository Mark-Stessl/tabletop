import { describe, expect, it } from 'vitest';
import { createRng } from '../stadtgold/rng';
import { applyAction, botAction, canAdmit, cardUsable, createGame, viewFor, CARDS, GUESTS, type Action, type State } from './index';

const seats = (n: number, bots = false) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#fff', isBot: bots }));
const game = (n = 2, seed = 3) => createGame(seats(n), createRng(seed));
const rng = createRng(11);
const cur = (s: State) => s.players[s.current]!;
const act = (s: State, a: Omit<Action, 'seq'> & Record<string, unknown>) => applyAction(s, cur(s).id, { ...a, seq: s.seq } as Action, rng);

describe('donnerbalken', () => {
  it('deals everybody their own row of six, three cards each and no King at the front', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = game(4, seed);
      expect(s.rows.map((q) => q.length)).toEqual([6, 6, 6, 6]);
      expect(s.rows.every((q) => q[0] !== 1 && new Set(q).size === 6)).toBe(true);
      expect(s.players.map((p) => p.hand.length)).toEqual([3, 3, 3, 3]);
      expect(new Set([...s.pack, ...s.players.flatMap((p) => p.hand)]).size).toBe(CARDS.length);
      expect(s.rows.flat().length + s.guestStock.length).toBe(GUESTS.length * 4);
    }
  });

  it('lets the highest die begin, alone, and keeps that order every round', () => {
    for (let seed = 1; seed < 60; seed++) {
      const s = game(4, seed);
      const top = Math.max(...s.dice);
      expect(s.dice.filter((d) => d === top)).toHaveLength(1);
      expect(s.current).toBe(s.dice.indexOf(top));
    }
    let s = game(3);
    const turns: number[] = [];
    for (let i = 0; i < 9; i++) {
      turns.push(s.current);
      s = act(s, { type: 'bell' })!;
    }
    expect(turns).toEqual([...turns.slice(0, 3), ...turns.slice(0, 3), ...turns.slice(0, 3)]);
    expect(new Set(turns).size).toBe(3);
  });

  it('leaves the other rows alone when a guest moves in', () => {
    let s = game();
    const seat = s.current;
    const other = [...s.rows[1 - seat]!];
    s = act(s, { type: 'admit', house: 0 })!;
    expect(s.rows[1 - seat]).toEqual(other);
    expect(viewFor(s, `p${1 - seat}`).q).toEqual(other);
  });

  it('only the player on turn acts, and a stale move is refused', () => {
    const s = game();
    const other = s.players[1 - s.current]!;
    expect(applyAction(s, other.id, { seq: s.seq, type: 'bell' }, rng)).toBeNull();
    expect(applyAction(s, cur(s).id, { seq: s.seq + 1, type: 'bell' }, rng)).toBeNull();
  });

  it('letting a guest in costs one of two actions', () => {
    let s = game();
    const seat = s.current;
    const front = s.rows[seat]![0]!;
    s = act(s, { type: 'admit', house: 0 })!;
    expect(s.players[seat]!.h[0]!.g!.id).toBe(front);
    expect(s.ap).toBe(1);
    expect(s.rows[seat]).toHaveLength(5);
  });

  it('the bell strikes only after the last player, then stays tick and guests pay', () => {
    let s = game();
    const first = s.current;
    s.players[first]!.h[0]!.g = { id: 7, t: 1, v: 3, arrival: 1 };
    const cash = s.players[first]!.cash;
    s = act(s, { type: 'bell' })!;
    expect(s.round).toBe(1);
    expect(s.players[first]!.h[0]!.g).not.toBeNull();
    s = act(s, { type: 'bell' })!;
    expect(s.round).toBe(2);
    expect(s.players[first]!.cash).toBe(cash + 3);
    expect(s.first).toBe(first);
    expect(s.current).toBe(first);
    expect(s.rows.map((q) => q.length)).toEqual([6, 6]);
    expect(s.events.some((e) => e.type === 'pay')).toBe(true);
  });

  it('one card a turn, taken from the hand', () => {
    let s = game();
    cur(s).hand = [8, 2];
    s = act(s, { type: 'card', card: 8 })!;
    expect(s.ap).toBe(3);
    expect(cur(s).hand).toEqual([2]);
    expect(act(s, { type: 'card', card: 2 })).toBeNull();
  });

  it('Holzwurm closes a rival house for their turn only', () => {
    let s = game();
    const rival = 1 - s.current;
    cur(s).hand = [1];
    s = act(s, { type: 'card', card: 1, target: rival })!;
    expect(s.players[rival]!.h[0]!.block).toBe(true);
    s = act(s, { type: 'bell' })!;
    expect(s.current).toBe(rival);
    expect(canAdmit(cur(s), 0, 7)).toBe(false);
    s = act(s, { type: 'bell' })!;
    expect(s.players[rival]!.h[0]!.block).toBe(false);
  });

  it('hides the other hands and drawn cards', () => {
    const s = game();
    const v = viewFor(s, 'p0');
    expect(v.hand).toHaveLength(3);
    expect(v.players[1]).not.toHaveProperty('hand');
    expect(v).not.toHaveProperty('pack');
    s.events = [{ type: 'draw', seat: 1, card: 5 }];
    expect(viewFor(s, 'p0').events[0]).toMatchObject({ card: -1 });
  });

  it('every usable card can be played with a fitting target', () => {
    for (let card = 0; card < CARDS.length; card++) {
      let s = game(3);
      const p = cur(s);
      p.hand = [card];
      p.cash = 10;
      p.h[0] = { g: { id: 0, t: 3, v: 8, arrival: 1 }, d: 0, u: false, block: false, protected15: false };
      p.h[1] = { g: null, d: 2, u: false, block: false, protected15: false };
      p.h[2] = { g: null, d: 0, u: true, block: false, protected15: false };
      s.players[(s.current + 1) % 3]!.cash = 20;
      expect(cardUsable(s, s.current, card), CARDS[card]).toBe(true);
      const extra: Record<string, number> = {};
      if ([0, 5, 9, 14].includes(card)) extra.house = 0;
      if (card === 7 || card === 10) extra.house = card === 7 ? 3 : 1;
      if (card === 1) extra.target = (s.current + 1) % 3;
      if (card === 3) Object.assign(extra, { j: s.rows[s.current]!.findIndex((id) => canAdmit(p, 3, id)), house: 3 });
      s = act(s, { type: 'card', card, ...extra })!;
      expect(s, CARDS[card]).not.toBeNull();
    }
  });

  it('bots finish a game after eight bells', () => {
    for (const n of [2, 3, 4]) {
      let s = createGame(seats(n, true), createRng(n));
      for (let i = 0; i < 600 && s.phase !== 'gameOver'; i++) {
        const next = applyAction(s, cur(s).id, botAction(s)!, rng);
        expect(next).not.toBeNull();
        s = next!;
      }
      expect(s.phase).toBe('gameOver');
      expect(s.round).toBe(8);
      expect(Math.max(...s.players.map((p) => p.cash))).toBeGreaterThan(5);
    }
  });

  it('plays every action card on a table where it applies, with the target the page sends', () => {
    for (let card = 0; card < CARDS.length; card++) {
      const s = game(3);
      const me = cur(s);
      const rival = s.players[(s.current + 1) % 3]!;
      me.hand = [card];
      rival.cash = 40;
      me.h[0]!.g = { id: 7, t: 3, v: 5, arrival: 1 };
      me.h[1]!.d = 2;
      me.h[2]!.u = true;
      const house = { 0: 0, 3: 3, 5: 0, 7: 3, 9: 0, 10: 1, 14: 0 }[card];
      const extra = card === 1 ? { target: s.players.indexOf(rival) } : card === 3 ? { j: s.rows[s.current]!.findIndex((id) => canAdmit(me, 3, id)) } : {};
      expect(cardUsable(s, s.current, card), CARDS[card]).toBe(true);
      const next = act(s, { type: 'card', card, house, ...extra });
      expect(next, CARDS[card]).not.toBeNull();
      expect(next!.players[s.current]!.hand, CARDS[card]).not.toContain(card === 13 ? -1 : card);
      expect(next!.played).toBe(true);
    }
  });

  it('says whom a hostile card hits', () => {
    const s = game(3);
    const rival = s.players[(s.current + 1) % 3]!;
    const at = s.players.indexOf(rival);
    rival.cash = 3;
    s.players[(s.current + 2) % 3]!.cash = 1;
    cur(s).hand = [1, 6];
    expect(act(s, { type: 'card', card: 1, target: at })!.events[0]).toMatchObject({ target: at, house: 0 });
    expect(act(s, { type: 'card', card: 6 })!.events[0]).toMatchObject({ target: at, gold: 3 });
  });

  it('tells every player who began the round', () => {
    const s = game(3);
    expect(viewFor(s, 'p1').first).toBe(s.first);
  });
});
