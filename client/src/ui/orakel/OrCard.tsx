// Orakel card face: the illustration (cardArtUrl) over a drawn placeholder (suit colour, big number,
// suit symbol; the Orakel shows the orb, the Narr the fool's cap) that shows while the picture loads.

import { orakel } from '@tabletop/shared';
import { NarrMask, OrakelOrb, SUIT_COLOR, SuitIcon, type OrSuit } from './OrIcons';
import { CARD_BACK_URL, cardArtUrl } from './cardArtUrl';

type Card = orakel.Card;

export function cardLabel(c: Card): string {
  if (c.rank === orakel.ORAKEL) return 'Orakel';
  if (c.rank === orakel.NARR) return 'Narr';
  return `${orakel.SUIT_NAMES[c.suit!]} ${c.rank}`;
}

/** face-down card (the blind round): night sky, gold ring and star */
export function OrCardBack() {
  return (
    <span className="orc orc--back" aria-label="Verdeckte Karte">
      <span className="orc__frame" />
      <span className="orc__back-star">
        <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden>
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <path d="M12 3.5 13.6 10.4 20.5 12 13.6 13.6 12 20.5 10.4 13.6 3.5 12 10.4 10.4Z" fill="currentColor" />
        </svg>
      </span>
      <span className="orc__name">?</span>
      <img className="orc__art" src={CARD_BACK_URL} alt="" draggable={false} decoding="async" onLoad={(e) => e.currentTarget.setAttribute('data-on', '')} />
    </span>
  );
}

export function OrCard({ card, small, trump }: { card: Card; small?: boolean; trump?: boolean }) {
  const special = card.suit === null;
  const isOrakel = card.rank === orakel.ORAKEL;
  const col = special ? (isOrakel ? '#9fc4ff' : '#d9b8ff') : SUIT_COLOR[card.suit as OrSuit];
  return (
    <span className="orc" data-small={small || undefined} data-trump={trump || undefined} data-kind={special ? (isOrakel ? 'orakel' : 'narr') : 'suit'} style={{ ['--cc' as string]: col }} aria-label={cardLabel(card) + (trump ? ' (Trumpf)' : '')}>
      <span className="orc__frame" />
      {trump && <span className="orc__trump">Trumpf</span>}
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
      {/* the illustration covers the drawn placeholder once it has loaded */}
      <img className="orc__art" src={cardArtUrl(card)} alt="" draggable={false} decoding="async" onLoad={(e) => e.currentTarget.setAttribute('data-on', '')} />
      {/* suit colour on top of the art: a coloured rim and a suit badge on the left edge, so suits tell apart at a glance */}
      <span className="orc__rim" />
      {!special && (
        <span className="orc__suit">
          <SuitIcon suit={card.suit as OrSuit} colored={false} />
        </span>
      )}
    </span>
  );
}
