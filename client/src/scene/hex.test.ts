import { describe, expect, it } from 'vitest';
import { HEX_PRINT_R, HEX_TRACK, hexBase, hexGoal, onHex, type Point } from './hex';
import { FIELD_RADIUS, makeHexTextures } from './textures';
import { viewAzimuth } from './layout';

const fields: Point[] = [...HEX_TRACK, ...[0, 1, 2, 3, 4, 5].flatMap((i) => [...hexGoal(i), ...hexBase(i)])];
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('hexagon board geometry', () => {
  it('has 108 fields that do not overlap and lie on the board', () => {
    expect(fields).toHaveLength(60 + 6 * 8);
    for (let i = 0; i < fields.length; i++)
      for (let j = i + 1; j < fields.length; j++) expect(gap(fields[i]!, fields[j]!)).toBeGreaterThan(2 * FIELD_RADIUS);
    for (const [x, z] of fields) expect(onHex(x, z, HEX_PRINT_R - FIELD_RADIUS)).toBe(true);
  });

  it('steps one field at a time round the track', () => {
    HEX_TRACK.forEach((p, i) => expect(gap(p, HEX_TRACK[(i + 1) % 60]!)).toBeLessThan(1.45));
  });

  it('seats every colour at the end of its own arm', () => {
    ['red', 'blue', 'orange', 'green', 'yellow', 'purple'].forEach((color, i) => {
      const az = viewAzimuth(color as 'red', 6);
      const [x, z] = hexGoal(i)[0]!;
      const len = Math.hypot(x, z);
      expect(Math.sin(az)).toBeCloseTo(x / len);
      expect(Math.cos(az)).toBeCloseTo(z / len);
    });
  });

  it('paints its texture', () => {
    // a canvas context that accepts every call
    const stub: unknown = new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : stub), apply: () => stub, set: () => true });
    const g = globalThis as { document?: unknown };
    const before = g.document;
    g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => stub }) };
    expect(() => makeHexTextures(256)).not.toThrow();
    g.document = before;
  });
});
