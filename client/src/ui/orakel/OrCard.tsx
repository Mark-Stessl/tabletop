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
    <span className="orc orc--back relative block w-full h-full rounded-[10px] overflow-hidden [background:repeating-conic-gradient(from_0deg_at_50%_46%,_rgba(233,_199,_123,_0.08)_0_4deg,_transparent_4deg_15deg),_linear-gradient(160deg,_#241a4f,_#120d2c)] [border:2px_solid_#d6b169] [color:var(--cc)] [transition:box-shadow_0.2s_ease,_filter_0.2s_ease] data-[trump]:[box-shadow:0_0_0_1px_color-mix(in_srgb,_var(--cc)_70%,_transparent),_0_0_20px_-4px_var(--cc)] [--cc:#e9c77b]" aria-label="Verdeckte Karte">
      <span className="absolute [inset:5px] rounded-[6px] [border:1.5px_solid_var(--cc)] opacity-[0.85]" />
      <span className="absolute [inset:22%_20%_30%] [color:#e9c77b] [filter:drop-shadow(0_0_8px_rgba(233,_199,_123,_0.6))]">
        <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden>
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <path d="M12 3.5 13.6 10.4 20.5 12 13.6 13.6 12 20.5 10.4 13.6 3.5 12 10.4 10.4Z" fill="currentColor" />
        </svg>
      </span>
      <span className="orc__name absolute left-[0] right-[0] bottom-[12%] text-center [font:700_12px/1_var(--font-display)] [letter-spacing:0.12em] uppercase [color:#f2dfae]">?</span>
      <img className="orc__art absolute inset-0 z-[1] w-full h-full rounded-[inherit] [object-fit:fill] pointer-events-none select-none opacity-[0] [transition:opacity_0.25s_ease] data-[on]:opacity-[1]" src={CARD_BACK_URL} alt="" draggable={false} decoding="async" onLoad={(e) => e.currentTarget.setAttribute('data-on', '')} />
    </span>
  );
}

export function OrCard({ card, small, trump }: { card: Card; small?: boolean; trump?: boolean }) {
  const special = card.suit === null;
  const isOrakel = card.rank === orakel.ORAKEL;
  const col = special ? (isOrakel ? '#7b2cff' : '#ff4fc4') : SUIT_COLOR[card.suit as OrSuit];
  return (
    <span className="orc relative block w-full h-full rounded-[10px] overflow-hidden [background:radial-gradient(circle_at_50%_50%,_color-mix(in_srgb,_var(--cc)_30%,_transparent),_transparent_70%),_linear-gradient(180deg,_#1d2a52,_#0f1733)] [border:2px_solid_#d6b169] [color:var(--cc)] [transition:box-shadow_0.2s_ease,_filter_0.2s_ease] data-[trump]:[box-shadow:0_0_0_1px_color-mix(in_srgb,_var(--cc)_70%,_transparent),_0_0_20px_-4px_var(--cc)]" data-small={small || undefined} data-trump={trump || undefined} data-kind={special ? (isOrakel ? 'orakel' : 'narr') : 'suit'} style={{ ['--cc' as string]: col }} aria-label={cardLabel(card) + (trump ? ' (Trumpf)' : '')}>
      <span className="absolute [inset:5px] rounded-[6px] [border:1.5px_solid_var(--cc)] opacity-[0.85]" />
      {trump && <span className="orc__trump absolute top-[5px] right-[auto] z-[4] w-[auto] p-[2px_7px_2px_6px] [rotate:none] [background:linear-gradient(180deg,_#fbe7a6,_#d9a94a)] [color:#241703] [font:800_9px/1.25_var(--font-sans)] [letter-spacing:0.08em] text-center uppercase [box-shadow:0_0_0_1px_rgba(60,_38,_4,_0.55),_0_2px_6px_rgba(0,_0,_0,_0.6)] left-[50%] [translate:-50%_0] rounded-[999px] whitespace-nowrap before:[content:'✦_']">Trumpf</span>}
      {special ? (
        <>
          <span className="orc__big absolute [inset:0_0_22%_0] grid [place-items:center] [font:800_46px/1_var(--font-display)] max-[760px]:text-[32px]">{isOrakel ? <OrakelOrb /> : <NarrMask />}</span>
          <span className="orc__name absolute left-[0] right-[0] bottom-[12%] text-center [font:700_12px/1_var(--font-display)] [letter-spacing:0.12em] uppercase [color:#f2dfae]">{isOrakel ? 'Orakel' : 'Narr'}</span>
        </>
      ) : (
        <>
          <span className="orc__corner absolute top-[9px] left-[9px] grid [justify-items:center] gap-[2px] max-[760px]:top-[6px] max-[760px]:left-[6px]">
            <b>{card.rank}</b>
            <i>
              <SuitIcon suit={card.suit as OrSuit} colored={false} />
            </i>
          </span>
          <span className="orc__big absolute [inset:0_0_18%_0] grid [place-items:center] [font:800_46px/1_var(--font-display)] max-[760px]:text-[32px]">{card.rank}</span>
          <span className="orc__glyph absolute left-[50%] bottom-[12%] w-[26px] h-[26px] [transform:translateX(-50%)] max-[760px]:w-[18px] max-[760px]:h-[18px]">
            <SuitIcon suit={card.suit as OrSuit} colored={false} />
          </span>
        </>
      )}
      {/* the illustration covers the drawn placeholder once it has loaded */}
      <img className="orc__art absolute inset-0 z-[1] w-full h-full rounded-[inherit] [object-fit:fill] pointer-events-none select-none opacity-[0] [transition:opacity_0.25s_ease] data-[on]:opacity-[1]" src={cardArtUrl(card)} alt="" draggable={false} decoding="async" onLoad={(e) => e.currentTarget.setAttribute('data-on', '')} />
      {/* suit colour rim on top of the art, so suits tell apart at a glance (Orakel: purple, Narr: magenta) */}
      <span className="orc__rim absolute inset-0 z-[2] rounded-[inherit] [box-shadow:inset_0_0_0_3px_var(--cc),_inset_0_0_14px_-2px_var(--cc)] pointer-events-none" />
    </span>
  );
}
