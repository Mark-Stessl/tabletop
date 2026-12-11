// Landing: brand, game picker, name, create room / join with code. A ?room= link opens the invite view.

import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { COLORS, SG_COLORS, type GameId } from '@tabletop/shared';
import type { ConnectionStatus } from '../net/transport';
import { loadName, saveName, setUrlRoom } from '../net/session';
import { CodeInput } from './CodeInput';
import { DeskLanding, useDeskLayout } from './desk/DeskLanding';
import { COLOR_HEX, EASE_OUT, Spinner, XIcon } from './common';

/** the game added last: its card says "Neu" */
const NEWEST_GAME: GameId = 'pecunia';
import { OrakelOrb, SUIT_COLOR } from './orakel/OrIcons';

interface Props {
  connection: ConnectionStatus;
  pending: boolean;
  inviteCode: string | null;
  /** bumps when joining failed (room gone / full / started): clears the typed code */
  joinFailed: number;
  /** room of a game running in another tab or an earlier visit: offered, never auto-joined */
  resumeCode: string | null;
  onResume: () => void;
  onDismissResume: () => void;
  onCreate: (name: string, game: GameId) => void;
  onJoin: (code: string, name: string) => void;
  onDismissInvite: () => void;
  /** the picked game, for the backdrop */
  onGameChange?: (game: GameId) => void;
}

const NAME_MAX = 16;
const GAME_KEY = 'tabletop.game';

export function loadGame(): GameId {
  try {
    const g = localStorage.getItem(GAME_KEY);
    return g === 'stadtgold' || g === 'farbblitz' || g === 'hoppel' || g === 'orakel' || g === 'pecunia' ? g : 'mensch';
  } catch {
    return 'mensch';
  }
}

function saveGame(g: GameId) {
  try {
    localStorage.setItem(GAME_KEY, g);
  } catch {
    /* private mode */
  }
}

export function Landing({
  connection,
  pending,
  inviteCode,
  joinFailed,
  resumeCode,
  onResume,
  onDismissResume,
  onCreate,
  onJoin,
  onDismissInvite,
  onGameChange,
}: Props) {
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState('');
  const [game, setGame] = useState<GameId>(loadGame);
  // the backdrop behind the page shows the picked game
  useEffect(() => onGameChange?.(game), [game, onGameChange]);
  const [nameError, setNameError] = useState(false);
  /** a double-click on a game (or the create button) came before a name: finish with Enter once it's typed */
  const [wantRoom, setWantRoom] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const trimmed = name.trim();
  const connecting = connection !== 'open';
  const desk = useDeskLayout();

  useEffect(() => {
    if (joinFailed) setCode('');
  }, [joinFailed]);

  function requireName(): string | null {
    if (!trimmed) {
      setNameError(true);
      nameRef.current?.focus();
      return null;
    }
    saveName(trimmed);
    return trimmed;
  }

  function create() {
    const n = requireName();
    if (n) {
      setWantRoom(false);
      onCreate(n, game);
    } else setWantRoom(true);
  }

  /** double-click on a game: make the room for it and sit down (the name comes first, if it's still missing) */
  function quick(g: GameId) {
    setGame(g);
    saveGame(g);
    const n = requireName();
    if (n) {
      setWantRoom(false);
      onCreate(n, g);
    } else setWantRoom(true);
  }

  function join(c: string) {
    const n = requireName();
    if (n && c.length >= 4) onJoin(c, n);
  }

  function submitInvite(e: FormEvent) {
    e.preventDefault();
    if (inviteCode) join(inviteCode);
  }

  const nameField = (
    <label className="field">
      <span className="field__label">Dein Name</span>
      <input
        ref={nameRef}
        className="input"
        data-invalid={nameError || undefined}
        value={name}
        maxLength={NAME_MAX}
        placeholder="z. B. Oma Hilde"
        autoComplete="nickname"
        autoFocus={!!inviteCode || !name}
        enterKeyHint="go"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !inviteCode && trimmed && !pending) {
            e.preventDefault();
            create();
          }
        }}
        onChange={(e) => {
          setName(e.target.value);
          if (nameError) setNameError(false);
        }}
      />
      {wantRoom && !nameError && trimmed && !inviteCode && <span className="field__hint">Enter drücken – dann erstellen wir den Raum und du setzt dich dazu.</span>}
      <AnimatePresence initial={false}>
        {nameError && (
          <motion.span
            className="field__error"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            {wantRoom ? 'Erst ein Name, dann geht\u2019s los: tippe ihn ein und drücke Enter.' : 'Bitte gib einen Namen ein.'}
          </motion.span>
        )}
      </AnimatePresence>
    </label>
  );

  /** the newest game is "Neu", every older one "Klassiker"; set NEWEST_GAME when a game is added */
  const badge = (g: GameId) => (game === g ? 'Ausgewählt' : g === NEWEST_GAME ? 'Neu' : 'Klassiker');
  const createLabel =
    game === 'pecunia' ? 'Pecunia-Raum erstellen' : game === 'stadtgold' ? 'Stadtgold-Raum erstellen' : game === 'farbblitz' ? 'Farbblitz-Raum erstellen' : game === 'hoppel' ? 'Hoppelstumpf-Raum erstellen' : game === 'orakel' ? 'Orakel-Raum erstellen' : 'Raum erstellen';

  // wide screens: the table from above (an invite link keeps the plain invite panel)
  if (desk && !inviteCode) {
    return (
      <DeskLanding
        game={game}
        newest={NEWEST_GAME}
        onPick={(g) => {
          setGame(g);
          saveGame(g);
        }}
        name={name}
        nameMax={NAME_MAX}
        nameError={nameError}
        nameRef={nameRef}
        onName={(v) => {
          setName(v);
          if (nameError) setNameError(false);
        }}
        code={code}
        onCode={setCode}
        pending={pending}
        connecting={connecting}
        hasName={!!trimmed}
        onCreate={create}
        wantRoom={wantRoom}
        onJoin={join}
        createLabel={game === 'mensch' ? 'Mensch-Raum erstellen' : createLabel}
        top={
          (connection !== 'open' || resumeCode) && (
            <>
              {connection !== 'open' && <ConnectionHint connection={connection} />}
              {resumeCode && (
                <div className="resume glass" role="region" aria-label="Laufendes Spiel">
                  <span className="resume__dot" aria-hidden />
                  <span className="resume__text">
                    Laufendes Spiel in Raum <span className="mono-code">{resumeCode}</span>
                  </span>
                  <button className="btn btn--primary btn--sm" onClick={onResume} disabled={pending}>
                    Weiterspielen
                  </button>
                  <button className="icon-btn" onClick={onDismissResume} aria-label="Hinweis ausblenden" title="Ausblenden">
                    <XIcon />
                  </button>
                </div>
              )}
            </>
          )
        }
      />
    );
  }

  return (
    <div className="landing">
      <header className="landing__header">
        <div className="brand">
          <img className="brand__icon" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="30" height="30" aria-hidden />
          <span className="brand__name">Tabletop</span>
        </div>
        {/* only shown when something is wrong: a green "ready" dot is noise */}
        {connection !== 'open' && <ConnectionHint connection={connection} />}
      </header>

      <main className="landing__main">
        <AnimatePresence initial={false}>
          {resumeCode && (
            <motion.div
              key="resume"
              className="resume glass"
              role="region"
              aria-label="Laufendes Spiel"
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              <span className="resume__dot" aria-hidden />
              <span className="resume__text">
                Laufendes Spiel in Raum <span className="mono-code">{resumeCode}</span>
              </span>
              <button className="btn btn--primary btn--sm" onClick={onResume} disabled={pending}>
                Weiterspielen
              </button>
              <button className="icon-btn" onClick={onDismissResume} aria-label="Hinweis ausblenden" title="Ausblenden">
                <XIcon />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence mode="wait" initial={false}>
          {inviteCode ? (
            <motion.form
              key="invite"
              className="panel invite"
              onSubmit={submitInvite}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              <p className="eyebrow">Einladung</p>
              <h1 className="invite__title">Du bist zu einer Runde eingeladen</h1>
              <p className="muted">
                Raum <span className="mono-code">{inviteCode}</span> · das Spiel wählt der Host
              </p>
              {nameField}
              <button className="btn btn--primary btn--lg" type="submit" disabled={pending}>
                {pending ? <Spinner /> : null}
                {pending ? 'Trete bei…' : connecting ? 'Verbinde… dann beitreten' : 'Beitreten'}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  setUrlRoom(null);
                  onDismissInvite();
                }}
              >
                Stattdessen eigenen Raum erstellen
              </button>
            </motion.form>
          ) : (
            <motion.div
              key="home"
              className="landing__stack"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              <section className="hero">
                <h1 className="hero__title">
                  Spieleabend,
                  <br />
                  <em>ohne Aufräumen.</em>
                </h1>
              </section>

              <section className="games games--three" role="radiogroup" aria-label="Spiel wählen">
                <SpotlightCard
                  className="game-card--mel"
                  onQuick={() => quick('mensch')}
                  selected={game === 'mensch'}
                  onSelect={() => {
                    setGame('mensch');
                    saveGame('mensch');
                  }}
                >
                  <span className="game-card__badge">{badge('mensch')}</span>
                  <span className="game-card__title game-card__title--sg">
                    <span className="mel-logo" aria-hidden>
                      <svg viewBox="0 0 32 40" width="64%" height="64%">
                        <path d="M16 3a6.5 6.5 0 0 0-3.6 11.9C9.6 17 8 20.6 7 26c-.6 3 0 5 1.6 6.2C10.5 33.6 13 34 16 34s5.5-.4 7.4-1.8C25 31 25.6 29 25 26c-1-5.4-2.6-9-5.4-11.1A6.5 6.5 0 0 0 16 3Z" fill="currentColor" />
                      </svg>
                    </span>
                    <span>Mensch ärgere dich nicht</span>
                  </span>
                  <span className="game-card__meta">2–4 Spieler · ca. 30 Min</span>
                  <span className="game-card__dots" aria-hidden>
                    {COLORS.map((c) => (
                      <i key={c} style={{ background: COLOR_HEX[c] }} />
                    ))}
                  </span>
                </SpotlightCard>
                <SpotlightCard
                  className="game-card--sg"
                  onQuick={() => quick('stadtgold')}
                  selected={game === 'stadtgold'}
                  onSelect={() => {
                    setGame('stadtgold');
                    saveGame('stadtgold');
                  }}
                >
                  <span className="game-card__badge">{badge('stadtgold')}</span>
                  <span className="game-card__title game-card__title--sg">
                    <span className="sg-logo__coin" aria-hidden>
                      <svg viewBox="0 0 24 24" width="62%" height="62%">
                        <path d="M4 19V9l4-3 4 3 4-3 4 3v10M10 19v-4h4v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span>Stadtgold</span>
                  </span>
                  <span className="game-card__meta">2–8 Spieler · Grundstücke, Handel, Versteigerungen</span>
                  <span className="game-card__dots" aria-hidden>
                    {SG_COLORS.slice(0, 4).map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                </SpotlightCard>
                <SpotlightCard
                  className="game-card--fb"
                  onQuick={() => quick('farbblitz')}
                  selected={game === 'farbblitz'}
                  onSelect={() => {
                    setGame('farbblitz');
                    saveGame('farbblitz');
                  }}
                >
                  <span className="game-card__badge">{badge('farbblitz')}</span>
                  <span className="game-card__title game-card__title--sg">
                    <span className="fb-logo__bolt" aria-hidden>
                      <svg viewBox="0 0 24 24" width="62%" height="62%">
                        <path d="M13.5 2 5 13.5h6L9.5 22 19 9.5h-6.2z" fill="currentColor" />
                      </svg>
                    </span>
                    <span>Farbblitz</span>
                  </span>
                  <span className="game-card__meta">2–6 Spieler · Karten ablegen, Farben wechseln</span>
                  <span className="game-card__dots" aria-hidden>
                    {['#e0413a', '#f2b51d', '#2f9e5b', '#2f6fd6'].map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                </SpotlightCard>
                <SpotlightCard
                  className="game-card--hp"
                  onQuick={() => quick('hoppel')}
                  selected={game === 'hoppel'}
                  onSelect={() => {
                    setGame('hoppel');
                    saveGame('hoppel');
                  }}
                >
                  <span className="game-card__badge">{badge('hoppel')}</span>
                  <span className="game-card__title game-card__title--sg">
                    <span className="hp-logo" aria-hidden>
                      <svg viewBox="0 0 32 32" width="62%" height="62%" fill="currentColor">
                        <ellipse cx="11" cy="7" rx="2.6" ry="6.5" transform="rotate(-14 11 7)" />
                        <ellipse cx="17" cy="6.5" rx="2.6" ry="6.5" transform="rotate(10 17 6.5)" />
                        <circle cx="14.5" cy="15" r="6" />
                        <ellipse cx="15" cy="24" rx="9" ry="6.5" />
                        <circle cx="24.5" cy="25" r="2.6" />
                      </svg>
                    </span>
                    <span>Hoppelstumpf</span>
                  </span>
                  <span className="game-card__meta">2–4 Spieler · Hasen, Baumstumpf, goldene Eichel</span>
                  <span className="game-card__dots" aria-hidden>
                    {['#4f86c6', '#e0574a', '#e8b43a', '#5fae6b'].map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                </SpotlightCard>
                <SpotlightCard
                  className="game-card--or"
                  onQuick={() => quick('orakel')}
                  selected={game === 'orakel'}
                  onSelect={() => {
                    setGame('orakel');
                    saveGame('orakel');
                  }}
                >
                  <span className="game-card__badge">{badge('orakel')}</span>
                  <span className="game-card__title game-card__title--sg">
                    <span className="or-logo" aria-hidden>
                      <OrakelOrb />
                    </span>
                    <span>Orakel</span>
                  </span>
                  <span className="game-card__meta">3–6 Spieler · Stiche ansagen, genau treffen</span>
                  <span className="game-card__dots" aria-hidden>
                    {Object.values(SUIT_COLOR).map((x) => (
                      <i key={x} style={{ background: x }} />
                    ))}
                  </span>
                </SpotlightCard>
                <SpotlightCard className="game-card--pn" onQuick={() => quick('pecunia')} selected={game === 'pecunia'} onSelect={()=>{setGame('pecunia');saveGame('pecunia')}}>
                  <span className="game-card__badge">{badge('pecunia')}</span><span className="game-card__title">Pecunia non olet</span><span className="game-card__meta">2–6 Spieler · Latrinen, Gäste und Sesterzen</span>
                </SpotlightCard>
              </section>
              <p className="games__tip">Tipp: Doppelklick auf ein Spiel erstellt gleich den Raum, und du sitzt mit am Tisch.</p>

              <section className="panel start-panel" data-game={game}>
                {nameField}
                <button className="btn btn--primary btn--lg" onClick={create} disabled={pending}>
                  {pending ? (
                    <Spinner />
                  ) : (
                    <span className="start-panel__medal" aria-hidden>
                      <GameGlyph game={game} />
                    </span>
                  )}
                  {pending ? 'Erstelle Raum…' : createLabel}
                </button>
                <div className="divider">
                  <span>oder mit Code beitreten</span>
                </div>
                <form
                  className="join-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    join(code);
                  }}
                >
                  <CodeInput value={code} onChange={setCode} onComplete={(c) => trimmed && join(c)} />
                  <button className="btn btn--secondary" type="submit" disabled={code.length < 4 || pending}>
                    Beitreten
                  </button>
                </form>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

/** the picked game's sign for the create button's medallion (shown on phones) */
function GameGlyph({ game }: { game: GameId }) {
  if (game === 'pecunia') return <span aria-hidden>HS</span>;
  if (game === 'orakel') return <OrakelOrb />;
  const path =
    game === 'stadtgold'
      ? 'M4 19V9l4-3 4 3 4-3 4 3v10M10 19v-4h4v4'
      : game === 'farbblitz'
        ? 'M13.5 2 5 13.5h6L9.5 22 19 9.5h-6.2z'
        : game === 'hoppel'
          ? 'M9.2 2.5c1.3 0 2 2.6 2 5.2v1.5a5 5 0 0 1 1.6 0V7.7c0-2.6.7-5.2 2-5.2s1.7 3 1.1 6.1a5.5 5.5 0 0 1 .7 7.6c1.9.8 3 2.4 3 4.3 0 .9-.7 1.5-1.6 1.5H6c-.9 0-1.6-.6-1.6-1.5 0-1.9 1.1-3.5 3-4.3a5.5 5.5 0 0 1 .7-7.6c-.6-3.1-.2-6.1 1.1-6.1Z'
          : 'M12 2.5a4.6 4.6 0 0 0-2.6 8.4C7.5 12.4 6.4 15 5.7 18.8c-.4 2.1 0 3.5 1.1 4.3 1.3 1 3.1 1.2 5.2 1.2s3.9-.2 5.2-1.2c1.1-.8 1.5-2.2 1.1-4.3-.7-3.8-1.8-6.4-3.7-7.9A4.6 4.6 0 0 0 12 2.5Z';
  const stroke = game === 'stadtgold';
  return (
    <svg viewBox="0 0 24 26" width="18" height="18">
      <path d={path} fill={stroke ? 'none' : 'currentColor'} stroke={stroke ? 'currentColor' : undefined} strokeWidth={stroke ? 2 : undefined} strokeLinejoin="round" />
    </svg>
  );
}

/** Selectable game card with a Magic-UI-style soft spotlight that follows the pointer; static on touch. */
function SpotlightCard({
  children,
  selected,
  onSelect,
  onQuick,
  className = '',
}: {
  children: ReactNode;
  selected: boolean;
  onSelect: () => void;
  /** double-click: create a room with this game and sit in */
  onQuick?: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  function onMove(e: PointerEvent<HTMLButtonElement>) {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }
  return (
    <button
      ref={ref}
      type="button"
      role="radio"
      aria-checked={selected}
      className={`game-card game-card--pick ${selected ? 'game-card--active' : ''} ${className}`}
      onPointerMove={onMove}
      onClick={onSelect}
      onDoubleClick={onQuick}
    >
      {children}
    </button>
  );
}

function ConnectionHint({ connection }: { connection: ConnectionStatus }) {
  const label = connection === 'open' ? 'Bereit' : connection === 'connecting' ? 'Verbinde…' : 'Verbindung unterbrochen';
  return (
    <span className="conn-hint" data-status={connection} title={label}>
      <i aria-hidden />
      <span className="conn-hint__label">{label}</span>
    </span>
  );
}
