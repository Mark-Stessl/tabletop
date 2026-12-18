import { describe, expect, it } from 'vitest';
import { createRng } from '../stadtgold/rng';
import { CELLS, SHIP_LENGTHS, applyAction, botAction, createGame, fits, isError, randomFleet, shipCells, validFleet, viewFor, type Fleet, type State } from './engine';

const seats = [
  { id: 'a', name: 'A', color: '#f00' },
  { id: 'b', name: 'B', color: '#00f' },
];
const rng = createRng(11);
const ok = (r: ReturnType<typeof applyAction>) => {
  if (isError(r)) throw new Error(r.message);
  return r;
};
/** rows 0..4, each ship lying left to right from column 0 */
const rows: Fleet = [
  [0, 0, 0],
  [0, 1, 0],
  [0, 2, 0],
  [0, 3, 0],
  [0, 4, 0],
];
const battle = (): State => {
  let s: State = { ...createGame(seats, rng), current: 0 };
  s = ok(applyAction(s, 'a', { type: 'place', seq: s.seq, fleet: rows })).state;
  s = ok(applyAction(s, 'b', { type: 'place', seq: s.seq, fleet: rows })).state;
  return s;
};

describe('seeschlacht engine', () => {
  it('random fleets are always valid and never overlap', () => {
    for (let k = 0; k < 40; k++) expect(validFleet(randomFleet(createRng(k)))).toBe(true);
  });

  it('refuses ships off the board and overlapping ships', () => {
    expect(fits([], 0, [6, 0, 0])).toBe(false);
    expect(fits([], 0, [5, 0, 0])).toBe(true);
    expect(fits([[0, 0, 0]], 1, [0, 0, 1])).toBe(false);
    expect(validFleet([[0, 0, 0]])).toBe(false);
  });

  it('the battle starts when both fleets stand', () => {
    const s = battle();
    expect(s.phase).toBe('battle');
  });

  it('only the captain on turn may shoot, and never twice at one cell', () => {
    const s = battle();
    const wrong = applyAction(s, 'b', { type: 'fire', seq: s.seq, cell: 50 });
    expect(isError(wrong) && wrong.error).toBe('NOT_YOUR_TURN');
    const s2 = ok(applyAction(s, 'a', { type: 'fire', seq: s.seq, cell: 50 })).state;
    expect(s2.current).toBe(1);
    const s3 = ok(applyAction(s2, 'b', { type: 'fire', seq: s2.seq, cell: 99 })).state;
    const again = applyAction(s3, 'a', { type: 'fire', seq: s3.seq, cell: 50 });
    expect(isError(again) && again.error).toBe('ILLEGAL');
  });

  it('a hit shoots again, a miss passes the turn', () => {
    const s = battle();
    const hit = ok(applyAction(s, 'a', { type: 'fire', seq: s.seq, cell: 0 }));
    expect(hit.state.current).toBe(0);
    expect(hit.events[0]).toMatchObject({ type: 'shot', result: 'hit', again: true });
    const miss = ok(applyAction(hit.state, 'a', { type: 'fire', seq: hit.state.seq, cell: 99 }));
    expect(miss.state.current).toBe(1);
  });

  it('sinking the last ship ends the game and shows both fleets', () => {
    let s = battle();
    const all = rows.flatMap((p, i) => shipCells(p, i));
    let last;
    for (const cell of all) {
      last = ok(applyAction(s, 'a', { type: 'fire', seq: s.seq, cell }));
      s = last.state;
    }
    expect(s.phase).toBe('gameOver');
    expect(s.winner).toBe('a');
    expect(last!.events.map((e) => e.type)).toContain('gameOver');
    expect(viewFor(s, 'a').enemy).toHaveLength(SHIP_LENGTHS.length);
  });

  it('the view hides the enemy fleet until a ship is sunk', () => {
    const s = battle();
    expect(viewFor(s, 'a').enemy).toHaveLength(0);
    const hit = ok(applyAction(s, 'a', { type: 'fire', seq: s.seq, cell: 0 })).state;
    expect(viewFor(hit, 'a').enemy).toHaveLength(0);
    expect(JSON.stringify(viewFor(hit, 'a'))).not.toContain('"fleet"');
  });

  it('late actions are refused', () => {
    const s = battle();
    const r = applyAction(s, 'a', { type: 'fire', seq: s.seq - 1, cell: 3 });
    expect(isError(r) && r.error).toBe('STALE');
  });

  it('bots finish a game on their own, hard faster than easy', () => {
    const play = (level: 'easy' | 'medium' | 'hard', seed: number) => {
      const r = createRng(seed);
      let s: State = createGame(seats, r);
      for (let guard = 0; guard < 400 && s.phase !== 'gameOver'; guard++) {
        const id = s.phase === 'placing' ? (s.players[0]!.fleet ? 'b' : 'a') : s.players[s.current]!.id;
        const a = botAction(s, r, level, id)!;
        s = ok(applyAction(s, id, a)).state;
      }
      expect(s.phase).toBe('gameOver');
      return s.players[0]!.shots.length + s.players[1]!.shots.length;
    };
    const avg = (level: 'easy' | 'medium' | 'hard') => Array.from({ length: 12 }, (_, k) => play(level, 100 + k)).reduce((x, y) => x + y, 0) / 12;
    const easy = avg('easy');
    const hard = avg('hard');
    expect(easy).toBeLessThanOrEqual(2 * CELLS);
    expect(hard).toBeLessThan(easy);
  });
});
