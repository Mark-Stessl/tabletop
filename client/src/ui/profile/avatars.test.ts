import { describe, expect, it } from 'vitest';
import sql from '../../../../supabase/shop.sql?raw';
import accounts from '../../../../supabase/accounts.sql?raw';
import { DICE, DICE_GAMES, GIFT } from './dice';
import { AVATARS, AVATAR_SETS, byRarity, FOR_SALE, PROFILE_COLORS } from './avatars';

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
  it('keeps the Ei-Alarm portraits on their permanent IDs', () => {
    const faces = AVATAR_SETS.find((set) => set.id === 'eialarm')!.items;
    expect(faces.map((a) => a.index)).toEqual([126, 127, 128, 129, 130, 131, 132]);
    expect(faces.every((a) => a.round)).toBe(true);
  });
  it('gives away only the animals and colours the database takes', () => {
    expect(AVATARS.filter((a) => !a.price).map((a) => a.set)).toEqual([...Array(6).fill('tiere'), 'crocodoc', 'zinnenwacht', ...Array(3).fill('donnerbalken'), 'krone', 'krone', 'wolkenkurbel', 'wolkenkurbel', 'eialarm', 'eialarm']);
    expect(PROFILE_COLORS.flatMap((c, i) => (c.price ? [] : [i]))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(sql).toContain('new.color > 7');
    expect(sql).toContain(`check (color between 0 and ${PROFILE_COLORS.length - 1})`);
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
  const rows = (kind: string) => [...sql.replace(/^--.*$/gm, '').matchAll(new RegExp(`\\('${kind}', (\\d+), (\\d+)\\)`, 'g'))].map((m) => [Number(m[1]), Number(m[2])]);
  it('sells every figure that is not free, at the same prices', () => {
    expect(rows('avatar')).toEqual(FOR_SALE.map((a) => [a.index, a.price]));
    expect(FOR_SALE.length).toBeGreaterThan(100);
  });
  it('sells every colour that is not free, at the same prices', () => {
    expect(rows('color')).toEqual(PROFILE_COLORS.flatMap((c, i) => (c.price ? [[i, c.price]] : [])));
  });
  it('sells the same dice at the same prices; only the welcome present costs nothing', () => {
    expect(rows('dice')).toEqual(DICE.flatMap((d, i) => (i ? [[i, d.price]] : [])));
    expect(rows('dice').filter(([, price]) => !price)).toEqual([[GIFT, 0]]);
    for (const g of DICE_GAMES) expect(accounts).toContain(`'${g.id}'`);
  });
  it('lets the database wear the free figures: 0 to 6, the Zinnenwacht knight (61) three Donnerbalken heads, two rulers of the Krone two pilots of Wolkenkurbel and two Ei-Alarm faces', () => {
    expect(sql).toContain('new.avatar > 6 and new.avatar not in (61, 69, 70, 71, 92, 93, 104, 105, 126, 127)');
    expect(AVATARS.filter((a) => !a.price).map((a) => a.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 61, 69, 70, 71, 92, 93, 104, 105, 126, 127]);
  });
});
