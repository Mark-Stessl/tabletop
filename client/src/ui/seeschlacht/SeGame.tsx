// Seeschlacht game screen: the 3D command room plus a small HUD (whose turn, both fleets, the placing bar,
// the end). Firing sends one action with game.seq; while it is in flight, or while the table still shows
// what just happened, the radar cannot be clicked.

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { seeschlacht, type RoomInfo } from '@tabletop/shared';
import type { RoomError, SeRoomState } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { seClip } from '../../audio/seeschlacht/clips';
import { startSeaMusic } from '../../audio/seeschlacht/music';
import { CodeTip, copyText, EASE_OUT, HostChip, LinkIcon } from '../common';
import { roomLink } from '../../net/session';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { BAR_ICON, BAR_LINE, BAR_THEME, CornerBar } from '../CornerBar';
import type { Sea, Placement } from '../../scene/fleet/sea.js';
import { seToast } from './seToast';
import { SeRules } from './SeRules';
import { SeEnd } from './SeEnd';
import { RadarIcon, RotateIcon, ShipIcon, ShuffleIcon, ViewIcon } from './SeIcons';
import { GO, LABEL, PANEL, PILL } from './seStyle';

const SeScene = lazy(() => import('../../scene/seeschlacht/SeScene'));

const BUSY_TIMEOUT_MS = 6000;
const VIEWS = ['auto', 'own', 'radar', 'room'] as const;

/** a random fleet for the placing screen (my own luck, not the room's) */
const localRng = {
  int: (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1)),
  shuffle: <T,>(a: readonly T[]) => [...a].sort(() => Math.random() - 0.5),
};
const randomFleet = () => seeschlacht.randomFleet(localRng) as Placement[];

interface Props {
  room: RoomInfo;
  se: SeRoomState & { game: seeschlacht.View };
  error: RoomError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAction: (a: seeschlacht.Action) => void;
  onAgain: () => void;
  onLeave: () => void;
}

type Banner = { id: number; kind: 'turn' | 'hit' | 'miss' | 'sunk' | 'lost'; text: string; sub: string; others: boolean };

export function SeGame({ room, se, error, myId, isHost, hostTab, onAction, onAgain, onLeave }: Props) {
  const g = se.game;
  const [sceneReady, onSceneReady] = useSceneReady();
  const meIdx = g.players.findIndex((p) => p.id === myId);
  const me = meIdx >= 0 ? g.players[meIdx]! : null;
  const foe = meIdx >= 0 ? g.players[1 - meIdx]! : g.players[1]!;
  const cur = g.players[g.current]!;
  const playing = g.phase !== 'gameOver';
  const iWon = g.phase === 'gameOver' && g.winner === myId;
  const myTurn = g.phase === 'battle' && !!me && cur.id === me.id;
  const placing = g.phase === 'placing';
  const ready = !!me?.ready;
  const [sentSeq, setSentSeq] = useState(-1);
  const [showing, setShowing] = useState(false);
  const [rules, setRules] = useState(false);
  const [viewIdx, setViewIdx] = useState(() => Math.max(0, VIEWS.indexOf((localStorage.getItem('se-view') ?? 'auto') as (typeof VIEWS)[number])));
  useEffect(() => localStorage.setItem('se-view', VIEWS[viewIdx]!), [viewIdx]);
  const sea = useRef<Sea | null>(null);
  const [selection, setSelection] = useState(-1);

  // my fleet while placing
  const fleetRef = useRef<Placement[]>(useMemo(randomFleet, []));
  const [fleetKey, setFleetKey] = useState(1);
  const reshuffle = () => {
    fleetRef.current = randomFleet();
    setFleetKey((k) => k + 1);
  };
  // a fresh match (also a rematch): a fresh fleet to start from
  const startKey = placing && !g.mine && g.seq === 0 ? g.players.map((p) => p.id).join() : '';
  const lastStart = useRef(startKey);
  useEffect(() => {
    if (startKey && startKey !== lastStart.current) reshuffle();
    lastStart.current = startKey;
  }, [startKey]);
  useEffect(() => {
    // a rematch with the same two: the first placing view of a new game has seq 0 and no fleet of mine
    if (placing && !g.mine && g.seq === 0 && se.events.some((e) => e.type === 'started')) reshuffle();
    // only when a snapshot with a start arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [se.eventsSeq]);

  // banners
  const [banners, setBanners] = useState<Banner[]>([]);
  const banner = banners[0] ?? null;
  const bannerId = useRef(0);
  const showBanner = (kind: Banner['kind'], text: string, sub = '', others = false) => setBanners((q) => (kind === 'turn' && q.some((b) => b.kind === 'turn') ? q : [...q.slice(-2), { id: ++bannerId.current, kind, text, sub, others }]));
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanners((q) => q.filter((b) => b.id !== banner.id)), banner.kind === 'turn' ? 1700 : 1500);
    return () => clearTimeout(t);
  }, [banner]);

  const busy = sentSeq === g.seq || showing;
  const canFire = myTurn && !busy;
  const name = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?';
  const shipName = (i?: number) => (i === undefined ? 'Schiff' : seeschlacht.SHIP_NAMES[i]);

  // music under the match: fades in, and fades out when the end screen comes
  useEffect(() => (playing ? startSeaMusic(0.3, 4) : undefined), [playing]);
  useEffect(() => setSentSeq(-1), [error?.id]);
  useEffect(() => {
    if (sentSeq !== g.seq) return;
    const t = setTimeout(() => setSentSeq(-1), BUSY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [sentSeq, g.seq]);

  // R turns the chosen ship
  useEffect(() => {
    if (!placing || ready) return;
    const key = (e: KeyboardEvent) => {
      if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !(e.target instanceof HTMLInputElement)) sea.current?.rotate();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [placing, ready]);

  const fire = (cell: number) => {
    if (!myTurn || busy) return;
    setSentSeq(g.seq);
    onAction({ type: 'fire', seq: g.seq, cell });
  };
  const confirmFleet = () => {
    const f = sea.current?.getFleet() ?? fleetRef.current;
    if (!seeschlacht.validFleet(f)) return;
    setSentSeq(g.seq);
    onAction({ type: 'place', seq: g.seq, fleet: f });
  };

  // what happened, said once the table has shown it
  const pendingShots = useRef<Extract<seeschlacht.GameEvent, { type: 'shot' }>[]>([]);
  const lastSeq = useRef(se.eventsSeq);
  useEffect(() => {
    if (lastSeq.current === se.eventsSeq) return;
    lastSeq.current = se.eventsSeq;
    for (const e of se.events) if (e.type === 'shot') pendingShots.current.push(e);
  }, [se.eventsSeq, se.events]);
  const wasShowing = useRef(false);
  useEffect(() => {
    if (showing) {
      wasShowing.current = true;
      return;
    }
    if (!wasShowing.current) return;
    wasShowing.current = false;
    const shots = pendingShots.current;
    pendingShots.current = [];
    const e = shots[shots.length - 1];
    if (!e || g.phase === 'gameOver') return;
    const mine = e.by === myId;
    if (e.result === 'sunk') showBanner('sunk', mine ? 'Versenkt!' : 'Dein Schiff ist gesunken!', mine ? `${shipName(e.ship)} liegt am Meeresgrund.` : `${name(e.by)} hat deinen ${shipName(e.ship)} versenkt.`, !mine);
    else if (e.result === 'hit') showBanner('hit', mine ? 'Treffer!' : `${name(e.by)} trifft!`, mine ? 'Du darfst nochmal schießen.' : 'Ein Schiff von dir wurde getroffen.', !mine);
    else showBanner('miss', 'Wasser.', mine ? 'Daneben – der Gegner ist dran.' : `${name(e.by)} hat verfehlt.`, !mine);
    // only when the table is done
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing]);

  // whose turn it is: a sonar ping and a sign, once the table is quiet
  const shownTurn = useRef('');
  useEffect(() => {
    if (g.phase !== 'battle' || showing) return;
    const key = `${g.current}:${g.seq}`;
    if (shownTurn.current.startsWith(`${g.current}:`) && !shownTurn.current.endsWith('x')) {
      // same captain still on (a hit): nothing new to announce
      if (shownTurn.current.split(':')[0] === String(g.current)) {
        shownTurn.current = key;
        return;
      }
    }
    shownTurn.current = key;
    const t = setTimeout(() => {
      if (myTurn) {
        seClip('turn');
        showBanner('turn', 'Du bist dran!', 'Wähle ein Feld auf dem Zielradar.');
      } else showBanner('turn', `${cur.name} zielt …`, '', true);
    }, 500);
    return () => clearTimeout(t);
    // only when the captain changes and the table is quiet
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.current, g.phase, showing]);

  // the end
  const [showEnd, setShowEnd] = useState(false);
  useEffect(() => {
    if (g.phase !== 'gameOver') return setShowEnd(false);
    if (showing) return;
    const t = setTimeout(() => {
      setShowEnd(true);
      if (iWon) seClip('win');
      else play('seLose');
    }, 900);
    return () => clearTimeout(t);
    // when the match ends and the table has finished
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.phase, showing]);

  async function copyInvite() {
    const link = roomLink(room.code);
    if (await copyText(link)) seToast('Link kopiert', 'Schick ihn an deinen Gegner.');
    else seToast('Link zum Teilen', link, 10_000);
  }

  const view = VIEWS[viewIdx]!;
  const autoLook = placing ? 'own' : 'overview';
  const look = view === 'auto' ? autoLook : view;
  useEffect(() => setViewIdx(0), [g.phase]);
  const mode = g.phase === 'gameOver' ? 'over' : placing ? (ready ? 'wait' : 'setup') : 'aim';
  const winner = g.players.find((p) => p.id === g.winner);
  const loser = g.players.find((p) => p.id !== g.winner);
  const afloat = (p: seeschlacht.PlayerView) => (g.players[0] === p ? g.players[1]!.shipsLeft : g.players[0]!.shipsLeft) ?? 5;

  const [eyebrow, line] = placing ? (ready ? ['Flotte steht', `Warten auf ${foe.name}`] : ['Aufstellung', 'Stell deine Flotte auf']) : myTurn ? ['Dein Zug', 'Wähle ein Ziel'] : ['Am Zug', cur.name];
  const thinking = (placing && ready) || (!placing && !myTurn);

  return (
    <div className="fixed inset-0 overflow-hidden select-none [-webkit-user-select:none] [background:#061427]">
      <div className="absolute inset-0">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <Suspense fallback={null}>
            <SeScene
              game={g}
              myId={myId ?? ''}
              events={se.events}
              eventsSeq={se.eventsSeq}
              mode={mode}
              look={look}
              canFire={canFire}
              fleet={fleetRef.current}
              fleetKey={fleetKey}
              onFire={fire}
              onFleet={(f, sel) => {
                fleetRef.current = f;
                setSelection(sel);
              }}
              onNote={(t) => t && seToast(t, undefined, 1800)}
              onBusy={setShowing}
              onReady={onSceneReady}
              apiRef={(s) => (sea.current = s)}
            />
          </Suspense>
          <GameLoading game="seeschlacht" show={!sceneReady} />
        </SceneBoundary>
      </div>

      <div className="absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] [right:calc(var(--safe-r)_+_12px)] flex justify-between items-start pointer-events-none z-[40]">
        <span />
        <CornerBar className={BAR_THEME.seeschlacht}>
          {hostTab && (
            <>
              <HostChip compact />
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <button type="button" className={BAR_ICON} aria-label="Ansicht wechseln" aria-pressed={view !== 'auto'} onClick={() => setViewIdx((i) => (i + 1) % VIEWS.length)}>
            <ViewIcon />
          </button>
          <SoundToggle bar />
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={playing} compact />
        </CornerBar>
      </div>

      {/* room code, rules and the two fleets */}
      <section className={`absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] z-[30] w-[250px] p-[12px_12px_10px] rounded-[20px] max-[520px]:w-[184px] max-[520px]:p-[9px_8px_8px] ${PANEL}`}>
        <header className="flex justify-between gap-[6px] m-[0_0_10px] p-[0_0_10px] [border-bottom:1.5px_dashed_rgba(70,150,255,0.45)]">
          <button className={`${PILL} group relative !h-[30px] !p-[0_11px] !text-[13px] [letter-spacing:0.18em] aria-[disabled]:cursor-default max-[520px]:!h-[27px] max-[520px]:!p-[0_8px] max-[520px]:!text-[12px]`} aria-disabled={playing || undefined} onClick={playing ? undefined : copyInvite}>
            {!playing && <LinkIcon size={13} />}
            {room.code}
            <CodeTip playing={playing} className="[--code-bg:linear-gradient(165deg,#0b2342,#061427)] [--code-ink:#e3f2ff] [--code-line:#3f9bff] [--code-head:#46b8ff]" />
          </button>
          <button className={`${PILL} !h-[30px] !p-[0_11px] !text-[13px] max-[520px]:!h-[27px] max-[520px]:!p-[0_8px] max-[520px]:!text-[12px]`} onClick={() => setRules(true)}>
            <ShipIcon size={14} /> Regeln
          </button>
        </header>
        <ul className="grid gap-[4px] m-0 p-0 list-none">
          {g.players.map((p, i) => {
            const left = afloat(p);
            const up = g.phase === 'battle' ? i === g.current : g.phase === 'placing' && !p.ready;
            return (
              <li key={p.id} className="grid [grid-template-columns:auto_1fr_auto] items-center gap-[9px] p-[7px_10px] rounded-[12px] [transition:background-color_250ms,box-shadow_250ms] data-[current]:[background:color-mix(in_srgb,var(--pc)_22%,transparent)] data-[current]:[box-shadow:0_0_0_2px_var(--pc),0_0_16px_color-mix(in_srgb,var(--pc)_45%,transparent)]" data-current={(playing && up) || undefined} style={{ ['--pc' as string]: p.color }}>
                <span className="size-[15px] rounded-[5px] [background:var(--pc)]" aria-hidden />
                <span className="flex items-center gap-[5px] min-w-0 [font:800_13px/1.2_system-ui,sans-serif]">
                  <span className="truncate">
                    {p.name}
                    {p.id === myId && <small> · Du</small>}
                  </span>
                  {playing && up && g.phase === 'battle' && (
                    <motion.span layoutId="se-turn-mark" className="flex flex-none [color:#8fd3ff]" transition={{ type: 'spring', duration: 0.55, bounce: 0.3 }}>
                      <RadarIcon size={15} />
                    </motion.span>
                  )}
                </span>
                <span className="flex gap-[3px]" aria-label={`${left} Schiffe über Wasser`}>
                  {[0, 1, 2, 3, 4].map((k) => (
                    <i key={k} className={`h-[10px] w-[7px] rounded-[2px] [transition:background-color_400ms,transform_400ms] ${k < left ? '[background:#46b8ff]' : '[background:#ff7a59] [transform:scaleY(0.5)] opacity-60'}`} />
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <AnimatePresence mode="wait">
        {banner && (
          <motion.div
            key={banner.id}
            className={`absolute left-1/2 [top:calc(var(--safe-t)_+_74px)] z-[45] flex items-center gap-[14px] p-[10px_22px_10px_12px] rounded-[16px] pointer-events-none [translate:-50%_0] ${PANEL} max-[640px]:[top:calc(var(--safe-t)_+_132px)]`}
            role="status"
            initial={{ y: -140, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -150, opacity: 0, transition: { duration: 0.28, ease: EASE_OUT } }}
            transition={{ type: 'spring', duration: 0.6, bounce: 0.3 }}
          >
            <span className="grid place-items-center size-[46px] flex-none rounded-[12px] [color:#031326] [box-shadow:inset_0_-3px_0_rgba(0,0,0,0.2)]" style={{ background: banner.kind === 'turn' ? '#8fd3ff' : banner.kind === 'miss' ? '#cfe4e1' : banner.kind === 'hit' ? (banner.others ? '#ff7a59' : '#46b8ff') : banner.others ? '#ff5736' : '#46b8ff' }}>
              {banner.kind === 'turn' ? <RadarIcon size={30} /> : <ShipIcon size={30} />}
            </span>
            <span className="grid">
              <b className="[font:900_21px/1.15_system-ui,sans-serif]">{banner.text}</b>
              {banner.sub && <small className="text-[13px] [color:#a9c7e6]">{banner.sub}</small>}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* the bottom: placing bar or whose turn it is */}
      <div className="absolute left-1/2 [bottom:calc(var(--safe-b)_+_14px)] [transform:translateX(-50%)] flex flex-col items-center gap-[10px] w-[min(460px,calc(100vw_-_24px))] pointer-events-none z-[40]">
        <AnimatePresence>
          {placing && !ready && (
            <motion.div key="bar" className="pointer-events-auto flex items-center justify-center gap-[8px] flex-wrap" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 14, transition: { duration: 0.18, ease: EASE_OUT } }} transition={{ type: 'spring', duration: 0.45, bounce: 0.2 }}>
              <button className={PILL} disabled={selection < 0} onClick={() => sea.current?.rotate()}>
                <RotateIcon size={17} /> Drehen
              </button>
              <button className={PILL} onClick={reshuffle}>
                <ShuffleIcon size={17} /> Mischen
              </button>
              <button className={`${PILL} ${GO} !h-[44px] !p-[0_22px]`} disabled={sentSeq === g.seq} onClick={confirmFleet}>
                Flotte steht
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {playing && (
            <motion.div
              key="plate"
              className={`pointer-events-auto w-full p-[10px_20px_10px_12px] rounded-[18px] [transition:box-shadow_300ms] data-[mine]:[box-shadow:0_0_0_2px_rgba(70,150,255,0.9),0_0_26px_rgba(70,150,255,0.35),inset_0_0_20px_rgba(70,170,255,0.15)] ${PANEL}`}
              data-mine={myTurn || (placing && !ready) || undefined}
              role="status"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16, transition: { duration: 0.18, ease: EASE_OUT } }}
              transition={{ type: 'spring', duration: 0.45, bounce: 0.2 }}
            >
              <div className="flex items-center gap-[14px]">
                <motion.span key={myTurn ? 'me' : 'foe'} initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.45 }} className="grid place-items-center flex-none size-[50px] rounded-[14px] [color:#031326] [box-shadow:inset_0_-3px_0_rgba(0,0,0,0.2)]" style={{ background: placing ? '#8fd3ff' : cur.color }}>
                  {placing ? <ShipIcon size={32} /> : <RadarIcon size={32} />}
                </motion.span>
                <span className="grid min-w-0 flex-1">
                  <span className={LABEL}>{eyebrow}</span>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.b key={line} className="truncate [font:900_22px/1.25_system-ui,sans-serif]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease: EASE_OUT }}>
                      {line}
                    </motion.b>
                  </AnimatePresence>
                </span>
                {thinking && (
                  <span className="flex gap-[4px] pr-[4px]" aria-hidden>
                    {[0, 1, 2].map((i) => (
                      <motion.i key={i} className="size-[6px] rounded-full [background:#8cc8ff]" animate={{ y: [0, -5, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }} />
                    ))}
                  </span>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>{rules && <SeRules key="rules" onClose={() => setRules(false)} />}</AnimatePresence>

      <AnimatePresence>
        {g.phase === 'gameOver' && showEnd && winner && loser && (
          <SeEnd key="end" iWon={iWon} me={!!me} winner={winner.name} loser={loser.name} shots={winner.shots.length} shipsLeft={loser.shipsLeft === null ? 0 : (g.players.find((p) => p.id === winner.id) ? (g.players[0]!.id === winner.id ? g.players[1]!.shipsLeft : g.players[0]!.shipsLeft) : 0) ?? 0} isHost={isHost} onAgain={onAgain} onLeave={onLeave} />
        )}
      </AnimatePresence>
    </div>
  );
}
