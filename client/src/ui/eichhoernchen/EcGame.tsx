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
import { EcRules } from './EcRules';
import { Squirrel } from './EcIcons';
import { RollDie, WoodButton, WoodTile } from './EcParts';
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
  const [wide, setWide] = useState(false);
  const [rules, setRules] = useState(false);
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
              wide={wide}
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
          <button className="inline-flex items-center justify-center min-w-[46px] h-[44px] p-0 border-0 rounded-full cursor-pointer bg-transparent [color:inherit] [&_svg]:size-[22px]" onClick={() => setWide((w) => !w)} aria-label={wide ? 'Zur Spielansicht' : 'Zur Tischansicht'} title={wide ? 'Zur Spielansicht' : 'Zur Tischansicht'}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={wide ? 'M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3M9 12h6' : 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z'} />
            {!wide && <circle cx="12" cy="12" r="2.6" />}
            </svg>
          </button>
          <SoundToggle bar />
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={playing} compact />
        </CornerBar>
      </div>

      {/* room code, rules and the players */}
      <section className={`absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] z-[30] w-[214px] p-[12px_12px_10px] rounded-[24px] max-[520px]:w-[176px] max-[520px]:p-[9px] ${PANEL}`}>
        <header className="relative z-[3] flex justify-between gap-[6px] m-[0_0_8px] p-[0_0_10px] [border-bottom:2px_dashed_#c9985a66]">
          <button className={`${PILL} group relative !h-[30px] !p-[0_11px] !text-[13px] [letter-spacing:0.18em] aria-[disabled]:cursor-default max-[520px]:!h-[27px] max-[520px]:!p-[0_8px] max-[520px]:!text-[12px]`} aria-disabled={playing || undefined} onClick={() => !playing && void copyInvite()}>
            {!playing && <LinkIcon size={13} />}
            {room.code}
            <CodeTip playing={playing} className="[--code-bg:linear-gradient(#173f33,#0b261e)] [--code-ink:#fff0cf] [--code-line:#c9985a] [--code-head:#e9c796]" />
          </button>
          <button className={`${PILL} !h-[30px] !p-[0_11px] !text-[13px] max-[520px]:!h-[27px] max-[520px]:!p-[0_8px] max-[520px]:!text-[12px]`} onClick={() => setRules(true)}>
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
                <NumberFlow className="min-w-[18px] text-center tabular-nums [font:900_17px/1_Georgia,serif]" value={g.points[i]!} />
              </li>
            );
          })}
        </ul>
        <p className={`m-[10px_0_0] p-[10px_6px_0] [border-top:2px_dashed_#c9985a66] ${LABEL} !text-[11px] flex justify-between items-center gap-[8px]`}>
          <span>Im Baum</span>
          <NumberFlow value={left} suffix={` / ${g.total}`} />
        </p>
      </section>

      <div className="absolute left-1/2 [bottom:calc(var(--safe-b)_+_14px)] [transform:translateX(-50%)] flex flex-col items-center gap-[10px] w-[min(540px,calc(100vw_-_24px))] pointer-events-none z-[40]">
        <AnimatePresence>
          {canPick && (
            <motion.div key="opts" className="pointer-events-auto flex flex-wrap justify-center gap-[8px]" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8, transition: { duration: 0.12 } }}>
              {legal.map((rod, k) => (
                <button key={rod} className={`${PILL} gap-[8px]`} onClick={() => pick(rod, 1)}>
                  <i className="size-[14px] rounded-full [box-shadow:inset_0_-2px_0_rgba(0,0,0,0.25),0_0_0_2px_#fff0cf]" style={{ background: EC_TINTS[g.color]?.face }} />
                  Ast {k + 1}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        {playing && (
          <div className={`pointer-events-auto flex w-full items-center gap-[10px] rounded-[30px] p-[8px_14px_8px_8px] ${PANEL}`} role="status">
            <RollDie color={shown} canRoll={myTurn && g.phase === 'rolling'} busy={busy} onRoll={roll} />
            <div className="min-w-0 grow" aria-live="polite">
              <div className="truncate [font:900_17px/1.15_Georgia,serif]">{myTurn ? 'Du bist dran' : `${cur?.name ?? '?'} am Zug`}</div>
              <div className="[font:700_12px/1.25_system-ui,sans-serif] [color:#e9c796]">{hint}</div>
            </div>
            <div className="flex flex-none gap-[5px] pt-[6px]" aria-label={shown >= 0 ? COLOR_NAMES[shown] : 'noch nicht gewürfelt'}>
              {(shown >= 0 ? COLOR_NAMES[shown]!.toUpperCase().split('') : ['?', '?', '?']).map((ch, i) => (
                <WoodTile key={i} char={ch} size="sm" tint={shown >= 0 ? EC_TINTS[shown] : undefined} />
              ))}
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {g.phase === 'gameOver' && (
          <motion.div className="absolute inset-0 z-[60] grid place-items-center p-[16px] [background:rgba(11,23,15,0.62)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.9, duration: 0.4 }}>
            <motion.div className={`w-[min(420px,100%)] p-[22px_22px_20px] rounded-[30px] text-center ${PANEL}`} initial={{ y: 40, scale: 0.94 }} animate={{ y: 0, scale: 1 }} transition={{ delay: 0.9, type: 'spring', duration: 0.6, bounce: 0.3 }}>
              <h2 className="m-0 [font:900_28px/1.15_Georgia,serif] [color:#fff0cf]">{winners.some((w) => w.id === myId) ? 'Du hast gewonnen!' : winners.length > 1 ? 'Gleichstand' : `${winners[0]?.name ?? '?'} gewinnt`}</h2>
              <ol className="grid gap-[6px] m-[16px_0] p-0 list-none">
                {[...g.players].sort((a, b) => g.points[g.players.indexOf(a)]! - g.points[g.players.indexOf(b)]!).map((p) => (
                  <li key={p.id} className="flex items-center gap-[10px] p-[4px_14px_4px_6px] rounded-full [background:#071e1966] data-[win]:[background:linear-gradient(#fff6e0,#ecd1a3)] data-[win]:[color:#432617]" data-win={g.winners.includes(p.id) || undefined}>
                    <span className="size-[34px] flex-none">
                      <Squirrel seat={seatOf(p.color)} />
                    </span>
                    <span className="grow truncate text-left [font:800_15px/1.2_system-ui,sans-serif]">{p.name}</span>
                    <span className="tabular-nums [font:800_16px/1_system-ui,sans-serif]">{g.points[g.players.indexOf(p)]}</span>
                  </li>
                ))}
              </ol>
              <p className="m-[0_0_14px] text-[13px] [color:#e9c796]">Wer die wenigsten Eichhörnchen hat, gewinnt.</p>
              <div className="flex justify-center gap-[10px]">
                <button className={PILL} onClick={onLeave}>
                  Zurück
                </button>
                {isHost ? (
                  <WoodButton onClick={onAgain}>Nochmal</WoodButton>
                ) : (
                  <span className="self-center text-[13px] [color:#e9c796]">Warten auf den Host …</span>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{rules && <EcRules onClose={() => setRules(false)} />}</AnimatePresence>
    </div>
  );
}
