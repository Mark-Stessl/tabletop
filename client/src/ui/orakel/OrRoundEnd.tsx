// The oracle's verdict after a round: one tarot card per player turns over, a seal says whether the
// bid was met, and the points count up into the new total.

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { orSound } from '../../audio/orakelSound';
import type { Scored } from './useOrTable';
import { SKY } from './OrSky';
import { CornerStars } from './brass';
import { SIGN_COLOR, SignIcon } from './OrIcons';

/** when card i turns over (s) */
const flipAt = (i: number) => 0.3 + i * 0.28;

export function OrRoundEnd({ scored, players, myId }: { scored: Scored; players: { id: string; name: string; sign: string }[]; myId: string | null }) {
  return (
    <motion.div
      className="absolute inset-0 z-[15] flex flex-col items-center justify-center gap-[22px] p-[12px] [background:radial-gradient(circle_at_50%_45%,_rgba(30,22,74,0.82),_rgba(5,4,18,0.9))] [backdrop-filter:blur(5px)]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
      role="status"
    >
      <motion.div className="grid justify-items-center gap-[4px] text-center" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', duration: 0.6, bounce: 0.35 }}>
        <span className="[font:700_12px/1_var(--font-sans)] [letter-spacing:0.3em] uppercase [color:rgba(246,220,152,0.75)]">Runde {scored.round}</span>
        <h2 className="m-[0] [color:#f6e7c1] [font:800_clamp(28px,_5vw,_46px)/1.1_var(--font-display)] [text-shadow:0_0_28px_rgba(233,199,123,0.55)]">✦ Der Orakelspruch ✦</h2>
        {scored.sky === 'doppelmond' && (
          <motion.b className="mt-[8px] rounded-[999px] p-[7px_16px] [font:800_16px/1_var(--font-sans)] [color:#141034]" style={{ background: SKY.doppelmond.color, boxShadow: `0 0 34px -4px ${SKY.doppelmond.color}` }} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, type: 'spring', duration: 0.5, bounce: 0.45 }}>
            Doppelmond: alle Punkte × 2
          </motion.b>
        )}
      </motion.div>
      <ul className="[list-style:none] m-[0] p-[0] flex flex-wrap justify-center gap-[clamp(8px,_1.6vw,_20px)] max-w-[1500px]">
        {scored.results.map((r, i) => {
          const p = players.find((x) => x.id === r.player);
          return p ? <Verdict key={r.player} i={i} name={r.player === myId ? 'Du' : p.name} sign={p.sign} r={r} mine={r.player === myId} star={scored.sky === 'sternschnuppe' && scored.last === r.player} /> : null;
        })}
      </ul>
    </motion.div>
  );
}

function Verdict({ i, name, sign, r, mine, star }: { i: number; name: string; sign: string; r: Scored['results'][number]; mine: boolean; star: boolean }) {
  const hit = r.tricks === r.bid;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // a card is turned, then the verdict falls: mine is the loud one
    const turn = setTimeout(() => orSound('ziehen', mine ? 0.7 : 0.4), flipAt(i) * 1000);
    const id = setTimeout(() => {
      setOpen(true);
      orSound(hit ? 'treffer' : 'daneben', mine ? 1.15 : 0.4, (i - 2) * 0.2);
    }, flipAt(i) * 1000 + 450);
    return () => (clearTimeout(turn), clearTimeout(id));
  }, [i, hit, mine]);
  const face = 'absolute inset-0 rounded-[16px] [backface-visibility:hidden] [border:1px_solid_#e9c77b]';
  return (
    <motion.li className="relative w-[clamp(100px,_15vw,_230px)] h-[clamp(176px,_25vw,_360px)]" initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08, type: 'spring', duration: 0.6, bounce: 0.3 }} style={{ ['--sc' as string]: SIGN_COLOR[sign] ?? '#e9c77b' }}>
      {open && hit && <span className="absolute [inset:-26px] rounded-[50%] [background:radial-gradient(closest-side,_rgba(246,220,152,0.5),_transparent)] pointer-events-none" aria-hidden />}
      <motion.div className="absolute inset-0 [transform-style:preserve-3d]" style={{ transformPerspective: 900 }} initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ delay: flipAt(i), duration: 0.6, ease: [0.3, 0.8, 0.3, 1] }}>
        <div className={`${face} [transform:rotateY(180deg)] grid [place-items:center] [color:#e9c77b] text-[44px] [background:repeating-conic-gradient(from_0deg,_rgba(233,199,123,0.14)_0_5deg,_transparent_5deg_18deg),_linear-gradient(160deg,_#2a1f5c,_#100c29)]`}>✦</div>
        <div className={`${face} flex flex-col items-center justify-between p-[12px_6px_10px] [background:radial-gradient(120%_90%_at_50%_0%,_color-mix(in_srgb,_var(--sc)_32%,_#1b1545),_#0e0a26_75%)] [box-shadow:inset_0_0_0_4px_#0e0a26,_inset_0_0_0_5px_rgba(233,199,123,0.45),_0_18px_34px_-16px_#000]`}>
          <CornerStars />
          <span className="grid justify-items-center gap-[4px] min-w-[0] max-w-full">
            <span className="size-[clamp(30px,_5vw,_84px)] p-[clamp(6px,_1vw,_16px)] rounded-[50%] [background:#0c0a24] [color:var(--sc)] [box-shadow:0_0_0_1.5px_var(--sc),_0_0_18px_-4px_var(--sc)]">
              <SignIcon sign={sign} />
            </span>
            <b className="max-w-full truncate [color:#fff6de] [font:800_clamp(13px,_1.6vw,_24px)/1.2_var(--font-display)]">{name}</b>
          </span>
          <span className="grid justify-items-center [color:rgba(214,224,255,0.75)] [font:600_clamp(11px,_1vw,_14px)/1.3_var(--font-sans)]">
            <b className="[color:#fff] [font:800_clamp(20px,_2.8vw,_44px)/1.1_var(--font-display)] [font-variant-numeric:tabular-nums]">
              {r.tricks} / {r.bid}
            </b>
            Stiche
          </span>
          <b className="[font:800_clamp(24px,_3.6vw,_56px)/1_var(--font-display)] [font-variant-numeric:tabular-nums]" style={{ color: r.delta > 0 ? '#8ff0b4' : '#ff8f7a' }}>
            <NumberFlow value={open ? r.delta : 0} format={{ signDisplay: 'exceptZero' }} />
          </b>
          <span className="[color:rgba(214,224,255,0.65)] [font:600_clamp(11px,_1vw,_15px)/1_var(--font-sans)] [font-variant-numeric:tabular-nums]">
            gesamt <NumberFlow value={open ? r.score : r.score - r.delta} />
          </span>
        </div>
      </motion.div>
      {open && star && (
        <motion.span className="absolute left-[50%] bottom-[-38px] whitespace-nowrap p-[7px_13px] rounded-[999px] [font:800_15px/1_var(--font-sans)] [color:#2c0a26]" style={{ background: SKY.sternschnuppe.color, boxShadow: `0 0 30px -4px ${SKY.sternschnuppe.color}` }} initial={{ x: 60, y: -90, opacity: 0 }} animate={{ x: '-50%', y: 0, opacity: 1 }} transition={{ delay: 0.25, duration: 0.5, ease: [0.4, 0, 0.2, 1] }}>
          Sternschnuppe +20
        </motion.span>
      )}
      {open && (
        <motion.span
          className={`absolute left-[50%] top-[-10px] whitespace-nowrap p-[4px_10px] rounded-[999px] [font:800_clamp(9px,_1.1vw,_16px)/1.2_var(--font-sans)] [letter-spacing:0.12em] uppercase ${hit ? '[color:#241703] [background:linear-gradient(180deg,_#fbe7a6,_#d9a94a)]' : '[color:#fff] [background:linear-gradient(180deg,_#e0604e,_#9c2b22)]'} [box-shadow:0_6px_14px_-6px_#000]`}
          initial={{ x: '-50%', scale: 2.4, opacity: 0, rotate: -18 }}
          animate={{ x: '-50%', scale: 1, opacity: 1, rotate: -5 }}
          transition={{ type: 'spring', duration: 0.45, bounce: 0.45 }}
        >
          {hit ? 'Getroffen' : 'Daneben'}
        </motion.span>
      )}
    </motion.li>
  );
}
