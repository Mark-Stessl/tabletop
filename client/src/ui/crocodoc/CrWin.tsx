// The end of a Crocodoc round: the winner sits in the open mouth of the table's animal (Lumo, the bear, Kora or Glimm),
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
        <g stroke="#ff4961" strokeWidth="11" strokeLinecap="round">
          <path d="M22 44L6 24M18 58L2 56M22 70L8 82M168 44L184 24M172 58L188 56M168 70L182 82" />
        </g>
        <path d="M76 20L84 2L95 16L106 2L114 20Z" fill="#c22852" />
        <path d="M14 62Q14 14 95 12Q176 14 176 62V70H14Z" fill="#ff816f" stroke="#a02044" strokeWidth="3" />
      <g fill="#fff">
        <circle cx="56" cy="40" r="13" />
        <circle cx="134" cy="40" r="13" />
      </g>
      <g fill="#38e2ce">
        <circle cx="57" cy="41" r="9" />
        <circle cx="133" cy="41" r="9" />
      </g>
      <g fill="#0b1431">
        <circle cx="57" cy="42" r="7" />
        <circle cx="133" cy="42" r="7" />
      </g>
      <g fill="#fff">
        <circle cx="54" cy="38" r="3" />
        <circle cx="130" cy="38" r="3" />
      </g>
        <Mouth jaw="#ff816f" rim="#a02044" />
      </>
    );
  if (animal === 'dragon')
    return (
      <>
        <g fill="#ff7a2f" stroke="#c2451c" strokeWidth="2" strokeLinejoin="round">
          <path d="M16 36L-2 18L4 40L-4 54L14 58L8 70L20 68Z" />
          <path d="M174 36L192 18L186 40L194 54L176 58L182 70L170 68Z" />
        </g>
        <g fill="#f7b733" stroke="#a8740f" strokeWidth="2" strokeLinejoin="round">
          <path d="M40 24Q16 18 20 -4Q42 2 56 17Z" />
          <path d="M150 24Q174 18 170 -4Q148 2 134 17Z" />
        </g>
        <path d="M12 62Q12 14 95 12Q178 14 178 62V70H12Z" fill="#6b34b8" stroke="#3d1c72" strokeWidth="3" />
        <path d="M95 8L107 24L95 40L83 24Z" fill="#3ee0a0" stroke="#f7b733" strokeWidth="3" strokeLinejoin="round" />
        <g fill="#fff">
          <circle cx="56" cy="40" r="14" />
          <circle cx="134" cy="40" r="14" />
        </g>
        <g fill="#ffc02e">
          <circle cx="57" cy="41" r="10" />
          <circle cx="133" cy="41" r="10" />
        </g>
        <g fill="#150a24">
          <ellipse cx="57" cy="41" rx="3.6" ry="9" />
          <ellipse cx="133" cy="41" rx="3.6" ry="9" />
          <circle cx="85" cy="58" r="3.4" />
          <circle cx="105" cy="58" r="3.4" />
        </g>
        <g fill="#fff">
          <circle cx="53" cy="37" r="3" />
          <circle cx="129" cy="37" r="3" />
        </g>
        <Mouth jaw="#6b34b8" rim="#3d1c72" />
      </>
    );
  return (
    <>
      <g fill="#38e2ce">
        <path d="M18 40L1 26L6 48L0 62L18 66Z" />
        <path d="M172 40L189 26L184 48L190 62L172 66Z" />
      </g>
      <path d="M12 62Q12 14 95 12Q178 14 178 62V70H12Z" fill="#154590" stroke="#0a2a5e" strokeWidth="3" />
      <path d="M95 14Q95 -2 120 6" fill="none" stroke="#007fa0" strokeWidth="5" strokeLinecap="round" />
      <circle cx="124" cy="11" r="9" fill="#ffdb70" />
      <circle cx="121" cy="8" r="2.6" fill="#fff" />
      <g fill="#fff">
        <circle cx="56" cy="40" r="13" />
        <circle cx="134" cy="40" r="13" />
      </g>
      <g fill="#38e2ce">
        <circle cx="57" cy="41" r="9" />
        <circle cx="133" cy="41" r="9" />
      </g>
      <g fill="#0b1431">
        <circle cx="57" cy="42" r="7" />
        <circle cx="133" cy="42" r="7" />
      </g>
      <g fill="#fff">
        <circle cx="54" cy="38" r="3" />
        <circle cx="130" cy="38" r="3" />
      </g>
      <Mouth jaw="#154590" rim="#0a2a5e" />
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
