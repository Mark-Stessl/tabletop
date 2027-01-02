// Drachenhort game screen: the ruin plus a small display (whose turn, each player's loot, the dragon's rest).
// Whoever is at work moves the stones in their own browser and reports the result: the player on turn, or the
// host for a bot and for somebody who has been gone for a while.

import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence } from 'motion/react';
import { DELAYS, drachenhort, type RoomInfo } from '@tabletop/shared';
import type { DhRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { startTrack } from '../../audio/track';
import { fanfare, yourTurn } from '../../scene/hort/sound';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import type { DhSceneHandle } from '../../scene/hort/DhScene';
import type { Doing, Look, Role } from '../../scene/hort/table';
import { Banner, BannerPaints, Call, DawnCard, Eye, FINDS, HostMark, Leave, Nights, Ranking, RoomCode, type Gain } from './DhHud';
import { DhLots } from './DhLots';
import { DhRules } from './DhRules';
import NumberFlow from '@number-flow/react';
import { DhWin } from './DhWin';
import { hudScale } from '../../scene/hort/hud';

const DhScene = lazy(() => import('../../scene/hort/DhScene'));

/** a player who is gone gets this long before the host moves for them */
const GONE_MS = DELAYS.takeover;
/** no new turn this long after the result was sent: it got lost */
const LOST_MS = 7_000;
/** how long the end of a night stays on screen before the next ruin stands */
const DAWN_MS = 4_600;
type Dawn = Extract<drachenhort.GameEvent, { type: 'dawn' }>;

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

const DAWN = { woke: 'Der Drache ist wach!', fell: 'Die Ruine stürzt ein!', caught: 'Der Drache hat dich erwischt!', empty: 'Alles geplündert!' };
/** the size of the display, kept in step with the window */
function useHudScale() {
  const [k, setK] = useState(() => hudScale(innerWidth, innerHeight));
  useEffect(() => {
    const on = () => setK(hudScale(innerWidth, innerHeight));
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return k;
}
const caughtTitle = (g: drachenhort.View, who: string, myId: string | null) => (who === myId ? DAWN.caught : `Der Drache hat ${g.players.find((p) => p.id === who)?.name ?? 'jemanden'} erwischt!`);
function dawnText(e: Dawn, g: drachenhort.View, myId: string | null) {
  const me = e.player === myId;
  const name = g.players.find((p) => p.id === e.player)?.name ?? '';
  if (e.why === 'empty') return 'In der Ruine ist nichts mehr zu holen.';
  return e.lost ? `${me ? 'Du verlierst' : `${name} verliert`} ${e.lost} ungesicherte Beute.` : `${me ? 'Du hattest' : `${name} hatte`} noch nichts Ungesichertes.`;
}

export function DhGame({ room, dh, error, myId, isHost, hostTab, onAction, onPose, onAgain, onLeave }: Props) {
  const live = dh.game;
  const zoom = useHudScale();
  const [flown, setFlown] = useState(0);
  const [sentSeq, setSentSeq] = useState(-1);
  /** a night has just ended: its ruin stays on screen for a moment, whatever the room says already */
  const [hold, setHold] = useState<{ g: drachenhort.View; role: Role; dawn: Dawn } | null>(null);
  const g = hold?.g ?? live;
  const [sceneReady, onSceneReady] = useSceneReady();
  const scene = useRef<DhSceneHandle>(null);
  const playing = g.phase === 'play';
  const cur = g.players[g.current]!;
  const seat = dh.seats.find((s) => s.id === cur.id);
  const bot = !seat || !!seat.isBot;
  const [rules, setRules] = useState(false);
  const [doing, setDoing] = useState<Doing>('idle');
  const [look, setLook] = useState<Look>(0);

  const away = !bot && !seat.connected;
  /** since when each player is gone; once the time is over a bot pulls for them, turn after turn */
  const goneSince = useRef(new Map<string, number>());
  const [standIn, setStandIn] = useState<string | null>(null);
  useEffect(() => {
    const since = goneSince.current;
    for (const s of dh.seats) {
      if (s.isBot || s.connected) since.delete(s.id);
      else if (!since.has(s.id)) since.set(s.id, Date.now());
    }
    if (!away) return setStandIn(null);
    const left = since.get(cur.id)! + GONE_MS - Date.now();
    if (left <= 0) return setStandIn(cur.id);
    setStandIn(null);
    const t = setTimeout(() => setStandIn(cur.id), left);
    return () => clearTimeout(t);
  }, [dh.seats, away, cur.id]);

  const loading = !!room.loading?.length;
  /** the dice for who begins; nobody moves a stone before they lie still */
  const [lots, setLots] = useState(() => live.phase === 'play' && live.seq === 0 && !!live.startRolls);
  const liveRole: Role = !playing || loading || lots ? 'watch' : bot || away ? (isHost && (bot || standIn === cur.id) ? 'bot' : 'watch') : cur.id === myId ? 'mine' : 'watch';
  const role = hold?.role ?? liveRole;
  // the night that ended is held in the same render that brings the next one, so the scene never sees them swap
  const [last, setLast] = useState({ g: live, role: liveRole, seq: dh.eventsSeq });
  if (last.seq !== dh.eventsSeq || last.g !== live || (!hold && last.role !== liveRole)) {
    const dawn = last.seq === dh.eventsSeq ? undefined : dh.events.find((e): e is Dawn => e.type === 'dawn');
    if (last.seq !== dh.eventsSeq && live.startRolls && dh.events.some((e) => e.type === 'started')) setLots(true);
    if (dawn && last.g !== live) setHold({ g: last.g, role: last.role, dawn });
    setLast({ g: live, role: liveRole, seq: dh.eventsSeq });
  }
  useEffect(() => {
    if (!hold) return;
    setSentSeq(-1);
    if (hold.dawn.why === 'woke') scene.current?.wake();
    if (live.phase === 'play') scene.current?.prepare(live);
    const t = setTimeout(() => {
      // the ruin of the next night puts itself together first
      setDoing(live.phase === 'play' ? 'building' : 'idle');
      setHold(null);
    }, DAWN_MS);
    return () => clearTimeout(t);
  }, [hold]);
  const myTurn = role === 'mine';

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

  // the chime and the headline across the middle, once per turn of your own
  const up = myTurn && sceneReady && !hold && doing !== 'building';
  const turnKey = `${g.night}-${g.current}-${g.seq - g.drawn}`;
  useEffect(() => {
    if (up) yourTurn();
  }, [up, turnKey]);

  // what just happened
  const [gain, setGain] = useState<Gain | null>(null);
  useEffect(() => {
    if (!gain) return;
    const t = setTimeout(() => setGain(null), 2800);
    return () => clearTimeout(t);
  }, [gain]);
  const [caught, setCaught] = useState<{ id: number; who: string; lost: number } | null>(null);
  useEffect(() => {
    if (!caught) return;
    const t = setTimeout(() => setCaught(null), 2600);
    return () => clearTimeout(t);
  }, [caught]);
  const seen = useRef(dh.eventsSeq);
  useEffect(() => {
    if (seen.current === dh.eventsSeq) return;
    seen.current = dh.eventsSeq;
    // called as the gold takes off; the first of it lands half a second later
    const row = (id: string) => () => {
      setTimeout(() => setFlown((n) => n + 1), 480);
      return document.querySelector(`[data-seat="${id}"] > b`)?.getBoundingClientRect();
    };
    for (const e of dh.events) {
      if (e.type === 'took') {
        // the ruin the piece came from: after a dawn the room already has the next one
        const from = hold?.g ?? live;
        const kind = drachenhort.layout(from.mode, from.seed)[e.piece]!.kind;
        const treasure = from.mode === 'schatz';
        if (treasure) scene.current?.took(e.piece, e.points, e.find && { find: e.find, ...FINDS[e.find] });
        setGain({ id: dh.eventsSeq, who: e.player, kind, points: treasure ? e.points : 1 });
      }
      if (e.type === 'secured') scene.current?.secured(row(e.player));
      if (e.type === 'dawn') {
        if (e.why === 'empty') scene.current?.secured(row(e.player));
        else scene.current?.lost();
      }
      if (e.type === 'caught') scene.current?.lost();
      if (e.type === 'caught') setCaught({ id: dh.eventsSeq, who: e.player, lost: e.lost });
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
    }, live.mode === 'schatz' ? 0 : 2200);
    return () => clearTimeout(t);
  }, [playing, live.mode]);

  // "Unter dem Berg" plays under the game until the horns blow
  useEffect(() => {
    if (sceneReady && !showWin) return startTrack(`${import.meta.env.BASE_URL}glutruine/unter-dem-berg.mp3`, 0.4, 5);
  }, [sceneReady, showWin]);

  // the headline over the players; a second line only where somebody has to know which key to press
  // (the fall is told here and only here, from the first stone until the winners' page)
  const fallen = doing === 'falling' || doing === 'caught' || (!!g.loser && !showWin);
  const culprit = g.loser ? g.players.find((p) => p.id === g.loser)! : cur;
  const [title, hint] = doing === 'caught'
    ? ['Der Drache hat dich erwischt!', 'Du hast dich bewegt, während er wach war.']
    : doing === 'building'
    ? ['Die Ruine erhebt sich wieder', '']
    : fallen
    ? ['Die Ruine stürzt ein!', `${culprit.id === myId ? 'Du hast' : `${culprit.name} hat`} sie umgeworfen.`]
    : myTurn
      ? doing === 'placing'
        ? ['Leg es oben drauf', 'Klick: ablegen (grüne Lücken gehen auch) · Mausrad: drehen · Rechtsklick: Vierteldrehung']
        : look && doing !== 'settling'
          ? [look === 2 ? 'Nicht bewegen!' : 'Er blinzelt …', '']
          : [doing === 'holding' ? 'Ganz ruhig …' : doing === 'settling' ? 'Hält sie?' : g.drawn ? 'Noch eins oder sichern?' : 'Du bist dran', '']
      : [`${cur.name} ist am Zug`, away ? (standIn === cur.id ? 'Verbindung weg – ein Bot spielt weiter.' : 'Verbindung weg – gleich übernimmt ein Bot.') : ''];

  return (
    <div className="dh-screen fixed inset-0 overflow-hidden select-none [-webkit-user-select:none] [background:#171220]" style={{ '--dh-zoom': zoom } as CSSProperties}>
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
            onLook={setLook}
            onCaught={(seq, poses, held) => {
              setSentSeq(seq);
              onAction({ type: 'caught', seq, poses, held });
            }}
            onSecure={(seq) => {
              setSentSeq(seq);
              onAction({ type: 'secure', seq });
            }}
            onReady={onSceneReady}
          />
        </Suspense>
        <GameLoading game="drachenhort" show={!sceneReady} />
      </SceneBoundary>

      <BannerPaints />
      <Banner side="left" width={204}>
        <RoomCode code={room.code} />
        <button
          onClick={() => {
            play('click');
            setRules(true);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M7 4h11v13a3 3 0 0 1-3 3H6a2 2 0 0 1-2-2v-1h10v1a2 2 0 0 0 1 2M7 4a2 2 0 0 0-2 2v11M10 9h5M10 13h5" />
          </svg>
          Regeln
        </button>
      </Banner>
      {g.mode === 'schatz' && (
        <div className="dh-watch" style={{ width: hostTab ? 252 : 198 }}>
          <Eye wake={g.wake} look={look} awake={!!hold || fallen} />
          <Nights night={g.night} />
        </div>
      )}
      <Banner side="right" width={hostTab ? 302 : 248}>
        {hostTab && <HostMark />}
        <button onClick={() => scene.current?.resetCamera()} aria-label="Kamera zurücksetzen" title="Kamera zurücksetzen">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM15.5 8.5l-2 5-5 2 2-5Z" />
          </svg>
        </button>
        <SoundToggle bare ambient />
        <Leave onLeave={onLeave} confirm={playing} />
      </Banner>

      <div className="dh-bottom">
        {(playing || fallen) && !hold && !lots && (
          <Call mine={myTurn && !fallen} loud={myTurn && doing === 'idle' && !g.drawn && !look} alarm={myTurn && look === 2}>
            <b>{title}</b>
            {hint && <span>{hint}</span>}
            {g.mode === 'schatz' && g.drawn > 0 && !myTurn && <span>{g.haul} Beute noch nicht gesichert</span>}
            {myTurn && g.drawn > 0 && doing === 'idle' && (
              <button className="dh-secure" disabled={sentSeq === g.seq} onClick={() => scene.current?.secure()}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M3 11h18v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM3 11V9a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v2M10 11v3h4v-3" />
                </svg>
                <NumberFlow value={g.haul} /> Beute sichern
              </button>
            )}
            {myTurn && doing === 'placing' && (
              <div className="dh-call__turn">
                <button onClick={() => scene.current?.turn(1)} aria-label="Nach links drehen">
                  ↺
                </button>
                Drehen
                <button onClick={() => scene.current?.turn(-1)} aria-label="Nach rechts drehen">
                  ↻
                </button>
              </div>
            )}
          </Call>
        )}
      </div>

      <Ranking
        gold={g.mode === 'schatz'}
        flown={flown}
        gain={gain}
        seats={g.players.map((p, i) => ({
          id: p.id,
          name: p.id === myId ? 'Du' : p.name,
          color: p.color,
          score: g.mode === 'schatz' ? g.points[i]! : g.pulls[i]!,
          open: playing && i === g.current ? g.haul : 0,
          look: room.looks?.[p.id],
          me: p.id === myId,
          on: playing ? !lots && i === g.current : g.winners.includes(p.id),
          away: dh.seats.some((s) => s.id === p.id && !s.isBot && !s.connected),
        }))}
      />

      {up && <div key={turnKey} className="dh-shout" aria-hidden>Du bist dran!</div>}
      <AnimatePresence>
        {caught && (
          <DawnCard key="caught" title={caughtTitle(g, caught.who, myId)} text={`${caught.who === myId ? 'Du hast dich' : 'Eine Bewegung,'} ${caught.who === myId ? 'bewegt, während er wach war' : 'während er wach war'}. ${caught.lost ? `${caught.lost} Beute weg.` : 'Der Zug ist vorbei.'}`} />
        )}
        {hold && <DawnCard key="dawn" title={hold.dawn.why === 'caught' ? caughtTitle(g, hold.dawn.player, myId) : DAWN[hold.dawn.why]} text={dawnText(hold.dawn, g, myId)} next={hold.dawn.night < drachenhort.NIGHTS ? `Nacht ${hold.dawn.night + 1} beginnt` : 'Das war die letzte Nacht'} />}
      </AnimatePresence>

      <AnimatePresence>
        {lots && sceneReady && !loading && !hold && live.startRolls && <DhLots key={live.seed} players={live.players} rounds={live.startRolls} myId={myId} looks={room.looks} onDone={() => setLots(false)} />}
      </AnimatePresence>
      <AnimatePresence>{showWin && <DhWin g={g} myId={myId} looks={room.looks} isHost={isHost} onAgain={onAgain} onLeave={onLeave} />}</AnimatePresence>
      <AnimatePresence>{rules && <DhRules onClose={() => setRules(false)} />}</AnimatePresence>
    </div>
  );
}
