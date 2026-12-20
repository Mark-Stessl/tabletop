// The end of a round: the winner sits on the top branch of the oak, the others on the branches below, with the
// squirrels they caught as acorns. Rays turn behind the tree and leaves and acorns rain down.

import { motion } from 'motion/react';
import { eichhoernchen, EC_SEAT_COLORS } from '@tabletop/shared';
import { Squirrel } from './EcIcons';
import { WoodButton } from './EcParts';
import { PILL } from './ecStyle';

type View = eichhoernchen.View;

const seatOf = (color: string) => Math.max(0, EC_SEAT_COLORS.indexOf(color as (typeof EC_SEAT_COLORS)[number]));
const CONFETTI = ['#6fb04e', '#c9783a', '#e9c796', '#d6453a', '#2b86d4', '#e08a2e'];

function Acorn() {
  return (
    <svg aria-hidden viewBox="0 0 14 18" className="size-[19px] flex-none">
      <path d="M2 9h10q0 8-5 9-5-1-5-9Z" fill="#d39a5c" stroke="#5a3416" strokeWidth="1.2" />
      <path d="M1 9q0-6 6-6t6 6Z" fill="#7d4a22" stroke="#3a2210" strokeWidth="1.2" />
      <path d="M7 3V0" stroke="#3a2210" strokeWidth="1.6" />
    </svg>
  );
}

export function EcWin({ g, myId, isHost, onAgain, onLeave }: { g: View; myId: string | null; isHost: boolean; onAgain: () => void; onLeave: () => void }) {
  const ranked = g.players.map((p, i) => ({ p, pts: g.points[i]! })).sort((a, b) => a.pts - b.pts);
  const winners = ranked.filter((r) => g.winners.includes(r.p.id));
  const me = winners.some((w) => w.p.id === myId);
  const title = me ? 'DU HAST GEWONNEN!' : winners.length > 1 ? 'GLEICHSTAND!' : 'GEWONNEN!';
  const sub = winners.length > 1 ? winners.map((w) => w.p.name).join(' & ') : `${winners[0]?.p.name ?? '?'} · nur ${winners[0]?.pts ?? 0} Eichhörnchen`;
  const n = ranked.length;
  return (
    <motion.div className="absolute inset-0 z-[60] overflow-hidden [background:radial-gradient(70%_60%_at_50%_38%,rgba(45,107,76,0.96),rgba(15,46,35,0.97)_70%,rgba(6,19,13,0.98))]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.8, duration: 0.5 }}>
      <div aria-hidden className="ec-rays pointer-events-none absolute left-1/2 top-[34%] size-[1100px] -ml-[550px] -mt-[550px]" />
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {Array.from({ length: 28 }, (_, i) => (
          <i key={i} className="ec-conf absolute -top-[24px] w-[12px] h-[16px] rounded-[50%_0]" style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % 6], animationDuration: `${4 + (i % 5)}s`, animationDelay: `${-(i % 7) * 1.1}s` }} />
        ))}
      </div>

      <div className="relative mx-auto flex h-full w-[min(560px,100%)] flex-col items-center px-[14px] pb-[calc(var(--safe-b)_+_14px)] pt-[calc(var(--safe-t)_+_18px)]">
        <motion.h1 className="m-0 text-center [font:900_clamp(30px,6vw,44px)/1_Georgia,serif] [letter-spacing:0.03em] [color:#fff0cf] [text-shadow:0_4px_0_#3a2210,0_0_30px_rgba(255,226,154,0.55)]" initial={{ y: 26, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: 1, type: 'spring', bounce: 0.5, duration: 0.8 }}>
          {title}
        </motion.h1>
        <motion.p className="m-[6px_0_0] text-center [font:800_13px/1.3_system-ui,sans-serif] [letter-spacing:0.22em] uppercase [color:#e9c796]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.25 }}>
          {sub}
        </motion.p>

        {/* the tree: leaves on top, the trunk behind the rows, a branch per player */}
        <div className="relative my-[10px] w-full flex-1 min-h-0 [container-type:size]">
          <div aria-hidden className="absolute left-1/2 top-[-6px] h-[54px] w-[78%] -translate-x-1/2 rounded-[50%] [background:radial-gradient(#6fb04e,#3f7a30_70%)] [box-shadow:0_6px_0_#2e6a3a]" />
          <div aria-hidden className="absolute left-1/2 bottom-0 top-[30px] w-[64px] -translate-x-1/2 rounded-[10px_10px_0_0] [background:linear-gradient(90deg,#5a3216,#8a5428_50%,#5a3216)] [box-shadow:0_0_0_2px_#3a2210]" />
          <div className="relative flex h-full flex-col justify-around pt-[34px]">
            {ranked.map((r, i) => {
              const left = i % 2 === 1;
              const win = g.winners.includes(r.p.id);
              const size = win ? 'size-[64px] max-[420px]:size-[52px]' : 'size-[48px] max-[420px]:size-[42px]';
              const head = (
                <span className={`relative z-[1] grid flex-none place-items-center rounded-full ${size} ${win ? 'ec-gold' : ''} [background:radial-gradient(circle_at_35%_25%,rgba(255,255,255,0.4),transparent_55%),var(--f)] [box-shadow:inset_0_-4px_0_rgba(0,0,0,0.2),0_0_0_3px_#fff0cf]`} style={{ ['--f' as string]: ['#ee8537', '#60b6ce', '#bb8bdc', '#91ba48', '#ee6770', '#e8b144'][seatOf(r.p.color)] }}>
                  <Squirrel seat={seatOf(r.p.color)} className="size-[78%]" />
                </span>
              );
              const text = (
                <span className={`relative z-[1] grid min-w-0 gap-[2px] ${left ? 'justify-items-end text-right' : 'justify-items-start text-left'}`}>
                  <span className={`max-w-[150px] truncate rounded-full p-[2px_11px] [font:900_14px/1.2_Georgia,serif] [border:2px_solid_#4a2a12] [box-shadow:0_3px_0_#2e1a0c] max-[420px]:max-w-[110px] ${win ? '[background:linear-gradient(#fff6e0,#e9c796)] [color:#432617] [border-color:#c9985a]' : '[background:linear-gradient(#d39a5c,#7d4a22)] [color:#fff0cf]'}`}>
                    {i + 1}. {r.p.name}
                  </span>
                  <span className="inline-flex items-center gap-[5px] [font:900_19px/1_Georgia,serif] [color:#fff0cf] [text-shadow:0_2px_0_#2e1a0c]">
                    <Acorn /> {r.pts}
                  </span>
                </span>
              );
              return (
                <motion.div key={r.p.id} className="relative grid h-[min(84px,calc(100cqh/6))] [grid-template-columns:1fr_64px_1fr] items-end" initial={{ opacity: 0, y: 40, scale: 0.85 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.5 + (n - 1 - i) * 0.18, type: 'spring', bounce: 0.4, duration: 0.7 }}>
                  <div className={`relative flex h-full items-end gap-[8px] pb-[22px] ${left ? 'col-start-1 justify-end pr-[2px]' : 'col-start-3 justify-start pl-[2px]'}`}>
                    <span aria-hidden className={`absolute bottom-[8px] h-[18px] w-full rounded-full [background:linear-gradient(#a8693a,#6a3a1c)] [box-shadow:0_3px_0_#3a2210] ${left ? 'right-[-6px]' : 'left-[-6px]'}`} />
                    {left ? (
                      <>
                        {text}
                        {head}
                      </>
                    ) : (
                      <>
                        {head}
                        {text}
                      </>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        <motion.div className="relative flex gap-[10px]" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5 }}>
          <button className={PILL} onClick={onLeave}>
            Zurück
          </button>
          {isHost ? <WoodButton onClick={onAgain}>Nochmal</WoodButton> : <span className="self-center text-[13px] [color:#e9c796]">Warten auf den Host …</span>}
        </motion.div>
      </div>
    </motion.div>
  );
}
