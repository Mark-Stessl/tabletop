// Bottom turn panel: status line, dice, turn timer and the active player's choices
// (roll, jail options, buy / auction, raise funds, end turn).

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { play } from '../../audio/sound';
import { EASE_OUT, SPRING } from '../common';
import { findLegal, type SgCtx } from './ctx';
import { clock, money, ownable, playerName, spaceColor, spaceName } from './sg';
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
  /** my card lies on its deck, waiting to be drawn */
  drawing?: boolean;
}

export function TurnPanel({ ctx, dice, rolling, turnLeft, onOpenAssets, onRoll, canRoll = true, settled = true, drawing = false }: Props) {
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
      // a button reached with Tab reacts to Space / Enter itself; one merely clicked before does not keep Space
      if (t?.tagName === 'BUTTON' && (e.key === 'Enter' || (e.key === ' ' && t.matches(':focus-visible')))) return;
      const f = e.key === ' ' ? (keys.current.roll ?? keys.current.end) : e.key === 'Enter' ? keys.current.main : undefined;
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
  if (drawing && myTurn) status = 'Zieh deine Karte!';
  if (rolling) status = myTurn ? 'Würfelt…' : `${curName} würfelt…`;

  const debt = game.debt;
  const canPayDebt = has('payDebt');
  const buySpace = game.pendingBuy !== null ? ownable(board, game.pendingBuy) : null;

  // the one main action (roll / end turn) is a big full-width button at the foot of the card: same spot every turn
  // buying is the big decision: larger words and buttons
  const buying = myTurn && game.phase === 'awaitBuyDecision' && !!buySpace && settled;
  const bigAction = myTurn && game.phase === 'orderRoll' ? (
    <Btn big primary disabled={rollDisabled} onClick={pressRoll}>
      Um den Start würfeln
      <Kbd>Leertaste</Kbd>
    </Btn>
  ) : myTurn && game.phase === 'awaitRoll' ? (
    <Btn big primary disabled={rollDisabled} onClick={pressRoll}>
      {game.rollAgain ? 'Nochmal würfeln' : 'Würfeln'}
      <Kbd>Leertaste</Kbd>
    </Btn>
  ) : myTurn && game.phase === 'awaitEndTurn' ? (
    <Btn big primary disabled={busy || !settled || !has('endTurn')} onClick={() => press({ type: 'endTurn' })}>
      Zug beenden
      <Kbd>Leertaste</Kbd>
    </Btn>
  ) : null;

  return (
    <div className="sg-turn glass flex flex-col gap-[10px] p-[10px_12px] rounded-[18px] [background:var(--surface-strong)] [transition:box-shadow_250ms_var(--ease-out),_border-color_250ms_var(--ease-out)] data-[mine]:[border-color:rgba(224,_174,_58,_0.35)] data-[mine]:[box-shadow:var(--shadow-panel),_0_0_0_1px_rgba(224,_174,_58,_0.12),_0_16px_40px_-18px_rgba(224,_174,_58,_0.45)]" data-mine={myTurn || undefined} data-phase={game.phase} aria-live="polite" style={{ '--pc': cur.color } as React.CSSProperties}>
      {/* a slow band of light passes over the plate whenever the turn changes hands */}
      <span key={game.current} className="absolute inset-0 pointer-events-none [background:linear-gradient(105deg,_transparent_30%,_rgba(247,_217,_138,_0.16)_45%,_rgba(255,_248,_236,_0.26)_50%,_rgba(247,_217,_138,_0.16)_55%,_transparent_70%)] [transform:translateX(-110%)] [animation:sg-turn-sweep_1.6s_cubic-bezier(0.33,_1,_0.68,_1)_0.15s_forwards] motion-reduce:[animation:none]" aria-hidden />
      <div className="flex items-center gap-[12px] min-h-[44px] relative">
        {buying ? (
          <motion.button
            key="deed"
            type="button"
            className="group relative flex [flex:none] flex-col w-[54px] h-[72px] p-[0] overflow-hidden rounded-[8px] [border:0] [background:#fbf4e4] [box-shadow:0_6px_14px_-4px_rgba(0,_0,_0,_0.65)] cursor-pointer"
            initial={{ rotateY: 90, rotate: -12, y: 8 }}
            animate={{ rotateY: 0, rotate: -6, y: 0 }}
            whileHover={{ rotate: 0, y: -5, scale: 1.08 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            onClick={() => ctx.inspect(game.pendingBuy!)}
            aria-label="Karte ansehen"
          >
            <span className="block h-[20px] [flex:none]" style={{ background: spaceColor(board, game.pendingBuy!) }} />
            <span className="mx-[8px] mt-[8px] h-[3px] rounded-full [background:#22170b] opacity-70" />
            <span className="mx-[11px] mt-[5px] h-[3px] rounded-full [background:#22170b] opacity-25" />
            <span className="mx-[11px] mt-[4px] h-[3px] rounded-full [background:#22170b] opacity-25" />
            <span className="mt-[auto] pb-[6px] [font:800_9.5px/1_var(--font-sans)] [letter-spacing:0.08em] uppercase [color:#22170b]">Karte</span>
            <span className="pointer-events-none absolute inset-y-[0] left-[0] w-[35%] animate-shine [background:linear-gradient(90deg,_transparent,_rgba(255,_255,_255,_0.7),_transparent)] motion-reduce:hidden" aria-hidden />
          </motion.button>
        ) : (
        <motion.span
          key={myTurn ? 'mine' : 'theirs'}
          className="[flex:none] rounded-[50%]"
          initial={{ scale: 0.6 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 14 }}
        >
        <span className="sg-turn__who [flex:none] grid [place-items:center] w-[50px] h-[50px] rounded-[50%] [background:radial-gradient(circle_at_35%_30%,_color-mix(in_oklab,_var(--pc)_35%,_#fff8ec),_color-mix(in_oklab,_var(--pc)_60%,_#13203a))] [box-shadow:0_0_0_2px_var(--gold,_#e0ae3a),_0_0_0_5px_rgba(19,_32,_58,_0.9),_0_0_0_6px_rgba(247,_217,_138,_0.35),_0_0_18px_-2px_var(--pc)]" aria-hidden>
          <TokenIcon token={ctx.seats.find((st) => st.id === game.current)?.token ?? null} color={cur.color} size={38} />
        </span>
        </motion.span>
        )}
        <div className="sg-turn__text [flex:1] min-w-[0] flex flex-col">
          <span className="[font:700_10.5px/1.3_var(--font-display)] [letter-spacing:0.22em] uppercase [color:color-mix(in_oklab,_var(--pc)_45%,_#f7d98a)] opacity-[0.9]">{game.phase === 'gameOver' ? 'Ende' : myTurn ? 'Dein Zug' : `Am Zug · ${curName}`}</span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={status}
              className={`sg-turn__status ${buying ? '!text-[27px] !leading-[1.25]' : ''}`}
              initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -6, filter: 'blur(3px)', transition: { duration: 0.28, ease: EASE_OUT } }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
            >
              {status}
            </motion.span>
          </AnimatePresence>
          {sub && <span className={`sg-turn__sub ${buying ? 'text-[17px] font-[700] [color:#f7d98a]' : 'text-[12.5px] text-muted'}`}>{sub}</span>}
        </div>
        <DicePair dice={dice?.dice ?? null} rolling={rolling} />
        {turnLeft !== null && (
          <span className="[flex:none] min-w-[52px] h-[30px] inline-grid [place-items:center] p-[0_8px] rounded-[9px] text-[13px] font-[700] [font-variant-numeric:tabular-nums] [color:var(--sg-sage)] [background:rgba(63,_122,_76,_0.22)] [transition:color_200ms_var(--ease-out),_background-color_200ms_var(--ease-out)] data-[low]:[color:#ffd0c7] data-[low]:[background:rgba(200,_85,_61,_0.3)]" data-low={turnLeft < 10_000 || undefined} title="Zugzeit" aria-label={`Zugzeit ${Math.ceil(turnLeft / 1000)} Sekunden`}>
            {clock(turnLeft)}
          </span>
        )}
      </div>

      {myTurn && !bigAction && (
        <div className={`relative gap-[8px] ${buying ? 'grid grid-cols-[2fr_1fr] gap-[10px] [&>button]:![--btn-h:62px] [&>button]:rounded-[14px] [&>button]:text-[18px] [&>.btn--primary]:!text-[21px]' : 'flex flex-wrap [&>button]:flex-1'}`}>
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
              <Btn tone="skip" disabled={busy || !has('declineBuy')} onClick={() => press({ type: 'declineBuy' })}>
                Nicht kaufen
              </Btn>
              {!has('buy') && <p className="sg-turn__hint col-span-2 text-[12.5px] text-muted">Zu wenig Bargeld – lass es bei der Bank.</p>}
            </>
          )}

          {game.phase === 'raiseFunds' && debt && settled && (
            <>
              <div className="[flex-basis:100%] flex items-center gap-[12px] p-[10px_12px] rounded-[12px] [background:rgba(200,_85,_61,_0.14)] [border:1px_solid_rgba(240,_122,_106,_0.3)]" role="alert">
                <span className="[font-family:var(--font-display)] text-[22px] font-[700] [color:#ffb4a8] whitespace-nowrap">{money(debt.amount)}</span>
                <span className="text-[12.5px] text-muted">
                  Schulden · du hast {money(cur.cash)}. Verkaufe Gebäude oder nimm Hypotheken auf.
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
        </div>
      )}

      {bigAction}
    </div>
  );
}

function Btn({
  children,
  big,
  primary,
  ghost,
  tone,
  disabled,
  onClick,
}: {
  children: ReactNode;
  big?: boolean;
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
      className={`btn sg-turn__btn ${big ? 'relative overflow-hidden w-full [--btn-h:56px] rounded-[14px] text-[19px] font-[700] ' : ''}${tone ? `sg-tone sg-tone--${tone} ` : ''}${primary ? 'btn--primary sg-btn-gold' : ghost ? 'btn--ghost' : 'btn--secondary'}`}
      disabled={disabled}
      onClick={onClick}
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={CALM}
    >
      {children}
      {big && !disabled && <span className="pointer-events-none absolute inset-y-[0] left-[0] w-[18%] animate-shine [background:linear-gradient(90deg,_transparent,_rgba(255,_255,_255,_0.45),_transparent)] motion-reduce:hidden" aria-hidden />}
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
      <button type="button" className="btn btn--ghost sg-turn__btn text-danger" disabled={disabled} onClick={onArm}>
        Bankrott erklären
      </button>
    );
  return (
    <span className="flex gap-[8px] [flex:1_1_100%]" role="group" aria-label="Bankrott bestätigen">
      <button ref={ref} type="button" className="btn sg-turn__btn [color:#fff3ef] [background:linear-gradient(180deg,_#e3705f,_#b9483a)]" disabled={disabled} onClick={onConfirm}>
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
    <span className="sg-dice inline-flex gap-[5px] [flex:none]" data-rolling={rolling || undefined} data-doubles={(dice && dice[0] === dice[1]) || undefined} role="img" aria-label={label}>
      {[0, 1].map((k) => (
        <span key={k} className="sg-die grid [place-items:center] w-[38px] h-[38px] rounded-[9px] [background:linear-gradient(180deg,_#fbf3e6,_#e6d8c2)] [box-shadow:inset_0_-2px_3px_rgba(90,_60,_30,_0.25),_0_4px_10px_-4px_rgba(0,_0,_0,_0.6)] overflow-hidden max-[640px]:w-[32px] max-[640px]:h-[32px]">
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
    <kbd className="sg-kbd ml-[6px] inline-block [@media_(hover:_none)]:hidden" aria-hidden>
      {children}
    </kbd>
  );
}
