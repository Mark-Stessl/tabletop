// Whose turn it is, hanging from the top of the screen on two gold chains (Orakel's answer to
// Hoppelstumpf's sign on ropes and Stadtgold's medal): a star medallion with the player's zodiac sign
// in a ring of constellation lines. When my turn begins it swings in big ("Du bist dran" and what to
// do), then settles into a smaller plaque that stays until I have acted. Others' turns: a small tag.

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SIGN_COLOR, SignIcon } from './OrIcons';

interface Props {
  /** null: nobody to show (animations running, game over) */
  who: { id: string; name: string; sign: string } | null;
  mine: boolean;
  /** "Gleich bist du dran" while the table catches up */
  soon: boolean;
  /** what to do now (my turn) */
  hint: string;
  /** changes with every new turn of mine, so the big plaque swings in again */
  turnKey: string | null;
}

const BIG_MS = 2600;

/** twelve stars on a ring with a few lines between them */
const RING = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
  const r = i % 3 === 0 ? 45 : 42;
  return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r] as const;
});
const LINES = [
  [0, 2],
  [2, 3],
  [3, 5],
  [6, 7],
  [7, 9],
  [9, 10],
  [10, 0],
];

export function OrTurnPlaque({ who, mine, soon, hint, turnKey }: Props) {
  const [big, setBig] = useState(false);
  useEffect(() => {
    if (!turnKey) {
      setBig(false);
      return;
    }
    setBig(true);
    const id = setTimeout(() => setBig(false), BIG_MS);
    return () => clearTimeout(id);
  }, [turnKey]);

  const show = mine || soon || !!who;
  const sign = who?.sign ?? 'aries';
  const color = SIGN_COLOR[sign] ?? '#e9c77b';
  const key = mine ? 'mine' : soon ? 'soon' : (who?.id ?? 'none');

  return (
    <div className="or-plaque-wrap" aria-live="polite">
      <AnimatePresence mode="wait">
        {show && (
          <motion.div
            key={key}
            className="or-plaque"
            data-mine={mine || undefined}
            data-big={(mine && big) || undefined}
            style={{ ['--pc' as string]: color }}
            initial={{ y: -200, rotate: -7 }}
            animate={{ y: 0, rotate: [-7, 4, -2, 0] }}
            exit={{ y: -200, transition: { duration: 0.3, ease: [0.4, 0, 1, 1] } }}
            transition={{ type: 'spring', duration: 0.75, bounce: 0.4, rotate: { duration: 1.1 } }}
            role="status"
          >
            <span className="or-plaque__chain or-plaque__chain--l" aria-hidden />
            <span className="or-plaque__chain or-plaque__chain--r" aria-hidden />
            <motion.div layout className="or-plaque__body" transition={{ layout: { type: 'spring', duration: 0.6, bounce: 0.25 } }}>
              <motion.span layout className="or-plaque__medal" aria-hidden>
                {mine && <span className="or-plaque__rays" />}
                <svg viewBox="0 0 100 100" className="or-plaque__ring">
                  <circle cx="50" cy="50" r="47" />
                  {LINES.map(([a, b], i) => (
                    <motion.line
                      key={i}
                      x1={RING[a]![0]}
                      y1={RING[a]![1]}
                      x2={RING[b]![0]}
                      y2={RING[b]![1]}
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ delay: 0.35 + i * 0.08, duration: 0.5 }}
                    />
                  ))}
                  {RING.map(([x, y], i) => (
                    <motion.circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.2 : 1.4} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.25 + i * 0.04 }} />
                  ))}
                </svg>
                <span className="or-plaque__sign">
                  <SignIcon sign={sign} />
                </span>
              </motion.span>
              <motion.span layout="position" className="or-plaque__text">
                <small>{mine ? 'Dein Zug' : soon ? 'Gleich' : 'Am Zug'}</small>
                <b>{mine ? 'Du bist dran' : soon ? 'bist du dran' : (who?.name ?? '')}</b>
                <AnimatePresence initial={false}>
                  {mine && big && (
                    <motion.em key="hint" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3 }}>
                      {hint}
                    </motion.em>
                  )}
                </AnimatePresence>
              </motion.span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
