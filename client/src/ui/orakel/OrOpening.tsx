// The words over the opening draw (scene/orakel/Opening): the question, and then who begins.
// Who it is has already been decided by the engine; the cards are made to fit, alike on every screen.

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { orakel } from '@tabletop/shared';
import { EASE_OUT } from '../common';
import { OPENING } from './openingTime';
import { SIGN_COLOR, SignIcon } from './OrIcons';

/** a card for everyone, the highest for `first`; `seed` is something all players see */
export function openingCards(ids: string[], first: number, seed: number): orakel.Card[] {
  let s = [...ids.join('|')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, seed * 7919 + 17);
  const next = (n: number) => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) >>> 8) % n;
  const high = 11 + next(3);
  const below = Array.from({ length: high - 1 }, (_, i) => i + 1);
  const deck = orakel.makeDeck();
  return ids.map((_, i) => {
    const rank = i === first ? high : below.splice(next(below.length), 1)[0]!;
    const suit = orakel.SUITS[next(4)];
    return deck.find((c) => c.rank === rank && c.suit === suit)!;
  });
}

export function OrOpening({ winner, after }: { winner: { name: string; sign: string }; after: number }) {
  const [known, setKnown] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setKnown(true), after);
    return () => clearTimeout(id);
  }, [after]);
  const [mixing, setMixing] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setMixing(true), OPENING.mix * 1000);
    return () => clearTimeout(id);
  }, []);
  const color = SIGN_COLOR[winner.sign] ?? '#e9c77b';
  return (
    <motion.div className="pointer-events-none absolute inset-x-0 top-[26px] z-[30] grid justify-items-center text-center" role="status" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10, transition: { duration: 0.25 } }} transition={{ duration: 0.4, ease: EASE_OUT }}>
      <AnimatePresence mode="wait" initial={false}>
        {known ? (
          <motion.div key="who" className="flex items-center gap-[14px]" initial={{ opacity: 0, y: 10, filter: 'blur(3px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.35, ease: EASE_OUT }}>
            <span className="grid size-[46px] place-items-center rounded-full bg-[#0c0a24] p-[10px]" style={{ color, boxShadow: `0 0 0 2px ${color}, 0 0 26px -4px ${color}` }}>
              <SignIcon sign={winner.sign} />
            </span>
            <b className="[color:#f6e7c1] [font:800_34px/1.1_var(--font-display)] [text-shadow:0_2px_14px_#000]">{winner.name === 'Du' ? 'Du beginnst!' : `${winner.name} beginnt!`}</b>
          </motion.div>
        ) : (
          <motion.div key="ask" exit={{ opacity: 0, y: -8, filter: 'blur(3px)', transition: { duration: 0.18 } }}>
            <b className="block [color:#f6e7c1] [font:800_34px/1.1_var(--font-display)] [text-shadow:0_2px_14px_#000]">Wer beginnt?</b>
            <span className="mt-[6px] block [color:#cdd5f5] [font:600_16px/1.3_var(--font-display)] [text-shadow:0_1px_8px_#000]">Die höchste Karte fängt an</span>
          </motion.div>
        )}
      </AnimatePresence>
      {mixing && (
        <motion.span className="mt-[10px] block [color:#cdd5f5] [font:600_17px/1.3_var(--font-display)] [text-shadow:0_1px_8px_#000]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_OUT }}>
          Die Karten werden neu gemischt
        </motion.span>
      )}
    </motion.div>
  );
}
