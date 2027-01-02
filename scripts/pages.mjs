#!/usr/bin/env node
// Builds the pages people see on GitHub (GOALS.md, DONE.md, PATCHNOTES.md in the root, with their pictures in
// docs/pages/) from the plain notes in docs/notes/. Edit the notes, never the built pages: they are
// overwritten. patchlog.mjs and `npm test` run this by themselves.
//
//   node scripts/pages.mjs

import { GAMES, gameOf } from './games.mjs';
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
/** the way into a card: a word and a gold coin with an arrow */
const enter = (right, y, label) => `<text x="${right - 52}" y="${y + 6}" text-anchor="end" font-family="${SERIF}" font-style="italic" font-size="18" fill="#f0c56a">${label}</text><circle cx="${right - 20}" cy="${y}" r="19" fill="#c8922f"/><circle cx="${right - 20}" cy="${y}" r="19" fill="none" stroke="#fbe29a" stroke-width="2"/><path d="M${right - 29} ${y}h17M${right - 19} ${y - 7}l7 7-7 7" fill="none" stroke="#151b38" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
/** a card that leads to a page of its own (docs/pages/<name>.md). `draw(true)` is the card, `draw(false)` the same without its button, for the top of the page */
function door(name, draw, alt, body, [file0, back]) {
  img(name + '-top', draw(false), alt);
  const inside = body.replace(/(\]\(|src=")docs\//g, '$1../');
  writeFileSync(file(`docs/pages/${name}.md`), `<!-- built by scripts/pages.mjs -->\n\n<p><a href="../../${file0}">← ${back}</a></p>\n\n<p><img src="${name}-top.svg" width="100%" alt="${x(alt)}"></p>\n\n${inside.trim()}\n\n<p><a href="../../${file0}">← ${back}</a></p>\n`);
  return `<p><a href="docs/pages/${name}.md">${img(name, draw(true), alt)}</a></p>`;
}
/** the ways to the other two pages, as buttons in the middle */
const WAYS = { 'GOALS.md': ['way-goals', 'Goals', '#80a9ff', 4], 'DONE.md': ['way-done', 'Done and learned', '#ffcd64', 5], 'PATCHNOTES.md': ['way-patches', 'Patch notes', '#77cca5', 3] };
const ways = (here) =>
  P(
    Object.entries(WAYS)
      .filter(([to]) => to !== here)
      .map(([to, [name, word, color, n]]) => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 64" width="300" height="64"><rect x="2" y="2" width="296" height="60" rx="30" fill="#131c40" stroke="#c8922f" stroke-width="2"/>${die(36, 32, 30, color, n)}<text x="60" y="39" font-family="${SERIF}" font-size="21" font-weight="700" fill="#fdf3d8">${word}</text>${enter(294, 32, '')}</svg>`;
        return `<a href="${to}">${img(name, svg, word, '300')}</a>`;
      })
      .join(' &nbsp; '),
  );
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
    ways('GOALS.md'),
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
  // one entry per game: what is finished, and what it taught us (its own lessons and the "Learned:" in a line)
  const games = done.map((g) => {
    const parts = g.lines.map((l) => l.split(/\s*Learned: /));
    return { name: g.name, lines: parts.map((p) => p[0]), lessons: [...parts.flatMap((p) => p.slice(1)).map((l) => l[0].toUpperCase() + l.slice(1)), ...(perGame.find((p) => p.name === g.name)?.lines ?? [])] };
  });
  games.push(...perGame.filter((p) => !done.some((g) => g.name === p.name)).map((p) => ({ name: p.name, lines: [], lessons: p.lines })));

  // the shelf: one picture from edge to edge, a trophy for everything but the latest odds and ends
  const cups = games.filter((g) => g.name !== 'Lately');
  const per = [5, 4, 6].find((n) => cups.length % n === 0) ?? 5;
  const [wide, tall, top] = [880 / per, 168, 84];
  const rows = Math.ceil(cups.length / per);
  const height = top + rows * tall + 16;
  const cup = (g, i) => {
    const row = Math.floor(i / per);
    const inRow = Math.min(per, cups.length - row * per);
    const at = 440 + ((i % per) - (inRow - 1) / 2) * wide;
    return `<g transform="translate(${at.toFixed(1)} ${top + row * tall})"><g transform="translate(-40 4) scale(1.25)"><g class="t" style="animation-delay:-${((i * 0.7) % 4).toFixed(1)}s" fill="url(#g)" stroke="#8a5f14" stroke-width="2" stroke-linejoin="round"><path d="M18 8h28v14a14 14 0 0 1-28 0z"/><path d="M18 12H9q0 14 12 15M46 12h9q0 14-12 15" fill="none" stroke="#e8b85a" stroke-width="4"/><path d="M28 36h8v10h8v8H20v-8h8z"/></g></g>
<text y="116" text-anchor="middle" font-family="${SERIF}" font-size="${g.name.length > 15 ? 15 : 18}" font-weight="700" fill="#fdf3d8">${x(g.name)}</text><text y="138" text-anchor="middle" font-family="${SANS}" font-size="13.5" font-weight="600" fill="#aab6dd">${g.lines.length} finished</text></g>`;
  };
  const planks = Array.from({ length: rows }, (_, r) => `<rect x="24" y="${top + r * tall + 72}" width="832" height="9" rx="4" fill="url(#w)"/><rect x="24" y="${top + r * tall + 81}" width="832" height="8" fill="#000" opacity=".22"/>`).join('');
  const shelf = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 ${height}" width="880" height="${height}"><style>.t{animation:t 4s ease-in-out infinite}@keyframes t{50%{transform:translateY(-3px)}}${CALM}</style>
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe29a"/><stop offset="1" stop-color="#c8922f"/></linearGradient><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8713c"/><stop offset="1" stop-color="#6b4220"/></linearGradient><radialGradient id="bg" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#26396e"/><stop offset="1" stop-color="#0d1534"/></radialGradient></defs>
<rect x="1.5" y="1.5" width="877" height="${height - 3}" rx="20" fill="url(#bg)" stroke="#c8922f" stroke-width="2"/>${die(44, 40, 38, '#ffcd64', 5)}
<text x="80" y="50" font-family="${SERIF}" font-size="28" font-weight="700" fill="#fdf3d8">On the shelf</text><text x="852" y="48" text-anchor="end" font-family="${SANS}" font-size="16" font-weight="700" fill="#f0c56a">${finished} finished</text>
${planks}${cups.map(cup).join('\n')}</svg>`;

  const label = (g, i, word = 'finished') => (button) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 60" width="880" height="60"><rect x="1" y="1" width="878" height="58" rx="14" fill="#131c40" stroke="#c8922f" stroke-opacity=".7"/><rect x="1" y="12" width="6" height="36" rx="3" fill="${COLORS[i % 5]}"/>
<text x="28" y="38" font-family="${SERIF}" font-size="23" font-weight="700" fill="#fdf3d8">${x(g.name)}</text><text x="${button ? 740 : 852}" y="36" text-anchor="end" font-family="${SANS}" font-size="15" font-weight="600" fill="#aab6dd">${[g.lines.length && `${g.lines.length} ${word}`, g.lessons.length && `${g.lessons.length} learned`].filter(Boolean).join(' · ')}</text>${button ? enter(864, 30, 'open') : ''}</svg>`;
  const card = (l) => {
    const [, head, rest] = l.match(/^\*\*(.+?)\*\*:?\s*([\s\S]*)$/) ?? [null, '', l];
    return `<td width="33%" valign="top">💡 ${head ? `<b>${md(head.replace(/[.:]$/, ''))}</b><br>` : ''}${md(rest)}</td>`;
  };
  write('DONE.md', [
    '# Done and learned',
    banner('done', 'The Trophy Room', 'Everything finished, and what it taught us', [`${finished} finished`, `${learned.length + games.reduce((n, g) => n + g.lessons.length, 0)} lessons`, `${mistakes.length} mistakes fixed`], 'The Trophy Room: everything finished and what it taught us'),
    ways('DONE.md'),
    P(img('done-shelf', shelf, `On the shelf: ${cups.map((g) => `${g.name} (${g.lines.length})`).join(', ')}`)),
    bannerStrip('done-games', 'Game by game', `${games.length} entries`, '#80a9ff', 4),
    ...games.map((g, i) => door('done-' + slug(g.name), label(g, i), g.name, [list(g.lines, '✅'), g.lessons.length && `**What it taught us**\n\n${list(g.lessons, '🎲')}`].filter(Boolean).join('\n\n'), ['DONE.md', 'Done and learned'])),
    bannerStrip('done-lessons', 'What we learned', 'true for every game', '#77cca5', 3),
    table(learned.map(card), 3),
    bannerStrip('done-mistakes', 'Mistakes we fixed', 'and why they happened', '#ff826b', 1),
    door('done-cases', label({ name: 'The case files', lines: mistakes, lessons: [] }, 0, 'cases'), 'The case files', mistakes.map(([m, why, fix]) => `> **${m}**<br>\n> 🔍 ${why}<br>\n> 🔧 ${fix}`).join('\n\n'), ['DONE.md', 'Done and learned']),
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
    const plain = (dot ? s.text.slice(dot[0].length) : s.text).replace(/^([^:]+): /, (whole, name) => (gameOf(name) ? '' : whole));
    const rest = plain[0].toUpperCase() + plain.slice(1);
    return `- ${dot ? dot[1] + ' ' : ''}${rest} <sub>${s.v}</sub>`;
  };
  const bar = (g) => `<p><img src="docs/patch/${g.file}.svg" width="100%" alt="${g.name}"></p>`;
  /** the small notes under the coloured bar of their game: what concerns all games first, then the games as in GAMES */
  const sorted = (list) => {
    const of = (s) => {
      const g = gameOf(s.game ?? 'Alle') ?? GAMES[0];
      // "Alle: Seeschlacht zeigt …" is about one game after all
      const start = s.text.replace(/^(?:🔴|🟢|🟡) \*\*[^*]+\*\* · /u, '');
      return (g === GAMES[0] && GAMES.slice(1).find((o) => start.startsWith(o.name) && /^(?::| (?!und ))/.test(start.slice(o.name.length)))) || g;
    };
    return GAMES.map((g) => [g, list.filter((s) => of(s) === g)])
      .filter(([, own]) => own.length)
      .map(([g, own]) => `${bar(g)}\n\n${own.map(line).join('\n')}`)
      .join('\n\n');
  };
  /** a titled patch: every game in it has its bar, and what stands before the first one belongs to the patch's own game */
  const barred = (r) => {
    const body = r.body.replace(/^(?:### (.+)|!\[(.+?)\]\(docs\/patch\/.+\))$/gm, (whole, a, b) => (gameOf(a ?? b) ? bar(gameOf(a ?? b)) : whole)).replace(/^---\n+(?=<p><img)/gm, '');
    const own = gameOf(r.title.split(':')[0]) ?? GAMES[0];
    const start = body.search(/^(?:- |### |<p><img)/m);
    return start < 0 || body.startsWith('<p><img', start) ? body : `${body.slice(0, start)}\n${bar(own)}\n\n${body.slice(start)}`;
  };
  const under = (r, i) => small.filter((s) => s.at > r.at && (!releases[i + 1] || s.at < releases[i + 1].at));
  const inner = (r, i) => {
    const notes = under(r, i);
    return [barred(r), notes.length && `### ${notes.length === 1 ? 'Der kleine Patch' : `Alle ${notes.length} kleinen Patches`} darin\n\n${sorted(notes)}`].filter(Boolean).join('\n\n');
  };
  /** how much is in it, so nobody has to look for the small ones */
  const count = (r, i) => {
    const n = (r.notes ?? under(r, i)).length;
    return n ? ` · ${n} ${n === 1 ? 'kleiner Patch' : 'kleine Patches'}` : '';
  };
  const card = (r, i, big) => (button) => {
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
<text x="36" y="180" font-family="${SANS}" font-size="15" fill="#aab6dd">${day(r.date)}${count(r, i)}</text>${button ? enter(850, 160, 'Alles lesen') : ''}${die(800, 62, 60, '#ffcd64', 5)}`
: `${die(48, 48, 48, COLORS[(i + 4) % 5], ((i + 4) % 5) + 1)}<text x="92" y="42" font-family="${SERIF}" font-size="23" font-weight="700" fill="#fdf3d8">${x(title.length > 48 ? title.slice(0, title.lastIndexOf(' ', 47)) + '…' : title)}</text><text x="92" y="70" font-family="${SANS}" font-size="15" fill="#aab6dd">${r.v} · ${x(t.length ? game : '')} · ${day(r.date)}${count(r, i)}</text>${button ? enter(856, 48, 'lesen') : ''}`}</svg>`;
  };
  const BACK = ['PATCHNOTES.md', 'Alle Patches'];
  // one patch a day: the latest lies open, the days before it are behind their doors
  const days = [...new Set(fresh.map((s) => s.date))].map((date) => {
    const notes = fresh.filter((s) => s.date === date);
    return { v: notes[0].v, date, title: `Alle: Patch vom ${day(date)}`, notes };
  });
  write('PATCHNOTES.md', [
    '# Patch notes',
    banner('patchnotes', 'Patch Notes', 'Alles Neue am Tisch', [`jetzt ${fresh[0]?.v ?? newest.v}`, `${releases.length} große Patches`, `${small.length} kleine Patches`], 'Patch Notes: alles Neue am Tisch'),
    ways('PATCHNOTES.md'),
    P('🟢 <b>Neu</b> &nbsp;&nbsp; 🟡 <b>Überarbeitung</b> &nbsp;&nbsp; 🔴 <b>Fix</b>'),
    days.length && bannerStrip('patch-fresh', 'Frisch serviert', `${day(days[0].date)} · ${days[0].v}`, '#77cca5', 3),
    days.length && sorted(days[0].notes),
    ...days.slice(1).map((d) => door('patch-' + d.date, card(d, 0, false), d.title, sorted(d.notes), BACK)),
    door('patch-' + slug(newest.v), card(newest, 0, true), newest.title, inner(newest, 0), BACK),
    bannerStrip('patch-archive', 'Frühere große Patches', `${releases.length - 1}`, '#80a9ff', 4),
    ...releases.slice(1).map((r, i) => door('patch-' + slug(r.v), card(r, i + 1, false), r.title, inner(r, i + 1), BACK)),
  ]);
}
