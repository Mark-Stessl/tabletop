// Game-over overlay with a ranking podium.

import { CoinLine } from './MatchCoins';
import { motion } from 'motion/react';
import type { Color, GameState } from '@tabletop/shared';
import { EASE_OUT, nameOf, pc } from './common';
import { FbConfetti } from './farbblitz/FbConfetti';

interface Props {
  state: GameState;
  myColor: Color | null;
  onHome: () => void;
  onViewBoard: () => void;
}

const HEIGHTS = [132, 96, 72];

export function GameOver({ state, myColor, onHome, onViewBoard }: Props) {
  const ranking = state.ranking;
  const winner = ranking[0];
  const myPlace = myColor ? ranking.indexOf(myColor) : -1;
  // podium order: 2nd, 1st, 3rd
  const podium = [1, 0, 2].filter((i) => i < ranking.length && i < 3);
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

        <div className="flex items-end justify-center gap-[10px] w-full m-[18px_0_6px]">
          {podium.map((i) => {
            const color = ranking[i];
            return (
              <div key={color} className="podium__col flex flex-col items-center gap-[8px] w-[104px] min-w-[0] max-[640px]:w-[92px]" style={pc(color)} data-me={color === myColor || undefined}>
                <motion.span
                  className="podium__name truncate"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: revealAt(i) + 0.2, duration: 0.25, ease: EASE_OUT }}
                >
                  {nameOf(state, color)}
                </motion.span>
                <motion.div
                  className="podium__step"
                  style={{ height: HEIGHTS[i], originY: 1 }}
                  initial={{ scaleY: 0.2, opacity: 0 }}
                  animate={{ scaleY: 1, opacity: 1 }}
                  transition={{ delay: revealAt(i), type: 'spring', duration: 0.6, bounce: 0.35 }}
                >
                  <span className="[font-family:var(--font-display)] text-[30px] font-[700] [color:rgba(20,_12,_8,_0.75)]">{i + 1}</span>
                </motion.div>
              </div>
            );
          })}
        </div>

        {rest.length > 0 && (
          <ol className="podium__rest m-[4px_0_0] p-[0] [list-style-position:inside] text-muted text-[14px]" start={4}>
            {rest.map((c) => (
              <li key={c} style={pc(c)}>
                <i aria-hidden /> {nameOf(state, c)}
              </li>
            ))}
          </ol>
        )}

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
