// Trading: the offer editor (new offer / counter offer) and the list of open offers with
// accept (optionally lifting received mortgages), decline, counter and withdraw.

import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { stadtgold } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { EASE_OUT, XIcon } from '../common';
import { findLegal, type SgCtx } from './ctx';
import { TokenIcon } from './TokenIcon';
import { groupHasBuildings, money, pcs, playerName, spaceColor, spaceName } from './sg';

type Side = stadtgold.TradeSide;
const EMPTY: Side = { cash: 0, spaces: [], jailCards: 0 };

export interface TradeDraft {
  to: string;
  give: Side;
  get: Side;
  /** counter offer to this trade id */
  counterOf?: number;
}

const isEmpty = (s: Side) => s.cash === 0 && s.jailCards === 0 && s.spaces.length === 0;

function interestOf(game: stadtgold.State, board: stadtgold.Board, i: number): number {
  const sp = board.spaces[i] as stadtgold.OwnableSpace;
  return Math.ceil((sp.mortgage * game.settings.official.mortgageInterestPercent) / 100);
}

export function tradingClosed(game: stadtgold.State): string | null {
  if (game.phase === 'auction') return 'Während einer Versteigerung wird nicht gehandelt.';
  if (game.phase === 'gameOver') return 'Das Spiel ist vorbei.';
  return null;
}

// ---------------------------------------------------------------------------------------------
// editor

export function TradeEditor({ ctx, initial, onClose }: { ctx: SgCtx; initial: TradeDraft | null; onClose: () => void }) {
  const { game, board, myId, busy, act, seats } = ctx;
  const others = game.players.filter((p) => p.id !== myId && !p.eliminated);
  const [to, setTo] = useState<string | null>(initial?.to ?? (others.length === 1 ? others[0]!.id : null));
  const [give, setGive] = useState<Side>(initial?.give ?? EMPTY);
  const [get, setGet] = useState<Side>(initial?.get ?? EMPTY);
  const me = ctx.me!;
  const them = to ? game.players.find((p) => p.id === to) ?? null : null;
  const counterOf = initial?.counterOf;

  const problems: string[] = [];
  const closed = tradingClosed(game);
  if (closed) problems.push(closed);
  if (give.cash > me.cash) problems.push(`Du hast nur ${money(me.cash)} Bargeld.`);
  if (them && get.cash > them.cash) problems.push(`${them.name} hat nur ${money(them.cash)} Bargeld.`);
  if ([...give.spaces, ...get.spaces].some((i) => groupHasBuildings(game, board, i)))
    problems.push('In einer Farbgruppe stehen Gebäude – erst verkaufen.');
  if (isEmpty(give) && isEmpty(get)) problems.push('Wähle aus, was getauscht werden soll.');
  const ok = !!them && problems.length === 0;

  const send = () => {
    if (!ok || !to) return;
    play('click');
    if (counterOf !== undefined) act({ type: 'counterTrade', tradeId: counterOf, give, get });
    else act({ type: 'proposeTrade', to, give, get });
    onClose();
  };

  return (
    <motion.div
      className="overlay sg-modal-wrap"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.2 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <motion.div
        className="panel sg-trade"
        role="dialog"
        aria-modal
        aria-labelledby="sg-trade-title"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.22, ease: EASE_OUT }}
      >
        <header className="sg-trade__head">
          <h2 id="sg-trade-title" className="sg-panel-title">
            {counterOf !== undefined ? 'Gegenangebot' : 'Handeln'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">
            <XIcon />
          </button>
        </header>

        {counterOf === undefined && (
          <div className="sg-trade__partners" role="radiogroup" aria-label="Mit wem handeln?">
            {others.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={to === p.id}
                className="sg-trade__partner"
                style={pcs(p.color)}
                onClick={() => {
                  if (to !== p.id) setGet(EMPTY);
                  setTo(p.id);
                }}
              >
                <TokenIcon token={seats.find((s) => s.id === p.id)?.token ?? null} color={p.color} size={26} />
                <span className="truncate">{p.name}</span>
              </button>
            ))}
            {others.length === 0 && <p className="muted small">Niemand zum Handeln da.</p>}
          </div>
        )}

        {them ? (
          <div className="sg-trade__cols">
            <SideEditor ctx={ctx} title="Du gibst" owner={me} side={give} onChange={setGive} />
            <SideEditor ctx={ctx} title={`Du bekommst von ${them.name}`} owner={them} side={get} onChange={setGet} />
          </div>
        ) : (
          <p className="muted sg-empty">Wähle zuerst, mit wem du handeln möchtest.</p>
        )}

        {them && problems.length > 0 && (
          <ul className="sg-trade__problems" aria-live="polite">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}

        <div className="sg-trade__foot">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="btn btn--primary sg-btn-gold" disabled={!ok || busy} onClick={send}>
            {counterOf !== undefined ? 'Gegenangebot senden' : 'Angebot senden'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function SideEditor({
  ctx,
  title,
  owner,
  side,
  onChange,
}: {
  ctx: SgCtx;
  title: string;
  owner: stadtgold.PlayerState;
  side: Side;
  onChange: (s: Side) => void;
}) {
  const { game, board, lang } = ctx;
  const owned = stadtgold.ownedSpaces(game, owner.id);
  const toggle = (i: number) =>
    onChange({ ...side, spaces: side.spaces.includes(i) ? side.spaces.filter((x) => x !== i) : [...side.spaces, i] });
  const idBase = `sg-side-${owner.id}`;

  return (
    <fieldset className="sg-side" style={pcs(owner.color)}>
      <legend className="sg-side__title">{title}</legend>
      <div className="sg-side__cash">
        <label htmlFor={`${idBase}-cash`}>Bargeld</label>
        <input
          id={`${idBase}-cash`}
          className="input sg-input"
          type="number"
          inputMode="numeric"
          min={0}
          max={owner.cash}
          step={10}
          value={side.cash || ''}
          placeholder="0"
          onChange={(e) => onChange({ ...side, cash: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
        />
        <span className="muted small">von {money(owner.cash)}</span>
      </div>
      {owner.getOutCards.length > 0 && (
        <div className="sg-side__cash">
          <label htmlFor={`${idBase}-jail`}>Freikarten</label>
          <input
            id={`${idBase}-jail`}
            className="input sg-input"
            type="number"
            min={0}
            max={owner.getOutCards.length}
            value={side.jailCards}
            onChange={(e) => onChange({ ...side, jailCards: Math.min(owner.getOutCards.length, Math.max(0, Math.floor(Number(e.target.value) || 0))) })}
          />
          <span className="muted small">von {owner.getOutCards.length}</span>
        </div>
      )}
      {owned.length === 0 ? (
        <p className="muted small">Keine Grundstücke.</p>
      ) : (
        <ul className="sg-side__list">
          {owned.map((i) => {
            const blocked = groupHasBuildings(game, board, i);
            const checked = side.spaces.includes(i);
            return (
              <li key={i}>
                <label className="sg-check" data-blocked={blocked || undefined} style={pcs(spaceColor(board, i))}>
                  <input type="checkbox" checked={checked} disabled={blocked && !checked} onChange={() => toggle(i)} />
                  <i aria-hidden />
                  <span className="truncate">{spaceName(board, i, lang)}</span>
                  {game.mortgaged[i] && <span className="sg-badge sg-badge--mortgage">Hyp.</span>}
                  {blocked && <span className="sg-check__why">Gebäude</span>}
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </fieldset>
  );
}

// ---------------------------------------------------------------------------------------------
// open offers

export function TradeList({ ctx, onNew, onCounter }: { ctx: SgCtx; onNew: () => void; onCounter: (d: TradeDraft) => void }) {
  const { game, myId } = ctx;
  const incoming = game.trades.filter((t) => t.to === myId);
  const outgoing = game.trades.filter((t) => t.from === myId);
  const others = game.trades.filter((t) => t.from !== myId && t.to !== myId);
  const closed = tradingClosed(game);
  const canTrade = !!ctx.me && !ctx.me.eliminated;

  return (
    <div className="sg-trades">
      {canTrade && (
        <button type="button" className="btn btn--primary sg-btn-gold sg-trades__new" disabled={!!closed} onClick={onNew}>
          Neues Angebot
        </button>
      )}
      {closed && canTrade && <p className="muted small">{closed}</p>}

      {incoming.length > 0 && <h3 className="sg-sub">An dich</h3>}
      {incoming.map((t) => (
        <TradeItem key={t.id} ctx={ctx} trade={t} mode="incoming" onCounter={onCounter} />
      ))}
      {outgoing.length > 0 && <h3 className="sg-sub">Deine Angebote</h3>}
      {outgoing.map((t) => (
        <TradeItem key={t.id} ctx={ctx} trade={t} mode="outgoing" onCounter={onCounter} />
      ))}
      {others.length > 0 && <h3 className="sg-sub">Zwischen anderen</h3>}
      {others.map((t) => (
        <TradeItem key={t.id} ctx={ctx} trade={t} mode="watch" onCounter={onCounter} />
      ))}
      {game.trades.length === 0 && <p className="muted small sg-empty">Gerade keine offenen Angebote.</p>}
    </div>
  );
}

function TradeItem({
  ctx,
  trade,
  mode,
  onCounter,
}: {
  ctx: SgCtx;
  trade: stadtgold.Trade;
  mode: 'incoming' | 'outgoing' | 'watch';
  onCounter: (d: TradeDraft) => void;
}) {
  const { game, board, legal, busy, act, seats } = ctx;
  const from = game.players.find((p) => p.id === trade.from);
  const to = game.players.find((p) => p.id === trade.to);
  const [lift, setLift] = useState<number[]>([]);
  const accept = findLegal(legal, 'acceptTrade', { tradeId: trade.id });
  const decline = findLegal(legal, 'declineTrade', { tradeId: trade.id });
  const cancel = findLegal(legal, 'cancelTrade', { tradeId: trade.id });
  const mortgagedIn = trade.give.spaces.filter((i) => game.mortgaged[i]);

  // what accepting costs me on top (interest on received mortgaged properties, plus lifting)
  const fee = useMemo(
    () =>
      mortgagedIn.reduce((sum, i) => {
        const sp = board.spaces[i] as stadtgold.OwnableSpace;
        return sum + interestOf(game, board, i) + (lift.includes(i) ? sp.mortgage : 0);
      }, 0),
    [mortgagedIn, lift, game, board],
  );

  const fromName = playerName(game, seats, trade.from);
  const toName = playerName(game, seats, trade.to);
  const press = (d: stadtgold.ActionDraft) => {
    play('click');
    act(d);
  };

  return (
    <article className="sg-offer" style={pcs(from?.color ?? '#888')} data-mode={mode}>
      <header className="sg-offer__head">
        <span className="sg-offer__who" style={pcs(from?.color ?? '#888')}>
          <TokenIcon token={seats.find((x) => x.id === trade.from)?.token ?? null} color={from?.color ?? '#888'} size={30} />
        </span>
        <span className="sg-offer__title">
          <span className="sg-offer__eyebrow">{mode === 'incoming' ? 'Neues Angebot' : mode === 'outgoing' ? 'Dein Angebot' : 'Handel'}</span>
          {mode === 'incoming' ? `${fromName} bietet dir an` : mode === 'outgoing' ? `An ${toName}` : `${fromName} → ${toName}`}
        </span>
        <span className="sg-offer__who" style={pcs(to?.color ?? '#888')}>
          <TokenIcon token={seats.find((x) => x.id === trade.to)?.token ?? null} color={to?.color ?? '#888'} size={30} />
        </span>
      </header>
      <div className="sg-offer__cols">
        <SideView ctx={ctx} label={mode === 'incoming' ? 'Du bekommst' : mode === 'outgoing' ? 'Du gibst' : `${fromName} gibt`} side={trade.give} />
        <span className="sg-offer__swap" aria-hidden>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8h14l-4-4M20 16H6l4 4" />
          </svg>
        </span>
        <SideView ctx={ctx} label={mode === 'incoming' ? 'Du gibst' : mode === 'outgoing' ? 'Du bekommst' : `${toName} gibt`} side={trade.get} />
      </div>

      {mode === 'incoming' && mortgagedIn.length > 0 && (
        <div className="sg-offer__lift">
          <p className="small muted">
            Belastete Grundstücke kosten beim Übernehmen {game.settings.official.mortgageInterestPercent}% Zinsen. Gleich ablösen?
          </p>
          {mortgagedIn.map((i) => {
            const sp = board.spaces[i] as stadtgold.OwnableSpace;
            return (
              <label key={i} className="sg-check" style={pcs(spaceColor(board, i))}>
                <input type="checkbox" checked={lift.includes(i)} onChange={() => setLift((l) => (l.includes(i) ? l.filter((x) => x !== i) : [...l, i]))} />
                <i aria-hidden />
                <span className="truncate">{spaceName(board, i, ctx.lang)}</span>
                <span className="muted small">+{money(sp.mortgage)}</span>
              </label>
            );
          })}
          <p className="small">Zusatzkosten beim Annehmen: {money(fee)}</p>
        </div>
      )}

      {mode === 'incoming' && (
        <div className="sg-offer__acts">
          <button
            type="button"
            className="btn btn--primary btn--sm sg-btn-gold"
            disabled={busy || !accept}
            onClick={() => press({ type: 'acceptTrade', tradeId: trade.id, unmortgage: lift.length ? lift : undefined })}
          >
            Annehmen
          </button>
          <button type="button" className="btn btn--secondary btn--sm" disabled={busy || !!tradingClosed(game)} onClick={() => onCounter({ to: trade.from, give: trade.get, get: trade.give, counterOf: trade.id })}>
            Gegenangebot
          </button>
          <button type="button" className="btn btn--ghost btn--sm" disabled={busy || !decline} onClick={() => press({ type: 'declineTrade', tradeId: trade.id })}>
            Ablehnen
          </button>
          {!accept && !tradingClosed(game) && <p className="small sg-danger-text">So kannst du gerade nicht annehmen (Bargeld oder Zinsen reichen nicht).</p>}
        </div>
      )}
      {mode === 'outgoing' && (
        <div className="sg-offer__acts">
          <span className="muted small">Warte auf {toName}…</span>
          <button type="button" className="btn btn--ghost btn--sm" disabled={busy || !cancel} onClick={() => press({ type: 'cancelTrade', tradeId: trade.id })}>
            Zurückziehen
          </button>
        </div>
      )}
    </article>
  );
}

function SideView({ ctx, label, side }: { ctx: SgCtx; label: string; side: Side }) {
  const { board, lang, game } = ctx;
  return (
    <div className="sg-offer__side">
      <span className="eyebrow">{label}</span>
      {isEmpty(side) ? (
        <span className="muted small">nichts</span>
      ) : (
        <ul>
          {side.cash > 0 && <li className="sg-offer__cash">{money(side.cash)}</li>}
          {side.jailCards > 0 && <li>{side.jailCards === 1 ? '1 Freikarte' : `${side.jailCards} Freikarten`}</li>}
          {side.spaces.map((i) => (
            <li key={i} style={pcs(spaceColor(board, i))} className="sg-offer__space">
              <i aria-hidden />
              <button type="button" className="sg-linklike truncate" onClick={() => ctx.inspect(i)}>
                {spaceName(board, i, lang)}
              </button>
              {game.mortgaged[i] && <span className="sg-badge sg-badge--mortgage">Hyp.</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
