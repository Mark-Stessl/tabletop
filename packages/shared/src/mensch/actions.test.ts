import { describe, expect, it } from 'vitest';
import { actionAt } from './actions';
import { applyMove, applyRoll, chooseBotMove, createGame, legalMoves } from './rules';
import type { Color, GameState, Player } from './types';

const mk = (color: Color): Player => ({ id: color, name: color, color, isBot: false, connected: true });
const players = [mk('red'), mk('blue')];

/** a game with buoys; red is to move */
function make(pieces: Partial<Record<Color, number[]>>, opts: Partial<GameState> = {}): GameState {
  const g = createGame(players);
  return { ...g, actions: true, pieces: { ...g.pieces, ...pieces }, ...opts };
}

function play(state: GameState, value: number, piece: number) {
  const r = applyRoll(state, value);
  const m = applyMove(r.state, piece);
  return { state: m.state, events: [...r.events, ...m.events] };
}

const BASE4 = [-1, -1, -1, -1];

describe('buoys', () => {
  it('lie three to a harbour, twelve on the square chart', () => {
    const found = Array.from({ length: 40 }, (_, f) => actionAt(f)).filter(Boolean);
    expect(found).toHaveLength(12);
    expect([8, 18, 28, 38].map(actionAt)).toEqual(['gull', 'cannon', 'ring', 'tug']);
  });

  it('do nothing in a game without actions', () => {
    const { state } = play(make({ red: [8, -1, -1, -1] }, { actions: undefined }), 3, 0);
    expect(state.pieces.red[0]).toBe(11);
  });

  it('Rückenwind carries the boat three further and can throw out there', () => {
    const { state, events } = play(make({ red: [9, -1, -1, -1], blue: [4, -1, -1, -1] }), 2, 0);
    expect(state.pieces.red[0]).toBe(14);
    expect(state.pieces.blue[0]).toBe(-1); // blue progress 4 = field 14
    expect(events.filter((e) => e.type === 'moved')).toHaveLength(2);
    expect(events.find((e) => e.type === 'captured')).toMatchObject({ color: 'blue', from: 4 });
  });

  it('Rückenwind stays put when an own boat is in the way', () => {
    const { state, events } = play(make({ red: [9, 14, -1, -1] }), 2, 0);
    expect(state.pieces.red[0]).toBe(11);
    expect(events.find((e) => e.type === 'action')).toMatchObject({ action: 'wind', done: false });
  });

  it('Strömung carries ten fields, without chaining', () => {
    const { state } = play(make({ red: [12, -1, -1, -1] }), 3, 0);
    expect(state.pieces.red[0]).toBe(25);
  });

  it('Strömung never carries past the own goal entrance', () => {
    const { state } = play(make({ red: [32, -1, -1, -1] }), 3, 0);
    expect(state.pieces.red[0]).toBe(35);
  });

  it('a six on the Möwe earns two more throws, one after the other', () => {
    let { state } = play(make({ red: [2, 20, 21, 22] }), 6, 0);
    expect(state.pieces.red[0]).toBe(8);
    for (const more of [true, false]) {
      ({ state } = play(state, 1, 0));
      expect(state.players[state.turn]!.color === 'red').toBe(more);
    }
    expect(state.extra).toBeUndefined();
  });

  it('Möwe lets the same player roll again', () => {
    const { state } = play(make({ red: [5, -1, -1, -1] }), 3, 0);
    expect(state.turn).toBe(0);
    expect(state.dice).toBeNull();
    expect(state.rollsLeft).toBe(1);
  });

  it('Kanone sends the nearest opponent ahead back to the harbour', () => {
    // red lands on field 18; blue boats on fields 21 and 23
    const { state, events } = play(make({ red: [15, -1, -1, -1], blue: [11, 13, -1, -1] }), 3, 0);
    expect(state.pieces.blue).toEqual([-1, 13, -1, -1]);
    expect(events.find((e) => e.type === 'captured')).toMatchObject({ from: 11, shot: true });
  });

  it('Kanone misses when nobody is within six fields', () => {
    const { events } = play(make({ red: [15, -1, -1, -1], blue: [15, -1, -1, -1] }), 3, 0);
    expect(events.find((e) => e.type === 'action')).toMatchObject({ action: 'cannon', done: false });
  });

  it('Rettungsring blocks throwing out until the boat moves', () => {
    const ringed = play(make({ red: [25, -1, -1, -1], blue: [15, -1, -1, -1] }), 3, 0).state;
    expect(ringed.ringed).toEqual([{ color: 'red', piece: 0 }]);
    // red sits on field 28 = blue progress 18
    expect(legalMoves(ringed, 'blue', 3)).toEqual([]);
    const moved = play({ ...ringed, turn: 0 }, 2, 0).state;
    expect(moved.ringed).toEqual([]);
  });

  it('Kanone cannot hit a boat with a Rettungsring', () => {
    const state = make({ red: [15, -1, -1, -1], blue: [11, -1, -1, -1] }, { ringed: [{ color: 'blue', piece: 0 }] });
    expect(play(state, 3, 0).state.pieces.blue[0]).toBe(11);
  });

  it('Schlepper brings one more boat out', () => {
    const { state } = play(make({ red: [35, -1, -1, -1], blue: [30, -1, -1, -1] }), 3, 0);
    expect(state.pieces.red).toEqual([38, 0, -1, -1]);
    expect(state.pieces.blue[0]).toBe(-1); // it stood on red's start field
  });

  it('the bot prefers the cannon when it can hit', () => {
    const rolled = applyRoll(make({ red: [15, 20, -1, -1], blue: [11, -1, -1, -1] }), 3).state;
    expect(chooseBotMove(rolled)).toBe(0);
  });
});

describe('quick game', () => {
  it('ends with the first player who has two boats home', () => {
    const { state, events } = play(make({ red: [43, 38, -1, -1], blue: [12, -1, -1, -1] }, { quick: true }), 3, 1);
    expect(state.phase).toBe('finished');
    expect(state.ranking).toEqual(['red', 'blue']);
    expect(events.map((e) => e.type)).toContain('gameOver');
  });

  it('goes on with one boat home', () => {
    const { state } = play(make({ red: [38, 5, -1, -1], blue: BASE4 }, { quick: true }), 3, 0);
    expect(state.phase).toBe('playing');
  });
});
