// The end of a Seeschlacht match. The winner stands on the podium, the captain's cap in the air and a
// firework over the bridge; the loser watches the own flagship go down with a lifebuoy bobbing beside it.

import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { CoinLine } from '../MatchCoins';
import { EASE_OUT } from '../common';
import { BuoyIcon } from './SeIcons';
import { GO, LABEL, PANEL, PILL } from './seStyle';

interface Props {
  iWon: boolean;
  /** I only watch (not at the table) */
  me: boolean;
  winner: string;
  loser: string;
  /** winner's shots and how many of their own ships are still afloat */
  shots: number;
  shipsLeft: number;
  isHost: boolean;
  onAgain: () => void;
  onLeave: () => void;
}

export function SeEnd({ iWon, me, winner, loser, shots, shipsLeft, isHost, onAgain, onLeave }: Props) {
  return (
    <motion.div className="absolute inset-0 z-[60] grid place-items-center p-[16px] [background:rgba(1,10,12,0.62)]" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.5, duration: 0.6 } }} exit={{ opacity: 0 }}>
      {iWon && <Fireworks />}
      <motion.div
        className={`relative w-[min(440px,100%)] max-h-[calc(100dvh_-_32px)] overflow-x-hidden overflow-y-auto p-[22px_24px_20px] rounded-[22px] text-center ${PANEL} ${iWon ? '[box-shadow:0_14px_30px_-12px_rgba(0,0,0,0.8),inset_0_0_26px_rgba(70,150,255,0.25),0_0_42px_rgba(70,150,255,0.35)]' : ''}`}
        initial={{ y: 24, scale: 0.92, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1, transition: { delay: 0.5, type: 'spring', duration: 0.55, bounce: 0.3 } }}
      >
        {iWon || !me ? <Podium winner={winner} loser={loser} /> : <Sinking />}
        <p className={`m-[8px_0_0] ${LABEL}`}>Spielende</p>
        <motion.p
          className="m-[4px_0_4px] [font:900_34px/1.1_system-ui,sans-serif] tracking-[0.02em] uppercase [color:#8fd3ff] [text-shadow:0_3px_0_#04234a,0_0_26px_rgba(70,150,255,0.4)]"
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1, transition: { delay: 0.9, type: 'spring', duration: 0.6, bounce: 0.5 } }}
        >
          {!me ? `${winner} gewinnt!` : iWon ? 'Gewonnen!' : 'Versenkt!'}
        </motion.p>
        <p className="m-[0_0_16px] text-[14px] [color:#a9c7e6]">
          {iWon ? `Die ganze Flotte von ${loser} liegt am Meeresgrund – nach ${shots} Schüssen.` : me ? `${winner} hat deine Flotte nach ${shots} Schüssen versenkt${shipsLeft ? ` und noch ${shipsLeft} Schiff${shipsLeft === 1 ? '' : 'e'} behalten` : ''}.` : `${winner} versenkt alle Schiffe in ${shots} Schüssen.`}
        </p>
        <CoinLine className="[color:#e3f2ff]" />
        <div className="flex justify-center items-center gap-[10px] flex-wrap mt-[6px]">
          {isHost ? (
            <button className={`${PILL} ${GO}`} onClick={onAgain}>
              Revanche
            </button>
          ) : (
            <span className="text-[13px] [color:#a9c7e6]">Warten, bis der Host neu startet…</span>
          )}
          <button className={PILL} onClick={onLeave}>
            Verlassen
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** the winner on the top step with the cap in the air, the other one on the second step */
function Podium({ winner, loser }: { winner: string; loser: string }) {
  return (
    <svg viewBox="0 0 320 190" className="w-full max-h-[200px]" role="img" aria-label={`Siegerpodest: ${winner} auf Platz 1, ${loser} auf Platz 2`}>
      <defs>
        <linearGradient id="se-gold" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#bfe6ff" />
          <stop offset="1" stopColor="#3f9bff" />
        </linearGradient>
      </defs>
      {/* steps */}
      <motion.g initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.7, type: 'spring', duration: 0.6, bounce: 0.3 }}>
        <rect x="112" y="108" width="96" height="76" rx="4" fill="url(#se-gold)" />
        <text x="160" y="150" textAnchor="middle" fontSize="38" fontWeight="900" fill="#1b4f94">1</text>
      </motion.g>
      <motion.g initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.85, type: 'spring', duration: 0.6, bounce: 0.3 }}>
        <rect x="16" y="138" width="96" height="46" rx="4" fill="#9fb4c8" />
        <text x="64" y="170" textAnchor="middle" fontSize="28" fontWeight="900" fill="#4a5c5c">2</text>
      </motion.g>
      <motion.g initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1, type: 'spring', duration: 0.6, bounce: 0.3 }}>
        <rect x="208" y="158" width="96" height="26" rx="4" fill="#b98a58" />
        <text x="256" y="178" textAnchor="middle" fontSize="20" fontWeight="900" fill="#5e3b1e">3</text>
      </motion.g>
      {/* the winning captain */}
      <motion.g initial={{ y: -120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.2, type: 'spring', duration: 0.7, bounce: 0.45 }}>
        <rect x="140" y="64" width="40" height="44" rx="10" fill="#14395c" />
        <rect x="140" y="92" width="40" height="6" fill="#3f9bff" />
        <circle cx="160" cy="52" r="16" fill="#f2c9a0" />
        <path d="M142 46 Q160 24 178 46 L178 41 Q160 18 142 41 Z" fill="#f4f7f6" />
        <rect x="142" y="42" width="36" height="7" rx="3" fill="#14395c" />
        <circle cx="160" cy="45" r="3" fill="#3f9bff" />
        <motion.g style={{ originX: '178px', originY: '72px' }} animate={{ rotate: [-6, 8, -6] }} transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}>
          <rect x="176" y="40" width="9" height="34" rx="4" fill="#14395c" />
          <path d="M172 14 h22 v10 q0 10 -11 12 q-11 -2 -11 -12 Z" fill="url(#se-gold)" />
          <rect x="180" y="36" width="6" height="6" fill="#3f9bff" />
        </motion.g>
        <rect x="135" y="74" width="9" height="30" rx="4" fill="#14395c" />
      </motion.g>
      {/* the runner-up, a bit crestfallen */}
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }}>
        <rect x="46" y="108" width="36" height="30" rx="9" fill="#2a4b52" />
        <circle cx="64" cy="98" r="13" fill="#e2b995" />
        <path d="M50 94 Q64 78 78 94 L78 91 Q64 74 50 91 Z" fill="#cfd8d8" />
        <path d="M58 104 q6 -4 12 0" stroke="#5e3b1e" strokeWidth="2" fill="none" strokeLinecap="round" />
      </motion.g>
      <text x="160" y="16" textAnchor="middle" fontSize="0" />
    </svg>
  );
}

/** the flagship goes down by the bow, a lifebuoy bobs beside it */
function Sinking() {
  return (
    <div className="relative mx-auto h-[190px] w-full overflow-hidden rounded-[14px] [background:linear-gradient(#10305a,#071a33)]">
      <svg viewBox="0 0 320 190" className="absolute inset-0 size-full" aria-hidden>
        <motion.g style={{ originX: '160px', originY: '120px' }} initial={{ y: 0, rotate: 0 }} animate={{ y: 70, rotate: 22 }} transition={{ delay: 0.8, duration: 4, ease: [0.3, 0.1, 0.3, 1] }}>
          <path d="M70 112 H250 L228 142 H92 Z" fill="#7894a8" />
          <path d="M70 112 H250 L246 118 H74 Z" fill="#c4432e" />
          <rect x="120" y="86" width="70" height="26" fill="#d6e2e4" />
          <rect x="138" y="64" width="26" height="22" fill="#7894a8" />
          <rect x="148" y="40" width="5" height="24" fill="#203649" />
          <path d="M153 40 h24 l-6 7 l6 7 h-24 Z" fill="#c4432e" />
        </motion.g>
        <motion.path d="M-20 130 Q20 118 60 130 T140 130 T220 130 T300 130 T380 130 V200 H-20 Z" fill="#0b2f5a" fillOpacity="0.92" animate={{ x: [0, -80, 0] }} transition={{ duration: 7, repeat: Infinity, ease: 'linear' }} />
        <motion.path d="M-20 142 Q20 132 60 142 T140 142 T220 142 T300 142 T380 142 V200 H-20 Z" fill="#061c38" animate={{ x: [-80, 0, -80] }} transition={{ duration: 9, repeat: Infinity, ease: 'linear' }} />
      </svg>
      <motion.span className="absolute right-[34px] top-[104px] grid place-items-center [color:#ff7a59]" animate={{ y: [0, -6, 0], rotate: [-8, 8, -8] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
        <BuoyIcon size={42} />
      </motion.span>
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.i key={i} className="absolute bottom-[40px] size-[8px] rounded-full [border:1.5px_solid_rgba(190,245,255,0.7)]" style={{ left: `${36 + i * 8}%` }} initial={{ y: 0, opacity: 0 }} animate={{ y: -120, opacity: [0, 0.9, 0] }} transition={{ delay: 1.5 + i * 0.6, duration: 2.4, repeat: Infinity, ease: EASE_OUT }} />
      ))}
    </div>
  );
}

/** rockets and bursts over the bridge, until the screen goes */
function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    let w = 0;
    let h = 0;
    const fit = () => {
      const dpr = Math.min(2, devicePixelRatio);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    addEventListener('resize', fit);
    type P = { x: number; y: number; vx: number; vy: number; life: number; c: string };
    const ps: P[] = [];
    const colors = ['#8fd3ff', '#46b8ff', '#ffffff', '#ff7a59', '#8cc8ff'];
    let next = 0;
    let raf = 0;
    let last = performance.now();
    const burst = () => {
      const x = w * (0.12 + Math.random() * 0.76);
      const y = h * (0.1 + Math.random() * 0.4);
      const c = colors[Math.floor(Math.random() * colors.length)]!;
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2;
        const v = 70 + Math.random() * 110;
        ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c });
      }
    };
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (now > next) {
        burst();
        next = now + 500 + Math.random() * 600;
      }
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        p.vy += 90 * dt;
        p.vx *= 1 - dt * 0.8;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt * 0.65;
        if (p.life <= 0) continue;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = ps.length - 1; i >= 0; i--) if (ps[i]!.life <= 0) ps.splice(i, 1);
      raf = requestAnimationFrame(frame);
    };
    next = performance.now() + 700;
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', fit);
    };
  }, []);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 size-full" aria-hidden />;
}
