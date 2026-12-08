// Tabletop's own button look: gold-trimmed game tokens. A gold rim round an enamel face in the game's
// colour, an engraved inner line, and a real press (the token sinks into the table). Used for the
// three things every lobby has: Zurück, the room code and the start button.

import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { DoorIcon } from './common';

export type TokenGame = 'mensch' | 'stadtgold' | 'farbblitz' | 'hoppel' | 'orakel';

/** "Zurück": a small gold-rimmed token with the door; the words show where there is room */
export function TokenBack({ game, onClick }: { game: TokenGame; onClick: () => void }) {
  return (
    <button type="button" className="tk tk-back" data-game={game} onClick={onClick} aria-label="Zurück zur Spieleauswahl">
      <span className="tk-back__coin" aria-hidden>
        <DoorIcon size={16} />
      </span>
      <span className="tk-back__text">
        Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
      </span>
    </button>
  );
}

/** the room code: a gold plaque, every letter struck on its own coin, dropped onto the table one by one */
export function TokenCode({ game, code, colors }: { game: TokenGame; code: string; colors?: readonly string[] }) {
  const chars = code.split('');
  return (
    <div className="tk-code" data-game={game}>
      <span className="tk-code__ribbon">Raumcode</span>
      <div className="tk-code__plate" aria-label={`Raumcode ${chars.join(' ')}`}>
        {chars.map((ch, i) => (
          <motion.span
            key={i}
            className="tk-code__coin"
            style={{
              ['--tilt' as string]: `${(i % 2 ? 1 : -1) * (2 + (i % 3))}deg`,
              ...(colors?.length ? { ['--tk-face-1' as string]: colors[i % colors.length], ['--tk-face-2' as string]: `color-mix(in srgb, ${colors[i % colors.length]} 55%, #000)` } : null),
            }}
            initial={{ opacity: 0, y: -34, rotateX: 70, scale: 0.7 }}
            animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
            transition={{ delay: 0.12 + i * 0.08, type: 'spring', duration: 0.6, bounce: 0.42 }}
          >
            <b aria-hidden>{ch}</b>
          </motion.span>
        ))}
      </div>
    </div>
  );
}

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
