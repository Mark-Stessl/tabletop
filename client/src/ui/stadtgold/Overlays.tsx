// Drawn-card overlay, turn history and the game-over ranking.

import { useEffect } from 'react';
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

const CARD_MS = 6000;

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
  useEffect(() => {
    const t = setTimeout(onClose, CARD_MS);
    return () => clearTimeout(t);
  }, [card.key, onClose]);
  const c = findCard(board, card.deck, card.cardId);
  const who = card.player === myId ? 'Du ziehst' : `${playerName(game, seats, card.player)} zieht`;
  return (
    <motion.button
      type="button"
      className="sg-drawn"
      data-deck={card.deck}
      onClick={onClose}
      aria-live="assertive"
      aria-label={`${who} eine ${deckName(card.deck, lang)}-Karte: ${c?.text[lang] ?? ''}. Zum Schließen tippen.`}
      initial={{ opacity: 0, y: 24, rotateX: 35, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.97, transition: { duration: 0.15 } }}
      transition={{ duration: 0.25, ease: EASE_OUT }}
    >
      <span className="sg-drawn__deck">{deckName(card.deck, lang)}</span>
      <span className="sg-drawn__text">{c?.text[lang] ?? '…'}</span>
      <span className="sg-drawn__who">{who} diese Karte</span>
    </motion.button>
  );
}

// ---------------------------------------------------------------------------------------------
// history

export function HistoryList({ game, board, lang }: { game: stadtgold.State; board: stadtgold.Board; lang: Lang }) {
  const items = [...game.history]
    .reverse()
    .map((e) => ({ seq: e.seq, d: describeEvent(game, board, e.event, lang), i: 0 }))
    .filter((x) => x.d);
  if (!items.length) return <p className="muted small sg-empty">Noch ist nichts passiert.</p>;
  return (
    <ol className="sg-history" aria-label="Verlauf, neueste zuerst">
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
      <motion.div
        className="panel gameover sg-over"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
      >
        <p className="eyebrow">{ev?.reason === 'timeLimit' ? 'Zeit abgelaufen' : 'Spiel beendet'}</p>
        <h2 id="sg-over-title" className="gameover__title">
          {title}
        </h2>
        <ol className="sg-rank">
          {rows.map((r, i) => {
            const p = game.players.find((x) => x.id === r.id);
            const seat = seats.find((s) => s.id === r.id);
            return (
              <motion.li
                key={r.id}
                style={pcs(p?.color ?? '#888')}
                data-me={r.id === myId || undefined}
                data-first={i === 0 || undefined}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING, delay: 0.1 + i * 0.05 }}
              >
                <span className="sg-rank__place">{i + 1}.</span>
                <TokenIcon token={seat?.token ?? null} color={p?.color ?? '#888'} size={28} />
                <span className="sg-rank__name truncate">{p?.name ?? '?'}</span>
                <span className="sg-rank__worth">{r.worth === null ? 'bankrott' : money(r.worth)}</span>
              </motion.li>
            );
          })}
        </ol>
        <div className="gameover__actions">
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
