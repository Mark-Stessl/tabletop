#!/usr/bin/env node
// Adds an entry to PATCHNOTES.md (newest first). One per pushed patch.
//
//   node scripts/patchlog.mjs small <game> "fix: What changed in one line"
//   node scripts/patchlog.mjs big <game> "Title" "neu: Change one" "fix: Change two" "redesign: Change three" ...
//
// Every line starts with its type: fix (a bug fix), neu / new (something new) or redesign /
// überarbeitet (an overhaul of something that was there); it is written as **Fix**, **Neu** or
// **Überarbeitung**.
// <game>: Stadtgold, Mensch, Farbblitz, Hoppelstumpf, Orakel, Pecunia or Alle. Small patches become one line under
// today's date; big ones get their own titled block with a bullet per change. The version number
// counts up by itself: a big patch raises the minor number (1.4 -> 1.5), a small one the patch (1.4.2 -> 1.4.3).

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'PATCHNOTES.md');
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
  return `**${t}** · ${m[2].trim()}`;
}
const lines = kind === 'big' ? items.map(tag) : [tag(title)];

const old = existsSync(FILE) ? readFileSync(FILE, 'utf8') : HEAD;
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
    ? `\n## ${v} · ${date} · ${game}: ${title}\n\n${lines.map((l) => `- ${l}`).join('\n')}\n`
    : `\n- ${v} · ${date} · ${game}: ${lines[0]}\n`;

writeFileSync(FILE, HEAD + entry + body.replace(/^\n?/, '\n'));
console.log(`PATCHNOTES.md: ${kind} ${v}`);
// the first note of a new game takes its "(not released yet)" out of the README
execFileSync(process.execPath, [join(dirname(FILE), 'scripts', 'readme.mjs')], { stdio: 'inherit' });
execFileSync(process.execPath, [join(dirname(FILE), 'scripts', 'goals.mjs'), game], { stdio: 'inherit' });
