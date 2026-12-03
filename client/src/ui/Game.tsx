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

  const current = state.players[state.turn];
  const playing = state.phase === 'playing';
  const myTurn = playing && !!myColor && current?.color === myColor;
  const waitingForServer = sentVersion === state.version;
  const canRoll = myTurn && state.dice === null && !waitingForServer && !throwing;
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
    const f = pendingFlash.current;
    pendingFlash.current = null;
    if (f) showFlash(f);
  }, [showFlash]);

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
  if (!playing) status = 'Spiel beendet';
  else if (flash) {
    status = flash;
    tone = 'warn';
  } else if (!myTurn) status = current ? `${current.name} ist dran${current.isBot ? ' …' : ''}` : '';
  else {
    tone = 'mine';
    if (rolling || throwing) status = 'Würfelt…';
    else if (state.dice === null) {
      if (reveal?.color === myColor && reveal.value === 6) status = 'Nochmal würfeln – du hast eine 6!';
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
                  {place >= 0 ? (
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
        <DoorIcon size={15} />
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
