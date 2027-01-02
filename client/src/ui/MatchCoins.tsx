// Coins for a finished match: tells the database when a match starts and how it ended. Each game's
// end screen shows what it paid with <CoinLine />. Signed-in players only; everything else is silent.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { crOutPlaces, crPlaces, sePlaces, ecPlaces, zwPlaces, wkPlaces, fbOutPlaces, fbPlaces, hpOutPlaces, hpPlaces, menschOutPlaces, menschPlaces, orPlaces, dbPlaces, dhPlaces, krOutPlaces, krPlaces, sgOutPlaces, sgPlaces, stadtgold, type Place } from '@tabletop/shared';
import { coinsOut, coinsReport, coinsStart, useAccount } from '../net/account';
import { Coin } from './Coin';
import { crToast } from './crocodoc/crToast';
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
    case 'eialarm':
    case 'crocodoc':
      return r.cr?.game ? crPlaces(r.cr.game, r.cr.seats) : null;
    case 'seeschlacht':
      return r.se?.game ? sePlaces(r.se.game, r.se.seats) : null;
    case 'eichhoernchen':
      return r.ec?.game ? ecPlaces(r.ec.game, r.ec.seats) : null;
    case 'zinnenwacht':
      return r.zw?.game ? zwPlaces(r.zw.game, r.zw.seats) : null;
    case 'drachenhort':
      return r.dh?.game ? dhPlaces(r.dh.game, r.dh.seats) : null;
    case 'orakel':
      return r.or?.game ? orPlaces(r.or.game, r.or.seats) : null;
    case 'krone':
      return r.kr?.game ? krPlaces(r.kr.game, r.kr.seats) : null;
    case 'wolkenkurbel':
      return r.wk?.game ? wkPlaces(r.wk.game, r.wk.seats) : null;
    case 'donnerbalken':
      return r.db?.game ? dbPlaces(r.db.game, r.db.seats) : null;
    default:
      return null;
  }
}

/**
 * My place when I am finished but the match goes on (bankrupt, home, last card played, knocked out): it is
 * final, so I am paid at once and may leave. Every game where that can happen belongs in here.
 */
function earlyPlacesOf(r: ReturnType<typeof useRoom>, me: string | null | undefined): Place[] | null {
  if (!me) return null;
  switch (r.room?.game) {
    case 'mensch':
      return r.state ? menschOutPlaces(r.state, me) : null;
    case 'stadtgold':
      return r.sg?.game ? sgOutPlaces(r.sg.game, r.sg.seats, me) : null;
    case 'farbblitz':
      return r.fb?.game ? fbOutPlaces(r.fb.game, r.fb.seats, me) : null;
    case 'hoppel':
      return r.hp?.game ? hpOutPlaces(r.hp.game, r.hp.seats, me) : null;
    case 'eialarm':
    case 'crocodoc':
      return r.cr?.game ? crOutPlaces(r.cr.game, r.cr.seats, me) : null;
    case 'krone':
      return r.kr?.game ? krOutPlaces(r.kr.game, r.kr.seats, me) : null;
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
  const game = room.room?.game;
  const places = placesOf(room);
  const result = places?.some((p) => p[0] === me) ? JSON.stringify(places) : null;

  useEffect(() => {
    if (signedIn && match && me) void coinsStart(match, me, room.room?.game);
  }, [signedIn, match, me, room.room?.game]);

  // finished while the others play on: paid at once, no need to stay until the end
  const outPlaces = earlyPlacesOf(room, me);
  const out = useRef('');
  if (outPlaces) out.current = JSON.stringify(outPlaces);
  const isOut = !!outPlaces;

  useEffect(() => {
    if (!signedIn || !match || !isOut) return;
    const timers = [0, 5000].map((ms) =>
      setTimeout(async () => {
        const coins = await coinsOut(match, JSON.parse(out.current) as Place[]);
        if (coins <= 0) return;
        setEarned(coins);
        if (game === 'crocodoc') crToast(`Du bist fertig – ${coins} Münzen für dich`);
        else toast.success(`Du bist fertig – ${coins} Münzen für dich`, { id: 'coins-out' });
      }, ms),
    );
    return () => timers.forEach(clearTimeout);
  }, [signedIn, match, isOut, game]);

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

/** what the current match paid me, for an end screen that draws itself */
export const useEarned = () => useSyncExternalStore(subscribe, () => earned);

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
      <motion.span aria-hidden className="flex" initial={{ rotateY: -540 }} animate={{ rotateY: 0 }} transition={{ delay: 1.1, duration: 0.9, ease: [0.23, 1, 0.32, 1] }}>
        <Coin className="size-[24px]" />
      </motion.span>
      <span className="flex items-baseline gap-[5px] whitespace-nowrap">
        <NumberFlow value={value} prefix="+" locales="de-DE" className="text-[19px] font-[800] [font-variant-numeric:tabular-nums]" />
        <span className="text-[13px] font-[700] opacity-75">Münzen</span>
      </span>
      <span aria-hidden className={`${HAIR} [background:linear-gradient(90deg,currentColor,transparent)]`} />
    </motion.p>
  );
}
