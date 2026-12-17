import { describe, expect, it } from 'vitest';
import { AVATARS, PROFILE_COLORS } from './avatars';

// the database stores only the index: these must not move, and must stay inside its limits
describe('profile catalogue', () => {
  it('keeps the first figures where saved profiles expect them', () => {
    expect(AVATARS.slice(0, 6).map((a) => a.name)).toEqual(['Fuchs', 'Frosch', 'Eisbär', 'Hase', 'Eule', 'Katze']);
    expect(AVATARS[6]!.name).toBe('Krokodil');
  });
  it('gives away only the animals and colours the database takes', () => {
    expect(AVATARS.filter((a) => !a.price).map((a) => a.set)).toEqual([...Array(6).fill('tiere'), 'crocodoc']);
    expect(AVATARS.every((a) => a.price > 0 || a.index <= 31)).toBe(true);
    expect(PROFILE_COLORS.flatMap((c, i) => (c.price ? [] : [i])).every((i) => i <= 11)).toBe(true);
  });
});
