// Landing: the home page (./home/StageHome) and, for a ?room= link, the invite view.

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { GameId } from '@tabletop/shared';
import type { ConnectionStatus } from '../net/transport';
import { loadName, saveName, setUrlRoom } from '../net/session';
import { saveProfileName, useAccount } from '../net/account';
import { AccountChip, ProfileName } from './AccountChip';
import { GLASS, PLAY_LIP, SERIF, StageHome } from './home/StageHome';
import { HOME_GAMES } from './home/games';
import { EASE_OUT, Spinner, XIcon } from './common';

/** the game added last: its card says "Neu" */
const NEWEST_GAME: GameId = 'wolkenkurbel';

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
    return g === 'stadtgold' || g === 'farbblitz' || g === 'hoppel' || g === 'eialarm' || g === 'crocodoc' || g === 'seeschlacht' || g === 'eichhoernchen' || g === 'zinnenwacht' || g === 'orakel' || g === 'donnerbalken' || g === 'drachenhort' || g === 'krone' || g === 'wolkenkurbel' ? g : 'mensch';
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
        <label htmlFor="landing-name" className="text-[13px] font-[700] text-[#ffffffb0]">Dein Name</label>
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
      <button className="cursor-pointer rounded-[13px] border-0 px-[16px] py-[9px] font-sans text-[14px] font-[800] text-[var(--home-ink,#15111c)] [background:var(--home-c,#6fcf97)] [box-shadow:inset_0_1.5px_0_#ffffffb0,0_3px_0_color-mix(in_srgb,var(--home-c,#6fcf97)_45%,#000)] active:translate-y-[2px] active:[box-shadow:none] disabled:opacity-60 [transition:transform_0.12s]" onClick={onResume} disabled={pending}>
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

  const back = HOME_GAMES[0]!;
  return (
    <div className="home relative min-h-[100dvh] overflow-hidden bg-[#0c0a10] text-white" style={{ '--home-c': '#f2a65a' } as CSSProperties}>
      <img src={back.img} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full scale-[1.08] object-cover opacity-35 blur-[10px]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 [background:linear-gradient(0deg,#0c0a10f5_0%,#0c0a10a0_40%,#0c0a10d8_100%)]" />
      <div aria-hidden className="pointer-events-none absolute bottom-[-35vh] left-[-20vw] h-[70vh] w-[70vw] [background:radial-gradient(closest-side,color-mix(in_srgb,var(--home-c)_30%,#0000),#0000)]" />
      <div className="relative flex min-h-[100dvh] flex-col p-[calc(var(--safe-t)_+_20px)_calc(var(--safe-r)_+_clamp(16px,3.4vw,52px))_calc(var(--safe-b)_+_28px)_calc(var(--safe-l)_+_clamp(16px,3.4vw,52px))]">
        <header className="flex items-center justify-between gap-[12px]">
          <div className="inline-flex items-center gap-[10px]">
            <img className="block h-[32px] w-[32px] rounded-[9px] [box-shadow:0_4px_14px_-6px_#000b]" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="32" height="32" aria-hidden />
            <span className={`text-[23px] font-[700] ${SERIF}`}>Tabletop</span>
          </div>
          <div className="flex items-center gap-[12px]">
            {connection !== 'open' && <ConnectionHint connection={connection} />}
            <AccountChip card onName={setName} />
          </div>
        </header>
        <main className="grid flex-1 place-items-center content-center gap-[20px] pt-[20px]">
          <div className="flex flex-col items-center gap-[8px]">
            <AnimatePresence initial={false}>{banner}</AnimatePresence>
          </div>
          <motion.form
            className={`flex w-[min(460px,100%)] flex-col gap-[18px] rounded-[28px] p-[30px_28px_26px] max-[640px]:p-[24px_20px_20px] ${GLASS}`}
            onSubmit={submitInvite}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          >
            <p className="m-0 text-[12px] font-[800] uppercase tracking-[0.18em] text-[var(--home-c)]">Einladung</p>
            <h1 className={`m-0 text-[clamp(30px,5vw,40px)] font-[700] leading-[1.05] text-balance [text-shadow:0_6px_30px_#0009] ${SERIF}`}>Du bist zu einer Runde eingeladen</h1>
            <p className="m-0 text-[16px] text-[#ffffffc4]">
              Raum <span className="rounded-[8px] bg-[#ffffff1a] px-[8px] py-[2px] font-mono font-[800] tracking-[0.12em] text-white">{inviteCode}</span> · das Spiel wählt der Host
            </p>
            {nameField}
            <button
              className={`group relative isolate flex h-[64px] w-full cursor-pointer items-center justify-center gap-[10px] rounded-[20px] text-[19px] font-[800] text-[#171019] [border:0] [background:linear-gradient(180deg,color-mix(in_srgb,var(--home-c)_55%,#fff),var(--home-c)_55%,color-mix(in_srgb,var(--home-c)_82%,#000))] [transition:translate_0.16s_cubic-bezier(0.2,1,0.3,1),box-shadow_0.16s] hover:[translate:0_-3px] active:[translate:0_4px] disabled:opacity-70 ${PLAY_LIP}`}
              type="submit"
              disabled={pending}
            >
              {pending ? <Spinner /> : null}
              {pending ? 'Trete bei…' : connecting ? 'Verbinde… dann beitreten' : 'Beitreten'}
            </button>
            <button
              type="button"
              className="cursor-pointer self-center rounded-[12px] bg-transparent px-[12px] py-[8px] font-sans text-[15px] font-[650] text-[#ffffffb0] [border:0] [transition:color_0.2s,scale_0.12s] hover:text-white active:scale-[0.96]"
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
