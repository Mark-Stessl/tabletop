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
import { copyText, EASE_OUT, HAS_KEYS, HostChip, LinkIcon, SPRING, XIcon } from '../common';
import { roomLink } from '../../net/session';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { FbRules } from './FbRules';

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

/** the engine's rule, on a view */
const canPlay = (g: View, c: Card): boolean => farbblitz.fits({ ...g, open: g.top[g.top.length - 1] }, c);

const DRAW_LABEL: Record<farbblitz.DrawKind, string> = { draw2: '+2', wild4: '+4', wild4r: '+4', wild6: '+6', wild10: '+10' };

export function FbGame({ room, fb, error, myId, isHost, hostTab, onAction, onAgain, onLeave }: Props) {
  const g = fb.game;
  const [sceneReady, onSceneReady] = useSceneReady();
  const meIdx = g.players.findIndex((p) => p.id === myId);
  const me = meIdx >= 0 ? g.players[meIdx]! : null;
  const cur = g.players[g.current];
  const playing = g.phase === 'playing';
  const myTurn = playing && !!me && cur?.id === me.id;
  const [sentSeq, setSentSeq] = useState(-1);
  const [wild, setWild] = useState<Card | null>(null);
  /** Gnadenlos: a 7 waiting for the player to swap with */
  const [seven, setSeven] = useState<Card | null>(null);
  const harsh = g.mode === 'gnadenlos';
  const out = !!me?.out;
  // the rulebook opens from the "Regeln" button
  const [rules, setRules] = useState(false);
  // the hint pill can be switched off (and back on in the rulebook)
  const [hints, setHintsState] = useState(() => {
    try {
      return localStorage.getItem('fb-hints') !== 'off';
    } catch {
      return true;
    }
  });
  const setHints = (on: boolean) => {
    setHintsState(on);
    try {
      localStorage.setItem('fb-hints', on ? 'on' : 'off');
    } catch {
      /* private mode */
    }
  };
  const closeRules = () => setRules(false);
  async function copyInvite() {
    const link = roomLink(room.code);
    if (await copyText(link)) toast.success('Link kopiert', { description: 'Schick ihn an deine Mitspieler.' });
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }
  // Gnadenlos: from 20 cards a heartbeat, faster and louder the closer you get to being out
  const danger = harsh && !out && g.phase === 'playing' && !!me && me.count >= farbblitz.MERCY_LIMIT - 5 ? Math.min(1, (me.count - (farbblitz.MERCY_LIMIT - 6)) / 5) : 0;
  const beat = Math.round(1900 - 500 * danger);
  useEffect(() => {
    if (!danger) return;
    const t = setInterval(() => play('heartbeat', { strength: danger }), beat);
    play('heartbeat', { strength: danger });
    return () => clearInterval(t);
  }, [danger, beat]);
  /** a Farbroulette hit me: I name the colour on the wheel */
  const rouletteMine = myTurn && g.roulette;
  const openCard = g.top[g.top.length - 1] ?? null;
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
    if (!myTurn) {
      setWild(null);
      setSeven(null);
    } else {
      if (wild && !g.hand.some((c) => c.id === wild.id)) setWild(null);
      if (seven && !g.hand.some((c) => c.id === seven.id)) setSeven(null);
    }
  }, [myTurn, wild, seven, g.hand]);

  const playable = useMemo(() => new Set(myTurn && !busy ? g.hand.filter((c) => canPlay(g, c)).map((c) => c.id) : []), [g, myTurn, busy]);

  const send = (a: farbblitz.Action) => {
    if ('seq' in a) setSentSeq(a.seq);
    onAction(a);
  };
  const playCard = (c: Card, color?: FbColor, target?: string) => {
    if (!myTurn || busy) return;
    if (farbblitz.needsColor(c.kind) && !color) {
      setWild(c);
      return;
    }
    // Gnadenlos: a 7 first asks who to swap with (not needed when it is the last card)
    if (harsh && c.kind === 'num' && c.n === 7 && g.hand.length > 1 && !target) {
      setSeven(c);
      return;
    }
    setSeven(null);
    // a picked wild card stays placed until the table shows it played
    send({ type: 'play', seq: g.seq, card: c.id, ...(color ? { color } : {}), ...(target ? { target } : {}) });
  };
  const pickRoulette = (color: FbColor) => rouletteMine && !busy && send({ type: 'roulette', seq: g.seq, color });
  const draw = () => myTurn && !busy && g.drawn === null && !g.roulette && send({ type: 'draw', seq: g.seq });
  const pass = () => myTurn && !busy && g.drawn !== null && send({ type: 'pass', seq: g.seq });

  // Space draws (like clicking the draw pile), Escape takes a wild card back
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setWild(null);
        setSeven(null);
        return;
      }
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
      } else if (e.type === 'called' || e.type === 'lastCard') {
        play('cheer');
      } else if (e.type === 'won') {
        play(e.player === myId ? 'finish' : 'gameOver');
      } else if (e.type === 'swapped' || e.type === 'rotated') play('whoosh');
      else if (e.type === 'out') {
        play('capture');
        toast(e.player === myId ? `Raus! Du hattest ${e.count} Karten.` : `${name(e.player)} ist raus (${e.count} Karten).`);
      }
    }
    if (myTurn && !wasMyTurn.current) play('yourTurn');
    wasMyTurn.current = myTurn;
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fb.eventsSeq]);

  const canCall = playing && !!me && !out && me.count <= 2 && !me.called;
  const pendingText = g.pendingKind ? DRAW_LABEL[g.pendingKind] : '+2';
  const exposed = g.players.filter((p) => p.exposed && p.id !== myId);
  const status = !playing
    ? ''
    : dealing
      ? 'Die Karten werden gemischt und verteilt …'
      : out
        ? `Du bist raus – ${cur?.name ?? '?'} ist dran.`
        : wild
          ? 'Tipp auf eine Farbe, die aus der Karte springt.'
          : seven
            ? 'Mit wem tauschst du deine Hand?'
            : rouletteMine
              ? 'Farbroulette! Nenn eine Farbe – du ziehst, bis sie kommt.'
              : myTurn
                ? g.pending > 0
                  ? harsh
                    ? `+${g.pending} auf dich! Leg ${pendingText} oder mehr drauf oder zieh ${g.pending} – danach darfst du noch legen.`
                    : `+${g.pending} auf dich! Leg eine ${pendingText} drauf oder zieh ${g.pending} – danach darfst du noch legen.`
                  : g.drawn !== null
                    ? 'Die gezogene Karte passt – ausspielen oder behalten?'
                    : `Du bist dran! Leg eine passende Karte oder zieh${harsh ? ', bis eine passt' : ''}${HAS_KEYS ? ' (Leertaste)' : ''}.`
                : `${cur?.name ?? '?'} ist dran${g.roulette ? ' (Farbroulette)' : g.deciding ? ' (hat gezogen)' : ''}`;

  return (
    <div className="fb-game" data-mode={g.mode}>
      <div className="fb-game__scene">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <Suspense fallback={null}>
            <FbScene
              onReady={onSceneReady}
              game={g}
              events={fb.events}
              eventsSeq={fb.eventsSeq}
              myId={myId}
              playable={playable}
              onPlay={(c) => playCard(c)}
              onDraw={draw}
              canDraw={myTurn && !busy && g.drawn === null && !wild && !seven && !g.roulette}
              wild={rouletteMine ? openCard : wild}
              onPickColor={(color) => (rouletteMine ? pickRoulette(color) : wild && playCard(wild, color))}
            />
          </Suspense>
          <GameLoading game="farbblitz" show={!sceneReady} />
        </SceneBoundary>
      </div>

      <div className="fb-hud__top">
        <div className="fb-hud__top-end">
          {/* nobody new can join a running game: the invite link only copies between rounds */}
          <button
            className="fb-top-btn fb-top-code"
            data-static={playing || undefined}
            aria-disabled={playing || undefined}
            onClick={playing ? undefined : copyInvite}
            title={playing ? 'Raumcode · neue Spieler kommen erst nach dieser Runde dazu' : 'Einladungslink kopieren'}
          >
            {!playing && <LinkIcon size={14} />}
            <span className="fb-top-code__cards" aria-label={`Raum ${room.code}`}>
              {room.code.split('').map((ch, i) => (
                <i key={i} style={{ ['--cc' as string]: ['#e0413a', '#f2b51d', '#2f9e5b', '#2f6fd6'][i % 4] }}>
                  {ch}
                </i>
              ))}
            </span>
          </button>
          <button className="fb-top-btn" onClick={() => setRules(true)}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
              <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
            </svg>
            Regeln
          </button>
        </div>
        <div className="fb-hud__top-end">
          {hostTab && <HostChip />}
          <SoundToggle />
          <LeaveButton onLeave={onLeave} confirm={playing} />
        </div>
      </div>

      {/* big prompts right above my hand */}
      <div className="fb-prompt">
        <AnimatePresence mode="popLayout">
          {seven ? (
            <motion.div
              key="swap"
              className="fb-swap"
              initial={{ opacity: 0, y: 24, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.9, transition: { duration: 0.15 } }}
              transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
            >
              <p className="fb-swap__title">Tauschen! Mit wem?</p>
              <div className="fb-swap__row">
                {g.players
                  .filter((p) => p.id !== myId && !p.out)
                  .map((p, i) => (
                    <motion.button
                      key={p.id}
                      className="fb-swap__who"
                      style={{ ['--pc' as string]: p.color }}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.06 + i * 0.05, type: 'spring', duration: 0.35, bounce: 0.3 }}
                      onClick={() => playCard(seven, undefined, p.id)}
                    >
                      <i />
                      <span>{p.name}</span>
                      <b>{p.count} Karten</b>
                    </motion.button>
                  ))}
              </div>
            </motion.div>
          ) : canCall ? (
            <motion.button
              key="call"
              className="fb-call"
              data-urgent={me!.count === 1 || (myTurn && me!.count === 2) || undefined}
              initial={{ opacity: 0, y: 24, scale: 0.7, rotate: -4 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: -2 }}
              exit={{ opacity: 0, scale: 1.25, filter: 'blur(6px)', transition: { duration: 0.2 } }}
              transition={{ type: 'spring', duration: 0.45, bounce: 0.4 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => onAction({ type: 'call' })}
            >
              <svg viewBox="0 0 48 48" aria-hidden>
                <path d="M28 4 10 27h12l-4 17 20-25H26Z" />
              </svg>
              Farbblitz!
              <small>{me!.count === 1 ? 'Jetzt rufen – sonst erwischt man dich!' : 'Ruf es, bevor du die vorletzte Karte legst'}</small>
            </motion.button>
          ) : null}
        </AnimatePresence>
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
        {playing && hints && (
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
            <button
              className="fb-status__x"
              aria-label="Hinweise ausblenden"
              title="Hinweise ausblenden"
              onClick={() => {
                setHints(false);
                toast('Hinweise ausgeblendet', { description: 'Unter „Regeln“ kannst du sie wieder einschalten.' });
              }}
            >
              <XIcon size={12} />
            </button>
          </motion.div>
        )}
        {playing && me && (
          <div className="fb-actions">
            {(wild || seven) && (
              <button
                className="fb-pill-btn"
                onClick={() => {
                  setWild(null);
                  setSeven(null);
                }}
              >
                Andere Karte
              </button>
            )}
            {myTurn && g.drawn !== null && (
              <button className="fb-pill-btn" data-accent disabled={busy} onClick={pass}>
                Behalten
              </button>
            )}
            <span className="fb-me glass" style={{ ['--pc' as string]: me.color }}>
              <i />
              {out ? 'Du · Raus' : `Du · ${me.count}${harsh ? ` / ${farbblitz.MERCY_LIMIT}` : ''} ${me.count === 1 ? 'Karte' : 'Karten'}`}
              {me.called && me.count <= 2 && <b>Farbblitz!</b>}
            </span>
          </div>
        )}
      </div>

      <AnimatePresence>
        {danger > 0 && (
          <motion.div
            key="danger"
            className="fb-danger"
            aria-hidden
            style={{ ['--beat' as string]: `${beat}ms`, ['--level' as string]: String(0.55 + 0.45 * danger) }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.6 } }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>{rules && <FbRules key="rules" mode={g.mode} hints={hints} onHints={setHints} onClose={closeRules} />}</AnimatePresence>

      <AnimatePresence>
        {g.phase === 'gameOver' && (
          <motion.div className="fb-over-veil" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.8 } }} exit={{ opacity: 0 }}>
            <motion.div
              className="fb-over"
              style={{ ['--pc' as string]: g.players.find((x) => x.id === g.ranking[0])?.color ?? '#ffd23a' }}
              initial={{ y: 24, scale: 0.9, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1, transition: { delay: 0.8, type: 'spring', duration: 0.5, bounce: 0.3 } }}
            >
              <div className="fb-over__hero">
                <motion.span
                  className="fb-over__bolt"
                  initial={{ scale: 0, rotate: -30 }}
                  animate={{ scale: 1, rotate: -8, transition: { delay: 1, type: 'spring', duration: 0.5, bounce: 0.5 } }}
                >
                  <svg viewBox="0 0 48 48" aria-hidden>
                    <path d="M28 4 10 27h12l-4 17 20-25H26Z" />
                  </svg>
                </motion.span>
                <p className="fb-over__eyebrow">{g.mode === 'gnadenlos' ? 'Gnadenlos · Spielende' : 'Spielende'}</p>
                <p className="fb-over__title">{g.ranking[0] === myId ? 'Gewonnen!' : `${name(g.ranking[0] ?? '')} gewinnt!`}</p>
              </div>
              <ol className="fb-over__list">
                {g.ranking.map((id, i) => {
                  const p = g.players.find((x) => x.id === id);
                  return (
                    <motion.li
                      key={id}
                      data-me={id === myId || undefined}
                      data-place={i < 3 ? i + 1 : undefined}
                      style={{ ['--pc' as string]: p?.color }}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0, transition: { delay: 1.05 + i * 0.07, duration: 0.3, ease: EASE_OUT } }}
                    >
                      <span className="fb-over__place">{i + 1}</span>
                      <span className="fb-over__dot" />
                      <span className="fb-over__name">
                        {p?.name}
                        {id === myId && <small>Du</small>}
                      </span>
                      <span className="fb-over__left" data-out={(i > 0 && p?.out) || undefined}>
                        {i === 0 ? 'Sieg' : p?.out ? 'Raus' : `${p?.count ?? 0} ${p?.count === 1 ? 'Karte' : 'Karten'}`}
                      </span>
                    </motion.li>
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
                <button className="fb-pill-btn" onClick={onLeave}>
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
