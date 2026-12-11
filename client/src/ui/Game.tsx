// Game screen: full-screen 3D scene + glass HUD (players, turn, dice, status, roll button),
// keyboard shortcuts, capture/finish toasts and the game-over podium.

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import type { Color, DiceThrow, GameEvent, GameState, RoomInfo } from '@tabletop/shared';
import { sendDicePose, subscribeDicePose, usePreroll } from '../net/diceLink';
import { LazyGameScene } from './LazyScene';
import { SoundToggle } from '../audio/SoundToggle';
import { TopDownButton } from './TopDownButton';
import { play } from '../audio/sound';
import { startMusic, stopMusic } from '../audio/music';
import { GameOver } from './GameOver';
import { BotIcon, COLOR_HEX, DoorIcon, EASE_OUT, homeCount, HostChip, nameOf, pc, SPRING } from './common';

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
  /** a pawn in the player's colour, or a die for the roll-off */
  icon?: 'pawn' | 'die';
}

export function Game({ room, state, events, eventsVersion, myColor, playerId, hostTab, onRoll, onMove, onLeave }: Props) {
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [rolling, setRolling] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [sentVersion, setSentVersion] = useState(-1);
  const [overlayHidden, setOverlayHidden] = useState(false);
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
  const [animating, setAnimating] = useState(false);
  const onAnimatingChange = useCallback((b: boolean) => {
    animRef.current = b;
    setAnimating(b);
  }, []);
  const turnBadgeShown = useRef(false);

  const current = state.players[state.turn];
  const playing = state.phase === 'playing';
  const myTurn = playing && !!myColor && current?.color === myColor;
  const waitingForServer = sentVersion === state.version;
  // a die still in the air (the last try of the player before me) lands first
  const settling = myTurn && animating && state.dice === null && !throwing && !rolling;
  const canRoll = myTurn && state.dice === null && !waitingForServer && !throwing && !rolling && !settling;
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

  // party music while the board is open
  useEffect(() => {
    startMusic('mensch');
    return stopMusic;
  }, []);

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
        timers.push(
          setTimeout(
            () =>
              toast(`${by} wirft ${victim} raus!`, {
                icon: <ToastDots a={ev.by} b={ev.color} />,
                description: ev.color === myColor ? 'Zurück ins Haus – ärgere dich nicht.' : undefined,
              }),
            450,
          ),
        );
      } else if (ev.type === 'finished') {
        const who = nameOf(st, ev.color);
        timers.push(
          setTimeout(
            () =>
              toast.success(ev.color === myColor ? `Geschafft – Platz ${ev.place}!` : `${who} ist fertig – Platz ${ev.place}`, {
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
    if (turnBadgeShown.current || animRef.current) return;
    turnBadgeShown.current = true;
    if (skipTurnBadge.current) {
      skipTurnBadge.current = false;
      return;
    }
    queueBadge({ text: 'Du bist dran!', sub: state.opening ? 'Würfle um den Start' : undefined, color: COLOR_HEX[myColor] });
    // only when my turn begins (and the moves before it have played)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myTurn, animating]);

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
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === ' ' || e.key === 'Enter') {
        // a focused button handles its own Enter/Space
        if (t?.tagName === 'BUTTON') return;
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
  }, [canRoll, roll, move]);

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
      if (reveal?.color === myColor && reveal.value === 6 && state.rollsLeft !== 3) status = 'Nochmal würfeln – du hast eine 6!';
      else if (state.rollsLeft === 3) status = '3 Versuche für eine 6';
      else if (state.rollsLeft > 1) status = `Noch ${state.rollsLeft} Versuche für eine 6`;
      else status = 'Du bist dran – würfeln!';
    } else if (state.legalMoves.length) status = state.legalMoves.length === 1 ? 'Zieh deine Figur' : 'Wähle eine Figur';
    else status = 'Kein Zug möglich';
  }

  const showRollButton = canRoll && !flash;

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
          preroll={myTurn && state.dice === null ? (preroll?.value ?? null) : null}
          autoThrow={autoThrow}
          onThrowStart={onThrowStart}
          onThrow={onThrow}
          onDicePose={sendDicePose}
          subscribeDicePose={subscribeDicePose}
          onAnimatingChange={onAnimatingChange}
        />
      </div>

      <div className="hud">
        <aside className="hud__players glass" aria-label="Spieler">
          <div className="hud__room">
            <span className="eyebrow">Raum</span> <span className="mono-code">{room.code}</span>
          </div>
          <ul>
            {state.players.map((p, i) => {
              const active = playing && i === state.turn;
              const place = state.ranking.indexOf(p.color);
              const home = homeCount(state, p.color);
              return (
                <li key={p.id} className="hud-player" data-active={active || undefined} data-done={place >= 0 || undefined} style={pc(p.color)}>
                  {active && <motion.span layoutId="turn-highlight" className="hud-player__highlight" transition={SPRING} />}
                  <span className="hud-player__token" aria-hidden />
                  <span className="hud-player__name truncate">
                    {p.name}
                    {p.id === playerId && <span className="tag tag--me">Du</span>}
                    {p.isBot && (
                      <span className="tag tag--icon" title="Bot">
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
                    <span className="hud-player__place">{place + 1}.</span>
                  ) : (
                    <span className="hud-player__home" title={`${home} von 4 im Ziel`} aria-label={`${home} von 4 im Ziel`}>
                      {[0, 1, 2, 3].map((k) => (
                        <i key={k} data-on={k < home || undefined} />
                      ))}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </aside>

        <div className="hud__corner">
          {hostTab && <HostChip />}
          <TopDownButton />
          <SoundToggle />
          <LeaveButton onLeave={onLeave} confirm={playing} />
        </div>

        <div className="hud__bottom">
          <div className="hud__status glass" data-tone={tone}>
            <DiceTile reveal={reveal} rolling={rolling} />
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={status}
                className="hud__status-text"
                initial={{ opacity: 0, y: 6, filter: 'blur(2px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -6, filter: 'blur(2px)', transition: { duration: 0.12 } }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
                {status}
              </motion.span>
            </AnimatePresence>
            {canMove && state.legalMoves.length > 1 && <span className="kbd-hint">Taste 1–4</span>}
          </div>

          <AnimatePresence>
            {showRollButton && (
              <motion.button
                key="roll"
                className="btn btn--roll"
                onClick={() => {
                  play('click');
                  roll();
                }}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: 0.12 } }}
                transition={SPRING}
              >
                Würfeln
                <span className="kbd-hint kbd-hint--on-btn">Leertaste</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      {badge && (
        <div className="turn-badge" aria-live="polite">
          <div key={badge.key} className="mb" style={{ ['--bc' as string]: badge.color, ['--bms' as string]: `${BADGE_MS}ms` }}>
            {/* four start fields in the players' colours pop out from behind the plaque */}
            <div className="mb__dots" aria-hidden>
              {Object.values(COLOR_HEX).map((c, i) => (
                <i key={i} style={{ background: c, ['--a' as string]: `${i * 90 + 45}deg` }} />
              ))}
            </div>
            <div className="mb__plaque">
              <span className="mb__piece" aria-hidden>
                {badge.icon === 'die' ? (
                  <svg viewBox="0 0 40 40">
                    <rect x="4" y="4" width="32" height="32" rx="8" className="mb__die" />
                    <circle cx="13" cy="13" r="3.3" />
                    <circle cx="20" cy="20" r="3.3" />
                    <circle cx="27" cy="27" r="3.3" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 32 40">
                    <ellipse cx="16" cy="37" rx="11" ry="3" className="mb__shadow" />
                    <path d="M16 3a6.5 6.5 0 0 0-3.6 11.9C9.6 17 8 20.6 7 26c-.6 3 0 5 1.6 6.2C10.5 33.6 13 34 16 34s5.5-.4 7.4-1.8C25 31 25.6 29 25 26c-1-5.4-2.6-9-5.4-11.1A6.5 6.5 0 0 0 16 3Z" className="mb__pawn" />
                    <ellipse cx="13.5" cy="8" rx="2" ry="1.4" className="mb__shine" />
                  </svg>
                )}
              </span>
              <span className="mb__text">{badge.text}</span>
              {badge.sub && <span className="mb__sub">{badge.sub}</span>}
            </div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {state.phase === 'finished' && !overlayHidden && (
          <GameOver state={state} myColor={myColor} onHome={onLeave} onViewBoard={() => setOverlayHidden(true)} />
        )}
      </AnimatePresence>
      {state.phase === 'finished' && overlayHidden && (
        <button className="btn btn--secondary btn--sm show-results" onClick={() => setOverlayHidden(false)}>
          Ergebnis anzeigen
        </button>
      )}
    </div>
  );
}

/** the start roll-off value next to a player's name: '?' still to roll, greyed once out of the running */
function OpeningRoll({ value, out }: { value?: number; out: boolean }) {
  return (
    <span className="hud-player__roll" data-out={out || undefined} data-empty={value === undefined || undefined} aria-label={value === undefined ? 'Würfelt noch' : `Gewürfelt: ${value}`}>
      {value ?? '?'}
    </span>
  );
}

function DiceTile({ reveal, rolling }: { reveal: Reveal | null; rolling: boolean }) {
  return (
    <span
      className="dice-tile"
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
export function LeaveButton({ onLeave, confirm }: { onLeave: () => void; confirm: boolean }) {
  const [armed, setArmed] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!armed) return;
    confirmRef.current?.focus({ preventScroll: true });
    const t = setTimeout(() => setArmed(false), 4000);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setArmed(false);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [armed]);
  return (
    <div className="leave">
      <button
        className="btn btn--ghost btn--sm glass leave-btn"
        data-armed={armed || undefined}
        onClick={() => (!confirm || armed ? onLeave() : setArmed(true))}
        aria-label="Spiel verlassen"
        aria-expanded={confirm ? armed : undefined}
        aria-controls={confirm ? 'leave-confirm' : undefined}
      >
        <DoorIcon size={18} />
        <span className="leave-btn__label">Verlassen</span>
      </button>
      <AnimatePresence>
        {armed && (
          <motion.button
            ref={confirmRef}
            id="leave-confirm"
            key="confirm"
            className="btn btn--sm leave-confirm"
            onClick={onLeave}
            onBlur={(e) => {
              // tapping the door again confirms too; anything else closes the chip
              if (!(e.relatedTarget as HTMLElement | null)?.closest('.leave')) setArmed(false);
            }}
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            Wirklich verlassen?
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

function ToastDots({ a, b }: { a: Color; b?: Color }) {
  return (
    <span className="toast-dots" aria-hidden>
      <i style={{ background: COLOR_HEX[a] }} />
      {b && <i style={{ background: COLOR_HEX[b] }} />}
    </span>
  );
}
