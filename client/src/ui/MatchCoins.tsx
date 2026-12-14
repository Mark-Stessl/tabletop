// Coins for a finished match: tells the database when a match starts and how it ended, then counts
// up what it paid. Signed-in players only; everything else is silent.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { fbPlaces, hpPlaces, menschPlaces, orPlaces, pnPlaces, sgPlaces, stadtgold, type Place } from '@tabletop/shared';
import { coinsReport, coinsStart, useAccount } from '../net/account';
import type { useRoom } from '../net/useRoom';

/** the last piece is still on its way when the result arrives */
const REVEAL_MS = 3500;
const SHOW_MS = 8000;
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

export function MatchCoins({ room }: { room: ReturnType<typeof useRoom> }) {
  const account = useAccount();
  const signedIn = account.status === 'in';
  const match = room.room?.match;
  const me = room.playerId;
  const places = placesOf(room);
  const result = places?.some((p) => p[0] === me) ? JSON.stringify(places) : null;
  const [paid, setPaid] = useState<{ match: string; coins: number } | null>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (signedIn && match && me) void coinsStart(match, me);
  }, [signedIn, match, me]);

  useEffect(() => {
    if (!signedIn || !match || !result) return;
    const timers = ASK_AGAIN_MS.map((ms) =>
      setTimeout(async () => {
        const coins = await coinsReport(match, JSON.parse(result) as Place[]);
        if (coins > 0) setPaid({ match, coins });
      }, ms),
    );
    return () => timers.forEach(clearTimeout);
  }, [signedIn, match, result]);

  // shown once the table has settled, gone again after a while or with the next match
  const current = paid && paid.match === match && result ? paid.coins : 0;
  useEffect(() => {
    if (!current) return setShown(0);
    const up = setTimeout(() => setShown(current), REVEAL_MS);
    const down = setTimeout(() => setShown(0), REVEAL_MS + SHOW_MS);
    return () => {
      clearTimeout(up);
      clearTimeout(down);
    };
  }, [current]);

  return <AnimatePresence>{shown > 0 && <Reward coins={shown} />}</AnimatePresence>;
}

function Reward({ coins }: { coins: number }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setValue(coins), 250);
    return () => clearTimeout(t);
  }, [coins]);
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: -18, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.96 }}
      transition={{ type: 'spring', duration: 0.5, bounce: 0.3 }}
      className="pointer-events-none fixed inset-x-0 top-[max(16px,7vh)] z-[1200] mx-auto flex w-fit items-center gap-[10px] rounded-full py-[8px] pr-[20px] pl-[10px] [border:2px_solid_#e0ae3a] [background:linear-gradient(180deg,#23345a,#131d36)] [color:#fff8ec] [box-shadow:0_16px_34px_-14px_rgba(0,0,0,0.8)]"
    >
      <span aria-hidden className="grid size-[34px] place-items-center rounded-full [border:2px_solid_#a8761c] [background:radial-gradient(circle_at_35%_30%,#ffe9a8,#e0ae3a_70%)] [color:#6b4708] [font:800_17px/1_Georgia,serif]">
        M
      </span>
      <NumberFlow value={value} prefix="+" className="[font:800_24px/1_Georgia,serif] [color:#f7d98a]" />
      <span className="[font:700_13px/1_var(--font-sans)] [letter-spacing:0.04em]">Münzen</span>
    </motion.div>
  );
}
