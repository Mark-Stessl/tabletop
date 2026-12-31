import { describe, expect, it } from 'vitest';
import { createRng } from '../stadtgold/rng';
import { DIGGER, FELL, HEAVY, NOTCHES, RASCAL, RUNNER, stepsOf, type Action, type Phase, PATH_LEN, TOP, TRAP_SPACES, applyAction, botAction, createGame, hopPath, isError, makeDeck, rollForStart, viewFor, canSpin, eventsFor, trapSpaces, TRAPPER, TURNER, type HpCard, type State } from './engine';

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

describe('trapper and turner', () => {
  const team = [0, 1, TRAPPER, TURNER];
  const game = (a: number[], b: number[]) => {
    const s = createGame([{ ...seats[0]!, team }, seats[1]!], createRng(1));
    s.players[0]!.rabbits = a;
    s.players[1]!.rabbits = b;
    return s;
  };
  const rng = createRng(3);

  it('sets one trap before, under or behind him, and still draws', () => {
    const s = game([0, 0, 5, 0], [0, 0, 0, 0]);
    expect(trapSpaces(s)).toEqual([4, 5, 6]);
    const r = ok(applyAction(s, 'a', { type: 'trap', seq: 0, space: 4 }, rng));
    expect(r.state).toMatchObject({ phase: 'draw', current: 0, traps: [{ owner: 'a', space: 4 }] });
    expect(trapSpaces(r.state)).toEqual([]);
    expect(isError(applyAction(s, 'a', { type: 'trap', seq: 0, space: 7 }, rng))).toBe(true);
  });

  it('needs him on the path and nobody else on the space', () => {
    expect(trapSpaces(game([0, 0, 0, 0], [0, 0, 0, 0]))).toEqual([]);
    expect(trapSpaces(game([0, 0, 5, 0], [6, 0, 0, 0]))).toEqual([4, 5]);
  });

  it('only the owner learns that there is one', () => {
    const r = ok(applyAction(game([0, 0, 5, 0], [0, 0, 0, 0]), 'a', { type: 'trap', seq: 0, space: 5 }, rng));
    expect(viewFor(r.state, 'a').traps).toHaveLength(1);
    expect(viewFor(r.state, 'a').players[0]!.used[2]).toBe(true);
    expect(viewFor(r.state, 'b').traps).toEqual([]);
    expect(viewFor(r.state, 'b').players[0]!.used[2]).toBe(false);
    expect(eventsFor(r.events, 'b')).toEqual([]);
    // once it has snapped shut everybody knows
    expect(viewFor({ ...r.state, traps: [] }, 'b').players[0]!.used[2]).toBe(true);
  });

  it('a trap never sends anybody back to the start', () => {
    const after = (space: number, own: number[]) => {
      let s = withNext({ ...game([0, 0, 12, 0], [space - 1, ...own]), current: 1, traps: [{ owner: 'a', space }] }, 'hop1');
      s = ok(applyAction(s, 'b', { type: 'draw', seq: 0 }, rng)).state;
      return ok(applyAction(s, 'b', { type: 'move', seq: 1, rabbit: 0, steps: 1 }, rng)).state.players[1]!.rabbits[0];
    };
    expect(after(2, [0, 0, 0])).toBe(1);
    expect(after(5, [2, 1, 0])).toBe(3);
    expect(after(2, [0, 0, 1])).toBe(2);
  });

  it('sends a rabbit of somebody else 3 back, once; the own team walks over it', () => {
    let s = withNext({ ...game([4, 0, 9, 0], [4, 0, 0, 0]), traps: [{ owner: 'a', space: 5 }] }, 'hop1');
    s.players[1]!.rabbits = [3, 0, 0, 0];
    s = ok(applyAction(s, 'a', { type: 'draw', seq: 0 }, rng)).state;
    s = ok(applyAction(s, 'a', { type: 'move', seq: 1, rabbit: 0, steps: 1 }, rng)).state;
    expect(s.players[0]!.rabbits[0]).toBe(5);
    expect(s.traps).toHaveLength(1);
    s.players[0]!.rabbits[0] = 8;
    s = ok(applyAction(withNext(s, 'hop2'), 'b', { type: 'draw', seq: 2 }, rng)).state;
    const r = ok(applyAction(s, 'b', { type: 'move', seq: 3, rabbit: 0 }, rng));
    expect(r.events.find((e) => e.type === 'moved')).toMatchObject({ to: 5, snap: { owner: 'a', space: 5, to: 2 } });
    expect(r.state.players[1]!.rabbits[0]).toBe(2);
    expect(r.state.traps).toEqual([]);
  });

  it('a rabbit thrown back into an open hole is out', () => {
    // notch 1 opens 6 and 17
    let s = withNext({ ...game([0, 0, 12, 0], [8, 0, 0, 0]), notch: 1, current: 1, traps: [{ owner: 'a', space: 9 }] }, 'hop1');
    s = ok(applyAction(s, 'b', { type: 'draw', seq: 0 }, rng)).state;
    const r = ok(applyAction(s, 'b', { type: 'move', seq: 1, rabbit: 0, steps: 1 }, rng));
    expect(r.state.players[1]!.rabbits[0]).toBe(FELL);
  });

  it('the rope gives him a new trap', () => {
    let s = withNext(game([0, 0, FELL, 0], [0, 0, 0, 0]), 'rope');
    s.players[0]!.used[2] = true;
    s = ok(applyAction(s, 'a', { type: 'draw', seq: 0 }, rng)).state;
    s = ok(applyAction(s, 'a', { type: 'rope', seq: 1, rabbit: 2 }, rng)).state;
    expect(s.players[0]!.used[2]).toBe(false);
  });

  it('the turner may turn on turns 3, 6, 9 and only once; it cannot be saved up', () => {
    const at = (turns: number) => {
      const s = game([0, 0, 0, 0], [0, 0, 0, 0]);
      s.players[0]!.turns = turns;
      return s;
    };
    expect([1, 2, 3, 4, 5, 6].map((n) => canSpin(at(n)))).toEqual([false, false, true, false, false, true]);
    const r = ok(applyAction(at(3), 'a', { type: 'spin', seq: 0 }, rng));
    expect(r.state).toMatchObject({ notch: 1, phase: 'draw', current: 0 });
    expect(canSpin(r.state)).toBe(false);
    const gone = at(3);
    gone.players[0]!.rabbits[3] = FELL;
    expect(canSpin(gone)).toBe(false);
  });

  it('whoever turns their own last rabbit out hands the win over', () => {
    const s = game([FELL, FELL, FELL, 6], [2, 0, 0, 0]);
    s.players[0]!.turns = 3;
    const r = ok(applyAction(s, 'a', { type: 'spin', seq: 0 }, rng));
    expect(r.state).toMatchObject({ phase: 'gameOver', winner: 'b' });
  });

  it('bots play whole games with every team', () => {
    const count = { trap: 0, spin: 0, snap: 0 };
    for (let g = 0; g < 60; g++) {
      const roll = createRng(g + 10);
      let s = createGame([0, 1, 2, 3].map((i) => ({ id: String(i), name: '', color: '', team: roll.shuffle([0, 1, 2, 3, 4, 5]).slice(0, 4) })), roll);
      for (let i = 0; s.phase !== 'gameOver'; i++) {
        if (i > 4000) throw new Error('never ends');
        const a = botAction(s)!;
        if (a.type === 'trap' || a.type === 'spin') count[a.type]++;
        const r = ok(applyAction(s, s.players[s.current]!.id, a, roll));
        count.snap += r.events.filter((e) => (e.type === 'moved' || e.type === 'pushed') && (e.snap || (e.type === 'moved' && e.shoved?.snap))).length;
        s = r.state;
      }
    }
    expect(count.trap).toBeGreaterThan(20);
    expect(count.spin).toBeGreaterThan(20);
    expect(count.snap).toBeGreaterThan(5);
  });
});
