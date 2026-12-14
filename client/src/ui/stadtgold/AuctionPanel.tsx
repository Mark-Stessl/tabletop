// The auction as a little auction house over the board: the deed under a spotlight, every bidder holding
// a paddle that shoots up with their bid, coin buttons to outbid, the auctioneer's "Zum Ersten ..." for
// the clock, and a "Verkauft!" stamp at the end. No window: the pieces stand free on the dimmed table.

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { stadtgold } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { EASE_OUT } from '../common';
import { findLegal, type SgCtx } from './ctx';
import { TokenIcon } from './TokenIcon';
import { TALER, money, ownable, pcs, playerName, spaceColor, spaceName } from './sg';

type Auction = NonNullable<stadtgold.State['auction']>;
interface Result {
  auction: Auction;
  /** null = nobody bid */
  winner: string | null;
  price: number;
}

const SOLD_MS = 2600;

/** Shows the running auction, and for a moment afterwards who got it.  = ms on the bid clock. */
export function AuctionStage({ ctx, left = null }: { ctx: SgCtx; left?: number | null }) {
  const { game } = ctx;
  const running = game.phase === 'auction' ? game.auction : null;
  const last = useRef<Auction | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  if (running) last.current = running;

  useEffect(() => {
    if (running) {
      setResult(null);
      return;
    }
    const a = last.current;
    if (!a) return;
    last.current = null;
    const end = [...game.history].reverse().find((e) => e.event.type === 'auctionWon' || e.event.type === 'auctionNoSale')?.event;
    if (!end) return;
    const won = end.type === 'auctionWon' ? end : null;
    setResult({ auction: a, winner: won?.player ?? null, price: won?.price ?? 0 });
    if (won) play('sgSold');
  }, [running === null]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => setResult(null), SOLD_MS);
    return () => clearTimeout(t);
  }, [result]);

  const auction = running ?? result?.auction ?? null;
  return (
    <AnimatePresence>
      {auction && (
        <motion.div
          key={`auction-${auction.space}`}
          className="pointer-events-auto absolute inset-x-0 bottom-0 top-[calc(var(--safe-t)_+_56px)] z-[40] flex overflow-y-auto p-[12px] [background:radial-gradient(ellipse_60%_75%_at_50%_38%,_rgba(122,30,42,0.95),_rgba(48,10,22,0.96)_55%,_rgba(14,6,12,0.93))]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
          onClick={() => !running && setResult(null)}
        >
          <Stage ctx={ctx} a={auction} left={running ? left : null} result={running ? null : result} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** what the auctioneer calls, by the time left on the clock */
function call(left: number | null): { text: string; strikes: number } {
  if (left === null || left > 8000) return { text: 'Wer bietet mehr?', strikes: 0 };
  if (left > 5000) return { text: 'Zum Ersten …', strikes: 1 };
  if (left > 2500) return { text: 'Zum Zweiten …', strikes: 2 };
  return { text: 'Letzter Ruf!', strikes: 3 };
}

const WOOD = '[background:linear-gradient(90deg,#6d4522,#c28a4e_45%,#7a4f27)]';

function Stage({ ctx, a, left, result }: { ctx: SgCtx; a: Auction; left: number | null; result: Result | null }) {
  const { game, board, lang, myId, legal, busy, act } = ctx;
  const sp = ownable(board, a.space);
  const bidLegal = findLegal(legal, 'bid');
  const passLegal = findLegal(legal, 'passAuction');
  const high = result ? result.price : a.currentBid;
  const leader = result ? result.winner : a.highBidder;
  const min = a.currentBid + 1;
  const max = bidLegal?.maxAmount ?? 0;
  const [custom, setCustom] = useState('');
  const amIn = !!myId && a.participants.includes(myId);
  const iPassed = !!myId && a.passed.includes(myId);
  const iLead = leader === myId;
  const seller = a.seller ?? null;
  const iSell = !!myId && seller === myId;
  const cash = ctx.me?.cash ?? max;

  // the bids of this auction, from the history
  const from = game.history.map((e) => e.event.type).lastIndexOf('auctionStarted');
  const bids = game.history.slice(from + 1).flatMap((e) => (e.event.type === 'auctionBid' ? [e.event] : []));
  const lastBid = (id: string) => [...bids].reverse().find((b) => b.player === id)?.amount;

  useEffect(() => {
    play('sgAuction');
  }, []);
  const heard = useRef(a.currentBid);
  useEffect(() => {
    if (a.currentBid > heard.current) play('sgBid');
    heard.current = a.currentBid;
  }, [a.currentBid]);

  // a new high bid makes a typed amount stale only if it's now too low (never while typing: "1" of "150")
  useEffect(() => {
    setCustom((c) => (c && Number(c) < min ? '' : c));
  }, [min]);

  const bid = (amount: number) => {
    if (!bidLegal || amount < min || amount > max) return;
    act({ type: 'bid', amount });
    setCustom('');
  };
  const customN = Math.floor(Number(custom));
  const customOk = custom !== '' && Number.isFinite(customN) && customN >= min && customN <= max;

  const who = (id: string) => game.players.find((p) => p.id === id);
  const nameOf = (id: string) => (id === myId ? 'Du' : playerName(game, ctx.seats, id));
  const face = (id: string, size: number) => <TokenIcon token={ctx.seats.find((s) => s.id === id)?.token ?? null} color={who(id)?.color ?? '#888'} size={size} />;
  const { text: shout, strikes } = call(left);
  // a full table: smaller paddles and price, so eight fit in one row (two on a phone)
  const crowd = a.participants.length > 4;

  return (
    <motion.section
      className="relative m-auto flex w-full max-w-[1040px] flex-col items-center gap-[clamp(8px,2.2vh,22px)] text-[#fff6e0]"
      aria-labelledby="sg-auction-title"
      initial={{ y: 30, scale: 0.94 }}
      animate={{ y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 240, damping: 20 }}
    >
      {/* the lot and the price */}
      <header className="flex flex-wrap items-center justify-center gap-x-[clamp(18px,5vw,54px)] gap-y-[8px]">
        <motion.div
          className="w-[clamp(160px,27vh,300px)] max-[640px]:w-[190px] flex-none overflow-hidden rounded-[14px] bg-[#fff6e0] text-center text-[#2b1810] shadow-[0_18px_34px_-10px_rgba(0,0,0,0.75)]"
          style={pcs(spaceColor(board, a.space))}
          initial={{ rotate: -18, y: -60, opacity: 0 }}
          animate={{ rotate: -4, y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 13, delay: 0.1 }}
        >
          <div className="px-[8px] py-[clamp(8px,1.8vh,16px)] max-[640px]:py-[6px] [background:var(--pc)]">
            <h2 id="sg-auction-title" className="m-0 text-[clamp(17px,2.8vh,30px)] font-extrabold leading-tight text-white [font-family:var(--font-display)] [text-shadow:0_2px_3px_rgba(0,0,0,0.45)]">
              {spaceName(board, a.space, lang)}
            </h2>
          </div>
          <div className="flex flex-col gap-[2px] p-[8px_14px_10px] text-[clamp(13px,1.7vh,18px)] font-semibold max-[640px]:p-[5px_12px_6px] max-[640px]:text-[12px]">
            {sp && (
              <span className="flex justify-between">
                <span className="opacity-60">Listenpreis</span>
                <b>{money(sp.price)}</b>
              </span>
            )}
            {sp?.kind === 'property' && (
              <>
                <span className="flex justify-between max-[640px]:hidden">
                  <span className="opacity-60">Miete</span>
                  <b>{money(sp.rent[0]!)}</b>
                </span>
                <span className="flex justify-between max-[640px]:hidden">
                  <span className="opacity-60">mit Hotel</span>
                  <b>{money(sp.rent[sp.rent.length - 1]!)}</b>
                </span>
              </>
            )}
            <span className="mt-[4px] border-0 border-t border-dashed border-[rgba(43,24,16,0.25)] pt-[4px] text-[11px] uppercase tracking-[0.12em] opacity-60">
              {seller ? (iSell ? 'Du verkaufst' : `von ${playerName(game, ctx.seats, seller)}`) : 'von der Bank'}
            </span>
          </div>
        </motion.div>

        <div className="flex min-w-[220px] flex-col items-center" aria-live="assertive">
          <span className="text-[clamp(18px,3vh,26px)] italic text-[#ffd9a0] [font-family:var(--font-display)]">
            {result ? '' : high ? (iLead ? 'Dein Gebot!' : `${playerName(game, ctx.seats, leader!)} bietet`) : 'Wer fängt an?'}
          </span>
          <motion.span
            key={high}
            className={`${crowd ? 'text-[clamp(56px,10vh,124px)]' : 'text-[clamp(60px,15vh,180px)]'} ${crowd ? 'max-[640px]:text-[52px]' : 'max-[640px]:text-[64px]'} font-extrabold leading-none [font-family:var(--font-display)] [text-shadow:0_5px_0_rgba(0,0,0,0.35)]`}
            initial={{ scale: high ? 1.6 : 1, rotate: high ? -7 : 0 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 14 }}
          >
            <NumberFlow value={high} locales="de-DE" suffix={` ${TALER}`} />
          </motion.span>
          {!result && (
            <div className="mt-[6px] flex items-center gap-[10px]" role="timer" aria-label={left !== null ? `Noch ${Math.ceil(left / 1000)} Sekunden` : undefined}>
              {left !== null &&
                [1, 2, 3].map((n) => (
                  <motion.i
                    key={n}
                    className={`block size-[12px] rounded-full ${n <= strikes ? 'bg-[#ff7b5c] shadow-[0_0_12px_#ff7b5c]' : 'bg-[rgba(255,246,224,0.22)]'}`}
                    animate={{ scale: n === strikes ? [1, 1.6, 1] : 1 }}
                    transition={{ duration: 0.45 }}
                    aria-hidden
                  />
                ))}
              <motion.b
                key={shout}
                className={`min-w-[170px] text-[clamp(17px,2.8vh,24px)] [font-family:var(--font-display)] ${strikes ? 'text-[#ff9d82]' : 'text-[#fff6e0]'}`}
                initial={{ opacity: 0, scale: 1.4 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                {shout}
              </motion.b>
            </div>
          )}
        </div>
      </header>

      {/* the room: one paddle per bidder, the leader's held highest */}
      <ul className={`m-0 flex w-full list-none flex-wrap items-end justify-center p-0 pt-[26px] max-[640px]:pt-[18px] ${crowd ? 'gap-x-[clamp(6px,1.2vw,22px)] gap-y-[20px]' : 'gap-[clamp(10px,3vw,30px)]'}`} aria-label="Bieter">
        {a.participants.map((id, i) => {
          const lead = leader === id;
          const out = !result && a.passed.includes(id);
          const amount = lastBid(id);
          const color = who(id)?.color ?? '#888';
          const tilt = i % 2 ? 6 : -6;
          return (
            <motion.li key={id} layout className="flex flex-col items-center" animate={{ y: lead ? -22 : out ? 16 : 0, opacity: out ? 0.4 : 1, filter: out ? 'grayscale(1)' : 'grayscale(0)' }} transition={{ type: 'spring', stiffness: 320, damping: 18 }}>
              <motion.div
                key={amount ?? 'none'}
                className="flex origin-bottom flex-col items-center"
                initial={amount === undefined ? false : { rotate: tilt * -5, y: 46 }}
                animate={{ rotate: out ? tilt * (crowd ? 2 : 4) : lead ? tilt : tilt / 2, y: 0, scale: lead ? 1.12 : 1 }}
                transition={{ type: 'spring', stiffness: 430, damping: 13 }}
              >
                <div
                  className={`relative grid aspect-square ${crowd ? 'w-[clamp(64px,min(10vh,8.4vw),104px)] border-[5px] max-[640px]:w-[60px]' : 'w-[clamp(78px,15vh,170px)] border-[7px] max-[640px]:w-[82px]'} place-items-center rounded-full border-solid bg-[#fff6e0] text-[#2b1810] ${lead ? 'shadow-[0_0_34px_rgba(255,214,120,0.85)]' : 'shadow-[0_10px_18px_-6px_rgba(0,0,0,0.6)]'}`}
                  style={{ borderColor: color }}
                >
                  {amount === undefined ? (
                    face(id, crowd ? 36 : 46)
                  ) : (
                    <>
                      <b className={`${crowd ? 'text-[clamp(17px,2.6vh,28px)]' : 'text-[clamp(20px,4vh,46px)]'} font-extrabold tabular-nums leading-none [font-family:var(--font-display)]`}>{money(amount)}</b>
                      <span className="absolute -right-[12px] -top-[10px]">{face(id, crowd ? 26 : 34)}</span>
                    </>
                  )}
                </div>
                <i className={`-mt-[2px] block rounded-b-[8px] ${crowd ? 'h-[clamp(18px,3.4vh,36px)] w-[12px] max-[640px]:hidden' : 'h-[clamp(26px,5.5vh,66px)] w-[clamp(14px,1.8vh,20px)] max-[640px]:h-[18px]'} ${WOOD}`} aria-hidden />
              </motion.div>
              <span className="mt-[6px] max-w-[104px] max-[640px]:max-w-[72px] truncate text-[15px] font-bold">{nameOf(id)}</span>
              <span className={`text-[12px] tabular-nums opacity-60 ${crowd ? 'max-[640px]:hidden' : ''}`}>{out ? 'raus' : money(who(id)?.cash ?? 0)}</span>
            </motion.li>
          );
        })}
      </ul>

      {result ? null : amIn && !iPassed ? (
        <div className="flex flex-col items-center gap-[clamp(8px,1.6vh,14px)]">
          <div className="flex items-start justify-center gap-[clamp(14px,3vw,28px)]">
            {[1, 10, 50].map((inc) => {
              const amount = a.currentBid + inc;
              return (
                <button
                  key={inc}
                  type="button"
                  className="group flex cursor-pointer flex-col items-center gap-[6px] border-0 bg-transparent p-0 text-[#fff6e0] disabled:cursor-default disabled:opacity-35"
                  disabled={busy || !bidLegal || amount > max || iLead}
                  onClick={() => bid(amount)}
                  aria-label={`${money(amount)} bieten`}
                >
                  <span className="grid size-[clamp(58px,9.5vh,112px)] max-[640px]:size-[68px] place-items-center rounded-full p-[6px] shadow-[0_6px_0_#7a4f0a,0_14px_20px_-8px_rgba(0,0,0,0.7)] transition-[transform,box-shadow] duration-150 [background:repeating-conic-gradient(#ffe9a6_0_6deg,#d79a22_6deg_12deg)] group-hover:-translate-y-[4px] group-hover:rotate-6 group-active:translate-y-[5px] group-active:shadow-[0_1px_0_#7a4f0a] group-disabled:translate-y-0 group-disabled:rotate-0 motion-reduce:transform-none">
                    <b className="grid size-full place-items-center rounded-full text-[clamp(20px,3.6vh,40px)] text-[#5a3600] [background:radial-gradient(circle_at_35%_28%,#fff3c4,#f0bd45_65%,#d79a22)] [font-family:var(--font-display)]">
                      +{inc}
                    </b>
                  </span>
                  <span className="text-[clamp(13px,1.7vh,18px)] font-bold tabular-nums">{money(amount)}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-[14px]">
            <form
              className="flex items-center rounded-full bg-[rgba(255,246,224,0.12)] p-[4px] focus-within:bg-[rgba(255,246,224,0.2)]"
              onSubmit={(e) => {
                e.preventDefault();
                if (customOk) bid(customN);
              }}
            >
              <label className="sr-only" htmlFor="sg-bid">
                Eigenes Gebot in Taler
              </label>
              <input
                id="sg-bid"
                className="w-[150px] border-0 bg-transparent px-[14px] text-[15px] font-bold text-[#fff6e0] outline-none placeholder:font-medium placeholder:text-[rgba(255,246,224,0.55)]"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                placeholder="Eigener Betrag"
                value={custom}
                onChange={(e) => setCustom(e.target.value.replace(/\D/g, ''))}
              />
              <button type="submit" className="cursor-pointer rounded-full border-0 bg-[#fff6e0] px-[18px] py-[8px] text-[14px] font-extrabold text-[#5a1420] transition-[transform,opacity] active:scale-95 disabled:cursor-default disabled:opacity-40" disabled={busy || !customOk || iLead}>
                Bieten
              </button>
            </form>
            <button
              type="button"
              className="cursor-pointer border-0 bg-transparent p-[8px] text-[15px] font-bold text-[#fff6e0] underline decoration-[rgba(255,246,224,0.45)] underline-offset-[5px] hover:decoration-[#fff6e0] disabled:opacity-35"
              disabled={busy || !passLegal}
              onClick={() => {
                play('click');
                act({ type: 'passAuction' });
              }}
            >
              {iLead ? 'Aussteigen' : 'Ich passe'}
            </button>
          </div>
          <span className="text-[12px] opacity-60">
            {custom && customN > max ? 'Mehr als du hast · ' : ''}Du hast {money(cash)}
          </span>
        </div>
      ) : (
        <p className="m-0 text-center text-[16px] italic opacity-75 [font-family:var(--font-display)]">
          {iSell ? 'Das Höchstgebot geht an dich. Ohne Gebot behältst du das Grundstück.' : amIn ? 'Du bist raus und schaust zu.' : 'Du schaust zu.'}
        </p>
      )}

      {result && (
        <motion.div className="pointer-events-none absolute inset-0 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} aria-live="assertive">
          <motion.div
            className="flex flex-col items-center rounded-[18px] border-[7px] border-double border-[#b3261e] bg-[#fff6e0] px-[36px] py-[16px] text-center text-[#b3261e] shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
            initial={{ scale: 3, rotate: -28 }}
            animate={{ scale: 1, rotate: -9 }}
            transition={{ type: 'spring', stiffness: 420, damping: 21 }}
          >
            <strong className="text-[clamp(40px,10vh,78px)] font-extrabold uppercase leading-none tracking-[0.04em] [font-family:var(--font-display)]">{result.winner ? 'Verkauft!' : 'Kein Gebot'}</strong>
            <span className="mt-[8px] flex items-center gap-[8px] text-[18px] font-bold text-[#2b1810]">
              {result.winner ? (
                <>
                  {face(result.winner, 30)} {result.winner === myId ? 'an dich' : `an ${playerName(game, ctx.seats, result.winner)}`} · {money(result.price)}
                </>
              ) : (
                `${spaceName(board, a.space, lang)} bleibt ${seller ? (iSell ? 'bei dir' : `bei ${playerName(game, ctx.seats, seller)}`) : 'bei der Bank'}`
              )}
            </span>
          </motion.div>
        </motion.div>
      )}
    </motion.section>
  );
}
