// Drachenhort game screen: the ruin plus a small display (whose turn, each player's loot, the dragon's rest).
// Whoever is at work moves the stones in their own browser and reports the result: the player on turn, or the
// host for a bot and for somebody who has been gone for a while.

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import type { drachenhort, RoomInfo } from '@tabletop/shared';
import type { DhRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { loot, fanfare } from '../../scene/hort/sound';
import { roomLink } from '../../net/session';
import { CodeTip, copyText, HostChip, LinkIcon } from '../common';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { BAR_ICON, BAR_LINE, BAR_THEME, CornerBar } from '../CornerBar';
import type { DhSceneHandle } from '../../scene/hort/DhScene';
import type { Doing, Role } from '../../scene/hort/table';
import { Crest, DragonHead, Gold, seatOf } from './DhIcons';
import { LABEL, PANEL, PILL } from './dhStyle';
import { DhRules } from './DhRules';
import { DhWin } from './DhWin';

const DhScene = lazy(() => import('../../scene/hort/DhScene'));

/** a player who is gone gets this long before the host moves for them */
const GONE_MS = 20_000;
/** no new turn this long after the result was sent: it got lost */
const LOST_MS = 7_000;

interface Props {
  room: RoomInfo;
  dh: DhRoomState & { game: drachenhort.View };
  error: RoomError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAction: (a: drachenhort.Action) => void;
  onPose: (p: number[], d: number, seq: number) => void;
  onAgain: () => void;
  onLeave: () => void;
}

export function DhGame({ room, dh, error, myId, isHost, hostTab, onAction, onPose, onAgain, onLeave }: Props) {
  const g = dh.game;
  const [sceneReady, onSceneReady] = useSceneReady();
  const scene = useRef<DhSceneHandle>(null);
  const playing = g.phase === 'play';
  const cur = g.players[g.current]!;
  const seat = dh.seats.find((s) => s.id === cur.id);
  const bot = !seat || !!seat.isBot;
  const [rules, setRules] = useState(false);
  const [doing, setDoing] = useState<Doing>('idle');
  const [noise, setNoise] = useState(0);

  const away = !bot && !seat.connected;
  const [goneSeq, setGoneSeq] = useState(-1);
  useEffect(() => {
    if (!away) return setGoneSeq(-1);
    const t = setTimeout(() => setGoneSeq(g.seq), GONE_MS);
    return () => clearTimeout(t);
  }, [away, g.seq]);

  const loading = !!room.loading?.length;
  const role: Role = !playing || loading ? 'watch' : bot || away ? (isHost && (bot || goneSeq === g.seq) ? 'bot' : 'watch') : cur.id === myId ? 'mine' : 'watch';
  const myTurn = role === 'mine';

  const [sentSeq, setSentSeq] = useState(-1);
  useEffect(() => {
    if (sentSeq !== g.seq) return;
    const t = setTimeout(() => {
      setSentSeq(-1);
      scene.current?.restart();
    }, LOST_MS);
    return () => clearTimeout(t);
  }, [sentSeq, g.seq]);
  useEffect(() => {
    if (!error || sentSeq !== g.seq) return;
    setSentSeq(-1);
    scene.current?.restart();
    // only when a new error arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error?.id]);

  // what just happened
  const seen = useRef(dh.eventsSeq);
  useEffect(() => {
    if (seen.current === dh.eventsSeq) return;
    seen.current = dh.eventsSeq;
    const nameOf = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?';
    for (const e of dh.events) {
      if (e.type === 'took' && e.points > 0) {
        loot(e.points);
        toast(`+${e.points} für ${nameOf(e.player)}`, { id: 'dh-took' });
      }
      if (e.type === 'fell') toast(`Die Ruine stürzt ein!`, { id: 'dh-took', description: `${nameOf(e.player)} hat den Drachen geweckt.` });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dh.eventsSeq]);

  // the winners' page waits until the stones have landed
  const [showWin, setShowWin] = useState(false);
  useEffect(() => {
    if (playing) return setShowWin(false);
    const t = setTimeout(() => {
      setShowWin(true);
      fanfare();
    }, 2200);
    return () => clearTimeout(t);
  }, [playing]);

  async function copyInvite() {
    const link = roomLink(room.code);
    if (await copyText(link)) toast('Link kopiert', { id: 'dh-link' });
    else toast('Link zum Teilen', { id: 'dh-link', description: link, duration: 10_000 });
  }

  const [title, hint] = !playing
    ? [g.loser ? 'Die Ruine liegt in Trümmern' : 'Alles geplündert', '']
    : doing === 'falling'
      ? ['Die Ruine stürzt ein!', 'Der Drache ist wach.']
      : myTurn
        ? doing === 'placing'
          ? ['Leg es oben drauf', 'Klick: ablegen · R oder Rechtsklick: drehen']
          : doing === 'holding'
            ? ['Ganz ruhig …', 'Zieh das Teil aus der Ruine und lass los.']
            : doing === 'settling'
              ? ['Hält sie?', 'Die Ruine kommt zur Ruhe.']
              : ['Du bist dran', 'Pack ein Teil und zieh es heraus.']
        : [`${cur.name} ist am Zug`, bot ? 'Der Bot sucht sich ein Teil.' : away ? 'Verbindung weg – gleich geht es ohne weiter.' : 'Du schaust zu.'];

  return (
    <div className="fixed inset-0 overflow-hidden select-none [-webkit-user-select:none] [background:#171220]">
      <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
        <Suspense fallback={null}>
          <DhScene
            ref={scene}
            game={g}
            role={role}
            onMove={onPose}
            onSettle={(seq, poses, taken) => {
              setSentSeq(seq);
              onAction({ type: 'settle', seq, poses, taken });
            }}
            onDoing={setDoing}
            onNoise={setNoise}
            onReady={onSceneReady}
          />
        </Suspense>
        <GameLoading game="drachenhort" show={!sceneReady} />
      </SceneBoundary>

      <div className="absolute [top:calc(var(--safe-t)_+_12px)] [right:calc(var(--safe-r)_+_12px)] z-[40]">
        <CornerBar className={BAR_THEME.drachenhort}>
          {hostTab && (
            <>
              <HostChip compact />
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <button className={BAR_ICON} onClick={() => scene.current?.resetCamera()} aria-label="Kamera zurücksetzen" title="Kamera zurücksetzen">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
              <circle cx="12" cy="12" r="2.6" />
            </svg>
          </button>
          <SoundToggle bar />
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={playing} compact />
        </CornerBar>
      </div>

      {/* room code, rules, the players and the dragon's rest */}
      <section className={`absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] z-[30] w-[250px] p-[14px_14px_12px] rounded-[22px] max-[520px]:w-[200px] max-[520px]:p-[10px] ${PANEL}`}>
        <header className="relative z-[3] flex justify-between gap-[6px] mb-[8px] pb-[10px] [border-bottom:1px_solid_#a98a5c55]">
          <button className={`${PILL} group relative !h-[30px] !p-[0_11px] !text-[13px] [letter-spacing:0.18em] aria-[disabled]:cursor-default`} aria-disabled={playing || undefined} onClick={() => !playing && void copyInvite()}>
            {!playing && <LinkIcon size={13} />}
            {room.code}
            <CodeTip playing={playing} className="[--code-bg:linear-gradient(#2f2844,#1b1628)] [--code-ink:#f6ead2] [--code-line:#a98a5c] [--code-head:#ffc46b]" />
          </button>
          <button
            className={`${PILL} !h-[30px] !p-[0_11px] !text-[13px]`}
            onClick={() => {
              play('click');
              setRules(true);
            }}
          >
            Regeln
          </button>
        </header>
        <p className={`m-[0_0_6px] ${LABEL}`}>{g.mode === 'schatz' ? 'Schatzjagd' : 'Klassisch'}</p>
        <ul className="grid gap-[4px] m-0 p-0 list-none">
          {g.players.map((p, i) => (
            <li key={p.id} className="flex items-center gap-[8px] p-[3px_10px_3px_4px] rounded-full [background:#0d0a1788] [transition:background-color_250ms] data-[on]:[background:#ffc46b] data-[on]:[color:#2a1002]" data-on={(playing ? i === g.current : g.winners.includes(p.id)) || undefined}>
              <Crest seat={seatOf(p.color)} className="size-[28px] flex-none" />
              <span className="grow truncate [font:800_13px/1.2_system-ui,sans-serif]">
                {p.name}
                {p.id === myId && <small> · Du</small>}
              </span>
              {g.mode === 'schatz' && <Gold className="size-[14px] flex-none" />}
              <NumberFlow className="min-w-[18px] text-right tabular-nums [font:800_19px/1_ui-rounded,system-ui,sans-serif]" value={g.mode === 'schatz' ? g.points[i]! : g.pulls[i]!} />
            </li>
          ))}
        </ul>
        <div className="mt-[10px] flex items-center gap-[10px] pt-[10px] [border-top:1px_solid_#a98a5c55]">
          <DragonHead awake={noise > 0.66 || !!g.loser || doing === 'falling'} className="size-[38px] flex-none" />
          <div className="grow">
            <div className={LABEL}>Drachenruhe</div>
            <div className="mt-[5px] h-[8px] overflow-hidden rounded-full [background:#0d0a17] [box-shadow:0_0_0_1px_#a98a5c66]" role="meter" aria-label="Unruhe des Drachen" aria-valuenow={Math.round(noise * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full [background:linear-gradient(90deg,#ffd36b,#ff5a3c)] [transition:width_150ms_linear]" style={{ width: `${Math.min(1, noise) * 100}%` }} />
            </div>
          </div>
        </div>
      </section>

      <div className="pointer-events-none absolute left-1/2 [bottom:calc(var(--safe-b)_+_14px)] [transform:translateX(-50%)] z-[40] flex w-[min(520px,calc(100vw_-_24px))] justify-center">
        {playing && (
          <div className={`pointer-events-auto flex items-center gap-[14px] rounded-full p-[10px_22px] ${PANEL} ${myTurn ? '![border-color:#ffc46b] ![box-shadow:0_0_0_3px_#0d0a17,0_0_26px_-2px_#ff9d4d99]' : ''}`} role="status">
            <Crest seat={seatOf(cur.color)} className="size-[36px] flex-none" />
            <div className="min-w-0">
              <div className="truncate [font:900_18px/1.15_Georgia,serif]">{title}</div>
              <div className="[font:700_12.5px/1.3_system-ui,sans-serif] [color:#c9b9a0]">{hint}</div>
            </div>
            {myTurn && doing === 'placing' && (
              <button className={PILL} onClick={() => scene.current?.turn()}>
                Drehen
              </button>
            )}
          </div>
        )}
      </div>

      <AnimatePresence>{showWin && <DhWin g={g} myId={myId} isHost={isHost} onAgain={onAgain} onLeave={onLeave} />}</AnimatePresence>
      <AnimatePresence>{rules && <DhRules onClose={() => setRules(false)} />}</AnimatePresence>
    </div>
  );
}
