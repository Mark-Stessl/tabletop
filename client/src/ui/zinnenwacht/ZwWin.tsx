// The end of a round: the houses on their towers under the fireworks (scene/zinnen/podium.js), with a stone name plate
// in front of each and the way on at the bottom.

import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { zinnenwacht } from '@tabletop/shared';
import { CoinLine } from '../MatchCoins';
import { GO, PILL, STONE } from './zwStyle';
import { Shield, houseName } from './ZwParts';

type View = zinnenwacht.View;

const EASE = [0.23, 1, 0.32, 1] as const;

export function ZwWin({ g, myId, isHost, onAgain, onLeave }: { g: View; myId: string | null; isHost: boolean; onAgain: () => void; onLeave: () => void }) {
  const [ranked] = useState(() => {
    const board = zinnenwacht.boardOf(g);
    return g.players
      .map((p) => ({ p, far: p.id === g.winner ? Infinity : zinnenwacht.progress(board, p.house) }))
      .sort((a, b) => b.far - a.far)
      .map((r) => r.p);
  });
  const winner = ranked[0]!;
  const canvas = useRef<HTMLCanvasElement>(null);
  const plates = useRef<(HTMLDivElement | null)[]>([]);
  const [here, setHere] = useState<number[]>([]);
  const [built, setBuilt] = useState(false);

  useEffect(() => {
    let live = true, stop = () => {};
    void import('../../scene/zinnen/podium.js').then(({ podium }) => {
      if (!live || !canvas.current) return;
      stop = podium(
        canvas.current,
        ranked.map((p) => p.house),
        (i, x, y) => plates.current[i]?.style.setProperty('transform', `translate(${x}px, ${y}px)`),
        (i) => setHere((h) => [...h, i]),
      );
      setBuilt(true);
    });
    return () => {
      live = false;
      stop();
    };
  }, [ranked]);

  return (
    <motion.div role="dialog" aria-label="Spielende" className="absolute inset-0 z-[60] overflow-hidden select-none [color:#f0e6cf]" initial={{ opacity: 0 }} animate={{ opacity: built ? 1 : 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
      <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />
      <motion.div className="pointer-events-none absolute inset-x-0 top-[clamp(14px,3.4vh,34px)] text-center" initial={{ opacity: 0, y: -16 }} animate={here.includes(0) ? { opacity: 1, y: 0 } : undefined} transition={{ duration: 0.6, ease: EASE }}>
        <p className="m-0 [font:800_13px/1_system-ui,sans-serif] [letter-spacing:0.2em] uppercase [color:#e9d9b0] [text-shadow:0_1px_4px_#000c]">Die Feste ist erobert</p>
        <h2 className="m-[8px_0_0] [font-family:Georgia,serif] text-[clamp(34px,5.6vh,56px)] leading-[1.05] [font-weight:900] [letter-spacing:0.03em] [color:#fff4d6] [text-shadow:0_3px_0_#1b1410,0_6px_22px_#000b]">
          {winner.id === myId ? 'Du hast gewonnen!' : `${winner.name} siegt!`}
        </h2>
      </motion.div>
      <ol className="pointer-events-none absolute inset-0 m-0 p-0 list-none">
        {ranked.map((p, i) => (
          <li key={p.id}>
            <div ref={(el) => void (plates.current[i] = el)} className="absolute left-0 top-0">
              <motion.div
                className={`flex items-center gap-[8px] rounded-[12px] p-[0_12px_0_8px] ${STONE} ${i ? 'h-[50px] w-[176px]' : 'h-[58px] w-[206px]'}`}
                style={{ x: '-50%', borderColor: i ? undefined : '#e6b55e' }}
                initial={{ opacity: 0, y: 8 }}
                animate={here.includes(i) ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.35, ease: EASE }}
              >
                <Shield house={p.house} size={i ? 'w-[34px]' : 'w-[38px]'} />
                <span className="min-w-0 text-left">
                  <b className={`block truncate [font-family:system-ui,sans-serif] leading-[1.15] [font-weight:800] ${i ? 'text-[17px]' : 'text-[20px] [color:#ffe3a0]'}`}>{p.name}</b>
                  <small className="block text-[13px] leading-[1.2] [color:#c9c3b2]">Haus {houseName(p.house)}</small>
                </span>
              </motion.div>
            </div>
          </li>
        ))}
      </ol>
      <div className="absolute inset-x-0 bottom-[clamp(14px,3vh,28px)] flex justify-center">
        <motion.div className={`flex items-center gap-[14px] rounded-[16px] p-[10px_12px] ${STONE}`} initial={{ opacity: 0, y: 20 }} animate={here.includes(0) ? { opacity: 1, y: 0 } : undefined} transition={{ delay: 0.5, duration: 0.5, ease: EASE }}>
          <button className={PILL} onClick={onLeave}>
            Zurück
          </button>
          <CoinLine className="!w-auto !py-0 [color:#ffd978] [&>span:first-child]:hidden [&>span:last-child]:hidden" />
          {isHost ? (
            <button className={`${PILL} ${GO}`} onClick={onAgain}>
              Nochmal
            </button>
          ) : (
            <span className="p-[0_10px] text-[14px] [color:#c9c3b2]">Warten auf den Host …</span>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
}
