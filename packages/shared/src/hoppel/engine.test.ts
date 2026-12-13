import { describe, expect, it } from 'vitest';
import { createRng } from '../stadtgold/rng';
import { FELL, NOTCHES, PATH_LEN, TOP, TRAP_SPACES, applyAction, botAction, createGame, hopPath, isError, makeDeck, rollForStart, viewFor, type HpCard, type State } from './engine';

const seats = [
  { id: 'a', name: 'A', color: '#f00' },
  { id: 'b', name: 'B', color: '#00f' },
];
const fresh = () => createGame(seats, createRng(1));
/** a state whose next drawn card is `card` */
const withNext = (s: State, card: HpCard): State => ({ ...s, deck: [...s.deck, card] });
const ok = (r: ReturnType<typeof applyAction>) => {
  if (isError(r)) throw new Error(r.message);
  return r;
};

describe('hoppel engine', () => {
  it('deals a full deck and starts everyone in the meadow', () => {
    const s = fresh();
    expect(s.deck).toHaveLength(makeDeck().length);
    expect(s.players.every((p) => p.rabbits.every((r) => r === 0))).toBe(true);
    expect(s.phase).toBe('draw');
  });

  it('the highest die starts, and a tie is rolled again by the tied only', () => {
    const faces = [4, 4, 2, 6, 2];
    const rng = { ...createRng(1), int: () => faces.shift()! };
    const s = createGame([...seats, { id: 'c', name: 'C', color: '#0f0' }], createRng(1));
    const { state, event } = rollForStart(s, rng);
    expect(state.startRolls).toEqual([
      [4, 4, 2],
      [6, 2, 0],
    ]);
    expect(state.current).toBe(0);
    expect(event).toMatchObject({ type: 'startRoll', first: 'a' });
  });

  it('every notch opens only trap spaces', () => {
    for (const n of NOTCHES) for (const sp of n) expect(TRAP_SPACES).toContain(sp);
  });

  it('a hop card waits for a rabbit, then moves it and passes the turn', () => {
    let s = withNext(fresh(), 'hop2');
    s = ok(applyAction(s, 'a', { type: 'draw', seq: 0 }, createRng(2))).state;
    expect(s.phase).toBe('move');
    const r = ok(applyAction(s, 'a', { type: 'move', seq: 1, rabbit: 0 }, createRng(2)));
    expect(r.state.players[0]!.rabbits[0]).toBe(2);
    expect(r.state.current).toBe(1);
    expect(r.events.find((e) => e.type === 'moved')).toMatchObject({ from: 0, to: 2, path: [1, 2] });
  });

  it('occupied spaces are hopped over and not counted', () => {
    const s = fresh();
    s.players[1]!.rabbits[0] = 1;
    s.players[0]!.rabbits[1] = 2;
    expect(hopPath(s, 0, 0, 1)).toEqual([3]);
    expect(hopPath(s, 0, 0, 2)).toEqual([3, 4]);
  });

  it('passing the top wins', () => {
    let s = withNext(fresh(), 'hop3');
    s.players[0]!.rabbits[0] = PATH_LEN - 1;
    s = ok(applyAction(s, 'a', { type: 'draw', seq: 0 }, createRng(3))).state;
    const r = ok(applyAction(s, 'a', { type: 'move', seq: 1, rabbit: 0 }, createRng(3)));
    expect(r.state.players[0]!.rabbits[0]).toBe(TOP);
    expect(r.state.phase).toBe('gameOver');
    expect(r.state.winner).toBe('a');
  });

  it('turning the acorn drops rabbits on the opened holes', () => {
    let s = withNext(fresh(), 'turn');
    const hole = NOTCHES[1]![0]!;
    s.players[1]!.rabbits[2] = hole;
    s = ok(applyAction(s, 'a', { type: 'draw', seq: 0 }, createRng(4))).state;
    // the acorn waits for the player to turn it
    expect(s.phase).toBe('turn');
    expect(s.notch).toBe(0);
    expect(applyAction(s, 'a', { type: 'move', seq: 1, rabbit: 0 }, createRng(4))).toHaveProperty('error');
    s = ok(applyAction(s, 'a', { type: 'turn', seq: 1 }, createRng(4))).state;
    expect(s.notch).toBe(1);
    expect(s.players[1]!.rabbits[2]).toBe(FELL);
    expect(s.current).toBe(1);
  });

  it('landing on an open hole falls; losing every rabbit knocks a player out and the last one wins', () => {
    let s = withNext(fresh(), 'hop1');
    s.notch = 1;
    const hole = NOTCHES[1]![0]!;
    s.players[0]!.rabbits = [hole - 1, FELL, FELL, FELL];
    s = ok(applyAction(s, 'a', { type: 'draw', seq: 0 }, createRng(5))).state;
    const r = ok(applyAction(s, 'a', { type: 'move', seq: 1, rabbit: 0 }, createRng(5)));
    expect(r.state.players[0]!.rabbits[0]).toBe(FELL);
    expect(r.state.players[0]!.out).toBe(true);
    expect(r.state.winner).toBe('b');
  });

  it('rejects stale, foreign and illegal actions', () => {
    const s = fresh();
    expect(isError(applyAction(s, 'b', { type: 'draw', seq: 0 }, createRng(1)))).toBe(true);
    expect(isError(applyAction(s, 'a', { type: 'draw', seq: 5 }, createRng(1)))).toBe(true);
    expect(isError(applyAction(s, 'a', { type: 'move', seq: 0, rabbit: 0 }, createRng(1)))).toBe(true);
  });

  it('reshuffles the discards when the deck runs out', () => {
    const s = { ...fresh(), deck: [] as HpCard[], discard: ['hop1', 'hop2'] as HpCard[] };
    const r = ok(applyAction(s, 'a', { type: 'draw', seq: 0 }, createRng(6)));
    expect(r.events[0]).toMatchObject({ type: 'reshuffled', count: 2 });
  });

  it('shuffles the used cards back as soon as the last card is played', () => {
    let s: State = { ...fresh(), deck: ['hop1'] as HpCard[], discard: ['hop2', 'turn'] as HpCard[] };
    s = ok(applyAction(s, 'a', { type: 'draw', seq: 0 }, createRng(6))).state;
    expect(s.deck).toHaveLength(0);
    const r = ok(applyAction(s, 'a', { type: 'move', seq: 1, rabbit: 0 }, createRng(6)));
    expect(r.events.find((e) => e.type === 'reshuffled')).toMatchObject({ count: 3 });
    expect(r.state.deck).toHaveLength(3);
    expect(r.state.discard).toHaveLength(0);
  });

  it('views hide the deck order', () => {
    const v = viewFor(fresh()) as unknown as Record<string, unknown>;
    expect(v.deck).toBeUndefined();
    expect(v.deckCount).toBe(makeDeck().length);
  });

  it('bots finish whole games without errors', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rng = createRng(seed);
      let s = createGame([...seats, { id: 'c', name: 'C', color: '#0f0' }, { id: 'd', name: 'D', color: '#ff0' }], rng);
      for (let i = 0; i < 2000 && s.phase !== 'gameOver'; i++) {
        const a = botAction(s)!;
        s = ok(applyAction(s, s.players[s.current]!.id, a, rng)).state;
      }
      expect(s.phase).toBe('gameOver');
    }
  });
});
