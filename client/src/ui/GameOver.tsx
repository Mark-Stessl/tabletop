// Game-over overlay with a ranking podium.

import { motion } from 'motion/react';
import type { Color, GameState } from '@tabletop/shared';
import { EASE_OUT, nameOf, pc } from './common';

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
        <h2 id="gameover-title" className="gameover__title">
          {title}
        </h2>
        {myPlace > 0 && <p className="muted">Du bist auf Platz {myPlace + 1}.</p>}

        <div className="podium">
          {podium.map((i, order) => {
            const color = ranking[i];
            return (
              <div key={color} className="podium__col" style={pc(color)} data-me={color === myColor || undefined}>
                <motion.span
                  className="podium__name truncate"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + order * 0.06 + 0.12, duration: 0.2, ease: EASE_OUT }}
                >
                  {nameOf(state, color)}
                </motion.span>
                <motion.div
                  className="podium__step"
                  style={{ height: HEIGHTS[i], originY: 1 }}
                  initial={{ scaleY: 0.2, opacity: 0 }}
                  animate={{ scaleY: 1, opacity: 1 }}
                  transition={{ delay: 0.12 + order * 0.06, duration: 0.25, ease: EASE_OUT }}
                >
                  <span className="podium__place">{i + 1}</span>
                </motion.div>
              </div>
            );
          })}
        </div>

        {rest.length > 0 && (
          <ol className="podium__rest" start={4}>
            {rest.map((c) => (
              <li key={c} style={pc(c)}>
                <i aria-hidden /> {nameOf(state, c)}
              </li>
            ))}
          </ol>
        )}

        <div className="gameover__actions">
          <button className="btn btn--primary btn--lg" onClick={onHome}>
            Zur Startseite
          </button>
          <button className="btn btn--ghost" onClick={onViewBoard}>
            Brett ansehen
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
