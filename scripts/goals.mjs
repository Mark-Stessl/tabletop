#!/usr/bin/env node
// Lists the open goals in docs/notes/GOALS.md that a change to one game could have finished: that game's own goals
// and those that name no game. patchlog.mjs runs it after every patch note, so no finished goal stays open.
//
//   node scripts/goals.mjs <Flutwacht|Stadtgold|Farbblitz|Hoppelstumpf|Orakel|Donnerbalken|Schnappalarm|Seeschlacht|Eichhörnchenalarm|Zinnenwacht|Alle>

import { readFileSync } from 'node:fs';

const GAMES = ['Flutwacht', 'Stadtgold', 'Farbblitz', 'Hoppelstumpf', 'Orakel', 'Donnerbalken', 'Schnappalarm', 'Seeschlacht', 'Eichhörnchenalarm', 'Zinnenwacht', 'Glutruine', 'Krone', 'Wolkenkurbel', 'Ei-Alarm'];
// patch notes still file Flutwacht under its old name too
const game = process.argv[2] === 'Mensch' ? 'Flutwacht' : (process.argv[2] ?? 'Alle');

const text = readFileSync(new URL('../docs/notes/GOALS.md', import.meta.url), 'utf8').split(/^## New game ideas/m)[0];
const open = text.split(/\r?\n/).filter((line) => {
  if (!/^\s*- \[ \]/.test(line)) return false;
  const named = GAMES.filter((g) => line.includes(g));
  return game === 'Alle' || !named.length || named.includes(game);
});

if (open.length) console.log(`\nOpen goals: did this change finish one? If so, move it from docs/notes/GOALS.md to docs/notes/DONE.md.\n${open.join('\n')}`);
