// Auction card for everyone: who sells what, current high bid / bidder, quick bids, custom bid, pass.
// An owner auctions one of their properties; the others bid and the winner pays the seller.

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { play } from '../../audio/sound';
import { EASE_OUT } from '../common';
import { findLegal, type SgCtx } from './ctx';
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

  // a new high bid makes a typed amount stale only if it's now too low
  useEffect(() => {
    if (custom && Number(custom) < min) setCustom('');
  }, [min, custom]);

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
      <header className="sg-auction__head" style={pcs(spaceColor(board, a.space))}>
        <span className="sg-auction__swatch" aria-hidden />
        <div className="sg-auction__title">
          <span className="eyebrow">Versteigerung</span>
          <h2 id="sg-auction-title">
            <button type="button" className="sg-linklike" onClick={() => ctx.inspect(a.space)}>
              {spaceName(board, a.space, lang)}
            </button>
          </h2>
          <span className="muted small">
            {seller ? (iSell ? 'Du bietest es an' : `${playerName(game, ctx.seats, seller)} bietet es an`) : 'Von der Bank'}
            {sp && ` · Listenpreis ${money(sp.price)}`}
          </span>
        </div>
      </header>

      <div className="sg-auction__bid" aria-live="polite">
        <span className="sg-auction__amount">
          <NumberFlow value={a.currentBid} locales="de-DE" suffix={` ${TALER}`} />
        </span>
        <span className="sg-auction__leader">
          {a.highBidder ? (iLead ? 'Du führst' : `Höchstgebot: ${playerName(game, ctx.seats, a.highBidder)}`) : 'Noch kein Gebot'}
        </span>
      </div>

      {left !== null && (
        <div className="sg-auction__clock" data-urgent={left < 5000 || undefined} role="timer" aria-label={`Noch ${Math.ceil(left / 1000)} Sekunden zum Bieten`}>
          <i style={{ width: `${Math.min(100, (left / ((ctx.game.settings.house.auctionSeconds || 15) * 1000)) * 100)}%` }} />
          <span>{Math.ceil(left / 1000)} s</span>
        </div>
      )}

      <ul className="sg-auction__people" aria-label="Bieter">
        {a.participants.map((id) => {
          const p = game.players.find((x) => x.id === id);
          const passed = a.passed.includes(id);
          return (
            <li key={id} style={pcs(p?.color ?? '#888')} data-passed={passed || undefined} data-lead={a.highBidder === id || undefined}>
              <i aria-hidden />
              <span className="truncate">{p?.name ?? '?'}</span>
              {passed && <span className="sg-auction__passed">raus</span>}
            </li>
          );
        })}
      </ul>

      {amIn && !iPassed ? (
        <div className="sg-auction__controls">
          <div className="sg-auction__quick">
            {[1, 10, 50].map((inc) => {
              const amount = a.currentBid + inc;
              return (
                <button
                  key={inc}
                  type="button"
                  className="btn btn--secondary sg-auction__qbtn"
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
            className="sg-auction__custom"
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
              className="input sg-input"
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
          <div className="sg-auction__foot">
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
        <p className="muted small sg-auction__note">
          {iSell ? 'Du verkaufst – das Höchstgebot geht an dich. Ohne Gebot behältst du es.' : amIn ? 'Du bist ausgestiegen.' : 'Du schaust zu.'}
        </p>
      )}
    </motion.section>
  );
}
