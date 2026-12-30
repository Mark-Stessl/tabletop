import { describe, expect, it } from 'vitest';
import { createRng } from '../stadtgold/rng';
import { DIGGER, FELL, HEAVY, NOTCHES, RASCAL, RUNNER, stepsOf, type Action, type Phase, PATH_LEN, TOP, TRAP_SPACES, applyAction, botAction, createGame, hopPath, isError, makeDeck, rollForStart, viewFor, type HpCard, type State } from './engine';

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
    s.players[1]!.rabbits[RASCAL] = hole;
    s = ok(applyAction(s, 'a', { type: 'draw', seq: 0 }, createRng(4))).state;
    // the acorn waits for the player to turn it
    expect(s.phase).toBe('turn');
    expect(s.notch).toBe(0);
    expect(applyAction(s, 'a', { type: 'move', seq: 1, rabbit: 0 }, createRng(4))).toHaveProperty('error');
    s = ok(applyAction(s, 'a', { type: 'turn', seq: 1 }, createRng(4))).state;
    expect(s.notch).toBe(1);
    expect(s.players[1]!.rabbits[RASCAL]).toBe(FELL);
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

  const rng = () => createRng(2);
  /** player a has just drawn `card` */
  const drawn = (card: HpCard, set?: (s: State) => void): State => {
    const s = withNext(fresh(), card);
    set?.(s);
    return ok(applyAction(s, 'a', { type: 'draw', seq: 0 }, rng())).state;
  };
  type Bare = Action extends infer A ? (A extends Action ? Omit<A, 'seq'> : never) : never;
  const act = (s: State, a: Bare) => applyAction(s, s.players[s.current]!.id, { ...a, seq: s.seq } as Action, rng());
  const [low, high] = NOTCHES[1]! as [number, number];

  it('with a 1 the runner may hop 2, the others may not', () => {
    const s = drawn('hop1');
    expect(stepsOf(s, RUNNER)).toEqual([1, 2]);
    expect(ok(act(s, { type: 'move', rabbit: RUNNER, steps: 2 })).state.players[0]!.rabbits[RUNNER]).toBe(2);
    expect(isError(act(s, { type: 'move', rabbit: RASCAL, steps: 2 }))).toBe(true);
  });

  it('heavy holds on once, then falls', () => {
    let s = drawn('turn', (x) => (x.players[1]!.rabbits[HEAVY] = low));
    const r = ok(act(s, { type: 'turn' }));
    expect(r.state.players[1]!.rabbits[HEAVY]).toBe(low);
    expect(r.events.find((e) => e.type === 'turned')).toMatchObject({ fell: [], saved: [{ how: 'held', space: low }] });
    s = { ...drawn('turn', (x) => (x.players[1]!.rabbits[HEAVY] = low)) };
    s.players[1]!.used[HEAVY] = true;
    expect(ok(act(s, { type: 'turn' })).state.players[1]!.rabbits[HEAVY]).toBe(FELL);
  });

  it('the digger comes out at the next loose space below, once', () => {
    const s = drawn('turn', (x) => (x.players[1]!.rabbits[DIGGER] = high));
    const p = ok(act(s, { type: 'turn' })).state.players[1]!;
    expect(p.rabbits[DIGGER]).toBe(Math.max(...TRAP_SPACES.filter((t) => t < high)));
    expect(p.used[DIGGER]).toBe(true);
  });

  it('the rascal lands on others and shoves them down', () => {
    const s = drawn('hop1', (x) => {
      x.players[0]!.rabbits[RASCAL] = 4;
      x.players[1]!.rabbits[RASCAL] = 5;
    });
    const r = ok(act(s, { type: 'move', rabbit: RASCAL }));
    expect(r.state.players[0]!.rabbits[RASCAL]).toBe(5);
    expect(r.state.players[1]!.rabbits[RASCAL]).toBe(4);
  });

  it('carrot: any of 1 to 3; pair: two different rabbits', () => {
    expect(ok(act(drawn('carrot'), { type: 'move', rabbit: 1, steps: 3 })).state.players[0]!.rabbits[1]).toBe(3);
    const one = ok(act(drawn('pair'), { type: 'move', rabbit: 1 })).state;
    expect([one.phase, one.current]).toEqual(['move', 0]);
    expect(isError(act(one, { type: 'move', rabbit: 1 }))).toBe(true);
    const two = ok(act(one, { type: 'move', rabbit: 2 })).state;
    expect(two.players[0]!.rabbits).toEqual([0, 1, 2, 0]);
    expect(two.current).toBe(1);
  });

  it('back turns the acorn the other way', () => {
    const s = drawn('rewind', (x) => (x.notch = 2));
    expect(ok(act(s, { type: 'turn' })).state.notch).toBe(1);
  });

  it('a plank holds two turns and breaks at the third', () => {
    let s = drawn('plank', (x) => (x.players[0]!.rabbits[RASCAL] = low));
    s = ok(act(s, { type: 'plank', space: low })).state;
    for (const [i, open] of [1, 1, 1].entries()) {
      // always onto the notch that opens this hole
      s = { ...s, notch: open - 1, phase: 'turn' as Phase, card: 'turn' };
      s = ok(act(s, { type: 'turn' })).state;
      expect(s.players[0]!.rabbits[RASCAL]).toBe(i < 2 ? low : FELL);
    }
    expect(s.planks).toHaveLength(0);
  });

  it('push: one space, into an open hole too, but nobody else onto the acorn', () => {
    const s = drawn('push', (x) => {
      x.notch = 1;
      x.players[1]!.rabbits = [low + 1, 0, 0, PATH_LEN];
    });
    expect(s.phase).toBe('push');
    expect(isError(act(s, { type: 'push', player: 'b', rabbit: 3, dir: 1 }))).toBe(true);
    expect(ok(act(s, { type: 'push', player: 'b', rabbit: 0, dir: -1 })).state.players[1]!.rabbits[0]).toBe(FELL);
  });

  it('rope brings a fallen rabbit back; push and rope without a target are a hop', () => {
    const s = drawn('rope', (x) => (x.players[0]!.rabbits[2] = FELL));
    expect(ok(act(s, { type: 'rope', rabbit: 2 })).state.players[0]!.rabbits[2]).toBe(0);
    for (const card of ['rope', 'push'] as const) {
      const t = drawn(card);
      expect(t.phase).toBe('move');
      expect(ok(act(t, { type: 'move', rabbit: 3 })).state.players[0]!.rabbits[3]).toBe(1);
    }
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
