// Hoppelstumpf game screen: the 3D stump plus a small HUD (whose turn, draw a card, pick a rabbit,
// the players' rabbits, game over). Draw / move carry game.seq; while one is in flight, or while the
// table still shows what just happened, the controls wait.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { hoppel, type RoomInfo } from '@tabletop/shared';
import type { HpRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { TopDownButton } from '../TopDownButton';
import { play } from '../../audio/sound';
import { startMusic, stopMusic } from '../../audio/music';
import { copyText, EASE_OUT, HAS_KEYS, HostChip, LinkIcon, SPRING } from '../common';
import { roomLink } from '../../net/session';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { cardUrl } from '../../scene/hoppel/cardArt';
import { afterTable } from '../../scene/hoppel/hpQueue';
import { HpRules, StumpSide } from './HpRules';
import { AcornIcon, RabbitIcon } from './HpIcons';

type View = hoppel.View;

const HpScene = lazy(() => import('../../scene/hoppel/HpScene').then((m) => ({ default: m.HpScene })));

const BUSY_TIMEOUT_MS = 6000;

interface Props {
  room: RoomInfo;
  hp: HpRoomState & { game: View };
  error: RoomError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAction: (a: hoppel.Action) => void;
  onAgain: () => void;
  onLeave: () => void;
}

const CARD_TEXT: Record<hoppel.HpCard, string> = { hop1: '1 Hopser', hop2: '2 Hopser', hop3: '3 Hopser', turn: 'Eichel dreht!' };
const asState = (g: View): hoppel.State => ({ ...g, deck: [], discard: [] });

export function HpGame({ room, hp, error, myId, isHost, hostTab, onAction, onAgain, onLeave }: Props) {
  const g = hp.game;
  const [sceneReady, onSceneReady] = useSceneReady();
  const me = g.players.find((p) => p.id === myId) ?? null;
  const meIdx = g.players.findIndex((p) => p.id === myId);
  const cur = g.players[g.current];
  const playing = g.phase !== 'gameOver';
  const myTurn = playing && !!me && cur?.id === me.id;
  const [sentSeq, setSentSeq] = useState(-1);
  /** the table is still showing what just happened */
  const [showing, setShowing] = useState(false);
  const [rules, setRules] = useState(false);
  /** a big sign for what matters to me: my turn, my rabbit fell */
  // one after the other: "my rabbit fell" stays up a good while before "my turn" follows
  const [banners, setBanners] = useState<{ id: number; kind: 'turn' | 'fell'; text: string; sub: string }[]>([]);
  const banner = banners[0] ?? null;
  const bannerId = useRef(0);
  const showBanner = (kind: 'turn' | 'fell', text: string, sub: string) =>
    setBanners((q) => (kind === 'turn' && q.some((b) => b.kind === 'turn') ? q : [...q, { id: ++bannerId.current, kind, text, sub }]));
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanners((q) => q.filter((b) => b.id !== banner.id)), banner.kind === 'fell' ? 4200 : 2200);
    return () => clearTimeout(t);
  }, [banner]);
  const busy = sentSeq === g.seq || showing;
  const name = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?';

  useEffect(() => {
    startMusic();
    return stopMusic;
  }, []);
  useEffect(() => setSentSeq(-1), [error?.id]);
  useEffect(() => {
    if (sentSeq !== g.seq) return;
    const t = setTimeout(() => setSentSeq(-1), BUSY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [sentSeq, g.seq]);

  const send = (a: hoppel.Action) => {
    setSentSeq(a.seq);
    onAction(a);
  };
  const canDraw = myTurn && !busy && g.phase === 'draw';
  const draw = () => canDraw && send({ type: 'draw', seq: g.seq });
  const canTurn = myTurn && !busy && g.phase === 'turn';
  const turn = () => canTurn && send({ type: 'turn', seq: g.seq });

  /** my rabbits that may hop now -> where they land */
  const choices = useMemo(() => {
    const m = new Map<number, { to: number; danger: boolean }>();
    if (!myTurn || busy || g.phase !== 'move' || !g.card || meIdx < 0) return m;
    const s = asState(g);
    for (const r of hoppel.movable(s)) {
      const path = hoppel.hopPath(s, meIdx, r, hoppel.hops(g.card));
      const to = path[path.length - 1];
      if (to !== undefined) m.set(r, { to, danger: g.open.includes(to) });
    }
    return m;
  }, [g, myTurn, busy, meIdx]);
  const move = (r: number) => choices.has(r) && send({ type: 'move', seq: g.seq, rabbit: r });

  // Space draws (or turns the acorn), 1–4 pick a rabbit
  const keys = useRef({ draw, move, turn });
  keys.current = { draw, move, turn };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        keys.current.draw();
        keys.current.turn();
      } else if (/^Digit[1-4]$/.test(e.code)) keys.current.move(Number(e.code.slice(5)) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // sounds, notices and the wait while the table plays the events
  const lastSeq = useRef(hp.eventsSeq);
  const wasMyTurn = useRef(myTurn);
  useEffect(() => {
    if (myTurn && g.phase === 'draw') showBanner('turn', 'Du bist dran!', 'Zieh eine Karte.');
    // once, when the game screen opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (lastSeq.current === hp.eventsSeq) return;
    lastSeq.current = hp.eventsSeq;
    const ms = hoppel.animTime(hp.events);
    if (ms > 0) {
      setShowing(true);
      // the HUD waits until the table has really finished (the rabbit has arrived), not just the estimate
      const stop = afterTable(ms, () => setShowing(false));
      for (const e of hp.events) {
        if (e.type === 'turned' && e.fell.length)
          setTimeout(() => {
            const mine = e.fell.filter((f) => f.player === myId).length;
            const others = e.fell.filter((f) => f.player !== myId);
            if (mine) showBanner('fell', 'Plumps!', mine === 1 ? 'Dein Hase ist ins Loch gefallen.' : `${mine} deiner Hasen sind ins Loch gefallen.`);
            if (others.length) toast(`Plumps! ${[...new Set(others.map((f) => name(f.player)))].join(', ')} verliert einen Hasen.`);
          }, hoppel.HP_ANIM.turn);
        else if (e.type === 'moved' && e.fell)
          setTimeout(() => (e.player === myId ? showBanner('fell', 'Plumps!', 'Oh nein – dein Hase ist ins Loch gehoppelt.') : toast(`${name(e.player)} hoppelt ins Loch!`)), e.path.length * hoppel.HP_ANIM.hop + hoppel.HP_ANIM.draw);
        else if (e.type === 'out') setTimeout(() => toast(e.player === myId ? 'Du hast keine Hasen mehr – du bist raus.' : `${name(e.player)} ist raus.`), ms);
        else if (e.type === 'reshuffled') toast('Der Stapel ist leer – die Karten werden neu gemischt.');
        else if (e.type === 'won') setTimeout(() => play(e.player === myId ? 'finish' : 'gameOver'), ms);
      }
      if (myTurn && !wasMyTurn.current)
        afterTable(ms, () => {
          play('yourTurn');
          showBanner('turn', 'Du bist dran!', 'Zieh eine Karte.');
        });
      wasMyTurn.current = myTurn;
      return stop;
    }
    let stopTurn: (() => void) | undefined;
    if (myTurn && !wasMyTurn.current)
      stopTurn = afterTable(0, () => {
        play('yourTurn');
        showBanner('turn', 'Du bist dran!', 'Zieh eine Karte.');
      });
    wasMyTurn.current = myTurn;
    return stopTurn;
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hp.eventsSeq]);

  async function copyInvite() {
    const link = roomLink(room.code);
    if (await copyText(link)) toast.success('Link kopiert', { description: 'Schick ihn an deine Mitspieler.' });
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }

  const out = !!me?.out;
  const status = !playing
    ? ''
    : showing && !myTurn
      ? `${cur?.name ?? '?'} ist dran …`
      : showing && myTurn && g.phase === 'draw'
        ? 'Gleich bist du dran …'
      : out
        ? `Du bist raus – ${cur?.name ?? '?'} ist dran.`
        : myTurn
          ? g.phase === 'draw'
            ? `Du bist dran! Zieh eine Karte${HAS_KEYS ? ' (Leertaste)' : ''}.`
            : g.phase === 'turn'
              ? `Eichel dreht! Dreh sie – ${HAS_KEYS ? 'klick die Eichel oder drück die Leertaste' : 'tipp die Eichel an'}.`
              : '' // picking a rabbit: no bar over the rabbits
          : g.phase === 'turn'
            ? `${cur?.name ?? '?'} muss die Eichel drehen …`
            : `${cur?.name ?? '?'} ist dran.`;
  const winner = g.players.find((p) => p.id === g.winner);

  return (
    <div className="hp-game">
      <div className="hp-game__scene">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <Suspense fallback={null}>
            <HpScene onReady={onSceneReady} game={g} events={hp.events} eventsSeq={hp.eventsSeq} myId={myId} choices={choices} onMove={move} canDraw={canDraw} onDraw={draw} canTurn={canTurn} onTurn={turn} />
          </Suspense>
          <GameLoading game="hoppel" show={!sceneReady} />
        </SceneBoundary>
      </div>

      <div className="hp-hud__top">
        <span />
        <div className="hp-hud__row">
          {hostTab && <HostChip />}
          <TopDownButton />
          <SoundToggle />
          <LeaveButton onLeave={onLeave} confirm={playing} />
        </div>
      </div>

      {/* one stump slice: room code, rules and the players with the rabbits they have left */}
      <section className="hp-board">
        <header className="hp-board__head">
          <button
            className="hp-chip hp-top-code"
            aria-disabled={playing || undefined}
            onClick={playing ? undefined : copyInvite}
            title={playing ? 'Raumcode · neue Spieler kommen erst nach dieser Runde dazu' : 'Einladungslink kopieren'}
          >
            {!playing && <LinkIcon size={13} />}
            {room.code}
          </button>
          <button className="hp-chip" onClick={() => setRules(true)}>
            <AcornIcon size={15} /> Regeln
          </button>
        </header>
        <ul className="hp-players">
          {g.players.map((p, i) => {
            const left = p.rabbits.filter((r) => r !== hoppel.FELL).length;
            return (
              <li key={p.id} className="hp-player" data-current={(playing && i === g.current) || undefined} data-out={p.out || undefined} style={{ ['--pc' as string]: p.color }}>
                <span className="hp-player__log" aria-hidden />
                <span className="hp-player__name truncate">
                  {p.name}
                  {p.id === myId && <small> · Du</small>}
                </span>
                <span className="hp-player__bunnies" aria-label={`${left} Hasen übrig`}>
                  {p.out ? (
                    <small>raus</small>
                  ) : (
                    <AnimatePresence initial={false}>
                      {p.rabbits.map((r, k) =>
                        r === hoppel.FELL ? null : (
                          <motion.i key={k} exit={{ opacity: 0, y: 10, scale: 0.5, transition: { duration: 0.35, ease: EASE_OUT } }}>
                            <RabbitIcon size={14} />
                          </motion.i>
                        ),
                      )}
                    </AnimatePresence>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <AnimatePresence mode="wait">
        {banner && (
          <motion.div
            key={banner.id}
            className="hp-banner"
            data-kind={banner.kind}
            role="status"
            initial={{ y: -160, rotate: -5 }}
            animate={{ y: 0, rotate: [-5, 3, -1.5, 0] }}
            exit={{ y: -170, opacity: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
            transition={{ type: 'spring', duration: 0.7, bounce: 0.4, rotate: { duration: 0.9 } }}
            style={{ ['--pc' as string]: banner.kind === 'turn' ? (me?.color ?? '#e8b43a') : '#c2412f' }}
          >
            <span className="hp-banner__icon">{banner.kind === 'turn' ? <RabbitIcon size={30} /> : <HoleIcon />}</span>
            <span className="hp-banner__text">
              <b>{banner.text}</b>
              <small>{banner.sub}</small>
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="hp-hud__bottom">
        {playing && status && (
          <motion.div layout transition={{ layout: { duration: 0.35, ease: EASE_OUT } }} className="hp-status" data-mine={myTurn || undefined} style={{ ['--pc' as string]: cur?.color ?? '#fff' }}>
            <span className="hp-status__chip">
              <RabbitIcon size={14} />
            </span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={status}
                className="hp-status__text"
                initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
                transition={{ duration: 0.3, ease: EASE_OUT }}
              >
                {status}
              </motion.span>
            </AnimatePresence>
          </motion.div>
        )}
        <div className="hp-actions">
          <AnimatePresence mode="popLayout">
            {g.phase !== 'draw' && g.phase !== 'gameOver' && g.card && !showing && (
              <motion.img key={`card-${g.seq}`} src={cardUrl(g.card)} alt={CARD_TEXT[g.card]} className="hp-card" initial={{ opacity: 0, y: 30, rotate: -8, scale: 0.8 }} animate={{ opacity: 1, y: 0, rotate: -4, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.9 }} transition={SPRING} />
            )}
            {canDraw && (
              <motion.button key="draw" className="hp-pill hp-pill--go" onClick={draw} initial={{ opacity: 0, y: 16, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }} transition={{ type: 'spring', duration: 0.4, bounce: 0.4 }} whileTap={{ scale: 0.95 }}>
                Karte ziehen
                {HAS_KEYS && <kbd>Leertaste</kbd>}
              </motion.button>
            )}
            {canTurn && (
              <motion.button key="turn" className="hp-pill hp-pill--acorn" onClick={turn} initial={{ opacity: 0, y: 16, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }} transition={{ type: 'spring', duration: 0.4, bounce: 0.4 }} whileTap={{ scale: 0.95, rotate: -6 }}>
                <AcornIcon size={22} />
                Eichel drehen
                {HAS_KEYS && <kbd>Leertaste</kbd>}
              </motion.button>
            )}
            {choices.size > 0 && (
              <motion.div key="pick" className="hp-pick" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={SPRING}>
                {me!.rabbits.map((pos, r) => {
                  const c = choices.get(r);
                  if (!c) return null;
                  return (
                    <motion.button key={r} className="hp-pick__btn" data-danger={c.danger || undefined} onClick={() => move(r)} whileTap={{ scale: 0.94 }} style={{ ['--pc' as string]: me!.color }}>
                      <b>{r + 1}</b>
                      <span>
                        {pos === 0 ? 'Wiese' : pos} → {c.to >= hoppel.TOP ? 'Eichel!' : c.to}
                      </span>
                      {c.danger && <small>Loch!</small>}
                    </motion.button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>{rules && <HpRules key="rules" onClose={() => setRules(false)} />}</AnimatePresence>

      <AnimatePresence>
        {g.phase === 'gameOver' && !showing && (
          <motion.div className="hp-over-veil" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.6 } }} exit={{ opacity: 0 }}>
            <motion.div
              className="hp-over hp-stump"
              style={{ ['--pc' as string]: winner?.color ?? '#e8b43a' }}
              initial={{ y: 24, scale: 0.9, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1, transition: { delay: 0.6, type: 'spring', duration: 0.5, bounce: 0.35 } }}
            >
              <div className="hp-stump__top">
              <motion.span className="hp-over__acorn" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0, transition: { delay: 0.85, type: 'spring', duration: 0.6, bounce: 0.5 } }}>
                <AcornIcon size={56} />
              </motion.span>
              <p className="hp-over__eyebrow">Spielende</p>
              <p className="hp-over__title">{g.winner === myId ? 'Du hast die Eichel erreicht!' : `${winner?.name ?? '?'} gewinnt!`}</p>
              <div className="hp-over__actions">
                {isHost ? (
                  <button className="hp-pill hp-pill--go" onClick={onAgain}>
                    Nochmal spielen
                  </button>
                ) : (
                  <span className="muted small">Warten, bis der Host neu startet…</span>
                )}
                <button className="hp-pill" onClick={onLeave}>
                  Verlassen
                </button>
              </div>
              </div>
              <StumpSide />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function HoleIcon() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
      <ellipse cx="16" cy="22" rx="13" ry="6" fill="#2a1207" stroke="#9a4f24" strokeWidth="2.5" />
      <path d="M11 5l1.6 7M21 4l-1.2 8M16 2.5v9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}
