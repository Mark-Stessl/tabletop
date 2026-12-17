// Bubbles that rise through a screen: a few slow ones as decoration, or a burst for a win. Only transform and
// opacity move, so it stays smooth.

import { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface Props {
  count?: number;
  /** seconds before the first bubble starts */
  delay?: number;
  /** one rush from the bottom (win) instead of an endless trickle */
  burst?: boolean;
  className?: string;
}

export function CrBubbles({ count = 12, delay = 0, burst = false, className = '' }: Props) {
  const still = useReducedMotion();
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: (i * 37 + (i % 3) * 11) % 100,
        size: 8 + ((i * 7) % 5) * 5 + (burst ? 6 : 0),
        dur: burst ? 2.6 + (i % 5) * 0.5 : 9 + (i % 6) * 2,
        wait: burst ? (i % 8) * 0.12 : (i * 1.3) % 9,
        sway: ((i % 2 ? 1 : -1) * (10 + (i % 4) * 6)),
      })),
    [count, burst],
  );
  if (still) return null;
  return (
    <div aria-hidden className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {bits.map((b, i) => (
        <motion.i
          key={i}
          className="absolute bottom-[-40px] rounded-full [border:1.5px_solid_rgba(220,250,255,0.6)] [background:radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.65),rgba(255,255,255,0.05)_62%)]"
          style={{ left: `${b.x}%`, width: b.size, height: b.size }}
          initial={{ y: 0, x: 0, opacity: 0 }}
          animate={{ y: '-115vh', x: [0, b.sway, 0], opacity: [0, 0.85, 0.85, 0] }}
          transition={{ duration: b.dur, delay: delay + b.wait, ease: 'easeOut', repeat: burst ? 0 : Infinity, repeatDelay: 0, times: undefined }}
        />
      ))}
    </div>
  );
}
