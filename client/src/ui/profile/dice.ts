// The dice skins a player can own, and who wears which one in the room. The database stores only the index: never move one.
// The die always shows the skin of the player whose turn it is.
import { useSyncExternalStore } from 'react';
import type { Rarity } from './avatars';
import { warmBurst } from './dieBurst';

export interface DiceSkin {
  name: string;
  rarity: Rarity;
  /** 0 = not sold */
  price: number;
}
/** 0 is each game's own die */
export const DICE: DiceSkin[] = [
  { name: 'Würfel des Spiels', rarity: 'frei', price: 0 },
  { name: 'Sternenglas', rarity: 'selten', price: 0 },
  { name: 'Bernstein', rarity: 'selten', price: 250 },
  { name: 'Perlmutt', rarity: 'selten', price: 250 },
  { name: 'Runenstein', rarity: 'legendaer', price: 500 },
  { name: 'Glutstein', rarity: 'legendaer', price: 500 },
  { name: 'Lebkuchen', rarity: 'gewoehnlich', price: 100 },
  { name: 'Knopfstoff', rarity: 'gewoehnlich', price: 100 },
  { name: 'Frosteis', rarity: 'selten', price: 250 },
  { name: 'Goldriss', rarity: 'selten', price: 250 },
  { name: 'Uhrwerk', rarity: 'legendaer', price: 500 },
];
/** the order they are shown in: by rarity, the numbers above never change */
const RANK: Rarity[] = ['frei', 'gewoehnlich', 'selten', 'legendaer'];
export const DICE_SHOWN = DICE.map((_, i) => i).sort((a, b) => RANK.indexOf(DICE[a]!.rarity) - RANK.indexOf(DICE[b]!.rarity) || a - b);
/** the welcome present for everybody with an account */
export const GIFT = 1;

/** the games with a die on the table; each can keep its own die */
export const DICE_GAMES = [
  { id: 'mensch', name: 'Flutwacht' },
  { id: 'stadtgold', name: 'Stadtgold' },
  { id: 'wolkenkurbel', name: 'Wolkenkurbel' },
] as const;

/** Pictures of a die: its surface (colour, relief, roughness and metal, light), what it is like inside, `bild` for lists, `flach` its
 * six sides as they look, `teile` eight pieces that come off it. */
export type DiceLayer = 'farbe' | 'relief' | 'stoff' | 'licht' | 'innen' | 'innen-relief' | 'innen-stoff' | 'innen-licht' | 'moos' | 'moos-relief' | 'bild' | 'flach' | 'teile';
export const diceFile = (id: number, layer: DiceLayer) => `${import.meta.env.BASE_URL}dice/${id}-${layer}.webp`;

let pictures: HTMLImageElement[] | undefined;
/** The small pictures of all dice, unpacked and kept: the profile shows them the moment it opens. */
export function warmPictures() {
  pictures ??= DICE.map((_, i) => {
    const img = new Image();
    img.src = diceFile(i, 'bild');
    void img.decode().catch(() => undefined);
    return img;
  });
}

/** the skin each player in the room wears */
export const diceOf = (looks: Record<string, [number, number, number?]> | undefined): Record<string, number> =>
  Object.fromEntries(Object.entries(looks ?? {}).map(([id, l]) => [id, DICE[l[2] ?? 0] ? (l[2] ?? 0) : 0]));

let worn: Record<string, number> = {};
/** outside React; 0 = the game's own die */
export const wornDice = (player: string | undefined) => (player && worn[player]) || 0;
/** the faces of the skins at the table, loaded before the first throw */
const faces = new Map<number, HTMLImageElement[]>();
const listeners = new Set<() => void>();
/** the looks the room sent: whose die looks how */
export function wearDice(looks: Record<string, [number, number, number?]> | undefined) {
  worn = diceOf(looks);
  Object.values(worn).forEach(warmBurst);
  for (const id of Object.values(worn))
    if (id && !faces.has(id)) faces.set(id, (id === 1 ? (['farbe', 'licht'] as const) : (['flach'] as const)).map((l) => Object.assign(new Image(), { src: diceFile(id, l) })));
  // the real dice for the throw that decides who begins; loaded only when somebody wears one
  const skins = [...new Set(Object.values(worn))].filter(Boolean);
  if (skins.length)
    void import('./solidDie').then((m) => {
      (window as Window & { solidDie?: typeof m.solidDie }).solidDie = m.solidDie; // the games with a page of their own reach it here
      skins.forEach((id) => void m.warmSolid(id).catch(() => undefined));
    }, () => undefined);
  listeners.forEach((l) => l());
}
export function useWornDice(player: string | null | undefined): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => (player ? (worn[player] ?? 0) : 0),
  );
}
