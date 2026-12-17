// Orakel on phones: no 3D tower, just the middle of the table on the night sky. Same props as the 3D scene
// (OrScene), so OrGame swaps one for the other. Plain DOM with transform / opacity only, and no three.js at all:
// the cards are the same pictures the hand uses (OrCard).

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { orakel } from '@tabletop/shared';
import type { OrSceneProps } from '../../scene/orakel/OrScene';
import { OrCard, OrCardBack } from './OrCard';
import { SIGN_COLOR, SignIcon } from './OrIcons';

type Card = orakel.Card;

const CW = 'min(13vmin, 64px)';
const CH = 'min(19.5vmin, 96px)';
const CY = 47;
/** seat angle: me in front (bottom), the next player to my left, like the 3D table */
const seatAngle = (i: number, meIdx: number, n: number) => (((i - meIdx + n) % n) / n) * Math.PI * 2;
/** a point on the table (percent of the screen): r = 1 is the seats' ring */
const at = (a: number, r: number) => ({ x: 50 - Math.sin(a) * 38 * r, y: CY + Math.cos(a) * 11 * r });
const tilt = (id: number) => ((((id * 7919) % 100) / 100 - 0.5) * 28) | 0;

const Spot = ({ x, y, children, ...rest }: { x: number; y: number; children: React.ReactNode } & React.ComponentProps<typeof motion.div>) => (
  <motion.div {...rest} className="absolute" style={{ left: `${x}%`, top: `${y}%`, width: CW, height: CH, marginLeft: `calc(${CW} / -2)`, marginTop: `calc(${CH} / -2)`, ...rest.style }}>
    {children}
  </motion.div>
);

export function OrFlat({ players, meIdx, current, dealer, trick, sweep, trumpCard, dealKey, deckAt, round, onReady }: OrSceneProps) {
  const n = players.length;
  const left = Math.max(0, orakel.DECK_SIZE - n * round);
  const deck = at(Math.PI, 0.0);
  const deckEl = useRef<HTMLDivElement>(null);

  // the hand in the HUD is dealt from here
  useEffect(() => {
    const put = () => {
      const r = deckEl.current?.getBoundingClientRect();
      if (r && deckAt) deckAt.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    put();
    addEventListener('resize', put);
    return () => removeEventListener('resize', put);
  }, [deckAt]);
  useEffect(() => onReady?.(), [onReady]);

  const seat = (i: number) => seatAngle(i, meIdx, n);
  const spot = (id: string) => {
    const i = players.findIndex((p) => p.id === id);
    const p = at(seat(i), 1);
    return { x: 50 + (p.x - 50) * 0.5, y: CY + (p.y - CY) * 0.3 };
  };

  return (
    <div className="absolute inset-0 overflow-hidden select-none [background:radial-gradient(90%_70%_at_50%_42%,#2a2a78_0%,#16164a_48%,#080a22_100%)]">
      <div
        aria-hidden
        className="absolute left-1/2 size-[150vmax] -translate-x-1/2 -translate-y-1/2 opacity-[0.1] [background:repeating-conic-gradient(from_0deg,#e9c77b_0_3deg,transparent_3deg_18deg)] [mask-image:radial-gradient(closest-side,#000_0%,transparent_70%)]"
        style={{ top: `${CY}%` }}
      />
      {/* the table: a gold-rimmed ring */}
      <div
        aria-hidden
        className="absolute left-1/2 h-[44vmin] w-[84vmin] max-w-[92%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] [border:2px_solid_rgba(233,199,123,0.45)] [background:radial-gradient(closest-side,rgba(60,50,140,0.5),rgba(20,16,60,0.2))] [box-shadow:0_0_50px_rgba(233,199,123,0.12)_inset,0_0_0_6px_rgba(233,199,123,0.08)]"
        style={{ top: `${CY}%` }}
      />

      {/* every seat: sign medallion, name, cards in hand */}
      {players.map((p, i) => {
        if (i === meIdx) return null;
        const a = seat(i);
        const s = at(a, 1);
        const crowd = n >= 5;
        const shown = Math.min(p.count, crowd ? 4 : 6);
        const step = crowd ? 6 : 8;
        const w = crowd ? 18 : 22;
        const turn = i === current;
        return (
          <div key={p.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${s.x}%`, top: `${s.y}%` }}>
            <div className="flex flex-col items-center gap-[3px]">
              <div className="relative" style={{ width: w + shown * step, height: w * 1.5 }} aria-hidden>
                {Array.from({ length: shown }, (_, k) => (
                  <span key={k} className="absolute top-0 block" style={{ left: k * step, width: w, height: w * 1.5, transform: `rotate(${(k - (shown - 1) / 2) * 6}deg)` }}>
                    <OrCardBack />
                  </span>
                ))}
              </div>
              <div
                className={`flex items-center gap-[5px] rounded-[999px] py-[2px] pl-[3px] pr-[7px] text-[11px] font-[700] text-[#f2e6c0] [border:1.5px_solid_rgba(233,199,123,0.5)] [background:rgba(8,8,34,0.78)] [transition:box-shadow_0.3s,border-color_0.3s] ${turn ? '[border-color:#ffe2a0] [box-shadow:0_0_14px_3px_rgba(255,226,160,0.55)]' : ''}`}
              >
                <span className="grid size-[20px] flex-none place-items-center rounded-full p-[3px] [background:#0c0a24]" style={{ color: SIGN_COLOR[p.sign], boxShadow: `0 0 0 1.5px ${SIGN_COLOR[p.sign]}` }}>
                  <SignIcon sign={p.sign} />
                </span>
                <span className={`truncate ${crowd ? 'max-w-[13vw]' : 'max-w-[22vw]'}`}>{p.name.replace(/^Bot /, '')}</span>
                <b className="[font-variant-numeric:tabular-nums]">{p.count}</b>
                {i === dealer && <i className="size-[7px] flex-none rounded-full [background:#e9c77b]" title="Geber" />}
              </div>
            </div>
          </div>
        );
      })}

      {/* the deck with the turned-up trump card on top */}
      <div ref={deckEl} className="absolute" style={{ left: `${deck.x + 33}%`, top: `${CY + 10}%`, width: CW, height: CH, marginLeft: `calc(${CW} / -2)`, marginTop: `calc(${CH} / -2)` }}>
        {left > 0 &&
          [2, 1, 0].map((k) => (
            <span key={k} className="absolute inset-0" style={{ transform: `translate(${-k * 1.5}px, ${-k * 2}px) rotate(${k * 1.5}deg)` }}>
              <OrCardBack />
            </span>
          ))}
        <AnimatePresence>
          {trumpCard && (
            <motion.span
              key={`${dealKey}:${trumpCard.id}`}
              className="absolute inset-0 block"
              initial={{ opacity: 0, scale: 1.3, rotate: 0 }}
              animate={{ opacity: 1, scale: 1, rotate: -18 }}
              exit={{ opacity: 0 }}
              transition={{ delay: 0.5, type: 'spring', stiffness: 300, damping: 26 }}
            >
              <OrCard card={trumpCard} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* the trick: each card towards the seat that played it */}
      <AnimatePresence>
        {trick.map((p, k) => {
          const from = at(seat(players.findIndex((x) => x.id === p.player)), 1);
          const to = spot(p.player);
          return (
            <Spot
              key={p.card.id}
              x={to.x}
              y={to.y}
              initial={{ opacity: 0, scale: 0.7, x: `${(from.x - to.x) * 1}vw`, y: `${(from.y - to.y) * 1}vh`, rotate: 0 }}
              animate={{ opacity: 1, scale: 1, x: 0, y: 0, rotate: tilt(p.card.id) }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              style={{ zIndex: 5 + k, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.55))' }}
            >
              <OrCard card={p.card} />
            </Spot>
          );
        })}
      </AnimatePresence>

      {/* the finished trick waits a moment, then slides to whoever took it */}
      {sweep &&
        (() => {
          const w = at(seat(players.findIndex((x) => x.id === sweep.winner)), 1);
          return sweep.plays.map((p, k) => {
            const to = spot(p.player);
            return (
              <Spot
                key={`${sweep.key}:${p.card.id}`}
                x={to.x}
                y={to.y}
                initial={{ opacity: 1, scale: 1, x: 0, y: 0, rotate: tilt(p.card.id) }}
                animate={{ opacity: 0, scale: 0.45, x: `${w.x - to.x}vw`, y: `${w.y - to.y}vh` }}
                transition={{ delay: 0.45, duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
                style={{ zIndex: 20 + k, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.55))' }}
              >
                <OrCard card={p.card} />
              </Spot>
            );
          });
        })()}
    </div>
  );
}

export type { Card };
