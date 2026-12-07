// Placeholder Orakel card face (until the illustrated cards exist): suit colour, big number, suit
// symbol; the Orakel shows the orb, the Narr the fool's cap. Same look as the 3D cards (cardArt.ts).

import { orakel } from '@tabletop/shared';
import { NarrMask, OrakelOrb, SUIT_COLOR, SuitIcon, type OrSuit } from './OrIcons';

type Card = orakel.Card;

export function cardLabel(c: Card): string {
  if (c.rank === orakel.ORAKEL) return 'Orakel';
  if (c.rank === orakel.NARR) return 'Narr';
  return `${orakel.SUIT_NAMES[c.suit!]} ${c.rank}`;
}

export function OrCard({ card, small }: { card: Card; small?: boolean }) {
  const special = card.suit === null;
  const isOrakel = card.rank === orakel.ORAKEL;
  const col = special ? (isOrakel ? '#9fc4ff' : '#d9b8ff') : SUIT_COLOR[card.suit as OrSuit];
  return (
    <span className="orc" data-small={small || undefined} data-kind={special ? (isOrakel ? 'orakel' : 'narr') : 'suit'} style={{ ['--cc' as string]: col }} aria-label={cardLabel(card)}>
      <span className="orc__frame" />
      {special ? (
        <>
          <span className="orc__big orc__big--icon">{isOrakel ? <OrakelOrb /> : <NarrMask />}</span>
          <span className="orc__name">{isOrakel ? 'Orakel' : 'Narr'}</span>
        </>
      ) : (
        <>
          <span className="orc__corner">
            <b>{card.rank}</b>
            <i>
              <SuitIcon suit={card.suit as OrSuit} colored={false} />
            </i>
          </span>
          <span className="orc__big">{card.rank}</span>
          <span className="orc__glyph">
            <SuitIcon suit={card.suit as OrSuit} colored={false} />
          </span>
        </>
      )}
    </span>
  );
}
