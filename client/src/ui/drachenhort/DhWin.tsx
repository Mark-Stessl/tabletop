// The end of a round: the others stand on the stones of the fallen ruin, and whoever brought it down has woken
// the dragon.

import { motion } from 'motion/react';
import { dhPlaces, drachenhort } from '@tabletop/shared';
import { CoinLine } from '../MatchCoins';
import { Crest, DragonHead, Gold, seatOf } from './DhIcons';
import { EMBER, PILL, TITLE } from './dhStyle';
import { DhNight } from './DhNight';

export function DhWin({ g, myId, isHost, onAgain, onLeave }: { g: drachenhort.View; myId: string | null; isHost: boolean; onAgain: () => void; onLeave: () => void }) {
  const places = new Map((dhPlaces(g, g.players) ?? []).map(([id, place]) => [id, place]));
  const ranked = g.players.map((p, i) => ({ p, place: places.get(p.id) ?? 1, loot: g.points[i]!, pulls: g.pulls[i]! })).sort((a, b) => a.place - b.place);
  const loser = g.players.find((p) => p.id === g.loser);
  const winners = g.players.filter((p) => g.winners.includes(p.id));
  const title = myId && g.winners.includes(myId) ? 'DU HAST GEWONNEN!' : myId && g.loser === myId ? 'EINGESTÜRZT!' : winners.length > 1 ? 'GEWONNEN!' : `${winners[0]?.name ?? '?'} GEWINNT!`;
  const sub = loser ? `${loser.name === undefined ? '?' : loser.name} hat den Drachen geweckt` : 'Die Ruine ist leer geräumt';
  const n = ranked.length;
  // the winner in the middle, then one to the left, one to the right, and so on
  const order = ranked.reduce<typeof ranked>((row, x, i) => (i === 0 ? [x] : i % 2 === 1 ? [x, ...row] : [...row, x]), []);
  return (
    <motion.div className="absolute inset-0 z-[60] grid place-items-center p-[16px] [background:rgba(8,6,16,0.66)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
      <motion.div
        className="relative isolate overflow-hidden rounded-[26px] [border:3px_solid_#a98a5c] [box-shadow:0_0_0_3px_#0d0a17,0_24px_50px_-10px_#000]"
        style={{ width: `min(${n <= 3 ? 480 : n <= 4 ? 540 : 640}px, 100%)`, height: 'min(500px, calc(100dvh - 32px))' }}
        initial={{ y: 30, scale: 0.92, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ type: 'spring', duration: 0.6, bounce: 0.25 }}
      >
        <div aria-hidden className="absolute inset-0 -z-10 [transform:translateZ(0)]">
          <DhNight />
        </div>
        <div aria-hidden className="absolute inset-0 -z-10 [background:linear-gradient(rgba(10,7,22,0.82),rgba(10,7,22,0.35)_55%,rgba(10,7,22,0.8))]" />
        <div className="flex h-full w-full flex-col items-center px-[12px] pb-[14px] pt-[14px] [color:#f6ead2]">
          <motion.h1 className={`m-0 text-center [font-size:clamp(24px,5.5vw,34px)] leading-none ${TITLE}`} initial={{ y: 22, opacity: 0, scale: 0.85 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: 0.2, type: 'spring', bounce: 0.45, duration: 0.7 }}>
            {title}
          </motion.h1>
          <motion.p className="m-[8px_0_0] flex items-center gap-[8px] text-center text-[13px] font-[800] uppercase [letter-spacing:0.16em]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }}>
            {loser && <DragonHead awake className="size-[30px]" />}
            {sub}
          </motion.p>

          <div className="relative my-[8px] flex min-h-0 w-full flex-1 items-end justify-center gap-[6px]">
            {order.map((r) => {
              const out = r.p.id === g.loser;
              const win = g.winners.includes(r.p.id);
              // ties stand equally high
              const h = out ? 36 : Math.max(52, 124 - (r.place - 1) * (n <= 3 ? 36 : 18));
              return (
                <motion.div key={r.p.id} className="flex min-w-0 max-w-[118px] flex-1 flex-col items-center" initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + (n - r.place) * 0.16, type: 'spring', bounce: 0.35, duration: 0.7 }}>
                  <Crest seat={seatOf(r.p.color)} className={`flex-none ${win ? 'size-[60px] [filter:drop-shadow(0_0_12px_#ffc46b)]' : 'size-[46px]'} ${out ? '[transform:rotate(-14deg)] [filter:grayscale(0.6)]' : ''}`} />
                  <span className={`mt-[5px] w-full truncate rounded-full p-[2px_8px] text-center [font:900_13px/1.25_Georgia,serif] ${win ? '[background:#ffc46b] [color:#2a1002]' : '[background:#0d0a17cc] [border:1px_solid_#a98a5c]'}`}>{r.p.name}</span>
                  <span className="mt-[3px] inline-flex items-center gap-[5px] [font:900_17px/1.2_Georgia,serif] [text-shadow:0_2px_0_#0d0a17]">
                    {g.mode === 'schatz' ? (
                      <>
                        <Gold className="size-[17px]" /> {r.loot}
                      </>
                    ) : (
                      `${r.pulls} ${r.pulls === 1 ? 'Teil' : 'Teile'}`
                    )}
                  </span>
                  <div className="mt-[5px] grid w-full place-items-center rounded-t-[10px] [border:2px_solid_#0d0a17] [background:linear-gradient(#8a8494,#47424f)] [box-shadow:inset_0_3px_0_#ffffff33]" style={{ height: h }}>
                    <span className={`text-[30px] ${TITLE}`}>{r.place}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <CoinLine className="relative mb-[6px]" />
          <motion.div className="relative flex items-center gap-[10px]" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}>
            <button className={PILL} onClick={onLeave}>
              Zurück
            </button>
            {isHost ? (
              <button className={EMBER} onClick={onAgain}>
                Nochmal
              </button>
            ) : (
              <span className="text-[13px] [color:#c9b9a0]">Warten auf den Host …</span>
            )}
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}
