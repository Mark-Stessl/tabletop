import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COLORS, SIX_COLORS, trackLength } from '@tabletop/shared';
import { piecePosition } from '../layout';
import { setMnHarbour } from '../mnMap';
import { heading } from '../sail';
import { trayLevel } from './plan';

describe('the harbour town', () => {
  beforeAll(() => setMnHarbour(true));
  afterAll(() => setMnHarbour(false));

  it.each([4, 6] as const)('has a place of its own for every boat of %i players', (board) => {
    const track = trackLength(board);
    const spots = (board === 6 ? SIX_COLORS : COLORS).flatMap((c, k) => [
      ...[0, 1, 2, 3].map((i) => piecePosition(c, -1, i, board)),
      ...[0, 1, 2, 3].map((g) => piecePosition(c, track + g, 0, board)),
      ...(k ? [] : Array.from({ length: track }, (_, p) => piecePosition(c, p, 0, board))),
    ]);
    spots.forEach(([x, , z], i) => {
      expect(trayLevel(x, z, board)).toBeLessThan(0.95);
      for (const [a, , b] of spots.slice(i + 1)) expect(Math.hypot(a - x, b - z)).toBeGreaterThan(0.5);
    });
  });

  it.each([4, 6] as const)('points every boat along the quay (%i players)', (board) => {
    for (let p = 0; p + 1 < trackLength(board); p++) {
      const [ax, , az] = piecePosition('red', p, 0, board);
      const [bx, , bz] = piecePosition('red', p + 1, 0, board);
      const off = Math.atan2(bz - az, bx - ax) - heading('red', p, 0, board);
      expect(Math.cos(off)).toBeGreaterThan(0.8);
    }
  });
});
