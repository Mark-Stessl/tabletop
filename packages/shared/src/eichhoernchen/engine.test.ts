import { describe, expect, it } from 'vitest';
import { createRng } from '../stadtgold/rng';
import { applyAction, botAction, choices, createGame, isError, layout, legalRods, type Action, type State } from './engine';

const players = [
  { id: 'a', name: 'A', color: '#1' },
  { id: 'b', name: 'B', color: '#2' },
];

function go(s: State, id: string, a: Action, host = false, rng = createRng(1)) {
  const r = applyAction(s, id, a, rng, host);
  if (isError(r)) throw new Error(r.message);
  return r.state;
}

describe('layout', () => {
  it('is the same for the same seed and has one squirrel per branch', () => {
    const a = layout(2, 42);
    expect(layout(2, 42)).toEqual(a);
    expect(layout(2, 43)).not.toEqual(a);
    expect(a.rods).toHaveLength(30);
    expect(a.pets).toHaveLength(30);
    expect(layout(4, 42).rods).toHaveLength(42);
    expect(layout(6, 42).rods).toHaveLength(54);
  });
  it('has two branches of each colour on every level', () => {
    const { rods, levels } = layout(3, 5);
    for (let l = 0; l < levels; l++) for (const c of [0, 1, 2]) expect(rods.filter((r) => r.level === l && r.color === c)).toHaveLength(2);
  });
});

describe('turns', () => {
  it('waits for the host table, then rolls and pulls', () => {
    let s = createGame(players, createRng(9));
    expect(s.phase).toBe('filling');
    expect(applyAction(s, 'a', { type: 'roll', seq: s.seq }, createRng(1), false)).toHaveProperty('error');
    expect(applyAction(s, 'a', { type: 'ready', seq: s.seq }, createRng(1), false)).toHaveProperty('error');
    s = go(s, 'a', { type: 'ready', seq: s.seq }, true);
    expect(s.phase).toBe('rolling');
    s = go(s, 'a', { type: 'roll', seq: s.seq });
    expect(s.phase).toBe('pulling');
    const opts = legalRods(s);
    expect(opts.length).toBeGreaterThan(0);
    const top = Math.max(...opts.map((i) => layout(2, s.seed).rods[i]!.level));
    expect(top).toBe(layout(2, s.seed).levels - 1);
    s = go(s, 'a', { type: 'take', seq: s.seq, rod: opts[0]!, sign: 1 });
    expect(s.phase).toBe('moving');
    expect(s.live[opts[0]!]).toBe(false);
    expect(s.moves).toEqual([{ rod: opts[0], sign: 1, by: 0 }]);
    s = go(s, 'a', { type: 'done', seq: s.seq, scored: 3 }, true);
    expect(s.points).toEqual([3, 0]);
    expect(s.current).toBe(1);
    expect(s.phase).toBe('rolling');
  });

  it('rejects the wrong player, a stale seq, a wrong branch and a report from a guest', () => {
    let s = go(createGame(players, createRng(9)), 'a', { type: 'ready', seq: 0 }, true);
    expect(applyAction(s, 'b', { type: 'roll', seq: s.seq }, createRng(1), false)).toMatchObject({ error: 'NOT_YOUR_TURN' });
    expect(applyAction(s, 'a', { type: 'roll', seq: s.seq - 1 }, createRng(1), false)).toMatchObject({ error: 'STALE' });
    s = go(s, 'a', { type: 'roll', seq: s.seq });
    const bad = s.live.findIndex((_, i) => !legalRods(s).includes(i));
    expect(applyAction(s, 'a', { type: 'take', seq: s.seq, rod: bad, sign: 1 }, createRng(1), false)).toMatchObject({ error: 'ILLEGAL_MOVE' });
    s = go(s, 'a', { type: 'take', seq: s.seq, rod: legalRods(s)[0]!, sign: -1 });
    expect(applyAction(s, 'a', { type: 'done', seq: s.seq, scored: 1 }, createRng(1), false)).toMatchObject({ error: 'ILLEGAL_MOVE' });
  });

  it('skips a player whose colour is gone', () => {
    let s = go(createGame(players, createRng(9)), 'a', { type: 'ready', seq: 0 }, true);
    s = { ...s, live: s.live.map(() => false) };
    const r = applyAction(s, 'a', { type: 'roll', seq: s.seq }, createRng(1), false);
    if (isError(r)) throw new Error(r.message);
    expect(r.events[0]).toMatchObject({ type: 'rolled', skipped: true });
    expect(r.state.current).toBe(1);
    expect(r.state.phase).toBe('rolling');
  });

  it('ends when all squirrels are down: fewest wins, reports are capped', () => {
    let s = go(createGame(players, createRng(9)), 'a', { type: 'ready', seq: 0 }, true);
    s = { ...s, points: [10, 15], phase: 'moving' };
    s = go(s, 'a', { type: 'done', seq: s.seq, scored: 999 }, true);
    expect(s.phase).toBe('gameOver');
    expect(s.points).toEqual([15, 15]);
    expect(s.winners).toEqual(['a', 'b']);
  });

  it('ends early once nobody can catch the leader, not before', () => {
    let s = go(createGame(players, createRng(9)), 'a', { type: 'ready', seq: 0 }, true);
    // 30 squirrels: with 6 and 17 down the leader could still reach 13 and stays ahead
    s = { ...s, points: [6, 17], phase: 'moving', current: 0 };
    s = go(s, 'a', { type: 'done', seq: s.seq, scored: 0 }, true);
    expect(s.phase).toBe('gameOver');
    expect(s.winners).toEqual(['a']);
    // 6 and 12 down, 12 still up: the leader could end on 18, behind the other one, so it goes on
    let t = go(createGame(players, createRng(9)), 'a', { type: 'ready', seq: 0 }, true);
    t = { ...t, points: [6, 12], phase: 'moving', current: 0 };
    t = go(t, 'a', { type: 'done', seq: t.seq, scored: 0 }, true);
    expect(t.phase).toBe('rolling');
  });

  it('bots roll first, then pull a legal branch', () => {
    let s = go(createGame(players, createRng(9)), 'a', { type: 'ready', seq: 0 }, true);
    const rng = createRng(3);
    expect(botAction(s, rng)).toEqual({ type: 'roll', seq: s.seq });
    s = go(s, 'a', { type: 'roll', seq: s.seq });
    const a = botAction(s, rng)!;
    expect(a.type).toBe('take');
    expect(legalRods(s)).toContain((a as { rod: number }).rod);
    expect(choices(layout(2, s.seed).rods, s.live, 0).length).toBeGreaterThan(0);
  });
});
