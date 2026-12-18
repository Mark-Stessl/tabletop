// The end of a Seeschlacht match. The winner stands on the podium, the captain's cap in the air and a
// firework over the bridge; the loser watches the own flagship go down with a lifebuoy bobbing beside it.

import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { CoinLine } from '../MatchCoins';
import { EASE_OUT } from '../common';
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
    <motion.div className="absolute inset-0 z-[60] grid place-items-center p-[16px] [background:rgba(1,10,12,0.62)]" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.5, duration: 0.6 } }} exit={{ opacity: 0, transition: { duration: 0.25, delay: 0 } }}>
      {(iWon || !me) && <Fireworks />}
      <motion.div
        className={`relative w-[min(440px,100%)] max-h-[calc(100dvh_-_32px)] overflow-x-hidden overflow-y-auto p-[22px_24px_20px] rounded-[22px] text-center ${PANEL} ${iWon ? '[box-shadow:0_14px_30px_-12px_rgba(0,0,0,0.8),inset_0_0_26px_rgba(70,150,255,0.25),0_0_42px_rgba(70,150,255,0.35)]' : ''}`}
        initial={{ y: 24, scale: 0.92, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1, transition: { delay: 0.5, type: 'spring', duration: 0.55, bounce: 0.3 } }}
      >
        <Scene winner={winner} loser={loser} />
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

/**
 * The end at sea, the same for both: the winner's gunboat rides high with the captain waving his cap, the
 * flag up; the loser bobs in a lifebuoy next to the wreck that is still going down behind him.
 */
function Scene({ winner, loser }: { winner: string; loser: string }) {
  const wave = (y: number, fill: string, dx: number, dur: number) => (
    <motion.path d={`M-40 ${y} Q0 ${y - 9} 40 ${y} T120 ${y} T200 ${y} T280 ${y} T360 ${y} V200 H-40 Z`} fill={fill} animate={{ x: [0, -dx, 0] }} transition={{ duration: dur, repeat: Infinity, ease: 'easeInOut' }} />
  );
  return (
    <div className="relative mx-auto w-full overflow-hidden rounded-[14px] [background:linear-gradient(#17407a,#0a2347_60%,#061a36)]">
      <svg viewBox="0 0 320 200" className="block w-full" role="img" aria-label={`${winner} gewinnt auf dem Kanonenboot, ${loser} treibt im Rettungsring`}>
        {/* the wreck behind, bow in the air, still sinking */}
        <motion.g initial={{ y: -10, rotate: -6 }} animate={{ y: 52, rotate: -34 }} transition={{ delay: 0.9, duration: 5, ease: [0.3, 0.1, 0.3, 1] }} style={{ originX: '50%', originY: '85%' }}>
          <path d="M26 118 H130 L116 138 H40 Z" fill="#5d7690" />
          <rect x="62" y="98" width="38" height="20" fill="#9db4c8" />
          <rect x="74" y="82" width="5" height="16" fill="#2b4258" />
        </motion.g>
        {wave(132, '#103a73', 30, 7)}
        {/* the winner's gunboat */}
        <motion.g animate={{ y: [0, -4, 0], rotate: [-1.5, 1.5, -1.5] }} transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }} style={{ originX: '50%', originY: '85%' }}>
          <path d="M160 128 H304 L286 152 H178 Z" fill="#8fa6bd" />
          <path d="M160 128 H304 L300 134 H164 Z" fill="#d6483a" />
          <rect x="206" y="104" width="52" height="24" rx="3" fill="#e8f0f7" />
          <rect x="214" y="110" width="8" height="8" fill="#3f9bff" />
          <rect x="228" y="110" width="8" height="8" fill="#3f9bff" />
          <rect x="242" y="110" width="8" height="8" fill="#3f9bff" />
          <rect x="226" y="88" width="14" height="16" fill="#8fa6bd" />
          <rect x="231" y="66" width="3" height="24" fill="#4a5f78" />
          <motion.path d="M234 66 h26 l-6 6 l6 6 h-26 Z" fill="#8fd3ff" animate={{ skewY: [-4, 6, -4] }} transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }} />
          <rect x="170" y="118" width="22" height="6" rx="2" fill="#4a5f78" />
          <rect x="178" y="112" width="5" height="9" fill="#4a5f78" />
          {/* the captain with his cap in the air */}
          <rect x="192" y="96" width="14" height="22" rx="5" fill="#14395c" />
          <circle cx="199" cy="90" r="7" fill="#f2c9a0" />
          <path d="M191 87 Q199 77 207 87 Z" fill="#f4f7f6" />
          <motion.g animate={{ rotate: [-8, 8, -8] }} transition={{ duration: 0.7, repeat: Infinity, ease: 'easeInOut' }} style={{ originX: '50%', originY: '100%' }}>
            <rect x="204" y="78" width="4" height="22" rx="2" fill="#14395c" />
            <path d="M200 70 Q207 62 216 70 Z" fill="#f4f7f6" />
          </motion.g>
        </motion.g>
        {/* the loser in his lifebuoy */}
        <motion.g animate={{ y: [0, 3, 0], rotate: [3, -3, 3] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }} style={{ originX: '50%', originY: '85%' }}>
          <circle cx="76" cy="144" r="8" fill="#e2b995" />
          <path d="M68 142 Q76 132 84 142 Z" fill="#cfd8e4" />
          <path d="M72 146 q4 -3 8 0" stroke="#5e3b1e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <rect x="66" y="150" width="20" height="12" rx="5" fill="#2a4b6e" />
          <ellipse cx="76" cy="164" rx="22" ry="9" fill="#ff6b4a" />
          <ellipse cx="76" cy="164" rx="12" ry="4.5" fill="#0a2347" />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={55 + i * 12} y={160} width="6" height="8" fill="#fff" opacity="0.9" />
          ))}
        </motion.g>
        {wave(160, '#0b2c5c', 22, 5.5)}
        {wave(176, '#071f45', 16, 4.2)}
        <text x="76" y="192" textAnchor="middle" fontSize="9" fontWeight="800" fill="#bcd8f5">{loser}</text>
        <text x="232" y="192" textAnchor="middle" fontSize="9" fontWeight="800" fill="#8fd3ff">{winner}</text>
      </svg>
      {[0, 1, 2, 3].map((i) => (
        <motion.i key={i} className="absolute size-[7px] rounded-full [border:1.5px_solid_rgba(190,225,255,0.75)]" style={{ left: `${18 + i * 6}%`, bottom: '30%' }} initial={{ y: 0, opacity: 0 }} animate={{ y: -70, opacity: [0, 0.9, 0] }} transition={{ delay: 1.2 + i * 0.7, duration: 2.6, repeat: Infinity, ease: EASE_OUT }} />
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
