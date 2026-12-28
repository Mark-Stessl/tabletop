// Who begins: a die for everybody, thrown in front of their banner; the highest starts, equals throw again.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import { DH_SEAT_COLORS, type drachenhort } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { StartDie } from '../StartDie';
import { SeatFace, faceStyle, type Look } from '../profile/SeatFace';
import { seatOf, SeatSign } from './DhIcons';

const THROW_MS = 1300;
const LATE_MS = 90;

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
                <StartDie player={p.id} value={rounds[at]![i]!} round={at} ms={THROW_MS} size={72} late={roll.slice(0, i).filter(Boolean).length * LATE_MS} />
              </li>
            );
          })}
        </ol>
      </div>
    </motion.div>
  );
}
