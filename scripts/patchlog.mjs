#!/usr/bin/env node
// Adds an entry to docs/notes/PATCHNOTES.md (newest first) and rebuilds the pages (pages.mjs). One per pushed patch.
//
//   node scripts/patchlog.mjs small <game> "fix: What changed in one line"
//   node scripts/patchlog.mjs big <game> "Title" "neu: Change one" "fix: Change two" "redesign: Change three" ...
//
// Every line starts with its type: fix (a bug fix), neu / new (something new) or redesign /
// überarbeitet (an overhaul of something that was there); it is written as 🔴 **Fix**, 🟢 **Neu** or
// 🟡 **Überarbeitung**.
// <game>: Stadtgold, Mensch, Farbblitz, Hoppelstumpf, Orakel, Donnerbalken or Alle. Small patches become one line under
// today's date. The version number counts up by itself: a big patch raises the minor number
// (1.4 -> 1.5), a small one the patch (1.4.2 -> 1.4.3).
//
// A titled patch looks like a game studio's patch notes and has to stand out: a huge heading with 🚀,
// the intro as a quote, "Patch-Details", then areas (📦 Inhalt, 🎮 Steuerung, 🎲 Spielablauf,
// 🪟 Oberfläche, 🎨 Grafik & Kamera, 🔧 Sonstiges) with bullets, and a line under the patch.
// Every bullet keeps its type and names the game in brackets; details go indented under it.
// "## Alle" (everything that concerns all games) always comes first, wherever it was given.
// An item "## Farbblitz" starts a game (its coloured bar, see games.mjs), "# Steuerung" an
// area. A patch covering several games is sorted by game first, so the bullets need no [Game] tag.
//
// Bundles: once 30 small lines have piled up (60 at most), merge them by hand into one titled patch in
// that layout, dated on its last day. The small lines are never deleted: they stay right below the bundle and
// are listed on its page. A bundle is not a big release: it takes the next patch number (1.54.1, not 1.55.0).

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { gameOf } from './games.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'notes', 'PATCHNOTES.md');
const HEAD = '# Patch notes\n';
const TYPES = { fix: 'Fix', neu: 'Neu', new: 'Neu', redesign: 'Überarbeitung', überarbeitet: 'Überarbeitung', overhaul: 'Überarbeitung' };

const [kind, game, title, ...items] = process.argv.slice(2);
if (!['small', 'big'].includes(kind) || !game || !title || (kind === 'small' && items.length) || (kind === 'big' && !items.length)) {
  console.error('usage: patchlog.mjs small <game> "fix: text"  |  patchlog.mjs big <game> "Title" "neu: change" "fix: change" ...');
  process.exit(1);
}

/** "fix: text" -> "**Fix** · text"; a line without a known type stops the script */
function tag(line) {
  const m = line.match(/^\s*([^:\s]+)\s*:\s*([\s\S]+)$/);
  const t = m && TYPES[m[1].toLowerCase()];
  if (!t) {
    console.error(`every line needs its type in front ("fix: …", "neu: …" or "redesign: …"), got: ${line}`);
    process.exit(1);
  }
  return `${{ Fix: '🔴', Neu: '🟢', Überarbeitung: '🟡' }[t]} **${t}** · ${m[2].trim()}`;
}
const unknown = (name) => {
  console.error(`no bar for "${name}": add the game to scripts/games.mjs and its picture to docs/patch/`);
  process.exit(1);
};
const bar = (line) => line.match(/^##\s*(.+)$/)?.[1];
const area = (line) => line.match(/^#(?!#)\s*(.+)$/)?.[1];
// cut in front of every game, then the block for all games goes to the top (the sort keeps the rest)
const games = items.reduce((g, i) => (bar(i) || !g.length ? [...g, [i]] : [...g.slice(0, -1), [...g.at(-1), i]]), []);
const forAll = (g) => (bar(g[0]) === 'Alle' ? 0 : 1);
const sorted = games.sort((x, y) => forAll(x) - forAll(y)).flat();
const lines = kind === 'big' ? sorted.map((i) => (bar(i) ? `\n---\n\n![${bar(i)}](docs/patch/${gameOf(bar(i))?.file ?? unknown(bar(i))}.svg)\n` : area(i) ? `\n### ${area(i)}\n` : `- ${tag(i)}`)) : [tag(title)];

const old = existsSync(FILE) ? readFileSync(FILE, 'utf8') : HEAD;
// 60 small lines in a row is the limit: the next one is only written after they are merged into a bundle
const loose = (text) => text.split(/^#{1,2} 🚀 /mu)[0].match(/^- `v/gm)?.length ?? 0;
const piled = loose(old);
if (kind === 'small' && piled >= 60) {
  console.error(`${piled} small patches in a row: merge them into one titled bundle first (60 at most), then add this one.`);
  process.exit(1);
}
// drop the title (and the old intro line) wherever it sits, also with Windows line endings
const body = old.replace(/^# Patch notes\r?\n/gm, '').replace(/^Newest first\..*\r?\n/gm, '');

// last version in the file (the newest entry is on top)
const m = body.match(/`v(\d+)\.(\d+)\.(\d+)`/);
let [maj, min, pat] = m ? m.slice(1).map(Number) : [1, 0, -1];
if (kind === 'big') (min += 1), (pat = 0);
else pat += 1;
const v = `\`v${maj}.${min}.${pat}\``;
const date = new Date().toISOString().slice(0, 10);

const entry =
  kind === 'big'
    ? `\n# 🚀 ${v} · ${date} · ${game}: ${title}\n\n> Dieser Patch bringt Neues, Überarbeitungen und Fehlerbehebungen.\n\n## 📋 Patch-Details\n${lines.join('\n').replace(/\n{3,}/g, '\n\n')}\n\n---\n`
    : `\n- ${v} · ${date} · ${game}: ${lines[0]}\n`;

writeFileSync(FILE, HEAD + entry + body.replace(/^\n?/, '\n'));
console.log(`PATCHNOTES.md: ${kind} ${v}`);
const now = loose(entry + body);
if (kind === 'small' && now >= 30) console.log(`${now} small patches in a row: merge them into one titled bundle (60 at most).`);
execFileSync(process.execPath, [join(ROOT, 'scripts', 'pages.mjs')], { stdio: 'inherit' });
// the first note of a new game takes its "(not released yet)" out of the README
execFileSync(process.execPath, [join(ROOT, 'scripts', 'readme.mjs')], { stdio: 'inherit' });
execFileSync(process.execPath, [join(ROOT, 'scripts', 'goals.mjs'), game], { stdio: 'inherit' });
