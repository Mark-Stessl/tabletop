// Where each Orakel card's illustration lives (client/public/orakel-cards, 400 x 600 WebP, cut from
// the sheets in assets/orakel-cards). No three.js here: the HUD and the 3D scene both use it.

import { orakel } from '@tabletop/shared';

const base = `${import.meta.env.BASE_URL}orakel-cards/`;
/** bump when card art is replaced under the same file name, so browsers drop their cached copy */
const V = '?v=3';

export function cardArtUrl(c: orakel.Card): string {
  if (c.rank === orakel.ORAKEL) return `${base}orakel-${((c.id - 52) % 4) + 1}.webp${V}`;
  if (c.rank === orakel.NARR) return `${base}narr-${((c.id - 56) % 4) + 1}.webp${V}`;
  return `${base}${c.suit}-${String(c.rank).padStart(2, '0')}.webp${V}`;
}

export const CARD_BACK_URL = `${base}back.webp`;
