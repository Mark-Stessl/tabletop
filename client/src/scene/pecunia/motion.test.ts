import { describe, expect, it } from 'vitest';
import { pecunia as P } from '@tabletop/shared';
import { createRng } from '../../../../packages/shared/src/stadtgold/rng';
import { markerProgress, flightLean, origin, payouts, positions, world, shortest, type Seat } from './motion';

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
    game.phase = 'tick';
    for (const guest of p.seats.flat()) guest.left = 1;
    const before = P.viewFor(game, p.id);
    const next = P.applyAction(game, p.id, { seq: game.seq, key: 'tick' }, rng)!;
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
  for (const phase of ['setup', 'seat'] as const) {
    it('places from the exact queue position during ' + phase, () => {
      const { game, p, rng } = fixture();
      const spots: Seat[] = [
        [-2.5, 3.16, 0],
        [1, -3, Math.PI],
        [6, 0, Math.PI / 2],
      ];
      p.queue = p.seats.flat();
      p.seats = [[], [], []];
      game.phase = phase;
      if (phase === 'seat') game.used.push(p.queue.pop()!);
      const guest = p.queue[phase === 'setup' ? 1 : 0];
      const old = positions(P.viewFor(game, p.id), spots);
      const next = P.applyAction(game, p.id, { seq: game.seq, key: phase + '/g' + guest.id + '/s2' }, rng)!;
      const after = positions(P.viewFor(next, p.id), spots);
      const seated = after.get(guest.id)!;
      expect(seated.slot).toBe(2);
      expect(origin(seated, old, 60)).toEqual({ kind: 'place', pose: old.get(guest.id) });
      expect(origin(seated, new Map(), 60)).toBeUndefined();
      if (phase === 'seat') {
        expect(next.players[0].queue).toHaveLength(5);
        for (const g of next.players[0].queue) expect(origin(after.get(g.id)!, old, 60)?.kind).toBe('deal');
      }
    });
  }
  for (const kind of ['front', 'back', 'swap'] as const)
    it('moves ' + kind + ' from the original queue, never from a deck', () => {
      const { game, p, rng } = fixture();
      game.phase = 'tick';
      p.queue = p.seats.flat();
      p.seats = [[], [], []];
      p.hand = [kind];
      const spots: Seat[] = [
        [1, 3, 0],
        [-1, -3, Math.PI],
        [6, 0, Math.PI / 2],
      ];
      const before = P.viewFor(game, p.id),
        old = positions(before, spots);
      const a = before.choices.find(
        (o) => o.card === kind && o.targets[0] === 'g' + p.queue[kind === 'front' ? 1 : 0].id,
      )!;
      const next = P.applyAction(game, p.id, { seq: game.seq, key: a.key }, rng)!;
      const after = P.viewFor(next, p.id),
        now = positions(after, spots);
      expect(after.remaining[0]).toBe(before.remaining[0]);
      expect(now.size).toBe(old.size);
      for (const id of a.targets) {
        const n = Number(id.slice(1));
        expect(origin(now.get(n)!, old, 40)).toEqual({
          kind: kind === 'swap' ? 'exchange' : 'slide',
          pose: old.get(n),
        });
      }
    });
  it('keeps every corner above the mat when the next guest advances', () => {
    for (const id of [0, 1, 2, 3])
      for (const height of [0.038, 0.235])
        for (let i = 0; i <= 40; i++) {
          const t = i / 40,
            lift = 4 * t * (1 - t),
            angle = flightLean(lift, height, id);
          const drop = 0.535 * Math.sin(angle) + 0.4 * Math.sin(angle * 0.52);
          expect(0.047 + height * lift - drop - 0.003).toBeGreaterThan(0.042);
        }
  });
  it('keeps the card bare on landing and drops each marker in order', () => {
    for (const time of [-1, 0, 0.08]) expect(markerProgress(time, 0)).toBe(0);
    for (let i = 0; i < 6; i++) {
      const time = 0.16 + i * 0.115;
      expect(markerProgress(time, i)).toBeGreaterThan(0);
      expect(markerProgress(time, i)).toBeLessThan(1);
      expect(markerProgress(time, i + 1)).toBe(0);
      expect(markerProgress(time + 0.12, i)).toBe(1);
      expect(markerProgress(Infinity, i)).toBe(1);
    }
  });
  it('turns the short way when passing the back edge of the table', () => {
    expect(shortest(Math.PI, -Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(world([2, 4, Math.PI], 1, 0.5, 2).z).toBeCloseTo(2);
  });
});
