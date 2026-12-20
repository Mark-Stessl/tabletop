// The end of a Crocodoc round: the winner sits in the open mouth of the table's animal (crocodile, bear or lion),
// a crown over their head; everyone else is a small tag in their colour. Looks the same for 2 to 6 players.

import { useState } from 'react';
import { motion } from 'motion/react';
import type { CrAnimal } from '@tabletop/shared';
import { CoinLine } from '../MatchCoins';
import { AnimalSwitch } from './CrLobby';
import { GO, PILL } from './crStyle';

export interface WinPlayer {
  id: string;
  name: string;
  color: string;
}

interface Props {
  animal: CrAnimal;
  /** winner first, then the others from second place on */
  ranking: WinPlayer[];
  iWon: boolean;
  isHost: boolean;
  onAnimal: (a: CrAnimal) => void;
  onAgain: () => void;
  onLeave: () => void;
}

const TOOTH = 'fill-white stroke-[#b8cdd4]';

/** the open mouth: dark inside, teeth top and bottom left and right, the winner's spot stays free in the middle */
function Mouth({ jaw, rim }: { jaw: string; rim: string }) {
  return (
    <>
      <path d="M18 70H172L168 128Q95 150 22 128Z" fill="url(#cw-mouth)" />
      <g className={TOOTH} strokeWidth="1">
        <path d="M22 70l7 15 7-15zM40 70l7 15 7-15zM58 70l6 12 6-12z" />
        <path d="M120 70l6 12 6-12zM136 70l7 15 7-15zM154 70l7 15 7-15z" />
        <path d="M30 142l7-16 7 16zM50 148l7-16 7 16zM126 148l7-16 7 16zM146 142l7-16 7 16z" />
      </g>
      <path d="M8 126Q95 158 182 126L186 140Q95 176 4 140Z" fill={jaw} stroke={rim} strokeWidth="3" />
    </>
  );
}

function Head({ animal }: { animal: CrAnimal }) {
  if (animal === 'bear')
    return (
      <>
        <g fill="#8a5226" stroke="#4e2c12" strokeWidth="3">
          <circle cx="40" cy="22" r="20" />
          <circle cx="150" cy="22" r="20" />
        </g>
        <g fill="#e8b98a">
          <circle cx="40" cy="22" r="10" />
          <circle cx="150" cy="22" r="10" />
        </g>
        <path d="M12 62Q12 14 95 10Q178 14 178 62V70H12Z" fill="url(#cw-bear)" stroke="#4e2c12" strokeWidth="3" />
        <ellipse cx="95" cy="54" rx="34" ry="17" fill="#e8b98a" />
        <ellipse cx="95" cy="46" rx="11" ry="7" fill="#2a1408" />
        <g fill="#2a1408">
          <circle cx="62" cy="34" r="5" />
          <circle cx="128" cy="34" r="5" />
        </g>
        <g fill="#fff">
          <circle cx="63.5" cy="32.5" r="1.8" />
          <circle cx="129.5" cy="32.5" r="1.8" />
        </g>
        <Mouth jaw="url(#cw-bear2)" rim="#4e2c12" />
      </>
    );
  if (animal === 'lion')
    return (
      <>
        <g>
          {Array.from({ length: 22 }, (_, i) => {
            const a = (i / 22) * Math.PI * 2;
            const pt = (r: number, aa: number) => `${(95 + Math.cos(aa) * r).toFixed(1)} ${(76 + Math.sin(aa) * r * 0.86).toFixed(1)}`;
            return <path key={i} d={`M${pt(64, a - 0.16)}L${pt(92, a)}L${pt(64, a + 0.16)}Z`} fill={i % 2 ? '#a85a1c' : '#c8741f'} stroke="#6e3e10" strokeWidth="2" strokeLinejoin="round" />;
          })}
          <ellipse cx="95" cy="76" rx="78" ry="68" fill="#b8681c" stroke="#6e3e10" strokeWidth="3" />
        </g>
        <g fill="#c8822c" stroke="#6e3e10" strokeWidth="3">
          <circle cx="44" cy="30" r="14" />
          <circle cx="146" cy="30" r="14" />
        </g>
        <g fill="#f0c58a">
          <circle cx="44" cy="30" r="6" />
          <circle cx="146" cy="30" r="6" />
        </g>
        <path d="M22 64Q22 20 95 16Q168 20 168 64V70H22Z" fill="#f0b45c" stroke="#6e3e10" strokeWidth="3" />
        <path d="M82 40H108L95 56Z" fill="#7a3a28" />
        <path d="M95 56V62" stroke="#6e3e10" strokeWidth="3" />
        <g fill="#2a1408">
          <ellipse cx="66" cy="40" rx="4" ry="5.5" />
          <ellipse cx="124" cy="40" rx="4" ry="5.5" />
        </g>
        <g fill="#fff">
          <circle cx="67.5" cy="38" r="1.6" />
          <circle cx="125.5" cy="38" r="1.6" />
        </g>
        <g stroke="#6e3e10" strokeWidth="2" strokeLinecap="round">
          <path d="M52 56L36 54M52 61L38 64M138 56L154 54M138 61L152 64" />
        </g>
        <Mouth jaw="#e8a24a" rim="#6e3e10" />
      </>
    );
  return (
    <>
      <path d="M12 62Q12 16 95 10Q178 16 178 62V70H12Z" fill="url(#cw-croc)" stroke="#17592b" strokeWidth="3" />
      <g fill="#2a9244" stroke="#17592b" strokeWidth="3">
        <circle cx="48" cy="18" r="14" />
        <circle cx="142" cy="18" r="14" />
      </g>
      <g fill="#fff">
        <circle cx="48" cy="18" r="7" />
        <circle cx="142" cy="18" r="7" />
      </g>
      <g fill="#0b2a3c">
        <ellipse cx="49" cy="19" rx="2.5" ry="5" />
        <ellipse cx="141" cy="19" rx="2.5" ry="5" />
      </g>
      <g fill="#17592b">
        <circle cx="82" cy="44" r="3" />
        <circle cx="108" cy="44" r="3" />
      </g>
      <Mouth jaw="url(#cw-croc2)" rim="#17592b" />
    </>
  );
}

export function CrWin({ animal, ranking, iWon, isHost, onAnimal, onAgain, onLeave }: Props) {
  // the next table is only picked here; it is sent (and loads) when the host starts the next round
  const [next, setNext] = useState(animal);
  const winner = ranking[0];
  const rest = ranking.slice(1);
  return (
    <motion.div
      className="relative w-[min(380px,100%)] max-h-[calc(100dvh_-_32px)] overflow-x-hidden overflow-y-auto rounded-[34px] p-[0_18px_18px] text-center [background:linear-gradient(#1a4d68,#0e3248)] [border:2px_solid_#c0fa62] [box-shadow:0_0_0_5px_#0e3248,0_0_0_7px_rgba(192,250,98,0.35),0_24px_44px_-14px_rgba(0,0,0,0.7)] [color:#eafcff]"
      initial={{ y: 30, scale: 0.9, opacity: 0 }}
      animate={{ y: 0, scale: 1, opacity: 1, transition: { delay: 0.6, type: 'spring', duration: 0.55, bounce: 0.35 } }}
    >
      <div aria-hidden className="pointer-events-none absolute left-1/2 -top-[40px] size-[300px] -ml-[150px] rounded-full [background:radial-gradient(circle,rgba(192,250,98,0.35),rgba(192,250,98,0)_65%)]" />
      <svg viewBox="0 0 190 170" className="relative mx-auto mt-[10px] block w-[230px]" aria-hidden>
        <defs>
          <linearGradient id="cw-croc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4cc46a" /><stop offset="1" stopColor="#27883f" /></linearGradient>
          <linearGradient id="cw-croc2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3da85a" /><stop offset="1" stopColor="#1f7335" /></linearGradient>
          <linearGradient id="cw-bear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b8763c" /><stop offset="1" stopColor="#8a5226" /></linearGradient>
          <linearGradient id="cw-bear2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a06a34" /><stop offset="1" stopColor="#6e4020" /></linearGradient>
          <radialGradient id="cw-mouth" cx=".5" cy=".5" r=".7"><stop offset="0" stopColor="#8a2038" /><stop offset="1" stopColor="#4a0f1f" /></radialGradient>
        </defs>
        <Head animal={animal} />
        <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.85, type: 'spring', duration: 0.6, bounce: 0.5 }} style={{ transformOrigin: '95px 106px' }}>
          <circle cx="95" cy="106" r="26" fill={winner?.color ?? '#e8774d'} stroke="#fff" strokeWidth="3.5" />
          <text x="95" y="116" textAnchor="middle" fontSize="28" fontWeight="900" fill="#fff" fontFamily="system-ui, sans-serif">
            {(winner?.name ?? '?').slice(0, 1).toUpperCase()}
          </text>
        </motion.g>
        <motion.g initial={{ y: -30, opacity: 0, rotate: -14 }} animate={{ y: 0, opacity: 1, rotate: [-14, 5, -2, 0] }} transition={{ delay: 1.2, duration: 0.7 }} style={{ transformOrigin: '95px 80px' }}>
          <path d="M75 80L79 60 87 70 95 54 103 70 111 60 115 80Z" fill="#d8ff86" stroke="#5a8a12" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="95" cy="54" r="3" fill="#fff" />
        </motion.g>
      </svg>
      <p className="relative m-[6px_0_0] [font:800_11px/1_system-ui,sans-serif] [letter-spacing:0.2em] [color:#95edff]">SPIELENDE</p>
      <motion.p
        className="relative m-[4px_0_0] truncate [font:900_36px/1.1_system-ui,sans-serif] uppercase tracking-[0.02em] [color:#c0fa62] [text-shadow:0_3px_0_#2d5a0a]"
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 1, type: 'spring', duration: 0.6, bounce: 0.5 }}
      >
        {iWon ? 'Gewonnen!' : (winner?.name ?? '?')}
      </motion.p>
      {rest.length > 0 && (
        <div className="relative m-[14px_0_4px] flex flex-wrap justify-center gap-[6px]">
          {rest.map((p, i) => (
            <motion.span
              key={p.id}
              className="inline-flex max-w-full items-center gap-[6px] rounded-full p-[3px_11px_3px_3px] [font:700_13px/1.2_system-ui,sans-serif] [background:rgba(255,255,255,0.1)] [border:1.5px_solid_var(--c)]"
              style={{ ['--c' as string]: p.color }}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.2 + i * 0.1, type: 'spring', duration: 0.45, bounce: 0.3 }}
            >
              <b className="grid size-[20px] flex-none place-items-center rounded-full text-[11px] [background:var(--c)] [color:#fff]">{i + 2}</b>
              <span className="truncate">{p.name}</span>
            </motion.span>
          ))}
        </div>
      )}
      <CoinLine className="relative m-[8px_0_0] [color:#ffe08a]" />
      <div className="relative mt-[12px]">
        <AnimalSwitch animal={next} isHost={isHost} onAnimal={setNext} />
      </div>
      <div className="relative mt-[10px] flex flex-wrap items-center justify-center gap-[8px]">
        {isHost ? (
          <button
            className={`${PILL} ${GO}`}
            onClick={() => {
              if (next !== animal) onAnimal(next);
              onAgain();
            }}
          >
            Nochmal spielen
          </button>
        ) : (
          <span className="text-[13px] [color:#bfe9f5]">Warten, bis der Host neu startet…</span>
        )}
        <button className={PILL} onClick={onLeave}>
          Verlassen
        </button>
      </div>
    </motion.div>
  );
}
