// Coins for a finished match: tells the database when a match starts and how it ended. Each game's
// end screen shows what it paid with <CoinLine />. Signed-in players only; everything else is silent.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { fbPlaces, hpPlaces, menschPlaces, orPlaces, pnPlaces, sgPlaces, stadtgold, type Place } from '@tabletop/shared';
import { coinsReport, coinsStart, useAccount } from '../net/account';
import type { useRoom } from '../net/useRoom';

/** others may confirm a moment later, which can raise the amount */
const ASK_AGAIN_MS = [0, 5000, 15000];

function placesOf(r: ReturnType<typeof useRoom>): Place[] | null {
  switch (r.room?.game) {
    case 'mensch':
      return r.state ? menschPlaces(r.state) : null;
    case 'stadtgold': {
      const g = r.sg?.game;
      return g ? sgPlaces(g, r.sg!.seats, (id) => stadtgold.netWorth(g, id)) : null;
    }
    case 'farbblitz':
      return r.fb?.game ? fbPlaces(r.fb.game, r.fb.seats) : null;
    case 'hoppel':
      return r.hp?.game ? hpPlaces(r.hp.game, r.hp.seats) : null;
    case 'orakel':
      return r.or?.game ? orPlaces(r.or.game, r.or.seats) : null;
    case 'pecunia':
      return r.pn?.game ? pnPlaces(r.pn.game, r.pn.seats) : null;
    default:
      return null;
  }
}

/** what the current match has paid me so far (0: nothing) */
let earned = 0;
const listeners = new Set<() => void>();
function setEarned(coins: number) {
  if (coins === earned) return;
  earned = coins;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Renders nothing: reports the match. */
export function MatchCoins({ room }: { room: ReturnType<typeof useRoom> }) {
  const account = useAccount();
  const signedIn = account.status === 'in';
  const match = room.room?.match;
  const me = room.playerId;
  const places = placesOf(room);
  const result = places?.some((p) => p[0] === me) ? JSON.stringify(places) : null;

  useEffect(() => {
    if (signedIn && match && me) void coinsStart(match, me);
  }, [signedIn, match, me]);

  useEffect(() => {
    if (!signedIn || !match || !result) return;
    let live = true;
    const timers = ASK_AGAIN_MS.map((ms) =>
      setTimeout(async () => {
        const coins = await coinsReport(match, JSON.parse(result) as Place[]);
        if (live && coins > 0) setEarned(coins);
      }, ms),
    );
    return () => {
      live = false;
      timers.forEach(clearTimeout);
      setEarned(0);
    };
  }, [signedIn, match, result]);

  return null;
}

/** One line inside an end screen, in that screen's own ink and type. */
export function CoinLine({ className = '' }: { className?: string }) {
  const coins = useSyncExternalStore(subscribe, () => earned);
  if (!coins) return null;
  return <Line coins={coins} className={className} />;
}

const HAIR = 'h-[1px] flex-1 opacity-30';

function Line({ coins, className }: { coins: number; className: string }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setValue(coins), 1300);
    return () => clearTimeout(t);
  }, [coins]);
  return (
    <motion.p
      role="status"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1, duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      className={`!m-0 flex w-full items-center justify-center gap-[10px] py-[8px] ${className}`}
    >
      <span aria-hidden className={`${HAIR} [background:linear-gradient(90deg,transparent,currentColor)]`} />
      <motion.svg aria-hidden viewBox="0 0 24 24" className="size-[22px] flex-none" initial={{ rotateY: -540 }} animate={{ rotateY: 0 }} transition={{ delay: 1.1, duration: 0.9, ease: [0.23, 1, 0.32, 1] }}>
        <circle cx="12" cy="12" r="11" fill="#e8b43a" stroke="#9a6a10" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="7.5" fill="none" stroke="#fbe29a" strokeWidth="1.2" />
        <path d="m12 7.2 1.4 3 3.2.4-2.4 2.2.6 3.2-2.8-1.6-2.8 1.6.6-3.2-2.4-2.2 3.2-.4Z" fill="#9a6a10" />
      </motion.svg>
      <span className="flex items-baseline gap-[5px] whitespace-nowrap">
        <NumberFlow value={value} prefix="+" locales="de-DE" className="text-[19px] font-[800] [font-variant-numeric:tabular-nums]" />
        <span className="text-[13px] font-[700] opacity-75">Münzen</span>
      </span>
      <span aria-hidden className={`${HAIR} [background:linear-gradient(90deg,currentColor,transparent)]`} />
    </motion.p>
  );
}
