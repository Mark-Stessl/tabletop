import { describe, it, expect } from 'vitest';
import { createGame, viewFor, applyAction, botAction, tricks, type Trick } from './index';
import { createRng } from '../stadtgold/rng';
const setup = (n = 2, seed = 1) => {
  const rng = createRng(seed);
  const game = createGame(
    Array.from({ length: n }, (_, i) => ({ id: String(i), name: 'P' + i })),
    rng,
  );
  const p = game.players[game.current],
    q = game.players[(game.current + 1) % n];
  return { rng, game, p, q };
};
describe('Pecunia', () => {
  it('deals, hides private cards and rejects forged or repeated moves', () => {
    const { game, p, q, rng } = setup();
    expect(p.seats.map((a) => a.length)).toEqual([1, 0, 1]);
    expect(game.deck.length).toBe(36);
    expect(viewFor(game, q.id).choices).toEqual([]);
    expect(viewFor(game, p.id).players[0]).not.toHaveProperty('hand');
    const a = { seq: 1, key: 'tick' };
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
    const after = applyAction(game, p.id, { seq: 1, key: c.key }, rng)!.players[game.current];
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
    const out = applyAction(game, p.id, { seq: 1, key: 'pay' }, rng)!;
    expect(out.players[game.current].coins).toBe(7);
    expect(out.players[game.current].seats).toEqual([[], [], []]);
  });
  it.each(Object.keys(tricks) as Trick[])('can play %s before the first tick', (k) => {
    const { game, p, rng } = setup();
    p.hand = [k];
    p.coins = 1;
    const c = viewFor(game, p.id).choices.find((a) => a.card === k)!;
    const next = applyAction(game, p.id, { key: c.key, seq: 1 }, rng)!;
    expect(next.discard.at(-1)).toBe(k);
    expect(next.phase).toBe('tick');
  });
  it.each([2, 3, 4, 5, 6])(
    'finishes 20 seeded games with %i players',
    (n) => {
      const wins = Array(n).fill(0);
      let turns = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const { game, rng } = setup(n, seed * 193);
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
