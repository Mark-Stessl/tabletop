// Farbblitz game screen: the 3D table plus a small HUD (whose turn, draw / keep, the "Farbblitz!"
// call, catching players who forgot to call, the colour picker for wild cards, game over).
// Play / draw / pass carry game.seq; while one is in flight the controls wait for the answer.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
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
import { FbConfetti } from './FbConfetti';
import { HOST_LOOK } from './fbLook';

type Card = farbblitz.Card;
type View = farbblitz.View;
type FbColor = farbblitz.FbColor;

/** same look as the lobby's buttons; the colours come from the --b-* variables on the game root */
const ACTION =
  '![border:2px_solid_#1b1d2e] ![background:linear-gradient(180deg,_var(--b-1),_var(--b-2))] !text-[color:var(--b-ink)] !font-[900] !italic ![box-shadow:0_3px_0_var(--b-lip),_0_10px_18px_-10px_rgba(0,_0,_0,_0.7)] hover:![filter:brightness(1.07)] active:![transform:translateY(3px)] active:![box-shadow:0_0_0_var(--b-lip)]';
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
      } else if (e.type === 'lastCard') {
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

  const canCall = playing && !!me && !out && me.count === 1 && !me.called;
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
    <div className={`${HOST_LOOK} fb-game fixed inset-0 overflow-hidden [--b-1:#ffe066] [--b-2:#ffb800] [--b-ink:#1b1d2e] [--b-lip:#9a6a00] data-[mode=gnadenlos]:[--b-1:#ff6b5e] data-[mode=gnadenlos]:[--b-2:#d8281d] data-[mode=gnadenlos]:[--b-ink:#fff] data-[mode=gnadenlos]:[--b-lip:#7a1009]`} data-mode={g.mode}>
      <div className="absolute inset-0">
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

      <div className="fb-hud__top absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] [right:calc(var(--safe-r)_+_12px)] flex justify-between items-start pointer-events-none z-[40]">
        <div className="flex items-center gap-[8px]">
          {/* nobody new can join a running game: the invite link only copies between rounds */}
          <button
            className="fb-top-btn fb-top-code group relative p-[0_10px_0_12px]!"
            data-static={playing || undefined}
            aria-disabled={playing || undefined}
            onClick={playing ? undefined : copyInvite}
            aria-describedby="fb-code-tip"
          >
            {!playing && <LinkIcon size={14} />}
            <span className="fb-top-code__cards inline-flex gap-[3px]" aria-label={`Raum ${room.code}`}>
              {room.code.split('').map((ch, i) => (
                <i key={i} style={{ ['--cc' as string]: ['#e0413a', '#f2b51d', '#2f9e5b', '#2f6fd6'][i % 4] }}>
                  {ch}
                </i>
              ))}
            </span>
            <span
              id="fb-code-tip"
              role="tooltip"
              className="pointer-events-none absolute left-0 top-[calc(100%_+_10px)] z-[50] whitespace-nowrap rounded-[14px] p-[9px_14px] text-left text-[13px] font-[700] [color:#fff8ec] [border:2px_solid_#5a3a22] [background:radial-gradient(120%_160%_at_50%_0%,_#1f6a47,_#0e3624_80%)] [box-shadow:0_4px_0_#3c2716,_0_14px_26px_-14px_rgba(0,_0,_0,_0.85)] opacity-0 -translate-y-[6px] [transition:opacity_0.25s_var(--ease-out),_translate_0.25s_var(--ease-out)] group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 [.fb-game[data-mode=gnadenlos]_&]:[background:radial-gradient(120%_160%_at_50%_0%,_#4a1712,_#170606_80%)] [.fb-game[data-mode=gnadenlos]_&]:[border-color:#f5c518]"
            >
              <b className="block italic [color:var(--b-1)]">{playing ? 'Runde läuft' : 'Einladen'}</b>
              {playing ? 'Neue Spieler kommen erst in der nächsten Runde dazu' : 'Klick kopiert den Einladungslink'}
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
        <div className="flex items-center gap-[8px]">
          {hostTab && <HostChip />}
          <SoundToggle />
          <LeaveButton onLeave={onLeave} confirm={playing} />
        </div>
      </div>

      {/* while it is my turn the edge of the screen glows, strongest behind my hand */}
      <AnimatePresence>
        {myTurn && (
          <motion.div key="turn-glow" className="pointer-events-none absolute inset-0" aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }}>
            <motion.div
              className="h-full [box-shadow:inset_0_-110px_120px_-60px_var(--b-2),_inset_0_-5px_0_var(--b-1),_inset_0_0_110px_-45px_var(--b-2)]"
              animate={{ opacity: [0.55, 1, 0.55] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* big prompts right above my hand */}
      <div className="fb-prompt absolute left-[50%] [bottom:calc(var(--safe-b)_+_41%)] [transform:translateX(-50%)] z-[45] grid [justify-items:center] w-[min(640px,_calc(100vw_-_24px))] pointer-events-none">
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
              <p className="m-[0] [font-size:clamp(26px,_5vw,_40px)] font-[900] [letter-spacing:-0.01em] [color:#ffd23a] [text-shadow:0_3px_0_#7a4a00,_0_0_24px_rgba(255,_200,_40,_0.6)] [transform:rotate(-2deg)]">Tauschen! Mit wem?</p>
              <div className="flex flex-wrap justify-center gap-[10px]">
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
              className={`fb-call ${harsh ? '![background:linear-gradient(180deg,_#ff6b5e,_#d8281d)] !text-white [&_svg]:!fill-white ![box-shadow:0_6px_0_#7a1009,_0_20px_50px_-10px_rgba(255,_40,_20,_0.85)]' : ''}`}
              data-urgent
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

      <div className="fb-hud__bottom absolute left-[50%] [bottom:calc(var(--safe-b)_+_14px)] [transform:translateX(-50%)] flex flex-col items-center gap-[8px] w-[min(560px,_calc(100vw_-_24px))] pointer-events-none z-[40]">
        <AnimatePresence>
          {exposed.map((p) => (
            <motion.button
              key={p.id}
              className={`btn fb-catch ${ACTION}`}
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
            className="fb-status glass !text-[15px] !font-[700] !py-[10px] !pl-[16px] !pr-[12px] !gap-[13px]"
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
                {/* "Headline! What to do." reads as two lines */}
                {status.includes('! ') ? (
                  <>
                    <strong className="block text-[17px] font-[900] italic [color:var(--b-1)]">{status.slice(0, status.indexOf('! ') + 1)}</strong>
                    <span className="block text-[13px] font-[600] opacity-[0.85]">{status.slice(status.indexOf('! ') + 2)}</span>
                  </>
                ) : (
                  status
                )}
              </motion.span>
            </AnimatePresence>
            <button
              className="grid [place-items:center] [flex:none] w-[24px] h-[24px] [border:none] rounded-[50%] [background:transparent] [color:rgba(255,_248,_236,_0.5)] cursor-pointer [transition:background_0.15s,_color_0.15s] hover:[background:rgba(255,_255,_255,_0.1)] hover:[color:#fff8ec]"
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
          <div className="flex flex-wrap justify-center items-center gap-[8px]">
            {(wild || seven) && (
              <button
                className={`fb-pill-btn ${ACTION}`}
                onClick={() => {
                  setWild(null);
                  setSeven(null);
                }}
              >
                Andere Karte
              </button>
            )}
            {myTurn && g.drawn !== null && (
              <button className={`fb-pill-btn ${ACTION}`} disabled={busy} onClick={pass}>
                Behalten
              </button>
            )}
            <span className="fb-me glass inline-flex items-center gap-[7px] p-[8px_14px] rounded-[999px] text-[14px] font-[700] [color:#fff8ec] [background:rgba(22,_14,_10,_0.88)] [border-color:rgba(255,_240,_220,_0.16)]" style={{ ['--pc' as string]: me.color }}>
              <i />
              {out ? (
                'Du · Raus'
              ) : (
                <span>
                  Du · <NumberFlow value={me.count} />
                  {harsh ? ` / ${farbblitz.MERCY_LIMIT}` : ''} {me.count === 1 ? 'Karte' : 'Karten'}
                </span>
              )}
              {me.called && me.count === 1 && <b>Farbblitz!</b>}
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
            <FbConfetti delay={1.1 + (g.ranking.length - 1) * 0.22} />
            <motion.div
              className="fb-over"
              style={{ ['--pc' as string]: g.players.find((x) => x.id === g.ranking[0])?.color ?? '#ffd23a' }}
              initial={{ y: 24, scale: 0.9, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1, transition: { delay: 0.8, type: 'spring', duration: 0.5, bounce: 0.3 } }}
            >
              <div className="relative p-[26px_22px_20px] text-center [background:radial-gradient(120%_90%_at_50%_0%,_color-mix(in_srgb,_var(--pc)_55%,_transparent),_transparent_70%),_linear-gradient(180deg,_color-mix(in_srgb,_var(--pc)_22%,_#1b130e),_#1b130e)]">
                <motion.span
                  className="fb-over__bolt"
                  initial={{ scale: 0, rotate: -30 }}
                  animate={{ scale: 1, rotate: -8, transition: { delay: 1, type: 'spring', duration: 0.5, bounce: 0.5 } }}
                >
                  <svg viewBox="0 0 48 48" aria-hidden>
                    <path d="M28 4 10 27h12l-4 17 20-25H26Z" />
                  </svg>
                </motion.span>
                <p className="m-[0] text-[11px] font-[700] [letter-spacing:0.16em] uppercase [color:rgba(255,_248,_236,_0.6)]">{g.mode === 'gnadenlos' ? 'Gnadenlos · Spielende' : 'Spielende'}</p>
                <p className="m-[4px_0_0] [font-family:var(--font-display)] text-[30px] font-[800] [color:#fff8ec] [text-shadow:0_2px_16px_color-mix(in_srgb,_var(--pc)_70%,_transparent)]">{g.ranking[0] === myId ? 'Gewonnen!' : `${name(g.ranking[0] ?? '')} gewinnt!`}</p>
              </div>
              <ol className="fb-over__list [list-style:none] m-[4px_16px_16px] p-[0] grid gap-[6px]">
                {g.ranking.map((id, i) => {
                  const p = g.players.find((x) => x.id === id);
                  return (
                    <motion.li
                      key={id}
                      data-me={id === myId || undefined}
                      data-place={i < 3 ? i + 1 : undefined}
                      style={{ ['--pc' as string]: p?.color }}
                      className={i === 0 ? '!py-[13px] !text-[17px] [box-shadow:0_8px_22px_-10px_var(--pc)]' : undefined}
                      initial={{ opacity: 0, x: -28, scale: 0.94 }}
                      animate={{ opacity: 1, x: 0, scale: 1, transition: { delay: 1.05 + (g.ranking.length - 1 - i) * 0.22, type: 'spring', duration: 0.45, bounce: i === 0 ? 0.45 : 0.2 } }}
                    >
                      <span className="fb-over__place grid [place-items:center] w-[26px] h-[26px] [flex:none] rounded-[50%] [background:rgba(255,_255,_255,_0.08)] [color:rgba(255,_248,_236,_0.7)] text-[13px] font-[900]">{i + 1}</span>
                      <span className="w-[10px] h-[10px] [flex:none] rounded-[50%] [background:var(--pc)] [box-shadow:0_0_10px_var(--pc)]" />
                      <span className="fb-over__name [flex:1] min-w-[0] font-[700] [color:#fff8ec]">
                        {p?.name}
                        {id === myId && <small>Du</small>}
                      </span>
                      <span className="fb-over__left p-[2px_9px] rounded-[999px] [background:rgba(255,_255,_255,_0.07)] text-[12px] font-[700] [color:rgba(255,_248,_236,_0.7)] data-[out]:[background:rgba(255,_90,_78,_0.16)] data-[out]:[color:#ff7a6e]" data-out={(i > 0 && p?.out) || undefined}>
                        {i === 0 ? 'Sieg' : p?.out ? 'Raus' : `${p?.count ?? 0} ${p?.count === 1 ? 'Karte' : 'Karten'}`}
                      </span>
                    </motion.li>
                  );
                })}
              </ol>
              <div className="flex justify-between items-center gap-[8px] m-[0_16px]">
                {isHost ? (
                  <button className={`btn btn--primary ${ACTION}`} onClick={onAgain}>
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
