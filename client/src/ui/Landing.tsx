// Landing: brand, game picker, name, create room / join with code. A ?room= link opens the invite view.

import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { COLORS } from '@tabletop/shared';
import type { ConnectionStatus } from '../net/client';
import { loadName, saveName, setUrlRoom } from '../net/session';
import { CodeInput } from './CodeInput';
import { COLOR_HEX, EASE_OUT, Spinner, XIcon } from './common';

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
  onCreate: (name: string) => void;
  onJoin: (code: string, name: string) => void;
  onDismissInvite: () => void;
}

const NAME_MAX = 16;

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
}: Props) {
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState('');
  const [nameError, setNameError] = useState(false);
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
    return trimmed;
  }

  function create() {
    const n = requireName();
    if (n) onCreate(n);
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
        enterKeyHint={inviteCode ? 'go' : 'done'}
        onChange={(e) => {
          setName(e.target.value);
          if (nameError) setNameError(false);
        }}
      />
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
    </label>
  );

  return (
    <div className="landing">
      <header className="landing__header">
        <div className="brand">
          <span className="brand__mark" aria-hidden>
            {COLORS.map((c) => (
              <i key={c} style={{ background: COLOR_HEX[c] }} />
            ))}
          </span>
          <span className="brand__name">Tabletop</span>
        </div>
        <ConnectionHint connection={connection} />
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
                Mensch ärgere dich nicht · Raum <span className="mono-code">{inviteCode}</span>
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
                <p className="hero__lead">Raum erstellen, Link teilen, loswürfeln. Freunde, Familie oder Bots – bis zu vier am Tisch.</p>
              </section>

              <section className="games" aria-label="Spiele">
                <SpotlightCard>
                  <div className="game-card__badge">Jetzt spielen</div>
                  <h2 className="game-card__title">Mensch ärgere dich nicht</h2>
                  <p className="game-card__meta">2–4 Spieler · ca. 30 Min · Bots möglich</p>
                  <div className="game-card__dots" aria-hidden>
                    {COLORS.map((c) => (
                      <i key={c} style={{ background: COLOR_HEX[c] }} />
                    ))}
                  </div>
                </SpotlightCard>
                <div className="game-card game-card--soon" aria-disabled>
                  <h2 className="game-card__title">Weitere Spiele</h2>
                  <p className="game-card__meta">kommen bald</p>
                </div>
              </section>

              <section className="panel start-panel">
                {nameField}
                <button className="btn btn--primary btn--lg" onClick={create} disabled={pending}>
                  {pending ? <Spinner /> : null}
                  {pending ? 'Erstelle Raum…' : 'Raum erstellen'}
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

/** Magic-UI-style soft spotlight that follows the pointer; static on touch. */
function SpotlightCard({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  function onMove(e: PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }
  return (
    <div ref={ref} className="game-card game-card--active" onPointerMove={onMove}>
      {children}
    </div>
  );
}

function ConnectionHint({ connection }: { connection: ConnectionStatus }) {
  const label = connection === 'open' ? 'Server verbunden' : connection === 'connecting' ? 'Verbinde…' : 'Verbindung unterbrochen';
  return (
    <span className="conn-hint" data-status={connection} title={label}>
      <i aria-hidden />
      <span className="conn-hint__label">{label}</span>
    </span>
  );
}
