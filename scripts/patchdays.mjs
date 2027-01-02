// The patch notes by day: everything that was noted on one day is one patch, by game. Nobody has to bundle anything by
// hand: the site (client/src/ui/home/News.tsx, through vite.config.ts) and docs (pages.mjs) both read it from here.

import { readFileSync } from 'node:fs';
import { GAMES, gameOf } from './games.mjs';

const KINDS = { Neu: 'neu', Überarbeitung: 'besser', Fix: 'fix' };
const ORDER = ['neu', 'besser', 'fix'];
const plain = (s) => s.replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
/** names a game had before, as the site says them today */
const today = (s) => s.replace(/Mensch ärgere dich nicht/g, 'Flutwacht').replace(/Crocodoc/g, 'Schnappalarm').replace(/Drachenhort/g, 'Glutruine');
const big = (s) => s && s[0].toUpperCase() + s.slice(1);

/** @returns {{ date: string, v: string, title?: string, games: { name: string, notes: [kind: string, text: string][] }[] }[]} newest first */
export function patchDays(text = readFileSync(new URL('../docs/notes/PATCHNOTES.md', import.meta.url), 'utf8')) {
  const days = new Map();
  let open = null;
  const add = (at, game, kind, text) => {
    // "Alle: Seeschlacht zeigt …" is about one game after all
    const start = game === 'Alle' && GAMES.slice(1).find((g) => text.startsWith(g.name) && /^(?::| (?!und ))/.test(text.slice(g.name.length)));
    const name = today(start ? start.name : game);
    // this game is gone
    if (name.startsWith('Pecunia')) return;
    const notes = at.games.get(name) ?? at.games.set(name, []).get(name);
    const said = big(today(plain(start ? text.replace(`${start.name}: `, '') : text)));
    if (said && !notes.some((n) => n[1] === said)) notes.push([kind, said]);
  };
  const dayOf = (date, v) => days.get(date) ?? days.set(date, { date, v, games: new Map() }).get(date);
  for (const line of text.split(/\r?\n/)) {
    const small = line.match(/^- `(v[\d.]+)` · ([\d-]+) · (?:([^:*🔴🟢🟡]+): )?(?:[🔴🟢🟡] )?\*\*([^*]+)\*\* · (.*)$/u);
    if (small) {
      open = null;
      add(dayOf(small[2], small[1]), gameOf(small[3] ?? 'Alle')?.name ?? 'Alle', KINDS[small[4]] ?? 'neu', small[5]);
      continue;
    }
    const head = line.match(/^#{1,2} (?:🚀 )?`(v[\d.]+)` · ([\d-]+) · (.*)$/u);
    if (head) {
      const day = dayOf(head[2], head[1]), [game, ...title] = head[3].split(': ');
      // a bundle repeats the small notes below it, a big patch (x.y.0) has notes of its own
      open = /\.0$/.test(head[1]) ? { day, game: gameOf(game)?.name ?? 'Alle' } : null;
      if (open && title.length) day.title ??= today(title.join(': '));
      continue;
    }
    if (!open) continue;
    const bar = line.match(/^(?:### |!\[)([^\]]+?)(?:\]\(.*\))?$/);
    if (bar && gameOf(bar[1])) open.game = gameOf(bar[1]).name;
    const own = line.match(/^- (?:[🔴🟢🟡] )?\*\*([^*]+)\*\* · (?:\*\*)?(?:\[([^\]]+)\] )?(.*)$/u);
    if (own && KINDS[own[1]]) add(open.day, gameOf(own[2] ?? '')?.name ?? open.game, KINDS[own[1]], own[3]);
  }
  const rank = (n) => GAMES.findIndex((g) => g.name === n);
  return [...days.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((d) => ({
      ...d,
      // whatever got the most new things comes first, what concerns all games last
      games: [...d.games].map(([name, notes]) => ({ name, notes: notes.sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])) })).sort((a, b) => (a.name === 'Alle') - (b.name === 'Alle') || b.notes.filter((n) => n[0] === 'neu').length - a.notes.filter((n) => n[0] === 'neu').length || rank(a.name) - rank(b.name)),
    }))
    .filter((d) => d.games.length);
}
