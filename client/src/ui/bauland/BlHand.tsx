// "LOOK AT YOUR HAND": money by denomination, every property as a full card with its management
// actions, Get-out-of-jail cards and trades. Open at any time; nothing closes it except the player.

import { useState } from 'react';
import { bauland } from '@tabletop/shared';
import { DENOMS, breakdown } from '../../scene/bauland/money';
import { PropBody } from './BlGame';
import { field, money, playerName } from './bl';

type G = bauland.State;
type Draft = bauland.ActionDraft;
const EMPTY: bauland.TradeSide = { cash: 0, spaces: [], jailCards: 0 };

export function BlHand({ g, me, act, onClose }: { g: G; me: bauland.PlayerState; act: (d: Draft) => void; onClose: () => void }) {
  const cur = g.settings.currency;
  const counts = breakdown(me.cash);
  const mine = bauland.ownedBy(g, me.id);
  const trades = g.trades.filter((t) => t.from === me.id || t.to === me.id);

  return (
    <aside className="bl-hand panel" aria-label="Deine Hand">
      <div className="bl-row">
        <h2>Deine Hand</h2>
        {g.current === me.id && g.phase !== 'GAME_OVER' && <span className="bl-chip bl-chip--inline">It's your turn!</span>}
        <button className="btn btn--ghost btn--sm" onClick={onClose} aria-label="Schließen">
          ✕ <kbd>Esc</kbd>
        </button>
      </div>

      <h3>Geld · {money(me.cash, cur)}</h3>
      <ul className="bl-cash">
        {DENOMS.map((d) => (
          <li key={d} data-d={d}>
            <span className="bl-note">{d}</span>× {counts[d]}
          </li>
        ))}
      </ul>

      {me.jailCards.length > 0 && <p>🔓 Freikarten: {me.jailCards.length}</p>}

      <h3>Grundstücke ({mine.length})</h3>
      <div className="bl-props">
        {mine.map((i) => {
          const f = field(i);
          const reason = (r: string | null) => r ?? undefined;
          const build = bauland.canBuild(g, me.id, i);
          const sell = bauland.canSell(g, me.id, i);
          const mort = bauland.canMortgage(g, me.id, i);
          const unm = bauland.canUnmortgage(g, me.id, i);
          return (
            <div key={i} className="bl-prop" data-mortgaged={g.mortgaged[i] || undefined} style={{ ['--gc' as string]: f.kind === 'street' ? f.color : '#666' }}>
              <div className="bl-prop__band">{f.name}</div>
              <PropBody g={g} i={i} />
              <div className="bl-row bl-row--wrap">
                {f.kind === 'street' && (
                  <>
                    <button className="btn btn--secondary btn--sm" disabled={!!build} title={reason(build)} onClick={() => act({ type: 'build', space: i })}>
                      {g.buildings[i] === 4 ? 'Hotel bauen' : 'Haus bauen'}
                    </button>
                    <button className="btn btn--ghost btn--sm" disabled={!!sell} title={reason(sell)} onClick={() => act({ type: 'sellBuilding', space: i })}>
                      Gebäude verkaufen
                    </button>
                  </>
                )}
                {g.mortgaged[i] ? (
                  <button className="btn btn--ghost btn--sm" disabled={!!unm} title={reason(unm)} onClick={() => act({ type: 'unmortgage', space: i })}>
                    Hypothek ablösen
                  </button>
                ) : (
                  <button className="btn btn--ghost btn--sm" disabled={!!mort} title={reason(mort)} onClick={() => act({ type: 'mortgage', space: i })}>
                    Hypothek
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {!mine.length && <p className="muted small">Noch keine Grundstücke.</p>}
      </div>

      <h3>Tausch</h3>
      {trades.map((t) => (
        <div key={t.id} className="bl-trade">
          <p>
            {playerName(g, t.from)} gibt {side(t.give, cur)} · bekommt {side(t.get, cur)}
          </p>
          {t.to === me.id ? (
            <div className="bl-row">
              <button className="btn btn--primary btn--sm" onClick={() => act({ type: 'acceptTrade', tradeId: t.id })}>
                Annehmen
              </button>
              <button className="btn btn--ghost btn--sm" onClick={() => act({ type: 'declineTrade', tradeId: t.id })}>
                Ablehnen
              </button>
            </div>
          ) : (
            <button className="btn btn--ghost btn--sm" onClick={() => act({ type: 'cancelTrade', tradeId: t.id })}>
              Zurückziehen
            </button>
          )}
        </div>
      ))}
      <TradeForm g={g} me={me} act={act} />
    </aside>
  );
}

function side(s: bauland.TradeSide, cur: string) {
  const parts = [s.cash ? money(s.cash, cur) : '', ...s.spaces.map((i) => field(i).name), s.jailCards ? `${s.jailCards} Freikarte(n)` : ''].filter(Boolean);
  return parts.length ? parts.join(', ') : 'nichts';
}

function TradeForm({ g, me, act }: { g: G; me: bauland.PlayerState; act: (d: Draft) => void }) {
  const others = g.players.filter((p) => p.id !== me.id && !p.eliminated);
  const [to, setTo] = useState(others[0]?.id ?? '');
  const [give, setGive] = useState<bauland.TradeSide>(EMPTY);
  const [get, setGet] = useState<bauland.TradeSide>(EMPTY);
  if (!others.length) return null;
  const toggle = (s: bauland.TradeSide, set: (v: bauland.TradeSide) => void, i: number) =>
    set({ ...s, spaces: s.spaces.includes(i) ? s.spaces.filter((x) => x !== i) : [...s.spaces, i] });
  const pick = (owner: string, s: bauland.TradeSide, set: (v: bauland.TradeSide) => void) =>
    bauland.ownedBy(g, owner).map((i) => (
      <label key={i} className="bl-check">
        <input type="checkbox" checked={s.spaces.includes(i)} onChange={() => toggle(s, set, i)} /> {field(i).name}
      </label>
    ));
  return (
    <details className="bl-tradeform">
      <summary>Tausch anbieten</summary>
      <label>
        An{' '}
        <select className="sg-select" value={to} onChange={(e) => (setTo(e.target.value), setGet(EMPTY))}>
          {others.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <div className="bl-tradeform__cols">
        <div>
          <b>Du gibst</b>
          <input type="number" min={0} max={me.cash} value={give.cash} onChange={(e) => setGive({ ...give, cash: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
          {pick(me.id, give, setGive)}
        </div>
        <div>
          <b>Du bekommst</b>
          <input type="number" min={0} value={get.cash} onChange={(e) => setGet({ ...get, cash: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
          {to && pick(to, get, setGet)}
        </div>
      </div>
      <button
        className="btn btn--primary btn--sm"
        disabled={!to}
        onClick={() => {
          act({ type: 'proposeTrade', to, give, get });
          setGive(EMPTY);
          setGet(EMPTY);
        }}
      >
        Anbieten
      </button>
    </details>
  );
}
