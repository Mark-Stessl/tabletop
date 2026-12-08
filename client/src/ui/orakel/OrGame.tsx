// Orakel game screen: the 3D tower table behind, the score table (bids, tricks, points), my hand,
// bidding / trump choice, banners for my turn and won tricks, the round summary and the final standings.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { orakel, type RoomInfo } from '@tabletop/shared';
import type { OrRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { startMusic, stopMusic } from '../../audio/music';
import { CrownIcon, EASE_OUT, HostChip, SPRING } from '../common';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { useOrTable } from './useOrTable';
import { OrCard, OrCardBack, cardLabel } from './OrCard';
import { OrTurnPlaque } from './OrTurnPlaque';
import { OrakelOrb, SIGN_COLOR, SignIcon, SUIT_COLOR, SUIT_LABEL, SuitIcon, type OrSuit } from './OrIcons';

type View = orakel.View;

const OrScene = lazy(() => import('../../scene/orakel/OrScene').then((m) => ({ default: m.OrScene })));

interface Props {
  room: RoomInfo;
  or: OrRoomState & { game: View };
  error: RoomError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAction: (a: orakel.Action) => void;
  onAgain: () => void;
  onLeave: () => void;
}

const BANNER_MS = 1700;

export function OrGame({ or, error, myId, isHost, hostTab, onAction, onAgain, onLeave }: Props) {
  const latest = or.game;
  const t = useOrTable(latest, or.events, or.eventsSeq);
  const v = t.view;
  const [sceneReady, onSceneReady] = useSceneReady();
  const meIdx = v.players.findIndex((p) => p.id === myId);
  const me = meIdx >= 0 ? v.players[meIdx]! : null;
  const cur = v.players[v.current];
  const nameOf = (id: string) => (id === myId ? 'Du' : (v.players.find((p) => p.id === id)?.name ?? '?'));

  // ---- acting: only on the newest view, once the table has caught up ----
  const [sentSeq, setSentSeq] = useState(-1);
  const [pendingCard, setPendingCard] = useState<number | null>(null);
  useEffect(() => {
    setSentSeq(-1);
    setPendingCard(null);
  }, [error]);
  useEffect(() => setPendingCard(null), [v.seq]);
  // the star tower's waltz while the table is open
  useEffect(() => {
    startMusic('orakel');
    return stopMusic;
  }, []);
  const live = !t.busy && v.seq === latest.seq;
  const myTurn = !!me && cur?.id === myId && v.phase !== 'gameOver';
  const canAct = live && myTurn && sentSeq !== latest.seq && sceneReady;
  const soonMine = t.busy && !!me && latest.players[latest.current]?.id === myId && latest.phase !== 'gameOver';
  const act = (a: orakel.Action) => {
    setSentSeq(latest.seq);
    onAction(a);
  };

  // ---- banners: my turn, won tricks ----
  const [banner, setBanner] = useState<{ key: number; text: string; sub?: string; color?: string; sign?: string } | null>(null);
  const bannerKey = useRef(0);
  /** `sign`: a big my-turn banner with my sky sign */
  const show = (text: string, sub?: string, color?: string, sign?: string) => {
    bannerKey.current += 1;
    setBanner({ key: bannerKey.current, text, sub, color, sign });
  };
  useEffect(() => {
    if (!banner) return;
    const id = setTimeout(() => setBanner(null), banner.sign ? 2300 : BANNER_MS);
    return () => clearTimeout(id);
  }, [banner]);
  const turnKey = canAct ? `${latest.seq}:${latest.phase}` : null;
  const shownTurn = useRef<string | null>(null);
  useEffect(() => {
    if (!turnKey || shownTurn.current === turnKey) return;
    // a new turn of mine (not every card of the same trick... each action of mine is its own turn)
    shownTurn.current = turnKey;
    play('orTurn');
    // the plaque at the top swings in (OrTurnPlaque); only when my turn begins
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnKey]);
  useEffect(() => {
    const e = t.last;
    if (!e) return;
    if (e.type === 'trickWon') {
      const w = v.players.find((p) => p.id === e.player);
      show(e.player === myId ? 'Du holst den Stich!' : `${w?.name ?? '?'} holt den Stich`, `Stich ${e.trickNo}`, w ? SIGN_COLOR[w.sign] : undefined);
    } else if (e.type === 'trumpChosen') {
      show(`Trumpf: ${SUIT_LABEL[e.suit]}`, `${nameOf(e.player)} ${e.player === myId ? 'hast' : 'hat'} gewählt`, SUIT_COLOR[e.suit]);
    } else if (e.type === 'dealt') {
      const d = v.players.find((p) => p.id === e.dealer);
      const dealer = e.dealer === myId ? 'Du gibst' : `${d?.name ?? '?'} gibt`;
      if (orakel.isBlind(e.round)) show('Blinde Runde', `${dealer} · niemand sieht seine Karte`, d ? SIGN_COLOR[d.sign] : undefined);
      else if (!e.trumpCard) show('Letzte Runde', `${dealer} · alle Karten verteilt, kein Trumpf`, d ? SIGN_COLOR[d.sign] : undefined);
      else show(`Runde ${e.round}`, `${dealer} die Karten aus`, d ? SIGN_COLOR[d.sign] : undefined);
    }
    // only when a new event is shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.lastKey]);

  // ---- status line ----
  let status = '';
  if (v.phase === 'gameOver') status = 'Spiel vorbei';
  else if (soonMine) status = 'Gleich bist du dran …';
  else if (v.phase === 'trump') status = myTurn ? 'Ein Orakel liegt oben – wähle die Trumpffarbe' : `${cur?.name} wählt Trumpf …`;
  else if (v.phase === 'bid') status = myTurn ? (v.minBid > 0 ? `Es fehlen noch ${v.minBid} Stich${v.minBid === 1 ? '' : 'e'} – sag mindestens ${v.minBid} an` : v.blind ? 'Blind: wie viele Stiche holst du?' : 'Wie viele Stiche holst du?') : `${cur?.name} sagt an …`;
  else if (myTurn) {
    const led = orakel.ledSuit(v.trick);
    status = v.blind ? 'Deck deine Karte auf' : v.trick.length === 0 ? 'Du spielst aus' : led ? `Bediene ${orakel.SUIT_NAMES[led]} – wenn du kannst` : 'Spiel eine beliebige Karte';
  } else status = `${cur?.name} spielt …`;

  const turnHint = v.phase === 'bid' ? (v.blind ? 'Sag blind an – du siehst deine Karte nicht' : 'Sag deine Stiche an') : v.phase === 'trump' ? 'Wähle die Trumpffarbe' : v.blind ? 'Spiel deine verdeckte Karte' : v.trick.length ? 'Spiel eine Karte' : 'Du spielst aus';
  const plaqueWho = !t.busy && v.phase !== 'gameOver' && cur ? { id: cur.id, name: cur.id === myId ? 'Du' : cur.name, sign: cur.sign } : null;

  const hand = v.hand.filter((c) => c.id !== pendingCard);
  const hidden = pendingCard === orakel.BLIND_CARD ? Math.max(0, v.hidden - 1) : v.hidden;
  const playable = new Set(canAct && v.phase === 'play' ? v.playable : []);
  const bidSum = v.players.reduce((a, p) => a + (p.bid ?? 0), 0);
  const allBid = v.players.every((p) => p.bid !== null);
  const [rules, setRules] = useState(false);

  // hand: fan the cards (tighter as the hand grows)
  const fan = useMemo(() => {
    const n = hand.length;
    const spread = Math.min(4.5, 42 / Math.max(1, n));
    return hand.map((c, i) => ({ c, rot: (i - (n - 1) / 2) * spread, lift: Math.abs(i - (n - 1) / 2) * Math.min(3, 30 / Math.max(1, n)) }));
  }, [hand]);

  const standings = [...v.players].sort((a, b) => b.score - a.score);
  const dealerP = v.phase === 'gameOver' ? null : v.players[v.dealer];

  return (
    <div className="or-game" data-my-turn={canAct || undefined} style={{ ['--me' as string]: me ? SIGN_COLOR[me.sign] : '#e9c77b' }}>
      <div className="or-turnglow" aria-hidden />
      {/* slow stardust over the room and gold filigree in the corners */}
      <div className="or-dust" aria-hidden>
        <i />
        <i />
      </div>
      <div className="or-frame" aria-hidden>
        {['tl', 'tr', 'bl', 'br'].map((c) => (
          <svg key={c} data-c={c} viewBox="0 0 120 120">
            <path d="M4 116V40C4 20 20 4 40 4h76" />
            <path d="M14 116V46c0-18 14-32 32-32h70" opacity="0.45" />
            <circle cx="40" cy="4" r="3" />
            <circle cx="4" cy="40" r="3" />
            <path d="M22 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" />
          </svg>
        ))}
      </div>
      <div className="or-game__scene">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <Suspense fallback={null}>
            <OrScene
              onReady={onSceneReady}
              players={v.players.map((p) => ({ id: p.id, name: p.name, sign: p.sign, count: p.id === myId ? 0 : p.count }))}
              meIdx={Math.max(0, meIdx)}
              current={t.busy || v.phase === 'gameOver' ? -1 : v.current}
              dealer={v.dealer}
              trick={t.trick}
              sweep={t.sweep}
              trumpCard={v.trumpCard}
              trump={v.trump}
              dealKey={t.dealKey}
              round={v.round}
            />
          </Suspense>
          <GameLoading game="orakel" show={!sceneReady} />
        </SceneBoundary>
      </div>

      {/* ---- top bar ---- */}
      <header className="or-top">
        <div className="or-top__start">
          <button className="or-ghost" onClick={() => setRules(true)}>
            Regeln
          </button>
          <span className="or-chip">
            <span className="or-chip__word">Runde </span><NumberFlow value={v.round} /> / {v.rounds}
          </span>
          {/* who dealt: right next to the round */}
          {dealerP && (
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={`${v.round}:${dealerP.id}`}
                className="or-dealer"
                style={{ ['--sc' as string]: SIGN_COLOR[dealerP.sign] }}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.35, ease: EASE_OUT }}
                title="Der Geber hat gemischt und ausgeteilt und sagt als Letzter an"
              >
                <span className="or-dealer__sign">
                  <SignIcon sign={dealerP.sign} />
                </span>
                <span className="or-dealer__text">
                  <small>Geber</small>
                  <b className="truncate">{dealerP.id === myId ? 'Du' : dealerP.name}</b>
                </span>
              </motion.div>
            </AnimatePresence>
          )}
        </div>
        <div className="or-top__end">
          {hostTab && <HostChip />}
          <SoundToggle />
          <LeaveButton onLeave={onLeave} confirm={v.phase !== 'gameOver'} />
        </div>
      </header>

      {/* ---- whose turn: a medallion hanging from the top ---- */}
      <OrTurnPlaque who={plaqueWho} mine={canAct} soon={soonMine} hint={turnHint} turnKey={turnKey} />

      {/* ---- trump seal: a turning star ring with the trump colour, at the left edge of the table ---- */}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={v.trump ?? (v.phase === 'trump' ? 'choosing' : 'none')}
          className="or-seal"
          data-none={!v.trump || undefined}
          style={{ ['--tc' as string]: v.trump ? SUIT_COLOR[v.trump] : '#9aa6c8' }}
          initial={{ opacity: 0, scale: 0.5, rotate: -120 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={{ opacity: 0, scale: 0.7, rotate: 60 }}
          transition={{ type: 'spring', duration: 0.8, bounce: 0.3 }}
          role="img"
          aria-label={v.trump ? `Trumpf: ${SUIT_LABEL[v.trump as OrSuit]}` : 'Kein Trumpf'}
        >
          <span className="or-seal__disc">
            <svg viewBox="0 0 100 100" className="or-seal__ring" aria-hidden>
              <defs>
                <path id="or-seal-arc" d="M50 50m-40 0a40 40 0 1 1 80 0a40 40 0 1 1-80 0" />
              </defs>
              <circle cx="50" cy="50" r="48.5" className="or-seal__rim" />
              <circle cx="50" cy="50" r="32" className="or-seal__inner" />
              <text>
                <textPath href="#or-seal-arc" textLength="250" lengthAdjust="spacing">
                  TRUMPF ✦ TRUMPF ✦ TRUMPF ✦ TRUMPF ✦
                </textPath>
              </text>
            </svg>
            <span className="or-seal__core">
              {v.trump ? <SuitIcon suit={v.trump as OrSuit} /> : <span className="or-seal__q">{v.phase === 'trump' ? '?' : '–'}</span>}
            </span>
          </span>
          <b className="or-seal__name">{v.trump ? SUIT_LABEL[v.trump as OrSuit] : v.phase === 'trump' ? 'wird gewählt' : 'kein Trumpf'}</b>
        </motion.div>
      </AnimatePresence>

      {/* ---- score table ---- */}
      <aside className="or-score" aria-label="Punktestand">
        <h2 className="or-score__title">Punktestand</h2>
        <p className="or-score__sub">
          {v.phase === 'bid' || v.phase === 'trump' ? `Ansagen · ${bidSum} von ${v.round}` : `Stich ${Math.min(v.trickNo + (v.trick.length ? 1 : 0), v.round)} / ${v.round}`}
        </p>
        <div className="or-score__bar" aria-hidden>
          <motion.span animate={{ scaleX: v.round ? (v.phase === 'play' ? v.trickNo / v.round : allBid ? 1 : 0) : 0 }} transition={SPRING} />
        </div>
        <div className="or-score__head" aria-hidden>
          <span>Spieler</span>
          <span>Stiche / Ansage</span>
          <span>Punkte</span>
        </div>
        <ul className="or-score__rows">
          {v.players.map((p, i) => {
            const hit = p.bid !== null && p.tricks === p.bid;
            const over = p.bid !== null && p.tricks > p.bid;
            return (
              <li key={p.id} className="or-score__row" data-current={(!t.busy && i === v.current && v.phase !== 'gameOver') || undefined} data-me={p.id === myId || undefined} style={{ ['--sc' as string]: SIGN_COLOR[p.sign] }}>
                <span className="or-score__who">
                  <span className="or-score__sign">
                    <SignIcon sign={p.sign} />
                  </span>
                  <span className="or-score__name">
                    <span className="truncate">{p.id === myId ? 'Du' : p.name}</span>
                    {i === v.dealer && <em className="or-score__dealer">Geber</em>}
                  </span>
                </span>
                <span className="or-score__stars" data-state={p.bid === null ? undefined : over ? 'over' : hit ? 'hit' : 'under'} aria-label={p.bid === null ? 'noch keine Ansage' : `${p.tricks} von ${p.bid} Stichen`}>
                  <BidStars bid={p.bid} tricks={p.tricks} asking={v.phase === 'bid' && i === v.current && !t.busy} />
                </span>
                <span className="or-score__pts">
                  <NumberFlow value={p.score} />
                </span>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* ---- turn panel: status + bid / trump choice ---- */}
      <section className="or-turn" data-mine={canAct || soonMine || undefined}>
        {/* on my bid the card below says it all */}
        {!(canAct && v.phase === 'bid') && <p className="or-turn__status">{status}</p>}
        <AnimatePresence initial={false}>
          {canAct && v.phase === 'bid' && (
            <motion.div key="bid" className="or-ask" initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.25 }}>
              <h3 className="or-ask__title">Sag deine Stiche an</h3>
              <p className="or-ask__info">
                {v.round} Karte{v.round === 1 ? '' : 'n'} · bisher angesagt: {bidSum}
                {v.minBid > 0 && <b> · mindestens {v.minBid}</b>}
              </p>
              <div className="or-bids" data-many={v.round >= 10 || undefined} style={{ ['--h' as string]: Math.max(1, v.round / 2) }}>
              {Array.from({ length: v.round + 1 }, (_, n) => {
                const banned = n < v.minBid;
                return (
                  <motion.button
                    key={n}
                    className="or-bid or-orb"
                    style={{ ['--k' as string]: n - v.round / 2, ['--d' as string]: `${n * 0.04}s` }}
                    disabled={banned}
                    title={banned ? `Es fehlen noch ${v.minBid} Stiche – mindestens ${v.minBid} ansagen` : `${n} Stich${n === 1 ? '' : 'e'}`}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => {
                      play('orClick');
                      act({ type: 'bid', seq: latest.seq, bid: n });
                    }}
                  >
                    <span>{n}</span>
                  </motion.button>
                );
              })}
              </div>
            </motion.div>
          )}
          {canAct && v.phase === 'trump' && (
            <motion.div key="trump" className="or-bids" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.22, ease: EASE_OUT }}>
              {orakel.SUITS.map((s) => (
                <motion.button
                  key={s}
                  className="or-bid or-bid--suit"
                  style={{ ['--tc' as string]: SUIT_COLOR[s] }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    play('orClick');
                    act({ type: 'trump', seq: latest.seq, suit: s });
                  }}
                >
                  <i>
                    <SuitIcon suit={s} />
                  </i>
                  {SUIT_LABEL[s]}
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* ---- my hand ---- */}
      {me && (
        <div className="or-hand" aria-label="Deine Karten" data-live={(canAct && v.phase === 'play') || undefined}>
          <AnimatePresence initial={false}>
            {Array.from({ length: hidden }, (_, i) => {
              const ok = playable.has(orakel.BLIND_CARD);
              return (
                <motion.button
                  key={`blind-${v.round}-${i}`}
                  className="or-hand__card"
                  data-playable={ok || undefined}
                  disabled={!ok}
                  aria-label="Verdeckte Karte ausspielen"
                  initial={{ opacity: 0, y: 60 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -120, scale: 0.8, transition: { duration: 0.25 } }}
                  transition={{ type: 'spring', duration: 0.45, bounce: 0.2 }}
                  whileHover={ok ? { y: -18 } : undefined}
                  onClick={() => {
                    if (!ok) return;
                    setPendingCard(orakel.BLIND_CARD);
                    act({ type: 'play', seq: latest.seq, card: orakel.BLIND_CARD });
                  }}
                >
                  <OrCardBack />
                </motion.button>
              );
            })}
            {fan.map(({ c, rot, lift }, i) => {
              const ok = playable.has(c.id);
              return (
                <motion.button
                  key={c.id}
                  layout
                  className="or-hand__card"
                  data-playable={ok || undefined}
                  data-dim={(canAct && v.phase === 'play' && !ok) || undefined}
                  disabled={!ok}
                  aria-label={cardLabel(c)}
                  style={{ zIndex: i }}
                  initial={{ opacity: 0, y: 60, rotate: 0 }}
                  animate={{ opacity: 1, y: lift, rotate: rot }}
                  exit={{ opacity: 0, y: -120, scale: 0.8, transition: { duration: 0.25 } }}
                  transition={{ type: 'spring', duration: 0.45, bounce: 0.2, delay: t.busy ? i * 0.04 : 0 }}
                  whileHover={ok ? { y: lift - 18 } : undefined}
                  onClick={() => {
                    if (!ok) return;
                    setPendingCard(c.id);
                    act({ type: 'play', seq: latest.seq, card: c.id });
                  }}
                >
                  <OrCard card={c} trump={!!v.trump && c.suit === v.trump} />
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* ---- banner ---- */}
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.key}
            className="or-banner"
            data-kind={banner.sign ? 'turn' : undefined}
            style={{ ['--bc' as string]: banner.color ?? '#e9c77b' }}
            initial={{ opacity: 0, y: -14, scale: banner.sign ? 0.7 : 0.94, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -8, scale: banner.sign ? 1.06 : 1, transition: { duration: 0.25 } }}
            transition={banner.sign ? { type: 'spring', duration: 0.6, bounce: 0.4 } : { duration: 0.35, ease: EASE_OUT }}
            role="status"
          >
            {banner.sign && (
              <span className="or-banner__sigil" aria-hidden>
                <span className="or-banner__rays" />
                <SignIcon sign={banner.sign} />
              </span>
            )}
            <span className="or-banner__text">{banner.text}</span>
            {banner.sub && <span className="or-banner__sub">{banner.sub}</span>}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- round summary ---- */}
      <AnimatePresence>
        {t.scored && v.phase !== 'gameOver' && (
          <motion.div key={`sc-${t.scored.round}`} className="or-round" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.3, ease: EASE_OUT }}>
            <h3 className="or-round__title">Runde {t.scored.round}</h3>
            <ul className="or-round__rows">
              {t.scored.results.map((r, i) => {
                const p = v.players.find((x) => x.id === r.player);
                return (
                  <motion.li key={r.player} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.07 }} style={{ ['--sc' as string]: p ? SIGN_COLOR[p.sign] : '#fff' }}>
                    <span className="or-round__sign">{p && <SignIcon sign={p.sign} />}</span>
                    <span className="truncate">{r.player === myId ? 'Du' : p?.name}</span>
                    <span className="or-round__bid">
                      {r.tricks} / {r.bid}
                    </span>
                    <b data-plus={r.delta > 0 || undefined}>{r.delta > 0 ? `+${r.delta}` : r.delta}</b>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- game over ---- */}
      <AnimatePresence>
        {v.phase === 'gameOver' && !t.busy && (
          <motion.div key="over" className="or-over" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="or-over__card" initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', duration: 0.6, bounce: 0.3 }}>
              <span className="or-over__orb" aria-hidden>
                <OrakelOrb />
              </span>
              <h2 className="or-over__title">{v.winners.includes(myId ?? '') ? (v.winners.length > 1 ? 'Geteilter Sieg!' : 'Du gewinnst!') : `${standings[0]?.name} gewinnt`}</h2>
              <ol className="or-over__list">
                {standings.map((p, i) => (
                  <li key={p.id} style={{ ['--sc' as string]: SIGN_COLOR[p.sign] }} data-win={v.winners.includes(p.id) || undefined}>
                    <span className="or-over__place">{i + 1}.</span>
                    <span className="or-score__sign">
                      <SignIcon sign={p.sign} />
                    </span>
                    <span className="truncate">{p.id === myId ? 'Du' : p.name}</span>
                    {v.winners.includes(p.id) && <CrownIcon size={13} />}
                    <b>{p.score}</b>
                  </li>
                ))}
              </ol>
              <div className="or-over__actions">
                {isHost ? (
                  <button className="or-pill or-pill--go" onClick={onAgain}>
                    Nochmal spielen
                  </button>
                ) : (
                  <p className="orl__hint">Warten auf den Host …</p>
                )}
                <button className="or-ghost" onClick={onLeave}>
                  Zur Spieleauswahl
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{rules && <OrRules key="rules" onClose={() => setRules(false)} />}</AnimatePresence>
    </div>
  );
}

/** a player's bid as stars: gold for each trick taken, hollow for the ones still missing, red past the bid */
function BidStars({ bid, tricks, asking }: { bid: number | null; tricks: number; asking: boolean }) {
  if (bid === null) return asking ? <span className="or-stars__asking">sagt an …</span> : <span className="or-stars__none">–</span>;
  const n = Math.max(bid, tricks);
  const count = (
    <span className="or-stars__count">
      <NumberFlow value={tricks} />/{bid}
    </span>
  );
  if (bid === 0 && tricks === 0) {
    return (
      <>
        <span className="or-stars__zero" title="0 Stiche angesagt" />
        {count}
      </>
    );
  }
  if (n > 8) return count;
  return (
    <>
      <span className="or-stars">
        {Array.from({ length: n }, (_, k) => {
          const state = k >= bid ? 'over' : k < tricks ? 'won' : 'open';
          return (
            <motion.i key={k} data-s={state} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.5, delay: k * 0.04 }}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M12 2.5 14.6 9.4 22 12 14.6 14.6 12 21.5 9.4 14.6 2 12 9.4 9.4Z" />
              </svg>
            </motion.i>
          );
        })}
      </span>
      {count}
    </>
  );
}

/** example cards for the rules: one of each suit, an Orakel and a Narr */
const RULE_CARDS = [6, 25, 28, 48, 52, 56].map(orakel.cardById);

function OrRules({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const steps: [string, string, string][] = [
    ['Geben', 'Der Geber teilt aus', 'Runde 1 bringt jedem 1 Karte, Runde 2 zwei, und so weiter. Der Geber wechselt jede Runde reihum. Runde 1 ist blind: niemand sieht seine Karte, bis sie liegt.'],
    ['Trumpf', 'Die oberste Karte entscheidet', 'Sie liegt offen auf dem Stapel und gibt die Trumpffarbe vor. Ein Narr: kein Trumpf. Ein Orakel: der Geber wählt die Farbe.'],
    ['Ansagen', 'Wie viele Stiche holst du?', 'Reihum, der Geber zuletzt. Zusammen müssen die Ansagen mindestens so viele Stiche sein, wie es Karten gibt: der Geber muss auffüllen, mehr ist erlaubt.'],
    ['Spielen', 'Farbe bedienen', 'Wer ausspielt, gibt die Farbe vor. Hast du sie, musst du sie spielen. Orakel und Narr darfst du immer legen.'],
  ];
  return (
    <motion.div className="or-rules" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="or-rules__card" initial={{ y: 16, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 10, opacity: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Spielregeln">
        <button className="orr__close" onClick={onClose} aria-label="Regeln schließen" title="Schließen">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>
        <header className="orr__head">
          <span className="orr__orb" aria-hidden>
            <OrakelOrb />
          </span>
          <h2>So spielst du Orakel</h2>
          <p>Sag voraus, wie viele Stiche du holst – und triff genau.</p>
        </header>

        <section className="orr__sec">
          <h3>Das Deck · 60 Karten</h3>
          <div className="orr__cards">
            {RULE_CARDS.map((c, i) => (
              <motion.span key={c.id} className="orr__mini" initial={{ opacity: 0, y: 10, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: (i - 2.5) * 3 }} transition={{ delay: 0.1 + i * 0.05 }}>
                <OrCard card={c} small />
              </motion.span>
            ))}
          </div>
          <p className="orr__note">
            Wald, Stern, Feuer und Sonne von 1 bis 13. Dazu 4 <b>Orakel</b> – sie holen immer den Stich – und 4 <b>Narren</b>, die nie gewinnen.
          </p>
        </section>

        <section className="orr__sec">
          <h3>Eine Runde</h3>
          <ol className="orr__steps">
            {steps.map(([tag, title, text], i) => (
              <li key={tag}>
                <span className="orr__num">{i + 1}</span>
                <div>
                  <small>{tag}</small>
                  <b>{title}</b>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="orr__sec">
          <h3>Wer holt den Stich?</h3>
          <ol className="orr__rank">
            <li>
              <i>1</i>das erste <b>Orakel</b>
            </li>
            <li>
              <i>2</i>sonst der höchste <b>Trumpf</b>
            </li>
            <li>
              <i>3</i>sonst die höchste Karte der <b>ausgespielten Farbe</b>
            </li>
          </ol>
          <p className="orr__note">Liegen nur Narren, holt der erste Narr den Stich.</p>
        </section>

        <section className="orr__sec">
          <h3>Punkte</h3>
          <div className="orr__score">
            <div data-good>
              <b>Genau getroffen</b>
              <span>20 + 10 pro Stich</span>
              <small>2 angesagt, 2 geholt → +40</small>
            </div>
            <div>
              <b>Daneben</b>
              <span>−10 pro Stich Abstand</span>
              <small>1 angesagt, 3 geholt → −20</small>
            </div>
          </div>
          <p className="orr__note">Nach der letzten Runde gewinnt, wer die meisten Punkte hat.</p>
        </section>

        <button className="or-pill or-pill--go" onClick={onClose}>
          Verstanden
        </button>
      </motion.div>
    </motion.div>
  );
}
