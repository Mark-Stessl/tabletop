// Player list: token chip, name, colour, cash, turn highlight, jail / bankrupt badges, connection.
// Desktop: collapsible card top-left. Phone: horizontal strip along the top.

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { CodeTip, SPRING } from '../common';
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
        className="flex items-center gap-[6px] w-full min-h-[36px] p-[4px_8px] [border:0] rounded-[10px] [background:none] text-[12px] text-left max-[640px]:hidden"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="sg-players-list"
      >
        <span className="group relative inline-block">
          <span className="eyebrow">Raum</span> <span className="mono-code">{roomCode}</span>
          <CodeTip playing={!over} className="[--code-bg:linear-gradient(180deg,_#1d2c4d,_#131d36)] [--code-ink:#fff8ec] [--code-line:var(--gold,_#e0ae3a)] [--code-head:var(--gold-hi,_#f7d98a)]" />
        </span>
        <span className="sg-players__count ml-[auto] text-faint">{game.players.filter((p) => !p.eliminated).length} im Spiel</span>
        <Chevron open={open} />
      </button>
      {/* folds away smoothly instead of vanishing; on a phone the row of players always stays */}
      <div className={`grid max-[640px]:![grid-template-rows:1fr] max-[640px]:!opacity-100 max-[640px]:!visible ${open ? 'visible [grid-template-rows:1fr] [transition:grid-template-rows_0.45s_cubic-bezier(0.32,0.72,0,1),opacity_0.3s_ease_0.08s]' : 'invisible [grid-template-rows:0fr] opacity-0 [transition:grid-template-rows_0.45s_cubic-bezier(0.32,0.72,0,1),opacity_0.25s_ease,visibility_0s_0.45s]'}`}>
      <div className={`min-h-0 min-w-0 max-[640px]:![overflow:visible] ${open ? '[overflow:visible] [transition:overflow_0s_0.45s_allow-discrete]' : 'overflow-hidden'}`}>
      <ul id="sg-players-list" className="sg-players__list [list-style:none] m-[0] p-[0] grid gap-[2px] max-h-[calc(100dvh_-_240px)] [overflow-y:auto] [scrollbar-width:thin] min-[641px]:max-h-none min-[641px]:[overflow:visible] max-[640px]:flex max-[640px]:max-h-[none] max-[640px]:[overflow-x:auto] max-[640px]:[overflow-y:hidden] max-[640px]:[scrollbar-width:none] max-[640px]:gap-[4px]">
        {game.players.map((p) => {
          const seat = seats.find((s) => s.id === p.id);
          const active = !over && p.id === game.current;
          const isMe = p.id === myId;
          return (
            <li key={p.id}>
              <button
                type="button"
                className="sg-player relative [isolation:isolate] flex items-center gap-[8px] w-full min-h-[40px] p-[6px_8px] [border:0] rounded-[11px] [background:none] text-left [transition:opacity_200ms_var(--ease-out),_background-color_160ms_var(--ease-out)] hover:[background:var(--surface-hi)] data-[out]:opacity-[0.45] max-[640px]:flex-col max-[640px]:items-center max-[640px]:gap-[2px] max-[640px]:min-w-[64px] max-[640px]:min-h-[56px] max-[640px]:p-[4px_6px] max-[380px]:min-w-[54px] max-[380px]:p-[4px_3px]"
                data-me={isMe || undefined}
                data-active={active || undefined}
                data-out={p.eliminated || undefined}
                style={pcs(p.color)}
                onClick={() => onSelect(p.id)}
                aria-label={`${p.name}${isMe ? ' (du)' : ''}: ${p.cash} Taler${p.inJail ? ', im Turm' : ''}${p.eliminated ? ', bankrott' : ''}${active ? ', ist dran' : ''} – Besitz ansehen`}
              >
                {active && <motion.span layoutId="sg-turn-highlight" className="sg-player__highlight" transition={SPRING} />}
                <TokenIcon token={seat?.token ?? null} color={p.color} size={26} className="sg-player__token" />
                <span className="sg-player__name truncate [flex:1] flex items-center gap-[6px] font-[600] text-[14px] max-[640px]:justify-center max-[640px]:max-w-[76px] max-[640px]:text-[11.5px] max-[640px]:gap-[3px] max-[380px]:max-w-[60px] max-[380px]:text-[10.5px]">
                  {p.name}
                </span>
                {p.inJail && !p.eliminated && (
                  <span className="sg-badge sg-badge--jail">
                    Turm
                  </span>
                )}
                {p.eliminated && <span className="sg-badge sg-badge--out">Pleite</span>}
                {seat?.isBot && <span className="tag tag--bot [color:#a8d8c8]! [background:rgba(120,_200,_170,_0.12)]! gap-[3px]!">Bot</span>}
                {seat && !seat.connected && <span className="conn-dot" title="Getrennt" />}
                <span className="sg-player__cash relative [flex:none] text-[13px] font-[600] [font-variant-numeric:tabular-nums] [color:#f3d58a] max-[640px]:text-[11.5px]" aria-hidden>
                  <NumberFlow value={p.eliminated ? 0 : p.cash} locales="de-DE" suffix={` ${TALER}`} />
                  <CashDelta cash={p.cash} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {onRules && (
        <button type="button" className="flex items-center justify-center gap-[7px] w-[calc(100%_-_20px)] m-[4px_10px_10px] h-[32px] [border:1px_solid_rgb(224_174_58_/_0.55)] rounded-[9px] [background:var(--hall-2,_#13203a)] [color:var(--gold-hi,_#f7d98a)] [font:650_13px/1_var(--font-sans,_inherit)] cursor-pointer [transition:background-color_0.15s_ease-out,_transform_0.12s_ease-out] hover:[background:#22355a] active:[transform:scale(0.97)]" onClick={onRules} title="Spielregeln">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
            <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
          </svg>
          Regeln
        </button>
      )}
      </div>
      </div>
    </aside>
  );
}

/** how much just came in or went out, floating off the balance */
function CashDelta({ cash }: { cash: number }) {
  const before = useRef(cash);
  const [delta, setDelta] = useState<{ n: number; at: number } | null>(null);
  useEffect(() => {
    const n = cash - before.current;
    before.current = cash;
    if (!n) return;
    setDelta({ n, at: Date.now() });
    const t = setTimeout(() => setDelta(null), 2200);
    return () => clearTimeout(t);
  }, [cash]);
  return (
    <AnimatePresence>
      {delta && (
        <motion.span
          key={delta.at}
          className={`pointer-events-none absolute right-[-4px] top-[-14px] z-[40] rounded-[999px] p-[2px_9px] text-[13px] [box-shadow:0_2px_8px_rgba(0,_0,_0,_0.5)] font-[800] whitespace-nowrap [color:#fff] ${delta.n > 0 ? '[background:#2f9e4c]' : '[background:#c8463b]'}`}
          initial={{ opacity: 0, y: 8, scale: 0.7 }}
          animate={{ opacity: 1, y: -4, scale: 1 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ type: 'spring', stiffness: 380, damping: 22 }}
        >
          {delta.n > 0 ? '+' : '−'}
          {Math.abs(delta.n)}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg className="text-muted [transition:transform_200ms_var(--ease-out)] data-[open]:[transform:rotate(180deg)]" data-open={open || undefined} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
