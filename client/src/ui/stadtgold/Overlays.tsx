import { play } from '../../audio/sound';
import { CoinLine } from '../MatchCoins';
import { FbConfetti } from '../farbblitz/FbConfetti';
// Drawn-card overlay, turn history and the game-over ranking.

import { useEffect, useMemo, useRef, useState } from 'react';
import { cardIndex, drawCardBack, drawCardFace } from '../../scene/stadtgold/cardArt';
import { motion } from 'motion/react';
import { stadtgold, type SgSeat } from '@tabletop/shared';
import { EASE_OUT, SPRING } from '../common';
import { TokenIcon } from './TokenIcon';
import { deckName, describeEvent, findCard, money, pcs, playerName, type Lang } from './sg';

// ---------------------------------------------------------------------------------------------
// drawn card

export interface DrawnCard {
  key: number;
  player: string;
  deck: stadtgold.DeckId;
  cardId: string;
}

const CARD_MIN_MS = 5000;
const CARD_MAX_MS = 12_000;

export function CardOverlay({
  card,
  game,
  seats,
  board,
  lang,
  myId,
  onClose,
}: {
  card: DrawnCard;
  game: stadtgold.State;
  seats: SgSeat[];
  board: stadtgold.Board;
  lang: Lang;
  myId: string | null;
  onClose: () => void;
}) {
  const c = findCard(board, card.deck, card.cardId);
  // longer texts stay longer; hovering pauses the countdown (the CSS bar pauses with it)
  const ms = Math.min(CARD_MAX_MS, Math.max(CARD_MIN_MS, 4000 + (c?.text[lang].length ?? 0) * 45));
  const [paused, setPaused] = useState(false);
  const left = useRef(ms);
  // the card sounds like what it does to whoever drew it
  useEffect(() => {
    const e = c?.effect;
    if (!e) return;
    const good = e.kind === 'collect' || e.kind === 'collectEach' || e.kind === 'jailCard' || (e.kind === 'moveTo' && e.space === stadtgold.SPACE.GO);
    const bad = e.kind === 'pay' || e.kind === 'payEach' || e.kind === 'repairs' || e.kind === 'goToJail';
    play(good ? 'sgGood' : bad ? 'sgBad' : 'sgCard');
    // once per card
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (paused) return;
    const start = Date.now();
    const t = setTimeout(onClose, left.current);
    return () => {
      clearTimeout(t);
      left.current -= Date.now() - start;
    };
  }, [paused, onClose]);
  const [art, cover] = useMemo(() => {
    const look = { ...(card.deck === 'chance' ? { color: '#e07a2f', glyph: '?' } : { color: '#2f6f9f', glyph: '★' }), deckName: deckName(card.deck, lang) };
    const face = document.createElement('canvas');
    drawCardFace(face, look, c, c?.text[lang] ?? '', cardIndex(board, card.deck, card.cardId));
    const back = document.createElement('canvas');
    drawCardBack(back, look);
    return [face.toDataURL('image/png'), back.toDataURL('image/png')];
  }, [c, card.deck, card.cardId, board, lang]);
  const who = card.player === myId ? 'Du ziehst' : `${playerName(game, seats, card.player)} zieht`;
  return (
    <motion.button
      type="button"
      className="sg-drawn"
      data-deck={card.deck}
      onClick={onClose}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      aria-live="assertive"
      aria-label={`${who} eine ${deckName(card.deck, lang)}-Karte: ${c?.text[lang] ?? ''}. Zum Schließen tippen.`}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, y: 40, scale: 0.9, transition: { duration: 0.2, ease: EASE_OUT } }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
    >
      {/* arrives showing its cover (where the 3D card left off), then flips open */}
      <motion.span className="sg-drawn__flip" initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ duration: 0.75, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}>
        <img className="absolute inset-0 w-full h-full rounded-[22px] [backface-visibility:hidden] [box-shadow:0_40px_80px_-24px_rgba(0,_0,_0,_0.8),_0_0_0_1px_rgba(212,_175,_55,_0.35),_0_0_60px_-10px_rgba(243,_210,_122,_0.35)]" src={art} alt="" draggable={false} />
        <img className="absolute inset-0 w-full h-full rounded-[22px] [backface-visibility:hidden] [box-shadow:0_40px_80px_-24px_rgba(0,_0,_0,_0.8),_0_0_0_1px_rgba(212,_175,_55,_0.35),_0_0_60px_-10px_rgba(243,_210,_122,_0.35)] [transform:rotateY(180deg)]" src={cover} alt="" draggable={false} />
      </motion.span>
      <span className="text-[12px] text-text [text-shadow:0_1px_3px_rgba(0,_0,_0,_0.7)]">{who} diese Karte</span>
      <span className="absolute left-[0] right-[0] bottom-[0] h-[3px] [background:currentColor] opacity-[0.28] [transform-origin:left] [animation:sg-drawn-timer_linear_forwards] data-[paused]:[animation-play-state:paused]" style={{ animationDuration: `${ms}ms` }} data-paused={paused || undefined} />
    </motion.button>
  );
}

// ---------------------------------------------------------------------------------------------
// history

export function HistoryList({ game, board, lang, myId }: { game: stadtgold.State; board: stadtgold.Board; lang: Lang; myId: string | null }) {
  const items = [...game.history]
    .reverse()
    // offers between others are their business
    .filter(({ event: e }) => !('trade' in e) || e.type === 'tradeAccepted' || e.trade.from === myId || e.trade.to === myId)
    .map((e) => ({ seq: e.seq, d: describeEvent(game, board, e.event, lang), i: 0 }))
    .filter((x) => x.d);
  if (!items.length) return <p className="muted small sg-empty">Noch ist nichts passiert.</p>;
  return (
    <ol className="sg-history [list-style:none] m-[0] p-[0] text-[13px] [line-height:1.4]" aria-label="Verlauf, neueste zuerst">
      {items.map((x, k) => (
        <li key={`${x.seq}-${k}`} data-divider={x.d!.divider || undefined}>
          {x.d!.text}
        </li>
      ))}
    </ol>
  );
}
