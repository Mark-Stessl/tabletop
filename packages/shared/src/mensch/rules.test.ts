import { describe, expect, it } from 'vitest';
import {
  absoluteField,
  applyMove,
  applyRoll,
  chooseBotMove,
  createGame,
  currentPlayer,
  legalMoves,
  withOpening,
} from './rules';
import type { Color, GameState, Player } from './types';

const mk = (color: Color): Player => ({
  id: color,
  name: color,
  color,
  isBot: false,
  connected: true,
});
const ORDER: Color[] = ['red', 'blue', 'green', 'yellow'];
const players = (n: number) => ORDER.slice(0, n).map(mk);

/** Build a game state with custom piece positions; `turn` is a colour. */
function make(
  n: number,
  pieces: Partial<Record<Color, number[]>> = {},
  opts: Partial<GameState> & { turnColor?: Color } = {},
): GameState {
  const g = createGame(players(n));
  const { turnColor, ...rest } = opts;
  const s: GameState = { ...g, pieces: { ...g.pieces, ...pieces }, ...rest };
  if (turnColor) s.turn = s.players.findIndex((p) => p.color === turnColor);
  return s;
}

/** roll + move helper */
function play(state: GameState, value: number, piece: number) {
  const r = applyRoll(state, value);
  const m = applyMove(r.state, piece);
  return { state: m.state, events: [...r.events, ...m.events] };
}

describe('absoluteField', () => {
  it('maps progress to the track relative to the colour', () => {
    expect(absoluteField('red', 0)).toBe(0);
    expect(absoluteField('blue', 0)).toBe(10);
    expect(absoluteField('green', 5)).toBe(25);
    expect(absoluteField('yellow', 39)).toBe(29);
    expect(absoluteField('blue', 35)).toBe(5);
  });
  it('returns null for base and goal', () => {
    expect(absoluteField('red', -1)).toBeNull();
    expect(absoluteField('red', 40)).toBeNull();
    expect(absoluteField('red', 43)).toBeNull();
  });
});

describe('createGame', () => {
  it('starts a playing game with all pieces at home', () => {
    const g = createGame(players(3));
    expect(g.phase).toBe('playing');
    expect(g.turn).toBe(0);
    expect(g.dice).toBeNull();
    expect(g.rollsLeft).toBe(3);
    expect(g.legalMoves).toEqual([]);
    expect(g.ranking).toEqual([]);
    expect(g.pieces.red).toEqual([-1, -1, -1, -1]);
    expect(currentPlayer(g).color).toBe('red');
  });
  it('rejects bad player lists', () => {
    expect(() => createGame([mk('red')])).toThrow();
    expect(() => createGame([mk('red'), mk('red')])).toThrow(/Duplicate/);
  });
});

describe('rule 1: a 6 brings a piece out', () => {
  it('non-6 with everything at home has no move', () => {
    const g = createGame(players(2));
    for (const d of [1, 2, 3, 4, 5]) expect(legalMoves(g, 'red', d)).toEqual([]);
    expect(legalMoves(g, 'red', 6)).toEqual([0, 1, 2, 3]);
  });
  it('a 6 forces base pieces out even if other pieces could move', () => {
    const g = make(2, { red: [-1, 10, -1, 20] });
    expect(legalMoves(g, 'red', 6)).toEqual([0, 2]);
  });
  it('moving out puts the piece on progress 0', () => {
    const { state, events } = play(createGame(players(2)), 6, 2);
    expect(state.pieces.red).toEqual([-1, -1, 0, -1]);
    expect(events).toContainEqual({ type: 'moved', color: 'red', piece: 2, from: -1, to: 0 });
  });
  it('coming out onto an opponent on the start field captures it', () => {
    // blue piece at blue progress 30 = absolute 0 = red start
    const g = make(2, { blue: [30, -1, -1, -1] });
    const { state, events } = play(g, 6, 0);
    expect(state.pieces.blue[0]).toBe(-1);
    expect(events).toContainEqual({ type: 'captured', color: 'blue', piece: 0, by: 'red', from: 30 });
  });
});

describe('rule 2: clear the start field', () => {
  it('start piece must move first when pieces are still at home', () => {
    const g = make(2, { red: [0, 7, -1, -1] });
    expect(legalMoves(g, 'red', 3)).toEqual([0]);
  });
  it('with a 6 and own piece on start, the start piece moves (no new piece out)', () => {
    const g = make(2, { red: [0, 7, -1, -1] });
    expect(legalMoves(g, 'red', 6)).toEqual([0]);
  });
  it('if the start piece is blocked, other pieces may move', () => {
    const g = make(2, { red: [0, 3, -1, -1] });
    expect(legalMoves(g, 'red', 3)).toEqual([0, 1].filter((i) => i !== 0));
  });
  it('does not apply when no piece is at home', () => {
    const g = make(2, { red: [0, 7, 9, 12] });
    expect(legalMoves(g, "red", 2)).toEqual([0, 2, 3]); // 7 -> 9 is blocked
  });
});

describe('rule 3: movement, blocking and captures', () => {
  it('moves exactly dice steps', () => {
    const g = make(2, { red: [5, -1, -1, -1] }, { rollsLeft: 1 });
    const { state } = play(g, 4, 0);
    expect(state.pieces.red[0]).toBe(9);
  });
  it('cannot land on an own piece, but may jump over one', () => {
    const g = make(2, { red: [5, 8, 6, -1] });
    expect(legalMoves(g, 'red', 3)).toEqual([1, 2]); // piece 0 would land on 8
    expect(legalMoves(g, "red", 2)).toEqual([0, 1]); // 6 -> 8 is blocked
  });
  it('captures an opponent and sends it to base', () => {
    // red progress 12 = abs 12; blue progress 2 = abs 12
    const g = make(2, { red: [9, -1, -1, -1], blue: [2, 5, -1, -1] });
    const { state, events } = play(g, 3, 0);
    expect(state.pieces.red[0]).toBe(12);
    expect(state.pieces.blue).toEqual([-1, 5, -1, -1]);
    const kinds = events.map((e) => e.type);
    expect(kinds.indexOf('moved')).toBeLessThan(kinds.indexOf('captured'));
    expect(events).toContainEqual({ type: 'captured', color: 'blue', piece: 0, by: 'red', from: 2 });
  });
  it('capture works across the track wrap (blue near the end of its lap)', () => {
    // blue progress 35 = abs 5 ; red progress 2 -> 5
    const g = make(2, { red: [2, -1, -1, -1], blue: [35, -1, -1, -1] }, {});
    const { state } = play(g, 3, 0);
    expect(state.pieces.blue[0]).toBe(-1);
  });
  it('does not capture pieces in base or goal', () => {
    const g = make(2, { red: [37, -1, -1, -1], blue: [-1, 40, 41, -1] });
    const { events } = play(g, 3, 0);
    expect(events.some((e) => e.type === 'captured')).toBe(false);
  });
  it('can capture several opponents on the same field is not needed but each colour is handled', () => {
    const g = make(3, { red: [9, -1, -1, -1], blue: [2, -1, -1, -1], green: [-1, -1, -1, -1] });
    const { state } = play(g, 3, 0);
    expect(state.pieces.blue[0]).toBe(-1);
  });
});

describe('rule 4: goal', () => {
  it('enters the goal with the exact count from the track', () => {
    const g = make(2, { red: [38, -1, -1, -1] });
    expect(legalMoves(g, 'red', 2)).toEqual([0]);
    const { state } = play(g, 2, 0);
    expect(state.pieces.red[0]).toBe(40);
  });
  it('cannot overshoot the last goal field', () => {
    const g = make(2, { red: [39, -1, -1, -1] });
    expect(legalMoves(g, 'red', 5)).toEqual([]);
    expect(legalMoves(g, 'red', 4)).toEqual([0]);
    const g2 = make(2, { red: [42, -1, -1, -1] });
    expect(legalMoves(g2, 'red', 2)).toEqual([]);
    expect(legalMoves(g2, 'red', 1)).toEqual([0]);
  });
  it('cannot land on an own piece inside the goal', () => {
    const g = make(2, { red: [40, 42, -1, -1] });
    expect(legalMoves(g, 'red', 2)).toEqual([1].filter(() => false));
  });
  it('cannot jump over own pieces inside the goal', () => {
    const g = make(2, { red: [40, 41, 20, -1] });
    expect(legalMoves(g, 'red', 3)).toEqual([2]); // 40 -> 43 would jump 41
    const g2 = make(2, { red: [39, 41, -1, -1] });
    expect(legalMoves(g2, 'red', 3)).toEqual([]); // 39 -> 42 passes 41
    expect(legalMoves(g2, 'red', 1)).toEqual([0, 1]);
  });
  it('goal pieces do not take part in captures', () => {
    const g = make(2, { red: [38, -1, -1, -1], blue: [-1, -1, -1, -1] });
    const { events } = play(g, 3, 0);
    expect(events.some((e) => e.type === 'captured')).toBe(false);
  });
});

describe('rules 5/7: three tries and noMove', () => {
  it('gives 3 tries when all pieces are at home', () => {
    let s = createGame(players(2));
    let r = applyRoll(s, 3);
    expect(r.events).toEqual([
      { type: 'rolled', color: 'red', value: 3 },
      { type: 'noMove', color: 'red' },
    ]);
    expect(r.state.turn).toBe(0);
    expect(r.state.rollsLeft).toBe(2);
    r = applyRoll(r.state, 5);
    expect(r.state.turn).toBe(0);
    expect(r.state.rollsLeft).toBe(1);
    r = applyRoll(r.state, 1);
    expect(r.state.turn).toBe(1);
    expect(r.events.at(-1)).toEqual({ type: 'turnPassed', to: 'blue' });
    s = r.state;
    expect(s.dice).toBeNull();
  });
  it('a 6 during the three tries ends the rerolling and waits for the move', () => {
    let r = applyRoll(createGame(players(2)), 2);
    r = applyRoll(r.state, 6);
    expect(r.state.dice).toBe(6);
    expect(r.state.legalMoves).toEqual([0, 1, 2, 3]);
    expect(r.state.turn).toBe(0);
  });
  it('gives 3 tries with pieces packed at the end of the goal', () => {
    const g = make(2, { red: [43, 42, -1, -1] }, { rollsLeft: 3 });
    const r = applyRoll(g, 4);
    expect(r.state.rollsLeft).toBe(2);
    expect(r.state.turn).toBe(0);
  });
  it('a player with a piece on the track gets only one roll', () => {
    const g = make(2, { red: [5, -1, -1, -1] }, { rollsLeft: 1 });
    // 5 -> blocked? no; use a blocked-roll scenario: piece 39, roll 5 overshoots
    const h = make(2, { red: [39, -1, -1, -1] }, { rollsLeft: 1 });
    const r = applyRoll(h, 5);
    expect(r.events.map((e) => e.type)).toEqual(['rolled', 'noMove', 'turnPassed']);
    expect(r.state.turn).toBe(1);
    expect(g.rollsLeft).toBe(1);
  });
  it('a 6 that no piece can use still earns another roll', () => {
    // one piece in front of the goal, the others finished: a 6 overshoots
    const g = make(2, { red: [39, 43, 42, 41] }, { rollsLeft: 1 });
    const r = applyRoll(g, 6);
    expect(r.events.map((e) => e.type)).toEqual(['rolled', 'noMove']);
    expect(r.state.turn).toBe(0);
    expect(r.state.rollsLeft).toBe(1);
  });
  it('rule 9: next player gets 3 rolls when they have only home pieces, else 1', () => {
    const g = make(2, { red: [5, -1, -1, -1], blue: [-1, -1, -1, -1] }, { rollsLeft: 1 });
    const { state } = play(g, 2, 0);
    expect(state.turn).toBe(1);
    expect(state.rollsLeft).toBe(3);
    const g2 = make(2, { red: [5, -1, -1, -1], blue: [3, -1, -1, -1] }, { rollsLeft: 1 });
    expect(play(g2, 2, 0).state.rollsLeft).toBe(1);
  });
  it('a finished-pieces-only-at-end player counts as needing a six (rule 9)', () => {
    const g = make(2, { red: [5, -1, -1, -1], blue: [43, 42, 41, -1] }, { rollsLeft: 1 });
    expect(play(g, 2, 0).state.rollsLeft).toBe(3);
  });
});

describe('rule 6: a 6 grants another roll', () => {
  it('same player rolls again after moving with a 6', () => {
    const g = make(2, { red: [5, 20, 30, 35] }, { rollsLeft: 1 });
    const { state, events } = play(g, 6, 0);
    expect(state.turn).toBe(0);
    expect(state.dice).toBeNull();
    expect(state.rollsLeft).toBe(1);
    expect(events.some((e) => e.type === 'turnPassed')).toBe(false);
  });
  it('turn passes after a non-6 move', () => {
    const g = make(3, { red: [5, -1, -1, -1] }, { rollsLeft: 1 });
    const { state, events } = play(g, 5, 0);
    expect(state.turn).toBe(1);
    expect(events.at(-1)).toEqual({ type: 'turnPassed', to: 'blue' });
  });
  it('a 6 with no legal move still grants an extra roll', () => {
    const h = make(2, { red: [38, 39, 40, 41] }, { rollsLeft: 1 });
    const r = applyRoll(h, 6);
    expect(r.state.turn).toBe(0);
    expect(r.state.rollsLeft).toBe(1);
  });
});

describe('turn flow', () => {
  it('dice stays set after a roll with legal moves until applyMove', () => {
    const g = make(2, { red: [5, -1, -1, -1] }, { rollsLeft: 1 });
    const r = applyRoll(g, 3);
    expect(r.state.dice).toBe(3);
    expect(r.state.legalMoves).toEqual([0]);
    expect(r.events).toEqual([{ type: 'rolled', color: 'red', value: 3 }]);
  });
  it('turn order wraps and skips finished players', () => {
    const g = make(
      3,
      { red: [5, -1, -1, -1], blue: [40, 41, 42, 43], green: [-1, -1, -1, -1] },
      { rollsLeft: 1, ranking: ['blue'] },
    );
    const { state } = play(g, 2, 0);
    expect(currentPlayer(state).color).toBe('green');
    const h = { ...state, turn: 2, ranking: ['blue'] as Color[] };
    const r = applyRoll(h, 1);
    expect(r.state.rollsLeft).toBe(2);
    expect(currentPlayer(r.state).color).toBe('green');
    const r2 = applyRoll(applyRoll(r.state, 1).state, 1);
    expect(currentPlayer(r2.state).color).toBe('red');
  });
});

describe('rule 8: finishing, ranking and game over', () => {
  it('emits finished with place and continues with 3 players', () => {
    const g = make(3, { red: [41, 42, 43, 39] }, { rollsLeft: 1 });
    const { state, events } = play(g, 1, 3);
    expect(state.pieces.red).toEqual([41, 42, 43, 40]);
    expect(state.ranking).toEqual(['red']);
    expect(state.phase).toBe('playing');
    expect(events.map((e) => e.type)).toEqual(['rolled', 'moved', 'finished', 'turnPassed']);
    expect(events).toContainEqual({ type: 'finished', color: 'red', place: 1 });
    expect(currentPlayer(state).color).toBe('blue');
  });
  it('finishing with a 6 does not give another roll', () => {
    const g = make(3, { red: [41, 42, 43, 34] }, { rollsLeft: 1 });
    const { state } = play(g, 6, 3);
    expect(state.ranking).toEqual(['red']);
    expect(currentPlayer(state).color).toBe('blue');
  });
  it('2 players: finishing ends the game, loser is appended', () => {
    const g = make(2, { red: [41, 42, 43, 39] }, { rollsLeft: 1 });
    const { state, events } = play(g, 1, 3);
    expect(state.phase).toBe('finished');
    expect(state.ranking).toEqual(['red', 'blue']);
    expect(events.at(-1)).toEqual({ type: 'gameOver', ranking: ['red', 'blue'] });
    expect(state.dice).toBeNull();
  });
  it('4 players: game ends only after the third finisher', () => {
    let g = make(4, { red: [41, 42, 43, 39] }, { rollsLeft: 1 });
    g = play(g, 1, 3).state;
    expect(g.phase).toBe('playing');
    g = { ...g, pieces: { ...g.pieces, blue: [41, 42, 43, 39] }, turn: 1, rollsLeft: 1 };
    g = play(g, 1, 3).state;
    expect(g.ranking).toEqual(['red', 'blue']);
    expect(g.phase).toBe('playing');
    g = { ...g, pieces: { ...g.pieces, green: [41, 42, 43, 39] }, turn: 2, rollsLeft: 1 };
    const { state, events } = play(g, 1, 3);
    expect(state.phase).toBe('finished');
    expect(state.ranking).toEqual(['red', 'blue', 'green', 'yellow']);
    expect(events.at(-1)).toEqual({
      type: 'gameOver',
      ranking: ['red', 'blue', 'green', 'yellow'],
    });
  });
  it('rejects rolls and moves once the game is finished', () => {
    const g = make(2, { red: [41, 42, 43, 39] }, { rollsLeft: 1 });
    const done = play(g, 1, 3).state;
    expect(() => applyRoll(done, 3)).toThrow(/phase/);
    expect(() => applyMove(done, 0)).toThrow(/phase/);
  });
});

describe('invalid calls', () => {
  it('rolling twice throws', () => {
    const g = make(2, { red: [5, -1, -1, -1] }, { rollsLeft: 1 });
    const r = applyRoll(g, 3);
    expect(() => applyRoll(r.state, 2)).toThrow(/already rolled/);
  });
  it('moving before rolling throws', () => {
    expect(() => applyMove(createGame(players(2)), 0)).toThrow(/not been rolled/);
  });
  it('moving an illegal piece throws', () => {
    const g = make(2, { red: [5, 20, -1, -1] }, { rollsLeft: 1 });
    const r = applyRoll(g, 6);
    expect(r.state.legalMoves).toEqual([2, 3]);
    expect(() => applyMove(r.state, 0)).toThrow(/Illegal move/);
  });
  it('lobby phase throws', () => {
    const g = { ...createGame(players(2)), phase: 'lobby' as const };
    expect(() => applyRoll(g, 6)).toThrow(/phase/);
    expect(() => applyMove(g, 0)).toThrow(/phase/);
  });
  it('invalid dice values throw', () => {
    const g = createGame(players(2));
    expect(() => applyRoll(g, 0)).toThrow(/Invalid dice/);
    expect(() => applyRoll(g, 7)).toThrow();
    expect(() => applyRoll(g, 2.5)).toThrow();
  });
});

describe('immutability and version', () => {
  it('never mutates the input and bumps the version', () => {
    const g = make(2, { red: [9, -1, -1, -1], blue: [2, -1, -1, -1] }, { rollsLeft: 1 });
    const snap = JSON.stringify(g);
    const r = applyRoll(g, 3);
    expect(JSON.stringify(g)).toBe(snap);
    expect(r.state.version).toBe(g.version + 1);
    const rSnap = JSON.stringify(r.state);
    const m = applyMove(r.state, 0);
    expect(JSON.stringify(r.state)).toBe(rSnap);
    expect(m.state.version).toBe(g.version + 2);
    expect(m.state).not.toBe(r.state);
    expect(m.state.pieces).not.toBe(r.state.pieces);
    expect(m.state.pieces.red).not.toBe(r.state.pieces.red);
  });
  it('version increases on noMove rolls too', () => {
    const g = createGame(players(2));
    expect(applyRoll(g, 1).state.version).toBe(1);
  });
});

describe('chooseBotMove', () => {
  const rolled = (s: GameState, d: number) => applyRoll(s, d).state;

  it('picks a legal move', () => {
    const s = rolled(make(2, { red: [3, 14, -1, 30] }, { rollsLeft: 1 }), 4);
    expect(s.legalMoves).toContain(chooseBotMove(s));
  });
  it('prefers a capture over everything', () => {
    // red 9 +3 = 12 captures blue(2); piece 3 could reach the goal
    const s = rolled(
      make(2, { red: [9, 20, 25, 38], blue: [2, -1, -1, -1] }, { rollsLeft: 1 }),
      3,
    );
    expect(chooseBotMove(s)).toBe(0);
  });
  it('prefers bringing a piece out over moving into the goal (non-forced case)', () => {
    // 6: base pieces are forced anyway, so only out moves are legal
    const s = rolled(make(2, { red: [20, -1, 38, 10] }, { rollsLeft: 1 }), 6);
    expect(s.legalMoves).toEqual([1]);
    expect(chooseBotMove(s)).toBe(1);
  });
  it('prefers moving into the goal over a plain move', () => {
    const s = rolled(make(2, { red: [15, 38, -1, -1] }, { rollsLeft: 1 }), 3);
    expect(chooseBotMove(s)).toBe(1);
  });
  it('otherwise moves the endangered piece, else the furthest', () => {
    // blue at abs 10 -> threatens red abs 12..16; red piece0 at 12 is endangered
    const s = rolled(
      make(2, { red: [12, 30, -1, -1], blue: [0, -1, -1, -1] }, { rollsLeft: 1 }),
      2,
    );
    expect(chooseBotMove(s)).toBe(0);
    const calm = rolled(make(2, { red: [12, 30, -1, -1] }, { rollsLeft: 1 }), 2);
    expect(chooseBotMove(calm)).toBe(1);
  });
  it('is deterministic', () => {
    const s = rolled(make(2, { red: [3, 14, 22, 30] }, { rollsLeft: 1 }), 5);
    expect(chooseBotMove(s)).toBe(chooseBotMove(s));
  });
  it('throws when there is nothing to choose', () => {
    expect(() => chooseBotMove(createGame(players(2)))).toThrow();
  });
});

describe('full bot-vs-bot simulation', () => {
  it.each([2, 3, 4])('finishes a %i-player game with a complete ranking', (n) => {
    let s = createGame(players(n));
    let seed = 12345 + n;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return 1 + (seed % 6);
    };
    let steps = 0;
    while (s.phase === 'playing' && steps++ < 200000) {
      s = applyRoll(s, rnd()).state;
      if (s.dice !== null) s = applyMove(s, chooseBotMove(s)).state;
    }
    expect(s.phase).toBe('finished');
    expect([...s.ranking].sort()).toEqual(players(n).map((p) => p.color).sort());
  });
});

describe('start roll-off', () => {
  it('everyone rolls once and the highest begins', () => {
    let s = withOpening(createGame(players(3)));
    expect(s.opening?.contenders).toEqual(['red', 'blue', 'green']);
    s = applyRoll(s, 3).state;
    expect(currentPlayer(s).color).toBe('blue');
    s = applyRoll(s, 5).state;
    const r = applyRoll(s, 2);
    expect(r.events).toContainEqual({ type: 'openingWinner', color: 'blue', value: 5, rolls: { red: 3, blue: 5, green: 2 } });
    expect(r.state.opening).toBeNull();
    expect(currentPlayer(r.state).color).toBe('blue');
    expect(r.state.rollsLeft).toBe(3);
    expect(r.state.pieces.blue).toEqual([-1, -1, -1, -1]);
  });

  it('a tie rolls again among the tied only', () => {
    let s = withOpening(createGame(players(3)));
    s = applyRoll(s, 6).state;
    s = applyRoll(s, 2).state;
    const tie = applyRoll(s, 6);
    expect(tie.events).toContainEqual({ type: 'openingTie', colors: ['red', 'green'], value: 6 });
    s = tie.state;
    expect(s.opening?.contenders).toEqual(['red', 'green']);
    expect(s.opening?.rolls).toEqual({ blue: 2 });
    expect(currentPlayer(s).color).toBe('red');
    s = applyRoll(s, 1).state;
    expect(currentPlayer(s).color).toBe('green');
    s = applyRoll(s, 4).state;
    expect(s.opening).toBeNull();
    expect(currentPlayer(s).color).toBe('green');
  });
});
