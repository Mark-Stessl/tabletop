// Landing: brand, game picker, name, create room / join with code. A ?room= link opens the invite view.

import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { COLORS, SG_COLORS, type GameId } from '@tabletop/shared';
import type { ConnectionStatus } from '../net/transport';
import { loadName, saveName, setUrlRoom } from '../net/session';
import { saveProfileName, useAccount } from '../net/account';
import { AccountChip, ProfileName } from './AccountChip';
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
    void saveProfileName(trimmed);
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

  /** signed in: the name comes from the profile */
  const signedIn = useAccount().status === 'in';

  const nameField = (
    <div className="flex flex-col gap-[6px]">
      <div className="flex items-center justify-between gap-[8px]">
        <label htmlFor="landing-name" className="field__label text-[13px] font-[600] text-muted">Dein Name</label>
        <AccountChip onName={setName} />
      </div>
      {signedIn ? (
        <ProfileName id="landing-name" className="input" />
      ) : (
        <input
          id="landing-name"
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
      )}
      {wantRoom && !nameError && trimmed && !inviteCode && <span className="text-[13px] [color:var(--muted,_#9fb3a8)]">Enter drücken – dann erstellen wir den Raum und du setzt dich dazu.</span>}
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
    </div>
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
                  <span className="w-[8px] h-[8px] [flex:none] rounded-[50%] [background:var(--ok)] [box-shadow:0_0_0_4px_rgba(111,_207,_151,_0.14)]" aria-hidden />
                  <span className="resume__text [flex:1] min-w-[0] text-muted">
                    Laufendes Spiel in Raum <span className="mono-code">{resumeCode}</span>
                  </span>
                  <button className="btn btn--primary btn--sm" onClick={onResume} disabled={pending}>
                    Weiterspielen
                  </button>
                  <button className="icon-btn" onClick={onDismissResume} aria-label="Hinweis ausblenden">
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
    <div className="min-h-[100dvh] flex flex-col p-[calc(var(--safe-t)_+_20px)_calc(var(--safe-r)_+_24px)_calc(var(--safe-b)_+_32px)_calc(var(--safe-l)_+_24px)] max-[640px]:pl-[calc(var(--safe-l)_+_16px)] max-[640px]:pr-[calc(var(--safe-r)_+_16px)]">
      <header className="landing__header flex items-center justify-between max-w-[1040px] w-full m-[0_auto]">
        <div className="brand inline-flex items-center gap-[10px]">
          <img className="block w-[30px] h-[30px] rounded-[8px] [box-shadow:0_4px_14px_-6px_rgba(0,_0,_0,_0.7)]" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="30" height="30" aria-hidden />
          <span className="[font-family:var(--font-display)] text-[22px] font-[600] [letter-spacing:0.01em]">Tabletop</span>
        </div>
        {/* only shown when something is wrong: a green "ready" dot is noise */}
        {connection !== 'open' && <ConnectionHint connection={connection} />}
      </header>

      <main className="[flex:1] grid [place-items:center] [align-content:center] [row-gap:20px] w-full max-w-[1040px] m-[0_auto] pt-[28px] max-[860px]:[place-items:start_center] max-[860px]:pt-[20px]">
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
              <span className="w-[8px] h-[8px] [flex:none] rounded-[50%] [background:var(--ok)] [box-shadow:0_0_0_4px_rgba(111,_207,_151,_0.14)]" aria-hidden />
              <span className="resume__text [flex:1] min-w-[0] text-muted">
                Laufendes Spiel in Raum <span className="mono-code">{resumeCode}</span>
              </span>
              <button className="btn btn--primary btn--sm" onClick={onResume} disabled={pending}>
                Weiterspielen
              </button>
              <button className="icon-btn" onClick={onDismissResume} aria-label="Hinweis ausblenden">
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
              <h1 className="[font-family:var(--font-display)] text-[30px] [line-height:1.1] font-[600] [text-wrap:balance]">Du bist zu einer Runde eingeladen</h1>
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
              <section className="[grid-area:hero] pt-[12px] max-[640px]:text-center max-[640px]:[justify-self:center]">
                <h1 className="hero__title [font-family:var(--font-display)] [font-size:clamp(38px,_5.2vw,_60px)] [line-height:1.02] font-[600] [letter-spacing:-0.015em] [text-wrap:balance] max-[640px]:[font-size:clamp(32px,_10vw,_38px)] max-[640px]:[margin-inline:auto]">
                  Spieleabend,
                  <br />
                  <em className="animate-shimmer ![background-image:linear-gradient(100deg,#f6c08a_0%,var(--accent-2)_38%,#fff3d2_50%,var(--accent-2)_62%,#f6c08a_100%)] ![background-size:250%_100%] ![background-clip:text] ![-webkit-background-clip:text]">ohne Aufräumen.</em>
                </h1>
              </section>

              <section className="games games--three [grid-area:games] grid [grid-template-columns:1fr_1fr_1fr] gap-[12px] max-[640px]:[grid-template-columns:1fr] max-[760px]:[grid-template-columns:1fr]" role="radiogroup" aria-label="Spiel wählen">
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
                    <span className="inline-grid [place-items:center] w-[30px] h-[30px] [flex:none] rounded-[9px] [color:#d9473b] [background:linear-gradient(160deg,_#f8ecd0,_#ecd9b2)] [box-shadow:0_0_0_2px_#8a5a32,_0_6px_16px_-6px_rgba(217,_71,_59,_0.6)]" aria-hidden>
                      <svg viewBox="0 0 32 40" width="64%" height="64%">
                        <path d="M16 3a6.5 6.5 0 0 0-3.6 11.9C9.6 17 8 20.6 7 26c-.6 3 0 5 1.6 6.2C10.5 33.6 13 34 16 34s5.5-.4 7.4-1.8C25 31 25.6 29 25 26c-1-5.4-2.6-9-5.4-11.1A6.5 6.5 0 0 0 16 3Z" fill="currentColor" />
                      </svg>
                    </span>
                    <span>Mensch ärgere dich nicht</span>
                  </span>
                  <span className="game-card__meta">2–6 Spieler · ca. 30 Min</span>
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
                    <span className="inline-grid [place-items:center] w-[30px] h-[30px] [flex:none] rounded-[50%] [color:var(--sg-ink)] [background:radial-gradient(circle_at_35%_30%,_#f7d98a,_var(--sg-gold)_55%,_var(--sg-gold-2))] [box-shadow:inset_0_-2px_3px_rgba(90,_55,_0,_0.35),_0_0_0_2px_rgba(47,_93,_58,_0.9),_0_6px_16px_-6px_rgba(224,_174,_58,_0.7)]" aria-hidden>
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
                    <span className="inline-grid [place-items:center] w-[30px] h-[30px] [flex:none] rounded-[9px] [color:#ffd23a] [background:linear-gradient(135deg,_#1b1d2e,_#2c2250)] [box-shadow:0_0_0_2px_rgba(255,_210,_58,_0.35),_0_6px_16px_-6px_rgba(255,_210,_58,_0.6)]" aria-hidden>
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
                    <span className="hp-logo inline-grid [place-items:center] w-[30px] h-[30px] [flex:none] rounded-[10px] [color:#fffaf1] [background:linear-gradient(135deg,_#7cc48a,_#3f7d4c)] [box-shadow:0_0_0_2px_rgba(232,_180,_58,_0.45),_0_6px_16px_-6px_rgba(95,_174,_107,_0.7)]" aria-hidden>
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
                  <span className="game-card__meta">2–4 Spieler · Hasen, goldene Eichel oder Karotte</span>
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
                    <span className="or-logo inline-grid [place-items:center] w-[30px] h-[30px] [flex:none] rounded-[10px] [color:#bfe1ff] [background:radial-gradient(circle_at_40%_35%,_#2b4f9e,_#101a3d)] [box-shadow:inset_0_0_0_1px_rgba(233,_199,_123,_0.45)]" aria-hidden>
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
                  <span className="game-card__badge">{badge('pecunia')}</span><span className="game-card__title game-card__title--sg"><span className="inline-grid [place-items:center] w-[30px] h-[30px] [flex:none] rounded-[10px] [color:#ffefc9] [background:linear-gradient(135deg,#b9452c,#751f12)] [box-shadow:0_0_0_2px_rgba(242,190,118,0.6)] [font:800_15px/1_Georgia,serif]" aria-hidden>S</span><span>Pecunia non olet</span></span><span className="game-card__meta">2–6 Spieler · Latrinen, Gäste und Sesterzen</span><span className="game-card__dots" aria-hidden>{['#80211d', '#175452', '#77401f', '#57315e'].map((c) => <i key={c} style={{ background: c }} />)}</span>
                </SpotlightCard>
              </section>
              <p className="m-[-4px_0_0] text-center text-[13px] [color:var(--muted,_#9fb3a8)]">Tipp: Doppelklick auf ein Spiel erstellt gleich den Raum, und du sitzt mit am Tisch.</p>

              <section className="panel start-panel" data-game={game}>
                {nameField}
                <button className="btn btn--primary btn--lg" onClick={create} disabled={pending}>
                  {pending ? (
                    <Spinner />
                  ) : (
                    <span className="start-panel__medal hidden max-[640px]:grid max-[640px]:[place-items:center] max-[640px]:[flex:none] max-[640px]:w-[42px] max-[640px]:h-[42px] max-[640px]:rounded-[50%] max-[640px]:[background:var(--lid-2)] max-[640px]:[color:#fff4dc] max-[640px]:[box-shadow:0_0_0_1.5px_#4a3108]" aria-hidden>
                      <GameGlyph game={game} />
                    </span>
                  )}
                  {pending ? 'Erstelle Raum…' : createLabel}
                </button>
                <div className="divider flex items-center gap-[12px] text-[12px] text-faint before:content-[''] before:[flex:1] before:h-[1px] before:[background:var(--line)] after:content-[''] after:[flex:1] after:h-[1px] after:[background:var(--line)]">
                  <span>oder mit Code beitreten</span>
                </div>
                <form
                  className="join-row flex items-center gap-[10px] flex-wrap"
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
    <span className="conn-hint inline-flex items-center gap-[8px] text-[12px] text-faint" data-status={connection} title={label}>
      <i aria-hidden />
      <span className="conn-hint__label">{label}</span>
    </span>
  );
}
