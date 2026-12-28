import { describe, expect, it } from 'vitest';
import { SIX_COLORS } from '@tabletop/shared';
import { onHex } from './hex';
import { harborPoint, viewAzimuth } from './layout';

describe('hexagon board geometry', () => {
  it('has all its fields on the board', () => {
    for (const c of SIX_COLORS) for (let p = -1; p < 64; p++) for (let i = 0; i < 4; i++) expect(onHex(...harborPoint(c, p, i, 6))).toBe(true);
  });

  it('seats every colour in front of its own jetty', () => {
    for (const c of SIX_COLORS) {
      const [x, z] = harborPoint(c, 60, 0, 6);
      const off = Math.atan2(x, z) - viewAzimuth(c, 6);
      expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(0.12);
    }
  });
});
