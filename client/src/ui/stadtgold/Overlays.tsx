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

// ---------------------------------------------------------------------------------------------
// game over

export function SgGameOver({
  game,
  seats,
  myId,
  isHost,
  onAgain,
  onHome,
  onViewBoard,
}: {
  game: stadtgold.State;
  seats: SgSeat[];
  myId: string | null;
  isHost: boolean;
  onAgain: () => void;
  onHome: () => void;
  onViewBoard: () => void;
}) {
  const ev = [...game.history].reverse().find((e) => e.event.type === 'gameOver')?.event as
    | Extract<stadtgold.GameEvent, { type: 'gameOver' }>
    | undefined;
  // ranking from the event; eliminated players follow (last out = better)
  const ranked = ev?.ranking ?? stadtgold.activePlayers(game).map((p) => ({ player: p.id, netWorth: stadtgold.netWorth(game, p.id) })).sort((a, b) => b.netWorth - a.netWorth);
  const out = game.players.filter((p) => !ranked.some((r) => r.player === p.id));
  const rows = [...ranked.map((r) => ({ id: r.player, worth: r.netWorth as number | null })), ...out.map((p) => ({ id: p.id, worth: null }))];
  const winner = game.winner ?? rows[0]?.id ?? null;
  const title = winner === myId ? 'Du hast gewonnen!' : winner ? `${playerName(game, seats, winner)} gewinnt!` : 'Spiel beendet';

  /** the last place shows first, the winner last */
  const revealAt = (i: number) => 0.25 + (rows.length - 1 - i) * 0.35;

  return (
    <motion.div
      className="overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.25 }}
      role="dialog"
      aria-modal
      aria-labelledby="sg-over-title"
    >
      <FbConfetti delay={revealAt(0)} />
      <motion.div
        className="panel gameover sg-over"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
      >
        <p className="eyebrow">{ev?.reason === 'timeLimit' ? 'Zeit abgelaufen' : 'Spiel beendet'}</p>
        <h2 id="sg-over-title" className="[font-family:var(--font-display)] text-[32px] font-[600] [line-height:1.1] [text-wrap:balance] max-[640px]:text-[26px]">
          {title}
        </h2>
        <ol className="sg-rank [list-style:none] m-[8px_0] p-[0] w-full flex flex-col gap-[6px]">
          {rows.map((r, i) => {
            const p = game.players.find((x) => x.id === r.id);
            const seat = seats.find((s) => s.id === r.id);
            return (
              <motion.li
                key={r.id}
                style={pcs(p?.color ?? '#888')}
                data-me={r.id === myId || undefined}
                data-first={i === 0 || undefined}
                className={i === 0 ? '!py-[14px] text-[18px] [box-shadow:0_0_0_2px_#f7d98a,_0_0_24px_-4px_rgba(247,_217,_138,_0.8)]' : undefined}
                initial={{ opacity: 0, x: -30, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                transition={{ ...SPRING, delay: revealAt(i) }}
              >
                <span className="w-[22px] [font-family:var(--font-display)] font-[700] text-muted">{i + 1}.</span>
                <TokenIcon token={seat?.token ?? null} color={p?.color ?? '#888'} size={28} />
                <span className="sg-rank__name truncate [flex:1] font-[600]">{p?.name ?? '?'}</span>
                <span className="[font-variant-numeric:tabular-nums] font-[600] text-muted">{r.worth === null ? 'bankrott' : money(r.worth)}</span>
              </motion.li>
            );
          })}
        </ol>
        <CoinLine />
        <div className="w-full flex flex-col gap-[6px] mt-[14px]">
          {isHost && (
            <button className="btn btn--primary btn--lg sg-btn-gold" onClick={onAgain}>
              Nochmal spielen
            </button>
          )}
          <button className={`btn ${isHost ? 'btn--secondary' : 'btn--primary sg-btn-gold'} btn--lg`} onClick={onHome}>
            Zur Spieleauswahl
          </button>
          <button className="btn btn--ghost" onClick={onViewBoard}>
            Brett ansehen
          </button>
        </div>
        {!isHost && <p className="muted small">Der Host kann eine neue Runde starten.</p>}
      </motion.div>
    </motion.div>
  );
}
