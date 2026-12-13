// Who deals first: a star wheel with everyone's sign spins and stops with the dealer under the pointer.
// The dealer is already drawn by the engine; this only shows it (OR_ANIM.wheel, so bots wait for it).

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { play } from '../../audio/sound';
import { SIGN_COLOR, SignIcon } from './OrIcons';

const SPIN_S = 3;

export function OrStartWheel({ players, dealer }: { players: { id: string; name: string; sign: string }[]; dealer: number }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    play('orDeal');
  }, []);
  const step = 360 / players.length;
  const color = (i: number) => SIGN_COLOR[players[i]!.sign] ?? '#e9c77b';
  // segment i is centred on angle i * step, with a gold bar where it ends
  const slices = players.map((_, i) => `#f6dc98 ${i * step}deg ${i * step + 1.6}deg, color-mix(in srgb, ${color(i)} ${i % 2 ? 24 : 38}%, #130f33) ${i * step + 1.6}deg ${(i + 1) * step}deg`).join(', ');
  const winner = players[dealer]!;
  // the winning segment's outline: a slice at the top, under the pointer
  const at = (deg: number) => `${50 + 49 * Math.sin((deg * Math.PI) / 180)} ${50 - 49 * Math.cos((deg * Math.PI) / 180)}`;
  const slice = `M50 50L${at(-step / 2)}A49 49 0 0 1 ${at(step / 2)}Z`;

  return (
    <motion.div
      className="absolute inset-0 z-[30] flex flex-col items-center justify-center gap-[20px] p-[16px] [background:rgba(6,_5,_20,_0.72)] [backdrop-filter:blur(6px)]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      role="status"
    >
      <h2 className="m-[0] text-center [color:#f6e7c1] [font:800_clamp(26px,_5vw,_40px)/1.1_var(--font-display)] [text-shadow:0_2px_18px_rgba(233,_199,_123,_0.45)]">Wer gibt zuerst?</h2>
      <motion.div className="relative size-[min(360px,_80vw,_52vh)] [container-type:size]" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', duration: 0.6, bounce: 0.3 }}>
        <motion.div
          className="absolute inset-0 rounded-[50%] [border:3px_solid_#e9c77b] [box-shadow:0_0_0_7px_#120d2c,_0_0_0_9px_rgba(233,_199,_123,_0.5),_0_0_60px_-8px_rgba(233,_199,_123,_0.6)]"
          style={{ background: `conic-gradient(from ${-step / 2}deg, ${slices})` }}
          initial={{ rotate: 0 }}
          animate={{ rotate: 360 * 5 - dealer * step }}
          transition={{ delay: 0.25, duration: SPIN_S, ease: [0.12, 0.7, 0.1, 1] }}
          onAnimationComplete={() => {
            setDone(true);
            play('orTurn');
          }}
        >
          {players.map((p, i) => (
            <span key={p.id} className="absolute inset-0" style={{ rotate: `${i * step}deg` }}>
              <span
                className="absolute left-[50%] top-[6%] grid [place-items:center] size-[19cqw] ml-[-9.5cqw] p-[4cqw] rounded-[50%] [background:#0c0a24] [color:var(--sc)] [box-shadow:0_0_0_2px_var(--sc)] [transition:box-shadow_0.3s_ease,_scale_0.3s_ease] data-[win]:[box-shadow:0_0_0_3px_var(--sc),_0_0_34px_2px_var(--sc)] data-[win]:[scale:1.18]"
                data-win={(done && i === dealer) || undefined}
                style={{ ['--sc' as string]: color(i) }}
              >
                <SignIcon sign={p.sign} />
              </span>
            </span>
          ))}
        </motion.div>
        {done && (
          <svg viewBox="0 0 100 100" className="absolute inset-0 overflow-visible pointer-events-none [filter:drop-shadow(0_0_6px_#f6dc98)]" aria-hidden>
            <motion.path d={slice} fill="rgba(246,220,152,0.12)" stroke="#fff0c4" strokeWidth="2.2" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.55, ease: 'easeOut' }} />
          </svg>
        )}
        <span className="absolute top-[-18px] left-[50%] ml-[-17px] w-[34px] h-[40px] [filter:drop-shadow(0_3px_4px_#000)] [clip-path:polygon(0_0,_100%_0,_50%_100%)] [background:linear-gradient(180deg,_#fff0c4,_#c9963f)]" aria-hidden />
        <span className="absolute [inset:34%] grid [place-items:center] rounded-[50%] [background:#120d2c] [border:2px_solid_#e9c77b] [color:#f6dc98] text-[9cqw]" aria-hidden>
          ✦
        </span>
      </motion.div>
      <p className="m-[0] min-h-[34px] text-center [font:800_clamp(20px,_4vw,_28px)/1.2_var(--font-display)]" style={{ color: color(dealer) }}>
        {done && (
          <motion.span className="inline-block" initial={{ opacity: 0, y: 10, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.45 }}>
            {winner.name === 'Du' ? 'Du gibst zuerst!' : `${winner.name} gibt zuerst!`}
          </motion.span>
        )}
      </p>
    </motion.div>
  );
}
