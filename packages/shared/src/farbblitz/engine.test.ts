import { describe, expect, it } from 'vitest';
import { createRng } from '../stadtgold/rng';
import {
  applyAction,
  botAction,
  canPlay,
  createGame,
  eventsFor,
  isError,
  makeDeck,
  viewFor,
  type Card,
  type FbColor,
  type GameEvent,
  type Result,
  type State,
} from './engine';

const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#000' }));
const rng = createRng(1);
const num = (id: number, color: FbColor, n: number): Card => ({ id, color, kind: 'num', n });
const act = (id: number, color: FbColor | null, kind: Card['kind']): Card => ({ id, color, kind });

/** A hand-made position: open card red 5, p0 to play. */
function position(hands: Card[][], extra: Partial<State> = {}): State {
  return {
    phase: 'playing',
    players: hands.map((hand, i) => ({ id: `p${i}`, name: `P${i}`, color: '#000', hand, called: false, exposed: false })),
    draw: Array.from({ length: 20 }, (_, i) => num(200 + i, 'green', 1)),
    discard: [num(100, 'red', 5)],
    current: 0,
    dir: 1,
    activeColor: 'red',
    pending: 0,
    pendingKind: null,
    drawn: null,
    ranking: [],
    seq: 1,
    ...extra,
  };
}

function ok(r: Result) {
  if (isError(r)) throw new Error(r.message);
  return r;
}

describe('farbblitz deck and setup', () => {
  it('has 108 cards with the right mix', () => {
    const d = makeDeck();
    expect(d).toHaveLength(108);
    expect(new Set(d.map((c) => c.id)).size).toBe(108);
    expect(d.filter((c) => c.kind === 'wild4')).toHaveLength(4);
    expect(d.filter((c) => c.kind === 'num' && c.n === 0)).toHaveLength(4);
    expect(d.filter((c) => c.kind === 'draw2')).toHaveLength(8);
  });

  it('deals 7 each and opens with a number card', () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = createGame(seats(6), createRng(seed));
      expect(s.players.every((p) => p.hand.length === 7)).toBe(true);
      expect(s.discard[0]!.kind).toBe('num');
      expect(s.draw.length + 1 + 42).toBe(108);
    }
  });
});

describe('farbblitz plays', () => {
  it('matches colour or number, wilds always', () => {
    const s = position([[num(1, 'red', 2), num(2, 'blue', 5), num(3, 'blue', 7), act(4, null, 'wild')], []]);
    const can = s.players[0]!.hand.map((c) => canPlay(s, c));
    expect(can).toEqual([true, true, false, true]);
  });

  it('rejects other players, stale seq and wild without colour', () => {
    const s = position([[num(1, 'red', 2), act(4, null, 'wild')], [num(9, 'red', 3)]]);
    expect(applyAction(s, 'p1', { type: 'play', seq: 1, card: 9 }, rng)).toMatchObject({ error: 'NOT_YOUR_TURN' });
    expect(applyAction(s, 'p0', { type: 'play', seq: 0, card: 1 }, rng)).toMatchObject({ error: 'STALE' });
    expect(applyAction(s, 'p0', { type: 'play', seq: 1, card: 4 }, rng)).toMatchObject({ error: 'ILLEGAL' });
    const r = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 4, color: 'green' }, rng));
    expect(r.state.activeColor).toBe('green');
    expect(r.state.current).toBe(1);
  });

  it('skip jumps a player, reverse flips (and skips with two players)', () => {
    const hands = () => [[act(1, 'red', 'skip'), act(2, 'red', 'reverse'), num(3, 'red', 1)], [num(10, 'blue', 1)], [num(11, 'blue', 1)]];
    const a = ok(applyAction(position(hands()), 'p0', { type: 'play', seq: 1, card: 1 }, rng));
    expect(a.state.current).toBe(2);
    const b = ok(applyAction(position(hands()), 'p0', { type: 'play', seq: 1, card: 2 }, rng));
    expect(b.state.dir).toBe(-1);
    expect(b.state.current).toBe(2);
    const two = position([[act(2, 'red', 'reverse'), num(3, 'red', 1)], [num(10, 'blue', 1)]]);
    expect(ok(applyAction(two, 'p0', { type: 'play', seq: 1, card: 2 }, rng)).state.current).toBe(0);
  });

  it('stacks +2 on +2 and +4 on +4, then the next player draws the total and loses the turn', () => {
    const s = position([[act(1, 'red', 'draw2'), num(5, 'red', 1)], [act(2, 'blue', 'draw2'), act(3, null, 'wild4'), num(6, 'red', 1)], [num(7, 'red', 1)]]);
    const a = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng)).state;
    expect(a.pending).toBe(2);
    // only a +2 fits now
    expect(applyAction(a, 'p1', { type: 'play', seq: a.seq, card: 6 }, rng)).toMatchObject({ error: 'ILLEGAL' });
    expect(applyAction(a, 'p1', { type: 'play', seq: a.seq, card: 3, color: 'red' }, rng)).toMatchObject({ error: 'ILLEGAL' });
    const b = ok(applyAction(a, 'p1', { type: 'play', seq: a.seq, card: 2 }, rng)).state;
    expect(b.pending).toBe(4);
    expect(b.current).toBe(2);
    const c = ok(applyAction(b, 'p2', { type: 'draw', seq: b.seq }, rng));
    expect(c.state.players[2]!.hand).toHaveLength(5);
    expect(c.state.pending).toBe(0);
    // after taking the cards the turn stays: a fitting card may still be played
    expect(c.state.current).toBe(2);
    expect(c.events[0]).toMatchObject({ type: 'drew', count: 4, forced: true });
  });

  it('draws one card; a card that does not fit ends the turn', () => {
    const s = position([[num(1, 'blue', 2), num(5, 'blue', 3)], [num(6, 'blue', 1)]], {
      draw: [num(50, 'red', 9), num(52, 'yellow', 1)],
    });
    const a = ok(applyAction(s, 'p0', { type: 'draw', seq: 1 }, rng));
    expect(a.state.players[0]!.hand).toHaveLength(3);
    expect(a.state.drawn).toBeNull();
    expect(a.state.current).toBe(1);
    expect(a.events).toEqual([expect.objectContaining({ type: 'drew', count: 1, forced: false })]);
  });

  it('a drawn card that fits may be played or kept', () => {
    const s = position([[num(1, 'blue', 2), num(5, 'blue', 3)], [num(6, 'blue', 1)]], {
      draw: [num(51, 'green', 3), num(50, 'red', 9)],
    });
    const a = ok(applyAction(s, 'p0', { type: 'draw', seq: 1 }, rng));
    expect(a.state.players[0]!.hand).toHaveLength(3);
    expect(a.state.drawn).toBe(50);
    expect(a.state.current).toBe(0);
    // only the drawn card may be played now
    expect(applyAction(a.state, 'p0', { type: 'play', seq: a.state.seq, card: 1 }, rng)).toMatchObject({ error: 'ILLEGAL' });
    const kept = ok(applyAction(a.state, 'p0', { type: 'pass', seq: a.state.seq }, rng)).state;
    expect(kept.current).toBe(1);
    expect(kept.drawn).toBeNull();
    const played = ok(applyAction(a.state, 'p0', { type: 'play', seq: a.state.seq, card: 50 }, rng)).state;
    expect(played.discard.at(-1)!.id).toBe(50);
  });

  it('reshuffles the discards when the draw pile runs out', () => {
    const s = position([[num(1, 'blue', 2), num(5, 'blue', 3)], [num(6, 'blue', 1)]], {
      draw: [],
      discard: [num(60, 'green', 4), num(61, 'red', 8), num(100, 'red', 5)],
    });
    const r = ok(applyAction(s, 'p0', { type: 'draw', seq: 1 }, rng));
    expect(r.events[0]).toEqual({ type: 'reshuffled', count: 2 });
    expect(r.state.discard.map((c) => c.id)).toEqual([100]);
  });
});

describe('farbblitz penalty turn', () => {
  it('a +4 victim takes 4 cards and may then play a fitting card in the same turn', () => {
    for (const n of [2, 3, 4]) {
      const hands: Card[][] = [[act(1, null, 'wild4'), num(2, 'red', 1)]];
      for (let i = 1; i < n; i++) hands.push([num(10 + i, 'blue', 3), num(20 + i, 'green', 2)]);
      const s = position(hands);
      const a = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1, color: 'blue' }, rng)).state;
      expect(a.current).toBe(1);
      // only a +4 could be stacked now
      expect(applyAction(a, 'p1', { type: 'play', seq: a.seq, card: 11 }, rng)).toMatchObject({ error: 'ILLEGAL' });
      const b = ok(applyAction(a, 'p1', { type: 'draw', seq: a.seq }, rng)).state;
      expect(b.players[1]!.hand).toHaveLength(6);
      expect(b.current).toBe(1);
      const c = ok(applyAction(b, 'p1', { type: 'play', seq: b.seq, card: 11 }, rng)).state;
      expect(c.current).toBe(2 % n);
    }
  });
});

describe('farbblitz last card', () => {
  it('playing down to one card without calling can be caught (2 cards penalty)', () => {
    const s = position([[num(1, 'red', 2), num(2, 'red', 3)], [num(6, 'blue', 1), num(7, 'blue', 2)], [num(8, 'blue', 1)]]);
    const a = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng)).state;
    expect(a.players[0]!.exposed).toBe(true);
    expect(applyAction(a, 'p0', { type: 'catch', target: 'p0' }, rng)).toMatchObject({ error: 'ILLEGAL' });
    const c = ok(applyAction(a, 'p2', { type: 'catch', target: 'p0' }, rng));
    expect(c.state.players[0]!.hand).toHaveLength(3);
    expect(c.state.players[0]!.exposed).toBe(false);
    expect(c.events.map((e) => e.type)).toEqual(['caught', 'drew']);
  });

  it('is announced automatically when a player goes down to one card without calling', () => {
    const s = position([[num(1, 'red', 2), num(2, 'red', 3)], [num(6, 'blue', 1), num(7, 'blue', 2)]]);
    const r = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng));
    expect(r.events.map((e) => e.type)).toContain('lastCard');
    // called first: still announced once, when the last card really is the only one left
    const called = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1, call: true }, rng));
    expect(called.events.map((e) => e.type)).toContain('lastCard');
    // two cards left: nothing to announce yet
    const three = position([[num(1, 'red', 2), num(2, 'red', 3), num(3, 'red', 4)], [num(6, 'blue', 1), num(7, 'blue', 2)]]);
    expect(ok(applyAction(three, 'p0', { type: 'play', seq: 1, card: 1 }, rng)).events.map((e) => e.type)).not.toContain('lastCard');
  });

  it('calling before, with or right after the play is safe', () => {
    const s = position([[num(1, 'red', 2), num(2, 'red', 3)], [num(6, 'blue', 1)]]);
    // a stand-alone call is only possible with the last card in hand
    expect(applyAction(s, 'p0', { type: 'call' }, rng)).toMatchObject({ error: 'ILLEGAL' });
    expect(ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1, call: true }, rng)).state.players[0]!.exposed).toBe(false);
    const late = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng)).state;
    const saved = ok(applyAction(late, 'p0', { type: 'call' }, rng)).state;
    expect(saved.players[0]!.exposed).toBe(false);
    expect(applyAction(saved, 'p1', { type: 'catch', target: 'p0' }, rng)).toMatchObject({ error: 'ILLEGAL' });
    // too many cards to call
    expect(applyAction(position([[num(1, 'red', 2), num(2, 'red', 3), num(3, 'red', 4)], []]), 'p0', { type: 'call' }, rng)).toMatchObject({ error: 'ILLEGAL' });
  });

  it('exposure ends when the exposed player gets the turn again', () => {
    const s = position([[num(1, 'red', 2), num(2, 'red', 3)], [num(6, 'red', 1), num(7, 'blue', 2)]]);
    const a = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng)).state;
    const b = ok(applyAction(a, 'p1', { type: 'play', seq: a.seq, card: 6 }, rng)).state;
    expect(b.current).toBe(0);
    expect(b.players[0]!.exposed).toBe(false);
  });

  it('the last card finishes that player, the others play on until one is left', () => {
    const s = position([[num(1, 'red', 2)], [num(6, 'blue', 1), num(7, 'blue', 2)], [num(8, 'blue', 1), num(9, 'red', 3)]], {});
    s.players[0]!.called = true;
    const r = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng));
    expect(r.state.phase).toBe('playing');
    expect(r.state.finishOrder).toEqual(['p0']);
    expect(r.events).toContainEqual({ type: 'finished', player: 'p0', place: 1 });
    expect(viewFor(r.state, 'p1').players[0]).toMatchObject({ done: true, place: 1, count: 0 });
    // p0 is out of the rotation and cannot act any more
    expect(r.state.current).toBe(1);
    expect(applyAction(r.state, 'p0', { type: 'draw', seq: r.state.seq }, rng)).toMatchObject({ error: 'ILLEGAL' });
    // p1 plays a fitting card on the way round to p2 (p0 is skipped); the game ends when only p2 is left
    const t = position([[], [num(7, 'red', 2)], [num(8, 'blue', 1), num(9, 'red', 3)]], {
      current: 1,
      finishOrder: ['p0'],
    });
    t.players[0]!.done = true;
    t.players[1]!.called = true;
    const e = ok(applyAction(t, 'p1', { type: 'play', seq: 1, card: 7 }, rng));
    expect(e.state.phase).toBe('gameOver');
    expect(e.state.ranking).toEqual(['p0', 'p1', 'p2']);
    expect(e.events.at(-1)).toEqual({ type: 'won', player: 'p0' });
  });

  it('a draw card as the last card still hits the next player', () => {
    const s = position([[act(1, 'red', 'draw2')], [num(6, 'blue', 1)], [num(8, 'blue', 1)]], {});
    s.players[0]!.called = true;
    const r = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng));
    expect(r.state.players[0]!.done).toBe(true);
    expect(r.state.pending).toBe(2);
    expect(r.state.current).toBe(1);
  });
});

describe('farbblitz views', () => {
  it('shows only the own hand and hides other players drawn cards', () => {
    const s = createGame(seats(3), createRng(5));
    const v = viewFor(s, 'p1');
    expect(v.hand).toEqual(s.players[1]!.hand);
    expect(v.players.map((p) => p.count)).toEqual([7, 7, 7]);
    expect(JSON.stringify(v)).not.toContain('"draw":');
    const ev: GameEvent[] = [{ type: 'drew', player: 'p0', count: 1, forced: false, cards: [num(1, 'red', 1)] }];
    expect(eventsFor([...ev], 'p1')[0]).not.toHaveProperty('cards');
    expect(eventsFor([...ev], 'p0')[0]).toHaveProperty('cards');
  });
});

describe('farbblitz bots', () => {
  it('bot-only games always finish', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const r = createRng(seed);
      let s = createGame(seats(2 + (seed % 5)), r);
      for (let i = 0; i < 3000 && s.phase === 'playing'; i++) {
        const a = botAction(s, i % 5 === 0)!; // bots forget to call now and then
        const res = applyAction(s, s.players[s.current]!.id, a, r);
        if (isError(res)) throw new Error(`${res.message} at seed ${seed}`);
        s = res.state;
        // the next bot catches an exposed player
        const exposed = s.players.find((p) => p.exposed);
        if (exposed && s.phase === 'playing') {
          const by = s.players.find((p) => p !== exposed && !p.done)!;
          s = (applyAction(s, by.id, { type: 'catch', target: exposed.id }, r) as { state: State }).state;
        }
        const total = s.players.reduce((n, p) => n + p.hand.length, 0) + s.draw.length + s.discard.length;
        expect(total).toBe(108);
      }
      expect(s.phase).toBe('gameOver');
    }
  });

  it('stacks when it can and takes the penalty otherwise', () => {
    const s = position([[act(1, 'blue', 'draw2'), num(2, 'red', 1)], [num(3, 'red', 1)]], { pending: 2, pendingKind: 'draw2' });
    expect(botAction(s)).toMatchObject({ type: 'play', card: 1 });
    const t = position([[num(2, 'red', 1)], [num(3, 'red', 1)]], { pending: 2, pendingKind: 'draw2' });
    expect(botAction(t)).toMatchObject({ type: 'draw' });
  });

  it('keeps wild cards for last and calls its last card', () => {
    const s = position([[act(1, null, 'wild'), num(2, 'red', 1)], [num(3, 'red', 1), num(4, 'red', 1), num(5, 'red', 1)]]);
    expect(botAction(s)).toMatchObject({ type: 'play', card: 2, call: true });
    expect(botAction(s, true)).toMatchObject({ call: false });
  });
});

describe('farbblitz gnadenlos', () => {
  const harsh = (hands: Card[][], extra: Partial<State> = {}) => position(hands, { mode: 'gnadenlos', outOrder: [], ...extra });
  const filler = (from: number, n: number) => Array.from({ length: n }, (_, i) => num(from + i, 'green', 3));

  it('has 148 cards with the extra mix', () => {
    const d = makeDeck('gnadenlos');
    expect(d).toHaveLength(148);
    expect(new Set(d.map((c) => c.id)).size).toBe(148);
    expect(d.filter((c) => c.kind === 'wild10')).toHaveLength(4);
    expect(d.filter((c) => c.kind === 'roulette')).toHaveLength(8);
    expect(d.filter((c) => c.kind === 'skipAll')).toHaveLength(8);
  });

  it('stacks equal or higher, never lower', () => {
    const s = harsh([[act(1, null, 'wild6'), num(2, 'red', 1)], [act(3, 'red', 'draw2'), act(4, null, 'wild10'), num(5, 'red', 2)]]);
    const a = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1, color: 'red' }, rng));
    expect(a.state.pending).toBe(6);
    expect(canPlay(a.state, act(3, 'red', 'draw2'))).toBe(false);
    const b = ok(applyAction(a.state, 'p1', { type: 'play', seq: 2, card: 4, color: 'red' }, rng));
    expect(b.state.pending).toBe(16);
    // p0 takes it and may still play afterwards
    const c = ok(applyAction(b.state, 'p0', { type: 'draw', seq: 3 }, rng));
    expect(c.state.players[0]!.hand).toHaveLength(17);
    expect(c.state.current).toBe(0);
    expect(c.state.pending).toBe(0);
  });

  it('skip all lets the same player go again', () => {
    const s = harsh([[act(1, 'red', 'skipAll'), num(2, 'red', 1)], [num(3, 'red', 2)], [num(4, 'red', 2)]]);
    const r = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng));
    expect(r.state.current).toBe(0);
  });

  it('discard all drops every card of that colour', () => {
    const s = harsh([[act(1, 'red', 'discardAll'), num(2, 'red', 1), num(3, 'red', 9), num(4, 'blue', 1)], [num(5, 'red', 2)]]);
    const r = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng));
    expect(r.state.players[0]!.hand.map((c) => c.id)).toEqual([4]);
    expect(r.events.some((e) => e.type === 'discardedAll')).toBe(true);
    expect(r.state.discard.at(-1)!.id).toBe(1);
  });

  it('reverse +4 turns the direction and charges the new next player', () => {
    const s = harsh([[act(1, null, 'wild4r'), num(2, 'red', 1)], [num(3, 'red', 2)], [num(4, 'red', 2)]]);
    const r = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1, color: 'blue' }, rng));
    expect(r.state.dir).toBe(-1);
    expect(r.state.current).toBe(2);
    expect(r.state.pending).toBe(4);
  });

  it('roulette: the next player names a colour and draws until it comes', () => {
    const draw = [num(300, 'green', 1), num(301, 'blue', 1), num(302, 'yellow', 1)];
    const s = harsh([[act(1, null, 'roulette'), num(2, 'red', 1)], [num(3, 'red', 2)], [num(4, 'red', 2)]], { draw });
    const a = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng));
    expect(a.state.current).toBe(1);
    expect(a.state.roulette).toBe(true);
    expect(isError(applyAction(a.state, 'p1', { type: 'draw', seq: 2 }, rng))).toBe(true);
    const b = ok(applyAction(a.state, 'p1', { type: 'roulette', seq: 2, color: 'blue' }, rng));
    expect(b.state.players[1]!.hand).toHaveLength(3);
    expect(b.state.activeColor).toBe('blue');
    // the victim keeps the turn and may play
    expect(b.state.current).toBe(1);
  });

  it('a 7 swaps hands with the chosen player', () => {
    const s = harsh([[num(1, 'red', 7), num(2, 'red', 1)], [num(3, 'red', 2)], [num(4, 'blue', 2), num(5, 'blue', 3), num(6, 'blue', 4)]]);
    expect(isError(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng))).toBe(true);
    const r = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1, target: 'p2' }, rng));
    expect(r.state.players[0]!.hand.map((c) => c.id)).toEqual([4, 5, 6]);
    expect(r.state.players[2]!.hand.map((c) => c.id)).toEqual([2]);
  });

  it('a 0 passes every hand on in the play direction', () => {
    const s = harsh([[num(1, 'red', 0), num(2, 'red', 1)], [num(3, 'red', 2)], [num(4, 'blue', 2), num(5, 'blue', 3)]]);
    const r = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1 }, rng));
    expect(r.state.players[1]!.hand.map((c) => c.id)).toEqual([2]);
    expect(r.state.players[2]!.hand.map((c) => c.id)).toEqual([3]);
    expect(r.state.players[0]!.hand.map((c) => c.id)).toEqual([4, 5]);
  });

  it('drawing goes on until a card fits', () => {
    const draw = [num(300, 'green', 1), num(301, 'blue', 2), num(302, 'red', 8), num(303, 'green', 4)];
    const s = harsh([[num(1, 'blue', 1)], [num(3, 'red', 2)]], { draw });
    const r = ok(applyAction(s, 'p0', { type: 'draw', seq: 1 }, rng));
    expect(r.state.players[0]!.hand).toHaveLength(3); // drawn from the end: green 4, then red 8 fits
    expect(r.state.drawn).toBe(302);
    expect(r.state.current).toBe(0);
  });

  it('25 cards knocks a player out; the last one left wins', () => {
    const s = harsh([[act(1, null, 'wild10'), num(2, 'red', 1)], filler(400, 16), [num(3, 'red', 2), num(4, 'red', 3)]]);
    const a = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1, color: 'red' }, rng));
    const b = ok(applyAction(a.state, 'p1', { type: 'draw', seq: 2 }, rng));
    expect(b.state.players[1]!.out).toBe(true);
    expect(b.events.some((e) => e.type === 'out')).toBe(true);
    expect(b.state.current).toBe(2); // the knocked-out player's turn moves on
    expect(b.state.phase).toBe('playing');

    const two = harsh([[act(1, null, 'wild10'), num(2, 'red', 1)], filler(400, 16)]);
    const c = ok(applyAction(two, 'p0', { type: 'play', seq: 1, card: 1, color: 'red' }, rng));
    const d = ok(applyAction(c.state, 'p1', { type: 'draw', seq: 2 }, rng));
    expect(d.state.phase).toBe('gameOver');
    expect(d.state.ranking[0]).toBe('p0');
  });

  it('a penalty stops at 25 cards and the hand goes back into the deck', () => {
    const s = harsh([[act(1, null, 'wild10'), num(2, 'red', 1)], filler(400, 20), [num(3, 'red', 2)]]);
    const before = s.draw.length;
    const a = ok(applyAction(s, 'p0', { type: 'play', seq: 1, card: 1, color: 'red' }, rng));
    const b = ok(applyAction(a.state, 'p1', { type: 'draw', seq: 2 }, rng));
    const drew = b.events.find((e) => e.type === 'drew');
    expect(drew && drew.type === 'drew' && drew.count).toBe(5);
    expect(b.events.find((e) => e.type === 'out')).toMatchObject({ count: 25 });
    expect(b.state.players[1]!.hand).toHaveLength(0);
    expect(b.state.draw).toHaveLength(before + 20);
  });

  it('bots finish whole gnadenlos games', () => {
    for (let seed = 1; seed < 15; seed++) {
      const r = createRng(seed);
      let s = createGame(seats(4), r, 'gnadenlos');
      for (let i = 0; i < 4000 && s.phase === 'playing'; i++) {
        const p = s.players[s.current]!;
        const a = botAction(s);
        expect(a).not.toBeNull();
        s = ok(applyAction(s, p.id, a!, r)).state;
      }
      expect(s.phase).toBe('gameOver');
    }
  });
});
