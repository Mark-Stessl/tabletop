// Player list: token chip, name, colour, cash, turn highlight, jail / bankrupt badges, connection.
// Desktop: collapsible card top-left. Phone: horizontal strip along the top.

import { useState } from 'react';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { SPRING } from '../common';
import type { SgCtx } from './ctx';
import { TokenIcon } from './TokenIcon';
import { TALER, pcs } from './sg';

interface Props {
  ctx: SgCtx;
  roomCode: string;
  /** open a player's finances */
  onSelect: (playerId: string) => void;
  /** opens the rule book (the button sits at the foot of this panel, on the left) */
  onRules?: () => void;
}

export function PlayersPanel({ ctx, roomCode, onSelect, onRules }: Props) {
  const { game, seats, myId } = ctx;
  const [open, setOpen] = useState(true);
  const over = game.phase === 'gameOver';

  return (
    <aside className="sg-players glass" data-open={open || undefined} aria-label="Spieler">
      <button
        type="button"
        className="sg-players__head"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="sg-players-list"
      >
        <span className="eyebrow">Raum</span> <span className="mono-code">{roomCode}</span>
        <span className="sg-players__count">{game.players.filter((p) => !p.eliminated).length} im Spiel</span>
        <Chevron open={open} />
      </button>
      <ul id="sg-players-list" className="sg-players__list">
        {game.players.map((p) => {
          const seat = seats.find((s) => s.id === p.id);
          const active = !over && p.id === game.current;
          const isMe = p.id === myId;
          return (
            <li key={p.id}>
              <button
                type="button"
                className="sg-player"
                data-me={isMe || undefined}
                data-active={active || undefined}
                data-out={p.eliminated || undefined}
                style={pcs(p.color)}
                onClick={() => onSelect(p.id)}
                aria-label={`${p.name}${isMe ? ' (du)' : ''}: ${p.cash} Taler${p.inJail ? ', im Turm' : ''}${p.eliminated ? ', bankrott' : ''}${active ? ', ist dran' : ''} – Besitz ansehen`}
              >
                {active && <motion.span layoutId="sg-turn-highlight" className="sg-player__highlight" transition={SPRING} />}
                <TokenIcon token={seat?.token ?? null} color={p.color} size={26} className="sg-player__token" />
                <span className="sg-player__name truncate">
                  {p.name}
                </span>
                {p.inJail && !p.eliminated && (
                  <span className="sg-badge sg-badge--jail" title="Im Turm">
                    Turm
                  </span>
                )}
                {p.eliminated && <span className="sg-badge sg-badge--out">Pleite</span>}
                {seat?.isBot && <span className="tag tag--bot">Bot</span>}
                {seat && !seat.connected && <span className="conn-dot" title="Getrennt" />}
                <span className="sg-player__cash" aria-hidden>
                  <NumberFlow value={p.eliminated ? 0 : p.cash} locales="de-DE" suffix={` ${TALER}`} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {onRules && open && (
        <button type="button" className="sg-players__rules" onClick={onRules} title="Spielregeln">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
            <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
          </svg>
          Regeln
        </button>
      )}
    </aside>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg className="sg-chevron" data-open={open || undefined} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
