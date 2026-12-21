// Phones: instead of a 3D board behind the menus, each game shows the lid of its own game box: a gold
// frame, sun rays, a gold medallion with the game's pieces and its name on a gold plate. Still, with a
// light passing over it now and then. The art is a fixed SVG string built here (no outside input).

const shape = {
  pawn: (c: string) =>
    `<circle cx="50" cy="26" r="13" fill="${c}"/><path d="M38 44 Q50 36 62 44 L68 82 Q50 90 32 82 Z" fill="${c}"/><ellipse cx="50" cy="84" rx="22" ry="7" fill="${c}"/><circle cx="45" cy="21" r="4" fill="#fff" opacity=".35"/>`,
  coin: (c: string) =>
    `<circle cx="50" cy="50" r="34" fill="${c}"/><circle cx="50" cy="50" r="25" fill="none" stroke="#0004" stroke-width="4"/><text x="50" y="62" font-size="32" font-weight="800" text-anchor="middle" fill="#0005" font-family="Georgia,serif">T</text>`,
  house: (c: string) => `<path d="M22 50 L50 24 L78 50 V82 H22 Z" fill="${c}"/><rect x="43" y="60" width="14" height="22" fill="#0004"/><rect x="28" y="56" width="9" height="9" fill="#f3d27a" opacity=".8"/>`,
  card: (c: string) => `<rect x="26" y="16" width="48" height="68" rx="8" fill="${c}"/><rect x="32" y="22" width="36" height="56" rx="5" fill="none" stroke="#fff6" stroke-width="3"/>`,
  bolt: (c: string) => `<path d="M56 10 L26 56 H48 L40 90 L74 42 H52 Z" fill="${c}" stroke="#7a5200" stroke-width="2"/>`,
  rabbit: (c: string) =>
    `<ellipse cx="40" cy="26" rx="7" ry="20" fill="${c}"/><ellipse cx="60" cy="26" rx="7" ry="20" fill="${c}"/><ellipse cx="40" cy="27" rx="3" ry="13" fill="#f4b6c2"/><ellipse cx="60" cy="27" rx="3" ry="13" fill="#f4b6c2"/><circle cx="50" cy="56" r="20" fill="${c}"/><circle cx="43" cy="53" r="2.5" fill="#333"/><circle cx="57" cy="53" r="2.5" fill="#333"/><ellipse cx="50" cy="82" rx="24" ry="10" fill="${c}"/>`,
  acorn: (c: string) => `<path d="M30 44 Q50 26 70 44 Z" fill="#6b4423"/><rect x="48" y="24" width="4" height="10" fill="#6b4423"/><path d="M33 44 H67 Q66 74 50 84 Q34 74 33 44 Z" fill="${c}"/>`,
  stump: (c: string) =>
    `<path d="M28 40 H72 V80 Q50 88 28 80 Z" fill="${c}"/><ellipse cx="50" cy="40" rx="22" ry="8" fill="#d9b27a"/><ellipse cx="50" cy="40" rx="12" ry="4" fill="none" stroke="#8a6a3a" stroke-width="2"/>`,
  orb: (c: string) => `<circle cx="50" cy="46" r="28" fill="${c}"/><circle cx="40" cy="36" r="8" fill="#fff5"/><path d="M30 76 H70 L64 88 H36 Z" fill="#c9a24a"/>`,
  croc: (c: string) => `<path d="M14 52 Q10 38 24 32 C20 10 40 6 50 24 C62 4 84 12 80 34 Q92 42 86 56 L82 72 Q50 90 18 66Z" fill="${c}"/><path d="M16 56 Q50 34 84 56 V66 Q50 88 16 64Z" fill="#123653"/><path d="M22 56 l5 11 5-10 M68 56 l5 10 5-11" fill="#fff"/><circle cx="38" cy="30" r="6" fill="#fff"/><circle cx="62" cy="30" r="6" fill="#fff"/><circle cx="39" cy="31" r="3" fill="#09131a"/><circle cx="61" cy="31" r="3" fill="#09131a"/>`,
  castle: (c: string) => `<path d="M16 84V36h10v10h10V36h10v10h8V36h10v10h10V36h10v48Z" fill="${c}"/><path d="M42 84V66a8 8 0 0 1 16 0v18Z" fill="#0006"/><path d="M30 56h6v10h-6ZM64 56h6v10h-6Z" fill="#0005"/>`,
  ship: (c: string) => `<path d="M10 58 H90 L78 76 H24 Z" fill="${c}"/><rect x="34" y="40" width="28" height="18" fill="#e3f2ff"/><rect x="42" y="28" width="12" height="12" fill="${c}"/><path d="M10 86 Q30 78 50 86 T90 86" fill="none" stroke="#46b8ff" stroke-width="4"/>`,
  star: (c: string) => `<path d="M50 12 L60 40 L90 40 L66 58 L75 88 L50 70 L25 88 L34 58 L10 40 L40 40 Z" fill="${c}"/>`,
};
type Shape = keyof typeof shape;
const g = (s: Shape, c: string, x: number, y: number, k: number, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k}) translate(-50 -50)">${shape[s](c)}</g>`;

const LIDS: Record<string, { name: string; bg: [string, string]; medal: string; ink: string; art: string }> = {
  mensch: {
    name: 'Mensch',
    bg: ['#b3121f', '#4a050c'],
    medal: '#f4e7c8',
    ink: '#7a0c14',
    art: g('pawn', '#e23b3b', -34, 10, 0.5, -8) + g('pawn', '#2f7de1', -11, 4, 0.58) + g('pawn', '#2bb24c', 14, 6, 0.55, 6) + g('pawn', '#f2c230', 36, 12, 0.48, 10),
  },
  stadtgold: {
    name: 'Stadtgold',
    bg: ['#1b3264', '#060b1c'],
    medal: '#e8c46a',
    ink: '#13244a',
    art: g('house', '#13244a', -30, 8, 0.5) + g('house', '#2b4683', 0, -2, 0.7) + g('house', '#13244a', 30, 10, 0.45) + g('coin', '#f3d27a', 0, 34, 0.4),
  },
  farbblitz: {
    name: 'Farbblitz',
    bg: ['#17723f', '#062c17'],
    medal: '#f7f3e6',
    ink: '#0d4d29',
    art: g('card', '#e23b3b', -26, 10, 0.58, -20) + g('card', '#f2c230', -9, 4, 0.6, -7) + g('card', '#2f7de1', 9, 4, 0.6, 7) + g('card', '#2bb24c', 26, 10, 0.58, 20) + g('bolt', '#ffd23f', 0, -6, 0.5),
  },
  hoppel: {
    name: 'Hoppelstumpf',
    bg: ['#7fb6e0', '#2f5a2c'],
    medal: '#f6ecd4',
    ink: '#4b3418',
    art: g('stump', '#8a5a2b', -24, 14, 0.55) + g('rabbit', '#ffffff', 16, 2, 0.7) + g('acorn', '#c98a3c', 34, 30, 0.32),
  },
  crocodoc: {
    name: 'Schnappalarm',
    bg: ['#1b88b5', '#04243f'],
    medal: '#e9fbff',
    ink: '#0b3f5e',
    art: g('croc', '#46c431', 0, 4, 0.8),
  },
  seeschlacht: {
    name: 'Seeschlacht',
    bg: ['#0f3f78', '#020d1c'],
    medal: '#e3f2ff',
    ink: '#0b2f5e',
    art: g('ship', '#4a6f9a', 0, 2, 0.85),
  },
  zinnenwacht: {
    name: 'Zinnenwacht',
    bg: ['#4a4f55', '#0f1113'],
    medal: '#f0e6cf',
    ink: '#2b2f33',
    art: g('castle', '#8a929a', 0, 4, 0.85),
  },
  orakel: {
    name: 'Orakel',
    bg: ['#3a1670', '#0d0320'],
    medal: '#1c0c3a',
    ink: '#e8c46a',
    art: g('orb', '#7b2cff', 0, 4, 0.75) + g('star', '#e8c46a', -30, -22, 0.2) + g('star', '#e8c46a', 32, -14, 0.16) + g('star', '#e8c46a', 26, 30, 0.12),
  },
};

const CX = 195;
const CY = 300;
const rays = Array.from({ length: 24 }, (_, i) => {
  const a = (i * Math.PI) / 12;
  const b = ((i + 0.5) * Math.PI) / 12;
  return `<path d="M${CX} ${CY} L${CX + 900 * Math.cos(a)} ${CY + 900 * Math.sin(a)} L${CX + 900 * Math.cos(b)} ${CY + 900 * Math.sin(b)} Z"/>`;
}).join('');

function lidSvg(kind: string): string {
  const L = LIDS[kind] ?? LIDS.mensch!;
  const id = `lid-${kind}`;
  return `<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<defs>
<radialGradient id="${id}-bg" cx="50%" cy="36%" r="80%"><stop offset="0" stop-color="${L.bg[0]}"/><stop offset="1" stop-color="${L.bg[1]}"/></radialGradient>
<linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7dc8e"/><stop offset=".5" stop-color="#b8892f"/><stop offset="1" stop-color="#f2d07a"/></linearGradient>
</defs>
<rect width="390" height="844" fill="url(#${id}-bg)"/>
<g fill="#fff" opacity=".05">${rays}</g>
<circle cx="${CX}" cy="${CY}" r="128" fill="url(#${id}-g)"/>
<circle cx="${CX}" cy="${CY}" r="117" fill="${L.medal}"/>
<circle cx="${CX}" cy="${CY}" r="105" fill="none" stroke="${L.ink}" stroke-opacity=".25" stroke-width="2" stroke-dasharray="4 6"/>
<g transform="translate(${CX} ${CY}) scale(1.9)">${L.art}</g>
<rect x="85" y="452" width="220" height="44" rx="9" fill="url(#${id}-g)"/>
<rect x="91" y="458" width="208" height="32" rx="6" fill="none" stroke="#6b4710" stroke-opacity=".5" stroke-width="1"/>
<text x="${CX}" y="483" text-anchor="middle" font-family="Georgia,serif" font-size="${L.name.length > 9 ? 19 : 26}" font-weight="700" fill="#2a1a05" letter-spacing="${L.name.length > 9 ? 0.5 : 2}"${L.name.length > 9 ? ' textLength="196" lengthAdjust="spacingAndGlyphs"' : ''}>${L.name.toUpperCase()}</text>
</svg>`;
}

/** the game-box lid behind the menus on phones */
export function BoxLid({ kind }: { kind: string }) {
  return <div key={kind} className="bd-lid absolute inset-0 overflow-hidden [animation:bd-lid-in_0.5s_var(--ease-out)_both] after:content-[''] after:absolute after:[inset:-20%_-60%] after:[background:linear-gradient(105deg,_transparent_42%,_rgba(255,_244,_210,_0.22)_50%,_transparent_58%)] after:[translate:-70%_0] after:[animation:bd-lid-shine_9s_ease-in-out_1.5s_infinite] after:pointer-events-none motion-reduce:[animation:none] motion-reduce:after:[animation:none] before:content-[''] before:absolute before:[inset:2px] before:z-[1] before:[border:4px_solid_transparent] before:rounded-[30px] before:[background:linear-gradient(#000,_#000)_padding-box,_linear-gradient(160deg,_#f7dc8e,_#b8892f_50%,_#f2d07a)_border-box] before:[-webkit-mask:linear-gradient(#000_0_0)_padding-box_exclude,_linear-gradient(#000_0_0)_border-box] before:[mask:linear-gradient(#000_0_0)_padding-box_exclude,_linear-gradient(#000_0_0)_border-box] before:[box-shadow:inset_0_0_0_1px_rgba(255,_240,_200,_0.4)] before:pointer-events-none rounded-[0] max-[640px]:after:hidden" data-kind={kind} aria-hidden dangerouslySetInnerHTML={{ __html: lidSvg(kind) }} />;
}
