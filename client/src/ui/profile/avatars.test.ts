import { describe, expect, it } from 'vitest';
import sql from '../../../../supabase/shop.sql?raw';
import { AVATARS, AVATAR_SETS, byRarity, PROFILE_COLORS, SHOP_SETS } from './avatars';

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
    expect(AVATARS.filter((a) => !a.price).map((a) => a.set)).toEqual([...Array(6).fill('tiere'), 'crocodoc', 'zinnenwacht', ...Array(3).fill('donnerbalken'), 'krone', 'krone', 'wolkenkurbel', 'wolkenkurbel']);
    expect(PROFILE_COLORS.flatMap((c, i) => (c.price ? [] : [i])).every((i) => i <= 11)).toBe(true);
  });
});

describe('order on the profile page', () => {
  it('runs from free to legendary in every set', () => {
    const rank = ['frei', 'gewoehnlich', 'selten', 'legendaer'];
    for (const s of AVATAR_SETS) {
      const ranks = byRarity(s.items).map((a) => rank.indexOf(a.rarity));
      expect(ranks, s.name).toEqual([...ranks].sort((a, b) => a - b));
    }
  });
});

// the database sells from its own list (supabase/shop.sql); the shop in the browser must show the same
describe('shop list', () => {
  const read = (text: string) => [...text.matchAll(/\('avatar', (\d+), (\d+)\)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const rows = read(sql.replace(/^--.*$/gm, ''));
  const priced = (set: string) => AVATARS.filter((a) => a.set === set && a.price > 0).map((a) => [a.index, a.price]);
  it('keeps the Donnerbalken rows ready but switched off', () => {
    expect(SHOP_SETS).not.toContain('donnerbalken');
    expect(read((sql.match(/^--.*$/gm) ?? []).join('\n'))).toEqual(priced('donnerbalken'));
  });
  it('sells exactly the figures of the shop sets, at the same prices', () => {
    const shown = AVATARS.filter((a) => SHOP_SETS.includes(a.set) && a.price > 0).map((a) => [a.index, a.price]);
    expect(rows).toEqual(shown);
    expect(rows.length).toBeGreaterThan(0);
  });
  it('lets the database wear the free figures: 0 to 6, the Zinnenwacht knight (61) three Donnerbalken heads, two rulers of the Krone and two pilots of Wolkenkurbel', () => {
    expect(sql).toContain('new.avatar > 6 and new.avatar not in (61, 69, 70, 71, 92, 93, 104, 105)');
    expect(AVATARS.filter((a) => !a.price).map((a) => a.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 61, 69, 70, 71, 92, 93, 104, 105]);
  });
});
