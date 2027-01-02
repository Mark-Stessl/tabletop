import { expect, it } from 'vitest';
import sql from '../../../../supabase/friends.sql?raw';
import { TITLES } from './titles';

it('the database asks for the same as the page says', () => {
  const won = [...sql.matchAll(/\((\d+), '(\w+)', (\d+)\)/g)].map((m) => [+m[1]!, m[2], +m[3]!]);
  expect(won).toEqual(TITLES.flatMap((t, i) => (t.wins ? [[i, t.game, t.wins]] : [])));
  const sold = [...sql.matchAll(/\('title', (\d+), (\d+)\)/g)].map((m) => [+m[1]!, +m[2]!]);
  expect(sold).toEqual(TITLES.flatMap((t, i) => (t.price ? [[i, t.price]] : [])));
});
