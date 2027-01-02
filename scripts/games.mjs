// The games as the patch notes sort them: the coloured bar of each (docs/patch/<file>.svg) and the names it had before.

export const GAMES = [
  { name: 'Alle', file: 'alle', also: ['Alle Spiele', 'Alle Spiele · Profil & Münzen', 'Allgemein', 'Startseite', 'Tabletop'] },
  { name: 'Glutruine', file: 'glutruine', also: ['Drachenhort'] },
  { name: 'Ei-Alarm', file: 'eialarm' },
  { name: 'Wolkenkurbel', file: 'wolkenkurbel' },
  { name: 'Die zersplitterte Krone', file: 'krone', also: ['Krone'] },
  { name: 'Donnerbalken', file: 'donnerbalken' },
  { name: 'Eichhörnchenalarm', file: 'eichhoernchen' },
  { name: 'Zinnenwacht', file: 'zinnenwacht' },
  { name: 'Flutwacht', file: 'flutwacht' },
  { name: 'Mensch ärgere dich nicht', file: 'mensch', also: ['Mensch'] },
  { name: 'Schnappalarm', file: 'schnappalarm', also: ['Crocodoc'] },
  { name: 'Seeschlacht', file: 'seeschlacht' },
  { name: 'Orakel', file: 'orakel' },
  { name: 'Hoppelstumpf', file: 'hoppelstumpf' },
  { name: 'Farbblitz', file: 'farbblitz' },
  { name: 'Stadtgold', file: 'stadtgold' },
  { name: 'Pecunia non olet', file: 'pecunia', also: ['Pecunia'] },
];
/** the game with this name, today's or an older one; undefined if there is none */
export const gameOf = (name) => GAMES.find((g) => [g.name, ...(g.also ?? [])].some((n) => n.toLowerCase() === name.trim().toLowerCase()));
