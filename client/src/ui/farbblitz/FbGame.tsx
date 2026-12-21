// Farbblitz game screen: the 3D table plus a small HUD (whose turn, draw / keep, the "Farbblitz!"
// call, catching players who forgot to call, the colour picker for wild cards, game over).
// Play / draw / pass carry game.seq; while one is in flight the controls wait for the answer.

import { CoinLine } from '../MatchCoins';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import { farbblitz, type RoomInfo } from '@tabletop/shared';
import type { FbRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import podiumUrl from '../../audio/farbblitz/dreifachblitz.mp3?url';
import { prepareTrack, startTrack } from '../../audio/track';
import musicUrl from '../../audio/farbblitz/music.mp3?url';

/** the music sits softly behind the cards */
const MUSIC_GAIN = 0.42;
import { CheckIcon, CodeTip, copyText, EASE_OUT, HAS_KEYS, HostChip, LinkIcon, SPRING, XIcon } from '../common';
import { FLAT_VIEW } from '../../scene/quality';
import { roomLink } from '../../net/session';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { FbRules } from './FbRules';
import { FbConfetti } from './FbConfetti';
import { HARSH_LOOK } from './fbLook';
import { BAR_LINE, BAR_THEME, CornerBar } from '../CornerBar';

type Card = farbblitz.Card;
type View = farbblitz.View;
type FbColor = farbblitz.FbColor;

/** same look as the lobby's buttons; the colours come from the --b-* variables on the game root */
const ACTION =
  '![border:2px_solid_#1b1d2e] ![background:linear-gradient(180deg,_var(--b-1),_var(--b-2))] !text-[color:var(--b-ink)] !font-[900] !italic ![box-shadow:0_3px_0_var(--b-lip),_0_10px_18px_-10px_rgba(0,_0,_0,_0.7)] hover:![filter:brightness(1.07)] active:![transform:translateY(3px)] active:![box-shadow:0_0_0_var(--b-lip)]';
const FbScene = lazy(() =>
  FLAT_VIEW ? import('./FbFlat').then((m) => ({ default: m.FbFlat })) : import('../../scene/farbblitz/FbScene').then((m) => ({ default: m.FbScene })),
);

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
  /** I played my last card: finished, the others play on */
  const done = !!me?.done;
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

  // The three guitar stabs match the podium cards at 1.10, 1.32 and 1.54 seconds.
  const podium = g.phase === 'gameOver';
  useEffect(() => {
    if (podium) return startTrack(podiumUrl, 0.58, 0.02, false);
    prepareTrack(podiumUrl);
    return startTrack(musicUrl, MUSIC_GAIN, 4);
  }, [podium]);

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

  // a wild card on the table is played: nothing else can be chosen, only its colour
  const playable = useMemo(() => new Set(myTurn && !busy && !wild ? g.hand.filter((c) => canPlay(g, c)).map((c) => c.id) : []), [g, myTurn, busy, wild]);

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
  const draw = () => myTurn && !busy && !wild && g.drawn === null && !g.roulette && send({ type: 'draw', seq: g.seq });
  const pass = () => myTurn && !busy && g.drawn !== null && send({ type: 'pass', seq: g.seq });

  // Space draws (like clicking the draw pile), Escape takes a 7 back
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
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

  // phones: big short-lived banner (the small status pill is easy to miss)
  const [flashMsg, setFlashMsg] = useState<{ key: number; text: string; sub?: string } | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flash = (text: string, sub?: string) => {
    setFlashMsg({ key: Date.now(), text, sub });
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashMsg(null), 1800);
  };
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
        if (FLAT_VIEW && e.player !== myId) flash(`${name(e.player)}: Farbblitz!`, 'Nur noch eine Karte!');
      } else if (e.type === 'finished') {
        // the last card of someone while the others play on (the end of the game has its own sound)
        if (g.phase === 'playing') {
          play(e.player === myId ? 'finish' : 'cheer');
          toast(e.player === myId ? `Geschafft! Du bist ${e.place}.` : `${name(e.player)} ist fertig – Platz ${e.place}`);
        }
      } else if (e.type === 'swapped' || e.type === 'rotated') play('whoosh');
      else if (e.type === 'out') {
        play('capture');
        toast(e.player === myId ? `Raus! Du hattest ${e.count} Karten.` : `${name(e.player)} ist raus (${e.count} Karten).`);
      }
    }
    if (myTurn && !wasMyTurn.current) {
      play('yourTurn');
      if (FLAT_VIEW) flash('Du bist dran!');
    }
    wasMyTurn.current = myTurn;
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fb.eventsSeq]);

  // the permanent phone notice: what I have to do right now
  const noFit = FLAT_VIEW && playing && myTurn && !busy && !wild && !seven && g.drawn === null && !g.roulette && playable.size === 0;
  const bigNote = flashMsg ?? (noFit ? (g.pending > 0 ? { key: -1, text: `+${g.pending} auf dich!`, sub: `Tipp auf den Stapel und zieh ${g.pending}.` } : { key: -2, text: 'Keine Karte passt!', sub: 'Tipp auf den Stapel und zieh eine.' }) : null);
  const canCall = playing && !!me && !out && me.count === 1 && !me.called;
  const pendingText = g.pendingKind ? DRAW_LABEL[g.pendingKind] : '+2';
  const exposed = done ? [] : g.players.filter((p) => p.exposed && p.id !== myId);
  const status = !playing
    ? ''
    : dealing
      ? 'Die Karten werden gemischt und verteilt …'
      : out
        ? `Du bist raus – ${cur?.name ?? '?'} ist dran.`
        : done
          ? `Du bist ${me?.place}. – ${cur?.name ?? '?'} ist dran, die anderen spielen weiter.`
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
    <div className={`${harsh ? HARSH_LOOK : ''} fb-game fixed inset-0 overflow-hidden [--b-1:#ffe066] [--b-2:#ffb800] [--b-ink:#1b1d2e] [--b-lip:#9a6a00] data-[mode=gnadenlos]:[--b-1:#ff6b5e] data-[mode=gnadenlos]:[--b-2:#d8281d] data-[mode=gnadenlos]:[--b-ink:#fff] data-[mode=gnadenlos]:[--b-lip:#7a1009]`} data-mode={g.mode}>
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
        {/* one card for everything on the left: code, rules and who holds how many cards */}
        <section
          className={`pointer-events-auto w-[228px] p-[9px] rounded-[18px] [border:2px_solid_var(--bar-line,var(--bar-edge))] [background:var(--bar-bg)] [box-shadow:inset_0_0_0_3px_var(--bar-deep),0_4px_0_var(--bar-drop),0_18px_36px_-18px_rgba(0,0,0,0.85)] [color:#fff8ec] max-[640px]:w-[164px] max-[640px]:p-[6px] ${harsh ? BAR_THEME.gnadenlos : BAR_THEME.farbblitz}`}
          aria-label="Spieler"
        >
          <header className="relative z-[2] flex items-center justify-between gap-[6px] pb-[7px] [border-bottom:1px_solid_color-mix(in_srgb,var(--bar-edge)_35%,transparent)]">
            {/* nobody new can join a running game: the invite link only copies between rounds */}
            <button
              className="fb-top-btn fb-top-code group relative p-[0_8px]!"
              data-static={playing || undefined}
              aria-disabled={playing || undefined}
              onClick={playing ? undefined : copyInvite}
            >
              {!playing && <LinkIcon size={14} />}
              <span className="fb-top-code__cards inline-flex gap-[3px]" aria-label={`Raum ${room.code}`}>
                {room.code.split('').map((ch, i) => (
                  <i key={i} style={{ ['--cc' as string]: ['#e0413a', '#f2b51d', '#2f9e5b', '#2f6fd6'][i % 4] }}>
                    {ch}
                  </i>
                ))}
              </span>
              <CodeTip playing={playing} className={harsh ? '[--code-bg:radial-gradient(120%_140%_at_50%_0%,_#4a1712,_#170606_80%)] [--code-line:#f5c518] [--code-head:#ff8a7e]' : '[--code-bg:radial-gradient(120%_140%_at_50%_0%,_#1f6a47,_#0e3624_80%)] [--code-line:#5a3a22] [--code-head:#ffd23a]'} />
            </button>
            <button className="fb-top-btn p-[0_10px]! max-[640px]:w-[36px] max-[640px]:justify-center max-[640px]:p-0!" onClick={() => setRules(true)} aria-label="Regeln">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
                <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
              </svg>
              <span className="max-[640px]:hidden">Regeln</span>
            </button>
          </header>
          <ul className={`m-0 mt-[6px] grid gap-[2px] p-0 [list-style:none] ${FLAT_VIEW ? "hidden" : ""}`}>
            {g.players.map((p) => {
              const turn = playing && cur?.id === p.id;
              return (
                <li key={p.id} className={`relative isolate flex items-center gap-[8px] min-h-[30px] px-[8px] rounded-[10px] text-[13px] font-[700] [transition:opacity_0.3s_ease] max-[640px]:text-[11.5px] max-[640px]:gap-[5px] max-[640px]:px-[5px] ${p.out ? 'opacity-45' : p.done ? 'opacity-80' : ''}`} data-turn={turn || undefined}>
                  {turn && <motion.span layoutId="fb-turn" className="absolute inset-0 -z-10 rounded-[10px] [background:color-mix(in_srgb,var(--bar-edge)_20%,transparent)] [box-shadow:inset_0_0_0_1px_color-mix(in_srgb,var(--bar-edge)_55%,transparent)]" transition={{ type: 'spring', duration: 0.5, bounce: 0.2 }} />}
                  <i className="size-[11px] flex-none rounded-full [box-shadow:0_0_0_1.5px_#fff8ec]" style={{ background: p.color }} />
                  <span className="truncate">{p.id === myId ? `${p.name} (du)` : p.name}</span>
                  {p.out ? (
                    <b className="ml-auto [color:#ff9a8e]">Raus</b>
                  ) : p.done ? (
                    <b className="ml-auto [color:#ffd23a]">{p.place}. Platz</b>
                  ) : (
                    <span className="ml-auto inline-flex items-center gap-[5px] [font-variant-numeric:tabular-nums]" aria-label={`${p.count} ${p.count === 1 ? 'Karte' : 'Karten'}`}>
                      <i className="block w-[10px] h-[14px] rounded-[2.5px] [background:linear-gradient(160deg,#fff8ec,#e8d3a8)] [box-shadow:-3px_1px_0_-0.5px_#c9a86f,0_1px_2px_rgba(0,0,0,0.5)]" aria-hidden />
                      <NumberFlow value={p.count} />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        <CornerBar className={harsh ? BAR_THEME.gnadenlos : BAR_THEME.farbblitz}>
          {hostTab && (
            <>
              <HostChip compact />
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <SoundToggle bar />
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={playing} compact />
        </CornerBar>
      </div>


      {/* big prompts right above my hand */}
      {FLAT_VIEW && (
        <div className="pointer-events-none absolute inset-x-0 z-[46] grid justify-items-center [top:calc(var(--safe-t,0px)+27%)]">
          <AnimatePresence mode="wait">
            {bigNote && (
              <motion.div
                key={bigNote.key}
                className="fb-status glass !grid max-w-[min(340px,calc(100vw-32px))] justify-items-center !gap-[2px] !rounded-[20px] !p-[12px_26px] text-center"
                initial={{ opacity: 0, y: 14, scale: 0.85 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95, transition: { duration: 0.16 } }}
                transition={{ type: 'spring', duration: 0.4, bounce: 0.35 }}
              >
                <strong className="text-[22px] font-[900] italic leading-[1.1] [color:var(--b-1)]">{bigNote.text}</strong>
                {bigNote.sub && <span className="text-[14px] font-[600] opacity-[0.85]">{bigNote.sub}</span>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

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
                  .filter((p) => p.id !== myId && !p.out && !p.done)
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
        {/* a drawn card can be played or kept: the button sits right above my hand, under the call */}
        <AnimatePresence>
          {myTurn && g.drawn !== null && !wild && !seven && (
            <motion.div
              key="keep"
              className="mt-[10px] grid justify-items-center gap-[8px]"
              initial={{ opacity: 0, y: 24, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.18 } }}
              transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            >
              <button className={`fb-pill-btn pointer-events-auto !flex-col !gap-[2px] !p-[10px_32px] ${FLAT_VIEW ? "" : ACTION}`} disabled={busy} onClick={pass}>
                <span className="flex items-center gap-[8px] text-[20px] leading-[1.1]">
                  <CheckIcon size={20} />
                  Behalten
                </span>
                <small className="text-[12px] font-[700] opacity-70">oder die gezogene Karte spielen</small>
              </button>
            </motion.div>
          )}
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
            {seven && (
              <button
                className={`fb-pill-btn ${ACTION}`}
                onClick={() => {
                  setSeven(null);
                }}
              >
                Andere Karte
              </button>
            )}
            <span className="fb-me glass inline-flex items-center gap-[7px] p-[8px_14px] rounded-[999px] text-[14px] font-[700] [color:#fff8ec] [background:rgba(22,_14,_10,_0.88)] [border-color:rgba(255,_240,_220,_0.16)]" style={{ ['--pc' as string]: me.color }}>
              <i />
              {out ? (
                'Du · Raus'
              ) : done ? (
                `Du · ${me.place}. Platz`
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
          <motion.div className="fb-over-veil" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.8 } }} exit={{ opacity: 0, transition: { duration: 0.25, delay: 0 } }}>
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
              {/* the top three as a fan of place cards, the winner in front and highest */}
              <div className="flex justify-center items-end h-[132px] m-[0_16px_6px]" aria-hidden>
                {[1, 0, 2].filter((i) => g.ranking[i]).map((i) => {
                  const p = g.players.find((x) => x.id === g.ranking[i]);
                  const tilt = i === 0 ? 0 : i === 1 ? -9 : 9;
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 40, rotate: 0 }}
                      animate={{ opacity: 1, y: i === 0 ? -10 : 0, rotate: tilt, transition: { delay: 1.1 + (2 - i) * 0.22, type: 'spring', duration: 0.55, bounce: 0.4 } }}
                      style={{ ['--pc' as string]: p?.color, zIndex: 3 - i }}
                      className={`grid content-center justify-items-center gap-[2px] flex-none rounded-[12px] [border:3px_solid_#fff8ec] [background:linear-gradient(160deg,color-mix(in_srgb,var(--pc)_88%,#fff),var(--pc))] [box-shadow:0_10px_22px_-8px_#000a] [color:#fff] ${i === 0 ? 'w-[84px] h-[118px] m-[0_-8px]' : 'w-[70px] h-[96px] m-[0_-8px]'}`}
                    >
                      <span className={`${i === 0 ? 'text-[40px]' : 'text-[30px]'} font-[900] leading-none [text-shadow:0_2px_0_#0004]`}>{i === 0 ? '★' : i + 1}</span>
                      <span className="max-w-[90%] truncate text-[11px] font-[800] [text-shadow:0_1px_0_#0006]">{p?.name}</span>
                    </motion.div>
                  );
                })}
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
                        {i === 0 ? 'Sieg' : p?.out ? 'Raus' : p?.done ? 'Fertig' : `${p?.count ?? 0} ${p?.count === 1 ? 'Karte' : 'Karten'}`}
                      </span>
                    </motion.li>
                  );
                })}
              </ol>
              <CoinLine className="!px-[16px] [color:#fff8ec]" />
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
