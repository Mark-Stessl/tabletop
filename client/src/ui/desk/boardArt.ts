// Little drawings of each game's board (shown inside the open box on the desktop landing) and card faces
// (fanned out of the tuck boxes). Plain SVG strings, viewBox 200 × 140, so the preview page and the app share them.

const R = (n: number) => Math.round(n * 100) / 100;

/** Mensch ärgere dich nicht: the cross-shaped track, four houses, four home lanes */
export function menschBoard(): string {
  const S = 11.4; // cell size, board 125.4 wide
  const ox = 100 - (11 * S) / 2;
  const oy = 70 - (11 * S) / 2;
  const cx = (c: number) => ox + c * S + S / 2;
  const cy = (r: number) => oy + r * S + S / 2;
  const col = { red: '#c4453c', blue: '#3a6fc4', green: '#2f8a52', yellow: '#e2b04a' };
  const track = new Set<string>();
  for (let i = 0; i <= 4; i++) {
    [4, 6].forEach((c) => {
      track.add(`${c},${i}`);
      track.add(`${c},${10 - i}`);
      track.add(`${i},${c}`);
      track.add(`${10 - i},${c}`);
    });
  }
  [[5, 0], [5, 10], [0, 5], [10, 5]].forEach(([c, r]) => track.add(`${c},${r}`));
  const lane: Record<string, string> = {};
  for (let i = 1; i <= 4; i++) {
    lane[`5,${i}`] = col.blue;
    lane[`${i},5`] = col.red;
    lane[`${10 - i},5`] = col.green;
    lane[`5,${10 - i}`] = col.yellow;
  }
  const start: Record<string, string> = { '0,4': col.red, '6,0': col.blue, '10,6': col.green, '4,10': col.yellow };
  let s = '';
  // board and a wooden frame
  s += `<rect x="${R(ox - 5)}" y="${R(oy - 5)}" width="${R(11 * S + 10)}" height="${R(11 * S + 10)}" rx="4" fill="#c79a5b"/>`;
  s += `<rect x="${R(ox - 2.5)}" y="${R(oy - 2.5)}" width="${R(11 * S + 5)}" height="${R(11 * S + 5)}" rx="2.5" fill="#f4e8c8"/>`;
  // houses: small coloured pads in the four corners, four holes each
  const hs = 2.7 * S;
  const houses: [number, number, string][] = [[0, 0, col.red], [1, 0, col.blue], [1, 1, col.green], [0, 1, col.yellow]];
  houses.forEach(([i, j, k]) => {
    const hx = i === 0 ? ox + 0.8 : ox + 11 * S - 0.8 - hs;
    const hy = j === 0 ? oy + 0.8 : oy + 11 * S - 0.8 - hs;
    s += `<rect x="${R(hx)}" y="${R(hy)}" width="${R(hs)}" height="${R(hs)}" rx="3.4" fill="${k}" stroke="rgba(0,0,0,.3)" stroke-width=".6"/>`;
    [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]].forEach(([dx, dy]) => {
      s += `<circle cx="${R(hx + dx * hs)}" cy="${R(hy + dy * hs)}" r="${R(S * 0.27)}" fill="#fff6e0" stroke="rgba(0,0,0,.35)" stroke-width=".5"/>`;
    });
  });
  // track, lanes, starts
  for (let r = 0; r < 11; r++) {
    for (let c = 0; c < 11; c++) {
      const k = `${c},${r}`;
      if (lane[k]) s += `<circle cx="${R(cx(c))}" cy="${R(cy(r))}" r="${R(S * 0.4)}" fill="${lane[k]}" stroke="rgba(0,0,0,.35)" stroke-width=".5"/>`;
      else if (track.has(k)) {
        s += `<circle cx="${R(cx(c))}" cy="${R(cy(r))}" r="${R(S * 0.4)}" fill="${start[k] ?? '#fff6e0'}" stroke="rgba(0,0,0,.4)" stroke-width=".5"/>`;
      }
    }
  }
  // a few pieces on the track, so it looks played
  const piece = (c: number, r: number, k: string) =>
    `<g><ellipse cx="${R(cx(c))}" cy="${R(cy(r) + 2.4)}" rx="3.2" ry="1.3" fill="rgba(0,0,0,.3)"/><path d="M${R(cx(c))} ${R(cy(r) - 4.6)}a2 2 0 0 1 1 3.7c1.3.9 2 2.2 2.1 3.7h-6.2c.1-1.5.8-2.8 2.1-3.7a2 2 0 0 1 1-3.7Z" fill="${k}" stroke="rgba(0,0,0,.55)" stroke-width=".5"/></g>`;
  s += piece(4, 2, col.blue) + piece(8, 4, col.green) + piece(6, 8, col.yellow) + piece(2, 6, col.red) + piece(1.0, 4, col.red) + piece(6, 1, col.blue);
  return `<svg viewBox="0 0 200 140" aria-hidden="true">${s}</svg>`;
}

/** Stadtgold: a ring of lots with a colour band on the outer edge, a city in the middle */
export function stadtgoldBoard(): string {
  const B = 126; // board size
  const x0 = 100 - B / 2;
  const y0 = 70 - B / 2;
  const K = 17; // corner and lot depth
  const N = 9;
  const cell = (B - 2 * K) / N;
  const bands = ['#b5533c', '#b5533c', '#5b9bd5', '#5b9bd5', '#5b9bd5', '#d4778a', '#d4778a', '#d9a441', '#d9a441', '#7a8a3a', '#7a8a3a', '#7a8a3a', '#7a3f77', '#7a3f77', '#2a9d8f', '#2a9d8f', '#2a9d8f', '#4a5d7a', '#4a5d7a', '#c8553d', '#c8553d', '#2f6f9f', '#2f6f9f', '#2f6f9f', '#3c8d5a', '#3c8d5a', '#e07a2f', '#e07a2f', '#b5476b', '#b5476b', '#d9a521', '#d9a521', '#7b4fa3', '#7b4fa3', '#4a5d7a', '#4a5d7a'];
  let s = '';
  s += `<rect x="${x0 - 4}" y="${y0 - 4}" width="${B + 8}" height="${B + 8}" rx="4" fill="#1b2a52"/>`;
  s += `<rect x="${x0}" y="${y0}" width="${B}" height="${B}" rx="2" fill="#e9ddb8"/>`;
  // four sides, each drawn for the bottom edge and rotated
  const side = (rot: number, bandOffset: number) => {
    let g = '';
    for (let i = 0; i < N; i++) {
      const lx = x0 + K + i * cell;
      const ly = y0 + B - K;
      g += `<rect x="${R(lx)}" y="${R(ly)}" width="${R(cell)}" height="${K}" fill="#f2e8c8" stroke="#1b2a52" stroke-width=".5"/>`;
      const isStation = i === 4;
      if (isStation) {
        g += `<g transform="translate(${R(lx + cell / 2)} ${R(ly + K / 2)})"><rect x="-3.2" y="-3" width="6.4" height="4.6" rx="1" fill="#1b2a52"/><rect x="-2.2" y="-2.2" width="1.9" height="1.6" fill="#f2e8c8"/><rect x=".3" y="-2.2" width="1.9" height="1.6" fill="#f2e8c8"/><circle cx="-2" cy="2.4" r=".9" fill="#1b2a52"/><circle cx="2" cy="2.4" r=".9" fill="#1b2a52"/></g>`;
      } else {
        g += `<rect x="${R(lx)}" y="${R(ly + K - 4.6)}" width="${R(cell)}" height="4.6" fill="${bands[(bandOffset + i) % bands.length]}" stroke="#1b2a52" stroke-width=".5"/>`;
        g += `<rect x="${R(lx + cell / 2 - 1.5)}" y="${R(ly + 3.2)}" width="3" height="3.6" fill="#1b2a52" opacity=".55"/><path d="M${R(lx + cell / 2 - 2.2)} ${R(ly + 3.4)}l2.2-2.2 2.2 2.2Z" fill="#1b2a52" opacity=".55"/>`;
      }
    }
    return `<g transform="rotate(${rot} 100 70)">${g}</g>`;
  };
  s += side(0, 0) + side(90, 9) + side(180, 18) + side(270, 27);
  // corners
  const corner = (cx0: number, cy0: number, label: string, fill: string) =>
    `<rect x="${R(cx0)}" y="${R(cy0)}" width="${K}" height="${K}" fill="${fill}" stroke="#1b2a52" stroke-width=".6"/><text x="${R(cx0 + K / 2)}" y="${R(cy0 + K / 2 + 2.2)}" text-anchor="middle" font-family="Palatino Linotype,Palatino,Georgia,serif" font-size="6.4" font-weight="700" fill="#1b2a52">${label}</text>`;
  s += corner(x0, y0, 'FREI', '#f2e8c8') + corner(x0 + B - K, y0, 'GO', '#e6bd6e') + corner(x0 + B - K, y0 + B - K, 'BANK', '#f2e8c8') + corner(x0, y0 + B - K, 'TURM', '#f2e8c8');
  // the middle: a skyline, a banner, a gold coin
  const ix = x0 + K, iy = y0 + K, iw = B - 2 * K;
  s += `<rect x="${R(ix)}" y="${R(iy)}" width="${R(iw)}" height="${R(iw)}" fill="#cfe0d0"/>`;
  s += `<rect x="${R(ix)}" y="${R(iy + iw * 0.62)}" width="${R(iw)}" height="${R(iw * 0.38)}" fill="#b9d0bd"/>`;
  const bld = (x: number, w: number, h: number, k: string) => {
    let t = `<rect x="${R(ix + x)}" y="${R(iy + iw * 0.7 - h)}" width="${w}" height="${h}" fill="${k}"/>`;
    for (let yy = 4; yy < h - 3; yy += 5) for (let xx = 2.5; xx < w - 2; xx += 4.2) t += `<rect x="${R(ix + x + xx)}" y="${R(iy + iw * 0.7 - h + yy)}" width="1.7" height="2.2" fill="#f6e2a0" opacity=".85"/>`;
    return t;
  };
  s += bld(8, 14, 34, '#3a4c7a') + bld(24, 12, 24, '#7a4a3a') + bld(38, 16, 44, '#2a3a63') + bld(56, 13, 28, '#8a5a3c') + bld(71, 14, 38, '#3a4c7a');
  s += `<path d="M${R(ix + 38 + 8)} ${R(iy + iw * 0.7 - 44)}l0 -7" stroke="#2a3a63" stroke-width="1"/><path d="M${R(ix + 38 + 8)} ${R(iy + iw * 0.7 - 51)}l5 1.6-5 1.6Z" fill="#c8553d"/>`;
  s += `<g transform="rotate(-14 100 ${R(iy + 20)})"><rect x="${R(ix + 8)}" y="${R(iy + 11)}" width="${R(iw - 16)}" height="17" rx="2" fill="#1b2a52"/><rect x="${R(ix + 10.5)}" y="${R(iy + 13.5)}" width="${R(iw - 21)}" height="12" rx="1" fill="none" stroke="#e6bd6e" stroke-width=".6"/><text x="100" y="${R(iy + 24)}" text-anchor="middle" font-family="Palatino Linotype,Palatino,Georgia,serif" font-size="10.4" font-weight="700" letter-spacing=".6" fill="#f2d98a">STADTGOLD</text></g>`;
  s += `<circle cx="${R(ix + iw - 14)}" cy="${R(iy + iw - 12)}" r="7.5" fill="#e6bd6e" stroke="#9a6f1a" stroke-width=".8"/><circle cx="${R(ix + iw - 14)}" cy="${R(iy + iw - 12)}" r="5.4" fill="none" stroke="#9a6f1a" stroke-width=".5"/><path d="M${R(ix + iw - 17)} ${R(iy + iw - 10)}v-3.4l3-2.4 3 2.4v3.4z" fill="none" stroke="#9a6f1a" stroke-width=".7"/>`;
  s += `<circle cx="${R(ix + 12)}" cy="${R(iy + iw - 12)}" r="4.4" fill="#e6bd6e" stroke="#9a6f1a" stroke-width=".6"/><circle cx="${R(ix + 19)}" cy="${R(iy + iw - 9.5)}" r="4.4" fill="#e6bd6e" stroke="#9a6f1a" stroke-width=".6"/>`;
  // two tokens
  const tok = (x: number, y: number, k: string) => `<ellipse cx="${R(x)}" cy="${R(y + 3)}" rx="3" ry="1.2" fill="rgba(0,0,0,.35)"/><circle cx="${R(x)}" cy="${R(y)}" r="3.3" fill="${k}" stroke="#1b2a52" stroke-width=".6"/><circle cx="${R(x - 1)}" cy="${R(y - 1.1)}" r="1" fill="#fff" opacity=".5"/>`;
  s += tok(x0 + K + cell * 2.5, y0 + B - K / 2 - 2.5, '#c8553d') + tok(x0 + K / 2 + 1, y0 + K + cell * 3.5, '#2f6f9f') + tok(x0 + K + cell * 6.2, y0 + K / 2 - 2.5, '#3c8d5a');
  return `<svg viewBox="0 0 200 140" aria-hidden="true">${s}</svg>`;
}

/** Hoppelstumpf: a clearing around a tree stump, a ring of stones, four burrows, the golden acorn */
export function hoppelBoard(): string {
  const cx = 100, cy = 70;
  let s = '';
  s += `<rect x="30" y="4" width="140" height="132" rx="10" fill="#4f7a3a"/>`;
  s += `<rect x="30" y="4" width="140" height="132" rx="10" fill="none" stroke="#2d4a22" stroke-width="2"/>`;
  // grass tufts
  for (let i = 0; i < 46; i++) {
    const a = (i * 137.5 * Math.PI) / 180;
    const rr = 20 + ((i * 53) % 52);
    const x = cx + Math.cos(a) * rr * 1.2, y = cy + Math.sin(a) * rr * 0.95;
    if (x < 38 || x > 162 || y < 12 || y > 128) continue;
    s += `<path d="M${R(x - 2)} ${R(y + 1.5)}l1.2-3.4 .8 3.4 1-3.8 1 3.8 .8-3.2 1.2 3.2" fill="none" stroke="#6b9a4c" stroke-width=".8" stroke-linecap="round"/>`;
  }
  // clearing
  s += `<circle cx="${cx}" cy="${cy}" r="56" fill="#7da35a"/><circle cx="${cx}" cy="${cy}" r="56" fill="none" stroke="#4a6e33" stroke-width="1.2"/>`;
  // stepping stones ring
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const x = cx + Math.cos(a) * 41, y = cy + Math.sin(a) * 41;
    s += `<ellipse cx="${R(x)}" cy="${R(y + 1)}" rx="4.3" ry="3.6" fill="rgba(0,0,0,.22)"/><ellipse cx="${R(x)}" cy="${R(y)}" rx="4.1" ry="3.4" fill="${i % 7 === 0 ? '#f2d98a' : '#d9cfb4'}" stroke="#8a7f62" stroke-width=".5" transform="rotate(${R((a * 180) / Math.PI)} ${R(x)} ${R(y)})"/>`;
  }
  // burrows with a rabbit peeking out
  const rab = ['#4f86c6', '#e0574a', '#5fae6b', '#e8b43a'];
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([dx, dy], i) => {
    const x = cx + dx * 66, y = cy + dy * 52;
    s += `<ellipse cx="${R(x)}" cy="${R(y + 4)}" rx="11" ry="6.4" fill="#3a2a18"/><ellipse cx="${R(x)}" cy="${R(y + 3.2)}" rx="9.4" ry="5" fill="#1d130a"/>`;
    s += `<g transform="translate(${R(x)} ${R(y)})"><ellipse cx="-2.4" cy="-6.8" rx="1.6" ry="4.4" fill="${rab[i]}" transform="rotate(-10 -2.4 -6.8)"/><ellipse cx="2.4" cy="-6.8" rx="1.6" ry="4.4" fill="${rab[i]}" transform="rotate(10 2.4 -6.8)"/><circle cx="0" cy="-1.2" r="4.6" fill="${rab[i]}" stroke="rgba(0,0,0,.4)" stroke-width=".5"/><circle cx="-1.6" cy="-1.6" r=".7" fill="#1d130a"/><circle cx="1.6" cy="-1.6" r=".7" fill="#1d130a"/><ellipse cx="0" cy="-.1" rx="1" ry=".7" fill="#f6c6c0"/></g>`;
  });
  // the stump seen from above: bark, rings, golden acorn
  s += `<circle cx="${cx}" cy="${cy + 2}" r="27" fill="rgba(0,0,0,.28)"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="26" fill="#6b4423"/><circle cx="${cx}" cy="${cy}" r="23" fill="#c9965a"/>`;
  [20, 16.5, 13, 9.5].forEach((rr, i) => (s += `<circle cx="${cx + (i % 2 ? 0.6 : -0.4)}" cy="${cy}" r="${rr}" fill="none" stroke="#9a6a36" stroke-width=".7"/>`));
  s += `<path d="M${cx + 2} ${cy}L${cx + 22} ${cy - 6}" stroke="#8a5a2a" stroke-width=".6" fill="none"/><path d="M${cx + 1} ${cy}L${cx + 20} ${cy + 7}" stroke="#8a5a2a" stroke-width=".6" fill="none"/>`;
  s += `<g transform="translate(${cx} ${cy - 1})"><ellipse cx="0" cy="2.6" rx="6" ry="5.2" fill="#e8b43a" stroke="#9a6f1a" stroke-width=".7"/><path d="M-6.4 -.6a6.4 4 0 0 1 12.8 0Z" fill="#b8862e" stroke="#7a560f" stroke-width=".6"/><path d="M0 -4.6v-2.4" stroke="#7a560f" stroke-width="1" stroke-linecap="round"/><ellipse cx="-2" cy="2" rx="1.2" ry="2" fill="#fff3c4" opacity=".7"/></g>`;
  // mushrooms and a leaf
  const mush = (x: number, y: number) => `<g transform="translate(${x} ${y})"><rect x="-.9" y="0" width="1.8" height="3.2" fill="#f4ead4"/><path d="M-3.6 .4a3.6 3 0 0 1 7.2 0Z" fill="#c4453c"/><circle cx="-1.2" cy="-.8" r=".55" fill="#fff"/><circle cx="1.4" cy="-.4" r=".5" fill="#fff"/></g>`;
  s += mush(44, 36) + mush(48, 40) + mush(150, 106) + `<path d="M154 28c4-4 9-3 11 1-4 4-9 4-11-1Z" fill="#c8791f"/><path d="M154.4 28.4l9 .6" stroke="#8a4f10" stroke-width=".5"/>`;
  return `<svg viewBox="0 0 200 140" aria-hidden="true">${s}</svg>`;
}

/** Farbblitz: a card face with a white slanted oval; a number card, or the "choose a colour" card ('wild') */
export function farbblitzCard(color: string, label: string): string {
  if (label === 'wild') {
    const q = ['#c4453c', '#e2b04a', '#2f8a52', '#3a6fc4'];
    return `<svg viewBox="0 0 50 80" aria-hidden="true"><defs><clipPath id="fb-wild"><ellipse cx="25" cy="40" rx="15" ry="26" transform="rotate(28 25 40)"/></clipPath></defs><rect x="1" y="1" width="48" height="78" rx="5.5" fill="#fff6e6"/><rect x="3.4" y="3.4" width="43.2" height="73.2" rx="3.6" fill="#241d18"/><ellipse cx="25" cy="40" rx="16.2" ry="27.2" fill="#fff6e6" transform="rotate(28 25 40)"/><g clip-path="url(#fb-wild)"><rect x="5" y="8" width="20" height="32" fill="${q[0]}"/><rect x="25" y="8" width="20" height="32" fill="${q[1]}"/><rect x="5" y="40" width="20" height="32" fill="${q[3]}"/><rect x="25" y="40" width="20" height="32" fill="${q[2]}"/></g><ellipse cx="25" cy="40" rx="15" ry="26" fill="none" stroke="#241d18" stroke-width=".6" transform="rotate(28 25 40)"/></svg>`;
  }
  const mark = `<text x="25" y="51" text-anchor="middle" font-family="Palatino Linotype,Palatino,Georgia,serif" font-size="30" font-weight="700" fill="${color}">${label}</text>`;
  const corner = `<text x="6.5" y="13.5" font-family="Palatino Linotype,serif" font-size="9" font-weight="700" fill="#fff">${label}</text>`;
  return `<svg viewBox="0 0 50 80" aria-hidden="true"><rect x="1" y="1" width="48" height="78" rx="5.5" fill="#fff6e6"/><rect x="3.4" y="3.4" width="43.2" height="73.2" rx="3.6" fill="${color}"/><ellipse cx="25" cy="40" rx="15" ry="26" fill="#fff6e6" transform="rotate(28 25 40)"/>${mark}${corner}</svg>`;
}

/** Pecunia: a marble latrine with three seats, the queue of guest cards below and a few coins */
export function pecuniaBoard(): string {
  let s = `<rect x="14" y="6" width="172" height="128" rx="10" fill="#662115" stroke="#ce8b40" stroke-width="3"/><rect x="26" y="16" width="148" height="56" rx="6" fill="#eed8ac" stroke="#8c5a2a" stroke-width="2"/>`;
  for (const x of [54, 100, 146]) s += `<circle cx="${x}" cy="40" r="15" fill="#e7c182"/><circle cx="${x}" cy="40" r="10" fill="#31180e"/><rect x="${x - 3}" y="50" width="6" height="14" rx="3" fill="#31180e"/>`;
  ['#80211d', '#175452', '#77401f', '#57315e', '#175452'].forEach((c, i) => {
    s += `<g transform="translate(${32 + i * 28} 82)"><rect width="22" height="32" rx="3" fill="${c}" stroke="#f2be76"/><circle cx="11" cy="13" r="6" fill="#efd3ae"/><path d="M3 28q8-10 16 0z" fill="#fff" opacity=".7"/></g>`;
  });
  for (const x of [40, 56, 144, 160]) s += `<circle cx="${x}" cy="124" r="6" fill="#f2c24e" stroke="#8a6412" stroke-width="1.5"/>`;
  return `<svg viewBox="0 0 200 140" aria-hidden="true">${s}</svg>`;
}
