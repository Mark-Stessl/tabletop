// Who begins: a die for every house, thrown below its shield; the highest starts, equals throw again.

import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { zinnenwacht } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { StartDie } from '../StartDie';
import { PANEL } from './zwStyle';
import { Shield } from './ZwParts';

const THROW_MS = 1200;
const LATE_MS = 90;

export function ZwLots({ players, rounds, myId, onDone }: { players: zinnenwacht.View['players']; rounds: number[][]; myId: string | null; onDone: () => void }) {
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
      setTimeout(() => (last ? done.current() : setRound(round + 1)), down + (last ? 1500 : 1200)),
    ];
    return () => timers.forEach(clearTimeout);
  }, [round, last, roll]);

  const end = rounds[rounds.length - 1]!;
  const first = players[end.indexOf(Math.max(...end))]!;
  const line = !still ? (round ? 'Gleichstand – noch einmal!' : 'Der höchste Wurf beginnt') : !last ? 'Gleichstand!' : first.id === myId ? 'Du beginnst!' : `${first.name} beginnt!`;
  return (
    <motion.div className="absolute inset-0 z-[56] grid place-items-center text-center [background:radial-gradient(circle_at_50%_48%,rgba(8,11,14,0.86),rgba(8,11,14,0.55)_70%,rgba(8,11,14,0.4))]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
      <div>
        <h2 className="m-0 [font:900_40px/1_Georgia,serif] [letter-spacing:0.06em] [color:#eceef0] [text-shadow:0_3px_0_#000]">Wer beginnt?</h2>
        <motion.p key={line} role="status" className="m-[12px_0_26px] [font:700_18px/1.2_Georgia,serif] [color:#c9c3b2] data-[won]:[color:#ffe29a]" data-won={(still && last) || undefined} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          {line}
        </motion.p>
        <ol className="m-0 flex justify-center gap-[18px] p-0 list-none">
          {players.map((p, i) => {
            /** the last throw of whoever is out of the race stays there */
            const at = rounds.slice(0, round + 1).reduce((r, faces, k) => (faces[i] ? k : r), 0);
            const out = still ? roll[i] !== best : !roll[i];
            const won = still && last && p.id === first.id;
            return (
              <li key={p.id} className="grid w-[142px] justify-items-center gap-[26px] [transition:transform_500ms_cubic-bezier(0.23,1,0.32,1),opacity_400ms_ease]" style={{ opacity: out ? 0.42 : 1, transform: won ? 'translateY(-10px)' : 'none' }}>
                <div className={`grid w-full justify-items-center gap-[8px] rounded-[14px] p-[14px_8px_12px] [transition:border-color_300ms] ${PANEL}`} style={won ? { borderColor: '#ffe29a' } : undefined}>
                  <Shield house={p.house} size="w-[54px]" />
                  <b className="max-w-full truncate [font:800_15px/1.2_system-ui,sans-serif]">{p.id === myId ? 'Du' : p.name}</b>
                </div>
                <StartDie player={p.id} value={rounds[at]![i]!} round={at} ms={THROW_MS} size={66} late={roll.slice(0, i).filter(Boolean).length * LATE_MS} />
              </li>
            );
          })}
        </ol>
      </div>
    </motion.div>
  );
}
