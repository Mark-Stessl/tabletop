// Bauland game screen: the 3D table plus the HUD. Everything the HUD shows follows the
// authoritative phase; buttons only send actions (the host validates them, incl. the dice lock).
// Shortcuts: SPACE throw · ENTER confirm (end turn / dismiss card) · ESC close / put dice down · E hand.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { bauland, type RoomInfo } from '@tabletop/shared';
import type { BlActionError, BlRoomState } from '../../net/useRoom';
import { SceneBoundary, SceneLoading } from '../LazyScene';
import { DoorIcon } from '../common';
import { play } from '../../audio/sound';
import { SoundToggle } from '../../audio/SoundToggle';
import { BlTokenIcon } from './BlTokenIcon';
import { BlHand } from './BlHand';
import { REASON, field, money, playerName } from './bl';
import type { CameraMode } from '../../scene/bauland/view';

const BlScene = lazy(() => import('../../scene/bauland/BlScene').then((m) => ({ default: m.BlScene })));

type G = bauland.State;
type Draft = bauland.ActionDraft;

interface Props {
  room: RoomInfo;
  bl: BlRoomState & { game: G };
  blError: BlActionError | null;
  myId: string | null;
  onAction: (a: bauland.Action) => void;
  onAgain: () => void;
  onLeave: () => void;
  isHost: boolean;
}

interface Notice {
  id: number;
  lines: string[];
  until: number;
  tone: 'in' | 'out' | 'neutral';
}

const isTyping = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
};

export function BlGame({ bl, blError, myId, onAction, onAgain, onLeave, isHost }: Props) {
  const g = bl.game;
  const cur = g.settings.currency;
  const me = g.players.find((p) => p.id === myId) ?? null;
  const myTurn = !!me && g.current === me.id;
  const [handOpen, setHandOpen] = useState(false);
  const [camera, setCamera] = useState<CameraMode>('follow');
  const [fieldCard, setFieldCard] = useState<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const act = (d: Draft) => onAction({ ...d, seq: g.seq } as bauland.Action);
  const actRef = useRef(act);
  actRef.current = act;

  // errors from the host
  useEffect(() => {
    if (blError) toast.error(blError.message, { id: 'bl-error' });
  }, [blError]);

  // payment notices (4–6 s), also the "your turn" sound
  const lastSeq = useRef(bl.eventsSeq);
  useEffect(() => {
    if (bl.eventsSeq === lastSeq.current) return;
    lastSeq.current = bl.eventsSeq;
    const add: Notice[] = [];
    for (const e of bl.events) {
      if (e.type === 'paid' && e.amount > 0) {
        const lines = [
          `${playerName(g, e.from)} → ${playerName(g, e.to)}: ${money(e.amount, cur)}`,
          `${REASON[e.reason]}${e.space !== undefined ? ` · ${field(e.space).name}` : ''}`,
        ];
        const mine = g.players.find((p) => p.id === myId);
        if (mine && (e.from === myId || e.to === myId)) lines.push(`Dein Kontostand: ${money(mine.cash, cur)}`);
        add.push({ id: Math.random(), lines, until: Date.now() + bauland.noticeDuration(lines.length), tone: e.to === myId ? 'in' : e.from === myId ? 'out' : 'neutral' });
      }
      if (e.type === 'turnStarted' && e.player === myId) play('yourTurn');
      if (e.type === 'cardDrawn') play('card');
      if (e.type === 'gameOver') play('gameOver');
    }
    if (add.length) setNotices((n) => [...n, ...add].slice(-4));
  }, [bl.eventsSeq, bl.events, g, cur, myId]);
  useEffect(() => {
    if (!notices.length) return;
    const t = setTimeout(() => setNotices((n) => n.filter((x) => x.until > Date.now())), 500);
    return () => clearTimeout(t);
  }, [notices]);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || isTyping() || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = bl.game;
      const id = myId;
      if (!id) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (bauland.orderDieUnlockedFor(s, id)) actRef.current({ type: 'orderThrow' });
        else if (bauland.diceUnlockedFor(s, id) || (s.phase === 'HOLDING_DICE' && s.holder === id)) actRef.current({ type: 'throw', rollId: s.rollId });
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (s.phase === 'DISPLAYING_CARD' && s.card?.player === id) actRef.current({ type: 'dismissCard' });
        else if (s.phase === 'READY_TO_END_TURN' && s.current === id) actRef.current({ type: 'endTurn' });
      } else if (e.code === 'Escape') {
        if (s.phase === 'HOLDING_DICE' && s.holder === id) actRef.current({ type: 'cancelGrab' });
        setFieldCard(null);
        setHandOpen(false);
        setHistoryOpen(false);
      } else if (e.code === 'KeyE') setHandOpen((o) => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bl.game, myId]);

  const announce = g.phase === 'TURN_ANNOUNCEMENT' ? (myTurn ? "IT'S YOUR TURN!" : `${playerName(g, g.current)} ist dran`) : g.phase === 'EXTRA_ROLL_ANNOUNCEMENT' ? 'DOUBLES! ROLL AGAIN!' : null;
  // with the hand open my own turn is only a small heads-up, never a takeover
  const bigAnnounce = announce && !(handOpen && myTurn);
  const card = g.phase === 'DISPLAYING_CARD' && g.card ? bauland.findCard(g.card.deck, g.card.cardId) : null;

  return (
    <div className="bl-game">
      <div className="bl-game__scene">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <SceneLoading />
          <Suspense fallback={null}>
            <BlScene
              game={g}
              seats={bl.seats}
              events={bl.events}
              eventsSeq={bl.eventsSeq}
              myId={myId}
              cameraMode={camera}
              onFieldClick={setFieldCard}
              onGrab={() => act({ type: 'grab' })}
              onThrow={() => act({ type: 'throw', rollId: g.rollId })}
              onOrderThrow={() => act({ type: 'orderThrow' })}
            />
          </Suspense>
        </SceneBoundary>
      </div>

      {/* top bar: players, camera, history */}
      <header className="bl-top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave} title="Raum verlassen">
          <DoorIcon size={15} />
        </button>
        <ol className="bl-players">
          {(g.order.length ? g.order : g.players.map((p) => p.id)).map((id) => {
            const p = g.players.find((x) => x.id === id)!;
            return (
              <li key={id} className="bl-player" data-current={g.current === id || undefined} data-out={p.eliminated || undefined} style={{ ['--pc' as string]: p.color }}>
                <BlTokenIcon token={p.token as never} color={p.color} size={26} />
                <span className="truncate">{p.name}</span>
                <b>{money(p.cash, cur)}</b>
                {p.inJail && <span title="im Gefängnis">🔒</span>}
              </li>
            );
          })}
        </ol>
        <div className="bl-top__end">
          <div className="bl-seg" role="group" aria-label="Kamera">
            <button aria-pressed={camera === 'follow'} onClick={() => setCamera('follow')}>
              Folgen
            </button>
            <button aria-pressed={camera === 'free'} onClick={() => setCamera('free')}>
              Frei
            </button>
          </div>
          <button className="btn btn--ghost btn--sm" onClick={() => setHistoryOpen((o) => !o)}>
            Verlauf
          </button>
          <SoundToggle />
        </div>
      </header>

      {/* turn / doubles announcement (dice are locked meanwhile by the host) */}
      <AnimatePresence>
        {bigAnnounce && (
          <motion.div key={announce} className="bl-announce" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.08 }}>
            {announce}
          </motion.div>
        )}
        {announce && !bigAnnounce && (
          <motion.div key="chip" className="bl-chip" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            It's your turn!
          </motion.div>
        )}
      </AnimatePresence>

      {/* bottom action area */}
      <div className="bl-actions">
        <PhasePanel g={g} myId={myId} act={act} />
      </div>

      {/* drawn card: revealed before its effect applies */}
      <AnimatePresence>
        {card && g.card && (
          <motion.div key={g.card.cardId + g.seq} className="bl-card-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="bl-card" data-deck={g.card.deck} initial={{ rotateY: 180, y: 40 }} animate={{ rotateY: 0, y: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 18 }}>
              <p className="bl-card__deck">{bauland.DECK_NAMES[g.card.deck]}</p>
              <h3>{card.title}</h3>
              <p>{bauland.cardText(card, cur)}</p>
              <p className="muted small">{playerName(g, g.card.player)}</p>
              {g.card.player === myId && (
                <button className="btn btn--primary" onClick={() => act({ type: 'dismissCard' })}>
                  OK (Enter)
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* payment notices */}
      <ul className="bl-notices" aria-live="polite">
        <AnimatePresence initial={false}>
          {notices.map((n) => (
            <motion.li key={n.id} className="bl-notice" data-tone={n.tone} layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}>
              {n.lines.map((l, k) => (
                <span key={k}>{l}</span>
              ))}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {/* field info */}
      {fieldCard !== null && <FieldCard g={g} i={fieldCard} onClose={() => setFieldCard(null)} />}

      {historyOpen && <History g={g} onClose={() => setHistoryOpen(false)} />}

      <button className="btn btn--primary bl-hand-btn" onClick={() => setHandOpen((o) => !o)} disabled={!me}>
        LOOK AT YOUR HAND <kbd>E</kbd>
      </button>
      {handOpen && me && <BlHand g={g} me={me} act={act} onClose={() => setHandOpen(false)} />}

      {g.phase === 'GAME_OVER' && <GameOver g={g} isHost={isHost} onAgain={onAgain} onLeave={onLeave} />}
    </div>
  );
}

function PhasePanel({ g, myId, act }: { g: G; myId: string | null; act: (d: Draft) => void }) {
  const cur = g.settings.currency;
  const me = g.players.find((p) => p.id === myId);
  const mine = !!me && g.current === me.id;
  const name = playerName(g, g.current);

  if (g.phase === 'STARTING_ORDER' && g.startOrder) {
    const so = g.startOrder;
    const canThrow = !!myId && bauland.orderDieUnlockedFor(g, myId);
    return (
      <div className="bl-panel">
        <h3>Startreihenfolge</h3>
        <p className="muted small">Jeder wirft einen Würfel – die höchste Zahl beginnt. Bei Gleichstand würfeln nur die Gleichen nochmal.</p>
        <ul className="bl-order">
          {g.players.map((p) => (
            <li key={p.id}>
              {p.name}: <b>{so.rolls[p.id] ?? (bauland.orderContenders(g).includes(p.id) ? '…' : '✓')}</b>
            </li>
          ))}
        </ul>
        {canThrow && (
          <button className="btn btn--primary" onClick={() => act({ type: 'orderThrow' })}>
            Würfeln (Leertaste)
          </button>
        )}
      </div>
    );
  }
  if (g.phase === 'GAME_LOADING') return <div className="bl-panel bl-panel--quiet">Willkommen in Bauland …</div>;
  if (!mine) {
    const what: Partial<Record<bauland.Phase, string>> = {
      READY_TO_ROLL: 'würfelt gleich',
      HOLDING_DICE: 'schüttelt die Würfel',
      DICE_ROLLING: 'würfelt',
      CHARACTER_MOVING: 'ist unterwegs',
      AWAITING_PLAYER_DECISION: 'entscheidet',
      ACTIVE_AUCTION: '',
      READY_TO_END_TURN: 'ist am Zug',
      JAIL_DECISION: 'sitzt im Gefängnis',
    };
    if (g.phase === 'ACTIVE_AUCTION') return <Auction g={g} myId={myId} act={act} />;
    const w = what[g.phase];
    return w ? <div className="bl-panel bl-panel--quiet">{name} {w}</div> : null;
  }
  switch (g.phase) {
    case 'READY_TO_ROLL':
      return (
        <div className="bl-panel bl-panel--glow">
          <p>Wirf die Würfel – greif sie im Würfelfeld oder drück die Leertaste</p>
          <button className="btn btn--primary" onClick={() => act({ type: 'throw', rollId: g.rollId })}>
            Würfeln
          </button>
        </div>
      );
    case 'HOLDING_DICE':
      return <div className="bl-panel">Loslassen zum Werfen · Esc legt sie zurück</div>;
    case 'JAIL_DECISION':
      return (
        <div className="bl-panel">
          <h3>Im Gefängnis</h3>
          <div className="bl-row">
            <button className="btn btn--secondary" disabled={me!.cash < g.settings.jailFine} onClick={() => act({ type: 'payJailFine' })}>
              Kaution {money(g.settings.jailFine, cur)}
            </button>
            {me!.jailCards.length > 0 && (
              <button className="btn btn--secondary" onClick={() => act({ type: 'useJailCard' })}>
                Freikarte nutzen
              </button>
            )}
            <button className="btn btn--primary" onClick={() => act({ type: 'throw', rollId: g.rollId })}>
              Auf Pasch würfeln
            </button>
          </div>
        </div>
      );
    case 'AWAITING_PLAYER_DECISION': {
      const d = g.decision;
      if (d?.kind === 'buy') {
        const f = field(d.space);
        return (
          <div className="bl-panel">
            <h3>{f.name}</h3>
            <p>Preis {money(d.price, cur)}</p>
            <div className="bl-row">
              <button className="btn btn--primary" disabled={!d.canAfford} onClick={() => act({ type: 'buy' })}>
                Kaufen
              </button>
              {d.auctionAllowed && (
                <button className="btn btn--secondary" onClick={() => act({ type: 'startAuction' })}>
                  Versteigern
                </button>
              )}
              {d.skipAllowed && (
                <button className="btn btn--ghost" onClick={() => act({ type: 'skipBuy' })}>
                  Überspringen
                </button>
              )}
            </div>
          </div>
        );
      }
      if (d?.kind === 'debt')
        return (
          <div className="bl-panel">
            <h3>Du schuldest {money(d.amount, cur)}</h3>
            <p className="muted small">Verkaufe Gebäude oder nimm Hypotheken auf (Hand, E).</p>
            <div className="bl-row">
              <button className="btn btn--primary" disabled={me!.cash < d.amount} onClick={() => act({ type: 'payDebt' })}>
                Bezahlen
              </button>
              <button className="btn btn--ghost" onClick={() => act({ type: 'declareBankruptcy' })}>
                Bankrott erklären
              </button>
            </div>
          </div>
        );
      return null;
    }
    case 'ACTIVE_AUCTION':
      return <Auction g={g} myId={myId} act={act} />;
    case 'READY_TO_END_TURN':
      return (
        <div className="bl-panel">
          <button className="btn btn--primary" onClick={() => act({ type: 'endTurn' })}>
            Zug beenden (Enter)
          </button>
        </div>
      );
    default:
      return null;
  }
}

function Auction({ g, myId, act }: { g: G; myId: string | null; act: (d: Draft) => void }) {
  const a = g.auction;
  const cur = g.settings.currency;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  if (!a) return null;
  const me = g.players.find((p) => p.id === myId);
  const inIt = !!me && a.participants.includes(me.id) && !a.passed.includes(me.id);
  const left = g.phaseEndsAt ? Math.max(0, Math.ceil((g.phaseEndsAt - now) / 1000)) : null;
  return (
    <div className="bl-panel">
      <h3>Versteigerung: {field(a.space).name}</h3>
      <p>
        Gebot: <b>{money(a.currentBid, cur)}</b> {a.highBidder && `von ${playerName(g, a.highBidder)}`} {left !== null && <span className="muted">· {left}s</span>}
      </p>
      {inIt && (
        <div className="bl-row">
          {[10, 50, 100].map((s) => (
            <button key={s} className="btn btn--secondary" disabled={me!.cash < a.currentBid + s} onClick={() => act({ type: 'bid', amount: a.currentBid + s })}>
              +{s}
            </button>
          ))}
          <button className="btn btn--ghost" onClick={() => act({ type: 'passAuction' })}>
            Aussteigen
          </button>
        </div>
      )}
    </div>
  );
}

export function FieldCard({ g, i, onClose }: { g: G; i: number; onClose: () => void }) {
  const f = field(i);
  const cur = g.settings.currency;
  const owner = g.owners[i];
  return (
    <div className="bl-modal" onClick={onClose}>
      <div className="bl-prop" onClick={(e) => e.stopPropagation()} style={{ ['--gc' as string]: f.kind === 'street' ? f.color : '#666' }}>
        <div className="bl-prop__band">{f.name}</div>
        <PropBody g={g} i={i} />
        <p className="muted small">{owner ? `Besitzer: ${playerName(g, owner)}${g.mortgaged[i] ? ' (Hypothek)' : ''}` : bauland.isOwnable(f) ? `Frei · ${money(f.price, cur)}` : ''}</p>
        <button className="btn btn--ghost btn--sm" onClick={onClose}>
          Schließen
        </button>
      </div>
    </div>
  );
}

export function PropBody({ g, i }: { g: G; i: number }) {
  const f = field(i);
  const cur = g.settings.currency;
  if (f.kind === 'street')
    return (
      <table className="bl-prop__rent">
        <tbody>
          {['Miete', '1 Haus', '2 Häuser', '3 Häuser', '4 Häuser', 'Hotel'].map((l, k) => (
            <tr key={l} data-on={g.owners[i] && g.buildings[i] === k ? true : undefined}>
              <td>{l}</td>
              <td>{money(f.rent[k]!, cur)}</td>
            </tr>
          ))}
          <tr>
            <td>Haus / Hotel</td>
            <td>{money(f.houseCost, cur)}</td>
          </tr>
          <tr>
            <td>Hypothek</td>
            <td>{money(f.mortgage, cur)}</td>
          </tr>
        </tbody>
      </table>
    );
  if (f.kind === 'station') return <p>Miete: {f.rent.map((r) => money(r, cur)).join(' / ')} (1–4 Bahnhöfe)</p>;
  if (f.kind === 'utility') return <p>Miete: {f.multipliers[0]}× bzw. {f.multipliers[1]}× Augenzahl</p>;
  if (f.kind === 'tax') return <p>{money(f.amount, cur)} an die Bank</p>;
  if (f.kind === 'card') return <p>Ziehe eine {bauland.DECK_NAMES[f.deck]}-Karte</p>;
  return null;
}

function History({ g, onClose }: { g: G; onClose: () => void }) {
  const cur = g.settings.currency;
  const items = useMemo(
    () =>
      g.history
        .slice()
        .reverse()
        .map((h) => {
          const e = h.event;
          switch (e.type) {
            case 'paid':
              return `${playerName(g, e.from)} → ${playerName(g, e.to)}: ${money(e.amount, cur)} (${REASON[e.reason]}${e.space !== undefined ? `, ${field(e.space).name}` : ''})`;
            case 'bought':
              return `${playerName(g, e.player)} kauft ${field(e.space).name}`;
            case 'diceRolled':
              return `${playerName(g, e.player)} würfelt ${e.dice[0]} + ${e.dice[1]}`;
            case 'cardDrawn': {
              const c = bauland.findCard(e.deck, e.cardId);
              return `${playerName(g, e.player)} zieht: ${c?.title ?? ''}`;
            }
            case 'built':
              return `${playerName(g, e.player)} baut auf ${field(e.space).name} (${e.level === 5 ? 'Hotel' : `${e.level} Haus`})`;
            case 'sentToJail':
              return `${playerName(g, e.player)} muss ins Gefängnis`;
            case 'auctionWon':
              return `${playerName(g, e.player)} ersteigert ${field(e.space).name} für ${money(e.price, cur)}`;
            case 'bankrupt':
              return `${playerName(g, e.player)} ist bankrott`;
            default:
              return null;
          }
        })
        .filter((x): x is string => !!x),
    [g, cur],
  );
  return (
    <aside className="bl-history panel">
      <div className="bl-row">
        <h3>Verlauf</h3>
        <button className="btn btn--ghost btn--sm" onClick={onClose}>
          ✕
        </button>
      </div>
      <ol>
        {items.map((t, k) => (
          <li key={k}>{t}</li>
        ))}
      </ol>
    </aside>
  );
}

function GameOver({ g, isHost, onAgain, onLeave }: { g: G; isHost: boolean; onAgain: () => void; onLeave: () => void }) {
  const ranking = g.players.map((p) => ({ p, w: bauland.netWorth(g, p.id) })).sort((a, b) => b.w - a.w);
  return (
    <div className="bl-modal">
      <div className="panel bl-over">
        <h2>{g.winner ? `${playerName(g, g.winner)} gewinnt!` : 'Spielende'}</h2>
        <ol>
          {ranking.map(({ p, w }) => (
            <li key={p.id}>
              {p.name} – {money(w, g.settings.currency)}
            </li>
          ))}
        </ol>
        <div className="bl-row">
          {isHost && (
            <button className="btn btn--primary" onClick={onAgain}>
              Nochmal
            </button>
          )}
          <button className="btn btn--ghost" onClick={onLeave}>
            Verlassen
          </button>
        </div>
      </div>
    </div>
  );
}
