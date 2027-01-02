// Game screen: full-screen 3D scene + glass HUD (players, turn, dice, status, roll button),
// keyboard shortcuts, capture/finish toasts and the game-over podium.

import { useHolding } from '../net/loading';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePaced } from './usePaced';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import type { Color, DiceThrow, GameEvent, GameState, RoomInfo } from '@tabletop/shared';
import { ACTION_INFO, boardColors, boatsToWin, type ActionKind } from '@tabletop/shared';
import { BUOY_ICONS } from '../scene/buoyArt';
import { sendDicePose, subscribeDicePose, usePreroll } from '../net/diceLink';
import { LazyGameScene } from './LazyScene';
import { FLAT_VIEW } from '../scene/quality';
import { SoundToggle } from '../audio/SoundToggle';
import { TopDownButton } from './TopDownButton';
import { play } from '../audio/sound';
import { prepareTrack, startTrack } from '../audio/track';
import musicUrl from '../audio/mensch/music.mp3?url';
import victoryUrl from '../audio/mensch/kurs-auf-sieg.mp3?url';

/** the music sits softly behind the dice and pawns */
const MUSIC_GAIN = 0.42;
import { GameOver } from './GameOver';
import { CodeTip, BotIcon, COLOR_HEX, DoorIcon, EASE_OUT, homeCount, HostChip, nameOf, pc, SPRING, CrownIcon } from './common';
import { BAR_ICON, BAR_LINE, BAR_THEME, CornerBar } from './CornerBar';
import { MnRules } from './MnRules';

interface Props {
  room: RoomInfo;
  state: GameState;
  events: GameEvent[];
  eventsVersion: number;
  myColor: Color | null;
  playerId: string | null;
  /** this tab runs the room */
  hostTab: boolean;
  /** `t` = the recorded physical throw (null/absent: plain roll) */
  onRoll: (t?: DiceThrow) => void;
  onMove: (piece: number) => void;
  onAgain?: () => void;
  onLeave: () => void;
}

interface Reveal {
  value: number;
  color: Color;
}

/** if the scene never reports onDiceSettled, show the number anyway (a physical throw lasts up to
 *  THROW_MAX_SECONDS, plus the pick-up gesture) */
const SETTLE_FALLBACK_MS = 14000;
/** a throw that the host never answered (lost message, rejected roll) unlocks the die again */
const THROW_STUCK_MS = 15000;
const FLASH_MS = 1800;
/** how long a big badge stays (matches the fb-badge animations in styles.css) */
const BADGE_MS = 1900;

interface Badge {
  key: number;
  text: string;
  sub?: string;
  color: string;
  /** a pawn in the player's colour, a die for the roll-off, or a buoy's sign */
  icon?: 'pawn' | 'die' | ActionKind;
}

export function Game({ room, state: newest, events: newestEvents, eventsVersion: newestVersion, myColor, playerId, hostTab, onRoll, onMove, onAgain, onLeave }: Props) {
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [rolling, setRolling] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [sentVersion, setSentVersion] = useState(-1);
  const [overlayHidden, setOverlayHidden] = useState(false);
  const [rules, setRules] = useState(false);
  const closeRules = useCallback(() => setRules(false), []);
  /** the die is in my hand or flying from my throw, before the host's 'rolled' arrived */
  const [throwing, setThrowing] = useState(false);
  /** bumped to make the die throw itself (Roll button / Space) */
  const [autoThrow, setAutoThrow] = useState(0);
  const preroll = usePreroll();
  const pendingRoll = useRef<Reveal | null>(null);
  /** 'no move' message waiting for the die to rest */
  const pendingFlash = useRef<string | null>(null);
  const fallbackTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  /** the colour whose die is still flying (its roll-off value stays hidden until it lands) */
  const [airborne, setAirborne] = useState<Color | null>(null);
  // big badges ("Du bist dran!", roll-off results), one after another
  const [badge, setBadge] = useState<Badge | null>(null);
  const badgeQ = useRef<Badge[]>([]);
  const badgeOn = useRef(false);
  const badgeKey = useRef(0);
  /** badges waiting for the die to come to rest */
  const waitBadges = useRef<Badge[]>([]);
  /** the roll-off winner badge already says it's my turn */
  const skipTurnBadge = useRef(false);
  /** the roll-off results stay in the player list a moment after it is decided */
  const [openingDone, setOpeningDone] = useState<{ rolls: Partial<Record<Color, number>>; winner: Color } | null>(null);
  useEffect(() => {
    if (!openingDone) return;
    const t = setTimeout(() => setOpeningDone(null), 6000);
    return () => clearTimeout(t);
  }, [openingDone]);
  const pushBadge = useCallback((b: Omit<Badge, 'key'>) => {
    badgeQ.current.push({ ...b, key: ++badgeKey.current });
    if (badgeOn.current) return;
    badgeOn.current = true;
    setBadge(badgeQ.current.shift()!);
  }, []);
  const queueBadge = useCallback(
    (b: Omit<Badge, 'key'>) => (pendingRoll.current ? waitBadges.current.push({ ...b, key: 0 }) : pushBadge(b)),
    [pushBadge],
  );
  useEffect(() => {
    if (!badge) return;
    const t = setTimeout(() => {
      const next = badgeQ.current.shift() ?? null;
      badgeOn.current = !!next;
      setBadge(next);
    }, BADGE_MS);
    return () => clearTimeout(t);
  }, [badge]);

  /** the scene is still playing moves (a bot's piece walking): my turn waits for it */
  const animRef = useRef(false);
  const holding = useHolding();
  const [animating, setAnimating] = useState(false);
  const onAnimatingChange = useCallback((b: boolean) => {
    animRef.current = b;
    setAnimating(b);
  }, []);
  // what is on screen: a quick bot waits its turn until the last move has been played out
  const latest = useMemo(() => ({ state: newest, events: newestEvents, eventsVersion: newestVersion }), [newest, newestEvents, newestVersion]);
  const { state, events, eventsVersion } = usePaced(latest, animating, animRef);
  const turnBadgeShown = useRef(false);

  /** my own boat on a buoy: say what it does (other players' buoys only show their word on the board) */
  const onAction = useCallback(
    (hit: { action: ActionKind; color: Color; done: boolean }) => {
      if (hit.color !== myColor || !hit.done) return;
      const info = ACTION_INFO[hit.action];
      pushBadge({ icon: hit.action, text: `${info.name}!`, sub: info.short, color: info.color });
    },
    [myColor, pushBadge],
  );

  const current = state.players[state.turn];
  const playing = state.phase === 'playing';
  const myTurn = playing && !!myColor && current?.color === myColor;
  const waitingForServer = sentVersion === state.version;
  // a die still in the air (the last try of the player before me) lands first
  const settling = myTurn && animating && state.dice === null && !throwing && !rolling;
  const canRoll = myTurn && state.dice === null && !holding && !waitingForServer && !throwing && !rolling && !settling;
  const canMove = myTurn && state.dice !== null && state.legalMoves.length > 0 && !rolling && !waitingForServer;

  const showFlash = useCallback((text: string) => {
    setFlash(text);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), FLASH_MS);
  }, []);

  const revealRoll = useCallback((value?: number) => {
    clearTimeout(fallbackTimer.current);
    const p = pendingRoll.current;
    pendingRoll.current = null;
    if (p) setReveal({ value: value ?? p.value, color: p.color });
    setRolling(false);
    setAirborne(null);
    const waiting = waitBadges.current;
    waitBadges.current = [];
    waiting.forEach(pushBadge);
    const f = pendingFlash.current;
    pendingFlash.current = null;
    if (f) showFlash(f);
  }, [showFlash, pushBadge]);

  // soft folk music while the game runs, the victory tune once the podium is up
  const over = state.phase === 'finished';
  useEffect(() => {
    if (over) return startTrack(victoryUrl, 0.7, 0.02, false);
    prepareTrack(victoryUrl);
    return startTrack(musicUrl, MUSIC_GAIN, 4);
  }, [over]);

  // react to what just happened
  useEffect(() => {
    if (!events.length) return;
    const st = state;
    // timers outlive the next snapshot (bots act fast); cleared on unmount only
    const timers = timersRef.current;
    for (const ev of events) {
      if (ev.type === 'rolled') {
        if (ev.color === myColor) setThrowing(false);
        pendingRoll.current = { value: ev.value, color: ev.color };
        setRolling(true);
        setAirborne(ev.color);
        clearTimeout(fallbackTimer.current);
        fallbackTimer.current = setTimeout(() => revealRoll(), SETTLE_FALLBACK_MS);
      } else if (ev.type === 'captured') {
        const by = nameOf(st, ev.by);
        const victim = nameOf(st, ev.color);
        const mine = ev.color === myColor;
        const text = ev.shot
          ? mine ? `${by} trifft dich mit der Kanone!` : `Kanone! ${victim} muss in den Hafen`
          : mine ? `${by} wirft dich raus!` : `${by} wirft ${victim} raus!`;
        timers.push(
          setTimeout(
            () =>
              FLAT_VIEW
                ? queueBadge({ icon: 'pawn', text, sub: mine ? 'Zurück ins Haus – ärgere dich nicht.' : undefined, color: COLOR_HEX[ev.by] })
                : toast(text, {
                    icon: <ToastDots a={ev.by} b={ev.color} />,
                    description: mine ? 'Zurück ins Haus – ärgere dich nicht.' : undefined,
                  }),
            // the cannon's ball is still in the air a moment longer than a hop takes
            ev.shot ? 1100 : 450,
          ),
        );
      } else if (ev.type === 'finished') {
        const who = nameOf(st, ev.color);
        timers.push(
          setTimeout(
            () =>
              FLAT_VIEW
                ? queueBadge({ icon: 'pawn', text: ev.color === myColor ? `Geschafft – Platz ${ev.place}!` : `${who} ist fertig`, sub: ev.color === myColor ? undefined : `Platz ${ev.place}`, color: COLOR_HEX[ev.color] })
                : toast.success(ev.color === myColor ? `Geschafft – Platz ${ev.place}!` : `${who} ist fertig – Platz ${ev.place}`, {
                    icon: <ToastDots a={ev.color} />,
                  }),
            600,
          ),
        );
      } else if (ev.type === 'openingTie') {
        const names = ev.colors.map((c) => (c === myColor ? 'Du' : nameOf(st, c)));
        queueBadge({ icon: 'die', text: 'Gleichstand!', sub: `${names.join(' & ')}: beide ${ev.value} – nochmal würfeln`, color: '#f2b51d' });
      } else if (ev.type === 'openingWinner') {
        const me = ev.color === myColor;
        if (me) skipTurnBadge.current = true;
        setOpeningDone({ rolls: ev.rolls, winner: ev.color });
        queueBadge({ text: me ? 'Du fängst an!' : `${nameOf(st, ev.color)} fängt an!`, sub: `mit einer ${ev.value}`, color: COLOR_HEX[ev.color] });
      } else if (ev.type === 'noMove') {
        const text = ev.color === myColor ? 'Kein Zug möglich' : `${nameOf(st, ev.color)}: kein Zug möglich`;
        // wait for the die to come to rest before saying so
        if (pendingRoll.current) pendingFlash.current = text;
        else showFlash(text);
      }
    }
    // only when a new snapshot arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsVersion]);

  // the roll-off starts: say how it works
  useEffect(() => {
    const o = state.opening;
    if (o && Object.keys(o.rolls).length === 0 && o.contenders.length === state.players.length)
      pushBadge({ icon: 'die', text: 'Wer fängt an?', sub: 'Alle würfeln – die höchste Zahl beginnt', color: '#f2b51d' });
    // once, when the board opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // my turn starts: a big badge, like in Farbblitz
  useEffect(() => {
    if (!myTurn || !myColor) {
      turnBadgeShown.current = false;
      return;
    }
    // the previous player's piece is still on its way: wait until it has arrived
    if (turnBadgeShown.current || animRef.current || holding) return;
    turnBadgeShown.current = true;
    if (skipTurnBadge.current) {
      skipTurnBadge.current = false;
      return;
    }
    queueBadge({ text: 'Du bist dran!', sub: state.opening ? 'Würfle um den Start' : undefined, color: COLOR_HEX[myColor] });
    // only when my turn begins (and the moves before it have played)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myTurn, animating, holding]);

  useEffect(
    () => () => {
      clearTimeout(fallbackTimer.current);
      clearTimeout(flashTimer.current);
      timersRef.current.forEach(clearTimeout);
    },
    [],
  );

  useEffect(() => {
    if (state.phase !== 'finished') setOverlayHidden(false);
  }, [state.phase]);

  // the turn moved on (or the game ended) while a throw was under way: unlock
  useEffect(() => {
    if (!myTurn || state.dice !== null) setThrowing(false);
  }, [myTurn, state.dice]);
  useEffect(() => {
    if (!throwing) return;
    const t = setTimeout(() => setThrowing(false), THROW_STUCK_MS);
    return () => clearTimeout(t);
  }, [throwing]);

  /** Roll button / Space / tap: the die picks itself up and is thrown with a natural gesture */
  const roll = useCallback(() => {
    if (!canRoll) return;
    setAutoThrow((n) => n + 1);
  }, [canRoll]);

  const onThrowStart = useCallback(() => setThrowing(true), []);
  /** the scene recorded my throw (steered to the host's pre-rolled value): send it */
  const onThrow = useCallback(
    (t: DiceThrow | null) => {
      setSentVersion(state.version);
      onRoll(t ?? undefined);
    },
    [onRoll, state.version],
  );

  const move = useCallback(
    (piece: number) => {
      if (!canMove || !state.legalMoves.includes(piece)) return;
      setSentVersion(state.version);
      onMove(piece);
    },
    [canMove, onMove, state.legalMoves, state.version],
  );

  // keyboard: Space/Enter roll, 1–4 pick a piece
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (rules || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === ' ' || e.key === 'Enter') {
        // a button reached with Tab handles its own Enter/Space; one merely clicked before does not keep Space
        if (t?.tagName === 'BUTTON' && (e.key === 'Enter' || t.matches(':focus-visible'))) return;
        if (canRoll) {
          e.preventDefault();
          roll();
        }
      } else if (/^[1-4]$/.test(e.key)) {
        move(Number(e.key) - 1);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canRoll, roll, move, rules]);

  // status line
  let status: string;
  let tone: 'mine' | 'info' | 'warn' = 'info';
  const opening = playing ? state.opening : null;
  if (!playing) status = 'Spiel beendet';
  else if (opening && !flash) {
    if (rolling || throwing) status = 'Würfelt…';
    else if (myTurn) {
      tone = 'mine';
      status = opening.contenders.length < state.players.length ? 'Stechen – würfle nochmal!' : 'Würfle um den Start – die höchste Zahl beginnt!';
    } else status = current ? `${current.name} würfelt um den Start…` : '';
  } else if (flash) {
    status = flash;
    tone = 'warn';
  } else if (!myTurn) status = current ? `${current.name} ist dran${current.isBot ? ' …' : ''}` : '';
  else if (rolling && airborne && airborne !== myColor) status = `${nameOf(state, airborne)} würfelt…`;
  else if (settling) status = 'Gleich bist du dran …';
  else {
    tone = 'mine';
    if (rolling || throwing) status = 'Würfelt…';
    else if (state.dice === null) {
      if (reveal?.color === myColor && reveal.value === 6 && state.rollsLeft !== 3) status = state.extra ? 'Sechs und Möwe – du darfst zweimal würfeln!' : 'Nochmal würfeln – du hast eine 6!';
      else if (state.rollsLeft === 3) status = '3 Versuche für eine 6';
      else if (state.rollsLeft > 1) status = `Noch ${state.rollsLeft} Versuche für eine 6`;
      else status = 'Du bist dran – würfeln!';
    } else if (state.legalMoves.length) status = state.legalMoves.length === 1 ? 'Zieh deine Figur' : 'Wähle eine Figur';
    else status = 'Kein Zug möglich';
  }

  const showRollButton = canRoll && !flash;
  /** the small line on top of the turn plate */
  const eyebrow = !playing ? 'Ende' : opening ? 'Start' : myTurn ? 'Dein Zug' : 'Am Zug';

  return (
    <div className="game" data-my-turn={myTurn || undefined} style={myColor ? pc(myColor) : undefined}>
      <div className="game__scene">
        <LazyGameScene
          state={state}
          events={events}
          eventsVersion={eventsVersion}
          myColor={myColor}
          canMove={canMove}
          canRoll={canRoll}
          onPieceClick={move}
          onDiceClick={roll}
          onDiceSettled={revealRoll}
          onAction={onAction}
          preroll={myTurn && state.dice === null ? (preroll?.value ?? null) : null}
          autoThrow={autoThrow}
          onThrowStart={onThrowStart}
          onThrow={onThrow}
          onDicePose={sendDicePose}
          subscribeDicePose={subscribeDicePose}
          onAnimatingChange={onAnimatingChange}
        />
      </div>

      <div className="hud absolute inset-0 pointer-events-none p-[calc(var(--safe-t)_+_16px)_calc(var(--safe-r)_+_16px)_calc(var(--safe-b)_+_16px)_calc(var(--safe-l)_+_16px)]">
        <aside className="hud__players glass absolute [top:calc(var(--safe-t)_+_16px)] [left:calc(var(--safe-l)_+_16px)] w-[260px] p-[12px_8px_8px] max-[640px]:top-[0] max-[640px]:left-[0] max-[640px]:right-[0] max-[640px]:w-[auto] max-[640px]:p-[calc(var(--safe-t)_+_8px)_calc(var(--safe-r)_+_56px)_8px_calc(var(--safe-l)_+_8px)] max-[640px]:[border-radius:0_0_16px_16px] max-[640px]:[border-top:0]" aria-label="Spieler">
          <div className="hud__room flex items-center justify-between gap-[8px] p-[0_8px_8px] text-[12px] max-[640px]:p-[0_6px_4px]">
            <span className="group relative inline-block cursor-help max-[640px]:hidden">
              <span className="eyebrow">Raum</span> <span className="mono-code">{room.code}</span>
              <CodeTip playing className="[--code-bg:#0e3547] [--code-ink:#f4ead0] [--code-line:#a9693a] [--code-head:#ffc86b]" />
            </span>
            <button
              type="button"
              className="pointer-events-auto inline-flex items-center gap-[6px] h-[30px] p-[0_11px] rounded-full [border:1px_solid_#c98d55] [background:rgba(244,234,208,0.1)] [color:#f4ead0] text-[13px] font-[800] cursor-pointer [transition:background-color_0.15s_var(--ease-out),_transform_0.12s_var(--ease-out)] hover:[background:rgba(244,234,208,0.2)] active:[transform:scale(0.96)] max-[640px]:h-[28px] max-[640px]:p-[0_9px] max-[640px]:text-[12px]"
              onClick={() => setRules(true)}
              aria-expanded={rules}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 7C10 5 6.5 4.500 3 5v13c3.500-.5 7 0 9 2 2-2 5.500-2.500 9-2V5c-3.500-.5-7 0-9 2Zm0 0v13" />
              </svg>
              Regeln
            </button>
          </div>
          <ul>
            {state.players.map((p, i) => {
              const active = playing && i === state.turn;
              const place = state.ranking.indexOf(p.color);
              const home = homeCount(state, p.color);
              return (
                <li key={p.id} className="hud-player relative flex items-center gap-[10px] p-[8px_10px] rounded-[11px] min-w-[0] [transition:opacity_200ms_var(--ease-out)] data-[done]:opacity-[0.6] max-[640px]:[flex:none] max-[640px]:min-w-[0] max-[640px]:flex-row max-[640px]:items-center max-[640px]:gap-[6px] max-[640px]:p-[3px_6px] max-[640px]:rounded-[8px]" data-active={active || undefined} data-done={place >= 0 || undefined} style={pc(p.color)}>
                  {active && <motion.span layoutId="turn-highlight" className="hud-player__highlight" transition={SPRING} />}
                  <span className="hud-player__token relative w-[14px] h-[14px] [flex:none] rounded-[50%] [background:radial-gradient(circle_at_35%_30%,_color-mix(in_oklab,_var(--pc)_55%,_white),_var(--pc)_60%)] max-[640px]:w-[12px] max-[640px]:h-[12px]" aria-hidden />
                  <span className="hud-player__name truncate [flex:1] flex items-center gap-[6px] font-[600] text-[14px] max-[640px]:w-[auto] max-[640px]:justify-start max-[640px]:text-[12px] max-[640px]:gap-[3px]">
                    {p.name}
                    {p.id === playerId && <span className="tag tag--me [color:#2b1708] [background:var(--accent)]">Du</span>}
                    {p.isBot && (
                      <span className="tag p-[0_4px]!" title="Bot">
                        <BotIcon size={11} />
                      </span>
                    )}
                  </span>
                  {!p.isBot && !p.connected && <span className="conn-dot" title="Getrennt" />}
                  {opening ? (
                    <OpeningRoll
                      value={p.color === airborne ? undefined : opening.rolls[p.color]}
                      out={!opening.contenders.includes(p.color)}
                    />
                  ) : openingDone && playing ? (
                    <OpeningRoll
                      value={p.color === airborne ? undefined : openingDone.rolls[p.color]}
                      out={p.color !== openingDone.winner && p.color !== airborne}
                    />
                  ) : place >= 0 ? (
                    <span className="[font-family:var(--font-display)] font-[700] [color:var(--pc)]">{place + 1}.</span>
                  ) : (
                    <span className="hud-player__home inline-flex gap-[3px] [flex:none]" title={`${home} von ${boatsToWin(state)} im Ziel`} aria-label={`${home} von ${boatsToWin(state)} im Ziel`}>
                      {Array.from({ length: boatsToWin(state) }, (_, k) => (
                        <i key={k} data-on={k < home || undefined} />
                      ))}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </aside>

        <CornerBar className={`hud__corner absolute z-[5] [top:calc(var(--safe-t)_+_16px)] [right:calc(var(--safe-r)_+_16px)] max-[640px]:[top:calc(var(--safe-t)_+_10px)] max-[640px]:[right:calc(var(--safe-r)_+_8px)] ${BAR_THEME.mensch}`}>
          {hostTab && (
            <>
              <HostChip compact />
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <TopDownButton />
          <SoundToggle bar />
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={playing} compact />
        </CornerBar>

        <div className="hud__bottom absolute left-[50%] [bottom:calc(var(--safe-b)_+_18px)] [transform:translateX(-50%)] flex flex-col items-center w-[min(440px,_calc(100%_-_32px))] pointer-events-none max-[640px]:left-[0] max-[640px]:right-[0] max-[640px]:bottom-[0] max-[640px]:[transform:none] max-[640px]:w-[auto] max-[640px]:p-[0_calc(var(--safe-r)_+_12px)_calc(var(--safe-b)_+_12px)_calc(var(--safe-l)_+_12px)]">
          {/* one plate: the die, whose turn it is, and the button always in the same spot */}
          <motion.div layout transition={{ layout: { duration: 0.3, ease: EASE_OUT } }} className="hud__status glass w-full grid gap-[12px] p-[12px_14px_14px] !rounded-[24px] [transition:border-color_250ms_var(--ease-out)] data-[tone=warn]:![border-color:#d9822b]" data-tone={tone}>
            <motion.div layout="position" className="flex items-center gap-[14px]">
              <span className="flex-none [&>.dice-tile]:!size-[58px] [&>.dice-tile]:!rounded-[15px] [&>.dice-tile]:!text-[30px]">
                <DiceTile reveal={reveal} rolling={rolling} />
              </span>
              <span className="grid flex-1 min-w-[0]">
                <span className="flex items-center gap-[6px] text-[12px] font-[800] [letter-spacing:0.14em] uppercase [color:rgba(58,_38,_20,_0.6)]">
                  {playing && current && <i className="size-[9px] rounded-[50%]" style={{ background: COLOR_HEX[current.color] }} aria-hidden />}
                  {eyebrow}
                </span>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={status}
                    className="hud__status-text !text-[20px] !font-[800] !whitespace-normal [line-height:1.2] [color:#3a2614] max-[640px]:!text-[17px]"
                    initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -8, filter: 'blur(3px)', transition: { duration: 0.12 } }}
                    transition={{ duration: 0.22, ease: EASE_OUT }}
                  >
                    {status}
                  </motion.span>
                </AnimatePresence>
              </span>
              {canMove && state.legalMoves.length > 1 && <span className="kbd-hint text-[11px] font-[700] p-[3px_7px] rounded-[6px] [border:1px_solid_var(--line)] whitespace-nowrap max-[640px]:hidden [@media_(hover:_none)]:hidden">Taste 1–4</span>}
              {playing && !myTurn && (
                <span className="flex gap-[4px] pr-[4px]" aria-hidden>
                  {[0, 1, 2].map((i) => (
                    <motion.i key={i} className="size-[6px] rounded-[50%] [background:#8a5a32]" animate={{ y: [0, -5, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }} />
                  ))}
                </span>
              )}
            </motion.div>

            {state.phase === 'finished' && overlayHidden && (
              <motion.button
                layout="position"
                className="btn btn--roll relative overflow-hidden !w-full !min-w-[0] ![--btn-h:64px] !text-[23px]"
                onClick={() => {
                  play('click');
                  setOverlayHidden(false);
                }}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={SPRING}
              >
                <CrownIcon size={22} />
                Ergebnis anzeigen
                <span className="pointer-events-none absolute inset-y-[0] left-[0] w-[18%] animate-shine [background:linear-gradient(90deg,_transparent,_rgba(255,_255,_255,_0.45),_transparent)] motion-reduce:hidden" aria-hidden />
              </motion.button>
            )}

            <AnimatePresence mode="popLayout" initial={false}>
              {showRollButton && (
                <motion.button
                  key="roll"
                  layout="position"
                  className="btn btn--roll relative overflow-hidden !w-full !min-w-[0] ![--btn-h:64px] !text-[23px]"
                  onClick={() => {
                    play('click');
                    roll();
                  }}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.12 } }}
                  transition={SPRING}
                >
                  Würfeln
                  <span className="kbd-hint text-[11px] font-[700] [color:rgba(30,_18,_10,_0.6)] p-[2px_6px] rounded-[6px] [border:1px_solid_rgba(30,_18,_10,_0.25)] whitespace-nowrap max-[640px]:hidden [@media_(hover:_none)]:hidden">Leertaste</span>
                  <span className="pointer-events-none absolute inset-y-[0] left-[0] w-[18%] animate-shine [background:linear-gradient(90deg,_transparent,_rgba(255,_255,_255,_0.45),_transparent)] motion-reduce:hidden" aria-hidden />
                </motion.button>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>

      <AnimatePresence>{rules && <MnRules key="rules" state={state} onClose={closeRules} />}</AnimatePresence>

      {badge && (
        <div className="turn-badge" aria-live="polite">
          <div key={badge.key} className="mb" style={{ ['--bc' as string]: badge.color, ['--bms' as string]: `${BADGE_MS}ms` }}>
            {/* four start fields in the players' colours pop out from behind the plaque */}
            <div className="mb__dots absolute [inset:50%_auto_auto_50%] z-[-1]" aria-hidden>
              {boardColors(state.board).map((c, i, all) => (
                <i key={c} style={{ background: COLOR_HEX[c], ['--a' as string]: `${(i * 360) / all.length + 45}deg` }} />
              ))}
            </div>
            <div className="mb__plaque relative flex flex-col items-center gap-[10px] p-[44px_34px_18px] rounded-[26px]">
              <span className="mb__piece absolute top-[-34px] left-[50%] w-[62px] h-[70px] ml-[-31px] grid [place-items:center] [animation:mb-hop_0.75s_cubic-bezier(0.3,_0,_0.3,_1)_0.05s_both]" aria-hidden>
                {badge.icon === 'die' ? (
                  <svg viewBox="0 0 40 40">
                    <rect x="4" y="4" width="32" height="32" rx="8" className="[fill:#fffaf0] [stroke:#8a5a32] [stroke-width:3]" />
                    <circle cx="13" cy="13" r="3.3" />
                    <circle cx="20" cy="20" r="3.3" />
                    <circle cx="27" cy="27" r="3.3" />
                  </svg>
                ) : badge.icon && badge.icon !== 'pawn' ? (
                  <svg viewBox="-4 -4 32 32">
                    <circle cx="12" cy="12" r="15" style={{ fill: 'var(--bc)', stroke: '#fff8ec', strokeWidth: 1.8 }} />
                    <path d={BUOY_ICONS[badge.icon]} fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24">
                    <path d="M11.5 2v12H4z" className="[fill:#fff8ec]" />
                    <path d="M13 5.5l7 8.5h-7z" className="[fill:#fff8ec]" />
                    <path d="M2 16h20l-3.5 6h-13z" className="[fill:var(--bc)] [stroke:#fff8ec] [stroke-width:1]" />
                  </svg>
                )}
              </span>
              <span className="p-[6px_22px_9px] rounded-[14px] [background:var(--bc)] [color:#fff8ec] [font-family:var(--font-display)] [font-size:clamp(34px,_6vw,_60px)] font-[700] [line-height:1.05] whitespace-nowrap [transform:rotate(-2deg)] [text-shadow:0_2px_0_color-mix(in_srgb,_var(--bc)_55%,_#000)] [box-shadow:0_5px_0_color-mix(in_srgb,_var(--bc)_55%,_#3a2614),_0_14px_26px_-12px_color-mix(in_srgb,_var(--bc)_70%,_transparent)] [animation:mb-plate_0.5s_cubic-bezier(0.34,_1.6,_0.64,_1)_0.12s_both]">{badge.text}</span>
              {badge.sub && <span className="[color:#f4ead0] text-[16px] font-[800] whitespace-nowrap [animation:mb-sub_0.4s_var(--ease-out)_0.25s_both]">{badge.sub}</span>}
            </div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {state.phase === 'finished' && !overlayHidden && (
          <GameOver state={state} myColor={myColor} onAgain={onAgain} onHome={onLeave} onViewBoard={() => setOverlayHidden(true)} />
        )}
      </AnimatePresence>
    </div>
  );
}

/** the start roll-off value next to a player's name: '?' still to roll, greyed once out of the running */
function OpeningRoll({ value, out }: { value?: number; out: boolean }) {
  return (
    <span className="grid [place-items:center] [flex:none] w-[26px] h-[26px] rounded-[7px] font-[900] text-[15px] [color:#3a2614] [background:#fffaf0] [box-shadow:inset_0_0_0_2px_color-mix(in_srgb,_var(--pc)_70%,_#8a5a32),_0_2px_0_#8a5a32] [animation:fb-badge-icon_0.45s_cubic-bezier(0.34,_1.6,_0.64,_1)_both] data-[empty]:[color:rgba(58,_38,_20,_0.45)] data-[empty]:[background:rgba(58,_38,_20,_0.06)] data-[empty]:[box-shadow:inset_0_0_0_1.5px_rgba(58,_38,_20,_0.2)] data-[empty]:[animation:none] data-[out]:opacity-[0.4] data-[out]:[filter:grayscale(0.8)] max-[640px]:w-[20px] max-[640px]:h-[20px] max-[640px]:rounded-[5px] max-[640px]:text-[12px]" data-out={out || undefined} data-empty={value === undefined || undefined} aria-label={value === undefined ? 'Würfelt noch' : `Gewürfelt: ${value}`}>
      {value ?? '?'}
    </span>
  );
}

function DiceTile({ reveal, rolling }: { reveal: Reveal | null; rolling: boolean }) {
  return (
    <span
      className="dice-tile [--dc:var(--accent)] grid [place-items:center] w-[44px] h-[44px] [flex:none] rounded-[11px] [background:linear-gradient(180deg,_#fbf5ec,_#e9dccb)] [color:#23170f] text-[24px] font-[800] [font-variant-numeric:tabular-nums] [box-shadow:inset_0_-2px_0_rgba(0,_0,_0,_0.12),_0_0_0_2px_color-mix(in_oklab,_var(--dc)_70%,_transparent),_0_6px_16px_-6px_color-mix(in_oklab,_var(--dc)_80%,_transparent)] [transition:box-shadow_250ms_var(--ease-out)] data-[empty]:[background:var(--surface-hi-2)] data-[empty]:text-faint data-[empty]:[box-shadow:inset_0_0_0_1px_var(--line)] data-[rolling]:[animation:dice-wobble_500ms_var(--ease-in-out)_infinite] max-[640px]:w-[38px] max-[640px]:h-[38px] max-[640px]:text-[21px]"
      data-rolling={rolling || undefined}
      data-empty={!reveal || undefined}
      style={reveal ? { ['--dc' as string]: COLOR_HEX[reveal.color] } : undefined}
      aria-label={reveal ? `Gewürfelt: ${reveal.value}` : 'Noch nicht gewürfelt'}
    >
      {reveal ? <NumberFlow value={reveal.value} /> : '–'}
    </span>
  );
}

/** Leave; mid-game a small confirm chip floats below the button so the HUD layout never shifts. */
export function LeaveButton({ onLeave, confirm, compact = false }: { onLeave: () => void; confirm: boolean; /** only the door until asked "Sicher?" (inside a bar) */ compact?: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setArmed(false);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [armed]);
  // one button: the first press turns it into the question, the second one leaves
  return (
    <div className="leave">
      <motion.button
        // inside a bar the width grows by CSS, so the neighbours glide along instead of jumping
        layout={!compact}
        transition={{ layout: { duration: 0.5, ease: [0.65, 0, 0.35, 1] } }}
        style={{ borderRadius: 999 }}
        className={
          compact
            ? 'relative isolate inline-flex items-center justify-center h-[44px] min-w-[46px] p-[0_12px] max-[640px]:h-[42px] max-[640px]:min-w-[40px] max-[640px]:p-[0_9px] max-[400px]:min-w-[36px] max-[400px]:p-[0_7px] border-0 cursor-pointer bg-transparent text-[13px] [color:var(--bar-ink,#f7d98a)] [transition:color_0.45s_ease,padding_0.45s_cubic-bezier(0.32,0.72,0,1)] hover:[background:color-mix(in_srgb,var(--bar-ink,#f7d98a)_13%,transparent)] data-[armed]:[color:#fff] data-[armed]:p-[0_14px]'
            : 'btn btn--ghost btn--sm glass leave-btn relative isolate text-muted [transition:color_0.5s_ease,border-color_0.5s_ease,box-shadow_0.5s_ease] data-[armed]:![color:#fff] data-[armed]:![border-color:#7a1009] max-[640px]:w-[40px] max-[640px]:p-[0] data-[armed]:max-[640px]:!w-auto data-[armed]:max-[640px]:!px-[10px]'
        }
        data-armed={armed || undefined}
        onClick={() => (!confirm || armed ? onLeave() : setArmed(true))}
        onBlur={() => setArmed(false)}
        aria-label={armed ? 'Wirklich verlassen?' : 'Spiel verlassen'}
      >
        {/* the red fades and grows in behind the label */}
        <AnimatePresence>
          {armed && (
            <motion.span
              aria-hidden
              className={`absolute inset-[-1px] z-[-1] rounded-[inherit] [background:linear-gradient(180deg,#ff6b5e,#d8281d)] ${compact ? '[border:2px_solid_var(--bar-edge,#e0ae3a)] [box-shadow:inset_0_0_0_1px_#f7d98a]' : ''}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: 'easeInOut' }}
            />
          )}
        </AnimatePresence>
        <motion.span layout={compact ? false : 'position'} className="inline-grid">
          <DoorIcon size={compact ? 22 : 18} />
        </motion.span>
        {compact ? (
          <span className={`grid [transition:grid-template-columns_0.45s_cubic-bezier(0.32,0.72,0,1),opacity_0.3s_ease] ${armed ? '[grid-template-columns:1fr] opacity-100' : '[grid-template-columns:0fr] opacity-0'}`} aria-hidden={!armed}>
            <span className="min-w-0 overflow-hidden whitespace-nowrap font-[800]">
              <span className="pl-[6px]">Sicher?</span>
            </span>
          </span>
        ) : (
          // both words share one spot, so the button keeps its width and they only cross-fade
          <span className={`grid justify-items-center ${armed ? '' : 'leave-btn__label'}`}>
            {['Verlassen', 'Sicher?'].map((word, i) => {
              const on = (i === 1) === armed;
              return (
                <span
                  key={word}
                  aria-hidden={!on}
                  className={`[grid-area:1/1] whitespace-nowrap [transition:opacity_0.45s_ease,translate_0.45s_cubic-bezier(0.65,0,0.35,1)] ${i ? 'font-[800]' : ''} ${on ? 'opacity-100' : i ? 'opacity-0 [translate:0_9px]' : 'opacity-0 [translate:0_-9px]'}`}
                >
                  {word}
                </span>
              );
            })}
          </span>
        )}
      </motion.button>
    </div>
  );
}

function ToastDots({ a, b }: { a: Color; b?: Color }) {
  return (
    <span className="toast-dots inline-flex" aria-hidden>
      <i style={{ background: COLOR_HEX[a] }} />
      {b && <i style={{ background: COLOR_HEX[b] }} />}
    </span>
  );
}
