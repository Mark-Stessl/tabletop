import { describe, expect, it } from 'vitest';
import { createRng } from '../stadtgold/rng';
import { TEETH, animTime, applyAction, botAction, createGame, isError, teethUp, viewFor, type State } from './engine';

const seats = [
  { id: 'a', name: 'A', color: '#f00' },
  { id: 'b', name: 'B', color: '#00f' },
  { id: 'c', name: 'C', color: '#0f0' },
];
const rng = createRng(7);
/** a game where `a` starts and `trap` bites */
const game = (trap: number, players = seats): State => ({ ...createGame(players, rng), current: 0, trap });
const ok = (r: ReturnType<typeof applyAction>) => {
  if (isError(r)) throw new Error(r.message);
  return r;
};

describe('crocodoc engine', () => {
  it('starts with all teeth up and one of them as the trap', () => {
    const s = createGame(seats, createRng(3));
    expect(s.used).toHaveLength(TEETH);
    expect(teethUp(s)).toHaveLength(TEETH);
    expect(s.trap).toBeGreaterThanOrEqual(0);
    expect(s.trap).toBeLessThan(TEETH);
    expect(s.players.every((p) => !p.out)).toBe(true);
  });

  it('a safe tooth stays down and passes the turn on', () => {
    const r = ok(applyAction(game(5), 'a', { type: 'press', seq: 0, tooth: 2 }, rng));
    expect(r.state.used[2]).toBe(true);
    expect(r.state.current).toBe(1);
    expect(r.state.seq).toBe(1);
    expect(r.events[0]).toEqual({ type: 'pressed', player: 'a', tooth: 2, bite: false });
  });

  it('the wrong tooth bites: the player is out, the teeth come up and the next player goes on', () => {
    const r = ok(applyAction(game(5), 'a', { type: 'press', seq: 0, tooth: 5 }, createRng(1)));
    expect(r.state.players[0]).toMatchObject({ out: true, outRank: 1 });
    expect(teethUp(r.state)).toHaveLength(TEETH);
    expect(r.state.round).toBe(2);
    expect(r.state.current).toBe(1);
    expect(r.events.map((e) => e.type)).toEqual(['pressed', 'out', 'round', 'turnStarted']);
  });

  it('players who are out are skipped', () => {
    let s = game(0);
    s = ok(applyAction(s, 'a', { type: 'press', seq: 0, tooth: 0 }, createRng(1))).state; // a bitten, b next
    s = { ...s, trap: 4 };
    s = ok(applyAction(s, 'b', { type: 'press', seq: s.seq, tooth: 1 }, createRng(1))).state;
    expect(s.players[s.current]!.id).toBe('c');
    s = ok(applyAction(s, 'c', { type: 'press', seq: s.seq, tooth: 2 }, createRng(1))).state;
    expect(s.players[s.current]!.id).toBe('b');
  });

  it('the last player left wins', () => {
    let s = game(0, seats.slice(0, 2));
    const r = ok(applyAction(s, 'a', { type: 'press', seq: 0, tooth: 0 }, rng));
    expect(r.state.phase).toBe('gameOver');
    expect(r.state.winner).toBe('b');
    expect(r.events.map((e) => e.type)).toEqual(['pressed', 'out', 'won']);
    s = r.state;
    expect(isError(applyAction(s, 'b', { type: 'press', seq: s.seq, tooth: 1 }, rng))).toBe(true);
  });

  it('rejects the wrong player, stale actions, pressed and unknown teeth', () => {
    const s = game(5);
    expect(applyAction(s, 'b', { type: 'press', seq: 0, tooth: 1 }, rng)).toMatchObject({ error: 'NOT_YOUR_TURN' });
    expect(applyAction(s, 'a', { type: 'press', seq: 9, tooth: 1 }, rng)).toMatchObject({ error: 'STALE' });
    expect(applyAction(s, 'a', { type: 'press', seq: 0, tooth: TEETH }, rng)).toMatchObject({ error: 'ILLEGAL' });
    expect(applyAction(s, 'a', { type: 'press', seq: 0, tooth: 1.5 }, rng)).toMatchObject({ error: 'ILLEGAL' });
    const t = ok(applyAction(s, 'a', { type: 'press', seq: 0, tooth: 1 }, rng)).state;
    const u = { ...t, current: 0, seq: t.seq };
    expect(applyAction(u, 'a', { type: 'press', seq: u.seq, tooth: 1 }, rng)).toMatchObject({ error: 'ILLEGAL' });
  });

  it('the view does not tell which tooth bites', () => {
    expect('trap' in viewFor(game(5))).toBe(false);
  });

  it('a bot only presses teeth that are up, and a whole game with bots ends', () => {
    let s = createGame(seats, createRng(11));
    const r = createRng(12);
    for (let i = 0; i < 500 && s.phase !== 'gameOver'; i++) {
      const a = botAction(s, r)!;
      expect(s.used[a.tooth]).toBe(false);
      s = ok(applyAction(s, s.players[s.current]!.id, a, r)).state;
    }
    expect(s.phase).toBe('gameOver');
    expect(s.players.filter((p) => !p.out)).toHaveLength(1);
    expect(s.players.map((p) => p.outRank).filter(Boolean).sort()).toEqual([1, 2]);
  });

  it('a bite takes longer to show than a safe tooth', () => {
    const safe = animTime([{ type: 'pressed', player: 'a', tooth: 1, bite: false }]);
    const bite = animTime([{ type: 'pressed', player: 'a', tooth: 1, bite: true }, { type: 'round', round: 2 }]);
    expect(bite).toBeGreaterThan(safe);
  });
});

describe('the golden egg of Ei Alarm', () => {
  it('comes only now and then, only with a laid egg, and never in Schnappalarm', () => {
    const rng = createRng(7), seats = ['a', 'b'].map((id) => ({ id, name: id, color: id }));
    let laid = 0, gold = 0;
    for (let n = 0; n < 6000; n++) {
      const g = createGame(seats, rng, true), r = applyAction(g, g.players[g.current]!.id, { type: 'press', tooth: (g.trap + 1) % 24, seq: 0 }, rng);
      if (isError(r)) throw new Error(r.message);
      const e = r.events[0]!;
      if (e.type !== 'pressed') throw new Error('no press');
      if (e.gag === 4) laid++;
      if (e.gold) { gold++; expect(e.gag).toBe(4); }
    }
    expect(laid).toBeGreaterThan(800);
    expect(gold / laid).toBeGreaterThan(0.015);
    expect(gold / laid).toBeLessThan(0.08);
  });
});
