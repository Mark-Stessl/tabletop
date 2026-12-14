import { motion } from 'motion/react';
import type { pecunia as P } from '@tabletop/shared';
import { CHISEL, COLORS, PRIMARY, LABEL, PANEL } from './marble';
const spots = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
export function Opening({ game, me, move }: { game: P.View; me: number; move: (key: string) => void }) {
  const { round, dice, winner, tiedAt } = game.opening!;
  const mine = game.current === me,
    done = winner !== undefined;
  const current = game.players[game.current].name;
  return (
    <section className="absolute inset-0 z-[11] grid place-items-center p-[16px] pointer-events-none" aria-label="Startwurf">
      <motion.div
        className={`grid w-[min(560px,100%)] justify-items-center gap-[12px] p-[22px] text-center pointer-events-auto ${PANEL}`}
        initial={{ opacity: 0, y: 30, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', duration: 0.6, bounce: 0.25 }}
      >
        <small className={LABEL}>{round === 1 ? 'Startwurf' : 'Stechen ' + (round - 1)}</small>
        <h2 className={`![margin:0] !text-[28px] ${CHISEL} [letter-spacing:0.06em]`}>
          {done ? (mine ? 'Du beginnst!' : current + ' beginnt!') : 'Wer beginnt?'}
        </h2>
        <p className="![margin:0] text-[13.5px] [color:#7a4a2c]">
          {done
            ? 'Höchster Wurf · ' + dice[game.current]
            : tiedAt
              ? 'Gleichstand bei ' + tiedAt + ' · Nur die Besten würfeln erneut.'
              : 'Jeder würfelt einmal. Der höchste Wurf beginnt.'}
        </p>
        <div className="flex flex-wrap justify-center gap-[10px]" key={round}>
          {dice.map((d, i) => (
            <div
              key={game.players[i]!.id}
              className="grid w-[74px] justify-items-center gap-[6px] rounded-[12px] p-[8px_4px] data-[current]:[background:#f0d6a4] data-[out]:opacity-40"
              data-current={(i === game.current && !done) || (done && i === winner) || undefined}
              data-out={d < 0 || undefined}
            >
              <motion.div
                key={d}
                className="grid size-[48px] grid-cols-3 grid-rows-3 place-items-center rounded-[10px] p-[6px] [background:linear-gradient(150deg,#fbeccb,#e6c38a)] [box-shadow:inset_0_0_0_1px_#c07a28,0_4px_0_#8c5a2a]"
                initial={d > 0 ? { rotate: -240, y: -34, scale: 0.6 } : false}
                animate={{ rotate: 0, y: 0, scale: 1 }}
                transition={{ type: 'spring', duration: 0.8, bounce: 0.45 }}
                role="img"
                aria-label={d > 0 ? d + ' Augen' : d === 0 ? 'Ausstehend' : 'Ausgeschieden'}
              >
                {d <= 0 ? (
                  <b className="col-span-3 row-span-3 text-[20px] [color:#9a4a1c]">{d === 0 ? '?' : '–'}</b>
                ) : (
                  spots[d]!.map((pos) => (
                    <i key={pos} className="size-[8px] rounded-full [background:#8c2a1b]" style={{ gridArea: 1 + Math.floor(pos / 3) + ' / ' + (1 + (pos % 3)) }} />
                  ))
                )}
              </motion.div>
              <b className="w-full truncate text-[12px]" style={{ color: COLORS[i] }}>
                {i === me ? 'Du' : game.players[i]!.name}
              </b>
            </div>
          ))}
        </div>
        <div role="status" className="text-[13.5px]">
          {mine && game.choices.length ? (
            <button className={PRIMARY} onClick={() => move(done ? 'begin' : 'roll')}>
              {done ? 'Zum Aufbau' : round > 1 ? 'Erneut würfeln' : 'Würfeln'}
            </button>
          ) : done ? (
            'Gleich geht es los …'
          ) : (
            current + ' ist am Wurf.'
          )}
        </div>
      </motion.div>
    </section>
  );
}
