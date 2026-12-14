#!/usr/bin/env node
// Writes the game table in README.md. A game without a patch note is not on the live site yet and gets
// "(not released yet)"; the label goes away by itself with its first patch note. Stops if a game in the
// code has no line here, so a new game cannot be forgotten. Runs before `npm test` and from patchlog.mjs.
//
//   node scripts/readme.mjs

import { readFileSync, writeFileSync } from 'node:fs';

/** code id -> [name in patch notes, name, players, what it is] */
const GAMES = {
  mensch: ['Mensch', 'Mensch ärgere dich nicht', '2–6', 'The classic race home, on a wooden board in an attic'],
  stadtgold: ['Stadtgold', 'Stadtgold', '2–8', 'Original property game with Taler: buy streets, build, trade and auction on a 3D city board, with a walking figure per player, animated cards and dice trays on the table'],
  farbblitz: ['Farbblitz', 'Farbblitz', '2–6', 'Original colour-matching card game (shed your cards first) at a round table in a living room'],
  hoppel: ['Hoppelstumpf', 'Hoppelstumpf', '2–4', "Original rabbit race up a tree stump whose loose bark opens when the acorn turns, in a kids' playroom"],
  orakel: ['Orakel', 'Orakel', '3–6', 'Original trick-taking card game: bid how many tricks you win each round, with illustrated cards of four peoples, Orakel and Narr cards, at a candlelit table'],
  pecunia: ['Pecunia', 'Pecunia non olet', '2–6', 'Roman latrine card game: seat your guests, collect Sesterces and get in the way of the others with action cards, in a tavern'],
};

const file = (path) => new URL('../' + path, import.meta.url);
const read = (path) => readFileSync(file(path), 'utf8');

const ids = read('packages/shared/src/protocol.ts').match(/export type GameId =([^;]+);/)[1].match(/[a-z]+/g);
const missing = ids.filter((id) => !GAMES[id]);
if (missing.length) {
  console.error(`scripts/readme.mjs has no line for: ${missing.join(', ')}. Add it, then run it again.`);
  process.exit(1);
}

const notes = read('PATCHNOTES.md');
const rows = Object.values(GAMES).map(([key, name, players, what]) => {
  const out = new RegExp(`· ${key}( non olet)?:`).test(notes);
  return `| **${name}**${out ? '' : ' (not released yet)'} | ${players} | ${what} |`;
});
const table = ['<!-- games: written by scripts/readme.mjs -->', '| Game | Players | What it is |', '|---|---|---|', ...rows, '<!-- /games -->'].join('\n');

const readme = read('README.md');
const eol = readme.includes('\r\n') ? '\r\n' : '\n';
const text = readme.replace(/\r\n/g, '\n');
const found = /<!-- games[\s\S]*?<!-- \/games -->|\| Game \|[^\n]*\n(\|[^\n]*\n)+/;
if (!found.test(text)) {
  console.error('README.md has no game table');
  process.exit(1);
}
const next = text.replace(found, (old) => (old.endsWith('\n') ? table + '\n' : table)).replace(/\n/g, eol);
if (next !== readme) {
  writeFileSync(file('README.md'), next);
  console.log('README.md: game table updated');
}
