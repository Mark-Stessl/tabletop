import { describe, it, expect } from 'vitest';
import { createGame, viewFor, applyAction, botAction, tricks, type Trick } from './index';
import { createRng } from '../stadtgold/rng';
const setup = (n = 2, seed = 1, raw = false) => {
  const rng = createRng(seed);
  let game = createGame(
    Array.from({ length: n }, (_, i) => ({ id: String(i), name: 'P' + i })),
    rng,
  );
  while (game.phase === 'roll')
    game = applyAction(game, game.players[game.current].id, botAction(game)!, rng)!;
  if (!raw)
    while (game.phase === 'setup')
      game = applyAction(game, game.players[game.current].id, botAction(game)!, rng)!;
  const p = game.players[game.current],
    q = game.players[(game.current + 1) % n];
  return { rng, game, p, q };
};
describe('Pecunia', () => {
  it('only lets the tied leaders roll again, then seats the winner first', () => {
    const rng = createRng(7);
    let game = createGame(
      ['a', 'b', 'c'].map((id) => ({ id, name: id })),
      rng,
    );
    const roll = (value: number) => {
      game = applyAction(
        game,
        game.players[game.current].id,
        { seq: game.seq, key: 'roll' },
        { ...rng, int: () => value },
      )!;
    };
    expect(applyAction(game, 'b', { seq: 1, key: 'roll' }, rng)).toBeNull();
    expect(applyAction(game, 'a', { seq: 1, key: 'begin' }, rng)).toBeNull();
    roll(5);
    roll(3);
    roll(5);
    expect(game.opening?.dice).toEqual([0, -1, 0]);
    roll(1);
    expect(game.current).toBe(2);
    roll(4);
    expect(game.opening?.winner).toBe(2);
    expect(viewFor(game, 'a').opening).toEqual(game.opening);
    expect(applyAction(game, 'c', { seq: game.seq, key: 'roll' }, rng)).toBeNull();
    game = applyAction(game, 'c', botAction(game)!, rng)!;
    expect(game.phase).toBe('setup');
    expect(game.current).toBe(2);
  });
  it('requires both outside seats, never pays during setup, and returns to the starter', () => {
    let { game, rng, p } = setup(3, 10, true);
    expect(p.seats.flat()).toHaveLength(0);
    expect(applyAction(game, p.id, { seq: game.seq, key: 'pay' }, rng)).toBeNull();
    const g = p.queue[1];
    expect(applyAction(game, p.id, { seq: game.seq, key: 'setup/g' + g.id + '/s1' }, rng)).toBeNull();
    game = applyAction(game, p.id, { seq: game.seq, key: 'setup/g' + g.id + '/s2' }, rng)!;
    expect(game.players[game.current].seats[2]).toEqual([g]);
    expect(viewFor(game, p.id).choices).toHaveLength(1);
    while (game.phase === 'setup')
      game = applyAction(game, game.players[game.current].id, botAction(game)!, rng)!;
    expect(game.players[game.current].id).toBe(p.id);
    for (const q of game.players) {
      expect(q.coins).toBe(0);
      expect(q.queue).toHaveLength(5);
      expect(q.seats.map((a) => a.length)).toEqual([1, 0, 1]);
      for (const a of q.seats.flat()) expect(a.left).toBe(a.time);
    }
  });
  it('collects automatically with tick and opens seating without drawing', () => {
    const { game, rng, p } = setup();
    for (const g of p.seats.flat()) g.left = g.fee = 1;
    const next = applyAction(game, p.id, { seq: game.seq, key: 'tick' }, rng)!;
    expect(next.players[next.current].coins).toBe(2);
    expect(next.phase).toBe('seat');
    const choices = viewFor(next, p.id).choices;
    expect(choices.some((c) => c.key.startsWith('seat/'))).toBe(true);
    expect(choices.some((c) => c.key === 'draw')).toBe(false);
    expect(applyAction(next, p.id, { seq: next.seq, key: 'pay' }, rng)).toBeNull();
  });
  it.each(['full', 'blocked'])('waits for explicit draw and allows actions when %s', (scenario) => {
    const { game, p, rng } = setup();
    p.hand = ['tip', 'villa'];
    if (scenario === 'full') p.seats[1].push(p.queue.shift()!);
    else {
      p.seats[0][0].group = 'Senator';
      p.queue[0].group = 'Sklave';
    }
    p.queue[0].group = scenario === 'full' ? 'Bürger' : 'Sklave';
    for (const g of p.seats.flat()) g.left = 3;
    const next = applyAction(game, p.id, { seq: game.seq, key: 'tick' }, rng)!;
    expect(next.current).toBe(game.current);
    expect(next.deck).toEqual(game.deck);
    expect(next.players[next.current].hand).toEqual(p.hand);
    expect(next.players[next.current].seats.flat().every((g) => g.left === 2)).toBe(true);
    expect(viewFor(next, p.id).choices.map((c) => c.key)).toEqual(['draw', 'tip', 'villa']);
    const tipped = applyAction(next, p.id, { seq: next.seq, key: 'tip' }, rng)!;
    expect(tipped.current).toBe(next.current);
    const drawn = applyAction(tipped, p.id, { seq: tipped.seq, key: 'draw' }, rng)!;
    expect(drawn.current).not.toBe(next.current);
    expect(drawn.deck.length).toBe(game.deck.length - 1);
    const villa = applyAction(next, p.id, { seq: next.seq, key: 'villa' }, rng)!;
    expect(viewFor(villa, p.id).choices.some((c) => c.key === 'draw')).toBe(false);
  });
  it('wins immediately on automatic payment', () => {
    const { game, p, rng } = setup();
    p.coins = game.target - 1;
    p.seats[0][0].left = 1;
    const next = applyAction(game, p.id, { seq: game.seq, key: 'tick' }, rng)!;
    expect(next.phase).toBe('gameOver');
    expect(viewFor(next, p.id).choices).toEqual([]);
  });
  it('deals, hides private cards and rejects forged or repeated moves', () => {
    const { game, p, q, rng } = setup();
    expect(p.seats.map((a) => a.length)).toEqual([1, 0, 1]);
    expect(game.deck.length).toBe(36);
    expect(viewFor(game, q.id).choices).toEqual([]);
    expect(viewFor(game, p.id).players[0]).not.toHaveProperty('hand');
    const a = { seq: game.seq, key: 'tick' };
    expect(applyAction(game, q.id, a, rng)).toBeNull();
    const next = applyAction(game, p.id, a, rng)!;
    expect(applyAction(next, p.id, a, rng)).toBeNull();
    expect(game.phase).toBe('tick');
  });
  it('blocks incompatible neighbours, permits a separate villa, pairs women and refills', () => {
    const { game, p, rng } = setup();
    game.phase = 'seat';
    p.hand = [];
    p.seats[0][0].group = 'Senator';
    p.queue[0].group = 'Sklave';
    const actions = () => viewFor(game, p.id).choices;
    expect(actions().map((c) => c.key)).toEqual(['draw']);
    p.seats.push([]);
    expect(actions()[0].targets[1]).toBe('s3');
    p.seats.pop();
    p.seats[0][0].group = p.queue[0].group = 'Römerin';
    p.queue.length = 1;
    const c = actions().find((a) => a.targets[1] === 's0')!;
    const after = applyAction(game, p.id, { seq: game.seq, key: c.key }, rng)!.players[game.current];
    expect(after.queue).toHaveLength(5);
    expect(after.seats[0]).toHaveLength(2);
  });
  it('pays each guest exactly once and closes the villa', () => {
    const { game, p, rng } = setup();
    game.phase = 'pay';
    p.tips = 1;
    p.seats.push([p.queue.shift()!]);
    for (const g of p.seats.flat()) {
      g.left = 0;
      g.fee = 2;
    }
    const out = applyAction(game, p.id, { seq: game.seq, key: 'pay' }, rng)!;
    expect(out.players[game.current].coins).toBe(7);
    expect(out.players[game.current].seats).toEqual([[], [], []]);
  });
  it.each(Object.keys(tricks) as Trick[])('can play %s after the automatic tick', (k) => {
    const { game, p, rng } = setup();
    p.hand = [k];
    p.coins = 1;
    for (const g of p.seats.flat()) g.left = 2;
    expect(viewFor(game, p.id).choices).toEqual([]);
    const ready = applyAction(game, p.id, botAction(game)!, rng)!;
    const c = viewFor(ready, p.id).choices.find((a) => a.card === k)!;
    const next = applyAction(ready, p.id, { key: c.key, seq: ready.seq }, rng)!;
    // a rumor puts the card the other player lost on top of itself
    expect(next.discard.at(next.lost ? -2 : -1)).toBe(k);
    if (next.lost) expect(next.discard.at(-1)).toBe(next.lost.card);
    expect(!!next.lost).toBe(k === 'rumor');
    expect(next.phase).toBe('seat');
  });
  it.each([2, 3, 4, 5, 6])(
    'finishes 20 seeded games with %i players',
    (n) => {
      const wins = Array(n).fill(0);
      let turns = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const { game, rng } = setup(n, seed * 193, true);
        let s = game;
        while (s.phase !== 'gameOver' && s.seq < 1500) {
          const a = botAction(s)!;
          if (a.key === 'tick') turns++;
          s = applyAction(s, s.players[s.current].id, a, rng)!;
        }
        expect(s.phase).toBe('gameOver');
        wins[s.current]++;
        expect(s.deck.length + s.discard.length + s.players.flatMap((p) => p.hand).length).toBe(40);
        expect(
          new Set(
            [...s.supply, ...s.used, ...s.players.flatMap((p) => p.queue.concat(p.seats.flat()))].map(
              (g) => g.id,
            ),
          ).size,
        ).toBe(70);
      }
      console.info({ n, wins, turns: turns / 20 });
    },
    30000,
  );
});

describe('a guest who loses the last counter through a card', () => {
  it('pays and leaves at once', () => {
    const s = createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], createRng(1));
    s.phase = 'seat';
    delete s.opening;
    const p = s.players[0]!;
    p.seats = [[{ id: 0, group: 'Bürger', time: 1, fee: 4, left: 1 }], [], []];
    p.queue = [];
    p.hand = ['haste'];
    const next = applyAction(s, 'a', { seq: s.seq, key: 'haste/g0' }, createRng(1))!;
    expect(next.players[0]!.seats.flat()).toHaveLength(0);
    expect(next.players[0]!.coins).toBe(4);
    expect(next.event).toBe('haste');
  });
});
