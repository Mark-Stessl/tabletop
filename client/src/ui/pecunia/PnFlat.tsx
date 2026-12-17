// Pecunia on phones: no 3D tavern. The board is the latrine of whoever you look at (yours by default): its seats
// with the guests on them, and under it the waiting queue. Same props as the 3D table (scene/pecunia/Table), so
// PecuniaScreen swaps one for the other. The player list, hand and buttons around it are the normal HUD.

import { useEffect, useRef, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { AnimatePresence, motion } from 'motion/react';
import { pecunia as P } from '@tabletop/shared';
import { guestName } from '../../scene/pecunia/guests';
import { PrintedGuest } from './Details';
import { COLORS } from './marble';

interface Props {
  game: P.View;
  me: number;
  focus: number;
  top: boolean;
  reset: number;
  action?: P.Trick;
  peek: (g: P.Guest | P.Trick) => void;
  inspect: (i: number) => void;
  select: (id: string) => void;
  high: string[];
  picked: string[];
  onReady?: () => void;
}

/** one guest card: tap to choose it when it can be chosen, otherwise to look at it */
function GuestCard({ g, w, on, chosen, onTap, markers = true }: { g: P.Guest; w: string; on: boolean; chosen: boolean; onTap: () => void; markers?: boolean }) {
  const was = useRef(g.left);
  const [drop, setDrop] = useState(0);
  useEffect(() => {
    if (g.left < was.current) setDrop((k) => k + 1);
    was.current = g.left;
  }, [g.left]);
  return (
    <motion.button
      type="button"
      layout="position"
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1, y: chosen ? -8 : 0 }}
      exit={{ opacity: 0, y: -46, scale: 0.9, transition: { duration: 0.6, ease: [0.65, 0, 0.35, 1] } }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      onClick={onTap}
      aria-label={`${guestName(g)}, ${g.group}, ${g.left} von ${g.time} Runden, ${g.fee} Sesterzen`}
      className={`relative flex-none appearance-none rounded-[10px] border-0 bg-transparent p-0 [-webkit-tap-highlight-color:transparent] ${on ? '[filter:drop-shadow(0_0_10px_#ffcd32)]' : ''} ${chosen ? '[filter:drop-shadow(0_0_12px_#fff5b7)]' : ''}`}
      style={{ width: w }}
    >
      <PrintedGuest guest={g} className="!max-w-none" />
      {markers && g.left > 0 && (
        <span className="absolute inset-x-0 bottom-[19%] flex justify-center gap-[3px]" aria-hidden>
          <AnimatePresence initial={false}>
            {Array.from({ length: g.left }, (_, k) => (
              <motion.i
                key={k}
                exit={{ scale: 2.4, opacity: 0, transition: { duration: 0.55 } }}
                className="size-[10px] rounded-full [background:radial-gradient(circle_at_35%_30%,#ff7a5a,#a3210f)] [box-shadow:0_0_0_1.5px_#fff3d2,0_2px_3px_rgba(0,0,0,0.5)]"
              />
            ))}
          </AnimatePresence>
        </span>
      )}
      {drop > 0 && (
        <motion.b
          key={drop}
          initial={{ opacity: 1, y: 0, scale: 0.8 }}
          animate={{ opacity: [1, 1, 0], y: -40, scale: 1.25 }}
          transition={{ duration: 1.3 }}
          className="pointer-events-none absolute inset-x-0 top-[34%] z-[3] text-center text-[26px] font-[900] text-[#ffe28a] [text-shadow:0_2px_0_#6e1d10,0_0_12px_#000]"
        >
          −1
        </motion.b>
      )}
    </motion.button>
  );
}

export function PnFlat({ game: g, focus, peek, select, high, picked, onReady }: Props) {
  useEffect(() => onReady?.(), [onReady]);
  const p = g.players[focus]!;
  const coinsWas = useRef<number[]>(g.players.map((x) => x.coins));
  const [gain, setGain] = useState<{ k: number; n: number } | null>(null);
  useEffect(() => {
    const d = p.coins - (coinsWas.current[focus] ?? p.coins);
    coinsWas.current = g.players.map((x) => x.coins);
    if (d > 0) setGain((o) => ({ k: (o?.k ?? 0) + 1, n: d }));
  }, [g.seq, focus]);
  const color = COLORS[focus];
  const tapGuest = (a: P.Guest) => (high.includes('g' + a.id) || picked.includes('g' + a.id) ? select('g' + a.id) : peek(a));
  const seatW = p.seats.length > 3 ? 'min(20vw, 84px)' : 'min(24vw, 98px)';

  return (
    <div className="absolute inset-0 overflow-hidden select-none [background:radial-gradient(90%_60%_at_50%_30%,#7b4a2a_0%,#4a2814_55%,#241008_100%)]">
      <div aria-hidden className="absolute inset-0 opacity-[0.16] [background:repeating-linear-gradient(90deg,transparent_0_46px,rgba(0,0,0,0.5)_46px_48px)]" />
      <div className="absolute inset-x-0 top-[calc(var(--safe-t,0px)+310px)] bottom-[170px] flex flex-col items-center justify-center gap-[10px] px-[12px]">
        <header className="relative flex items-center gap-[8px] rounded-[999px] px-[14px] py-[5px] text-[13px] font-[800] text-[#fff3d2] [background:rgba(20,8,2,0.7)] [border:1.5px_solid_#c99a63]">
          <i className="size-[10px] rounded-full" style={{ background: color, boxShadow: '0 0 0 1.5px #fff' }} />
          <span className="max-w-[46vw] truncate">{p.name}</span>
          <b className="tabular-nums text-[#ffd54a]">
            <NumberFlow value={p.coins} /> HS
          </b>
          <AnimatePresence>
            {gain && (
              <motion.span
                key={gain.k}
                className="pointer-events-none absolute left-1/2 top-0 flex -translate-x-1/2 items-center gap-[4px] text-[22px] font-[900] text-[#ffd54a] [text-shadow:0_2px_0_#6e1d10,0_0_14px_#000]"
                initial={{ opacity: 0, y: 30, scale: 0.7 }}
                animate={{ opacity: [0, 1, 1, 0], y: -26, scale: 1.15 }}
                transition={{ duration: 1.8, times: [0, 0.15, 0.7, 1] }}
                onAnimationComplete={() => setGain(null)}
              >
                {Array.from({ length: Math.min(gain.n, 5) }, (_, i) => (
                  <i key={i} className="size-[16px] rounded-full [background:radial-gradient(circle_at_35%_30%,#fff0b8,#d9a935_65%,#a87a18)] [box-shadow:0_0_0_1.5px_#6e1d10]" />
                ))}
                +{gain.n}
              </motion.span>
            )}
          </AnimatePresence>
        </header>

        {/* the latrine: one box per seat, a guest in it or free */}
        <section aria-label="Sitzplätze" className="flex w-full items-start justify-center gap-[8px]">
          <AnimatePresence initial={false}>
            {p.seats.map((slot, j) => {
              const free = !slot.length;
              const pick = high.includes('s' + j);
              return (
                <div key={j} className="flex flex-col items-center gap-[4px]" style={{ width: seatW }}>
                  <div className="relative w-full [aspect-ratio:3/4]">
                    <button
                      type="button"
                      disabled={!pick}
                      onClick={() => select('s' + j)}
                      aria-label={`Platz ${j + 1}${free ? ', frei' : ''}`}
                      className={`absolute inset-0 appearance-none rounded-[10px] bg-transparent p-0 [border:2px_dashed_rgba(255,236,190,0.35)] ${pick ? '[border-color:#ffcd32] [box-shadow:0_0_14px_2px_rgba(255,205,50,0.7)] [animation:pn-flat-pulse_1.4s_ease-in-out_infinite]' : ''}`}
                    />
                    <AnimatePresence>
                    {slot.map((a, k) => (
                      <div key={a.id} className="absolute inset-0" style={{ transform: `translate(${k * 9}px, ${k * 9}px)` }}>
                        <GuestCard g={a} w="100%" on={high.includes('g' + a.id)} chosen={picked.includes('g' + a.id)} onTap={() => tapGuest(a)} />
                      </div>
                    ))}
                    </AnimatePresence>
                  </div>
                  <small className="text-[11px] font-[700] uppercase tracking-[0.1em] text-[#e9d3a6]">{j === 3 ? 'Villa' : `Platz ${j + 1}`}</small>
                </div>
              );
            })}
          </AnimatePresence>
        </section>

        {/* waiting guests: the first one is on the left */}
        <section aria-label="Warteschlange" className="flex w-full flex-col items-center gap-[4px]">
          <small className="text-[11px] font-[700] uppercase tracking-[0.12em] text-[#e9d3a6]">Warteschlange · {p.queue.length}</small>
          <div className="flex w-full items-start gap-[8px] overflow-x-auto px-[12px] pb-[4px] [scrollbar-width:none] [&>*:first-child]:ml-auto [&>*:last-child]:mr-auto">
            <AnimatePresence initial={false}>
              {p.queue.map((a) => (
                <GuestCard key={a.id} g={a} w="min(22vw, 88px)" markers={false} on={high.includes('g' + a.id)} chosen={picked.includes('g' + a.id)} onTap={() => tapGuest(a)} />
              ))}
            </AnimatePresence>
          </div>
        </section>
      </div>
    </div>
  );
}
