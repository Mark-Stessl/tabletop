// The dice skins a player can own, and who wears which one in the room. The database stores only the index: never move one.
// The die always shows the skin of the player whose turn it is.
import { useSyncExternalStore } from 'react';
import type { Rarity } from './avatars';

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
];
/** the welcome present for everybody with an account */
export const GIFT = 1;

/** the games with a die on the table; each can keep its own die */
export const DICE_GAMES = [
  { id: 'mensch', name: 'Flutwacht' },
  { id: 'stadtgold', name: 'Stadtgold' },
  { id: 'wolkenkurbel', name: 'Wolkenkurbel' },
] as const;

export const diceFile = (id: number, layer: 'farbe' | 'licht' | 'stoff' | 'bild') => `${import.meta.env.BASE_URL}dice/${id}-${layer}.webp`;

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

let worn: Record<string, number> = {};
const listeners = new Set<() => void>();
/** the looks the room sent: whose die looks how */
export function wearDice(looks: Record<string, [number, number, number?]> | undefined) {
  worn = Object.fromEntries(Object.entries(looks ?? {}).map(([id, l]) => [id, DICE[l[2] ?? 0] ? (l[2] ?? 0) : 0]));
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
