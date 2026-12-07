// Bottom turn panel: status line, dice, turn timer and the active player's choices
// (roll, jail options, buy / auction, raise funds, end turn).

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { play } from '../../audio/sound';
import { EASE_OUT, SPRING } from '../common';
import { findLegal, type SgCtx } from './ctx';
import { clock, money, ownable, playerName, spaceName } from './sg';
import { TokenIcon } from './TokenIcon';

/** soft, unhurried entrances (no snap) */
const CALM = { type: 'spring', stiffness: 190, damping: 26 } as const;

interface Props {
  ctx: SgCtx;
  /** revealed dice of the latest roll (after the scene settled) */
  dice: { dice: [number, number]; player: string } | null;
  rolling: boolean;
  /** ms left on the turn timer (null = off) */
  turnLeft: number | null;
  onOpenAssets: () => void;
  /** Roll button: throw the physical dice automatically (absent: send the roll action directly) */
  onRoll?: () => void;
  /** with onRoll: the dice can be thrown right now (not in the hand / in flight) */
  canRoll?: boolean;
  /** the scene finished animating the latest events (the figure stands on its space) */
  settled?: boolean;
}

export function TurnPanel({ ctx, dice, rolling, turnLeft, onOpenAssets, onRoll, canRoll = true, settled = true }: Props) {
  const { game, board, lang, myId, legal, busy, act } = ctx;
  const cur = game.players.find((p) => p.id === game.current)!;
  const myTurn = !!myId && game.current === myId && game.phase !== 'gameOver';
  const curName = playerName(game, ctx.seats, game.current);
  const [confirmBankrupt, setConfirmBankrupt] = useState(false);

  useEffect(() => setConfirmBankrupt(false), [game.phase, game.current]);

  const has = (t: Parameters<typeof findLegal>[1]) => !!findLegal(legal, t);
  const press = (draft: Parameters<SgCtx['act']>[0]) => {
    play('click');
    act(draft);
  };
  const rollDisabled = busy || rolling || !has('roll') || (!!onRoll && !canRoll);
  const pressRoll = () => (onRoll ? onRoll() : press({ type: 'roll' }));

  // ---- keyboard: Space = roll, Enter = main action, E = end turn ----
  const keys = useRef<{ roll?: () => void; main?: () => void; end?: () => void }>({});
  const k: typeof keys.current = {};
  if (myTurn && settled && !busy && !rolling) {
    if ((game.phase === 'orderRoll' || game.phase === 'awaitRoll' || game.phase === 'jailDecision') && !rollDisabled) k.roll = k.main = pressRoll;
    else if (game.phase === 'awaitBuyDecision' && game.pendingBuy !== null && has('buy')) k.main = () => press({ type: 'buy' });
    else if (game.phase === 'raiseFunds' && has('payDebt')) k.main = () => press({ type: 'payDebt' });
    else if (game.phase === 'awaitEndTurn' && has('endTurn')) k.main = k.end = () => press({ type: 'endTurn' });
  }
  keys.current = k;
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      // a focused button already reacts to Space / Enter itself
      if (t?.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
      const f = e.key === ' ' ? keys.current.roll : e.key === 'Enter' ? keys.current.main : e.key === 'e' || e.key === 'E' ? keys.current.end : undefined;
      if (!f) return;
      e.preventDefault();
      f();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ---- status line ----
  let status: string;
  let sub: string | null = null;
  switch (game.phase) {
    case 'orderRoll': {
      const rolls = game.startRolls ?? {};
      status = myTurn ? 'Wer fängt an? Würfle!' : `${curName} würfelt um den Start`;
      const done = (game.startContenders ?? []).filter((id) => rolls[id] !== undefined);
      sub = done.length ? done.map((id) => `${id === myId ? 'Du' : playerName(game, ctx.seats, id)}: ${rolls[id]}`).join(' · ') : 'Der höchste Wurf beginnt';
      break;
    }
    case 'awaitRoll':
      status = myTurn ? (game.rollAgain ? 'Pasch! Du darfst nochmal würfeln' : 'Du bist dran – würfeln!') : `${curName} ist dran`;
      if (!myTurn && game.rollAgain) sub = 'Pasch – würfelt nochmal';
      break;
    case 'jailDecision':
      status = myTurn ? 'Du sitzt im Turm' : `${curName} sitzt im Turm`;
      sub = `Versuch ${cur.jailTurns + 1} von ${game.settings.official.maxJailTurns}`;
      break;
    case 'awaitBuyDecision': {
      const sp = game.pendingBuy !== null ? ownable(board, game.pendingBuy) : null;
      const nm = game.pendingBuy !== null ? spaceName(board, game.pendingBuy, lang) : '';
      // the offer appears once the figure has arrived on the space
      status = !settled ? `${curName} ist unterwegs…` : myTurn ? `${nm} kaufen?` : `${curName} überlegt: ${nm}`;
      sub = sp && settled ? `Preis ${money(sp.price)}` : null;
      break;
    }
    case 'auction':
      status = 'Versteigerung läuft';
      break;
    case 'raiseFunds': {
      const d = game.debt;
      status = myTurn ? `Du musst ${money(d?.amount ?? 0)} aufbringen` : `${curName} muss ${money(d?.amount ?? 0)} aufbringen`;
      if (d) sub = d.payees.length === 1 ? `an ${d.payees[0]!.to === 'bank' ? 'die Bank' : d.payees[0]!.to === 'pot' ? 'den Topf' : playerName(game, ctx.seats, d.payees[0]!.to)}` : 'an mehrere Mitspieler';
      break;
    }
    case 'awaitEndTurn':
      status = myTurn ? 'Fertig? Dann Zug beenden' : `${curName} ist dran`;
      if (myTurn) sub = 'Du kannst noch bauen, handeln oder Hypotheken aufnehmen.';
      break;
    case 'gameOver':
      status = 'Spiel beendet';
      break;
  }
  // what the landing caused (a debt, a decision) is shown once the figure stands on the space
  if (!settled && game.phase !== 'awaitRoll' && game.phase !== 'orderRoll' && game.phase !== 'gameOver') {
    status = `${curName} ist unterwegs…`;
    sub = null;
  }
  if (rolling) status = myTurn ? 'Würfelt…' : `${curName} würfelt…`;

  const debt = game.debt;
  const canPayDebt = has('payDebt');
  const buySpace = game.pendingBuy !== null ? ownable(board, game.pendingBuy) : null;

  return (
    <div className="sg-turn glass" data-mine={myTurn || undefined} data-phase={game.phase} aria-live="polite" style={{ '--pc': cur.color } as React.CSSProperties}>
      {/* a slow band of light passes over the plate whenever the turn changes hands */}
      <span key={game.current} className="sg-turn__sweep" aria-hidden />
      <div className="sg-turn__top">
        <span className="sg-turn__who" aria-hidden>
          <TokenIcon token={ctx.seats.find((st) => st.id === game.current)?.token ?? null} color={cur.color} size={38} />
        </span>
        <div className="sg-turn__text">
          <span className="sg-turn__eyebrow">{game.phase === 'gameOver' ? 'Ende' : myTurn ? 'Dein Zug' : `Am Zug · ${curName}`}</span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={status}
              className="sg-turn__status"
              initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -6, filter: 'blur(3px)', transition: { duration: 0.28, ease: EASE_OUT } }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
            >
              {status}
            </motion.span>
          </AnimatePresence>
          {sub && <span className="sg-turn__sub">{sub}</span>}
        </div>
        <DicePair dice={dice?.dice ?? null} rolling={rolling} />
        {turnLeft !== null && (
          <span className="sg-timer" data-low={turnLeft < 10_000 || undefined} title="Zugzeit" aria-label={`Zugzeit ${Math.ceil(turnLeft / 1000)} Sekunden`}>
            {clock(turnLeft)}
          </span>
        )}
      </div>

      {myTurn && (
        <div className="sg-turn__actions">
          {game.phase === 'orderRoll' && (
            <Btn primary disabled={rollDisabled} onClick={pressRoll}>
              Um den Start würfeln
              <Kbd>Leertaste</Kbd>
            </Btn>
          )}

          {game.phase === 'awaitRoll' && (
            <Btn primary disabled={rollDisabled} onClick={pressRoll}>
              {game.rollAgain ? 'Nochmal würfeln' : 'Würfeln'}
              <Kbd>Leertaste</Kbd>
            </Btn>
          )}

          {game.phase === 'jailDecision' && (
            <>
              <Btn primary disabled={rollDisabled} onClick={pressRoll}>
                Auf Pasch würfeln
                <Kbd>Leertaste</Kbd>
              </Btn>
              <Btn tone="pay" disabled={busy || !has('payJailFine')} onClick={() => press({ type: 'payJailFine' })}>
                {money(game.settings.official.jailFine)} zahlen
              </Btn>
              {(cur.getOutCards.length > 0 || has('useJailCard')) && (
                <Btn tone="card" disabled={busy || !has('useJailCard')} onClick={() => press({ type: 'useJailCard' })}>
                  Freikarte nutzen
                </Btn>
              )}
            </>
          )}

          {game.phase === 'awaitBuyDecision' && buySpace && settled && (
            <>
              <Btn primary disabled={busy || !has('buy')} onClick={() => press({ type: 'buy' })}>
                Kaufen · {money(buySpace.price)}
                <Kbd>Enter</Kbd>
              </Btn>
              <Btn tone="auction" disabled={busy || !has('declineBuy')} onClick={() => press({ type: 'declineBuy' })}>
                Versteigern
              </Btn>
              {has('skipBuy') && (
                <Btn tone="skip" disabled={busy} onClick={() => press({ type: 'skipBuy' })}>
                  Überspringen
                </Btn>
              )}
              <Btn tone="card" onClick={() => ctx.inspect(game.pendingBuy!)}>
                Karte
              </Btn>
              {!has('buy') && <p className="sg-turn__hint">Zu wenig Bargeld – nimm eine Hypothek auf oder lass versteigern.</p>}
            </>
          )}

          {game.phase === 'raiseFunds' && debt && settled && (
            <>
              <div className="sg-debt" role="alert">
                <span className="sg-debt__amount">{money(debt.amount)}</span>
                <span className="sg-debt__text">
                  Schulden · du hast {money(cur.cash)}. Verkaufe Gebäude, nimm Hypotheken auf oder handle.
                </span>
              </div>
              <Btn primary disabled={busy || !canPayDebt} onClick={() => press({ type: 'payDebt' })}>
                Schulden bezahlen
                <Kbd>Enter</Kbd>
              </Btn>
              <Btn tone="skip" onClick={onOpenAssets}>Besitz</Btn>
              <BankruptButton
                armed={confirmBankrupt}
                disabled={busy || !has('declareBankruptcy')}
                onArm={() => setConfirmBankrupt(true)}
                onCancel={() => setConfirmBankrupt(false)}
                onConfirm={() => press({ type: 'declareBankruptcy' })}
              />
            </>
          )}

          {game.phase === 'awaitEndTurn' && (
            <Btn primary disabled={busy || !has('endTurn')} onClick={() => press({ type: 'endTurn' })}>
              Zug beenden
              <Kbd>E</Kbd>
            </Btn>
          )}
        </div>
      )}
    </div>
  );
}

function Btn({
  children,
  primary,
  ghost,
  tone,
  disabled,
  onClick,
}: {
  children: ReactNode;
  primary?: boolean;
  ghost?: boolean;
  /** a colour of its own so neighbouring choices are told apart at a glance */
  tone?: 'auction' | 'skip' | 'card' | 'pay';
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      className={`btn sg-turn__btn ${tone ? `sg-tone sg-tone--${tone} ` : ''}${primary ? 'btn--primary sg-btn-gold' : ghost ? 'btn--ghost' : 'btn--secondary'}`}
      disabled={disabled}
      onClick={onClick}
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={CALM}
    >
      {children}
    </motion.button>
  );
}

function BankruptButton({
  armed,
  disabled,
  onArm,
  onCancel,
  onConfirm,
}: {
  armed: boolean;
  disabled: boolean;
  onArm: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (armed) ref.current?.focus({ preventScroll: true });
  }, [armed]);
  if (!armed)
    return (
      <button type="button" className="btn btn--ghost sg-turn__btn sg-danger-text" disabled={disabled} onClick={onArm}>
        Bankrott erklären
      </button>
    );
  return (
    <span className="sg-confirm" role="group" aria-label="Bankrott bestätigen">
      <button ref={ref} type="button" className="btn sg-turn__btn sg-btn-danger" disabled={disabled} onClick={onConfirm}>
        Wirklich aufgeben?
      </button>
      <button type="button" className="btn btn--ghost sg-turn__btn" onClick={onCancel}>
        Abbrechen
      </button>
    </span>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
};

function DicePair({ dice, rolling }: { dice: [number, number] | null; rolling: boolean }) {
  const label = dice ? `Gewürfelt: ${dice[0]} und ${dice[1]}` : 'Noch nicht gewürfelt';
  return (
    <span className="sg-dice" data-rolling={rolling || undefined} data-doubles={(dice && dice[0] === dice[1]) || undefined} role="img" aria-label={label}>
      {[0, 1].map((k) => (
        <span key={k} className="sg-die">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.svg
              key={dice ? `${dice[k]}-${k}` : 'none'}
              viewBox="0 0 100 100"
              initial={{ opacity: 0, rotate: -40, scale: 0.7 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.1 } }}
              transition={SPRING}
              aria-hidden
            >
              {dice ? PIPS[dice[k]!]!.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" />) : <circle cx="50" cy="50" r="5" opacity=".3" />}
            </motion.svg>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

/** subtle keyboard-shortcut hint inside a button (hidden on touch screens) */
function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="sg-kbd" aria-hidden>
      {children}
    </kbd>
  );
}
