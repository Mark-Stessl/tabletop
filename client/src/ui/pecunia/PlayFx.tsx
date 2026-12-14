// When an action card is played, for everyone: it comes up from the table, turns over, a gold ring bursts
// out and it says who played what. Cards wait for each other, one after the other. It never takes a click.

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { pecunia as P } from '@tabletop/shared';
import { dealing } from '../../scene/pecunia/deal';
import { Art, CardBack } from './Actions';
import { PANEL, SERIF } from './marble';

type Item = { seq: number; card: P.Trick; who: string };
const SHOW = 2300;
const SOFT = [0.65, 0, 0.35, 1] as const;

export function PlayFx({ game, me, aside }: { game: P.View; me: number; aside: boolean }) {
  const [queue, set] = useState<Item[]>([]);
  const [live, start] = useState(-1);
  const still = useReducedMotion();
  useEffect(() => {
    if (!(game.event in P.tricks)) return;
    const who = game.current === me ? 'Du spielst die Karte' : game.players[game.current]!.name + ' spielt die Karte';
    set((q) => (q.some((i) => i.seq === game.seq) ? q : [...q, { seq: game.seq, card: game.event as P.Trick, who }].slice(-4)));
  }, [game.seq]);
  const head = queue[0];
  // its own timers: the next move must not cancel them, and your dealt cards are watched to the end first
  useEffect(() => {
    if (!head) return;
    const wait = Math.max(250, dealing.until - performance.now());
    const on = setTimeout(() => start(head.seq), wait);
    const off = setTimeout(() => set((q) => q.slice(1)), wait + SHOW);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [head?.seq]);
  const shown = head && live === head.seq ? head : undefined;
  return (
    <AnimatePresence mode="wait">
      {shown && (
        <motion.div
          key={shown.seq}
          className={`pointer-events-none absolute inset-0 grid place-items-center ${aside ? 'z-[14]' : 'z-[25]'}`}
          exit={{ opacity: 0, x: 90, y: -120, scale: 0.45, transition: { duration: 0.5, ease: SOFT } }}
        >
          {!still && (
            <>
              <motion.span
                className="absolute size-[220px] rounded-full [border:6px_solid_#f2be76] [box-shadow:0_0_40px_#ffd66e]"
                initial={{ scale: 0.3, opacity: 0 }}
                animate={{ scale: 2.6, opacity: [0, 1, 0] }}
                transition={{ delay: 0.75, duration: 0.8, ease: 'easeOut' }}
              />
              {Array.from({ length: 14 }, (_, i) => (
                <motion.i
                  key={i}
                  className="absolute size-[14px] rounded-full [background:radial-gradient(circle_at_35%_30%,#fff0b8,#d9a935_65%,#a87a18)]"
                  initial={{ x: 0, y: 0, opacity: 0 }}
                  animate={{ x: Math.cos((i / 14) * Math.PI * 2) * 250, y: Math.sin((i / 14) * Math.PI * 2) * 190, opacity: [0, 1, 0] }}
                  transition={{ delay: 0.78, duration: 0.9, ease: 'easeOut' }}
                />
              ))}
            </>
          )}
          {/* behind your card, peeking out on the left */}
          <motion.div initial={false} animate={aside ? { x: -250, scale: 0.8, opacity: 0.85 } : { x: 0, scale: 1, opacity: 1 }} transition={{ duration: 0.45, ease: SOFT }}>
          <motion.div
            className="relative w-[250px] [transform-style:preserve-3d]"
            initial={still ? { opacity: 0 } : { y: -130, scale: 0.3, rotateY: 180, opacity: 0, transformPerspective: 1100 }}
            animate={{ y: 0, scale: 1, rotateY: 0, opacity: 1, transformPerspective: 1100 }}
            transition={{ duration: 0.85, ease: SOFT, opacity: { duration: 0.15 } }}
          >
            <div className={`grid justify-items-center gap-[8px] p-[16px] text-center [backface-visibility:hidden] ${PANEL}`}>
              <Art kind={shown.card} className="w-[170px]" />
              <b className={`!text-[20px] uppercase [letter-spacing:0.08em] [color:#8c2a1b] ${SERIF}`}>{P.tricks[shown.card][0]}</b>
              <span className="text-[13px] font-semibold">{shown.who}</span>
            </div>
            <span aria-hidden className="absolute inset-0 overflow-hidden rounded-[12px] [backface-visibility:hidden] [transform:rotateY(180deg)]">
              <CardBack />
            </span>
          </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
