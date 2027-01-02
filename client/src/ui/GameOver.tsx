// Game-over overlay with a ranking podium.

import { CoinLine } from './MatchCoins';
import { motion } from 'motion/react';
import type { Color, GameState } from '@tabletop/shared';
import { EASE_OUT, nameOf } from './common';
import { FbConfetti } from './farbblitz/FbConfetti';
import { JettyPodium } from './JettyPodium';

interface Props {
  state: GameState;
  myColor: Color | null;
  /** the host plays once more with the same table */
  onAgain?: () => void;
  onHome: () => void;
  onViewBoard: () => void;
}

export function GameOver({ state, myColor, onAgain, onHome, onViewBoard }: Props) {
  const ranking = state.ranking;
  const winner = ranking[0];
  const myPlace = myColor ? ranking.indexOf(myColor) : -1;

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

        {/* the wooden board: pawns, the winner big on a gold plinth, 2nd and 3rd beside it, the rest below */}
        <JettyPodium state={state} myColor={myColor} revealAt={revealAt} />
        <CoinLine />

        <div className="w-full flex flex-col gap-[6px] mt-[14px]">
          {onAgain ? (
            <button className="btn btn--primary btn--lg" onClick={onAgain}>
              Nochmal spielen
            </button>
          ) : (
            <p className="muted small text-center">Der Host kann noch eine Runde starten.</p>
          )}
          <div className="grid grid-cols-2 gap-[6px]">
            <button className="btn btn--ghost" onClick={onViewBoard}>
              Brett ansehen
            </button>
            <button className="btn btn--ghost" onClick={onHome}>
              Zur Startseite
            </button>
          </div>
        </div>
      </motion.div>
      <FbConfetti delay={revealAt(0) + 0.3} />
    </motion.div>
  );
}
