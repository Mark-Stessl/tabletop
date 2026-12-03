// Farbblitz game screen: the 3D table plus a small HUD (whose turn, draw / keep, the "Farbblitz!"
// call, catching players who forgot to call, the colour picker for wild cards, game over).
// Play / draw / pass carry game.seq; while one is in flight the controls wait for the answer.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { farbblitz, type RoomInfo } from '@tabletop/shared';
import type { FbRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { startMusic, stopMusic } from '../../audio/music';
import { say } from '../../audio/voice';
import { EASE_OUT, HostChip, SPRING } from '../common';
import { LeaveButton } from '../Game';
import { SceneBoundary, SceneLoading } from '../LazyScene';

type Card = farbblitz.Card;
type View = farbblitz.View;
type FbColor = farbblitz.FbColor;

const FbScene = lazy(() => import('../../scene/farbblitz/FbScene').then((m) => ({ default: m.FbScene })));

/** a request the host never answered unlocks the controls again */
const BUSY_TIMEOUT_MS = 6000;

interface Props {
  room: RoomInfo;
  fb: FbRoomState & { game: View };
  error: RoomError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAction: (a: farbblitz.Action) => void;
  onAgain: () => void;
  onLeave: () => void;
}

/** the engine's canPlay, on a view */
function canPlay(g: View, c: Card): boolean {
  if (g.phase !== 'playing') return false;
  if (g.drawn !== null) return c.id === g.drawn;
  if (g.pending > 0) return c.kind === g.pendingKind;
  if (c.kind === 'wild' || c.kind === 'wild4') return true;
  const top = g.top[g.top.length - 1];
  if (!top) return true;
  return c.color === g.activeColor || (c.kind === top.kind && (c.kind !== 'num' || c.n === top.n));
}

export function FbGame({ room, fb, error, myId, isHost, hostTab, onAction, onAgain, onLeave }: Props) {
  const g = fb.game;
  const meIdx = g.players.findIndex((p) => p.id === myId);
  const me = meIdx >= 0 ? g.players[meIdx]! : null;
  const cur = g.players[g.current];
  const playing = g.phase === 'playing';
  const myTurn = playing && !!me && cur?.id === me.id;
  const [sentSeq, setSentSeq] = useState(-1);
  const [wild, setWild] = useState<Card | null>(null);
  /** while the cards are being dealt nobody can play yet */
  const [dealing, setDealing] = useState(false);
  const busy = sentSeq === g.seq || dealing;
  const name = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?';

  // party music while the table is open
  useEffect(() => {
    startMusic();
    return stopMusic;
  }, []);

  // a rejected or lost request unlocks the controls
  useEffect(() => setSentSeq(-1), [error?.id]);
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => setSentSeq(-1), BUSY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [busy]);
  // the picker belongs to this turn only
  useEffect(() => {
    if (!myTurn) setWild(null);
    else if (wild && !g.hand.some((c) => c.id === wild.id)) setWild(null);
  }, [myTurn, wild, g.hand]);

  const playable = useMemo(() => new Set(myTurn && !busy ? g.hand.filter((c) => canPlay(g, c)).map((c) => c.id) : []), [g, myTurn, busy]);

  const send = (a: farbblitz.Action) => {
    if ('seq' in a) setSentSeq(a.seq);
    onAction(a);
  };
  const playCard = (c: Card, color?: FbColor) => {
    if (!myTurn || busy) return;
    if ((c.kind === 'wild' || c.kind === 'wild4') && !color) {
      setWild(c);
      return;
    }
    // a picked wild card stays placed until the table shows it played
    send({ type: 'play', seq: g.seq, card: c.id, ...(color ? { color } : {}) });
  };
  const draw = () => myTurn && !busy && g.drawn === null && send({ type: 'draw', seq: g.seq });
  const pass = () => myTurn && !busy && g.drawn !== null && send({ type: 'pass', seq: g.seq });

  // Space draws (like clicking the draw pile), Escape takes a wild card back
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') return setWild(null);
      if (e.code !== 'Space' || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      e.preventDefault();
      drawRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // sounds and notices for what just happened
  const lastSeq = useRef(fb.eventsSeq);
  const wasMyTurn = useRef(myTurn);
  useEffect(() => {
    if (lastSeq.current === fb.eventsSeq) return;
    lastSeq.current = fb.eventsSeq;
    for (const e of fb.events) {
      if (e.type === 'dealt') {
        setDealing(true);
        setTimeout(() => setDealing(false), farbblitz.dealTime(e.players.length * e.count));
      }
      if (e.type === 'played' || e.type === 'drew') play('card');
      else if (e.type === 'caught') {
        play('capture');
        toast(e.player === myId ? 'Erwischt! Du ziehst 2 Karten.' : `${name(e.by)} erwischt ${name(e.player)}!`, {
          description: e.player === myId ? 'Ruf bei deiner vorletzten Karte „Farbblitz!“.' : undefined,
        });
      } else if (e.type === 'won') {
        play(e.player === myId ? 'finish' : 'gameOver');
        setTimeout(() => say(e.player === myId ? 'Gewonnen! Glückwunsch!' : `${name(e.player)} gewinnt!`), 900);
      }
    }
    if (myTurn && !wasMyTurn.current) play('yourTurn');
    wasMyTurn.current = myTurn;
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fb.eventsSeq]);

  const canCall = playing && !!me && me.count <= 2 && !me.called;
  const exposed = g.players.filter((p) => p.exposed && p.id !== myId);
  const status = !playing
    ? ''
    : dealing
      ? 'Die Karten werden gemischt und verteilt …'
      : wild
        ? 'Tipp auf eine Farbe, die aus der Karte springt.'
      : myTurn
      ? g.pending > 0
        ? `+${g.pending} auf dich! Leg eine ${g.pendingKind === 'draw2' ? '+2' : '+4'} drauf oder zieh ${g.pending} (Stapel oder Leertaste).`
        : g.drawn !== null
          ? 'Die gezogene Karte passt – ausspielen oder behalten?'
          : 'Du bist dran – leg eine passende Karte oder zieh (Stapel oder Leertaste).'
      : `${cur?.name ?? '?'} ist dran${g.deciding ? ' (hat gezogen)' : ''}`;

  return (
    <div className="fb-game">
      <div className="fb-game__scene">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <SceneLoading />
          <Suspense fallback={null}>
            <FbScene
              game={g}
              events={fb.events}
              eventsSeq={fb.eventsSeq}
              myId={myId}
              playable={playable}
              onPlay={(c) => playCard(c)}
              onDraw={draw}
              canDraw={myTurn && !busy && g.drawn === null && !wild}
              wild={wild}
              onPickColor={(color) => wild && playCard(wild, color)}
            />
          </Suspense>
        </SceneBoundary>
      </div>

      <div className="fb-hud__top">
        <LeaveButton onLeave={onLeave} confirm={playing} />
        <div className="fb-hud__top-end">
          <span className="fb-hud__code glass">{room.code}</span>
          {hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      <div className="fb-hud__bottom">
        <AnimatePresence>
          {exposed.map((p) => (
            <motion.button
              key={p.id}
              className="btn fb-catch"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={SPRING}
              onClick={() => onAction({ type: 'catch', target: p.id })}
            >
              Erwischt! {p.name} hat nicht gerufen
            </motion.button>
          ))}
        </AnimatePresence>
        {playing && (
          <motion.div
            layout
            transition={{ layout: { duration: 0.35, ease: EASE_OUT } }}
            className="fb-status glass"
            data-mine={myTurn || undefined}
            style={{ ['--pc' as string]: cur?.color ?? '#fff' }}
          >
            {/* the player's colour as a little lightning chip */}
            <motion.span layout="position" className="fb-status__chip">
              <svg viewBox="0 0 48 48" aria-hidden>
                <path d="M28 4 10 27h12l-4 17 20-25H26Z" />
              </svg>
            </motion.span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={status}
                className="fb-status__text"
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
        {playing && me && (
          <div className="fb-actions">
            {canCall && (
              <button className="btn fb-call" data-urgent={me.count === 1 || (myTurn && me.count === 2) || undefined} onClick={() => onAction({ type: 'call' })}>
                Farbblitz!
              </button>
            )}
            {wild && (
              <button className="btn btn--secondary" onClick={() => setWild(null)}>
                Andere Karte
              </button>
            )}
            {myTurn && g.drawn !== null && (
              <button className="btn btn--secondary" disabled={busy} onClick={pass}>
                Behalten
              </button>
            )}
            <span className="fb-me glass" style={{ ['--pc' as string]: me.color }}>
              <i />
              Du · {me.count} {me.count === 1 ? 'Karte' : 'Karten'}
              {me.called && me.count <= 2 && <b>Farbblitz!</b>}
            </span>
          </div>
        )}
      </div>

      <AnimatePresence>
        {g.phase === 'gameOver' && (
          <motion.div className="fb-over-veil" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.8 } }} exit={{ opacity: 0 }}>
            <motion.div className="fb-over glass" initial={{ y: 16, scale: 0.96 }} animate={{ y: 0, scale: 1, transition: { delay: 0.8, duration: 0.3, ease: EASE_OUT } }}>
              <p className="fb-over__title">{g.ranking[0] === myId ? 'Gewonnen!' : `${name(g.ranking[0] ?? '')} gewinnt!`}</p>
              <ol className="fb-over__list">
                {g.ranking.map((id, i) => {
                  const p = g.players.find((x) => x.id === id);
                  return (
                    <li key={id} data-me={id === myId || undefined}>
                      <span className="fb-over__place">{i + 1}.</span>
                      <span className="fb-over__dot" style={{ background: p?.color }} />
                      <span className="fb-over__name">{p?.name}</span>
                      <span className="fb-over__left">{i === 0 ? '🏆' : `${p?.count ?? 0} Karten`}</span>
                    </li>
                  );
                })}
              </ol>
              <div className="fb-over__actions">
                {isHost ? (
                  <button className="btn btn--primary" onClick={onAgain}>
                    Nochmal spielen
                  </button>
                ) : (
                  <span className="muted small">Warten, bis der Host neu startet…</span>
                )}
                <button className="btn btn--ghost" onClick={onLeave}>
                  Verlassen
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
