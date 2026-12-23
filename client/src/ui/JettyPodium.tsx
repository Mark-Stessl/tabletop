// Flutwacht's winner podium: three wooden jetty posts in the water with a boat on each, and the
// places after third moored along a low plank.

import { motion } from 'motion/react';
import type { Color, GameState } from '@tabletop/shared';
import { COLOR_HEX, nameOf } from './common';

export const MEDAL = ['#ffd34a', '#c9ced6', '#cd8a52'];
const PLAIN = '#8a7a6a';

export function NameChip({ name, place, me, win, medal = true, className = '' }: { name: string; place: number; me: boolean; win?: boolean; medal?: boolean; className?: string }) {
  return (
    <span
      data-me={me || undefined}
      className={`inline-flex items-center gap-[6px] max-w-full rounded-full px-[10px] py-[3px] [background:rgba(255,255,255,0.1)] data-[me]:[background:rgba(255,255,255,0.2)] font-[800] ${win ? 'text-[16px] [background:rgba(224,184,74,0.25)]' : 'text-[13px]'} ${className}`}
    >
      {medal && <b className="grid place-items-center size-[19px] flex-none rounded-full [font:900_11px_Georgia,serif] [color:#1b120a]" style={{ background: MEDAL[place] ?? PLAIN }}>{place + 1}</b>}
      <span className="truncate min-w-0">{name}</span>
    </span>
  );
}

/** the sea chart's cutter, as it looks on the board: two sails, striped hull, pennant */
function Boat({ color, className, delay = 0 }: { color: string; className: string; delay?: number }) {
  return (
    <svg viewBox="-16 -53 32 53" className={`block origin-bottom [animation:fw-bob_3.4s_ease-in-out_infinite] motion-reduce:[animation:none] ${className}`} style={{ animationDelay: `${-delay}s` }} aria-hidden>
      <rect x="-1.1" y="-51" width="2.2" height="40" rx="1" fill="#693723" />
      <path d="M-2-46C-11-40-15-28-13-16H-2Z" fill={color} />
      <path d="M2-41C11-35 14-25 12.5-16H2Z" fill={color} />
      <path d="M-11.9-28H-2v3.6h-10.7ZM2-28h9.4q.7 1.8 1 3.6H2Z" fill="#fff1d2" />
      <path d="M.8-52-11-49l4 1.6-4 2.6L.8-46Z" fill={color} />
      <path d="M-14-13H15L10-3Q8 0 4 0H-7Q-11 0-12-3Z" fill="#542a1b" />
      <path d="M-14-13H15L12-7H-13Z" fill={color} />
      <path d="M-14-13H15l-.8 1.8H-13.8Z" fill="#d39035" />
      <path d="M-13-7H12l-1 2H-12.5Z" fill="#fff1d2" />
    </svg>
  );
}

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, type: 'spring' as const, duration: 0.6, bounce: 0.35 },
});

/** second, first, third: the post heights and boat sizes from left to right */
const POSTS = [
  { place: 1, height: 'h-[62px]', boat: 'w-[clamp(52px,16vw,68px)]' },
  { place: 0, height: 'h-[88px]', boat: 'w-[clamp(72px,23vw,96px)]' },
  { place: 2, height: 'h-[48px]', boat: 'w-[clamp(52px,16vw,68px)]' },
];

const WAVE = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="14"><path d="M0 5q6-5 12 0t12 0V14H0Z" fill="#2a93a8"/><path d="M0 5q6-5 12 0t12 0" fill="none" stroke="#bfeef2" stroke-width="1.2"/></svg>')}")`;

interface Props {
  state: GameState;
  myColor: Color | null;
  /** when each place is uncovered (s) */
  revealAt: (place: number) => number;
}

export function JettyPodium({ state, myColor, revealAt }: Props) {
  const ranking = state.ranking;
  const rest = ranking.slice(3);
  return (
    <div className="w-full m-[10px_0_4px] [contain:inline-size]">
      <div className="grid grid-cols-3 items-end gap-[6px] px-[4px]">
        {POSTS.map(({ place, height, boat }) => {
          const color = ranking[place];
          if (!color) return <span key={place} />;
          return (
            <motion.div key={place} className="flex flex-col items-center" {...rise(revealAt(place))}>
              <Boat color={COLOR_HEX[color]} className={`relative z-[1] -mb-[3px] ${boat}`} delay={place * 0.6} />
              <span aria-hidden className="w-full h-[9px] rounded-[3px] [background:#d39a5c]" />
              <span className={`relative grid justify-items-center w-[calc(100%_-_6px)] [background:repeating-linear-gradient(90deg,#9a5c30_0_calc(25%_-_1.5px),#6f3d1c_calc(25%_-_1.5px)_25%)] ${height}`}>
                <i aria-hidden className="absolute inset-x-0 top-[6px] h-[3px] [background:repeating-linear-gradient(90deg,#e8d3a2_0_6px,transparent_6px_8px)]" />
                <b className="mt-[14px] grid place-items-center size-[26px] rounded-full [border:2px_solid_#4a2711] [font:900_14px_Georgia,serif] [color:#1b120a]" style={{ background: MEDAL[place] }} aria-label={`Platz ${place + 1}`}>
                  {place + 1}
                </b>
              </span>
            </motion.div>
          );
        })}
      </div>
      <div aria-hidden className="relative h-[14px] -mt-[6px] [background-repeat:repeat-x] [animation:fw-wave_3s_linear_infinite] motion-reduce:[animation:none]" style={{ backgroundImage: WAVE }} />
      <div className="grid grid-cols-3 gap-[6px] px-[4px] mt-[5px]">
        {POSTS.map(({ place }) => {
          const color = ranking[place];
          if (!color) return <span key={place} />;
          return (
            <motion.div key={place} className="min-w-0 flex justify-center" {...rise(revealAt(place))}>
              <NameChip name={nameOf(state, color)} place={place} me={color === myColor} win={place === 0} medal={false} />
            </motion.div>
          );
        })}
      </div>

      {rest.length > 0 && (
        <div className="relative mt-[10px]">
          {/* the low plank the other boats are tied to, behind the names */}
          <span aria-hidden className="absolute inset-x-[8%] top-[61px] h-[7px] rounded-[3px] [background:#d39a5c] [box-shadow:0_3px_0_#6f3d1c]" />
          <div className="relative flex justify-center gap-[6px]">
            {rest.map((color, k) => (
              <motion.div key={color} className="min-w-0 flex-1 max-w-[50%] flex flex-col items-center" {...rise(revealAt(k + 3))}>
                <Boat color={COLOR_HEX[color]} className="w-[clamp(32px,10vw,40px)] h-[55px]" delay={k * 0.8} />
                <b className="relative grid place-items-center size-[19px] mt-[2px] rounded-full [border:1.5px_solid_#4a2711] [font:900_11px_Georgia,serif] [color:#1b120a]" style={{ background: PLAIN }} aria-label={`Platz ${k + 4}`}>
                  {k + 4}
                </b>
                <span className="mt-[6px] max-w-full flex justify-center">
                  <NameChip name={nameOf(state, color)} place={k + 3} me={color === myColor} medal={false} className="max-[640px]:text-[12px] max-[640px]:px-[8px]" />
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
