import { describe, expect, it } from 'vitest';
import sql from '../../../../supabase/shop.sql?raw';
import { AVATARS, AVATAR_SETS, PROFILE_COLORS, SHOP_SETS } from './avatars';

// the database stores only the index: these must not move, and must stay inside its limits
describe('profile catalogue', () => {
  it('keeps the first figures where saved profiles expect them', () => {
    expect(AVATARS.slice(0, 6).map((a) => a.name)).toEqual(['Fuchs', 'Frosch', 'Eisbär', 'Hase', 'Eule', 'Katze']);
    expect(AVATARS[6]!.name).toBe('Lumo');
    // Hai and Dino are gone, but everything behind them keeps its number
    expect(AVATARS[9]!.name).toBe('Glimm');
    expect(AVATARS[11]!.name).toBe('Kegel');
    expect(AVATAR_SETS.flatMap((s) => s.items).every((a) => a.name)).toBe(true);
  });
  it('gives away only the animals and colours the database takes', () => {
    expect(AVATARS.filter((a) => !a.price).map((a) => a.set)).toEqual([...Array(6).fill('tiere'), 'crocodoc', 'zinnenwacht']);
    expect(PROFILE_COLORS.flatMap((c, i) => (c.price ? [] : [i])).every((i) => i <= 11)).toBe(true);
  });
});

// the database sells from its own list (supabase/shop.sql); the shop in the browser must show the same
describe('shop list', () => {
  const rows = [...sql.matchAll(/\('avatar', (\d+), (\d+)\)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  it('sells exactly the figures of the shop sets, at the same prices', () => {
    const shown = AVATARS.filter((a) => SHOP_SETS.includes(a.set) && a.price > 0).map((a) => [a.index, a.price]);
    expect(rows).toEqual(shown);
    expect(rows.length).toBeGreaterThan(0);
  });
  it('lets the database wear the free figures: only 0 to 6 and the Zinnenwacht knight (61) are free', () => {
    expect(sql).toContain('new.avatar > 6 and new.avatar <> 61');
    expect(AVATARS.filter((a) => !a.price).map((a) => a.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 61]);
  });
});
