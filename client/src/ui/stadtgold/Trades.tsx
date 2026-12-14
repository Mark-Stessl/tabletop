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

export function tradingClosed(game: stadtgold.State, ...parties: (string | null | undefined)[]): string | null {
  if (game.debt && parties.includes(game.debt.debtor)) return 'Mit jemandem, der Schulden hat, wird nicht gehandelt.';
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
  const closed = tradingClosed(game, myId, to);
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
        <header className="flex items-center justify-between">
          <h2 id="sg-trade-title" className="[font-family:var(--font-display)] text-[19px] font-[600] [line-height:1.2] m-[0]">
            {counterOf !== undefined ? 'Gegenangebot' : 'Handeln'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">
            <XIcon />
          </button>
        </header>

        {counterOf === undefined && (
          <div className="flex gap-[6px] flex-wrap" role="radiogroup" aria-label="Mit wem handeln?">
            {others.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={to === p.id}
                className="inline-flex items-center gap-[8px] max-w-[180px] h-[44px] p-[0_12px_0_8px] rounded-[12px] [border:1px_solid_var(--line)] [background:var(--surface-hi)] font-[600] text-[14px] [transition:background-color_160ms_var(--ease-out),_border-color_160ms_var(--ease-out)] aria-[checked=true]:[border-color:color-mix(in_oklab,_var(--pc)_60%,_transparent)] aria-[checked=true]:[background:color-mix(in_oklab,_var(--pc)_18%,_transparent)]"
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
          <div className="grid [grid-template-columns:1fr_1fr] gap-[12px] min-h-[0] [overflow-y:auto] [overscroll-behavior:contain] max-[640px]:[grid-template-columns:1fr]">
            <SideEditor ctx={ctx} title="Du gibst" owner={me} side={give} onChange={setGive} />
            <SideEditor ctx={ctx} title={`Du bekommst von ${them.name}`} owner={them} side={get} onChange={setGet} />
          </div>
        ) : (
          <p className="muted sg-empty">Wähle zuerst, mit wem du handeln möchtest.</p>
        )}

        {them && problems.length > 0 && (
          <ul className="m-[0] p-[8px_12px_8px_28px] rounded-[12px] text-[13px] [color:#ffd0c7] [background:rgba(200,_85,_61,_0.14)]" aria-live="polite">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}

        <div className="flex justify-end gap-[8px]">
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
    <fieldset className="min-w-[0] m-[0] p-[12px] rounded-[14px] [border:1px_solid_color-mix(in_oklab,_var(--pc)_28%,_transparent)] [background:var(--surface-hi)]" style={pcs(owner.color)}>
      <legend className="p-[0_6px] font-[700] text-[14px]">{title}</legend>
      <div className="sg-side__cash grid [grid-template-columns:auto_1fr] items-center gap-[2px_10px] mb-[8px]">
        <label htmlFor={`${idBase}-cash`}>Bargeld</label>
        <input
          id={`${idBase}-cash`}
          className="input sg-input [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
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
        <div className="sg-side__cash grid [grid-template-columns:auto_1fr] items-center gap-[2px_10px] mb-[8px]">
          <label htmlFor={`${idBase}-jail`}>Freikarten</label>
          <input
            id={`${idBase}-jail`}
            className="input sg-input [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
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
        <ul className="[list-style:none] m-[0] p-[0]">
          {owned.map((i) => {
            const blocked = groupHasBuildings(game, board, i);
            const checked = side.spaces.includes(i);
            return (
              <li key={i}>
                <label className="sg-check [--pc:#888] flex items-center gap-[8px] min-h-[40px] p-[0_8px] rounded-[10px] text-[14px] cursor-pointer [transition:background-color_160ms_var(--ease-out)] data-[blocked]:opacity-[0.5] data-[blocked]:cursor-not-allowed max-[640px]:min-h-[44px]" data-blocked={blocked || undefined} style={pcs(spaceColor(board, i))}>
                  <input type="checkbox" checked={checked} disabled={blocked && !checked} onChange={() => toggle(i)} />
                  <i aria-hidden />
                  <span className="truncate">{spaceName(board, i, lang)}</span>
                  {game.mortgaged[i] && <span className="ml-[14px] basis-full"><span className="rounded-[6px] bg-[#a5362a] px-[6px] py-[1px] text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#fff8ec]">Hypothek</span></span>}
                  {blocked && <span className="ml-[auto] text-[11px] text-faint">Gebäude</span>}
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
// an offer for me: a gold card at the top that stays until I look at it or push it away

export function TradeAlert({ ctx, trade, more, onOpen, onLater }: { ctx: SgCtx; trade: stadtgold.Trade; more: number; onOpen: () => void; onLater: () => void }) {
  const { game, seats } = ctx;
  const from = game.players.find((p) => p.id === trade.from);
  return (
    <motion.aside
      role="alert"
      className="pointer-events-auto absolute left-1/2 top-[calc(var(--safe-t)_+_74px)] z-[45] w-[min(470px,_calc(100%_-_24px))] rounded-[20px] border-2 border-solid border-[#e0ae3a] [background:linear-gradient(180deg,_#22345a,_#111a2e)] p-[14px] text-[#fff8ec] shadow-[0_0_0_5px_#111a2e,_0_0_0_6px_rgba(247,217,138,0.4),_0_22px_46px_-12px_rgba(0,0,0,0.75)]"
      initial={{ opacity: 0, x: '-50%', y: -28, scale: 0.94 }}
      animate={{ opacity: 1, x: '-50%', y: 0, scale: 1 }}
      exit={{ opacity: 0, x: '-50%', y: -16, scale: 0.97, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
    >
      {/* a gold ring that breathes a few times, so the card is noticed from the corner of the eye */}
      <motion.i
        className="pointer-events-none absolute -inset-[7px] rounded-[25px] border-2 border-solid border-[#f7d98a] motion-reduce:hidden"
        aria-hidden
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.9, 0], scale: [1, 1.035, 1.06] }}
        transition={{ duration: 1.4, repeat: 3 }}
      />
      <div className="flex items-center gap-[12px]">
        <span className="grid size-[52px] flex-none place-items-center rounded-full shadow-[0_0_0_2px_#e0ae3a]" style={{ background: from?.color ?? '#888' }}>
          <TokenIcon token={seats.find((x) => x.id === trade.from)?.token ?? null} color={from?.color ?? '#888'} size={40} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f7d98a]">Handelsangebot{more > 0 ? ` · +${more}` : ''}</span>
          <strong className="truncate text-[20px] [font-family:var(--font-display)]">{playerName(game, seats, trade.from)} will handeln</strong>
        </span>
      </div>
      <div className="mt-[10px] grid grid-cols-2 gap-[8px]">
        <div className="rounded-[12px] bg-[rgba(98,180,116,0.14)] p-[8px_10px]">
          <SideView ctx={ctx} label="Du bekommst" side={trade.give} />
        </div>
        <div className="rounded-[12px] bg-[rgba(240,122,106,0.14)] p-[8px_10px]">
          <SideView ctx={ctx} label="Du gibst" side={trade.get} />
        </div>
      </div>
      <div className="mt-[12px] flex items-center justify-end gap-[8px]">
        <button type="button" className="btn btn--ghost btn--sm" onClick={onLater}>
          Später
        </button>
        <button type="button" className="btn btn--primary sg-btn-gold" onClick={onOpen}>
          Angebot ansehen
        </button>
      </div>
    </motion.aside>
  );
}

// ---------------------------------------------------------------------------------------------
// open offers

export function TradeList({ ctx, onNew, onCounter }: { ctx: SgCtx; onNew: () => void; onCounter: (d: TradeDraft) => void }) {
  const { game, myId } = ctx;
  const incoming = game.trades.filter((t) => t.to === myId);
  const outgoing = game.trades.filter((t) => t.from === myId);
  const closed = tradingClosed(game, myId);
  const canTrade = !!ctx.me && !ctx.me.eliminated;

  return (
    <div className="flex flex-col gap-[8px]">
      {canTrade && (
        <button type="button" className="btn btn--primary sg-btn-gold w-full" disabled={!!closed} onClick={onNew}>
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
      {incoming.length + outgoing.length === 0 && <p className="muted small sg-empty">Gerade keine offenen Angebote.</p>}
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
  mode: 'incoming' | 'outgoing';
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
    <article className="sg-offer flex flex-col gap-[10px] p-[12px] rounded-[14px] [background:var(--surface-hi)] [border:1px_solid_color-mix(in_oklab,_var(--pc)_30%,_transparent)] data-[mode=incoming]:[border-color:rgba(224,_174,_58,_0.45)] data-[mode=incoming]:[background:linear-gradient(180deg,_rgba(224,_174,_58,_0.08),_transparent),_var(--surface-hi)]" style={pcs(from?.color ?? '#888')} data-mode={mode}>
      <header className="sg-offer__head flex items-center gap-[8px] font-[600] text-[14px]">
        <span className="grid [place-items:center] w-[40px] h-[40px] rounded-[50%] [background:radial-gradient(circle_at_35%_30%,_color-mix(in_oklab,_var(--pc)_70%,_#fff),_var(--pc))] [box-shadow:0_0_0_2px_var(--gold),_0_0_0_4px_#121e38,_0_4px_10px_rgba(0,_0,_0,_0.5)]" style={pcs(from?.color ?? '#888')}>
          <TokenIcon token={seats.find((x) => x.id === trade.from)?.token ?? null} color={from?.color ?? '#888'} size={30} />
        </span>
        <span className="sg-offer__title flex flex-col min-w-[0] [line-height:1.25]">
          <span className="[font:700_10px/1.4_system-ui,_sans-serif] [letter-spacing:0.22em] uppercase [color:var(--gold-hi)]">{mode === 'incoming' ? 'Neues Angebot' : 'Dein Angebot'}</span>
          {mode === 'incoming' ? `${fromName} bietet dir an` : `An ${toName}`}
        </span>
        <span className="grid [place-items:center] w-[40px] h-[40px] rounded-[50%] [background:radial-gradient(circle_at_35%_30%,_color-mix(in_oklab,_var(--pc)_70%,_#fff),_var(--pc))] [box-shadow:0_0_0_2px_var(--gold),_0_0_0_4px_#121e38,_0_4px_10px_rgba(0,_0,_0,_0.5)]" style={pcs(to?.color ?? '#888')}>
          <TokenIcon token={seats.find((x) => x.id === trade.to)?.token ?? null} color={to?.color ?? '#888'} size={30} />
        </span>
      </header>
      <div className="sg-offer__cols grid [grid-template-columns:1fr_1fr] gap-[10px] max-[640px]:[grid-template-columns:1fr]">
        <SideView ctx={ctx} label={mode === 'incoming' ? 'Du bekommst' : 'Du gibst'} side={trade.give} />
        <span className="[align-self:center] grid [place-items:center] w-[34px] h-[34px] rounded-[50%] [color:#3a2600] [background:radial-gradient(circle_at_35%_30%,_#fff1b0,_#e0ae3a_70%)] [box-shadow:0_0_0_2px_#9a6a00,_0_3px_8px_rgba(0,_0,_0,_0.45)] max-[520px]:[justify-self:center] max-[520px]:[transform:rotate(90deg)]" aria-hidden>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8h14l-4-4M20 16H6l4 4" />
          </svg>
        </span>
        <SideView ctx={ctx} label={mode === 'incoming' ? 'Du gibst' : 'Du bekommst'} side={trade.get} />
      </div>

      {mode === 'incoming' && mortgagedIn.length > 0 && (
        <div className="flex flex-col gap-[4px]">
          <p className="small muted">
            Belastete Grundstücke kosten beim Übernehmen {game.settings.official.mortgageInterestPercent}% Zinsen. Gleich ablösen?
          </p>
          {mortgagedIn.map((i) => {
            const sp = board.spaces[i] as stadtgold.OwnableSpace;
            return (
              <label key={i} className="sg-check [--pc:#888] flex items-center gap-[8px] min-h-[40px] p-[0_8px] rounded-[10px] text-[14px] cursor-pointer [transition:background-color_160ms_var(--ease-out)] data-[blocked]:opacity-[0.5] data-[blocked]:cursor-not-allowed max-[640px]:min-h-[44px]" style={pcs(spaceColor(board, i))}>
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
        <div className="sg-offer__acts flex items-center flex-wrap gap-[6px]">
          <button
            type="button"
            className="btn btn--primary btn--sm sg-btn-gold"
            disabled={busy || !accept}
            onClick={() => press({ type: 'acceptTrade', tradeId: trade.id, unmortgage: lift.length ? lift : undefined })}
          >
            Annehmen
          </button>
          <button type="button" className="btn btn--secondary btn--sm" disabled={busy || !!tradingClosed(game, trade.from, trade.to)} onClick={() => onCounter({ to: trade.from, give: trade.get, get: trade.give, counterOf: trade.id })}>
            Gegenangebot
          </button>
          <button type="button" className="btn btn--ghost btn--sm" disabled={busy || !decline} onClick={() => press({ type: 'declineTrade', tradeId: trade.id })}>
            Ablehnen
          </button>
          {!accept && <p className="small text-danger">{tradingClosed(game, trade.from, trade.to) ?? 'So kannst du gerade nicht annehmen (Bargeld oder Zinsen reichen nicht).'}</p>}
        </div>
      )}
      {mode === 'outgoing' && (
        <div className="sg-offer__acts flex items-center flex-wrap gap-[6px]">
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
    <div className="sg-offer__side min-w-[0]">
      <span className="eyebrow block">{label}</span>
      {isEmpty(side) ? (
        <span className="muted small block mt-[4px]">nichts</span>
      ) : (
        <ul>
          {side.cash > 0 && <li className="sg-offer__cash font-[700] [color:#f3d58a]">{money(side.cash)}</li>}
          {side.jailCards > 0 && <li>{side.jailCards === 1 ? '1 Freikarte' : `${side.jailCards} Freikarten`}</li>}
          {side.spaces.map((i) => (
            <li key={i} style={pcs(spaceColor(board, i))} className="sg-offer__space flex flex-wrap items-center gap-x-[6px] gap-y-[2px] min-w-[0]">
              <i aria-hidden />
              <button type="button" className="sg-linklike min-w-0 flex-1 [overflow-wrap:anywhere] p-[0] [border:0] [background:none] [font:inherit] [color:inherit] text-left underline [text-decoration-color:rgba(255,_232,_204,_0.25)] [text-underline-offset:3px] cursor-pointer" onClick={() => ctx.inspect(i)}>
                {spaceName(board, i, lang)}
              </button>
              {game.mortgaged[i] && <span className="ml-[14px] basis-full"><span className="rounded-[6px] bg-[#a5362a] px-[6px] py-[1px] text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#fff8ec]">Hypothek</span></span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
