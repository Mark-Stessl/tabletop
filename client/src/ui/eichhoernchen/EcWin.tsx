// The end of a round: the winner sits on the top branch of the oak, the others on the branches below, with the
// squirrels they caught as acorns. Rays turn behind the tree and leaves and acorns rain down.

import { motion } from 'motion/react';
import { eichhoernchen, EC_SEAT_COLORS } from '@tabletop/shared';
import { Squirrel } from './EcIcons';
import { WoodButton } from './EcParts';
import { PILL } from './ecStyle';
import { CoinLine } from '../MatchCoins';

type View = eichhoernchen.View;

const seatOf = (color: string) => Math.max(0, EC_SEAT_COLORS.indexOf(color as (typeof EC_SEAT_COLORS)[number]));
const FUR = ['#ee8537', '#60b6ce', '#bb8bdc', '#91ba48', '#ee6770', '#e8b144'];
const CONFETTI = ['#6fb04e', '#c9783a', '#e9c796', '#d6453a', '#2b86d4', '#e08a2e'];

function Acorn() {
  return (
    <svg aria-hidden viewBox="0 0 14 18" className="size-[19px] flex-none">
      <path d="M2 9h10q0 8-5 9-5-1-5-9Z" fill="#d39a5c" stroke="#5a3416" strokeWidth="1.2" />
      <path d="M1 9q0-6 6-6t6 6Z" fill="#7d4a22" stroke="#3a2210" strokeWidth="1.2" />
      <path d="M7 3V0" stroke="#3a2210" strokeWidth="1.6" />
    </svg>
  );
}

/** an oak forest at dusk: three layers of trees, a warm glow behind the winner, a grassy floor */
const TREES: [number, number, number][] = [[10, 0.5, 0], [55, 0.45, 0], [100, 0.5, 0], [150, 0.42, 0], [200, 0.52, 0], [250, 0.45, 0], [300, 0.5, 0], [350, 0.44, 0], [395, 0.5, 0], [-5, 0.9, 1], [70, 0.7, 1], [135, 0.85, 1], [215, 0.8, 1], [280, 0.72, 1], [345, 0.88, 1], [405, 0.9, 1], [35, 1.45, 2], [380, 1.5, 2]];
function Forest() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="ecsky" cx="50%" cy="34%" r="70%"><stop offset="0" stopColor="#2f6a3c" /><stop offset=".5" stopColor="#164a30" /><stop offset="1" stopColor="#061a11" /></radialGradient>
      </defs>
      <rect width="400" height="300" fill="url(#ecsky)" />
      {TREES.map(([x, sc, layer], i) => {
        const fill = ['#1b5a34', '#12452a', '#082616'][layer]!;
        const top = 300 - 120 * sc - 40;
        return (
          <g key={i} fill={fill} opacity={layer === 0 ? 0.75 : 1}>
            <path d={`M${x - 7 * sc} 300 Q${x - 4 * sc} ${top + 70 * sc} ${x - 10 * sc} ${top + 36 * sc} H${x + 10 * sc} Q${x + 4 * sc} ${top + 70 * sc} ${x + 7 * sc} 300Z`} />
            <circle cx={x} cy={top + 18 * sc} r={34 * sc} />
            <circle cx={x - 28 * sc} cy={top + 36 * sc} r={26 * sc} />
            <circle cx={x + 28 * sc} cy={top + 36 * sc} r={26 * sc} />
            <circle cx={x - 12 * sc} cy={top} r={22 * sc} />
            <circle cx={x + 14 * sc} cy={top + 4 * sc} r={22 * sc} />
          </g>
        );
      })}
      <g fill="#1d5a30" opacity=".9">{[20, 90, 150, 250, 330, 385].map((x) => <path key={x} d={`M${x - 16} 270Q${x - 10} 246 ${x} 240Q${x + 10} 246 ${x + 16} 270Z`} />)}</g>
      <path d="M0 262 Q100 248 200 258 T400 252 V300 H0Z" fill="#14382d" />
      <path d="M0 280 Q120 268 220 278 T400 272 V300 H0Z" fill="#0b261e" />
    </svg>
  );
}

export function EcWin({ g, myId, isHost, onAgain, onLeave }: { g: View; myId: string | null; isHost: boolean; onAgain: () => void; onLeave: () => void }) {
  const ranked = g.players.map((p, i) => ({ p, pts: g.points[i]! })).sort((a, b) => a.pts - b.pts);
  const winners = ranked.filter((r) => g.winners.includes(r.p.id));
  const me = winners.some((w) => w.p.id === myId);
  const title = me ? 'DU HAST GEWONNEN!' : winners.length > 1 ? 'GLEICHSTAND!' : 'GEWONNEN!';
  const sub = winners.length > 1 ? winners.map((w) => w.p.name).join(' & ') : `${winners[0]?.p.name ?? '?'} · nur ${winners[0]?.pts ?? 0} Eichhörnchen`;
  const n = ranked.length;
  // the winner in the middle, then 2 to the left, 3 to the right, and so on
  const order = ranked.map((r, rank) => ({ r, rank })).reduce<{ r: (typeof ranked)[number]; rank: number }[]>((row, x, i) => (i === 0 ? [x] : i % 2 === 1 ? [x, ...row] : [...row, x]), []);
  return (
    <motion.div className="absolute inset-0 z-[60] grid place-items-center p-[16px] [background:rgba(1,10,8,0.62)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.8, duration: 0.5 }}>
     <motion.div
      className="relative overflow-hidden rounded-[26px] [background:#06130d] [border:3px_solid_#c9985a] [box-shadow:0_0_0_3px_#3a2210,0_24px_50px_-10px_rgba(0,0,0,0.85)]"
      style={{ width: `min(${n <= 2 ? 400 : n <= 3 ? 460 : n <= 4 ? 520 : 600}px, 100%)`, height: 'min(500px, calc(100dvh - 32px))' }}
      initial={{ y: 30, scale: 0.9, opacity: 0 }}
      animate={{ y: 0, scale: 1, opacity: 1 }}
      transition={{ delay: 0.8, type: 'spring', duration: 0.6, bounce: 0.3 }}
     >
      <Forest />
      <div aria-hidden className="pointer-events-none absolute inset-0 [background:linear-gradient(rgba(2,12,8,0.7),rgba(2,12,8,0)_42%),radial-gradient(ellipse_at_50%_55%,transparent_45%,rgba(0,0,0,0.5))]" />
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {Array.from({ length: 28 }, (_, i) => (
          <i key={i} className="ec-conf absolute -top-[24px] w-[12px] h-[16px] rounded-[50%_0]" style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % 6], animationDuration: `${4 + (i % 5)}s`, animationDelay: `${-(i % 7) * 1.1}s` }} />
        ))}
      </div>

      <div className="relative flex h-full w-full flex-col items-center px-[12px] pb-[14px] pt-[16px]">
        <motion.h1 className="m-0 text-center [font:900_clamp(26px,5.5vw,36px)/1_Georgia,serif] [letter-spacing:0.03em] [color:#fff0cf] [text-shadow:0_4px_0_#3a2210,0_0_6px_#000,0_0_22px_rgba(0,0,0,0.8)]" initial={{ y: 26, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: 1, type: 'spring', bounce: 0.5, duration: 0.8 }}>
          {title}
        </motion.h1>
        <motion.p className="m-[6px_0_0] text-center [font:800_13px/1.3_system-ui,sans-serif] [letter-spacing:0.22em] uppercase [color:#fff0cf] [text-shadow:0_1px_0_#000,0_0_8px_#000]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.25 }}>
          {sub}
        </motion.p>

        {/* the podium: tree stumps, the winner on the tallest one in the middle */}
        <div className="relative my-[10px] flex min-h-0 w-full flex-1 items-end justify-center gap-[6px] pb-[6px]">
          {order.map(({ r, rank }, k) => {
            const win = g.winners.includes(r.p.id);
            const h = Math.max(46, (n <= 3 ? 120 : 108) - rank * (n <= 3 ? 30 : 17));
            const head = n > 4 ? (win ? 'size-[54px]' : 'size-[44px]') : win ? 'size-[68px]' : 'size-[54px]';
            return (
              <motion.div key={r.p.id} className="flex min-w-0 max-w-[120px] flex-1 flex-col items-center" initial={{ opacity: 0, y: 60, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.5 + (n - 1 - rank) * 0.18 + k * 0.01, type: 'spring', bounce: 0.4, duration: 0.7 }}>
                <span className={`relative z-[1] grid flex-none place-items-center rounded-full ${head} ${win ? 'ec-gold' : ''} [background:radial-gradient(circle_at_35%_25%,rgba(255,255,255,0.4),transparent_55%),var(--f)] [box-shadow:inset_0_-4px_0_rgba(0,0,0,0.2),0_0_0_3px_#fff0cf]`} style={{ ['--f' as string]: FUR[seatOf(r.p.color)] }}>
                  <Squirrel seat={seatOf(r.p.color)} className="size-[78%]" />
                </span>
                <span className={`relative z-[1] mt-[6px] w-full truncate rounded-full p-[2px_8px] text-center [font:900_13px/1.25_Georgia,serif] [border:2px_solid_#4a2a12] [box-shadow:0_3px_0_#2e1a0c] ${win ? '[background:linear-gradient(#fff6e0,#e9c796)] [color:#432617] [border-color:#c9985a]' : '[background:linear-gradient(#d39a5c,#7d4a22)] [color:#fff0cf]'}`}>{r.p.name}</span>
                <span className="relative z-[1] mt-[3px] inline-flex items-center gap-[5px] [font:900_19px/1_Georgia,serif] [color:#fff0cf] [text-shadow:0_2px_0_#2e1a0c]">
                  <Squirrel seat={seatOf(r.p.color)} className="size-[24px]" /> {r.pts}
                </span>
                {/* the stump: ring top, bark side, the place on it */}
                <div className="relative mt-[6px] w-full" style={{ height: h }}>
                  <div className="relative z-[2] h-[26px] rounded-[50%] [box-shadow:0_0_0_3px_#5a3416] [background:radial-gradient(ellipse,#e8c48a_0_16%,#c9985a_17%_28%,#e0b878_29%_42%,#b9803f_43%_56%,#e8c48a_57%_100%)]" />
                  <div className="absolute inset-x-0 top-[13px] bottom-0 grid place-items-center rounded-[0_0_16px_16px/0_0_12px_12px] [background:repeating-linear-gradient(90deg,#6a3a1c_0_9px,#7d4a22_9px_18px)] [box-shadow:inset_0_-10px_0_rgba(0,0,0,0.25),0_0_0_3px_#3a2210] ">
                    <span className="mt-[10px] [font:900_34px/1_Georgia,serif] [color:#2a1408] [text-shadow:0_2px_1px_rgba(255,214,150,0.45),0_-2px_2px_rgba(0,0,0,0.85)]">{rank + 1}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        <CoinLine className="relative [color:#fff0cf] mb-[6px]" />
        <motion.div className="relative flex gap-[10px]" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5 }}>
          <button className={PILL} onClick={onLeave}>
            Zurück
          </button>
          {isHost ? <WoodButton onClick={onAgain}>Nochmal</WoodButton> : <span className="self-center text-[13px] [color:#e9c796]">Warten auf den Host …</span>}
        </motion.div>
      </div>
     </motion.div>
    </motion.div>
  );
}
