// Game-over overlay with a ranking podium.

import { CoinLine } from './MatchCoins';
import { motion } from 'motion/react';
import type { Color, GameState } from '@tabletop/shared';
import { COLOR_HEX, EASE_OUT, nameOf } from './common';
import { FbConfetti } from './farbblitz/FbConfetti';

interface Props {
  state: GameState;
  myColor: Color | null;
  onHome: () => void;
  onViewBoard: () => void;
}

const MEDAL = ['#ffd34a', '#c9ced6', '#cd8a52'];

/** a flat Pöppel in the player's colour */
function Pawn({ color }: { color: string }) {
  return (
    <svg viewBox="-16 -58 32 62" style={{ width: 'var(--w)' }} aria-hidden>
      <ellipse cx="0" cy="0" rx="13" ry="4" fill="#0006" />
      <path d="M-12 0 Q-12 -6 -6 -8 Q-3 -20 -3 -26 Q-9 -28 -9 -34 H9 Q9 -28 3 -26 Q3 -20 6 -8 Q12 -6 12 0Z" fill={color} stroke="#0004" strokeWidth="1" />
      <circle cx="0" cy="-42" r="10" fill={color} stroke="#0004" strokeWidth="1" />
      <circle cx="-3" cy="-45" r="3" fill="#fff" opacity=".55" />
    </svg>
  );
}

/** the sea chart's cutter, as it looks on the board: two sails, striped hull, pennant */
function Cutter({ color }: { color: string }) {
  return (
    <svg viewBox="-16 -58 32 62" style={{ width: 'var(--w)' }} aria-hidden>
      <path d="M-15 1q3.75-3 7.5 0t7.5 0 7.5 0 7.5 0" fill="none" stroke="#8fe0ea" strokeWidth="1.6" strokeLinecap="round" opacity=".75" />
      <rect x="-1.1" y="-51" width="2.2" height="40" rx="1" fill="#693723" />
      <path d="M-2-46C-11-40-15-28-13-16H-2Z" fill={color} stroke="#0004" strokeWidth=".8" />
      <path d="M2-41C11-35 14-25 12.5-16H2Z" fill={color} stroke="#0004" strokeWidth=".8" />
      <path d="M-11.9-28H-2v3.6h-10.7ZM2-28h9.4q.7 1.8 1 3.6H2Z" fill="#fff1d2" />
      <path d="M.8-52-11-49l4 1.6-4 2.6L.8-46Z" fill={color} />
      <path d="M-14-13H15L10-3Q8 0 4 0H-7Q-11 0-12-3Z" fill="#542a1b" />
      <path d="M-14-13H15L12-7H-13Z" fill={color} />
      <path d="M-14-13H15l-.8 1.800H-13.800Z" fill="#d39035" />
      <path d="M-13-7H12l-1 2H-12.500Z" fill="#fff1d2" />
    </svg>
  );
}

function Place({ state, color, place, me, delay, className = '', plinth, ring }: { state: GameState; color: Color; place: number; me: boolean; delay: number; className?: string; plinth?: boolean; ring?: boolean }) {
  const win = place === 0;
  return (
    <motion.div
      className={`min-w-0 flex flex-col items-center gap-[3px] ${className}`}
      initial={{ opacity: 0, y: 18, scale: 0.85 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, type: 'spring', duration: 0.6, bounce: 0.35 }}
    >
      {state.classic ? <Pawn color={COLOR_HEX[color]} /> : <Cutter color={COLOR_HEX[color]} />}
      {plinth && <span aria-hidden className="w-[min(150px,46%)] h-[14px] -mt-[12px] rounded-[50%] [background:linear-gradient(#f0cd6a,#a8791c)] [box-shadow:0_6px_14px_#0008]" />}
      {ring && <span aria-hidden className="w-[min(96px,60%)] h-[9px] -mt-[7px] rounded-[50%] opacity-85" style={{ background: MEDAL[place] }} />}
      <span
        data-me={me || undefined}
        className={`inline-flex items-center gap-[6px] max-w-full rounded-full px-[10px] py-[3px] [background:rgba(255,255,255,0.1)] data-[me]:[background:rgba(255,255,255,0.2)] font-[800] ${win ? 'text-[16px] [background:rgba(224,184,74,0.25)]' : 'text-[13px]'}`}
      >
        <b className="grid place-items-center size-[19px] flex-none rounded-full [font:900_11px_Georgia,serif] [color:#1b120a]" style={{ background: MEDAL[place] ?? '#8a7a6a' }}>{place + 1}</b>
        <span className="truncate min-w-0">{nameOf(state, color)}</span>
      </span>
    </motion.div>
  );
}

export function GameOver({ state, myColor, onHome, onViewBoard }: Props) {
  const ranking = state.ranking;
  const winner = ranking[0];
  const myPlace = myColor ? ranking.indexOf(myColor) : -1;
  const rest = ranking.slice(3);

  /** places are uncovered from the last to the first */
  const revealAt = (i: number) => 0.35 + Math.max(0, ranking.length - 1 - i) * 0.45;

  const title = myPlace === 0 ? 'Du hast gewonnen!' : winner ? `${nameOf(state, winner)} gewinnt!` : 'Spiel beendet';

  return (
    <motion.div
      className="overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.25 }}
      role="dialog"
      aria-modal
      aria-labelledby="gameover-title"
    >
      <motion.div
        className="panel gameover"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
      >
        <p className="eyebrow">Spiel beendet</p>
        <h2 id="gameover-title" className="[font-family:var(--font-display)] text-[32px] font-[600] [line-height:1.1] [text-wrap:balance] max-[640px]:text-[26px]">
          {title}
        </h2>
        {myPlace > 0 && <p className="muted">Du bist auf Platz {myPlace + 1}.</p>}

        {/* boats (pawns on the wooden board): the winner big on a gold plinth, 2nd and 3rd beside it, the rest smaller below */}
        <div className="relative w-full m-[10px_0_4px] grid gap-[6px]">
          {[0].map((i) => ranking[i] && (
            <Place key={i} state={state} color={ranking[i]} place={i} me={ranking[i] === myColor} delay={revealAt(i)} className="[--w:clamp(76px,26vw,100px)]" plinth />
          ))}
          {ranking.length > 1 && (
            <div className="grid grid-cols-2 gap-[8px] -mt-[18px] max-[640px]:-mt-[10px]">
              {[1, 2].filter((i) => ranking[i]).map((i) => (
                <Place key={i} state={state} color={ranking[i]} place={i} me={ranking[i] === myColor} delay={revealAt(i)} className="[--w:clamp(50px,17vw,66px)]" ring />
              ))}
            </div>
          )}
          {rest.length > 0 && (
            <div className="flex justify-center gap-[8px] mt-[6px]">
              {rest.map((c, k) => (
                <Place key={c} state={state} color={c} place={k + 3} me={c === myColor} delay={revealAt(k + 3)} className="[--w:clamp(32px,10vw,40px)] flex-1 max-w-[50%]" />
              ))}
            </div>
          )}
        </div>

        <CoinLine />

        <div className="w-full flex flex-col gap-[6px] mt-[14px]">
          <button className="btn btn--primary btn--lg" onClick={onHome}>
            Zur Startseite
          </button>
          <button className="btn btn--ghost" onClick={onViewBoard}>
            Brett ansehen
          </button>
        </div>
      </motion.div>
      <FbConfetti delay={revealAt(0) + 0.3} />
    </motion.div>
  );
}
