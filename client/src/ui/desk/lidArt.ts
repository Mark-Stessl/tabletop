// Illustrated box lids for the big board games on the desktop landing. Plain SVG strings, viewBox 340 × 242.
// Every svg gets its own id prefix so several can sit on one page.

const R = (n: number) => Math.round(n * 100) / 100;
const SERIF = "Palatino Linotype,Palatino,'Book Antiqua',Georgia,serif";

/** big outlined lettering with an extruded shadow, like a printed box logo */
function logo(text: string, x: number, y: number, size: number, fill: string, outline: string, extrude: string, spacing = 0.5): string {
  const t = (dy: number, f: string, sw: number, st: string) =>
    `<text x="${x}" y="${R(y + dy)}" text-anchor="middle" font-family="${SERIF}" font-size="${size}" font-weight="800" letter-spacing="${spacing}" fill="${f}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round" paint-order="stroke">${text}</text>`;
  return t(size * 0.12, extrude, size * 0.3, extrude) + t(size * 0.06, outline, size * 0.26, outline) + t(0, fill, size * 0.07, outline);
}

/** the corner badge with the player count */
function badge(x: number, y: number, label: string, k: string, sc = 1): string {
  return `<g transform="translate(${x} ${y}) rotate(-8) scale(${sc})"><circle r="19" fill="rgba(0,0,0,.3)" transform="translate(1.5 3)"/><circle r="19" fill="#f6ead0" stroke="${k}" stroke-width="2.4"/><circle r="15" fill="none" stroke="${k}" stroke-width=".8"/><text y="-.5" text-anchor="middle" font-family="${SERIF}" font-size="12.5" font-weight="800" fill="${k}">${label}</text><text y="8" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="4.6" font-weight="700" letter-spacing=".25" fill="${k}">SPIELER</text></g>`;
}

function frame(k: string, w = 340, h = 242, sc = 1): string {
  const m = 7 * sc;
  return `<rect x="${m}" y="${m}" width="${w - 2 * m}" height="${h - 2 * m}" rx="${6 * sc}" fill="none" stroke="${k}" stroke-width="${2.4 * sc}" opacity=".95"/><rect x="${m + 4.5 * sc}" y="${m + 4.5 * sc}" width="${w - 2 * m - 9 * sc}" height="${h - 2 * m - 9 * sc}" rx="${3.5 * sc}" fill="none" stroke="${k}" stroke-width="${0.7 * sc}" opacity=".7"/>`;
}

/** a glossy pawn (Mensch): gradient, highlight, soft shadow */
function pawn(id: string, x: number, y: number, s: number, light: string, mid: string, dark: string): string {
  return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="2" cy="23" rx="19" ry="5.6" fill="rgba(0,0,0,.4)"/><path d="M0-31a10.4 10.4 0 0 1 5.8 19C13.600-8 17.600-1 18.600 10c.9 7.400-1.200 11.400-5.400 12.400H-13.200c-4.200-1-6.300-5-5.400-12.400 1-11 5-18 12.800-22A10.400 10.400 0 0 1 0-31Z" fill="url(#${id})" stroke="rgba(0,0,0,.5)" stroke-width="1.2"/><ellipse cx="-4.600" cy="-22" rx="3" ry="4.600" fill="#fff" opacity=".55"/><path d="M-12 10c3 4 21 4 24 0" stroke="rgba(0,0,0,.18)" stroke-width="1.6" fill="none"/></g>`;
}
const pawnGrad = (id: string, l: string, m: string, d: string) =>
  `<radialGradient id="${id}" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="${l}"/><stop offset=".5" stop-color="${m}"/><stop offset="1" stop-color="${d}"/></radialGradient>`;

/** Mensch ärgere dich nicht: sunburst, a tilted board with the cross track, big glossy pawns and a die */
export function menschLid(): string {
  const id = 'ml';
  // the board: a square seen at an angle (rotated 45°, squashed)
  const S = 17;
  const cell = (c: number, r: number) => [(c - 5) * S, (r - 5) * S];
  const col = { red: '#d0443a', blue: '#3b73c9', green: '#2f9158', yellow: '#eab53f' };
  let b = `<rect x="${-5.5 * S - 9}" y="${-5.5 * S - 9}" width="${11 * S + 18}" height="${11 * S + 18}" rx="7" fill="#7a4a22"/><rect x="${-5.5 * S - 5}" y="${-5.5 * S - 5}" width="${11 * S + 10}" height="${11 * S + 10}" rx="4" fill="#f4e8c8"/>`;
  const pad = (i: number, j: number, k: string) => {
    const w = 3.2 * S;
    const x = i === 0 ? -5.5 * S + 1 : 5.5 * S - 1 - w;
    const y = j === 0 ? -5.5 * S + 1 : 5.5 * S - 1 - w;
    return `<rect x="${R(x)}" y="${R(y)}" width="${R(w)}" height="${R(w)}" rx="5" fill="${k}" stroke="rgba(0,0,0,.35)" stroke-width="1"/>` + [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]].map(([a, c]) => `<circle cx="${R(x + a * w)}" cy="${R(y + c * w)}" r="${S * 0.27}" fill="#fff6e0" stroke="rgba(0,0,0,.4)" stroke-width=".8"/>`).join('');
  };
  b += pad(0, 0, col.red) + pad(1, 0, col.blue) + pad(1, 1, col.green) + pad(0, 1, col.yellow);
  const lane = new Map<string, string>();
  for (let i = 1; i <= 4; i++) {
    lane.set(`5,${i}`, col.blue); lane.set(`${i},5`, col.red); lane.set(`${10 - i},5`, col.green); lane.set(`5,${10 - i}`, col.yellow);
  }
  const start = new Map([['0,4', col.red], ['6,0', col.blue], ['10,6', col.green], ['4,10', col.yellow]]);
  for (let i = 0; i <= 4; i++) {
    for (const c of [4, 6]) {
      for (const [cc, rr] of [[c, i], [c, 10 - i], [i, c], [10 - i, c]]) {
        const [x, y] = cell(cc, rr);
        b += `<circle cx="${x}" cy="${y}" r="${S * 0.4}" fill="${start.get(`${cc},${rr}`) ?? '#fff6e0'}" stroke="rgba(0,0,0,.45)" stroke-width=".8"/>`;
      }
    }
  }
  for (const [cc, rr] of [[5, 0], [5, 10], [0, 5], [10, 5]]) {
    const [x, y] = cell(cc, rr);
    b += `<circle cx="${x}" cy="${y}" r="${S * 0.4}" fill="#fff6e0" stroke="rgba(0,0,0,.45)" stroke-width=".8"/>`;
  }
  lane.forEach((k, key) => {
    const [c, r] = key.split(',').map(Number);
    const [x, y] = cell(c, r);
    b += `<circle cx="${x}" cy="${y}" r="${S * 0.4}" fill="${k}" stroke="rgba(0,0,0,.45)" stroke-width=".8"/>`;
  });
  const rays = Array.from({ length: 18 }, (_, i) => {
    const a0 = (i / 18) * Math.PI * 2, a1 = a0 + Math.PI / 18;
    return `<path d="M170 120L${R(170 + 400 * Math.cos(a0))} ${R(120 + 400 * Math.sin(a0))}L${R(170 + 400 * Math.cos(a1))} ${R(120 + 400 * Math.sin(a1))}Z"/>`;
  }).join('');
  return `<svg viewBox="0 0 340 242" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
<radialGradient id="${id}bg" cx=".5" cy=".45" r=".8"><stop offset="0" stop-color="#d4303a"/><stop offset=".6" stop-color="#9a1824"/><stop offset="1" stop-color="#5e0a14"/></radialGradient>
${pawnGrad(id + 'b', '#bcd6ff', '#3b73c9', '#1c3f82')}${pawnGrad(id + 'g', '#c2f0cf', '#2f9158', '#14502d')}${pawnGrad(id + 'y', '#fff0b8', '#eab53f', '#9a6c12')}${pawnGrad(id + 'w', '#ffb9ae', '#e2443a', '#8c1a14')}
<filter id="${id}s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#000" flood-opacity=".5"/></filter></defs>
<rect width="340" height="242" fill="url(#${id}bg)"/><g fill="#ffd9a0" opacity=".09">${rays}</g>
<g filter="url(#${id}s)"><g transform="translate(172 188) scale(1 .44) rotate(45)">${b}</g></g>
${pawn(id + 'b', 78, 152, 1.9, '', '', '')}${pawn(id + 'g', 268, 146, 1.8, '', '', '')}${pawn(id + 'y', 124, 178, 1.55, '', '', '')}${pawn(id + 'w', 214, 182, 1.5, '', '', '')}
<g transform="translate(168 142) rotate(-14)"><rect x="-17" y="-17" width="34" height="34" rx="7" fill="#fff6e6" stroke="#b9a98a" stroke-width="1.2" filter="url(#${id}s)"/><rect x="-14" y="-14" width="28" height="12" rx="5" fill="#fff" opacity=".7"/>${[[-8, -8], [8, -8], [0, 0], [-8, 8], [8, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.200" fill="#b0202c"/>`).join('')}</g>
${logo('MENSCH', 170, 52, 46, '#fff3d6', '#5e0a14', '#2e0509', 1.5)}
<g transform="translate(170 76) rotate(-1.5)"><path d="M-118-9h236l-9 9 9 9h-236l9-9Z" fill="#f2d98a" stroke="#6a4a0e" stroke-width="1.4"/><text y="5.200" text-anchor="middle" font-family="${SERIF}" font-size="16.500" font-style="italic" font-weight="700" fill="#5e0a14">ärgere dich nicht</text></g>
${badge(297, 199, '2–4', '#9a1824', 1.65)}${frame('#f2d98a')}</svg>`;
}

/** Stadtgold: a city at dusk with layered skylines, a tower, coin stacks and a row of lots */
export function stadtgoldLid(): string {
  const id = 'sl';
  const wins = (x: number, y: number, w: number, h: number, seed: number, lit = '#ffe6a0') => {
    let t = '';
    for (let yy = y + 5; yy < y + h - 4; yy += 8) for (let xx = x + 4; xx < x + w - 4; xx += 7) t += `<rect x="${xx}" y="${yy}" width="3.6" height="4.6" fill="${lit}" opacity="${(Math.floor(xx * 7 + yy * 3 + seed) % 5) ? 0.92 : 0.18}"/>`;
    return t;
  };
  const back = [[0, 38, 110], [34, 30, 138], [62, 40, 100], [98, 34, 124], [128, 38, 90], [210, 34, 118], [242, 40, 96], [280, 34, 130], [312, 40, 104]];
  const mid = [[6, 36, 92], [40, 30, 116], [78, 40, 84], [236, 36, 110], [268, 40, 90], [304, 38, 118]];
  let s = '';
  s += back.map(([x, w, h]) => `<rect x="${x}" y="${R(176 - h)}" width="${w}" height="${h}" fill="#5a4f9c"/>`).join('');
  s += mid.map(([x, w, h], i) => `<rect x="${x}" y="${R(190 - h)}" width="${w}" height="${h}" fill="#2f3b86"/>` + wins(x, 190 - h, w, h, i * 3, '#ffd88a')).join('');
  // the central tower with a spire and a flag
  s += `<g><rect x="138" y="62" width="64" height="130" fill="#17224f"/><rect x="146" y="46" width="48" height="20" fill="#1d2a60"/><path d="M146 46 170 18 194 46Z" fill="#c8553d" stroke="#17224f" stroke-width="1.5"/><rect x="169" y="4" width="2" height="16" fill="#e6bd6e"/><path d="M171 4l13 4-13 4Z" fill="#f2d98a"/><circle cx="170" cy="82" r="11" fill="#f2e3b0" stroke="#e6bd6e" stroke-width="2.4"/><path d="M170 82V76M170 82l5 3" stroke="#17224f" stroke-width="1.4" stroke-linecap="round"/>${wins(138, 100, 64, 90, 11)}</g>`;
  const front: [number, number, number, string][] = [[104, 34, 96, '#202c68'], [206, 32, 86, '#202c68'], [14, 40, 70, '#17224f'], [296, 36, 76, '#17224f']];
  s += front.map(([x, w, h, k], i) => `<rect x="${x}" y="${R(192 - h)}" width="${w}" height="${h}" fill="${k}"/>` + wins(x, 192 - h, w, h, i * 5 + 2)).join('');
  // the ground: a row of lots with colour bands, like a board edge
  const bands = ['#b5533c', '#5b9bd5', '#d4778a', '#d9a441', '#7a8a3a', '#7a3f77', '#2a9d8f', '#c8553d', '#2f6f9f', '#e07a2f'];
  let lots = `<rect x="0" y="194" width="340" height="48" fill="#e9ddb8"/><rect x="0" y="194" width="340" height="3" fill="#1b2a52"/>`;
  bands.forEach((k, i) => {
    lots += `<rect x="${i * 34}" y="194" width="34" height="48" fill="#f2e8c8" stroke="#1b2a52" stroke-width="1"/><rect x="${i * 34}" y="194" width="34" height="11" fill="${k}" stroke="#1b2a52" stroke-width="1"/>`;
  });
  // tokens: little green houses and a red hotel on lots
  const house = (x: number, y: number, k: string) => `<g transform="translate(${x} ${y})"><path d="M0 0v-9l8-6 8 6v9z" fill="${k}" stroke="#1b2a52" stroke-width="1.2" stroke-linejoin="round"/><rect x="6" y="-6" width="4" height="6" fill="#1b2a52" opacity=".6"/></g>`;
  lots += house(40, 232, '#3c8d5a') + house(112, 232, '#3c8d5a') + house(124, 232, '#3c8d5a') + `<g transform="translate(244 232)"><rect x="0" y="-18" width="22" height="18" fill="#c8553d" stroke="#1b2a52" stroke-width="1.2"/><rect x="3" y="-14" width="4" height="4" fill="#f6e2a0"/><rect x="9" y="-14" width="4" height="4" fill="#f6e2a0"/><rect x="15" y="-14" width="4" height="4" fill="#f6e2a0"/><path d="M-2-18h26l-13-8z" fill="#7a2a1a" stroke="#1b2a52" stroke-width="1.2"/></g>`;
  // coin stacks
  const stack = (x: number, y: number, n: number) => Array.from({ length: n }, (_, i) => `<ellipse cx="${x}" cy="${y - i * 5}" rx="17" ry="6.200" fill="#c99a2e" stroke="#7a560f" stroke-width="1"/><rect x="${x - 17}" y="${y - i * 5 - 5}" width="34" height="5" fill="#e6bd6e" stroke="#7a560f" stroke-width="1"/><ellipse cx="${x}" cy="${y - i * 5 - 5}" rx="17" ry="6.200" fill="#f2d98a" stroke="#7a560f" stroke-width="1"/>`).join('') + `<ellipse cx="${x}" cy="${y - (n - 1) * 5 - 5}" rx="9" ry="3.200" fill="none" stroke="#b8862e" stroke-width="1"/>`;
  const coin = (x: number, y: number, r: number, rot: number) => `<g transform="translate(${x} ${y}) rotate(${rot})"><ellipse rx="${r}" ry="${r * 0.82}" fill="#f2d98a" stroke="#9a6f1a" stroke-width="1.4"/><ellipse rx="${r * 0.7}" ry="${r * 0.56}" fill="none" stroke="#b8862e" stroke-width=".8"/></g>`;
  return `<svg viewBox="0 0 340 242" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
<linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2a66"/><stop offset=".55" stop-color="#6a4a9c"/><stop offset=".85" stop-color="#f08a4b"/><stop offset="1" stop-color="#ffc878"/></linearGradient>
<radialGradient id="${id}sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff0b0"/><stop offset=".5" stop-color="#ffd070" stop-opacity=".6"/><stop offset="1" stop-color="#ffb050" stop-opacity="0"/></radialGradient></defs>
<rect width="340" height="242" fill="url(#${id}sky)"/>
${Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 97) % 340}" cy="${(i * 53) % 90 + 6}" r="${i % 4 ? 0.7 : 1.3}" fill="#fff" opacity="${0.4 + (i % 3) * 0.2}"/>`).join('')}
<circle cx="262" cy="140" r="70" fill="url(#${id}sun)"/><circle cx="262" cy="146" r="26" fill="#ffe8a0"/>
${s}${lots}
${stack(30, 222, 4)}${stack(306, 224, 3)}${coin(60, 120, 7, 20)}${coin(286, 100, 6, -25)}${coin(98, 84, 5, 40)}${coin(240, 70, 6, 10)}${coin(20, 88, 5, -10)}
${logo('STADTGOLD', 170, 80, 40, '#ffe39a', '#1b2a52', '#0b142e', 1.2)}
<g transform="translate(170 104) rotate(-1)"><path d="M-84-8h168l-8 8 8 8h-168l8-8Z" fill="#e6bd6e" stroke="#6a4a0e" stroke-width="1.2"/><text y="4.400" text-anchor="middle" font-family="${SERIF}" font-size="12.500" font-style="italic" font-weight="700" fill="#1b2a52">Kaufen · Bauen · Kassieren</text></g>
${badge(296, 152, '2–8', '#1b2a52', 1.65)}${frame('#e6bd6e')}</svg>`;
}

/** a sitting rabbit seen from the front, with a scarf */
function rabbit(x: number, y: number, s: number, fur: string, belly: string, scarf: string, acorn = false): string {
  return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="26" rx="26" ry="6" fill="rgba(0,0,0,.28)"/>
<ellipse cx="-10" cy="-52" rx="7.500" ry="24" fill="${fur}" stroke="rgba(0,0,0,.35)" stroke-width="1.2" transform="rotate(-9 -10 -52)"/><ellipse cx="10" cy="-52" rx="7.500" ry="24" fill="${fur}" stroke="rgba(0,0,0,.35)" stroke-width="1.2" transform="rotate(9 10 -52)"/>
<ellipse cx="-10" cy="-52" rx="3.600" ry="17" fill="#f1b9b4" transform="rotate(-9 -10 -52)"/><ellipse cx="10" cy="-52" rx="3.600" ry="17" fill="#f1b9b4" transform="rotate(9 10 -52)"/>
<ellipse cx="0" cy="6" rx="25" ry="23" fill="${fur}" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/><ellipse cx="0" cy="10" rx="14" ry="15" fill="${belly}"/>
<circle cx="0" cy="-22" r="19" fill="${fur}" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/><ellipse cx="0" cy="-15" rx="10" ry="8" fill="${belly}"/>
<circle cx="-7.500" cy="-25" r="2.800" fill="#241a10"/><circle cx="7.500" cy="-25" r="2.800" fill="#241a10"/><circle cx="-6.700" cy="-26" r=".9" fill="#fff"/><circle cx="8.300" cy="-26" r=".9" fill="#fff"/>
<ellipse cx="0" cy="-17.500" rx="3.200" ry="2.300" fill="#e79a98"/><path d="M0-15.500v3M-3-11.500q3 2.500 6 0" stroke="#7a5a48" stroke-width=".9" fill="none" stroke-linecap="round"/>
<circle cx="-12" cy="-16" r="3.400" fill="#f4a8a0" opacity=".55"/><circle cx="12" cy="-16" r="3.400" fill="#f4a8a0" opacity=".55"/>
<path d="M-19-6q19 9 38 0l2 7q-21 11-42 0Z" fill="${scarf}" stroke="rgba(0,0,0,.4)" stroke-width="1"/><path d="M11 0l4 17 7-2-3-15Z" fill="${scarf}" stroke="rgba(0,0,0,.4)" stroke-width="1"/>
<ellipse cx="-11" cy="22" rx="8.500" ry="4.600" fill="${fur}" stroke="rgba(0,0,0,.35)" stroke-width="1"/><ellipse cx="11" cy="22" rx="8.500" ry="4.600" fill="${fur}" stroke="rgba(0,0,0,.35)" stroke-width="1"/>
${acorn ? `<g transform="translate(0 12)"><ellipse cx="0" cy="4" rx="9" ry="8" fill="#f0c04a" stroke="#9a6f1a" stroke-width="1.400"/><path d="M-9.500-1a9.500 6 0 0 1 19 0Z" fill="#b8862e" stroke="#7a560f" stroke-width="1.200"/><path d="M0-6v-5" stroke="#7a560f" stroke-width="2" stroke-linecap="round"/><ellipse cx="-3" cy="3" rx="1.800" ry="3.200" fill="#fff6c4" opacity=".7"/></g>` : ''}</g>`;
}

/** Hoppelstumpf: a forest with light rays, a big stump with a rabbit and the golden acorn, rabbit friends */
export function hoppelLid(): string {
  const id = 'hl';
  const pine = (x: number, y: number, s: number, k: string) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${k}"><path d="M0-48 14-24H6l11 18H7l12 20H-19l12-20h-10L-6-24h-8Z"/><rect x="-3" y="14" width="6" height="8" fill="#3a2a18"/></g>`;
  let trees = '';
  for (let i = 0; i < 9; i++) trees += pine(i * 44 - 4 + (i % 2) * 10, 126, 1.5 + (i % 3) * 0.2, '#2b5a34');
  for (let i = 0; i < 8; i++) trees += pine(i * 48 + 12, 150, 1.8, '#1f4a2a');
  const rays = [40, 120, 200, 280].map((x) => `<path d="M${x} 0 L${x + 40} 0 L${x - 20} 240 L${x - 90} 240Z" fill="#fff6c4" opacity=".07"/>`).join('');
  const fly = Array.from({ length: 16 }, (_, i) => `<circle cx="${(i * 71 + 20) % 330}" cy="${((i * 47) % 130) + 70}" r="${i % 3 ? 1.2 : 2}" fill="#fff2a0" opacity=".85"/>`).join('');
  const mush = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="-2" width="6" height="12" rx="2" fill="#f4ead4" stroke="rgba(0,0,0,.3)" stroke-width=".8"/><path d="M-12 -1a12 10 0 0 1 24 0Z" fill="#c4453c" stroke="rgba(0,0,0,.35)" stroke-width="1"/><circle cx="-4" cy="-6" r="1.800" fill="#fff"/><circle cx="4" cy="-4" r="1.500" fill="#fff"/></g>`;
  const fern = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r})" fill="none" stroke="#6fa550" stroke-width="2.4" stroke-linecap="round"><path d="M0 0Q4-24 0-44"/><path d="M0-10 12-16M0-20 13-27M0-30 10-37M0-10-12-16M0-20-13-27M0-30-10-37"/></g>`;
  // the stump: top face with rings, side with bark
  const stump = `<g><ellipse cx="170" cy="214" rx="60" ry="9" fill="rgba(0,0,0,.4)"/><path d="M110 176v34q0 12 60 12t60-12v-34z" fill="#6b4423" stroke="#3a2210" stroke-width="1.600"/>${Array.from({ length: 11 }, (_, i) => `<path d="M${116 + i * 10.600} 182v${28 + (i % 3) * 3}" stroke="#4a2c14" stroke-width="1.400" opacity=".7"/>`).join('')}<ellipse cx="170" cy="176" rx="60" ry="15" fill="#c9965a" stroke="#6b4423" stroke-width="2"/>${[48, 38, 28, 18, 9].map((r, i) => `<ellipse cx="${170 + (i % 2 ? 1 : -1)}" cy="176" rx="${r}" ry="${r * 0.25}" fill="none" stroke="#9a6a36" stroke-width="1"/>`).join('')}</g>`;
  return `<svg viewBox="0 0 340 242" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
<linearGradient id="${id}bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c3f2a"/><stop offset=".6" stop-color="#3f7a3a"/><stop offset="1" stop-color="#7aa84e"/></linearGradient>
<radialGradient id="${id}glow" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#fff2a0" stop-opacity=".55"/><stop offset="1" stop-color="#fff2a0" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}plank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6a36"/><stop offset="1" stop-color="#6b4423"/></linearGradient></defs>
<rect width="340" height="242" fill="url(#${id}bg)"/>${rays}${trees}
<ellipse cx="170" cy="190" rx="210" ry="60" fill="#6f9f48"/><ellipse cx="170" cy="150" rx="140" ry="90" fill="url(#${id}glow)"/>
${fern(24, 226, -14)}${fern(316, 226, 14)}${fern(60, 236, 10)}${fern(284, 236, -8)}
${stump}${rabbit(170, 142, 1.05, '#f1e8d4', '#fff8e8', '#e0574a', true)}
${rabbit(64, 206, 0.62, '#f1e8d4', '#fff8e8', '#4f86c6')}${rabbit(276, 208, 0.62, '#e9d9bc', '#fff2d8', '#e8b43a')}${rabbit(118, 226, 0.46, '#f1e8d4', '#fff8e8', '#5fae6b')}
${mush(214, 214, 0.9)}${mush(228, 220, 0.6)}${mush(100, 218, 0.7)}${fly}
<g transform="translate(170 40) rotate(-1.200)"><path d="M-136-24h272l8 8v32l-8 8h-272l-8-8v-32Z" fill="rgba(0,0,0,.35)" transform="translate(0 5)"/><path d="M-136-24h272l8 8v32l-8 8h-272l-8-8v-32Z" fill="url(#${id}plank)" stroke="#3a2210" stroke-width="2"/>${[-12, 0, 12].map((y) => `<path d="M-132 ${y}q40-4 80 0t90 0 92-2" stroke="#4a2c14" stroke-width=".9" fill="none" opacity=".5"/>`).join('')}<circle cx="-128" cy="-14" r="2.600" fill="#3a2210"/><circle cx="128" cy="-14" r="2.600" fill="#3a2210"/><circle cx="-128" cy="14" r="2.600" fill="#3a2210"/><circle cx="128" cy="14" r="2.600" fill="#3a2210"/></g>
<g transform="translate(170 40) rotate(-1.200)">${logo('HOPPELSTUMPF', 0, 11, 29.500, '#fff3d0', '#3a2210', '#241406', 0.6)}</g>
${badge(296, 126, '2–4', '#2f5a34', 1.65)}${frame('#f2d98a')}</svg>`;
}

/** one drawn Farbblitz card (50 × 80 units), centred on its own middle */
function fbCard(x: number, y: number, rot: number, color: string, label: string, sc: number): string {
  const wild = label === 'wild';
  const q = ['#c4453c', '#e2b04a', '#3a6fc4', '#2f8a52'];
  const oval = wild
    ? `<clipPath id="fbc${Math.round(x)}${Math.round(y)}"><ellipse cx="0" cy="0" rx="15" ry="26" transform="rotate(28)"/></clipPath><g clip-path="url(#fbc${Math.round(x)}${Math.round(y)})"><rect x="-20" y="-30" width="20" height="30" fill="${q[0]}"/><rect x="0" y="-30" width="20" height="30" fill="${q[1]}"/><rect x="-20" y="0" width="20" height="30" fill="${q[2]}"/><rect x="0" y="0" width="20" height="30" fill="${q[3]}"/></g>`
    : `<ellipse cx="0" cy="0" rx="15" ry="26" fill="#fff6e6" transform="rotate(28)"/><text y="10" text-anchor="middle" font-family="${SERIF}" font-size="30" font-weight="800" fill="${color}">${label}</text>`;
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${sc})"><rect x="-25.600" y="-39" width="51.200" height="80" rx="6" fill="rgba(0,0,0,.35)"/><rect x="-25" y="-40" width="50" height="80" rx="6" fill="#fff6e6"/><rect x="-22.600" y="-37.600" width="45.200" height="75.200" rx="4" fill="${wild ? '#241d18' : color}"/>${oval}</g>`;
}

/** Farbblitz: a fan of cards in front of a bolt, on a dark colourful burst (portrait tuck box, 124 × 176) */
export function farbblitzLid(): string {
  const id = 'fl';
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a0 = (i / 12) * Math.PI * 2, a1 = a0 + Math.PI / 12;
    return `<path d="M62 100L${R(62 + 220 * Math.cos(a0))} ${R(100 + 220 * Math.sin(a0))}L${R(62 + 220 * Math.cos(a1))} ${R(100 + 220 * Math.sin(a1))}Z" fill="${['#c4453c', '#e2b04a', '#3a6fc4', '#2f8a52'][i % 4]}" opacity=".22"/>`;
  }).join('');
  return `<svg viewBox="0 0 124 176" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
<radialGradient id="${id}bg" cx=".5" cy=".56" r=".75"><stop offset="0" stop-color="#2d3e66"/><stop offset="1" stop-color="#0f1626"/></radialGradient>
<filter id="${id}s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity=".55"/></filter></defs>
<rect width="124" height="176" fill="url(#${id}bg)"/>${rays}
<path d="M72 46 36 108h26l-9 38 40-56H70Z" fill="#ffd34a" stroke="#8a5a0a" stroke-width="2" stroke-linejoin="round" opacity=".95"/>
<g filter="url(#${id}s)">${fbCard(62, 112, -34, '#3a6fc4', '9', 0.62)}${fbCard(62, 112, -17, '#2f8a52', '2', 0.62)}${fbCard(62, 112, 0, '#c4453c', '7', 0.62)}${fbCard(62, 112, 17, '#e2b04a', '5', 0.62)}${fbCard(62, 112, 34, '#fff', 'wild', 0.62)}</g>
${logo('FARBBLITZ', 62, 34, 17.500, '#fff3d6', '#14203a', '#070b14', 0.4)}
${badge(94, 148, '2–6', '#14203a', 1.05)}${frame('#f2d98a', 124, 176, 0.62)}</svg>`;
}

/** Orakel: a night sky with a golden ringed orb and rays (portrait tuck box, 124 × 176); "NEU" ribbon */
export function orakelLid(): string {
  const id = 'ol';
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return `<path d="M62 96L${R(62 + 160 * Math.cos(a - 0.04))} ${R(96 + 160 * Math.sin(a - 0.04))}L${R(62 + 160 * Math.cos(a + 0.04))} ${R(96 + 160 * Math.sin(a + 0.04))}Z" fill="#e2b86a" opacity="${i % 2 ? 0.1 : 0.18}"/>`;
  }).join('');
  const stars = Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 53 + 11) % 120 + 2}" cy="${(i * 37 + 7) % 170 + 3}" r="${i % 5 ? 0.6 : 1.2}" fill="#fff" opacity="${0.35 + (i % 4) * 0.2}"/>`).join('');
  return `<svg viewBox="0 0 124 176" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
<radialGradient id="${id}bg" cx=".5" cy=".55" r=".8"><stop offset="0" stop-color="#5a2f9a"/><stop offset=".6" stop-color="#2a1458"/><stop offset="1" stop-color="#0d0620"/></radialGradient>
<radialGradient id="${id}orb" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fff0b8"/><stop offset=".5" stop-color="#e2b04a"/><stop offset="1" stop-color="#8a5a12"/></radialGradient>
<radialGradient id="${id}glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".6"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs>
<rect width="124" height="176" fill="url(#${id}bg)"/>${rays}${stars}
<circle cx="62" cy="96" r="58" fill="url(#${id}glow)"/>
<path d="M14 150V92q0-62 48-62t48 62v58" fill="none" stroke="#e2b86a" stroke-width="1.200" opacity=".6"/><path d="M20 150V94q0-56 42-56t42 56v56" fill="none" stroke="#e2b86a" stroke-width=".7" opacity=".5"/>
<ellipse cx="62" cy="96" rx="42" ry="12" fill="none" stroke="#8a5a12" stroke-width="5" transform="rotate(-18 62 96)"/>
<circle cx="62" cy="96" r="22" fill="url(#${id}orb)" stroke="#6a440c" stroke-width="1.400"/><ellipse cx="55" cy="87" rx="7" ry="4.500" fill="#fff" opacity=".45" transform="rotate(-30 55 87)"/>
<path d="M20 90a42 12 0 0 1 84 12" fill="none" stroke="#f2d98a" stroke-width="3.400" transform="rotate(-18 62 96)" clip-path="url(#${id}front)"/>
<ellipse cx="62" cy="96" rx="42" ry="12" fill="none" stroke="#f2d98a" stroke-width="3" stroke-dasharray="66 66" stroke-dashoffset="-66" transform="rotate(-18 62 96)"/>
<path d="M62 52v-9M62 140v9M18 96h-9M106 96h9" stroke="#f2d98a" stroke-width="1.600" stroke-linecap="round"/>
${logo('ORAKEL', 62, 28, 21, '#ffe9a8', '#2a1458', '#0d0620', 1)}
<g transform="translate(96 66) rotate(14)"><path d="M-21-6h42l-5 6 5 6h-42l5-6Z" fill="#c8553d" stroke="#5a1a0e" stroke-width="1"/><text y="3" text-anchor="middle" font-family="${SERIF}" font-size="8.500" font-weight="800" letter-spacing=".6" fill="#fff3d6">NEU</text></g>
${badge(30, 148, '3–6', '#2a1458', 1.05)}${frame('#e2b86a', 124, 176, 0.62)}</svg>`;
}

/** Pecunia non olet: the tavern wall, a marble latrine bench with three Romans in laurels and stacks of coins */
export function pecuniaLid(): string {
  const id = 'pl';
  const guest = (x: number, toga: string) =>
    `<g transform="translate(${x} 150)"><path d="M-30 34C-30 4-16-6 0-6S30 4 30 34Z" fill="${toga}" stroke="rgba(0,0,0,.35)"/><path d="M-20 -2L8 34H-8L-27 8Z" fill="#fff" opacity=".22"/><circle cy="-26" r="19" fill="#efd3ae" stroke="rgba(0,0,0,.35)"/><path d="M-19-27C-21-44-9-51 0-51S21-44 19-27C13-36 6-32 0-40C-7-32-13-36-19-27Z" fill="#6b4a2a"/><g fill="#e8b43a" stroke="#8a6412" stroke-width=".6">${[-1, 1]
      .map((s) => [0, 1, 2, 3].map((i) => `<ellipse cx="${s * (20 - i * 4.4)}" cy="${-30 - i * 5.4}" rx="6" ry="2.6" transform="rotate(${s * (68 - i * 17)} ${s * (20 - i * 4.4)} ${-30 - i * 5.4})"/>`).join(''))
      .join('')}</g><circle cx="-6" cy="-24" r="2" fill="#3a170c"/><circle cx="6" cy="-24" r="2" fill="#3a170c"/><path d="M-6-15Q0-11 6-15" fill="none" stroke="#3a170c" stroke-width="1.6" stroke-linecap="round"/></g>`;
  const coins = (x: number, n: number) =>
    Array.from({ length: n }, (_, i) => `<ellipse cx="${x}" cy="${226 - i * 6}" rx="17" ry="6" fill="#f2c24e" stroke="#8a6412" stroke-width="1.4"/>`).join('');
  const hole = (x: number) => `<ellipse cx="${x}" cy="189" rx="24" ry="6" fill="#3a2414"/><path d="M${x - 4} 194h8v18a4 4 0 0 1-8 0Z" fill="#3a2414"/>`;
  return `<svg viewBox="0 0 340 242" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2ad72"/><stop offset="1" stop-color="#c7804c"/></linearGradient></defs>
<rect width="340" height="242" fill="url(#${id}w)"/><rect width="340" height="78" fill="#8c2a1b"/><rect y="78" width="340" height="5" fill="#f2be76"/><rect y="188" width="340" height="54" fill="#922f20"/><rect y="183" width="340" height="5" fill="#f2be76"/>
${[26, 306].map((x) => `<rect x="${x}" width="9" height="242" fill="#7a2015"/><rect x="${x + 3}" width="2" height="242" fill="#f1c474"/>`).join('')}
${guest(100, '#2f6fb8')}${guest(170, '#f4ecd8')}${guest(240, '#4f7f3a')}
<rect x="46" y="182" width="248" height="16" rx="3" fill="#f8f2e4" stroke="rgba(0,0,0,.35)"/><rect x="54" y="198" width="232" height="26" fill="#d8ccb0" stroke="rgba(0,0,0,.3)"/>
${hole(100)}${hole(170)}${hole(240)}${coins(62, 5)}${coins(282, 3)}
<g transform="translate(170 40)">${logo('PECUNIA', 0, 8, 40, '#ffefc9', '#5a150c', '#2c0a05', 4)}</g>
<text x="170" y="70" text-anchor="middle" font-family="${SERIF}" font-size="13" font-weight="700" letter-spacing="6" fill="#f2be76">NON OLET</text>
${badge(300, 126, '2–6', '#8c2a1b', 1.2)}${frame('#f2be76')}</svg>`;
}
