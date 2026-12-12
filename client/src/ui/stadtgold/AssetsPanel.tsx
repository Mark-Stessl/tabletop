// Finances of one player (mine by default): cash, net worth, jail cards and properties grouped by
// colour, with build / sell / mortgage / auction shortcuts on my own, and the player's own house/hotel supply.

import { useEffect, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { stadtgold } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { findLegal, type SgCtx } from './ctx';
import { TokenIcon } from './TokenIcon';
import { TALER, groupKey, groupLabel, groupOrder, money, pcs, spaceColor, spaceName } from './sg';

interface Props {
  ctx: SgCtx;
  playerId: string;
  onPickPlayer: (id: string) => void;
}

export function AssetsPanel({ ctx, playerId, onPickPlayer }: Props) {
  const { game, board, lang, legal, busy, act, seats } = ctx;
  const p = game.players.find((x) => x.id === playerId) ?? game.players[0]!;
  const mine = p.id === ctx.myId;
  const owned = stadtgold.ownedSpaces(game, p.id);
  const worth = stadtgold.netWorth(game, p.id);
  const supply = stadtgold.supplyOf(game, p.id);
  const { houseSupply, hotelSupply } = game.settings.official;
  const byGroup = groupOrder(board)
    .map((k) => ({ key: k, spaces: owned.filter((i) => groupKey(board, i) === k) }))
    .filter((g) => g.spaces.length);
  const press = (d: stadtgold.ActionDraft) => {
    play('click');
    act(d);
  };

  return (
    <div className="flex flex-col gap-[12px]">
      <div className="flex gap-[4px] flex-wrap" role="tablist" aria-label="Spieler wählen">
        {game.players.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={x.id === p.id}
            className="grid [place-items:center] w-[40px] h-[40px] p-[0] [border:0] rounded-[12px] [background:none] opacity-[0.55] [transition:opacity_160ms_var(--ease-out),_background-color_160ms_var(--ease-out)] aria-[selected=true]:opacity-[1] aria-[selected=true]:[background:color-mix(in_oklab,_var(--pc)_20%,_transparent)] aria-[selected=true]:[box-shadow:inset_0_0_0_1px_color-mix(in_oklab,_var(--pc)_50%,_transparent)]"
            style={pcs(x.color)}
            onClick={() => onPickPlayer(x.id)}
            title={x.name}
          >
            <TokenIcon token={seats.find((s) => s.id === x.id)?.token ?? null} color={x.color} size={28} />
            <span className="sr-only">{x.name}</span>
          </button>
        ))}
      </div>

      <div className="sg-assets__sum flex gap-[18px] flex-wrap p-[12px_14px] rounded-[14px] [background:linear-gradient(90deg,_color-mix(in_oklab,_var(--pc)_14%,_transparent),_transparent_80%),_var(--surface-hi)]" style={pcs(p.color)}>
        <div>
          <span className="eyebrow">{mine ? 'Dein Bargeld' : `Bargeld · ${p.name}`}</span>
          <span className="[font-family:var(--font-display)] text-[26px] font-[700] [line-height:1.1] [color:#f3d58a]">
            <NumberFlow value={p.cash} locales="de-DE" suffix={` ${TALER}`} />
          </span>
        </div>
        <div>
          <span className="eyebrow">Vermögen</span>
          <span className="sg-assets__worth">
            <NumberFlow value={worth} locales="de-DE" suffix={` ${TALER}`} />
          </span>
        </div>
        <div>
          <span className="eyebrow">{mine ? 'Deine Gebäude übrig' : 'Gebäude übrig'}</span>
          <span className="sg-assets__worth" title="Jeder Spieler hat einen eigenen Vorrat an Häusern und Hotels">
            Häuser {supply.houses}/{houseSupply} · Hotels {supply.hotels}/{hotelSupply}
          </span>
        </div>
        {p.getOutCards.length > 0 && (
          <div>
            <span className="eyebrow">Freikarten</span>
            <span className="sg-assets__worth">{p.getOutCards.length}</span>
          </div>
        )}
      </div>

      {byGroup.length === 0 ? (
        <p className="muted small sg-empty">{mine ? 'Du besitzt noch nichts.' : `${p.name} besitzt noch nichts.`}</p>
      ) : (
        <ul className="[list-style:none] m-[0] p-[0] flex flex-col gap-[10px]">
          {byGroup.map((g) => {
            const full = g.key !== 'station' && g.key !== 'utility' && stadtgold.ownsFullGroup(game, p.id, g.key);
            return (
              <li key={g.key} className="sg-assets__group">
                <div className="sg-assets__group-head flex items-center gap-[8px] text-[12px] font-[700] [letter-spacing:0.06em] uppercase text-muted mb-[2px]" style={pcs(spaceColor(board, g.spaces[0]!))}>
                  <i aria-hidden />
                  {groupLabel(board, g.key)}
                  {full && <span className="sg-badge sg-badge--full">komplett</span>}
                </div>
                <ul>
                  {g.spaces.map((i) => {
                    const level = game.buildings[i] ?? 0;
                    const mort = !!game.mortgaged[i];
                    const build = mine ? findLegal(legal, 'build', { space: i }) : undefined;
                    const sell = mine ? findLegal(legal, 'sellBuilding', { space: i }) : undefined;
                    const mortA = mine ? findLegal(legal, 'mortgage', { space: i }) : undefined;
                    const unm = mine ? findLegal(legal, 'unmortgage', { space: i }) : undefined;
                    const auc = mine ? findLegal(legal, 'auctionProperty', { space: i }) : undefined;
                    const name = spaceName(board, i, lang);
                    return (
                      <li key={i} className="sg-asset flex items-center gap-[6px] rounded-[10px]" data-mortgaged={mort || undefined}>
                        <button type="button" className="sg-asset__name [flex:1] min-w-[0] flex items-center gap-[6px] min-h-[40px] p-[0_8px] [border:0] rounded-[10px] [background:none] text-left text-[14px] [transition:background-color_160ms_var(--ease-out)] hover:[background:var(--surface-hi)] max-[640px]:min-h-[44px]" onClick={() => ctx.inspect(i)}>
                          <span className="truncate">{name}</span>
                          <Level level={level} />
                          {mort && <span className="sg-badge sg-badge--mortgage">Hypothek</span>}
                        </button>
                        {mine && (
                          <span className="inline-flex gap-[4px] [flex:none]">
                            {build && (
                              <button type="button" className="sg-mini" disabled={busy} onClick={() => press(build)} aria-label={`${name}: bauen`} title="Bauen">
                                +
                              </button>
                            )}
                            {sell && (
                              <button type="button" className="sg-mini" disabled={busy} onClick={() => press(sell)} aria-label={`${name}: Gebäude verkaufen`} title="Gebäude verkaufen">
                                −
                              </button>
                            )}
                            {mortA && (
                              <button type="button" className="sg-mini sg-mini--wide" disabled={busy} onClick={() => press(mortA)} aria-label={`${name}: Hypothek aufnehmen`} title="Hypothek aufnehmen">
                                Hyp.
                              </button>
                            )}
                            {unm && (
                              <button type="button" className="sg-mini sg-mini--wide" disabled={busy} onClick={() => press(unm)} aria-label={`${name}: Hypothek ablösen für ${money(stadtgold.unmortgageCost(game, i))}`} title={`Ablösen (${money(stadtgold.unmortgageCost(game, i))})`}>
                                Lösen
                              </button>
                            )}
                            {auc && <AuctionButton name={name} disabled={busy} onConfirm={() => press(auc)} />}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** "Versteigern" needs a second tap within 3 s (it starts an auction for everyone at once). */
function AuctionButton({ name, disabled, onConfirm }: { name: string; disabled: boolean; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      className="sg-mini sg-mini--wide"
      data-armed={armed || undefined}
      disabled={disabled}
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onConfirm();
      }}
      aria-label={armed ? `${name} wirklich versteigern? Nochmal tippen` : `${name} versteigern: die anderen bieten, das Höchstgebot geht an dich`}
      title={armed ? 'Nochmal tippen zum Versteigern' : 'Versteigern: die anderen bieten, das Höchstgebot geht an dich'}
    >
      {armed ? 'Sicher?' : 'Versteigern'}
    </button>
  );
}

function Level({ level }: { level: number }) {
  if (level <= 0) return null;
  if (level >= 5)
    return (
      <span className="sg-level inline-grid gap-[2px] [flex:none] [place-items:center] w-[16px] h-[14px] rounded-[3px] text-[10px] font-[800] [color:#fff] [background:#c8553d]" aria-label="Hotel">
        H
      </span>
    );
  return (
    <span className="sg-level inline-flex gap-[2px] [flex:none]" aria-label={`${level} ${level === 1 ? 'Haus' : 'Häuser'}`}>
      {Array.from({ length: level }, (_, k) => (
        <i key={k} />
      ))}
    </span>
  );
}
