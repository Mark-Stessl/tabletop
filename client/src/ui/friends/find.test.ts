import { expect, it } from 'vitest';
import { playerIn } from './find';

const el = (textContent: string, parentElement: unknown = null, tagName = 'DIV') => ({ tagName, textContent, parentElement });
const players = [{ name: 'Tom' }, { name: 'Lena' }, { name: 'Tom Sommer' }];

it('finds the player whose name stands on what was clicked', () => {
  expect(playerIn(el('Lena 12'), players)?.name).toBe('Lena');
  expect(playerIn(el('', el('Tom3 Karten')), players)?.name).toBe('Tom');
  expect(playerIn(el('Tom Sommer'), players)?.name).toBe('Tom Sommer');
});
it('finds nobody where it is not clear', () => {
  expect(playerIn(el('Tom und Lena'), players)).toBeNull();
  expect(playerIn(el('Tomate'), players)).toBeNull();
  expect(playerIn(el('', el('Lena'), 'CANVAS'), players)).toBeNull();
  expect(playerIn(null, players)).toBeNull();
});
