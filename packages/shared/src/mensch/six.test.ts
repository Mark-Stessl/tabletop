import { describe, expect, it } from 'vitest';
import { absoluteField, applyMove, chooseBotMove, createGame, legalMoves } from './rules';
import { SIX_COLORS, type Color, type GameState, type Player } from './types';

const players: Player[] = SIX_COLORS.map((color) => ({ id: color, name: color, color, isBot: false, connected: true }));

function game(pieces: Partial<Record<Color, number[]>>, dice: number): GameState {
  const s = createGame(players, 6);
  return { ...s, pieces: { ...s.pieces, ...pieces }, dice, legalMoves: [0, 1, 2, 3] };
}

describe('the hexagon board for six', () => {
  it('has 60 fields, ten per colour', () => {
    expect(SIX_COLORS.map((c) => absoluteField(c, 0, 6))).toEqual([0, 10, 20, 30, 40, 50]);
    expect(absoluteField('purple', 59, 6)).toBe(49);
    expect(absoluteField('red', 60, 6)).toBeNull();
  });

  it('goes into the goal after progress 59, up to 63', () => {
    const s = game({ red: [58, -1, -1, -1] }, 5);
    expect(legalMoves(s, 'red', 5)).toEqual([0]);
    expect(legalMoves(s, 'red', 6)).not.toContain(0);
    expect(applyMove({ ...s, legalMoves: [0] }, 0).state.pieces.red[0]).toBe(63);
  });

  it('throws nobody out four fields after a start', () => {
    // blue stands on its safe field (absolute 14); red is one before it
    const s = game({ red: [13, -1, -1, -1], blue: [4, -1, -1, -1] }, 1);
    const r = applyMove(s, 0);
    expect(r.state.pieces.blue[0]).toBe(4);
    expect(r.events.some((e) => e.type === 'captured')).toBe(false);
  });

  it('lets two of my own share a safe field, but no other field', () => {
    expect(legalMoves(game({ red: [4, 2, -1, -1] }, 2), 'red', 2)).toContain(1);
    expect(legalMoves(game({ red: [5, 3, -1, -1] }, 2), 'red', 2)).not.toContain(1);
  });

  it('still throws out everywhere else', () => {
    const r = applyMove(game({ red: [14, -1, -1, -1], blue: [5, -1, -1, -1] }, 1), 0);
    expect(r.state.pieces.blue[0]).toBe(-1);
  });

  it('a bot can play it', () => {
    const s = game({ red: [13, -1, -1, -1], blue: [4, -1, -1, -1] }, 1);
    expect(chooseBotMove({ ...s, legalMoves: [0] })).toBe(0);
  });
});
