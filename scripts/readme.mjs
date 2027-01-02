#!/usr/bin/env node
// Writes the game gallery in README.md (two cards per row, so it grows with every new game). Picture:
// docs/readme/games/<id>.jpg; a game without one gets the "more to come" picture. A game without a patch note is not on the live site yet and gets
// "(not released yet)"; the label goes away by itself with its first patch note. Stops if a game in the
// code has no line here, so a new game cannot be forgotten. Runs before `npm test` and from patchlog.mjs.
//
//   node scripts/readme.mjs

import { existsSync, readFileSync, writeFileSync } from 'node:fs';

/** code id -> [name in patch notes, name, players, what it is] (order = order in the README) */
const GAMES = {
  mensch: ['Mensch', 'Flutwacht', '2–6', 'Sail your boats home over a sea chart, or race along the quay of a harbour town'],
  stadtgold: ['Stadtgold', 'Stadtgold', '2–8', 'Buy streets, build, trade and auction on a 3D city'],
  farbblitz: ['Farbblitz', 'Farbblitz', '2–6', 'Shed your cards first, at a table in a living room'],
  hoppel: ['Hoppelstumpf', 'Hoppelstumpf', '2–4', 'A rabbit race up a tree stump with loose bark'],
  orakel: ['Orakel', 'Orakel', '3–6', 'Bid your tricks, at a candlelit table'],
  crocodoc: ['Schnappalarm', 'Schnappalarm', '2–6', 'Press a tooth and hope Lumo the anglerfish does not bite'],
  eialarm: ['Ei-Alarm', 'Ei-Alarm', '2–6', 'Push your corn into the nest box and do not wake Hildegard the hen'],
  seeschlacht: ['Seeschlacht', 'Seeschlacht', '2', 'Sink the enemy fleet from a command bridge at night'],
  eichhoernchen: ['Eichhörnchenalarm', 'Eichhörnchenalarm', '2–6', 'Pull branches from an oak and let as few squirrels fall as you can'],
  zinnenwacht: ['Zinnenwacht', 'Zinnenwacht', '2–4', 'Race your knights along the castle road to the gate'],
  donnerbalken: ['Donnerbalken', 'Donnerbalken', '2–4', 'Rent your outhouses to knights, kings and jesters at a castle tournament'],
  drachenhort: ['Glutruine', 'Glutruine', '2–6', 'Pull stones from a ruin without waking the dragon’s temper'],
  krone: ['Krone', 'Die zersplitterte Krone', '2–6', 'Lead six realms into battle for the shards of a broken crown'],
  wolkenkurbel: ['Wolkenkurbel', 'Wolkenkurbel', '2–6', 'Race across floating islands: balloons carry you up, storms throw you back'],
};

const file = (path) => new URL('../' + path, import.meta.url);
const read = (path) => readFileSync(file(path), 'utf8');

const ids = read('packages/shared/src/protocol.ts').match(/export type GameId =([^;]+);/)[1].match(/[a-z]+/g);
const missing = ids.filter((id) => !GAMES[id]);
if (missing.length) {
  console.error(`scripts/readme.mjs has no line for: ${missing.join(', ')}. Add it, then run it again.`);
  process.exit(1);
}

const notes = read('docs/notes/PATCHNOTES.md');
const card = (img, alt, title, text) =>
  `<td width="50%" valign="top"><img src="${img}" width="100%" alt="${alt}"><br>${title}<br><sub>${text}</sub></td>`;
const cards = Object.entries(GAMES).map(([id, [key, name, players, what]]) => {
  const out = new RegExp(`· ${key}( non olet)?:|!\\[${key}\\]\\(`).test(notes);
  const shot = `docs/readme/games/${id}.jpg`;
  return card(existsSync(file(shot)) ? shot : 'docs/readme/next.svg', name, `<b>${name}</b>${out ? '' : ' (not released yet)'} · ${players} players`, what);
});
cards.push(card('docs/readme/next.svg', 'More games are on the way', '<b>Your next favourite</b>', 'New tables open as they are built'));
const rows = [];
for (let i = 0; i < cards.length; i += 2) rows.push(`<tr>\n${cards[i]}\n${cards[i + 1] ?? '<td></td>'}\n</tr>`);
const gallery = ['<!-- games: written by scripts/readme.mjs -->', '<table>', ...rows, '</table>', '<!-- /games -->'].join('\n');

const readme = read('README.md');
const eol = readme.includes('\r\n') ? '\r\n' : '\n';
const text = readme.replace(/\r\n/g, '\n');
const found = /<!-- games[\s\S]*?<!-- \/games -->/;
if (!found.test(text)) {
  console.error('README.md has no games block');
  process.exit(1);
}
const next = text.replace(found, () => gallery).replace(/\n/g, eol);
if (next !== readme) {
  writeFileSync(file('README.md'), next);
  console.log('README.md: game gallery updated');
}
