// The sky signs that change a round. Before such a round is dealt the sign rises over the table and shows by an
// example what it does; then it shrinks into the badge that stays in the corner for the whole round.

import { motion } from 'motion/react';
import type { orakel } from '@tabletop/shared';
import { EASE_OUT } from '../common';
import { SUIT_COLOR, SuitIcon } from './OrIcons';

export const SKY: Record<orakel.Sky, { name: string; text: string; color: string }> = {
  doppelmond: { name: 'Doppelmond', text: 'Alle Punkte dieser Runde zählen doppelt', color: '#c9d6ff' },
  sonnenwende: { name: 'Sonnenwende', text: 'Die niedrigste Karte holt den Stich', color: '#ffd257' },
  wandelstern: { name: 'Wandelstern', text: 'Nach jedem Stich wandert der Trumpf weiter', color: '#7fe0ff' },
  sternschnuppe: { name: 'Sternschnuppe', text: 'Der letzte Stich bringt 20 Punkte extra', color: '#ff9be0' },
};

const star = (x: number, y: number, r: number, inner = 0.4) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const q = i % 2 ? r * inner : r;
    return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`;
  }).join('L')}Z`;
const CRESCENT = 'M8 -34a35 35 0 1 0 26 47A29 29 0 0 1 8 -34Z';

/** the picture of a sign; `live`: it plays its little scene once, otherwise it only breathes */
export function SkyArt({ sky, live }: { sky: orakel.Sky; live?: boolean }) {
  const go = (delay: number, duration: number) => (live ? { delay, duration, ease: EASE_OUT } : { duration: 0 });
  return (
    <svg viewBox={sky === 'wandelstern' ? '-58 -58 116 116' : sky === 'sonnenwende' ? '-52 -50 104 104' : '-46 -46 92 92'} className="block size-full overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={`sky-${sky}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.45" stopColor={SKY[sky].color} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${SKY[sky].color} 55%, #20184a)`} />
        </linearGradient>
        <clipPath id="sky-horizon">
          <rect x="-60" y="-60" width="120" height="74" />
        </clipPath>
      </defs>
      <g fill={`url(#sky-${sky})`}>
        {sky === 'doppelmond' && (
          <>
            <motion.path d={CRESCENT} initial={live ? { x: 0, opacity: 0, scale: 0.86 } : false} animate={{ x: -15, opacity: 1, scale: 0.86 }} transition={go(0.5, 1)} />
            <motion.path d={CRESCENT} initial={live ? { x: 0, opacity: 0, scale: 0.56 } : false} animate={{ x: 26, y: -8, opacity: 1, scale: 0.56 }} transition={go(0.75, 1)} />
          </>
        )}
        {sky === 'sonnenwende' && (
          <>
            <g clipPath="url(#sky-horizon)">
              <motion.g initial={live ? { y: -34, opacity: 0 } : false} animate={{ y: 10, opacity: 1 }} transition={go(0.35, 1.5)}>
                <circle r="21" />
                {Array.from({ length: 16 }, (_, i) => (
                  <path key={i} d={i % 2 ? 'M-2.2 -26 0 -36 2.2 -26Z' : 'M-3.4 -26 0 -47 3.4 -26Z'} transform={`rotate(${i * 22.5})`} />
                ))}
              </motion.g>
            </g>
            {[0, 1, 2].map((i) => (
              <motion.rect key={i} x={-46 + i * 11} y={18 + i * 9} width={92 - i * 22} height="3.6" rx="1.8" initial={live ? { scaleX: 0, opacity: 0 } : false} animate={{ scaleX: 1, opacity: 1 - i * 0.22 }} transition={go(0.9 + i * 0.12, 0.6)} />
            ))}
          </>
        )}
        {sky === 'wandelstern' && (
          <>
            <motion.circle r="38" fill="none" stroke={SKY[sky].color} strokeWidth="1.6" strokeDasharray="2 6" strokeLinecap="round" initial={live ? { opacity: 0 } : false} animate={{ opacity: 0.8 }} transition={go(0.4, 0.6)} />
            {[0, 1, 2, 3].map((i) => <circle key={i} r="3.4" cx={Math.sin((i * Math.PI) / 2) * 38} cy={-Math.cos((i * Math.PI) / 2) * 38} opacity="0.75" />)}
            <motion.g initial={live ? { rotate: -270 } : false} animate={{ rotate: 45 }} transition={go(0.4, 1.7)}>
              <path d="M0 0H.01V-76H0Z" fill="none" />
              {[0, 1, 2, 3, 4].map((i) => <circle key={i} r={6 - i} cx={-Math.sin(0.2 + i * 0.17) * 38} cy={-Math.cos(0.2 + i * 0.17) * 38} opacity={0.55 - i * 0.1} />)}
              <path d={star(0, -38, 17)} />
              <path d="M0 0H.01V76H0Z" fill="none" />
            </motion.g>
            <path d={star(0, 0, 9, 0.34)} />
          </>
        )}
        {sky === 'sternschnuppe' && (
          <motion.g initial={live ? { x: 92, y: -92, opacity: 0 } : false} animate={{ x: 0, y: 0, opacity: 1 }} transition={go(0.35, 0.95)}>
            {[[0, 1, 0.75], [-11, 0.72, 0.5], [11, 0.78, 0.5]].map(([o, l, a], i) => (
              <motion.path key={i} d="M-3.6 0 0 -62 3.6 0Z" transform={`translate(${-12 + o! * 0.7} ${12 + o! * 0.7}) rotate(45) scale(1 ${l})`} opacity={a} />
            ))}
            <path d={star(-14, 14, 25)} />
          </motion.g>
        )}
      </g>
    </svg>
  );
}

/** a tiny card for the example */
function Mini({ n, win, sub }: { n: string; win?: boolean; sub?: string }) {
  return (
    <motion.span
      className="relative grid place-items-center w-[50px] h-[72px] rounded-[8px] [border:1.5px_solid] [font:800_24px/1_var(--font-display)] [background:linear-gradient(160deg,#2a1f5c,#100c29)]"
      style={{ borderColor: win ? 'var(--sk)' : 'rgba(233,199,123,.4)', color: win ? '#fff' : 'rgba(255,246,222,.6)' }}
      initial={{ y: 0 }}
      animate={win ? { y: -10, boxShadow: '0 12px 26px -10px #000, 0 0 26px -2px var(--sk)' } : { y: 0 }}
      transition={{ delay: 1.7, type: 'spring', duration: 0.6, bounce: 0.4 }}
    >
      {n}
      {sub && <motion.b className="absolute top-[-15px] right-[-26px] rounded-[999px] p-[4px_8px] [font:800_15px/1_var(--font-sans)] [color:#1a0f2c] [background:var(--sk)]" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.95, type: 'spring', duration: 0.5, bounce: 0.5 }}>{sub}</motion.b>}
    </motion.span>
  );
}
/** what the sign does, without words */
function Example({ sky }: { sky: orakel.Sky }) {
  if (sky === 'sonnenwende') return <><Mini n="11" /><Mini n="3" win /><Mini n="8" /></>;
  if (sky === 'sternschnuppe') return <><Mini n="✦" /><Mini n="✦" /><Mini n="✦" win sub="+20" /></>;
  if (sky === 'doppelmond')
    return (
      <span className="flex items-center gap-[16px] h-[72px] [font:800_38px/1_var(--font-display)] [font-variant-numeric:tabular-nums]">
        <span className="[color:rgba(255,246,222,0.6)]">+30</span>
        <motion.span className="rounded-[999px] p-[7px_13px] [font:800_19px/1_var(--font-sans)] [color:#141034] [background:var(--sk)]" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.55, type: 'spring', duration: 0.5, bounce: 0.5 }}>× 2</motion.span>
        <motion.span className="[color:#fff] [text-shadow:0_0_22px_var(--sk)]" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.9, duration: 0.4, ease: EASE_OUT }}>+60</motion.span>
      </span>
    );
  return (
    <span className="relative flex gap-[16px] h-[72px] items-center">
      <motion.span className="absolute left-[-5px] size-[58px] rounded-full [border:2.5px_solid_var(--sk)] [box-shadow:0_0_22px_-2px_var(--sk)]" initial={{ x: 0, opacity: 0 }} animate={{ x: [0, 0, 64, 64, 128, 128, 192], opacity: 1 }} transition={{ x: { delay: 1.5, duration: 1.7, times: [0, 0.1, 0.28, 0.42, 0.6, 0.74, 0.92], ease: 'easeInOut' }, opacity: { delay: 1.3, duration: 0.2 } }} />
      {(['wald', 'stern', 'feuer', 'sonne'] as const).map((s) => (
        <span key={s} className="grid place-items-center size-[48px] rounded-full p-[12px] [background:#0c0a24]" style={{ color: SUIT_COLOR[s] }}>
          <SuitIcon suit={s} />
        </span>
      ))}
    </span>
  );
}

const DISC = 'relative grid place-items-center flex-none rounded-full [background:radial-gradient(circle_at_50%_35%,#241c5c,#0a0820_72%)] [box-shadow:0_0_0_1.5px_var(--sk),0_0_0_5px_#0b0920,0_0_0_6px_rgba(233,199,123,.75),0_0_60px_-6px_var(--sk)]';

/** the sign rises over the table */
export function SkyReveal({ sky, round }: { sky: orakel.Sky; round: number }) {
  const s = SKY[sky];
  const up = (delay: number) => ({ initial: { opacity: 0, y: 16, filter: 'blur(6px)' }, animate: { opacity: 1, y: 0, filter: 'blur(0px)' }, transition: { delay, duration: 0.5, ease: EASE_OUT } });
  return (
    <motion.div className="absolute inset-0 z-[14] grid place-content-center justify-items-center gap-[20px] text-center pointer-events-none" style={{ ['--sk' as string]: s.color }} role="status" exit={{ opacity: 0, transition: { duration: 0.35, delay: 0.05 } }}>
      <motion.div className="absolute inset-0 [background:radial-gradient(circle_at_50%_42%,rgba(28,20,76,.72),rgba(4,3,16,.94)_70%)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} />
      <div className="relative grid place-items-center">
        {/* rays and a ring with the hours of the night */}
        <motion.span className="absolute size-[620px] rounded-full [background:repeating-conic-gradient(from_0deg,color-mix(in_srgb,var(--sk)_30%,transparent)_0_3deg,transparent_3deg_15deg)] [mask:radial-gradient(circle,#000_20%,transparent_68%)] motion-reduce:hidden" initial={{ opacity: 0, scale: 0.5, rotate: 0 }} animate={{ opacity: 0.6, scale: 1, rotate: 26 }} transition={{ opacity: { delay: 0.9, duration: 0.7 }, scale: { delay: 0.9, duration: 0.9, ease: EASE_OUT }, rotate: { duration: 5, ease: 'linear' } }} aria-hidden />
        <motion.svg viewBox="-160 -160 320 320" className="absolute size-[320px] overflow-visible" initial={{ opacity: 0, rotate: -50, scale: 0.8 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} transition={{ duration: 1.3, ease: EASE_OUT }} aria-hidden>
          <circle r="142" fill="none" stroke="#e9c77b" strokeWidth="1.2" opacity=".6" />
          {Array.from({ length: 36 }, (_, i) => <path key={i} d={i % 3 ? 'M0 -142V-148' : 'M0 -155 3.4 -146 0 -137 -3.4 -146Z'} transform={`rotate(${i * 10})`} fill="#e9c77b" stroke="#e9c77b" strokeWidth="1" />)}
        </motion.svg>
        <motion.span layoutId="or-sky" className={`${DISC} size-[230px]`} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease: EASE_OUT }}>
          <span className="block size-[74%]"><SkyArt sky={sky} live /></span>
        </motion.span>
      </div>
      <motion.span className="relative mt-[28px] [font:800_13px/1_var(--font-sans)] [letter-spacing:.28em] uppercase [color:#e9c77b]" {...up(0.7)}>Runde {round} steht unter</motion.span>
      <motion.h2 className="relative m-0 [font:800_clamp(40px,5vw,68px)/1_var(--font-display)] [color:#fff6de] [text-shadow:0_0_40px_var(--sk)]" {...up(0.95)}>{s.name}</motion.h2>
      <motion.p className="relative m-0 [font:600_20px/1.35_var(--font-sans)] [color:rgba(232,236,255,.92)]" {...up(1.15)}>{s.text}</motion.p>
      <motion.div className="relative flex gap-[14px] mt-[14px]" {...up(1.35)} aria-hidden><Example sky={sky} /></motion.div>
    </motion.div>
  );
}

/** it stays in the corner; `now`: this is the trick it is about */
export function SkyBadge({ sky, now }: { sky: orakel.Sky; now?: boolean }) {
  const s = SKY[sky];
  return (
    <motion.div
      className="absolute z-[9] right-[36px] top-[104px] flex items-center gap-[16px] rounded-[18px] p-[14px_20px_14px_16px] [border:1px_solid_color-mix(in_srgb,var(--sk)_60%,#e9c77b)] [background:radial-gradient(120%_160%_at_0%_50%,color-mix(in_srgb,var(--sk)_20%,#15103a),#0b0920_70%)] [transition:box-shadow_.4s]"
      style={{ ['--sk' as string]: s.color, boxShadow: now ? '0 0 0 2px var(--sk), 0 0 46px -4px var(--sk)' : '0 0 26px -10px var(--sk)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, scale: now ? [1, 1.05, 1] : 1 }}
      exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
      transition={{ duration: 0.5, ease: EASE_OUT }}
    >
      <motion.span layoutId="or-sky" className={`${DISC} size-[54px]`} transition={{ duration: 0.7, ease: [0.5, 0, 0.2, 1] }}>
        <span className="block size-[78%]"><SkyArt sky={sky} /></span>
      </motion.span>
      <span className="grid gap-[4px]">
        <b className="[font:800_19px/1.1_var(--font-display)] [color:#fff6de]">{s.name}</b>
        <small className="max-w-[236px] [font:600_13px/1.35_var(--font-sans)] [color:rgba(226,232,255,0.86)]">{now ? 'Letzter Stich: jetzt geht es um +20!' : s.text}</small>
      </span>
    </motion.div>
  );
}
