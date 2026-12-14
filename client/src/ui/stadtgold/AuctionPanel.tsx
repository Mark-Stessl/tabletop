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

  return (
    <motion.section
      className="sg-auction glass"
      aria-labelledby="sg-auction-title"
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.15 } }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
    >
      <header className="flex items-center gap-[12px]" style={pcs(spaceColor(board, a.space))}>
        <span className="w-[10px] [align-self:stretch] rounded-[6px] [background:var(--pc)]" aria-hidden />
        <div className="sg-auction__title flex flex-col min-w-[0]">
          <span className="eyebrow">Versteigerung</span>
          <h2 id="sg-auction-title">
            <button type="button" className="sg-linklike p-[0] [border:0] [background:none] [font:inherit] [color:inherit] text-left underline [text-decoration-color:rgba(255,_232,_204,_0.25)] [text-underline-offset:3px] cursor-pointer" onClick={() => ctx.inspect(a.space)}>
              {spaceName(board, a.space, lang)}
            </button>
          </h2>
          <span className="muted small">
            {seller ? (iSell ? 'Du bietest es an' : `${playerName(game, ctx.seats, seller)} bietet es an`) : 'Von der Bank'}
            {sp && ` · Listenpreis ${money(sp.price)}`}
          </span>
        </div>
      </header>

      <div className="flex items-baseline gap-[12px] flex-wrap" aria-live="polite">
        <motion.span
          key={a.currentBid}
          className="sg-auction__amount inline-block [font-family:var(--font-display)] text-[44px] font-[800] [line-height:1] [color:#f7d98a] max-[640px]:text-[30px]"
          initial={{ scale: a.currentBid ? 1.35 : 1 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 18 }}
        >
          <NumberFlow value={a.currentBid} locales="de-DE" suffix={` ${TALER}`} />
        </motion.span>
        <motion.span
          key={a.highBidder ?? 'none'}
          className="sg-auction__leader inline-flex items-center gap-[6px] p-[4px_10px_4px_6px] rounded-[999px] text-[13px] font-[700] [background:rgba(255,_248,_236,_0.08)] data-[mine]:[background:#e0ae3a] data-[mine]:[color:#2a1c00]"
          data-mine={iLead || undefined}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
        >
          {a.highBidder && <TokenIcon token={ctx.seats.find((s) => s.id === a.highBidder)?.token ?? null} color={game.players.find((p) => p.id === a.highBidder)?.color ?? '#888'} size={22} />}
          {a.highBidder ? (iLead ? 'Du führst' : playerName(game, ctx.seats, a.highBidder)) : 'Noch kein Gebot'}
        </motion.span>
      </div>

      {left !== null && (
        <div className="sg-auction__clock relative h-[20px] m-[6px_0] rounded-[999px] [background:rgba(255,_232,_204,_0.1)] overflow-hidden flex items-center justify-center text-[0.8rem] [font-variant-numeric:tabular-nums]" data-urgent={left < 5000 || undefined} role="timer" aria-label={`Noch ${Math.ceil(left / 1000)} Sekunden zum Bieten`}>
          <i style={{ width: `${Math.min(100, (left / ((ctx.game.settings.house.auctionSeconds || 15) * 1000)) * 100)}%` }} />
          <span>{Math.ceil(left / 1000)} s</span>
        </div>
      )}

      <ul className="sg-auction__people [list-style:none] m-[0] p-[0] flex flex-wrap gap-[6px]" aria-label="Bieter">
        {a.participants.map((id) => {
          const p = game.players.find((x) => x.id === id);
          const passed = a.passed.includes(id);
          return (
            <li key={id} style={pcs(p?.color ?? '#888')} data-passed={passed || undefined} data-lead={a.highBidder === id || undefined}>
              <i aria-hidden />
              <span className="truncate">{p?.name ?? '?'}</span>
              {passed && <span className="text-faint">raus</span>}
            </li>
          );
        })}
      </ul>

      {amIn && !iPassed ? (
        <div className="flex flex-col gap-[8px]">
          <div className="grid [grid-template-columns:repeat(3,_1fr)] gap-[8px]">
            {[1, 10, 50].map((inc) => {
              const amount = a.currentBid + inc;
              return (
                <button
                  key={inc}
                  type="button"
                  className="btn btn--secondary sg-auction__qbtn [--btn-h:44px] [font-variant-numeric:tabular-nums] max-[640px]:[--btn-h:46px]"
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
            className="sg-auction__custom flex gap-[8px]"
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
              className="input sg-input [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              inputMode="numeric"
              type="number"
              min={min}
              max={max}
              placeholder={`ab ${min}`}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
            <button type="submit" className="btn btn--primary sg-btn-gold" disabled={busy || !customOk}>
              Bieten
            </button>
          </form>
          <div className="sg-auction__foot flex items-center justify-between gap-[8px]">
            <span className="muted small">Dein Bargeld: {money(max)}</span>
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
        <p className="muted small m-[0]">
          {iSell ? 'Du verkaufst – das Höchstgebot geht an dich. Ohne Gebot behältst du es.' : amIn ? 'Du bist ausgestiegen.' : 'Du schaust zu.'}
        </p>
      )}
    </motion.section>
  );
}
