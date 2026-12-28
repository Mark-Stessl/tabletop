// Who begins: a die for everybody, thrown in front of their banner; the highest starts, equals throw again.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import { DH_SEAT_COLORS, type drachenhort } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { useWornDice } from '../profile/dice';
import { SeatFace, faceStyle, type Look } from '../profile/SeatFace';
import { seatOf, SeatSign } from './DhIcons';

const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
/** how the cube has to lie so that this number faces you */
const LIE = [[0, 0], [0, -90], [-90, 0], [90, 0], [0, 90], [0, 180]] as const;
const THROW_MS = 1300;
const LATE_MS = 90;

function Die({ player, value, round, late }: { player: string; value: number; round: number; late: number }) {
  const skin = useWornDice(player);
  const cube = useRef<HTMLSpanElement>(null);
  const [x, y] = LIE[value - 1]!;
  const rest = `translateY(0px) rotateX(${x}deg) rotateY(${y}deg) rotateZ(0deg)`;
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = cube.current!.animate(
      [
        { transform: `translateY(-150px) rotateX(${x - 720}deg) rotateY(${y - 540}deg) rotateZ(160deg)`, opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { transform: rest, opacity: 1 },
      ],
      { duration: THROW_MS, delay: late, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' },
    );
    return () => a.cancel();
    // one throw per round
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);
  return (
    <span className="dh-die" aria-label={`${value}`}>
      <span>
        <span ref={cube} style={{ transform: rest }}>
          {PIPS.map((on, k) => (
            <span key={k} className="dskin" data-v={k + 1} data-skin={skin || undefined}>
              {on.map((c) => (
                <i key={c} style={{ gridArea: `${Math.floor(c / 3) + 1}/${(c % 3) + 1}` }} />
              ))}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}

export function DhLots({ players, rounds, myId, looks, onDone }: { players: drachenhort.View['players']; rounds: number[][]; myId: string | null; looks: Record<string, Look> | undefined; onDone: () => void }) {
  const [round, setRound] = useState(0);
  /** the dice of this round lie still */
  const [still, setStill] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  const roll = rounds[round]!;
  const best = Math.max(...roll);
  const last = round === rounds.length - 1;
  useEffect(() => {
    setStill(false);
    play('diceRattle');
    const down = THROW_MS + LATE_MS * (roll.filter(Boolean).length - 1);
    const timers = [
      setTimeout(() => play('diceSettle'), down - 350),
      setTimeout(() => setStill(true), down),
      setTimeout(() => (last ? done.current() : setRound(round + 1)), down + (last ? 1700 : 1300)),
    ];
    return () => timers.forEach(clearTimeout);
  }, [round, last, roll]);

  const first = players[rounds[rounds.length - 1]!.indexOf(Math.max(...rounds[rounds.length - 1]!))]!;
  const line = !still ? (round ? 'Gleichstand – noch einmal!' : 'Der höchste Wurf beginnt') : !last ? 'Gleichstand!' : first.id === myId ? 'Du beginnst!' : `${first.name} beginnt!`;
  return (
    <motion.div className="dh-lots" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
      <div>
        <h2>Wer beginnt?</h2>
        <p role="status" key={line} data-won={(still && last) || undefined}>
          {line}
        </p>
        <ol>
          {players.map((p, i) => {
            const color = DH_SEAT_COLORS[seatOf(p.color)];
            const look = looks?.[p.id];
            /** the last throw of whoever is out of the race stays on the table */
            const at = rounds.slice(0, round + 1).reduce((r, faces, k) => (faces[i] ? k : r), 0);
            return (
              <li key={p.id} data-out={(still ? roll[i] !== best : !roll[i]) || undefined} data-first={(still && last && p.id === first.id) || undefined}>
                <div className="dh-lots__cloth" style={{ '--pc': color } as CSSProperties}>
                  <span className="dh-rank__face" style={{ '--pc': color, background: color, ...faceStyle(look) } as CSSProperties} aria-hidden>
                    <SeatFace look={look}>
                      <SeatSign seat={seatOf(p.color)} className="size-[62%]" />
                    </SeatFace>
                  </span>
                  <b>{p.id === myId ? 'Du' : p.name}</b>
                </div>
                <Die player={p.id} value={rounds[at]![i]!} round={at} late={roll.slice(0, i).filter(Boolean).length * LATE_MS} />
              </li>
            );
          })}
        </ol>
      </div>
    </motion.div>
  );
}
