// What lies over the ruin: the room and the rules on one banner, the other buttons on a second one, the dragon's
// eye between them, the players ranked down the left side, and along the bottom whose turn it is.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { DH_SEAT_COLORS, drachenhort } from '@tabletop/shared';
import { SeatFace, faceStyle, type Look } from '../profile/SeatFace';
import { PieceIcon, SeatSign, seatOf } from './DhIcons';
import './dh.css';

const { NIGHTS, RESTLESS } = drachenhort;

/** a red cloth on a golden rod, as wide as what hangs on it */
export function Banner({ side, width, children }: { side: 'left' | 'right'; width: number; children: ReactNode }) {
  const cloth = `M10 14H${width - 10}V108L${width / 2} 126 10 108Z`;
  return (
    <div className={`dh-banner dh-banner--${side}`} style={{ width }}>
      <svg viewBox={`0 0 ${width} 128`} aria-hidden>
        <path className="dh-banner__shadow" d={cloth} fill="url(#dh-cloth)" />
        <path d={cloth} fill="url(#dh-fold)" />
        <path d={cloth} fill="none" stroke="#e8b84e" strokeWidth="3" strokeLinejoin="round" />
        <path d={`M18 20H${width - 18}V102L${width / 2} 118.5 18 102Z`} fill="none" stroke="#e8b84e" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="5 4" />
        <rect x="-6" y="7" width={width + 12} height="11" rx="5.5" fill="url(#dh-gold)" />
        <circle cx="-8" cy="12.5" r="10" fill="url(#dh-gold)" />
        <circle cx={width + 8} cy="12.5" r="10" fill="url(#dh-gold)" />
      </svg>
      <nav>{children}</nav>
    </div>
  );
}

/** the cloth and the gold both banners are painted with */
export function BannerPaints() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        <linearGradient id="dh-cloth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a32331" />
          <stop offset="1" stopColor="#5f0d18" />
        </linearGradient>
        <linearGradient id="dh-gold-cloth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffeb9c" />
          <stop offset=".55" stopColor="#ffc53a" />
          <stop offset="1" stopColor="#d68a0e" />
        </linearGradient>
        <linearGradient id="dh-fold" x1="0" y1="0" x2="1" y2="0">
          {[['0', '#000', 0.35], ['.1', '#000', 0], ['.3', '#fff', 0.07], ['.5', '#000', 0.1], ['.7', '#fff', 0.07], ['.9', '#000', 0], ['1', '#000', 0.35]].map(([at, color, alpha]) => (
            <stop key={at} offset={at} stopColor={color as string} stopOpacity={alpha} />
          ))}
        </linearGradient>
        <linearGradient id="dh-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset=".45" stopColor="#e8b23c" />
          <stop offset="1" stopColor="#8a5a10" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** which room this is */
export function RoomCode({ code }: { code: string }) {
  return (
    <div className="dh-room" aria-label={`Raum ${code.split('').join(' ')}`}>
      <span>Raum</span>
      <b>{code}</b>
    </div>
  );
}

/** "you are the host", drawn like the other things on the banner; the why is in its hover card */
export function HostMark() {
  return (
    <span className="dh-host" role="note" tabIndex={0} aria-describedby="dh-host-tip">
      <svg viewBox="0 0 32 32" aria-hidden>
        <path d="M5 23 3 9l8 6 5-10 5 10 8-6-2 14Z" fill="url(#dh-gold)" />
        <rect x="5" y="25" width="22" height="3.5" rx="1.5" fill="url(#dh-gold)" />
      </svg>
      Host
      <span id="dh-host-tip" className="dh-host__tip" role="tooltip">
        <b>Du bist Host.</b> Das Spiel läuft in diesem Tab: schließt du ihn, endet es für alle.
      </span>
    </span>
  );
}

/** whose turn it is, on a cloth of its own that is as wide as what it says; `loud` turns it gold while you are up */
export function Call({ mine, loud, alarm = false, children }: { mine: boolean; loud: boolean; /** hold still! */ alarm?: boolean; children: ReactNode }) {
  return (
    <div className="dh-call" data-mine={mine || undefined} data-loud={loud || undefined} data-alarm={alarm || undefined} role="status">
      <i className="dh-call__cloth" aria-hidden />
      {children}
    </div>
  );
}

/** the first press asks, the second one leaves */
export function Leave({ confirm, onLeave }: { confirm: boolean; onLeave: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setArmed(false);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [armed]);
  return (
    <button className="dh-leave" data-armed={armed || undefined} onClick={() => (!confirm || armed ? onLeave() : setArmed(true))} onBlur={() => setArmed(false)} aria-label={armed ? 'Wirklich verlassen?' : 'Spiel verlassen'}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M6 21V9a6 6 0 0 1 12 0v12ZM3 21h18M15 14h.01" />
      </svg>
      {/* both words lie on the same spot and pass into each other */}
      <span className="dh-leave__word" aria-hidden>
        <span>Verlassen</span>
        <span>Sicher?</span>
      </span>
    </button>
  );
}

/** which of the three nights it is: one moon each */
export function Nights({ night }: { night: number }) {
  return (
    <div className="dh-nights">
      {Array.from({ length: NIGHTS }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" data-on={i + 1 === night || undefined} data-past={i + 1 < night || undefined} aria-hidden>
          <circle cx="12" cy="12" r="10.5" />
          <path d="M17.5 14.200A6.8 6.8 0 1 1 9.8 6.5 5.4 5.4 0 0 0 17.5 14.200Z" />
        </svg>
      ))}
      <span>Nacht {night} von {NIGHTS}</span>
    </div>
  );
}

export const FINDS: Record<drachenhort.Find, { name: string; text: string; art: ReactNode }> = {
  juwel: {
    name: 'Ein Juwel',
    text: '+3 Beute',
    art: (
      <>
        <path d="M30 34h60l22 28-52 48L8 62Z" fill="#3fb6e8" />
        <path d="M30 34l12 28H8ZM90 34 78 62h34Z" fill="#8fdcff" />
        <path d="M42 62h36L60 110Z" fill="#1f86c4" />
        <path d="M30 34h60L78 62H42Z" fill="#c9f1ff" />
        <path d="M42 62 60 110 8 62Z" fill="#2c9dd8" />
      </>
    ),
  },
  krone: {
    name: 'Eine Krone',
    text: '+6 Beute',
    art: (
      <>
        <path d="M16 92 8 36l27 22L60 20l25 38 27-22-8 56Z" fill="#f3b92f" />
        <path d="M60 20l25 38 27-22-8 56H60Z" fill="#d18e16" />
        <rect x="14" y="90" width="92" height="16" rx="5" fill="#ffd96a" />
        <circle cx="60" cy="72" r="9" fill="#d3203a" />
        <circle cx="32" cy="78" r="6" fill="#2f9be0" />
        <circle cx="88" cy="78" r="6" fill="#2f9be0" />
        <circle cx="8" cy="34" r="6" fill="#fff0b8" />
        <circle cx="60" cy="17" r="7" fill="#fff0b8" />
        <circle cx="112" cy="34" r="6" fill="#fff0b8" />
      </>
    ),
  },
  ei: {
    name: 'Ein Drachenei',
    text: '+10 Beute, aber der Drache wird unruhig',
    art: (
      <>
        <path d="M60 10c26 0 40 40 40 62a40 38 0 0 1-80 0c0-22 14-62 40-62Z" fill="#c2342b" />
        <path d="M60 10c26 0 40 40 40 62a40 38 0 0 1-40 38c18-20 22-64 0-100Z" fill="#8a1c1c" />
        <g fill="#f08a3c">
          <path d="M46 34l8 7-8 8-8-8ZM66 48l9 8-9 9-9-9ZM40 62l9 9-9 9-9-9ZM64 78l8 8-8 8-8-8ZM84 70l7 8-7 7-6-7Z" />
        </g>
        <path d="M38 40c4-10 10-17 17-19" stroke="#ffc9a8" strokeWidth="5" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  fluch: {
    name: 'Ein Fluch!',
    text: 'Die halbe Beute zerfällt zu Staub',
    art: (
      <>
        <path d="M60 10c29 0 45 19 45 43 0 12-4 19-9 25 1 9-5 12-14 13l-3 17H41l-3-17c-9-1-15-4-14-13-5-6-9-13-9-25 0-24 16-43 45-43Z" fill="#e9dcb8" />
        <path d="M60 10c29 0 45 19 45 43 0 12-4 19-9 25 1 9-5 12-14 13l-3 17H64c14-30 22-70-4-98Z" fill="#b99f6d" opacity=".55" />
        <path d="M18 39q42-17 84 0l1 9q-43-16-86 0Z" fill="#e8b23c" stroke="#8a5a10" strokeWidth="1.5" />
        <path d="M60 24l8 9-8 10-8-10Z" fill="#d3203a" stroke="#8a5a10" strokeWidth="1.5" />
        <path d="M27 58q13-8 25 2-1 17-13 18-12 0-12-20ZM93 58q-13-8-25 2 1 17 13 18 12 0 12-20Z" fill="#20130b" />
        <circle cx="40" cy="67" r="4.5" fill="#8dff5a" />
        <circle cx="80" cy="67" r="4.5" fill="#8dff5a" />
        <path d="M60 70q8 12 6 17-4 1-6-3-2 4-6 3-2-5 6-17Z" fill="#20130b" />
        <path d="M43 95h34M48 90v14M54 90v15M60 90v15M66 90v15M72 90v14" stroke="#4a3520" strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },
};

/** a small picture of what can be hidden in a piece */
export function FindArt({ find, className }: { find: drachenhort.Find; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      {FINDS[find].art}
    </svg>
  );
}

/** big news across the middle: caught, or the night is over */
export function DawnCard({ title, text, next }: { title: string; text: string; next?: string }) {
  return (
    <motion.div className="dh-dawn" data-night={!!next || undefined} role="status" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}>
      <b>{title}</b>
      <span>{text}</span>
      {next && (
        <motion.em initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6, duration: 0.4 }}>
          {next}
        </motion.em>
      )}
    </motion.div>
  );
}

/** the dragon's eye: the more restless it is, the less it is closed; when it looks, it is wide open */
export function Eye({ wake, look, awake }: { wake: number; look: 0 | 1 | 2; awake: boolean }) {
  const open = awake || look === 2 ? 1 : look === 1 ? 0.62 : 0.2 + 0.3 * (wake / 100);
  const top = `M20 46Q115 ${46 - 56 * open} 210 46`;
  const bottom = `M20 46Q115 ${46 + 44 * open} 210 46`;
  const lids = `${top}Q115 ${46 + 44 * open} 20 46Z`;
  const glide = { duration: 0.35, ease: [0.23, 1, 0.32, 1] } as const;
  return (
    <svg className="dh-eye" viewBox="0 0 230 112" role="meter" aria-label="Unruhe des Drachen" aria-valuenow={wake} aria-valuemin={0} aria-valuemax={100} data-awake={awake || look === 2 || undefined}>
      <defs>
        <radialGradient id="dh-iris">
          <stop offset="0" stopColor="#fff2a8" />
          <stop offset=".45" stopColor="#ffb21f" />
          <stop offset="1" stopColor="#8a2a06" />
        </radialGradient>
        <clipPath id="dh-lids">
          <motion.path initial={false} animate={{ d: lids }} transition={glide} />
        </clipPath>
      </defs>
      <path d="M8 46Q115 -16 222 46Q115 100 8 46Z" fill="#5c0f1c" stroke="#1a0508" strokeWidth="4" />
      <g clipPath="url(#dh-lids)">
        <rect width="230" height="86" fill="#2a0806" />
        <circle cx="115" cy="44" r="34" fill="url(#dh-iris)" />
        <ellipse cx="115" cy="44" rx="6" ry="30" fill="#160303" />
        <circle cx="104" cy="36" r="4" fill="#fff" />
      </g>
      {/* how restless it is; behind the mark it may wake at any piece */}
      <g transform="translate(7 96)">
        <rect width="216" height="9" rx="4.5" fill="#1a0508" stroke="#5c0f1c" strokeWidth="2" />
        <rect x={RESTLESS * 2.16} width={216 - RESTLESS * 2.16} height="9" rx="4.5" fill="#ff3a2444" />
        <motion.rect height="9" rx="4.5" fill={wake >= RESTLESS ? '#ff4a2c' : '#ffb21f'} initial={false} animate={{ width: Math.max(0, wake * 2.16) }} transition={glide} />
        <path d={`M${RESTLESS * 2.16} -4v17`} stroke="#ffe9b8" strokeWidth="2.5" />
      </g>
      <motion.path initial={false} animate={{ d: top }} transition={glide} fill="none" stroke="#ff8a50" strokeWidth="3" />
      <motion.path initial={false} animate={{ d: bottom }} transition={glide} fill="none" stroke="#a02a2a" strokeWidth="3" />
    </svg>
  );
}

export interface SeatInfo {
  id: string;
  name: string;
  color: string;
  score: number;
  /** pulled but not secured yet */
  open: number;
  look: Look;
  me: boolean;
  on: boolean;
  away: boolean;
}

/** what somebody has just pulled out */
export interface Gain {
  id: number;
  who: string;
  kind: drachenhort.Kind;
  points: number;
}

const ROW = 57;

/** the chest closes and its gold flies over (chest.ts): only as it lands (`flown` counts up) do the numbers go up */
const AT_LAST = 4000;
const ROLL = { duration: 1000, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' };
function useLanded(seats: SeatInfo[], gold: boolean, flown: number) {
  const scores = JSON.stringify(seats.map((s) => s.score));
  const [landed, setLanded] = useState(scores);
  useEffect(() => {
    const t = setTimeout(() => setLanded(scores), gold ? AT_LAST : 0);
    return () => clearTimeout(t);
  }, [scores, gold]);
  const latest = useRef(scores);
  latest.current = scores;
  useEffect(() => setLanded(latest.current), [flown]);
  const list = JSON.parse(landed) as number[];
  return seats.map((s, i) => ({ ...s, score: list[i] ?? s.score }));
}

/** everybody at the table, richest first; the rows change places, and a new piece shows up beside its owner */
export function Ranking({ seats: now, gain, gold, flown }: { seats: SeatInfo[]; flown: number; gain: Gain | null; /** the score is treasure, not a number of pieces */ gold: boolean }) {
  const seats = useLanded(now, gold, flown);
  const order = [...seats].sort((a, b) => b.score - a.score);
  const top = Math.max(1, ...seats.map((s) => s.score));
  return (
    <div className="dh-rank">
      <h2>{gold ? 'Gesicherte Beute' : 'Gezogene Teile'}</h2>
      <ol style={{ height: seats.length * ROW }}>
        {seats.map((s) => (
          <motion.li key={s.id} data-seat={s.id} initial={false} animate={{ y: order.indexOf(s) * ROW }} transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }} data-on={s.on || undefined} data-me={s.me || undefined} data-away={s.away || undefined}>
            <em>{1 + seats.filter((o) => o.score > s.score).length}</em>
            <span className="dh-rank__seat">
              <span className="dh-rank__face" style={{ '--pc': DH_SEAT_COLORS[seatOf(s.color)], background: DH_SEAT_COLORS[seatOf(s.color)], ...faceStyle(s.look) } as CSSProperties} aria-hidden>
                <SeatFace look={s.look}>
                  <SeatSign seat={seatOf(s.color)} className="size-[62%]" />
                </SeatFace>
              </span>
            </span>
            <span className="dh-rank__who">
              <span>{s.name}</span>
              <i>
                <u style={{ width: `${(s.score / top) * 100}%`, background: DH_SEAT_COLORS[seatOf(s.color)] }} />
              </i>
            </span>
            <b>
              <NumberFlow value={s.score} trend={1} transformTiming={ROLL} spinTiming={ROLL} />
            </b>
            {s.open > 0 && gain?.who !== s.id && <span className="dh-rank__open">+{s.open} offen</span>}
            <AnimatePresence>
              {gain?.who === s.id && (
                <motion.span key={gain.id} className="dh-rank__gain" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}>
                  <PieceIcon kind={gain.kind} /> {gain.points < 0 ? '−' : '+'}{Math.abs(gain.points)}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
