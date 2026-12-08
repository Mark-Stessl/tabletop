// Tabletop's own button look: gold-trimmed game tokens. A gold rim round an enamel face in the game's
// colour, an engraved inner line, and a real press (the token sinks into the table). Used for the
// start button in every lobby.

import type { ReactNode } from 'react';
import { motion } from 'motion/react';

export type TokenGame = 'mensch' | 'stadtgold' | 'farbblitz' | 'hoppel' | 'orakel';

/** the start button: a long token with a gold medallion holding the game's sign, a light passing over it when ready */
export function TokenStart({
  game,
  ready,
  onClick,
  icon,
  children,
  variant,
}: {
  game: TokenGame;
  ready: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
  variant?: string;
}) {
  return (
    <motion.button
      type="button"
      className="tk tk-start"
      data-game={game}
      data-variant={variant}
      data-ready={ready || undefined}
      disabled={!ready}
      whileTap={ready ? { scale: 0.97, y: 3 } : undefined}
      transition={{ type: 'spring', duration: 0.25, bounce: 0.3 }}
      onClick={onClick}
    >
      <span className="tk-start__medal" aria-hidden>
        {icon}
      </span>
      <span className="tk-start__label">{children}</span>
      <span className="tk-start__gleam" aria-hidden />
    </motion.button>
  );
}
