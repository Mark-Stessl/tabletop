// The end of a round, on the castle wall: the winners stand highest, and whoever brought the ruin down is left
// in a dark niche under a torch that has gone out.

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { dhPlaces, drachenhort } from '@tabletop/shared';
import type { Look } from '../profile/SeatFace';
import { useEarned } from '../MatchCoins';
import { seatOf } from './DhIcons';
import { At, DhStage, Heading, Niche, Shield, Torch } from './DhWall';

export function DhWin({ g, myId, looks, isHost, onAgain, onLeave }: { g: drachenhort.View; myId: string | null; looks: Record<string, Look> | undefined; isHost: boolean; onAgain: () => void; onLeave: () => void }) {
  const places = new Map((dhPlaces(g, g.players) ?? []).map(([id, place]) => [id, place]));
  const ranked = g.players.map((p, i) => ({ p, place: places.get(p.id) ?? 1, loot: g.points[i]!, pulls: g.pulls[i]! })).sort((a, b) => a.place - b.place);
  const loser = g.players.find((p) => p.id === g.loser);
  const winners = g.players.filter((p) => g.winners.includes(p.id));
  const title = myId && g.winners.includes(myId) ? 'Du hast gewonnen' : myId && g.loser === myId ? 'Eingestürzt' : winners.length > 1 ? 'Gewonnen' : `${winners[0]?.name ?? '?'} gewinnt`;
  const blame = 'die Ruine umgeworfen';
  const sub = loser ? `${loser.name} hat ${blame}.` : g.mode === 'schatz' ? 'Die meiste Beute nach drei Nächten.' : 'Es gibt nichts mehr zu ziehen.';
  const n = ranked.length;
  // the winner in the middle, then one to the left, one to the right, and so on
  const order = ranked.reduce<typeof ranked>((row, x, i) => (i === 0 ? [x] : i % 2 === 1 ? [x, ...row] : [...row, x]), []);
  const gap = n <= 3 ? 320 : 228;
  const at = (i: number) => 800 + (i - (n - 1) / 2) * gap;
  const mine = order.findIndex((r) => r.p.id === myId);

  return (
    <motion.div className="absolute inset-0 z-[60]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
      <DhStage>
        <At x={800} y={56}>
          <Heading title={title} sub={sub} />
        </At>
        {order.map((r, i) => {
          const x = at(i);
          const out = r.p.id === g.loser;
          const win = g.winners.includes(r.p.id);
          // one winner gets the big niche; when several share it they are all gold, but none crowds the others
          const big = win && (winners.length === 1 || n <= 3);
          const w = big ? 172 : 128;
          const h = big ? 290 : 212;
          // everyone stands a step higher than the next one down; ties stand equally high
          const sill = out ? 690 : 690 - Math.max(0, n - 1 - r.place) * (n <= 3 ? 56 : 24);
          const top = sill - h - 24;
          return (
            <div key={r.p.id} className="dhw__rise" style={{ animationDelay: `${0.15 + (n - r.place) * 0.13}s` }}>
              <Niche x={x} top={top} w={w} h={h} state={out ? 'dark' : win ? 'gold' : 'lit'} />
              <Torch x={x} y={top - 52} lit={!out} smoke={out} />
              <Shield seat={seatOf(r.p.color)} look={looks?.[r.p.id]} x={x} y={sill - w * 0.92} size={w * 0.84} fallen={out} />
              {win && (
                <svg className="absolute" style={{ left: x - 30, top: sill - w * 0.92 - 40, width: 60, height: 40, filter: 'drop-shadow(0 4px 4px #000a)' }} viewBox="0 0 30 20" aria-hidden>
                  <path d="M3 18L1 4l8 6 6-9 6 9 8-6-2 14Z" fill="#e8bd58" stroke="#5a3a06" strokeWidth="1.2" strokeLinejoin="round" />
                </svg>
              )}
              <At x={x} y={sill + 36}>
                <div className="dhw__name">{r.p.name}</div>
                <div className="dhw__pts">
                  {g.mode === 'schatz' ? (
                    <>
                      <span className="dhw__coin" aria-hidden />
                      {r.loot}
                    </>
                  ) : (
                    `${r.pulls} ${r.pulls === 1 ? 'Teil' : 'Teile'}`
                  )}
                </div>
                <div className="dhw__tag">{out ? `hat ${blame}` : `${r.place}. Platz`}</div>
              </At>
            </div>
          );
        })}
        <Earned x={mine < 0 ? 800 : at(mine)} />
        <At x={800} y={890}>
          <div className="dhw__buttons">
            <button className="dhw__b dhw__b--quiet" onClick={onLeave}>
              Zurück
            </button>
            {isHost ? (
              <button className="dhw__b" onClick={onAgain}>
                Nochmal
              </button>
            ) : (
              <span className="dhw__wait">Warten auf den Host …</span>
            )}
          </div>
        </At>
      </DhStage>
    </motion.div>
  );
}

/** what the match paid me: sparks rise around my shield, the number counts up in one quiet line */
function Earned({ x }: { x: number }) {
  const coins = useEarned();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!coins) return;
    const t = setTimeout(() => setShown(coins), 1300);
    return () => clearTimeout(t);
  }, [coins]);
  if (!coins) return null;
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} className="dhw__spark" style={{ left: x - 62 + ((i * 47) % 128), top: 560 + ((i * 31) % 70), animationDelay: `${i * 0.29}s` }} aria-hidden />
      ))}
      <At x={800} y={838}>
        <p className="dhw__earned" role="status">
          <b>
            <NumberFlow value={shown} prefix="+" locales="de-DE" />
          </b>{' '}
          <span>Münzen für dich</span>
        </p>
      </At>
    </>
  );
}
