// Auction card for everyone: who sells what, current high bid / bidder, quick bids, custom bid, pass.
// An owner auctions one of their properties; the others bid and the winner pays the seller.

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { play } from '../../audio/sound';
import { EASE_OUT } from '../common';
import { findLegal, type SgCtx } from './ctx';
import { TokenIcon } from './TokenIcon';
import { TALER, money, ownable, pcs, playerName, spaceColor, spaceName } from './sg';

/**  = ms until the bid clock runs out (null = no clock) */
export function AuctionPanel({ ctx, left = null }: { ctx: SgCtx; left?: number | null }) {
  const { game, board, lang, myId, legal, busy, act } = ctx;
  const a = game.auction!;
  const sp = ownable(board, a.space);
  const bidLegal = findLegal(legal, 'bid');
  const passLegal = findLegal(legal, 'passAuction');
  const min = a.currentBid + 1;
  const max = bidLegal?.maxAmount ?? 0;
  const [custom, setCustom] = useState('');
  const amIn = !!myId && a.participants.includes(myId);
  const iPassed = !!myId && a.passed.includes(myId);
  const iLead = a.highBidder === myId;
  const seller = a.seller ?? null;
  const iSell = !!myId && seller === myId;
  const me = ctx.me?.cash ?? max;

  // a new high bid makes a typed amount stale only if it's now too low (never while typing: "1" of "150")
  useEffect(() => {
    setCustom((c) => (c && Number(c) < min ? '' : c));
  }, [min]);

  const bid = (amount: number) => {
    if (!bidLegal || amount < min || amount > max) return;
    play('click');
    act({ type: 'bid', amount });
    setCustom('');
  };
  const customN = Math.floor(Number(custom));
  const customOk = custom !== '' && Number.isFinite(customN) && customN >= min && customN <= max;

  const who = (id: string) => game.players.find((p) => p.id === id);
  const face = (id: string, size: number) => <TokenIcon token={ctx.seats.find((s) => s.id === id)?.token ?? null} color={who(id)?.color ?? '#888'} size={size} />;
  const total = (game.settings.house.auctionSeconds || 15) * 1000;

  // two columns on a wide screen (what is being bid on | my bid), one on a phone; nothing may shrink
  return (
    <motion.section
      className="sg-auction glass !grid !gap-[12px] grid-cols-2 max-[720px]:!grid-cols-1 max-h-[calc(100dvh_-_210px)] overflow-y-auto overscroll-contain"
      aria-labelledby="sg-auction-title"
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.15 } }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
    >
      <header className="col-span-full flex items-center gap-[10px] rounded-[12px] bg-[rgba(9,14,28,0.55)] p-[8px_12px]" style={pcs(spaceColor(board, a.space))}>
        <span className="h-[34px] w-[10px] flex-none rounded-[5px] [background:var(--pc)]" aria-hidden />
        <div className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f7d98a]">Versteigerung</span>
          <h2 id="sg-auction-title" className="m-0 truncate text-[20px] font-bold [font-family:var(--font-display)]">
            <button type="button" className="cursor-pointer border-0 bg-transparent p-0 text-left underline decoration-[rgba(255,232,204,0.3)] underline-offset-[3px] [color:inherit] [font:inherit]" onClick={() => ctx.inspect(a.space)}>
              {spaceName(board, a.space, lang)}
            </button>
          </h2>
        </div>
        <span className="flex-none text-right text-[12px] leading-tight opacity-70">
          {seller ? (iSell ? 'von dir' : `von ${playerName(game, ctx.seats, seller)}`) : 'von der Bank'}
          {sp && <span className="block">Listenpreis {money(sp.price)}</span>}
        </span>
      </header>

      <div className="flex min-w-0 flex-col gap-[8px]">
        <div className="flex items-center gap-[10px]" aria-live="polite">
          <motion.span
            key={a.currentBid}
            className="inline-block flex-none text-[40px] font-extrabold leading-none text-[#f7d98a] [font-family:var(--font-display)]"
            initial={{ scale: a.currentBid ? 1.35 : 1 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 18 }}
          >
            <NumberFlow value={a.currentBid} locales="de-DE" suffix={` ${TALER}`} />
          </motion.span>
          <motion.span
            key={a.highBidder ?? 'none'}
            className={`inline-flex min-w-0 items-center gap-[6px] rounded-full py-[4px] pl-[6px] pr-[10px] text-[13px] font-bold ${iLead ? 'bg-[#e0ae3a] text-[#2a1c00]' : 'bg-[rgba(255,248,236,0.1)]'}`}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
          >
            {a.highBidder && face(a.highBidder, 22)}
            <span className="truncate">{a.highBidder ? (iLead ? 'Du führst' : playerName(game, ctx.seats, a.highBidder)) : 'Noch kein Gebot'}</span>
          </motion.span>
        </div>

        {left !== null && (
          <div className="relative flex h-[18px] flex-none items-center justify-center overflow-hidden rounded-full bg-[rgba(255,232,204,0.12)] text-[11px] font-bold tabular-nums" role="timer" aria-label={`Noch ${Math.ceil(left / 1000)} Sekunden zum Bieten`}>
            <i className={`absolute inset-y-0 left-0 transition-[width] duration-200 ease-linear ${left < 5000 ? 'bg-[#c8553d]' : 'bg-[#b8860b]'}`} style={{ width: `${Math.min(100, (left / total) * 100)}%` }} />
            <span className="relative [text-shadow:0_1px_2px_#000]">{Math.ceil(left / 1000)} s</span>
          </div>
        )}

        <ul className="m-0 flex list-none flex-wrap gap-[5px] p-0" aria-label="Bieter">
          {a.participants.map((id) => (
            <li key={id} className={`flex items-center gap-[5px] rounded-full border border-solid py-[2px] pl-[3px] pr-[8px] text-[12px] font-semibold ${a.highBidder === id ? 'border-[#f7d98a]' : 'border-[rgba(255,248,236,0.18)]'} ${a.passed.includes(id) ? 'line-through opacity-40' : ''}`}>
              {face(id, 18)}
              <span className="max-w-[90px] truncate">{who(id)?.name ?? '?'}</span>
            </li>
          ))}
        </ul>
      </div>

      {amIn && !iPassed ? (
        <div className="flex min-w-0 flex-col gap-[8px]">
          <div className="grid grid-cols-3 gap-[6px]">
            {[1, 10, 50].map((inc) => {
              const amount = a.currentBid + inc;
              return (
                <button
                  key={inc}
                  type="button"
                  className="btn btn--secondary min-w-0 tabular-nums [--btn-h:40px] max-[640px]:[--btn-h:46px]"
                  disabled={busy || !bidLegal || amount > max}
                  onClick={() => bid(amount)}
                  aria-label={`${money(amount)} bieten`}
                >
                  +{inc}
                </button>
              );
            })}
          </div>
          <form
            className="flex gap-[6px]"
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
              className="input sg-input min-w-0 flex-1 [--input-h:40px] !h-[42px]"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              placeholder={`ab ${min}`}
              value={custom}
              onChange={(e) => setCustom(e.target.value.replace(/\D/g, ''))}
            />
            <button type="submit" className="btn btn--primary sg-btn-gold flex-none [--btn-h:40px]" disabled={busy || !customOk}>
              Bieten
            </button>
          </form>
          <div className="flex items-center justify-between gap-[8px] text-[12px]">
            <span className="opacity-70">{custom && customN > max ? 'Mehr als du hast · ' : ''}Bargeld: {money(me)}</span>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={busy || !passLegal}
              onClick={() => {
                play('click');
                act({ type: 'passAuction' });
              }}
            >
              {iLead ? 'Aussteigen' : 'Passen'}
            </button>
          </div>
        </div>
      ) : (
        <p className="m-0 self-center text-[13px] opacity-70">
          {iSell ? 'Du verkaufst – das Höchstgebot geht an dich. Ohne Gebot behältst du es.' : amIn ? 'Du bist ausgestiegen.' : 'Du schaust zu.'}
        </p>
      )}
    </motion.section>
  );
}
