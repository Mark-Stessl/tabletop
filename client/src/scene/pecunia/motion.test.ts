import { describe, expect, it } from 'vitest';
import { pecunia as P } from '@tabletop/shared';
import { createRng } from '../../../../packages/shared/src/stadtgold/rng';
import { payouts, positions, world, shortest, type Seat } from './motion';

function fixture() {
  const rng = createRng(5);
  const game = P.createGame(
    ['a', 'b', 'c'].map((id) => ({ id, name: id })),
    rng,
  );
  game.current = 0;
  const p = game.players[0];
  p.seats = [[p.queue[0]], [], [p.queue[1]]];
  p.queue = [];
  for (const g of p.seats.flat()) {
    g.left = 0;
    g.fee = 1;
  }
  game.phase = 'pay';
  return { game, p, rng };
}

describe('Pecunia table transitions', () => {
  it('starts coins at both paying seats, counts tips and ignores other players', () => {
    const { game, p, rng } = fixture();
    p.tips = 1;
    const before = P.viewFor(game, p.id);
    const next = P.applyAction(game, p.id, { seq: game.seq, key: 'pay' }, rng)!;
    const after = P.viewFor(next, p.id);
    expect(payouts(before, after, 0)).toEqual([-1.1, 1.1, -1.1]);
    expect(payouts(before, after, 1)).toEqual([]);
    expect(payouts(undefined, after, 0)).toEqual([]);
    expect(payouts(after, after, 0)).toEqual([]);
  });
  it('keeps the identity of a guest as it moves between opposite queues', () => {
    const { game } = fixture(),
      spots: Seat[] = [
        [1, 3, 0],
        [-1, -3, Math.PI],
        [6, 0, Math.PI / 2],
      ];
    const guest = game.players[1].queue[0];
    const old = positions(P.viewFor(game, 'a'), spots);
    game.players[2].queue.push(game.players[1].queue.shift()!);
    const next = positions(P.viewFor(game, 'a'), spots);
    expect(old.get(guest.id)?.owner).toBe(1);
    expect(next.get(guest.id)?.owner).toBe(2);
    expect(next.get(guest.id)?.x).toBeCloseTo(6.89);
    expect(next.size).toBe(old.size);
  });
  it('turns the short way when passing the back edge of the table', () => {
    expect(shortest(Math.PI, -Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(world([2, 4, Math.PI], 1, 0.5, 2).z).toBeCloseTo(2);
  });
});
