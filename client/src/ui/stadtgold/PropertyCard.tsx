// Property card for any board space: name, price, owner, rent table, mortgage, buildings and
// the actions I may take on it right now (build, sell, mortgage, unmortgage).

import { motion } from 'motion/react';
import { stadtgold } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { EASE_OUT, XIcon } from '../common';
import { findLegal, type SgCtx } from './ctx';
import { TokenIcon } from './TokenIcon';
import { GROUP_NAME, money, pcs, playerName, spaceColor, spaceName } from './sg';

interface Props {
  ctx: SgCtx;
  space: number;
  onClose: () => void;
}

export function PropertyCard({ ctx, space, onClose }: Props) {
  const { game, board, lang, legal, busy, act } = ctx;
  const sp = board.spaces[space]!;
  const owner = game.owners[space] ?? null;
  const level = game.buildings[space] ?? 0;
  const mortgaged = !!game.mortgaged[space];
  const ownerP = owner ? game.players.find((p) => p.id === owner) : null;
  const color = spaceColor(board, space);
  const otherName = lang === 'de' ? sp.name.en : sp.name.de;

  const doIt = (draft: stadtgold.ActionDraft) => {
    play('click');
    act(draft);
  };
  const build = findLegal(legal, 'build', { space });
  const sell = findLegal(legal, 'sellBuilding', { space });
  const mort = findLegal(legal, 'mortgage', { space });
  const unmort = findLegal(legal, 'unmortgage', { space });
  const currentRent = owner ? stadtgold.rentFor(game, space) : 0;

  return (
    <motion.section
      className="sg-card glass"
      style={pcs(color)}
      aria-labelledby="sg-card-title"
      initial={{ opacity: 0, x: -48, scale: 0.94 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: -28, scale: 0.97, transition: { duration: 0.18, ease: EASE_OUT } }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
    >
      <header className="flex items-start gap-[8px] p-[14px_12px_12px_16px] [background:linear-gradient(180deg,_color-mix(in_oklab,_var(--pc)_70%,_#1a120d),_color-mix(in_oklab,_var(--pc)_40%,_#1a120d))] [border-bottom:1px_solid_color-mix(in_oklab,_var(--pc)_50%,_transparent)]" data-kind={sp.kind}>
        <div className="[flex:1] min-w-[0] flex flex-col">
          <span className="text-[12px] font-[700] [letter-spacing:0.1em] uppercase [color:rgba(255,_248,_236,_0.85)]">{kindLabel(sp)}</span>
          <h2 id="sg-card-title" className="m-[0] [font-family:var(--font-display)] text-[25px] font-[700] [line-height:1.15] [color:#fff8ec] [text-shadow:0_1px_2px_rgba(0,_0,_0,_0.35)]">
            {spaceName(board, space, lang)}
          </h2>
          {otherName !== sp.name[lang] && <span className="text-[13px] [color:rgba(255,_248,_236,_0.8)]">{otherName}</span>}
        </div>
        <button type="button" className="group grid [place-items:center] flex-none size-[36px] p-[0] rounded-full cursor-pointer [border:2px_solid_#e0ae3a] [background:linear-gradient(180deg,_#24365a,_#13203a)] [color:#f7d98a] [box-shadow:0_3px_0_#0b1426] [transition:transform_160ms_cubic-bezier(0.23,_1,_0.32,_1),_box-shadow_160ms] hover:[background:linear-gradient(180deg,_#2c4170,_#172848)] active:[transform:translateY(2px)_scale(0.95)] active:[box-shadow:0_1px_0_#0b1426] [&>svg]:[transition:rotate_220ms_cubic-bezier(0.23,_1,_0.32,_1)] hover:[&>svg]:[rotate:90deg] motion-reduce:[&>svg]:[transition:none]" onClick={onClose} aria-label="Karte schließen">
          <XIcon />
        </button>
      </header>

      <div className="flex flex-col gap-[14px] p-[14px_18px_18px] [overflow-y:auto] [overscroll-behavior:contain]">
        {stadtgold.isOwnable(sp) ? (
          <>
            <dl className="sg-card__facts grid [grid-template-columns:repeat(auto-fit,_minmax(90px,_1fr))] gap-[10px] m-[0]">
              <div>
                <dt>Preis</dt>
                <dd>{money(sp.price)}</dd>
              </div>
              <div>
                <dt>Besitzer</dt>
                <dd style={ownerP ? pcs(ownerP.color) : undefined} className={ownerP ? 'sg-owner flex items-center gap-[6px]' : undefined}>
                  {ownerP ? (
                    <>
                      <TokenIcon token={ctx.seats.find((s) => s.id === owner)?.token ?? null} color={ownerP.color} size={20} /> {playerName(game, ctx.seats, owner!)}
                    </>
                  ) : (
                    'Bank (frei)'
                  )}
                </dd>
              </div>
              {owner && (
                <div>
                  <dt>Miete jetzt</dt>
                  <dd>{mortgaged ? '– (belastet)' : sp.kind === 'utility' ? `${utilityMult(game, board, owner)}× Augen` : money(currentRent)}</dd>
                </div>
              )}
            </dl>

            <RentTable sp={sp} level={owner ? level : -1} game={game} owner={owner} />

            <dl className="sg-card__facts sg-card__facts--small grid [grid-template-columns:repeat(auto-fit,_minmax(90px,_1fr))] gap-[10px] m-[0]">
              <div>
                <dt>Hypothek</dt>
                <dd>{money(sp.mortgage)}</dd>
              </div>
              <div>
                <dt>Ablösen</dt>
                <dd>{money(stadtgold.unmortgageCost(game, space))}</dd>
              </div>
              {sp.kind === 'property' && (
                <div>
                  <dt>Bauen</dt>
                  <dd>je {money(sp.houseCost)}</dd>
                </div>
              )}
            </dl>

            {(mortgaged || level > 0) && (
              <div className="flex gap-[6px] flex-wrap">
                {mortgaged && <span className="sg-badge sg-badge--mortgage">Mit Hypothek belastet</span>}
                {level > 0 && <span className="sg-badge sg-badge--build">{level >= 5 ? 'Hotel' : `${level} ${level === 1 ? 'Haus' : 'Häuser'}`}</span>}
              </div>
            )}

            {(build || sell || mort || unmort) && (
              <div className="sg-card__actions flex flex-col gap-[6px]">
                {build && sp.kind === 'property' && (
                  <button type="button" className="btn btn--primary btn--sm sg-btn-gold" disabled={busy} onClick={() => doIt(build)}>
                    {level >= 4 ? 'Hotel bauen' : 'Haus bauen'} · {money(sp.houseCost)}
                  </button>
                )}
                {sell && sp.kind === 'property' && (
                  <button type="button" className="btn btn--secondary btn--sm" disabled={busy} onClick={() => doIt(sell)}>
                    {level >= 5 ? 'Hotel' : 'Haus'} verkaufen · +{money(Math.floor(sp.houseCost / 2))}
                  </button>
                )}
                {mort && (
                  <button type="button" className="btn btn--secondary btn--sm" disabled={busy} onClick={() => doIt(mort)}>
                    Hypothek aufnehmen · +{money(sp.mortgage)}
                  </button>
                )}
                {unmort && (
                  <button type="button" className="btn btn--secondary btn--sm" disabled={busy} onClick={() => doIt(unmort)}>
                    Hypothek ablösen · {money(stadtgold.unmortgageCost(game, space))}
                  </button>
                )}
              </div>
            )}
            {owner === ctx.myId && !build && !sell && !mort && !unmort && (
              <p className="muted small">{manageHint(game, sp, level, mortgaged)}</p>
            )}
          </>
        ) : (
          <p className="text-text [text-wrap:pretty] text-[15px] [line-height:1.5]">{describeSpecial(sp, game)}</p>
        )}
      </div>
    </motion.section>
  );
}

function kindLabel(sp: stadtgold.Space): string {
  switch (sp.kind) {
    case 'property':
      return `Straße · ${GROUP_NAME[sp.group] ?? sp.group}`;
    case 'station':
      return 'Bahnhof';
    case 'utility':
      return 'Werk';
    case 'chance':
    case 'community':
      return 'Kartenfeld';
    case 'tax':
      return 'Abgabe';
    default:
      return 'Feld';
  }
}

function utilityMult(game: stadtgold.State, board: stadtgold.Board, owner: string): number {
  const count = board.spaces.filter((x) => x.kind === 'utility' && game.owners[x.index] === owner).length;
  const u = board.spaces.find((x): x is stadtgold.UtilitySpace => x.kind === 'utility');
  return u ? u.multipliers[Math.max(0, count - 1)]! : 4;
}

function RentTable({ sp, level, game, owner }: { sp: stadtgold.OwnableSpace; level: number; game: stadtgold.State; owner: string | null }) {
  if (sp.kind === 'property') {
    const full = !!owner && stadtgold.ownsFullGroup(game, owner, sp.group);
    const rows: [string, number, boolean][] = [
      ['Miete', sp.rent[0], level === 0 && !full],
      ['Ganze Farbgruppe', sp.rent[0] * 2, level === 0 && full],
      ['Mit 1 Haus', sp.rent[1], level === 1],
      ['Mit 2 Häusern', sp.rent[2], level === 2],
      ['Mit 3 Häusern', sp.rent[3], level === 3],
      ['Mit 4 Häusern', sp.rent[4], level === 4],
      ['Mit Hotel', sp.rent[5], level === 5],
    ];
    return (
      <table className="sg-rent">
        <caption className="sr-only">Mietstaffel</caption>
        <tbody>
          {rows.map(([label, v, on]) => (
            <tr key={label} data-on={on || undefined}>
              <th scope="row">
                {label}
                {on && <span className="ml-[8px] p-[1px_7px] rounded-[999px] text-[11px] font-[800] [letter-spacing:0.06em] uppercase [color:#1a120d] [background:#e3b54e] [vertical-align:2px]">jetzt</span>}
              </th>
              <td>{money(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  if (sp.kind === 'station') {
    const count = owner ? stadtgold.getBoard(game.boardId).spaces.filter((x) => x.kind === 'station' && game.owners[x.index] === owner).length : 0;
    return (
      <table className="sg-rent">
        <caption className="sr-only">Miete nach Anzahl Bahnhöfe</caption>
        <tbody>
          {sp.rent.map((v, i) => (
            <tr key={i} data-on={count === i + 1 || undefined}>
              <th scope="row">{i === 0 ? '1 Bahnhof' : `${i + 1} Bahnhöfe`}</th>
              <td>{money(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  const count = owner ? stadtgold.getBoard(game.boardId).spaces.filter((x) => x.kind === 'utility' && game.owners[x.index] === owner).length : 0;
  return (
    <>
      <table className="sg-rent">
        <caption className="sr-only">Miete nach Anzahl Werke</caption>
        <tbody>
          {sp.multipliers.map((m, i) => (
            <tr key={i} data-on={count === i + 1 || undefined}>
              <th scope="row">{i === 0 ? '1 Werk' : 'Beide Werke'}</th>
              <td>{m}× Augenzahl</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Die Miete hängt vom Wurf ab, mit dem man hier landet.</p>
    </>
  );
}

function manageHint(game: stadtgold.State, sp: stadtgold.OwnableSpace, level: number, mortgaged: boolean): string {
  if (game.phase === 'auction') return 'Verwalten geht wieder, sobald die Versteigerung vorbei ist.';
  if (game.phase === 'awaitBuyDecision') return 'Verwalten geht wieder, sobald die Kauf-Entscheidung gefallen ist.';
  // the card shows this hint to the owner only
  if (game.current !== game.owners[sp.index]) return 'Bauen und Hypotheken gehen nur, wenn du dran bist.';
  if (mortgaged) return 'Zum Ablösen fehlt gerade das Bargeld.';
  if (sp.kind === 'property' && level === 0) return 'Bauen geht erst mit der ganzen Farbgruppe.';
  return 'Gerade keine Aktion möglich.';
}

function describeSpecial(sp: stadtgold.Space, game: stadtgold.State): string {
  const o = game.settings.official;
  switch (sp.kind) {
    case 'go':
      return `Wer über Start zieht oder hier landet, bekommt ${money(o.goSalary)}.`;
    case 'chance':
      return 'Hier wird eine Zufall-Karte gezogen.';
    case 'community':
      return 'Hier wird eine Gemeinschaft-Karte gezogen.';
    case 'tax':
      return `Zahle ${money(sp.amount)} an ${game.settings.house.freeParkingJackpot ? 'den Topf auf dem Rastplatz' : 'die Bank'}.`;
    case 'jail':
      return `Nur zu Besuch – oder eingesperrt. Raus kommt man mit ${money(o.jailFine)}, einer Freikarte oder einem Pasch (höchstens ${o.maxJailTurns} Versuche).`;
    case 'freeParking':
      return game.settings.house.freeParkingJackpot ? `Rastplatz: Wer hier hält, bekommt den Topf – gerade ${money(game.pot)}.` : 'Rastplatz: Hier passiert nichts. Kurz durchatmen.';
    case 'goToJail':
      return 'Ab in den Turm! Direkt, ohne über Start zu ziehen.';
    default:
      return '';
  }
}
