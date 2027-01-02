import { expect, it } from 'vitest';
// @ts-expect-error a plain script
import { patchDays } from '../../../scripts/patchdays.mjs';

it('everything noted on one day is one patch, sorted by game and kind', () => {
  const days = patchDays(['- `v1.2.2` · 2027-01-02 · Orakel: 🔴 **Fix** · leiser', '- `v1.2.1` · 2027-01-02 · Crocodoc: 🟢 **Neu** · Mond', '- `v1.2.0` · 2027-01-01 · Alle: 🔴 **Fix** · Orakel: Karten', '- `v1.1.9` · 2027-01-01 · Alle: 🟢 **Neu** · Esc-Menü'].join('\n\n'));
  expect(days.map((d: { date: string; v: string }) => [d.date, d.v])).toEqual([['2027-01-02', 'v1.2.2'], ['2027-01-01', 'v1.2.0']]);
  expect(days[0].games).toEqual([{ name: 'Schnappalarm', notes: [['neu', 'Mond']] }, { name: 'Orakel', notes: [['fix', 'Leiser']] }]);
  expect(days[1].games).toEqual([{ name: 'Orakel', notes: [['fix', 'Karten']] }, { name: 'Alle', notes: [['neu', 'Esc-Menü']] }]);
});
