import { expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
// @ts-expect-error a plain script
import { patchDays } from '../../../scripts/patchdays.mjs';

it('everything noted on one day is one patch, sorted by game and kind', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'patch-')), 'P.md');
  writeFileSync(file, ['- `v1.2.2` · 2027-01-02 · Orakel: 🔴 **Fix** · leiser', '- `v1.2.1` · 2027-01-02 · Crocodoc: 🟢 **Neu** · Mond', '- `v1.2.0` · 2027-01-01 · Alle: Orakel: 🔴 **Fix** · Karten', '- `v1.1.9` · 2027-01-01 · Alle: 🟢 **Neu** · Esc-Menü'].join('\n\n'));
  const days = patchDays(pathToFileURL(file));
  expect(days.map((d: { date: string; v: string }) => [d.date, d.v])).toEqual([['2027-01-02', 'v1.2.2'], ['2027-01-01', 'v1.2.0']]);
  expect(days[0].games).toEqual([{ name: 'Schnappalarm', notes: [['neu', 'Mond']] }, { name: 'Orakel', notes: [['fix', 'Leiser']] }]);
});
