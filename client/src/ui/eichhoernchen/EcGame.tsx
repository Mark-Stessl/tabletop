// Eichhörnchenalarm game screen: the oak plus a small HUD (whose turn, the squirrels each player has, the roll
// button, the branches to pull, game over). Roll and pull send one action with game.seq. Every table simulates the
// pulls itself; the host's table reports the result.

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { eichhoernchen, EC_SEAT_COLORS, type RoomInfo } from '@tabletop/shared';
import type { EcRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import NumberFlow from '@number-flow/react';
import { play } from '../../audio/sound';
import { CodeTip, copyText, HostChip, LinkIcon } from '../common';
import { roomLink } from '../../net/session';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { BAR_LINE, BAR_THEME, CornerBar } from '../CornerBar';
import { useSpace } from '../useSpace';
import { EcRules } from './EcRules';
import { Squirrel } from './EcIcons';
import { RodButton, RollDie, WoodTile } from './EcParts';
import { EcWin } from './EcWin';
import { ecPlay } from '../../scene/oak/ecSound.js';
import { ecToast } from './ecToast';
import { EC_ADJ, EC_TINTS, LABEL, PANEL, PILL } from './ecStyle';

type View = eichhoernchen.View;

const EcScene = lazy(() => import('../../scene/oak/EcScene'));

const BUSY_TIMEOUT_MS = 6000;
const COLOR_NAMES = eichhoernchen.EC_COLORS;

interface Props {
  room: RoomInfo;
  ec: EcRoomState & { game: View };
  error: RoomError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAction: (a: eichhoernchen.Action) => void;
  onAgain: () => void;
  onLeave: () => void;
}

const seatOf = (color: string) => Math.max(0, EC_SEAT_COLORS.indexOf(color as (typeof EC_SEAT_COLORS)[number]));

export function EcGame({ room, ec, error, myId, isHost, hostTab, onAction, onAgain, onLeave }: Props) {
  const g = ec.game;
  const [sceneReady, onSceneReady] = useSceneReady();
  const me = g.players.find((p) => p.id === myId) ?? null;
  const cur = g.players[g.current];
  const playing = g.phase !== 'gameOver';
  const myTurn = playing && !!me && cur?.id === me.id;
  const [sentSeq, setSentSeq] = useState(-1);
  /** the table is still showing a pull */
  const [showing, setShowing] = useState(false);
  const [sceneHint, setSceneHint] = useState('');
  // camera: 0 play, 1 whole table, 2 behind my own seat (smoothly over to my squirrels)
  const [view, setView] = useState(0);
  const wide = view === 1;
  const mySeat = g.players.findIndex((p) => p.id === myId);
  const [rules, setRules] = useState(false);
  const [hoverRod, setHoverRod] = useState(-1);
  const busy = sentSeq === g.seq || showing;
  const names = g.players.map((p) => p.name);
  const nameOf = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?';
  const legal = g.phase === 'pulling' ? eichhoernchen.legalRods(g) : [];
  const canPick = myTurn && g.phase === 'pulling' && !busy;

  useEffect(() => setSentSeq(-1), [error?.id]);
  useEffect(() => {
    if (sentSeq !== g.seq) return;
    const t = setTimeout(() => setSentSeq(-1), BUSY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [sentSeq, g.seq]);

  const send = (a: eichhoernchen.Action) => {
    setSentSeq(g.seq);
    onAction(a);
  };
  const roll = () => {
    if (!myTurn || g.phase !== 'rolling' || busy) return;
    play('click');
    send({ type: 'roll', seq: g.seq });
  };
  // Space presses the die, so it spins as after a click
  useSpace(myTurn && g.phase === 'rolling' && !busy && !rules ? () => document.querySelector<HTMLButtonElement>('.ec-die-scene[data-can]')?.click() : null);
  const pick = (rod: number, sign: 1 | -1) => {
    if (!canPick || !legal.includes(rod)) return;
    send({ type: 'take', seq: g.seq, rod, sign });
  };

  // what the table says about the roll
  const seen = useRef(ec.eventsSeq);
  useEffect(() => {
    if (seen.current === ec.eventsSeq) return;
    seen.current = ec.eventsSeq;
    for (const e of ec.events) {
      if (e.type === 'rolled') {
        play('click');
        if (e.skipped) ecToast(`${COLOR_NAMES[e.color]} ist weg`, `${nameOf(e.player)} setzt aus.`);
      }
      if (e.type === 'scored' && e.scored > 0) ecToast(`+${e.scored} für ${nameOf(e.player)}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ec.eventsSeq]);

  const over = g.phase === 'gameOver';
  useEffect(() => {
    if (!over) return;
    const t = setTimeout(() => ecPlay('win'), 900);
    return () => clearTimeout(t);
  }, [over]);

  async function copyInvite() {
    const link = roomLink(room.code);
    if (await copyText(link)) ecToast('Link kopiert', 'Schick ihn an deine Mitspieler.');
    else ecToast('Link zum Teilen', link, 10_000);
  }

  const left = g.total - g.points.reduce((a, b) => a + b, 0);
  const min = Math.min(...g.points);
  const winners = g.players.filter((p) => g.winners.includes(p.id));
  const hint =
    g.phase === 'filling'
      ? sceneHint || 'Eichhörnchen fallen in die Eiche'
      : g.phase === 'rolling'
        ? myTurn
          ? 'Würfle die Astfarbe'
          : `${cur?.name ?? '?'} würfelt`
        : g.phase === 'pulling'
          ? myTurn
            ? `${COLOR_NAMES[g.color]} · Markierten Ast ziehen`
            : `${cur?.name ?? '?'} zieht einen ${EC_ADJ[g.color]} Ast`
          : g.phase === 'moving'
            ? sceneHint || 'Ast wird gezogen …'
            : winners.length > 1
              ? `Gleichstand · ${winners.map((w) => w.name).join(' & ')}`
              : `${winners[0]?.name ?? '?'} gewinnt!`;
  const shown = g.phase === 'rolling' ? -1 : g.color;

  return (
    <div className="fixed inset-0 overflow-hidden select-none [-webkit-user-select:none] [background:#0f2a22]">
      <div className="absolute inset-0">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <Suspense fallback={null}>
            <EcScene
              game={g}
              names={names}
              isHost={isHost}
              canPick={canPick}
              view={view}
              mySeat={mySeat}
              focusRod={canPick ? hoverRod : -1}
              onPick={pick}
              onFilled={(seq) => onAction({ type: 'ready', seq })}
              onScored={(seq, scored) => onAction({ type: 'done', seq, scored })}
              onHint={setSceneHint}
              onBusy={setShowing}
              onReady={onSceneReady}
            />
          </Suspense>
          <GameLoading game="eichhoernchen" show={!sceneReady} />
        </SceneBoundary>
      </div>

      <div className="absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] [right:calc(var(--safe-r)_+_12px)] flex justify-between items-start pointer-events-none z-[40]">
        <span />
        <CornerBar className={BAR_THEME.eichhoernchen}>
          {hostTab && (
            <>
              <HostChip compact />
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <button className="inline-flex items-center justify-center min-w-[46px] h-[44px] p-0 border-0 rounded-full cursor-pointer bg-transparent [color:inherit] [&_svg]:size-[22px]" onClick={() => { ecPlay('tap'); setView((v) => (v === 0 ? 1 : v === 1 && mySeat >= 0 ? 2 : 0)); }} aria-label={view === 0 ? 'Zur Tischansicht' : view === 1 && mySeat >= 0 ? 'Zu meinen Eichhörnchen' : 'Zur Spielansicht'} title={view === 0 ? 'Zur Tischansicht' : view === 1 && mySeat >= 0 ? 'Zu meinen Eichhörnchen' : 'Zur Spielansicht'}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={view === 0 ? 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z' : view === 1 && mySeat >= 0 ? 'M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10Z' : 'M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3M9 12h6'} />
            {view === 0 && <circle cx="12" cy="12" r="2.6" />}
            {view === 1 && mySeat >= 0 && <circle cx="12" cy="10.5" r="2.4" />}
            </svg>
          </button>
          <SoundToggle bar />
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={playing} compact />
        </CornerBar>
      </div>

      {/* room code, rules and the players */}
      <section className={`absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] z-[30] w-[262px] p-[14px_14px_12px] rounded-[26px] max-[520px]:w-[206px] max-[520px]:p-[10px] ${PANEL}`}>
        <header className="relative z-[3] flex justify-between gap-[6px] m-[0_0_8px] p-[0_0_10px] [border-bottom:2px_dashed_#c9985a66]">
          <button className={`${PILL} group relative !h-[30px] !p-[0_11px] !text-[13px] [letter-spacing:0.18em] aria-[disabled]:cursor-default max-[520px]:!h-[27px] max-[520px]:!p-[0_8px] max-[520px]:!text-[12px]`} aria-disabled={playing || undefined} onClick={() => !playing && void copyInvite()}>
            {!playing && <LinkIcon size={13} />}
            {room.code}
            <CodeTip playing={playing} className="[--code-bg:linear-gradient(#173f33,#0b261e)] [--code-ink:#fff0cf] [--code-line:#c9985a] [--code-head:#e9c796]" />
          </button>
          <button className={`${PILL} !h-[30px] !p-[0_11px] !text-[13px] max-[520px]:!h-[27px] max-[520px]:!p-[0_8px] max-[520px]:!text-[12px]`} onClick={() => { ecPlay('tap'); setRules(true); }}>
            Regeln
          </button>
        </header>
        <ul className="relative z-[1] grid gap-[4px] m-0 p-0 list-none">
          {g.players.map((p, i) => {
            const active = playing ? i === g.current : g.points[i] === min;
            return (
              <li key={p.id} className="flex items-center gap-[8px] p-[3px_10px_3px_4px] rounded-full [transition:background-color_250ms] [background:#071e1966] data-[on]:[background:linear-gradient(#fff6e0,#ecd1a3)] data-[on]:[color:#432617]" data-on={active || undefined}>
                <span className="size-[30px] flex-none max-[520px]:size-[24px]">
                  <Squirrel seat={seatOf(p.color)} />
                </span>
                <span className="grow truncate [font:800_13px/1.2_system-ui,sans-serif]">
                  {p.name}
                  {p.id === myId && <small> · Du</small>}
                </span>
                <NumberFlow className="min-w-[22px] text-center tabular-nums [font:800_20px/1_ui-rounded,system-ui,sans-serif]" value={g.points[i]!} />
              </li>
            );
          })}
        </ul>
        <div className="m-[10px_0_0] p-[10px_4px_0] [border-top:2px_dashed_#c9985a66]">
          <div className="flex items-center gap-[9px]">
            <span className="size-[30px] flex-none"><Squirrel seat={0} /></span>
            <span className="grow [font:800_12px/1.15_system-ui,sans-serif] uppercase [letter-spacing:0.1em] [color:#e9c796]">Eichhörnchen<br />im Baum</span>
            <span className="inline-flex flex-none items-baseline gap-[4px] whitespace-nowrap [color:#fff0cf]">
              <NumberFlow className="[font:800_28px/1_ui-rounded,system-ui,sans-serif] tabular-nums" value={left} />
              <small className="whitespace-nowrap [font:800_14px/1_ui-rounded,system-ui,sans-serif] [color:#e9c796]">/ {g.total}</small>
            </span>
          </div>
          <div className="mt-[8px] h-[9px] overflow-hidden rounded-full [background:#071e19] [box-shadow:inset_0_1px_3px_#000a,0_0_0_1.5px_#c9985a88]">
            <div className="h-full rounded-full [background:linear-gradient(#f2cf98,#b9783e)] [transition:width_500ms_cubic-bezier(0.23,1,0.32,1)]" style={{ width: `${(100 * left) / Math.max(1, g.total)}%` }} />
          </div>
        </div>
      </section>

      <div className="absolute left-1/2 [bottom:calc(var(--safe-b)_+_14px)] [transform:translateX(-50%)] flex flex-col items-center gap-[10px] w-[min(540px,calc(100vw_-_24px))] pointer-events-none z-[40]">
        {playing && (
          <div className={`pointer-events-auto w-full overflow-hidden rounded-[30px] ${PANEL} ${myTurn && g.phase === 'rolling' ? 'ec-my-bar' : ''}`}
            role="status"
            // the whole golden card rolls, not only the die (the die button stays the one the keyboard reaches)
            onClick={(e) => {
              const die = e.currentTarget.querySelector<HTMLButtonElement>('.ec-die-scene[data-can]');
              if (die && !die.contains(e.target as Node)) die.click();
            }}
          >
            <div className="flex items-center gap-[10px] p-[8px_14px_8px_8px]">
            <RollDie color={shown} canRoll={myTurn && g.phase === 'rolling'} busy={busy} onRoll={roll} />
            <div className="min-w-0 grow" aria-live="polite">
              <div className="ec-my-title truncate [font:900_17px/1.15_Georgia,serif]">{myTurn ? 'Du bist dran' : `${cur?.name ?? '?'} am Zug`}</div>
              <div className="ec-my-hint [font:700_12px/1.25_system-ui,sans-serif] [color:#e9c796]">{hint}</div>
            </div>
            {shown >= 0 && (
              <div className="flex-none self-center" aria-label={COLOR_NAMES[shown]}>
                <WoodTile char={COLOR_NAMES[shown]!.toUpperCase()} size="sm" tint={EC_TINTS[shown]} />
              </div>
            )}
            </div>
            <AnimatePresence initial={false}>
              {canPick && (
                <motion.div key="opts" className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
                  <div className="flex items-center gap-[14px] p-[10px_18px_12px] [background:rgba(7,20,15,0.6)] [border-top:2px_dashed_rgba(201,152,90,0.35)]">
                    <span className={`${LABEL} !text-[11px] whitespace-nowrap max-[420px]:hidden`}>Welchen Ast?</span>
                    {legal.map((rod, k) => (
                      <RodButton key={rod} tint={EC_TINTS[g.color]!} onHover={(on) => setHoverRod(on ? rod : -1)} onClick={() => { play('click'); pick(rod, 1); }}>
                        Ast {k + 1}
                      </RodButton>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      <AnimatePresence>{g.phase === 'gameOver' && <EcWin g={g} myId={myId} isHost={isHost} onAgain={onAgain} onLeave={onLeave} />}</AnimatePresence>

      <AnimatePresence>{rules && <EcRules onClose={() => setRules(false)} />}</AnimatePresence>
    </div>
  );
}
