// The end of a round: a stone card with the winning house's shield, the other houses by how far they came.

import { motion } from 'motion/react';
import { zinnenwacht } from '@tabletop/shared';
import { CoinLine } from '../MatchCoins';
import { GO, LABEL, PILL, STONE } from './zwStyle';
import { Shield, houseName } from './ZwParts';

type View = zinnenwacht.View;

export function ZwWin({ g, myId, isHost, onAgain, onLeave }: { g: View; myId: string | null; isHost: boolean; onAgain: () => void; onLeave: () => void }) {
  const board = zinnenwacht.boardOf(g);
  const ranked = g.players
    .map((p) => ({ p, far: p.id === g.winner ? Infinity : zinnenwacht.progress(board, p.house) }))
    .sort((a, b) => b.far - a.far);
  const winner = ranked[0]!.p;
  const mine = winner.id === myId;

  return (
    <motion.div className="absolute inset-0 z-[60] grid place-items-center p-[16px] [background:rgba(4,6,8,0.68)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
      <motion.div
        className={`relative w-[min(400px,100%)] overflow-hidden p-[26px_24px_22px] rounded-[18px] text-center ${STONE}`}
        initial={{ y: 24, scale: 0.94, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ type: 'spring', duration: 0.6, bounce: 0.3, delay: 0.15 }}
        role="dialog"
        aria-label="Spielende"
      >
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[150px] [background:radial-gradient(60%_100%_at_50%_0%,rgba(190,196,202,0.45),transparent)]" />
        <p className={`relative m-0 ${LABEL}`}>Die Feste ist erobert</p>
        <motion.div className="relative mx-auto mt-[10px] grid w-[96px] place-items-center" initial={{ scale: 0.4, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', duration: 0.8, bounce: 0.5, delay: 0.4 }}>
          <Shield house={winner.house} size="w-[96px]" className="[filter:drop-shadow(0_6px_10px_rgba(0,0,0,0.6))]" />
        </motion.div>
        <h2 className="relative m-[10px_0_2px] [font:900_28px/1.1_Georgia,serif] [letter-spacing:0.06em] [color:#eceef0] [text-shadow:0_2px_0_#000]">{mine ? 'Du hast gewonnen!' : `${winner.name} siegt!`}</h2>
        <p className="relative m-[0_0_16px] text-[14px] [color:#c9c3b2]">Haus {houseName(winner.house)}</p>

        <ol className="relative grid gap-[6px] m-0 p-0 list-none">
          {ranked.map((r, i) => (
            <motion.li key={r.p.id} className="flex items-center gap-[10px] p-[5px_12px_5px_6px] rounded-[10px] [background:rgba(0,0,0,0.35)] data-[me]:[box-shadow:inset_0_0_0_1.5px_#aab0b6]" data-me={r.p.id === myId || undefined} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7 + i * 0.1 }}>
              <span className="grid place-items-center size-[26px] flex-none rounded-[7px] [font:900_15px/1_Georgia,serif] [background:#aab0b6] [color:#15181a]" style={i ? { background: '#6c747c', color: '#f0e6cf' } : undefined}>{i + 1}</span>
              <Shield house={r.p.house} size="w-[24px]" />
              <span className="grow truncate text-left [font:800_14px/1.2_system-ui,sans-serif]">{r.p.name}</span>
              <small className="[color:#aeb2b6]">{houseName(r.p.house)}</small>
            </motion.li>
          ))}
        </ol>

        <CoinLine className="relative [color:#eceef0] mt-[8px]" />
        <motion.div className="relative mt-[14px] flex justify-center gap-[10px]" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }}>
          <button className={PILL} onClick={onLeave}>
            Zurück
          </button>
          {isHost ? (
            <button className={`${PILL} ${GO}`} onClick={onAgain}>
              Nochmal
            </button>
          ) : (
            <span className="self-center text-[13px] [color:#c9c3b2]">Warten auf den Host …</span>
          )}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
