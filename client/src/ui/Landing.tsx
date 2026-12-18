// Landing: the home page (./home/StageHome) and, for a ?room= link, the invite view.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { GameId } from '@tabletop/shared';
import type { ConnectionStatus } from '../net/transport';
import { loadName, saveName, setUrlRoom } from '../net/session';
import { saveProfileName, useAccount } from '../net/account';
import { AccountChip, ProfileName } from './AccountChip';
import { StageHome } from './home/StageHome';
import { EASE_OUT, Spinner, XIcon } from './common';

/** the game added last: its card says "Neu" */
const NEWEST_GAME: GameId = 'seeschlacht';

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
    return g === 'stadtgold' || g === 'farbblitz' || g === 'hoppel' || g === 'crocodoc' || g === 'seeschlacht' || g === 'orakel' || g === 'pecunia' ? g : 'mensch';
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
          autoFocus
          enterKeyHint="go"
          onChange={(e) => {
            setName(e.target.value);
            if (nameError) setNameError(false);
          }}
        />
      )}
      <AnimatePresence initial={false}>
        {nameError && (
          <motion.span
            className="field__error"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            Bitte gib einen Namen ein.
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );

  const banner = resumeCode && (
    <motion.div
      key="resume"
      className="flex w-[min(420px,calc(100vw-32px))] items-center gap-[12px] rounded-[20px] bg-[#14101acc] p-[10px_10px_10px_16px] text-[14px] font-[600] text-white backdrop-blur-[18px] [box-shadow:inset_0_0_0_1px_#ffffff1f,0_16px_36px_-16px_#000]"
      role="region"
      aria-label="Laufendes Spiel"
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
    >
      <span className="w-[8px] h-[8px] [flex:none] rounded-[50%] [background:var(--ok)] [box-shadow:0_0_0_4px_rgba(111,_207,_151,_0.14)]" aria-hidden />
      <span className="resume__text [flex:1] min-w-[0] text-[#ffffffd6]">
        Laufendes Spiel in Raum <span className="mono-code">{resumeCode}</span>
      </span>
      <button className="cursor-pointer rounded-[13px] border-0 px-[16px] py-[9px] font-sans text-[14px] font-[800] text-[#15111c] [background:var(--home-c,#6fcf97)] [box-shadow:inset_0_1.5px_0_#ffffffb0,0_3px_0_color-mix(in_srgb,var(--home-c,#6fcf97)_45%,#000)] active:translate-y-[2px] active:[box-shadow:none] disabled:opacity-60 [transition:transform_0.12s]" onClick={onResume} disabled={pending}>
        Weiterspielen
      </button>
      <button className="grid size-[32px] flex-none cursor-pointer place-items-center rounded-full border-0 bg-[#ffffff14] text-[#ffffffb0] active:scale-[0.92] [transition:transform_0.12s]" onClick={onDismissResume} aria-label="Hinweis ausblenden">
        <XIcon />
      </button>
    </motion.div>
  );

  if (!inviteCode) {
    return (
      <StageHome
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
        onQuick={quick}
        wantRoom={wantRoom}
        onJoin={join}
        top={
          (connection !== 'open' || resumeCode) && (
            <>
              {connection !== 'open' && <ConnectionHint connection={connection} />}
              <AnimatePresence initial={false}>{banner}</AnimatePresence>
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
        <AnimatePresence initial={false}>{banner}</AnimatePresence>
        <motion.form
          className="panel invite"
          onSubmit={submitInvite}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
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
      </main>
    </div>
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
