#!/usr/bin/env node
// Builds the pages people see on GitHub (GOALS.md, DONE.md, PATCHNOTES.md in the root, with their pictures in
// docs/pages/) from the plain notes in docs/notes/. Edit the notes, never the built pages: they are
// overwritten. patchlog.mjs and `npm test` run this by themselves.
//
//   node scripts/pages.mjs

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const file = (path) => new URL('../' + path, import.meta.url);
const read = (name) => readFileSync(file('docs/notes/' + name), 'utf8').replace(/\r\n/g, '\n');
const SERIF = "'Palatino Linotype','Book Antiqua',Palatino,Georgia,serif";
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const CALM = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
const x = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** the little markdown that may sit inside an HTML block */
const md = (s) => x(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

rmSync(file('docs/pages'), { recursive: true, force: true });
mkdirSync(file('docs/pages'), { recursive: true });
/** writes a picture and returns its <img> */
function img(name, svg, alt, w = '100%') {
  writeFileSync(file(`docs/pages/${name}.svg`), svg + '\n');
  return `<img src="docs/pages/${name}.svg" width="${w}" alt="${x(alt)}">`;
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const PIPS = [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]];
const die = (cx, cy, s, color, n) => `<g transform="translate(${cx} ${cy})"><rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${s / 4}" fill="${color}"/>${(n === 1 ? [[0, 0]] : n === 3 ? [[-1, 1], [0, 0], [1, -1]] : PIPS.slice(0, n)).map(([a, b]) => `<circle cx="${a * s * 0.22}" cy="${b * s * 0.22}" r="${s * 0.09}" fill="#211e29"/>`).join('')}</g>`;

/** the page's header: same night-and-gold table as the README */
const header = (title, sub, chips) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 300" width="1200" height="300">
<style>@keyframes rise{from{opacity:0;transform:translateY(20px)}}@keyframes fl{50%{transform:translateY(-10px)}}.sw{animation:sw 7s ease-in-out 1s infinite}@keyframes sw{0%{transform:translateX(-300px)}30%,100%{transform:translateX(1500px)}}${CALM}</style>
<defs><radialGradient id="bg" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#2c447e"/><stop offset="1" stop-color="#0a1130"/></radialGradient><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe29a"/><stop offset="1" stop-color="#c8922f"/></linearGradient><clipPath id="c"><rect width="1200" height="300" rx="28"/></clipPath></defs>
<g clip-path="url(#c)"><rect width="1200" height="300" fill="url(#bg)"/>
<rect class="sw" y="-20" width="80" height="360" fill="#fff" opacity=".07" transform="skewX(-20)"/>
<rect x="16" y="16" width="1168" height="268" rx="18" fill="none" stroke="url(#g)" stroke-width="4"/>
<g style="animation:fl 5s ease-in-out infinite">${die(112, 96, 56, '#ff826b', 5)}</g><g style="animation:fl 6s ease-in-out -2s infinite">${die(1088, 190, 64, '#80a9ff', 3)}</g>
<g style="animation:fl 4.5s ease-in-out -1s infinite">${die(182, 208, 40, '#ffcd64', 2)}</g><g style="animation:fl 5.5s ease-in-out -3s infinite">${die(1012, 84, 42, '#77cca5', 4)}</g>
<g style="animation:rise .8s cubic-bezier(.2,1,.3,1) both"><text x="600" y="128" text-anchor="middle" font-family="${SERIF}" font-size="84" font-weight="700" fill="#fdf3d8">${title}</text></g>
<text x="600" y="174" text-anchor="middle" font-family="${SERIF}" font-style="italic" font-size="30" fill="#f0c56a" style="animation:rise .8s ease-out .25s both">${sub}</text>
<g font-family="${SANS}" font-size="19" font-weight="700" style="animation:rise .8s ease-out .5s both">${(() => { const gap = 18, ws = chips.map((c) => Math.max(190, c.length * 11 + 56)); let x0 = 600 - (ws.reduce((n, w) => n + w, 0) + gap * (ws.length - 1)) / 2; return chips.map((c, i) => { const w = ws[i], at = x0; x0 += w + gap; return `<rect x="${at}" y="206" width="${w}" height="46" rx="23" fill="#0b1230" stroke="#c8922f"/><text x="${at + w / 2}" y="236" text-anchor="middle" fill="#fdf3d8">${c}</text>`; }).join(''); })()}</g>
</g></svg>`;

/** a section's heading as a slim gold-edged strip */
const strip = (title, note, color, n) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 72" width="880" height="72">
<style>.in{animation:in .7s cubic-bezier(.2,1.2,.4,1) both}@keyframes in{from{opacity:0;transform:translateX(-30px)}}${CALM}</style>
<g class="in"><rect x="1" y="1" width="878" height="70" rx="16" fill="#131c40" stroke="#c8922f" stroke-opacity=".7"/>${die(40, 36, 40, color, n)}
<text x="78" y="45" font-family="${SERIF}" font-size="27" font-weight="700" fill="#fdf3d8">${x(title)}</text>
<text x="856" y="43" text-anchor="end" font-family="${SANS}" font-size="16" font-weight="700" fill="#f0c56a">${x(note)}</text></g></svg>`;


const COLORS = ['#ff826b', '#ffcd64', '#77cca5', '#80a9ff', '#c99bff'];
const P = (s) => `<p align="center">${s}</p>`;
const banner = (name, title, sub, chips, alt) => P(img(name, header(title, sub, chips), alt));
const bannerStrip = (name, title, note, color, n) => `<p>${img(name, strip(title, note, color, n), title)}</p>`;
const fold = (summary, body, open = false) => `<details${open ? ' open' : ''}>\n<summary>${summary}</summary>\n\n${body.trim()}\n\n</details>`;
const table = (cells, per) => {
  const rows = [];
  for (let i = 0; i < cells.length; i += per) rows.push(`<tr>\n${cells.slice(i, i + per).join('\n')}\n</tr>`);
  return `<table>\n${rows.join('\n')}\n</table>`;
};
function write(name, blocks) {
  const next = `<!-- built by scripts/pages.mjs from docs/notes/${name} – edit that file, not this one -->\n\n` + blocks.filter(Boolean).join('\n\n') + '\n';
  let old = '';
  try {
    old = readFileSync(file(name), 'utf8');
  } catch {
    /* first build */
  }
  if (old.replace(/\r\n/g, '\n') !== next) writeFileSync(file(name), next);
}

// what is finished (DONE) is counted the same way on both pages
const doneText = read('DONE.md');
const part = (name) => doneText.split(new RegExp('^## ' + name + '$', 'm'))[1]?.split(/^## /m)[0].trim() ?? '';
function groups(body, first) {
  const out = [{ name: first, lines: [] }];
  for (const l of body.split('\n')) {
    const head = l.match(/^\*\*(.+?)\*\*:?\s*(.*)$/);
    if (head) out.push({ name: head[1], lines: head[2] ? [head[2].replace(/^\(.*?\):?\s*/, '')] : [] });
    else if (l.startsWith('- ')) out.at(-1).lines.push(l.slice(2));
  }
  return out.filter((g) => g.lines.length);
}
const done = groups(part('What is done'), 'Lately');
const finished = done.reduce((n, g) => n + g.lines.length, 0);

// ---------- GOALS.md ----------
{
  const text = read('GOALS.md');
  const sections = text.split(/^## /m).slice(1).map((s) => {
    const [name, ...rest] = s.split('\n');
    return { name: name.trim(), tasks: rest.filter((l) => /^- \[[ x]\]/.test(l)) };
  });
  const ideas = sections.find((s) => s.name === 'New game ideas');
  const work = sections.filter((s) => s !== ideas && s.tasks.length);
  const open = work.reduce((n, s) => n + s.tasks.length, 0);
  const share = finished / (finished + open);
  const bar = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 76" width="880" height="76"><style>.f{animation:f 1.6s cubic-bezier(.2,.8,.2,1) .3s both;transform-origin:4px 0}@keyframes f{from{transform:scaleX(0)}}${CALM}</style>
<rect x="4" y="30" width="872" height="22" rx="11" fill="#1c2440" stroke="#c8922f"/><rect class="f" x="4" y="30" width="${Math.round(872 * share)}" height="22" rx="11" fill="#e8b85a"/>
<text x="4" y="20" font-family="${SANS}" font-size="16" font-weight="700" fill="#f0c56a">${finished} done</text><text x="876" y="20" text-anchor="end" font-family="${SANS}" font-size="16" font-weight="700" fill="#8b98c4">${open} open</text></svg>`;
  const goal = text.match(/^\*\*The goal:\*\*[\s\S]*?(?=\n\n)/m)?.[0].replace(/\n/g, ' ') ?? '';
  const ideaCards = (ideas?.tasks ?? []).map((t, i) => {
    const [, name, note] = t.slice(6).match(/^(.*?)(?: \((.*)\))?$/);
    const n = (i % 5) + 1;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 90" width="260" height="90"><style>.q{animation:q 4s ease-in-out ${-(i % 5) * 0.6}s infinite}@keyframes q{50%{transform:translateY(-6px)}}${CALM}</style><g transform="translate(130 45)"><g class="q">${die(0, 0, 54, COLORS[i % 5], n)}</g></g></svg>`;
    return `<td width="33%" align="center">${img('idea-' + n, svg, '', '150')}<br><b>${md(name)}</b>${note ? `<br><sub>${md(note)}</sub>` : ''}</td>`;
  });
  write('GOALS.md', [
    '# Goals',
    banner('goals', 'The Workbench', 'What Tabletop is building next', [`${open} open`, `${finished} done`, `${ideaCards.length} game ideas`], 'The Workbench: what Tabletop is building next'),
    P(md(goal)),
    P(img('progress', bar, `${finished} done, ${open} open`)),
    P('<a href="DONE.md">Done and learned</a> · <a href="PATCHNOTES.md">Patch notes</a>'),
    ...work.flatMap((s, i) => [bannerStrip('goals-' + slug(s.name), s.name, `${s.tasks.length} open`, COLORS[i % 5], (i % 5) + 1), s.tasks.join('\n')]),
    ideaCards.length && bannerStrip('goals-new-games', 'Next on the table?', `${ideaCards.length} ideas`, '#ffcd64', 5),
    ideaCards.length && table(ideaCards, 3),
  ]);
}

// ---------- DONE.md ----------
{
  const learned = groups(part('What we learned'), 'All').flatMap((g) => g.lines);
  const perGame = groups(part('What we learned from each game'), 'All');
  const mistakes = part('Mistakes, why they happened, how we fixed them').split('\n').filter((l) => l.startsWith('|')).slice(2).map((l) => l.slice(1, -1).split(/\s\|\s/).map((c) => c.trim()));
  const list = (lines, mark) => lines.map((l) => `- ${mark} ${l}`).join('\n');
  const trophy = (n) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><style>.t{animation:t 4s ease-in-out ${-n * 0.5}s infinite}@keyframes t{50%{transform:translateY(-4px)}}${CALM}</style><g class="t" fill="#e8b85a" stroke="#8a5f14" stroke-width="2" stroke-linejoin="round"><path d="M18 8h28v14a14 14 0 0 1-28 0z"/><path d="M18 12H9q0 14 12 15M46 12h9q0 14-12 15" fill="none" stroke="#e8b85a" stroke-width="4"/><path d="M28 36h8v10h8v8H20v-8h8z"/></g></svg>`;
  const cup = img('trophy', trophy(0), '', '72');
  const shelf = [5, 6, 4].find((n) => done.length % n === 0) ?? 5;
  write('DONE.md', [
    '# Done and learned',
    banner('done', 'The Trophy Room', 'Everything finished, and what it taught us', [`${finished} finished`, `${learned.length} lessons`, `${mistakes.length} mistakes fixed`], 'The Trophy Room: everything finished and what it taught us'),
    P('<a href="GOALS.md">Goals</a> · <a href="PATCHNOTES.md">Patch notes</a>'),
    bannerStrip('done-shelf', 'On the shelf', `${finished} finished`, '#ffcd64', 5),
    // as many per row as fill every row (15 groups: three rows of five)
    table(done.map((g) => `<td width="${Math.floor(100 / shelf)}%" align="center">${cup}<br><b>${md(g.name)}</b><br><sub>${g.lines.length} ${g.lines.length === 1 ? 'thing' : 'things'} finished</sub></td>`), shelf),
    ...done.map((g) => fold(`<b>${md(g.name)}</b>`, list(g.lines, '✅'))),
    bannerStrip('done-lessons', 'What we learned', `${learned.length} lessons`, '#77cca5', 3),
    list(learned, '💡'),
    bannerStrip('done-per-game', 'Lessons per game', `${perGame.length} games`, '#80a9ff', 4),
    ...perGame.map((g) => fold(`<b>${md(g.name)}</b> · ${g.lines.length}`, list(g.lines, '🎲'))),
    bannerStrip('done-mistakes', 'Mistakes we fixed', `${mistakes.length} cases`, '#ff826b', 1),
    fold('<b>Open the case files</b>', mistakes.map(([m, why, fix]) => `> **${m}**<br>\n> 🔍 ${why}<br>\n> 🔧 ${fix}`).join('\n\n')),
  ]);
}

// ---------- PATCHNOTES.md ----------
{
  const text = read('PATCHNOTES.md');
  // the game is left out on some old lines (internal work)
  const small = [...text.matchAll(/^- `(v[\d.]+)` · ([\d-]+) · (?:([^:*🔴🟢🟡]+): )?(.*)$/gmu)].map((m) => ({ at: m.index, v: m[1], date: m[2], game: m[3], text: m[4] }));
  const releases = [...text.matchAll(/^#{1,2} (?:🚀 )?`(v[\d.]+)` · ([\d-]+) · (.*)$/gm)].map((m) => {
    const from = m.index + m[0].length;
    const next = text.slice(from).search(/^#{1,2} (?:🚀 )?`v|^- `v/m);
    const body = text.slice(from, next < 0 ? undefined : from + next).trim().replace(/\n---$/, '').trim();
    return { at: m.index, v: m[1], date: m[2], title: m[3], body };
  });
  const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  // small notes: those newer than the newest titled patch are fresh, older ones belong to the patch above them
  const newest = releases[0];
  const fresh = small.filter((s) => !newest || s.at < newest.at);
  // "🔴 **Fix** · text" becomes "🔴 **Stadtgold** · text": the dot already says what kind of change it is
  const line = (s) => {
    const dot = s.text.match(/^(🔴|🟢|🟡) \*\*[^*]+\*\* · /u);
    const rest = dot ? s.text.slice(dot[0].length) : s.text;
    return `- ${dot ? dot[1] + ' ' : ''}${s.game ? `**${s.game}** · ` : ''}${rest} <sub>${s.v}</sub>`;
  };
  const olderNotes = (r, i) => small.filter((s) => s.at > r.at && (!releases[i + 1] || s.at < releases[i + 1].at)).map(line).join('\n');
  const card = (r, i, big) => {
    const [game, ...t] = r.title.split(': ');
    const title = t.join(': ') || game;
    const cut = title.length > 44 ? title.lastIndexOf(' ', 44) : title.length;
    const h = big ? 200 : 96;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 ${h}" width="880" height="${h}"><style>.s{animation:s 6s ease-in-out 1s infinite}@keyframes s{0%{transform:translateX(-200px)}30%,100%{transform:translateX(1100px)}}${CALM}</style>
<defs><clipPath id="c"><rect x="2" y="2" width="876" height="${h - 4}" rx="20"/></clipPath><radialGradient id="bg" cx=".3" cy="0" r="1"><stop offset="0" stop-color="#2c447e"/><stop offset="1" stop-color="#0d1534"/></radialGradient></defs>
<g clip-path="url(#c)"><rect width="880" height="200" fill="url(#bg)"/><rect class="s" y="-10" width="60" height="230" fill="#fff" opacity=".07" transform="skewX(-20)"/></g>
<rect x="2" y="2" width="876" height="${h - 4}" rx="20" fill="none" stroke="#c8922f" stroke-width="${big ? 3 : 1.5}"/>
${big ? `<text x="36" y="48" font-family="${SANS}" font-size="17" font-weight="800" letter-spacing="3" fill="#f0c56a">LETZTER GROSSER PATCH · ${r.v} · ${x(game).toUpperCase()}</text>
<text x="36" y="102" font-family="${SERIF}" font-size="34" font-weight="700" fill="#fdf3d8">${x(title.slice(0, cut))}</text><text x="36" y="146" font-family="${SERIF}" font-size="34" font-weight="700" fill="#fdf3d8">${x(title.slice(cut).trim())}</text>
<text x="36" y="180" font-family="${SANS}" font-size="15" fill="#aab6dd">${day(r.date)}</text>${die(800, 62, 60, '#ffcd64', 5)}`
: `${die(48, 48, 48, COLORS[i % 5], (i % 5) + 1)}<text x="92" y="42" font-family="${SERIF}" font-size="23" font-weight="700" fill="#fdf3d8">${x(title.length > 50 ? title.slice(0, title.lastIndexOf(' ', 49)) + '…' : title)}</text><text x="92" y="70" font-family="${SANS}" font-size="15" fill="#aab6dd">${r.v} · ${x(t.length ? game : '')} · ${day(r.date)}</text>`}</svg>`;
  };
  const days = [...Map.groupBy(fresh, (s) => s.date)];
  write('PATCHNOTES.md', [
    '# Patch notes',
    banner('patchnotes', 'Patch Notes', 'Alles Neue am Tisch', [`jetzt ${fresh[0]?.v ?? newest.v}`, `${releases.length} große Patches`, `${fresh.length} neu seit dem letzten`], 'Patch Notes: alles Neue am Tisch'),
    P('🟢 <b>Neu</b> &nbsp;&nbsp; 🟡 <b>Überarbeitung</b> &nbsp;&nbsp; 🔴 <b>Fix</b>'),
    fresh.length && bannerStrip('patch-fresh', 'Frisch serviert', `${fresh.length} kleine Patches`, '#77cca5', 3),
    ...days.map(([d, list], i) => fold(`<b>${day(d)}</b> · ${list.length} ${list.length === 1 ? 'Änderung' : 'Änderungen'}`, list.map(line).join('\n'), i === 0)),
    P(img('patch-' + slug(newest.v), card(newest, 0, true), newest.title)),
    fold('<b>Alle Details lesen</b>', [newest.body, olderNotes(newest, 0)].filter(Boolean).join('\n\n')),
    bannerStrip('patch-archive', 'Frühere große Patches', `${releases.length - 1}`, '#80a9ff', 4),
    ...releases.slice(1).flatMap((r, i) => [`<p>${img('patch-' + slug(r.v), card(r, i, false), r.title)}</p>`, fold('Details', [r.body, olderNotes(r, i + 1)].filter(Boolean).join('\n\n'))]),
  ]);
}
