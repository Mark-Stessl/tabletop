import { describe, expect, it } from 'vitest';
import { createRng } from '../stadtgold/rng';
import { applyAction, botAction, boardOf, createGame, distance, entries, freeStones, goal, isError, moves, newBoard, nodes, open, options, land, grove, type State } from './index';

const rng = () => createRng(5);
const two = () => createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);

describe('board', () => {
  it('is connected and every court is equally far from the gate', () => {
    expect(distance.size).toBe(nodes.length);
    expect(new Set(entries.map((k) => distance.get(k))).size).toBe(1);
    for (const n of nodes) expect(new Set(n.links).size).toBe(n.links.length);
    expect(grove).toBeGreaterThan(0);
  });
  it('exact rolls, passing own knights, capture and barriers', () => {
    const board = newBoard([0, 1, 2, 3]);
    const p = board.men[0]!;
    const other = board.men[5]!;
    expect([...moves(board, p, 1).keys()]).toEqual([0]);
    board.men[1]!.at = 0;
    expect(moves(board, p, 1).size).toBe(0);
    expect(moves(board, p, 2).has(1)).toBe(true);
    other.at = 1;
    land(board, p, 1);
    expect(other.at).toBe(-1);
    const k = [...board.blocks][0]!;
    p.at = nodes[k]!.links[0]!;
    expect(moves(board, p, 1).has(k)).toBe(true);
    expect([...moves(board, p, 2).values()].every((path) => !path.includes(k))).toBe(true);
    expect(land(board, p, k).relocate).toBe(true);
    expect(!open(board, k) && !open(board, 0) && !open(board, goal)).toBe(true);
    p.at = nodes[goal]!.links[0]!;
    expect(moves(board, p, 2).has(goal)).toBe(false);
    expect(land(board, p, goal).won).toBe(true);
  });
});

describe('engine', () => {
  it('seats get the houses of a table of two and the turn order is fixed', () => {
    const s = two();
    expect(s.players.map((p) => p.house)).toEqual([0, 3]);
    expect(s.men).toHaveLength(10);
    expect(s.phase).toBe('rolling');
  });

  it('only the player on turn may act and stale actions are refused', () => {
    const s = two();
    expect(isError(applyAction(s, 'b', { type: 'roll', seq: 0 }, rng()))).toBe(true);
    expect(isError(applyAction(s, 'a', { type: 'roll', seq: 9 }, rng()))).toBe(true);
    const r = applyAction(s, 'a', { type: 'roll', seq: 0 }, rng());
    expect(isError(r)).toBe(false);
  });

  it('a bot plays a whole game to the end without an illegal move', () => {
    let s: State = two();
    const r = createRng(11);
    for (let i = 0; i < 20000 && s.phase !== 'gameOver'; i++) {
      const who = s.players[s.current]!.id;
      const a = botAction(s, r);
      expect(a).not.toBeNull();
      const res = applyAction(s, who, a!, r);
      expect(isError(res)).toBe(false);
      if (!isError(res)) s = res.state;
    }
    expect(s.phase).toBe('gameOver');
    expect(s.winner).not.toBeNull();
    expect(boardOf(s).men.some((m) => m.at === goal)).toBe(true);
  });

  it('a barrier is put back on a free stone only', () => {
    let s: State = two();
    const b = boardOf(s);
    const k = [...b.blocks][0]!;
    const man = s.men.findIndex((m) => m.h === 0);
    s = { ...s, men: s.men.map((m, i) => (i === man ? { ...m, at: nodes[k]!.links[0]! } : m)), phase: 'moving', roll: 1 };
    const res = applyAction(s, 'a', { type: 'move', seq: 0, man, to: k }, rng());
    if (isError(res)) throw new Error(res.message);
    expect(res.state.phase).toBe('placing');
    const bad = applyAction(res.state, 'a', { type: 'place', seq: res.state.seq, at: goal }, rng());
    expect(isError(bad)).toBe(true);
    const at = freeStones(res.state)[0]!;
    const ok = applyAction(res.state, 'a', { type: 'place', seq: res.state.seq, at }, rng());
    if (isError(ok)) throw new Error(ok.message);
    expect(ok.state.blocks).toContain(at);
    expect(ok.state.current).toBe(1);
    expect(options({ ...ok.state, phase: 'moving', roll: 1 }).size).toBeGreaterThan(0);
  });
});

describe('the throw for the first turn', () => {
  it('lets the highest begin, and those who share it throw again', () => {
    for (let seed = 1; seed < 30; seed++) {
      const state = createGame([1, 2, 3].map((k) => ({ id: 'p' + k, name: 'p' + k })), createRng(seed));
      const rounds = state.start!, last = rounds.at(-1)!, best = Math.max(...last);
      expect(last.filter((v) => v === best)).toHaveLength(1);
      expect(state.current).toBe(last.indexOf(best));
    }
  });
});
