// Zinnenwacht game screen: the castle table plus a small HUD (the houses, whose turn, the die, tools for the
// camera, game over). Roll / move / place each send one action with game.seq; the room rolls the die and
// checks every move, so every table just shows what the room says.

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { zinnenwacht, type RoomInfo } from '@tabletop/shared';
import type { ZwRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { CodeTip, copyText, HostChip, LinkIcon } from '../common';
import { roomLink } from '../../net/session';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { BAR_LINE, BAR_THEME, CornerBar } from '../CornerBar';
import type { SceneApi } from '../../scene/zinnen/ZwScene';
import { ZwRules } from './ZwRules';
import { ZwWin } from './ZwWin';
import { GO, LABEL, PANEL, PILL } from './zwStyle';
import { Shield, houseName, zwToast } from './ZwParts';
import { ZwLots } from './ZwLots';
import { useWornDice } from '../profile/dice';
import { useSpace } from '../useSpace';

type View = zinnenwacht.View;

const ZwScene = lazy(() => import('../../scene/zinnen/ZwScene'));

const BUSY_TIMEOUT_MS = 6000;

interface Props {
  room: RoomInfo;
  zw: ZwRoomState & { game: View };
  error: RoomError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAction: (a: zinnenwacht.Action) => void;
  onAgain: () => void;
  onLeave: () => void;
}

export function ZwGame({ room, zw, error, myId, isHost, hostTab, onAction, onAgain, onLeave }: Props) {
  const g = zw.game;
  const [sceneReady, onSceneReady] = useSceneReady();
  const me = g.players.find((p) => p.id === myId) ?? null;
  const cur = g.players[g.current]!;
  const playing = g.phase !== 'gameOver';
  const myTurn = playing && !!me && cur.id === me.id;
  const [sentSeq, setSentSeq] = useState(-1);
  /** the table is still showing a move */
  const [showing, setShowing] = useState(false);
  const [rules, setRules] = useState(false);
  /** the board from above, or the whole room */
  const [room3d, setRoom3d] = useState(false);
  const api = useRef<SceneApi | null>(null);
  /** the dice for the first turn are being thrown */
  const [lots, setLots] = useState(() => g.seq === 0 && !!g.start && playing);
  const skin = useWornDice(cur.id);
  const [refused, setRefused] = useState(0);
  const busy = sentSeq === g.seq || showing || lots;
  const nameOf = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?';
  const houseOfId = (id: string) => g.players.find((p) => p.id === id)?.house ?? 0;

  useEffect(() => {
    setSentSeq(-1);
    if (error?.id) setRefused((n) => n + 1);
  }, [error?.id]);
  useEffect(() => {
    if (sentSeq !== g.seq) return;
    const t = setTimeout(() => {
      setSentSeq(-1);
      setRefused((n) => n + 1);
    }, BUSY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [sentSeq, g.seq]);

  const send = (a: zinnenwacht.Action) => {
    setSentSeq(g.seq);
    onAction(a);
  };
  const canRoll = myTurn && g.phase === 'rolling' && !busy && sceneReady;
  /** the die flies first, then its throw is sent (onRoll) */
  const roll = () => canRoll && api.current?.roll();
  useSpace(canRoll && !rules ? roll : null);

  // what the table says about the die and the fights
  const seen = useRef(zw.eventsSeq);
  useEffect(() => {
    if (seen.current === zw.eventsSeq) return;
    seen.current = zw.eventsSeq;
    for (const e of zw.events) {
      if (e.type === 'started' && g.start) setLots(true);
      if (e.type === 'rolled') {
        // not before the die lies still
        if (e.stuck) setTimeout(() => zwToast(`${e.roll} – kein Weg frei`, `${nameOf(e.player)} setzt aus.`, houseOfId(e.player)), 1700);
      }
      if (e.type === 'moved' && e.victim !== null) zwToast('Ritter geschlagen', `${nameOf(e.player)} wirft einen Ritter von Haus ${houseName(g.men[e.victim]!.h)} zurück.`, houseOfId(e.player));
      if (e.type === 'moved' && e.barrier) zwToast('Sperre aufgenommen', `${nameOf(e.player)} setzt sie neu.`, houseOfId(e.player));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zw.eventsSeq]);

  async function copyInvite() {
    const link = roomLink(room.code);
    if (await copyText(link)) zwToast('Link kopiert', 'Schick ihn an deine Mitspieler.');
    else zwToast('Link zum Teilen', link, 10_000);
  }

  const board = zinnenwacht.boardOf(g);
  const falling = showing && zw.events.some((e) => e.type === 'rolled');
  const hint = falling
    ? 'Der Würfel rollt'
    : g.phase === 'gameOver'
      ? `${nameOf(g.winner ?? '')} erobert die Feste!`
      : g.phase === 'rolling'
        ? myTurn
          ? 'Wirf den Würfel oder drück die Leertaste'
          : `${cur.name} würfelt`
        : g.phase === 'moving'
          ? myTurn
            ? zinnenwacht.options(g).size > 1
              ? 'Tippe einen deiner Ritter an, dann ein goldenes Zielfeld'
              : 'Tippe das goldene Zielfeld an'
            : `${cur.name} wählt einen Ritter`
          : myTurn
            ? 'Setze die Sperre auf einen freien Stein'
            : `${cur.name} setzt eine Sperre`;

  return (
    <div className="fixed inset-0 overflow-hidden select-none [-webkit-user-select:none] [background:#10181b]">
      <div className="absolute inset-0">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <Suspense fallback={null}>
            <ZwScene
              game={g}
              events={zw.events}
              eventsSeq={zw.eventsSeq}
              myId={myId}
              mayRoll={canRoll}
              skin={skin}
              refused={refused}
              onRoll={() => send({ type: 'roll', seq: g.seq })}
              onMove={(man, to) => send({ type: 'move', seq: g.seq, man, to })}
              onPlace={(at) => send({ type: 'place', seq: g.seq, at })}
              onBusy={setShowing}
              onReady={onSceneReady}
              onApi={(a) => (api.current = a)}
            />
          </Suspense>
          <GameLoading game="zinnenwacht" show={!sceneReady} />
        </SceneBoundary>
      </div>

      <div className="absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] [right:calc(var(--safe-r)_+_12px)] flex justify-between items-start pointer-events-none z-[40]">
        <span />
        <CornerBar className={BAR_THEME.zinnenwacht}>
          {hostTab && (
            <>
              <HostChip compact />
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <button
            className="inline-flex items-center justify-center min-w-[46px] h-[44px] p-0 border-0 rounded-full cursor-pointer bg-transparent [color:inherit] [&_svg]:size-[22px]"
            aria-label={room3d ? 'Brettansicht' : 'Ganzen Raum zeigen'}
            title={room3d ? 'Brettansicht' : 'Ganzen Raum zeigen'}
            onClick={() => {
              play('click');
              if (room3d) api.current?.home();
              else api.current?.stube();
              setRoom3d(!room3d);
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={room3d ? 'M3 18h18M5 18V9l7-4 7 4v9M9 18v-5h6v5' : 'M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3M9 12h6'} />
            </svg>
          </button>
          <SoundToggle bar ambient />
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={playing} compact />
        </CornerBar>
      </div>

      {/* room code, rules and the houses */}
      <section className={`absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] z-[30] w-[250px] p-[12px_12px_10px] rounded-[16px] max-[520px]:w-[196px] max-[520px]:p-[8px] ${PANEL}`}>
        <header className="relative z-[3] flex justify-between gap-[6px] m-[0_0_8px] p-[0_0_8px] [border-bottom:2px_dashed_#6c747c]">
          <button className={`${PILL} group relative !h-[30px] !p-[0_11px] !text-[13px] [letter-spacing:0.18em] aria-[disabled]:cursor-default max-[520px]:!h-[27px] max-[520px]:!p-[0_8px] max-[520px]:!text-[12px]`} aria-disabled={playing || undefined} onClick={() => !playing && void copyInvite()}>
            {!playing && <LinkIcon size={13} />}
            {room.code}
            <CodeTip playing={playing} className="[--code-bg:linear-gradient(#41474d,#2f3438)] [--code-ink:#f0e6cf] [--code-line:#8a929a] [--code-head:#aab0b6]" />
          </button>
          <button className={`${PILL} !h-[30px] !p-[0_11px] !text-[13px] max-[520px]:!h-[27px] max-[520px]:!p-[0_8px] max-[520px]:!text-[12px]`} onClick={() => setRules(true)}>
            Regeln
          </button>
        </header>
        <ul className="relative z-[1] grid gap-[4px] m-0 p-0 list-none">
          {g.players.map((p, i) => {
            const mine = board.men.filter((m) => m.h === p.house);
            const out = mine.filter((m) => m.at >= 0).length;
            const active = playing ? i === g.current : p.id === g.winner;
            return (
              <li key={p.id} className="flex items-center gap-[8px] p-[3px_10px_3px_6px] rounded-[10px] [transition:background-color_250ms] [background:#0e1113aa] data-[on]:[background:linear-gradient(#dfe3e6,#aab0b6)] data-[on]:[color:#15181a]" data-on={active || undefined}>
                <Shield house={p.house} size="w-[24px]" />
                <span className="grow min-w-0">
                  <span className="block truncate [font:800_13px/1.2_system-ui,sans-serif]">
                    {p.name}
                    {p.id === myId && <small> · Du</small>}
                  </span>
                  <span className="flex gap-[3px] mt-[2px]" aria-label={`${out} von ${mine.length} Rittern unterwegs`}>
                    {mine.map((m, k) => (
                      <i key={k} className="size-[7px] rounded-full [box-shadow:0_0_0_1.5px_currentColor]" style={{ background: m.at >= 0 ? 'currentColor' : 'transparent', opacity: m.at >= 0 ? 1 : 0.55 }} />
                    ))}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="absolute left-1/2 [bottom:calc(var(--safe-b)_+_14px)] [transform:translateX(-50%)] flex flex-col items-center gap-[10px] w-[min(540px,calc(100vw_-_24px))] pointer-events-none z-[40]">
        {playing && (
          <div className={`pointer-events-auto w-full overflow-hidden rounded-[16px] ${PANEL}`} role="status">
            <div className="flex items-center gap-[12px] p-[8px_12px_8px_10px]">
              <Shield house={cur.house} size="w-[38px]" className="[filter:drop-shadow(0_3px_4px_rgba(0,0,0,0.5))]" />
              <div className="min-w-0 grow" aria-live="polite">
                <div className="truncate [font:900_17px/1.15_Georgia,serif] [color:#eceef0]">{myTurn ? 'Du bist dran' : `${cur.name} am Zug`}</div>
                <div className="[font:700_12px/1.25_system-ui,sans-serif] [color:#c9c3b2]">{hint}</div>
              </div>
              <button className={`${PILL} ${canRoll ? GO : ''} !h-[52px] !min-w-[104px] !p-[0_14px] !gap-[8px] [font-family:Georgia,serif]`} disabled={!canRoll} onClick={roll} aria-label={g.roll && !showing ? `Gewürfelt: ${g.roll}` : 'Würfeln'}>
                {g.roll > 0 && g.phase !== 'rolling' && !showing ? (
                  <span className="text-[30px] [font-weight:900]">{g.roll}</span>
                ) : (
                  <span className={LABEL.includes('x') ? 'text-[15px]' : ''}>{canRoll ? 'Würfeln' : '…'}</span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>{g.phase === 'gameOver' && !showing && <ZwWin g={g} myId={myId} isHost={isHost} onAgain={onAgain} onLeave={onLeave} />}</AnimatePresence>

      <AnimatePresence>{lots && sceneReady && g.start && <ZwLots players={g.players} rounds={g.start} myId={myId} onDone={() => setLots(false)} />}</AnimatePresence>

      <AnimatePresence>{rules && <ZwRules onClose={() => setRules(false)} />}</AnimatePresence>
    </div>
  );
}
