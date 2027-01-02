// The figures and colours a player can pick (all our own). The database stores only the index:
// never move one, a saved profile or a purchase would point to another figure.

import { GLIMM_ART, KORA_ART, LUMO_ART } from '../crocodoc/reefArt';
import type { ReactNode } from 'react';
import { KRONE_ART } from './kroneArt';
import { SEA_ART } from './seaArt';
import { SG_TOKENS, SIX_COLORS } from '@tabletop/shared';
import { COLOR_HEX } from '../common';
import { TOKEN_NAME } from '../stadtgold/sg';
import { GLYPH } from '../stadtgold/TokenIcon';
import { Squirrel } from '../eichhoernchen/EcIcons';

export type Rarity = 'frei' | 'gewoehnlich' | 'selten' | 'legendaer';
export const RARITY: Record<Rarity, { name: string; color: string }> = {
  frei: { name: 'Frei', color: '#6fbf5a' },
  gewoehnlich: { name: 'Gewöhnlich', color: '#9aa4ad' },
  selten: { name: 'Selten', color: '#4aa3ff' },
  legendaer: { name: 'Legendär', color: '#ffb020' },
};

/** a name with either our own markup on a 64×64 grid, or a ready picture with its own grid */
type Entry = [name: string, art: string] | { name: string; node: ReactNode; viewBox: string; photo?: boolean; free?: boolean; tier?: [Rarity, number] };

/** the place of a removed figure: saved profiles count by number, so the others must not move up */
const RETIRED: Entry = ['', ''];

/** every picture an avatar needs, in the order of the figures */
const PICTURES: string[] = [];
/** a square picture that covers its plate; drawn in the same frame as the rest, never a moment later */
const picture = (file: string) => {
  const href = `${import.meta.env.BASE_URL}${file}.webp`;
  PICTURES.push(href);
  return <image href={href} width="256" height="256" {...{ decoding: 'sync' }} />;
};
/** Fetches the pictures in the browser's quiet moments, a few at a time, and holds on to them, so an avatar is there at once wherever it shows up. */
const held: HTMLImageElement[] = [];
export function warmAvatars() {
  const next = () => {
    const src = PICTURES[held.length];
    if (!src) return;
    const img = new Image();
    held.push(img);
    img.fetchPriority = 'low';
    img.onload = img.onerror = next;
    img.src = src;
  };
  if (!held.length) for (let i = 0; i < 4; i++) next();
}

/** a face cut out of an Orakel card */
const card = (name: string, n: number): Entry => ({
  name,
  node: picture(`orakel-cards/heads/${n}`),
  viewBox: '0 0 256 256',
  photo: true,
});

/** the head of a Donnerbalken guest, cut from their card; without a price it is free */
const head = (name: string, guest: number, rarity?: Rarity, price = 0): Entry => ({
  name,
  node: picture(`donnerbalken/heads/${guest}`),
  viewBox: '0 0 256 256',
  photo: true,
  free: !rarity,
  tier: rarity && [rarity, price],
});

/** a head cut from the game's own figure (a ruler of the Krone, a pilot of Wolkenkurbel, a dragon of Glutruine); without a price it is free */
const own = (game: 'krone' | 'wolkenkurbel' | 'glutruine' | 'eialarm') => (name: string, n: number, rarity?: Rarity, price = 0): Entry => ({
  name,
  node: picture(`${game}/heads/${n}`),
  viewBox: '0 0 256 256',
  photo: true,
  free: !rarity,
  tier: rarity && [rarity, price],
});
const ruler = own('krone');
const pilot = own('wolkenkurbel');
const ember = own('glutruine');
const coop = own('eialarm');
const sea = (name: keyof typeof SEA_ART, rarity: Rarity, price: number): Entry => ({ name, node: <g dangerouslySetInnerHTML={{ __html: SEA_ART[name] }} />, viewBox: '0 0 64 64', tier: [rarity, price] });
const sign = (name: keyof typeof KRONE_ART, rarity: Rarity, price: number): Entry => ({ name, node: <g dangerouslySetInnerHTML={{ __html: KRONE_ART[name] }} />, viewBox: '0 0 64 64', photo: true, tier: [rarity, price] });

/** the golden outhouse */
const GOLDEN_HUT = '<rect x="-20" y="-24" width="200" height="200" fill="#8a5a17"/><ellipse cx="80" cy="166" rx="60" ry="7" fill="#2a1a04" opacity=".55"/><path d="M28 72L80 30L132 72V158H28Z" fill="#e8ad34" stroke="#5a3206" stroke-width="3" stroke-linejoin="round"/><path d="M42 62V156M56 50V84M104 50V84M118 62V156" stroke="#a96d12" stroke-width="2.5"/><path d="M28 72h9v86h-9zM123 72h9v86h-9z" fill="#c4861e" stroke="#5a3206" stroke-width="3" stroke-linejoin="round"/><rect x="20" y="156" width="120" height="11" rx="3" fill="#a96d12" stroke="#5a3206" stroke-width="3" stroke-linejoin="round"/><path d="M80 6L153 67L141 81L80 30L19 81L7 67Z" fill="#f6c94c" stroke="#5a3206" stroke-width="3" stroke-linejoin="round"/><path d="M80 11L146 66" stroke="#fff6c8" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="51" y="78" width="58" height="78" rx="5" fill="#ffd864" stroke="#5a3206" stroke-width="3" stroke-linejoin="round"/><path d="M66 80V154M94 80V154" stroke="#c4861e" stroke-width="2.5"/><path d="M57 84L57 140" stroke="#fff8d8" stroke-width="4" stroke-linecap="round"/><path d="M80 121C62 110 66 96 74 98Q79 99 80 104Q81 99 86 98C94 96 98 110 80 121Z" fill="#5a3206"/><circle cx="100" cy="128" r="5" fill="#fff0a8" stroke="#5a3206" stroke-width="2.5"/><path d="M64 8L66 -12L74 -2L80 -16L86 -2L94 -12L96 8Z" fill="#ffe47a" stroke="#5a3206" stroke-width="3" stroke-linejoin="round"/><circle cx="80" cy="-2" r="3.5" fill="#d9483c"/><path d="M24 34l4 11 11 4-11 4-4 11-4-11-11-4 11-4zM142 108l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM132 22l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z" fill="#fffbe0"/>';

/** a squirrel head in one of the six seat furs (Eichhörnchenalarm) */
const squirrel = (name: string, seat: number): Entry => ({ name, node: <Squirrel seat={seat} />, viewBox: '0 0 72 72' });

/** the chonky polar bear gets a portrait of its own instead of the game's small icon */
const BIG_BEAR = '<circle cx="32" cy="32" r="30" fill="#bfe0ee"/><path d="M5 45 Q18 38 32 43 Q48 49 59 43 Q53 62 32 62 Q11 62 5 45Z" fill="#e6f4fa"/><g transform="translate(32 32) scale(.9) translate(-32 -35)"><ellipse cx="32" cy="42" rx="25" ry="18" fill="#fdfdfb" stroke="#8ea6b4" stroke-width="1.6"/><circle cx="19" cy="15" r="6" fill="#fdfdfb" stroke="#8ea6b4" stroke-width="1.6"/><circle cx="19" cy="15.5" r="2.6" fill="#f2bfc4"/><circle cx="45" cy="15" r="6" fill="#fdfdfb" stroke="#8ea6b4" stroke-width="1.6"/><circle cx="45" cy="15.5" r="2.6" fill="#f2bfc4"/><ellipse cx="32" cy="27" rx="18" ry="16" fill="#fdfdfb" stroke="#8ea6b4" stroke-width="1.6"/><ellipse cx="32" cy="33" rx="8" ry="6" fill="#f1f3f1"/><circle cx="24.500" cy="25" r="2.700" fill="#20222a"/><circle cx="39.500" cy="25" r="2.700" fill="#20222a"/><circle cx="25.400" cy="24" r=".9" fill="#fff"/><circle cx="40.400" cy="24" r=".9" fill="#fff"/><ellipse cx="32" cy="30.800" rx="3" ry="2.200" fill="#20222a"/><path d="M28.500 35 Q30.200 37 32 35 Q33.800 37 35.500 35" fill="none" stroke="#20222a" stroke-width="1.400" stroke-linecap="round"/><circle cx="20.500" cy="32" r="2.600" fill="#f7c3c9" opacity=".7"/><circle cx="43.500" cy="32" r="2.600" fill="#f7c3c9" opacity=".7"/><ellipse cx="20" cy="56" rx="7" ry="4.500" fill="#fdfdfb" stroke="#8ea6b4" stroke-width="1.500"/><ellipse cx="44" cy="56" rx="7" ry="4.500" fill="#fdfdfb" stroke="#8ea6b4" stroke-width="1.500"/></g>';

const SETS: { id: string; name: string; short: string; list: Entry[] }[] = [
  {
    id: 'tiere',
    name: 'Tiere',
    short: 'Tiere',
    list: [
      ['Fuchs', '<path d="M10 8 L26 18 H38 L54 8 L52 32 Q50 52 32 56 Q14 52 12 32Z" fill="#e0742a"/><path d="M14 34 Q24 34 32 46 Q40 34 50 34 Q46 52 32 56 Q18 52 14 34Z" fill="#fbf1de"/><circle cx="23" cy="32" r="2.8" fill="#2a2216"/><circle cx="41" cy="32" r="2.8" fill="#2a2216"/><circle cx="32" cy="47" r="3.4" fill="#2a2216"/>'],
      ['Frosch', '<circle cx="19" cy="20" r="10" fill="#5c9a3c"/><circle cx="45" cy="20" r="10" fill="#5c9a3c"/><ellipse cx="32" cy="38" rx="24" ry="18" fill="#6fae45"/><circle cx="19" cy="20" r="6" fill="#fbf1de"/><circle cx="45" cy="20" r="6" fill="#fbf1de"/><circle cx="19" cy="20" r="2.8" fill="#2a2216"/><circle cx="45" cy="20" r="2.8" fill="#2a2216"/><path d="M19 41 Q32 51.4 45 41" fill="none" stroke="#2a2216" stroke-width="2.6" stroke-linecap="round"/>'],
      ['Eisbär', '<circle cx="16" cy="17" r="8" fill="#f4f7f8" stroke="#5d6f78" stroke-width="1.8"/><circle cx="48" cy="17" r="8" fill="#f4f7f8" stroke="#5d6f78" stroke-width="1.8"/><circle cx="32" cy="35" r="22" fill="#f4f7f8" stroke="#5d6f78" stroke-width="1.8"/><ellipse cx="32" cy="43" rx="11" ry="8" fill="#dbe6ea"/><circle cx="23" cy="31" r="2.8" fill="#2a2216"/><circle cx="41" cy="31" r="2.8" fill="#2a2216"/><ellipse cx="32" cy="39" rx="4" ry="3" fill="#2a2216"/>'],
      ['Hase', '<ellipse cx="22" cy="18" rx="6" ry="16" fill="#b08a68"/><ellipse cx="42" cy="18" rx="6" ry="16" fill="#b08a68"/><ellipse cx="22" cy="18" rx="2.6" ry="11" fill="#e9b8a8"/><ellipse cx="42" cy="18" rx="2.6" ry="11" fill="#e9b8a8"/><circle cx="32" cy="40" r="19" fill="#c29c78"/><circle cx="24" cy="37" r="2.8" fill="#2a2216"/><circle cx="40" cy="37" r="2.8" fill="#2a2216"/><circle cx="32" cy="45" r="2.8" fill="#8a3b3b"/><path d="M29 49 H35 V54 H29Z" fill="#fbf1de"/>'],
      ['Eule', '<path d="M12 10 L24 17 H40 L52 10 V38 Q52 56 32 56 Q12 56 12 38Z" fill="#7a5a9e"/><circle cx="23" cy="30" r="10" fill="#fbf1de"/><circle cx="41" cy="30" r="10" fill="#fbf1de"/><circle cx="23" cy="30" r="2.8" fill="#2a2216"/><circle cx="41" cy="30" r="2.8" fill="#2a2216"/><path d="M27 39 H37 L32 46Z" fill="#e0a526"/>'],
      ['Katze', '<path d="M12 8 L28 20 L14 30Z M52 8 L36 20 L50 30Z" fill="#4c4a52"/><circle cx="32" cy="36" r="21" fill="#5b5963"/><circle cx="23" cy="33" r="2.8" fill="#ffd23a"/><circle cx="41" cy="33" r="2.8" fill="#ffd23a"/><path d="M29 42 H35 L32 46Z" fill="#e9a0a0"/><path d="M8 40 L22 43 M8 49 L22 47 M56 40 L42 43 M56 49 L42 47" stroke="#fbf1de" stroke-width="1.6" stroke-linecap="round"/>'],
    ],
  },
  {
    id: 'crocodoc',
    name: 'Schnappalarm',
    short: 'Schnappalarm',
    // the first one is free, the rest wait for the shop
    list: [
      ['Lumo', LUMO_ART],
      ['Bär', '<circle cx="16" cy="17" r="8.5" fill="#b65a28"/><circle cx="48" cy="17" r="8.5" fill="#b65a28"/><circle cx="16" cy="17" r="4.2" fill="#e38655"/><circle cx="48" cy="17" r="4.2" fill="#e38655"/><circle cx="32" cy="35" r="22" fill="#b65a28"/><ellipse cx="32" cy="43" rx="12" ry="9" fill="#f5b86b"/><circle cx="23" cy="30" r="3" fill="#2a2216"/><circle cx="41" cy="30" r="3" fill="#2a2216"/><circle cx="24" cy="29" r="1" fill="#fff"/><circle cx="42" cy="29" r="1" fill="#fff"/><ellipse cx="32" cy="39" rx="4.6" ry="3.2" fill="#281a1c"/><path d="M32 42 v3 M27 46 Q32 50 37 46" fill="none" stroke="#48201a" stroke-width="1.8" stroke-linecap="round"/>'],
      ['Kora', KORA_ART],
      ['Glimm', GLIMM_ART],
      RETIRED,
    ],
  },
  {
    id: 'mensch',
    name: 'Flutwacht',
    short: 'Mensch',
    list: [
      ['Kegel', '<ellipse cx="32" cy="54" rx="19" ry="6" fill="#8f241a"/><path d="M15 54 Q20 40 26 32 H38 Q44 40 49 54Z" fill="#d0392b"/><ellipse cx="32" cy="32" rx="10" ry="4" fill="#8f241a"/><circle cx="32" cy="20" r="13" fill="#d0392b"/><circle cx="27" cy="15" r="4" fill="#fff" opacity=".45"/>'],
      ['Würfel', '<rect x="10" y="10" width="44" height="44" rx="10" fill="#fbf1de" stroke="#c9b48a" stroke-width="2"/><g fill="#2a2216"><circle cx="21" cy="21" r="4.4"/><circle cx="43" cy="21" r="4.4"/><circle cx="32" cy="32" r="4.4"/><circle cx="21" cy="43" r="4.4"/><circle cx="43" cy="43" r="4.4"/></g>'],
      ['Frecher Kegel', '<ellipse cx="32" cy="54" rx="19" ry="6" fill="#1e4a8f"/><path d="M15 54 Q20 40 26 32 H38 Q44 40 49 54Z" fill="#2f6fd0"/><ellipse cx="32" cy="32" rx="10" ry="4" fill="#1e4a8f"/><circle cx="32" cy="20" r="13" fill="#2f6fd0"/><circle cx="27" cy="15" r="4" fill="#fff" opacity=".45"/><circle cx="27" cy="19" r="2.8" fill="#fff"/><circle cx="37" cy="19" r="2.8" fill="#fff"/><path d="M26 26 Q32 30 38 23" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>'],
      ['Goldkegel', '<ellipse cx="32" cy="54" rx="19" ry="6" fill="#b77f0c"/><path d="M15 54 Q20 40 26 32 H38 Q44 40 49 54Z" fill="#f0b429"/><ellipse cx="32" cy="32" rx="10" ry="4" fill="#b77f0c"/><circle cx="32" cy="20" r="13" fill="#f0b429"/><circle cx="27" cy="15" r="4" fill="#fff" opacity=".45"/><path d="M21 11 L22 1 L28 7 L32 0 L36 7 L42 1 L43 11Z" fill="#ffdf6b" stroke="#b77f0c" stroke-width="1.5"/>'],
    ],
  },
  {
    id: 'stadtgold',
    name: 'Stadtgold',
    short: 'Stadtgold',
    // the game's own portraits, every character
    list: SG_TOKENS.map((t): Entry => (t === 'bigBear' ? [TOKEN_NAME[t], BIG_BEAR] : { name: TOKEN_NAME[t], node: GLYPH[t], viewBox: '0 0 24 24' })),
  },
  {
    id: 'farbblitz',
    name: 'Farbblitz',
    short: 'Farbblitz',
    list: [
      ['Blitz', '<circle cx="32" cy="32" r="27" fill="#241d3a"/><path d="M36 6 L14 36 H29 L25 58 L50 26 H34Z" fill="#ffd23a" stroke="#fff3b0" stroke-width="2" stroke-linejoin="round"/>'],
      ['Blitzkarte', '<rect x="14" y="6" width="36" height="52" rx="7" fill="#e5402f" transform="rotate(-8 32 32)"/><rect x="18" y="10" width="28" height="44" rx="5" fill="none" stroke="#fff" stroke-width="2.4" transform="rotate(-8 32 32)"/><circle cx="25" cy="27" r="2.8" fill="#fff"/><circle cx="39" cy="27" r="2.8" fill="#fff"/><path d="M24 37 Q32 43.4 40 37" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'],
      ['Farbwirbel', '<circle cx="32" cy="32" r="26" fill="#e5402f"/><path d="M32 32V0H64V32Z" fill="#2f6fd0"/><path d="M32 32H64V64H32Z" fill="#3aa04a"/><path d="M32 32V64H0V32Z" fill="#f2b81f"/><circle cx="32" cy="32" r="12" fill="#fbf1de"/><circle cx="28" cy="30" r="2.8" fill="#2a2216"/><circle cx="36" cy="30" r="2.8" fill="#2a2216"/><path d="M28 35 Q32 38.2 36 35" fill="none" stroke="#2a2216" stroke-width="2.6" stroke-linecap="round"/>'],
      ['Gnadenlos', '<path d="M12 8 Q14 22 24 22 M52 8 Q50 22 40 22" fill="none" stroke="#7d0f10" stroke-width="7" stroke-linecap="round"/><circle cx="32" cy="36" r="22" fill="#d92d20"/><path d="M19 29 L29 34 M45 29 L35 34" stroke="#2a2216" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="37" r="2.8" fill="#2a2216"/><circle cx="40" cy="37" r="2.8" fill="#2a2216"/><path d="M20 45 Q32 57 44 45Z" fill="#2a2216"/><path d="M25 46 L28 51 L31 47Z M33 47 L36 51 L39 46Z" fill="#fff"/>'],
    ],
  },
  {
    id: 'hoppel',
    name: 'Hoppelstumpf',
    short: 'Hoppelstumpf',
    list: [
      ['Rennhase', '<path d="M23 30 Q8 6 17 4 Q27 6 30 27Z M41 30 Q56 6 47 4 Q37 6 34 27Z" fill="#f2ece4" stroke="#5d6f78" stroke-width="1.8"/><circle cx="32" cy="41" r="19" fill="#f7f2ea" stroke="#5d6f78" stroke-width="1.8"/><path d="M13 33 Q32 24 51 33 L49 38 Q32 31 15 38Z" fill="#e5402f"/><circle cx="24" cy="43" r="2.8" fill="#2a2216"/><circle cx="40" cy="43" r="2.8" fill="#2a2216"/><circle cx="32" cy="50" r="2.8" fill="#d9707a"/>'],
      ['Eichel', '<path d="M17 28 Q17 56 32 58 Q47 56 47 28Z" fill="#c98a3d"/><path d="M11 29 Q12 12 32 12 Q52 12 53 29 Q32 35 11 29Z" fill="#7a4f24"/><path d="M32 12 Q32 5 39 4" stroke="#5a3a18" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="25" cy="39" r="2.8" fill="#2a2216"/><circle cx="39" cy="39" r="2.8" fill="#2a2216"/><path d="M26 46 Q32 50.8 38 46" fill="none" stroke="#2a2216" stroke-width="2.6" stroke-linecap="round"/>'],
      ['Karotte', '<path d="M22 20 Q14 6 24 6 Q28 8 30 18 M34 18 Q36 2 44 6 Q46 12 38 20" fill="#3f9142"/><path d="M19 21 Q32 13 45 21 Q42 42 32 60 Q22 42 19 21Z" fill="#ef7d22"/><path d="M22 30 H30 M36 44 H30 M42 33 H36" stroke="#b85a0e" stroke-width="2" stroke-linecap="round"/><circle cx="26" cy="30" r="2.8" fill="#2a2216"/><circle cx="38" cy="30" r="2.8" fill="#2a2216"/><path d="M27 36 Q32 40 37 36" fill="none" stroke="#2a2216" stroke-width="2.6" stroke-linecap="round"/>'],
      ['Goldkarotte', '<path d="M22 20 Q14 6 24 6 Q28 8 30 18 M34 18 Q36 2 44 6 Q46 12 38 20" fill="#8fbf3f"/><path d="M19 21 Q32 13 45 21 Q42 42 32 60 Q22 42 19 21Z" fill="#ffc93c"/><path d="M26 25 Q25 36 30 47" stroke="#fff3b0" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M50 30 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3Z" fill="#fff3b0"/>'],
    ],
  },
  {
    id: 'orakel',
    name: 'Orakel',
    short: 'Orakel',
    list: [
      card('Waldkönig', 0),
      card('Waldkönigin', 1),
      card('Feuerkönig', 2),
      card('Sternenkönig', 3),
      card('Sternenkönigin', 4),
      card('Sonnenkönig', 5),
      card('Das Orakel', 6),
      card('Der Narr', 7),
    ],
  },
  // the Pecunia figures are gone: their four places stay, so the ones behind them keep their number
  { id: 'rom', name: '', short: '', list: [RETIRED, RETIRED, RETIRED, RETIRED] },
  {
    id: 'seeschlacht',
    name: 'Seeschlacht',
    short: 'Seeschlacht',
    list: [
      ['Kapitän', '<circle cx="32" cy="32" r="28" fill="#0f3a6e"/><path d="M4 64 Q5 51 22 48.500 H42 Q59 51 60 64Z" fill="#f4f7f6"/><path d="M27 38 H37 V49 L32 54 L27 49Z" fill="#d9a87c"/><path d="M22 48 L27 45.500 L32 53 L37 45.500 L42 48 L34 60 H30Z" fill="#3f9bff"/><path d="M30.200 53 H33.800 L35 62 H29Z" fill="#14395c"/><path d="M8.500 54.500 L18 50.500 M55.500 54.500 L46 50.500" stroke="#ffc93c" stroke-width="4" stroke-linecap="round"/><circle cx="19" cy="31" r="3" fill="#e4b48a"/><circle cx="45" cy="31" r="3" fill="#e4b48a"/><path d="M19 26 H45 V32 Q45 44.500 32 44.500 Q19 44.500 19 32Z" fill="#f2c9a0"/><circle cx="26.500" cy="30.500" r="2.100" fill="#2a2216"/><circle cx="37.500" cy="30.500" r="2.100" fill="#2a2216"/><path d="M27 37 Q32 40.500 37 37" fill="none" stroke="#2a2216" stroke-width="2" stroke-linecap="round"/><path d="M15.500 21 Q15 8.500 32 8.500 Q49 8.500 48.500 21 Q32 17 15.500 21Z" fill="#f4f7f6"/><path d="M17 20 Q32 16 47 20 V25 Q32 21.500 17 25Z" fill="#14395c"/><path d="M18 24.700 Q32 21.300 46 24.700 Q43 28 32 27 Q21 28 18 24.700Z" fill="#0a2036"/><circle cx="32" cy="16" r="3" fill="#ffc93c"/>'],
      ['Anker', '<circle cx="32" cy="32" r="28" fill="#123f78"/><g transform="translate(32 32.500) scale(.72) translate(-32 -32.500)"><circle cx="32" cy="13" r="5" fill="none" stroke="#bfe3ff" stroke-width="4"/><path d="M32 18 V55 M22 25.500 H42" stroke="#bfe3ff" stroke-width="4.600" stroke-linecap="round"/><path d="M13 39 Q15 55 32 55 Q49 55 51 39" fill="none" stroke="#bfe3ff" stroke-width="4.600" stroke-linecap="round"/><path d="M8 44 L12.500 34 L20 42Z M56 44 L51.500 34 L44 42Z" fill="#bfe3ff" stroke="#bfe3ff" stroke-width="2" stroke-linejoin="round"/></g>'],
      ['Kanonenboot', '<circle cx="32" cy="32" r="28" fill="#0f3a6e"/><path d="M8 36 H56 L50 48 H14Z" fill="#8fa6bd"/><path d="M8 36 H56 L55 39 H9Z" fill="#d6483a"/><rect x="22" y="25" width="20" height="11" rx="2" fill="#e8f0f7"/><rect x="29" y="15" width="6" height="10" fill="#8fa6bd"/><rect x="31" y="6" width="2" height="10" fill="#4a5f78"/><path d="M33 6 h10 l-3 3 l3 3 h-10Z" fill="#8fd3ff"/><rect x="26" y="28.500" width="4" height="4" fill="#3f9bff"/><rect x="34" y="28.500" width="4" height="4" fill="#3f9bff"/><path d="M4 52 Q14 46 24 52 T44 52 T60 52 V60 H4Z" fill="#1f5fa8"/>'],
      ['Leuchtturm', '<circle cx="32" cy="32" r="28" fill="#0b2c5c"/><path d="M29 17.500 L4 8 V27Z M35 17.500 L60 8 V27Z" fill="#ffe9a0" opacity=".38"/><path d="M4 53 Q11 49 18 52 T32 52 T46 52 T60 52 V64 H4Z" fill="#1f5fa8"/><path d="M15 55 Q17 47 25 46 H40 Q48 47 50 55 Q32 60 15 55Z" fill="#5d6b7a"/><path d="M15 55 Q17 47 25 46 H31 Q22 49 21 56.500 Q17 56 15 55Z" fill="#7d8c9b"/><path d="M23.500 49 L27 24 H37 L40.500 49 Q32 52 23.500 49Z" fill="#f4f7f6"/><path d="M26 31.200 H38 L38.800 37 H25.200Z M24.400 43 H39.600 L40.500 49 Q32 52 23.500 49Z" fill="#d6483a"/><path d="M34.500 24 H37 L40.500 49 Q38 50.300 35.500 50.600Z" fill="#0b2c5c" opacity=".16"/><rect x="24" y="21.500" width="16" height="3.400" rx="1.500" fill="#14395c" stroke="#8fb4d8" stroke-width="1"/><rect x="27.500" y="13" width="9" height="8.600" fill="#ffd45a"/><path d="M32 13 V21.600" stroke="#c98a10" stroke-width="1.300"/><path d="M25.500 13.500 Q27 7.500 32 6.500 Q37 7.500 38.500 13.500Z" fill="#d6483a"/><circle cx="32" cy="6" r="1.600" fill="#ffd45a"/><path d="M30 51 V46.500 Q32 43.500 34 46.500 V51Z" fill="#14395c"/><path d="M6 57 Q12 54 18 57 T31 57 T44 57 T57 57" fill="none" stroke="#8fd3ff" stroke-width="1.800" stroke-linecap="round"/>'],
    ],
  },
  {
    id: 'eichhoernchen',
    name: 'Eichhörnchenalarm',
    short: 'Eichhörnchen',
    list: [squirrel('Eichi', 0), squirrel('Frosti', 1), squirrel('Beere', 2), squirrel('Moos', 3), squirrel('Kirsche', 4), squirrel('Honig', 5)],
  },
  {
    // appended last: the database stores only the index. The knight (index 61) is free, the rest wait for the shop
    id: 'zinnenwacht',
    name: 'Zinnenwacht',
    short: 'Zinnenwacht',
    list: [
      ['Ritter', '<path d="M11 56Q14 45 32 45Q50 45 53 56Q32 66 11 56Z" fill="#8a929a"/><path d="M19 36Q19 14 32 14Q45 14 45 36V44Q45 51 32 51Q19 51 19 44Z" fill="#c7ccd1" stroke="#565e66" stroke-width="2"/><path d="M21 31H43V37H21Z" fill="#23272b"/><path d="M32 31V51" stroke="#8a929a" stroke-width="2"/><path d="M32 14V30" stroke="#8a929a" stroke-width="1.5"/><path d="M30 14Q32 4 38 4Q36 10 34 14Z" fill="#d23d39"/>'],
      ['König', '<path d="M11 56Q14 45 32 45Q50 45 53 56Q32 66 11 56Z" fill="#9a2f2f"/><circle cx="32" cy="34" r="14" fill="#e3b08a"/><path d="M22 40Q32 56 42 40Q42 50 32 52Q22 50 22 40Z" fill="#cfd3d7"/><path d="M18 24L21 10L27 18L32 8L37 18L43 10L46 24Z" fill="#e0b84a" stroke="#8a6a1c"/><circle cx="28" cy="33" r="1.8" fill="#222"/><circle cx="36" cy="33" r="1.8" fill="#222"/>'],
      ['Burgfrau', '<path d="M11 56Q14 45 32 45Q50 45 53 56Q32 66 11 56Z" fill="#5b6fa8"/><circle cx="32" cy="34" r="13" fill="#eec3a0"/><path d="M19 34Q18 16 32 16Q46 16 45 34Q42 24 32 24Q22 24 19 34Z" fill="#7b4a2a"/><path d="M22 18L32 5L42 18Z" fill="#8f9bb8" stroke="#4d5a80" stroke-width="1.5"/><path d="M32 5Q42 5 48 2" stroke="#8f9bb8" stroke-width="2" fill="none"/><circle cx="28" cy="35" r="1.8" fill="#222"/><circle cx="36" cy="35" r="1.8" fill="#222"/>'],
      ['Drache', '<path d="M10 44Q10 18 32 18Q54 18 54 44Q54 56 32 56Q10 56 10 44Z" fill="#6aa05a"/><path d="M16 24L12 8L26 18ZM48 24L52 8L38 18Z" fill="#c7ccd1" stroke="#6d747b" stroke-width="1.5"/><circle cx="24" cy="34" r="5" fill="#ffd34a"/><circle cx="40" cy="34" r="5" fill="#ffd34a"/><rect x="23" y="29" width="2" height="10" fill="#222"/><rect x="39" y="29" width="2" height="10" fill="#222"/><circle cx="26" cy="49" r="2" fill="#2b3a33"/><circle cx="38" cy="49" r="2" fill="#2b3a33"/>'],
      ['Burg', '<path d="M32 33V9" stroke="#565e66" stroke-width="2"/><path d="M32 9L45 14L32 19Z" fill="#d23d39"/><path d="M12 56V28H18V32H22V28H28V32H36V28H42V32H46V28H52V56Z" fill="#9aa1a8"/><path d="M26 56V44Q32 36 38 44V56Z" fill="#3a2a1c"/><rect x="18" y="36" width="4" height="8" rx="2" fill="#23272b"/><rect x="42" y="36" width="4" height="8" rx="2" fill="#23272b"/>'],
      ['Schild', '<path d="M14 12H50V34Q50 50 32 58Q14 50 14 34Z" fill="#c7ccd1" stroke="#8a929a" stroke-width="2"/><path d="M32 12V58Q14 50 14 34V12Z" fill="#d23d39"/><path d="M32 22L36 30H44L38 35L40 43L32 38L24 43L26 35L20 30H28Z" fill="#e0b84a"/>'],
      ['Bogenschütze', '<path d="M11 56Q14 45 32 45Q50 45 53 56Q32 66 11 56Z" fill="#4f7a3f"/><circle cx="32" cy="36" r="12" fill="#eec3a0"/><path d="M16 38Q14 14 32 12Q50 14 48 38Q44 24 32 24Q20 24 16 38Z" fill="#3d6a30"/><path d="M40 20Q48 14 50 6Q44 8 38 16Z" fill="#d23d39" stroke="#8a2420" stroke-width="1"/><path d="M38 18L48 8" stroke="#e8eaec" stroke-width="1.4"/><circle cx="28" cy="37" r="1.8" fill="#222"/><circle cx="36" cy="37" r="1.8" fill="#222"/>'],
      ['Zauberer', '<path d="M11 56Q14 45 32 45Q50 45 53 56Q32 66 11 56Z" fill="#5a4a9a"/><circle cx="32" cy="36" r="12" fill="#eec3a0"/><path d="M22 44Q32 60 42 44Q42 52 32 54Q22 52 22 44Z" fill="#e8eaec"/><path d="M14 30H50L32 4Z" fill="#5a4a9a"/><path d="M12 30H52" stroke="#e0b84a" stroke-width="3" stroke-linecap="round"/><path d="M30 18L32 13L34 18L39 18L35 21L37 26L32 23L27 26L29 21L25 18Z" fill="#e0b84a"/><circle cx="28" cy="37" r="1.8" fill="#222"/><circle cx="36" cy="37" r="1.8" fill="#222"/>'],
    ],
  },
  {
    // appended last, like every new set. The first three are free; the others stay locked until the coins are tested
    id: 'donnerbalken',
    name: 'Donnerbalken',
    short: 'Donnerbalken',
    list: [
      head('Ritter', 0),
      head('Hofnarr', 2),
      head('Wirtin', 16),
      head('Zecher', 3, 'gewoehnlich', 100),
      head('Mönch', 7, 'gewoehnlich', 100),
      head('Bäcker', 11, 'gewoehnlich', 100),
      head('Schmied', 9, 'gewoehnlich', 100),
      head('Pilger', 17, 'gewoehnlich', 100),
      head('Bardin', 8, 'gewoehnlich', 100),
      head('Söldner', 5, 'selten', 250),
      head('Händlerin', 4, 'selten', 250),
      head('Kräuterfrau', 10, 'selten', 250),
      head('Jägerin', 14, 'selten', 250),
      head('Zöllner', 15, 'selten', 250),
      head('Alchemist', 6, 'selten', 250),
      head('Diebin', 12, 'legendaer', 500),
      head('Magier', 13, 'legendaer', 500),
      head('König', 1, 'legendaer', 500),
      { name: 'Goldenes Örtchen', node: <g dangerouslySetInnerHTML={{ __html: GOLDEN_HUT }} />, viewBox: '-16 -20 192 192', photo: true, tier: ['legendaer', 1000] },
    ],
  },
  {
    // more for Hoppelstumpf, at the end for the same reason; the set above lends the name
    id: 'hoppel',
    name: '',
    short: '',
    list: [
      ['Glücksklee', '<path d="M32 32 Q33 50 43 60" fill="none" stroke="#2f6a26" stroke-width="4.5" stroke-linecap="round"/><g transform="rotate(45 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#5fb84a" stroke="#2f6a26" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#c4ec9c" stroke-width="2.4" stroke-linecap="round"/></g><g transform="rotate(135 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#5fb84a" stroke="#2f6a26" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#c4ec9c" stroke-width="2.4" stroke-linecap="round"/></g><g transform="rotate(225 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#5fb84a" stroke="#2f6a26" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#c4ec9c" stroke-width="2.4" stroke-linecap="round"/></g><g transform="rotate(315 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#5fb84a" stroke="#2f6a26" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#c4ec9c" stroke-width="2.4" stroke-linecap="round"/></g><circle cx="26" cy="29" r="2.8" fill="#2a2216"/><circle cx="38" cy="29" r="2.8" fill="#2a2216"/><path d="M27 35 Q32 39.5 37 35" fill="none" stroke="#2a2216" stroke-width="2.6" stroke-linecap="round"/>'],
      ['Kleehase', '<path d="M23 30 Q8 6 17 4 Q27 6 30 27Z M41 30 Q56 6 47 4 Q37 6 34 27Z" fill="#c99566" stroke="#6b4520" stroke-width="1.8"/><path d="M23 25 Q14 9 18 8 Q24 11 27 25Z M41 25 Q50 9 46 8 Q40 11 37 25Z" fill="#f0c6a8"/><circle cx="32" cy="41" r="19" fill="#d9a878" stroke="#6b4520" stroke-width="1.8"/><ellipse cx="32" cy="50" rx="10" ry="7.5" fill="#fbeedd"/><circle cx="24" cy="41" r="2.8" fill="#2a2216"/><circle cx="40" cy="41" r="2.8" fill="#2a2216"/><circle cx="32" cy="46.5" r="2.6" fill="#d9707a"/><path d="M28 51 Q32 54 36 51" fill="none" stroke="#2a2216" stroke-width="2" stroke-linecap="round"/><g transform="translate(44 25) scale(0.36) translate(-32 -30)"><g transform="rotate(45 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#58b045" stroke="#2f6a26" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#c4ec9c" stroke-width="2.4" stroke-linecap="round"/></g><g transform="rotate(135 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#58b045" stroke="#2f6a26" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#c4ec9c" stroke-width="2.4" stroke-linecap="round"/></g><g transform="rotate(225 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#58b045" stroke="#2f6a26" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#c4ec9c" stroke-width="2.4" stroke-linecap="round"/></g><g transform="rotate(315 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#58b045" stroke="#2f6a26" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#c4ec9c" stroke-width="2.4" stroke-linecap="round"/></g></g>'],
      ['Kleeblüte', '<path d="M32 40 V60 M32 54 Q22 54 19 47 M32 56 Q42 56 45 49" fill="none" stroke="#4e9440" stroke-width="3.6" stroke-linecap="round"/><circle cx="32" cy="25" r="17" fill="#f7b7d2"/><ellipse cx="47.0" cy="25.0" rx="6" ry="3.4" transform="rotate(0 47.0 25.0)" fill="#fff3f8" stroke="#c9668f" stroke-width="1"/><ellipse cx="45.0" cy="32.5" rx="6" ry="3.4" transform="rotate(30 45.0 32.5)" fill="#ee92b8" stroke="#c9668f" stroke-width="1"/><ellipse cx="39.5" cy="38.0" rx="6" ry="3.4" transform="rotate(60 39.5 38.0)" fill="#ee92b8" stroke="#c9668f" stroke-width="1"/><ellipse cx="32.0" cy="40.0" rx="6" ry="3.4" transform="rotate(90 32.0 40.0)" fill="#ee92b8" stroke="#c9668f" stroke-width="1"/><ellipse cx="24.5" cy="38.0" rx="6" ry="3.4" transform="rotate(120 24.5 38.0)" fill="#ee92b8" stroke="#c9668f" stroke-width="1"/><ellipse cx="19.0" cy="32.5" rx="6" ry="3.4" transform="rotate(150 19.0 32.5)" fill="#ee92b8" stroke="#c9668f" stroke-width="1"/><ellipse cx="17.0" cy="25.0" rx="6" ry="3.4" transform="rotate(180 17.0 25.0)" fill="#fff3f8" stroke="#c9668f" stroke-width="1"/><ellipse cx="19.0" cy="17.5" rx="6" ry="3.4" transform="rotate(210 19.0 17.5)" fill="#fff3f8" stroke="#c9668f" stroke-width="1"/><ellipse cx="24.5" cy="12.0" rx="6" ry="3.4" transform="rotate(240 24.5 12.0)" fill="#fff3f8" stroke="#c9668f" stroke-width="1"/><ellipse cx="32.0" cy="10.0" rx="6" ry="3.4" transform="rotate(270 32.0 10.0)" fill="#fff3f8" stroke="#c9668f" stroke-width="1"/><ellipse cx="39.5" cy="12.0" rx="6" ry="3.4" transform="rotate(300 39.5 12.0)" fill="#fff3f8" stroke="#c9668f" stroke-width="1"/><ellipse cx="45.0" cy="17.5" rx="6" ry="3.4" transform="rotate(330 45.0 17.5)" fill="#fff3f8" stroke="#c9668f" stroke-width="1"/><circle cx="32" cy="25" r="12.5" fill="#fff3f8"/><circle cx="27" cy="24" r="2.6" fill="#2a2216"/><circle cx="37" cy="24" r="2.6" fill="#2a2216"/><path d="M28 29.5 Q32 33 36 29.5" fill="none" stroke="#2a2216" stroke-width="2.4" stroke-linecap="round"/>'],
      ['Goldklee', '<path d="M32 32 Q33 50 43 60" fill="none" stroke="#a8741a" stroke-width="4.5" stroke-linecap="round"/><g transform="rotate(45 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#ffc93c" stroke="#a8741a" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#fff3b0" stroke-width="2.4" stroke-linecap="round"/></g><g transform="rotate(135 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#ffc93c" stroke="#a8741a" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#fff3b0" stroke-width="2.4" stroke-linecap="round"/></g><g transform="rotate(225 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#ffc93c" stroke="#a8741a" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#fff3b0" stroke-width="2.4" stroke-linecap="round"/></g><g transform="rotate(315 32 30)"><path d="M32 30 C16 23 14 4 25 4 Q30 4 32 9 Q34 4 39 4 C50 4 48 23 32 30Z" fill="#ffc93c" stroke="#a8741a" stroke-width="1.8" stroke-linejoin="round"/><path d="M23 16 Q28 10 32 16 Q36 10 41 16" fill="none" stroke="#fff3b0" stroke-width="2.4" stroke-linecap="round"/></g><circle cx="26" cy="29" r="2.8" fill="#2a2216"/><circle cx="38" cy="29" r="2.8" fill="#2a2216"/><path d="M27 35 Q32 39.5 37 35" fill="none" stroke="#2a2216" stroke-width="2.6" stroke-linecap="round"/>'],
    ],
  },
  {
    // appended last, like every new set. King and elf are free; the others stay locked until the coins are tested
    id: 'krone',
    name: 'Die zersplitterte Krone',
    short: 'Krone',
    list: [
      ruler('König', 0),
      ruler('Elfenfürst', 1),
      ruler('Zwergenkönig', 2, 'selten', 250),
      ruler('Orkhäuptling', 3, 'selten', 250),
      ruler('Totenfürst', 4, 'legendaer', 500),
      ruler('Flammendrache', 5, 'legendaer', 500),
      sign('Zersplitterte Krone', 'legendaer', 500),
      sign('Kronensplitter', 'selten', 250),
      sign('Drachenei', 'selten', 250),
      sign('Elfenbaum', 'gewoehnlich', 100),
      sign('Zwergenhammer', 'gewoehnlich', 100),
      sign('Goldlore', 'gewoehnlich', 100),
    ],
  },
  {
    // appended last, like every new set. Ruby and Finn are free; the others stay locked until the coins are tested
    id: 'wolkenkurbel',
    name: 'Wolkenkurbel',
    short: 'Wolkenkurbel',
    list: [
      pilot('Ruby', 0),
      pilot('Finn', 1),
      pilot('Flora', 2, 'gewoehnlich', 100),
      pilot('Vega', 3, 'gewoehnlich', 100),
      pilot('Kuno', 4, 'selten', 250),
      pilot('Pip', 5, 'legendaer', 500),
    ],
  },
  {
    // appended last, like every new set. All locked until the coins are tested
    id: 'glutruine',
    name: 'Glutruine',
    short: 'Glutruine',
    list: [
      ember('Glut', 0, 'gewoehnlich', 100),
      ember('Moos', 1, 'gewoehnlich', 100),
      ember('Goldstein', 2, 'gewoehnlich', 100),
      ember('Fackel', 3, 'gewoehnlich', 100),
      ember('Frost', 4, 'selten', 250),
      ember('Drachenei', 5, 'selten', 250),
      ember('Nachtschwinge', 6, 'legendaer', 500),
      ember('Aurum', 7, 'legendaer', 500),
    ],
  },
  {
    // more for Flutwacht, at the end for the same reason; the set above lends the name
    id: 'mensch',
    name: '',
    short: '',
    list: [
      sea('Segelboot', 'gewoehnlich', 100),
      sea('Rettungsring', 'gewoehnlich', 100),
      sea('Schlepper', 'gewoehnlich', 100),
      sea('Möwe', 'selten', 250),
      sea('Kanone', 'selten', 250),
      sea('Rückenwind', 'selten', 250),
      sea('Strömung', 'legendaer', 500),
      sea('Goldboot', 'legendaer', 500),
    ],
  },
  {
    id: 'eialarm',
    name: 'Ei-Alarm',
    short: 'Ei-Alarm',
    list: [
      coop('Hildegard', 0),
      coop('Disco-Küken', 1),
      coop('Körni', 2, 'gewoehnlich', 100),
      coop('Schlüpfi', 3, 'selten', 250),
      coop('Goldkämmchen', 4, 'legendaer', 500),
      coop('Sternschnuppe', 5, 'legendaer', 500),
      coop('Sir Pieps', 6, 'selten', 250),
    ],
  },
];

/** what the n-th figure of a game costs once the shop is there; the animals are free */
const TIERS: [Rarity, number][] = [['gewoehnlich', 100], ['gewoehnlich', 100], ['selten', 250], ['legendaer', 500]];

export interface AvatarItem {
  index: number;
  set: string;
  name: string;
  art: ReactNode;
  viewBox: string;
  /** drawings on a ground of their own: only the figure, for the silhouette while it is locked */
  shape?: ReactNode;
  /** covers its plate to the rim: photos, and drawings that bring their own ground. Locked photos are dimmed, a silhouette would be a plain square */
  round: boolean;
  rarity: Rarity;
  /** coins; 0 = free */
  price: number;
}

/** where a drawing really sits on its grid, so that all figures come out equally big: [centre x, centre y, radius] */
const FRAMES: Record<number, [number, number, number]> = {
  0: [32, 27, 28.8], 1: [32, 30.4, 26.7], 2: [32, 28.9, 29], 3: [32, 29.5, 29.4], 4: [31.7, 29, 27.4], 5: [31.9, 31.3, 30.6], 7: [32, 28.7, 28.4],
  11: [32, 33.5, 28.3], 12: [32, 32, 28], 13: [32, 33.5, 28.3], 14: [32, 30, 32.1],
  15: [12, 13.7, 9.3], 16: [12, 11, 8.7], 17: [12, 10.9, 9], 18: [12, 13.7, 8.8], 19: [12.2, 13, 9.8], 20: [12, 13.9, 8.7], 21: [12, 10.6, 9.4], 22: [12, 11.7, 10],
  23: [12, 12.6, 8.9], 24: [12, 10, 9.9], 25: [11.9, 13.6, 9.3], 26: [12, 13.4, 8.5], 27: [12.6, 13.5, 10.2], 28: [12, 12.7, 8.1], 29: [12, 13, 10.1],
  32: [32, 32, 29.1], 34: [32, 27.2, 31], 35: [32, 29.8, 31], 36: [32, 31.6, 28.4], 37: [33.1, 31.5, 27.9], 38: [33.1, 31.5, 27.9],
  64: [32.3, 28.2, 30.2], 65: [32, 36.6, 27.7], 66: [32, 31.3, 27.5],
};
/** drawings on a disc of their own: its radius around the middle of the grid */
const DISCS: Record<number, number> = { 30: 30, 31: 27, 33: 26, 51: 28, 52: 28, 53: 28, 54: 28 };

export const AVATARS: AvatarItem[] = SETS.flatMap((s) => s.list.map((e, n) => ({ set: s.id, e, n }))).map(({ set, e, n }, index) => {
  const top = Array.isArray(e) && e[1] === BIG_BEAR;
  const own = Array.isArray(e) ? undefined : e;
  const free = set === 'tiere' || ((set === 'crocodoc' || set === 'zinnenwacht') && n === 0) || !!own?.free;
  const [rarity, price] = free ? (['frei', 0] as const) : (own?.tier ?? TIERS[top ? TIERS.length - 1 : (set === 'crocodoc' || set === 'zinnenwacht' ? n - 1 : n) % TIERS.length]!);
  // the disc becomes a whole ground, so the picture also reaches the corners of a square slot
  const drawn = Array.isArray(e) ? (DISCS[index] ? e[1].replace(/<circle cx="32" cy="32" r="\d+" fill="(#\w+)"\/>/, '<rect width="64" height="64" fill="$1"/>') : e[1]) : '';
  // the swirl is its disc: without it a quarter would be missing
  const shape = index === 33 ? <circle cx="32" cy="32" r="26" /> : Array.isArray(e) && DISCS[index] ? <g dangerouslySetInnerHTML={{ __html: e[1].replace(/<circle cx="32" cy="32" r="\d+" fill="#\w+"\/>/, '') }} /> : undefined;
  const look = Array.isArray(e) ? { name: e[0], art: <g dangerouslySetInnerHTML={{ __html: drawn }} />, viewBox: '0 0 64 64', photo: false } : { name: e.name, art: e.node, viewBox: e.viewBox, photo: !!e.photo };
  const [x, y, r] = DISCS[index] ? [32, 32, DISCS[index]!] : (FRAMES[index] ?? [0, 0, 0]);
  const half = DISCS[index] ? r : r * 1.07;
  const viewBox = r ? `${x - half} ${y - half} ${half * 2} ${half * 2}` : look.viewBox;
  return { name: look.name, art: look.art, shape, viewBox, round: look.photo || !!DISCS[index], set, index, rarity, price };
});

/** what the shop sells; the database has the same list (supabase/shop.sql, checked by a test) */
export const FOR_SALE = AVATARS.filter((a) => a.name && a.price > 0);

export const AVATAR_SETS = SETS.map(({ id, name, short }) => ({ id, name, short, items: AVATARS.filter((a) => a.set === id && a.name) })).filter((s) => s.name && s.items.length);

const RANKS = Object.keys(RARITY);
/** how a set is shown: free, common, rare, legendary; the order inside a rank stays */
export const byRarity = (items: AvatarItem[]) => [...items].sort((a, b) => RANKS.indexOf(a.rarity) - RANKS.indexOf(b.rarity) || a.price - b.price);

export const COLOR_PRICE = 50;
/** the first six are the players' colours in the games; only the first eight are free */
export const PROFILE_COLORS: { name: string; hex: string; price: number }[] = [
  ...SIX_COLORS.map((c, i) => ({ name: ['Rot', 'Blau', 'Orange', 'Grün', 'Gelb', 'Lila'][i]!, hex: COLOR_HEX[c] })),
  ...(
    [
      ['Türkis', '#17a9a0'], ['Pink', '#f27aa8'], ['Koralle', '#ff6f61'], ['Bernstein', '#e8a317'], ['Limette', '#9ccc2f'],
      ['Tannengrün', '#1f6a47'], ['Minze', '#6fd3a8'], ['Cyan', '#2ec5e8'], ['Himmelblau', '#8ec2f5'], ['Nachtblau', '#1e3a70'],
      ['Indigo', '#4b46b5'], ['Flieder', '#b39ddb'], ['Magenta', '#c2338a'], ['Weinrot', '#8e2440'], ['Braun', '#8a5a33'],
      ['Sand', '#cdb27a'], ['Weiß', '#ffffff'], ['Hellgrau', '#c3c5c9'], ['Grau', '#85888f'], ['Dunkelgrau', '#44474e'], ['Schwarz', '#17171a'],
    ] as const
  ).map(([name, hex]) => ({ name, hex })),
].map((c, i) => ({ ...c, price: i < 8 ? 0 : COLOR_PRICE }));

/** the sets drawn without a dark edge get one, like the others have */
const EDGED = ['tiere', 'mensch', 'hoppel', 'zinnenwacht'];
const OUTLINE = { filter: ['1px 0', '-1px 0', '0 1px', '0 -1px'].map((o) => `drop-shadow(${o} 0 #1d2226)`).join(' ') };

/** `shadow`: only the outline of the figure counts, so its ground is left out */
export function Avatar({ index, className = '', shadow = false }: { index: number; className?: string; shadow?: boolean }) {
  const a = AVATARS[index] ?? AVATARS[0]!;
  if (shadow && a.shape) return <svg viewBox="0 0 64 64" className={className} aria-hidden="true">{a.shape}</svg>;
  return (
    <svg viewBox={a.viewBox} className={`${a.round ? 'rounded-[28%]' : ''} ${className}`} aria-hidden="true">
      {EDGED.includes(a.set) ? <g style={OUTLINE}>{a.art}</g> : a.art}
    </svg>
  );
}
