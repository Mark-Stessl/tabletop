// Drachenhort game screen: the ruin plus a small display (whose turn, each player's loot, the dragon's rest).
// Whoever is at work moves the stones in their own browser and reports the result: the player on turn, or the
// host for a bot and for somebody who has been gone for a while.

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import type { drachenhort, RoomInfo } from '@tabletop/shared';
import type { DhRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { loot, fanfare } from '../../scene/hort/sound';
import { roomLink } from '../../net/session';
import { copyText, HostChip } from '../common';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import type { DhSceneHandle } from '../../scene/hort/DhScene';
import type { Doing, Role } from '../../scene/hort/table';
import { Banner, BannerPaints, CopyLink, Eye, Leave, Players } from './DhHud';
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
    const ok = await copyText(link);
    if (ok) toast('Link kopiert', { id: 'dh-link' });
    else toast('Link zum Teilen', { id: 'dh-link', description: link, duration: 10_000 });
    return ok;
  }

  // the headline over the players; a second line only where somebody has to know which key to press
  const [title, hint] = doing === 'falling'
    ? ['Die Ruine stürzt ein!', '']
    : myTurn
      ? doing === 'placing'
        ? ['Leg es oben drauf', 'Klick: ablegen · R oder Rechtsklick: drehen']
        : [doing === 'holding' ? 'Ganz ruhig …' : doing === 'settling' ? 'Hält sie?' : 'Du bist dran', '']
      : [`${cur.name} ist am Zug`, away ? 'Verbindung weg – gleich geht es ohne weiter.' : ''];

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

      <BannerPaints />
      <Banner side="left" width={172}>
        <CopyLink code={room.code} onCopy={copyInvite} />
      </Banner>
      <Eye noise={noise} awake={!!g.loser || doing === 'falling'} />
      <Banner side="right" width={hostTab ? 462 : 412}>
        {hostTab && (
          <span className="dh-banner__host">
            <HostChip compact />
          </span>
        )}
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
        <button onClick={() => scene.current?.resetCamera()} aria-label="Kamera zurücksetzen">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM15.5 8.5l-2 5-5 2 2-5Z" />
          </svg>
          Kamera
        </button>
        <SoundToggle text="Ton" />
        <Leave onLeave={onLeave} confirm={playing} />
      </Banner>

      <div className="dh-bottom">
        {playing && (
          <div className="dh-call" data-mine={myTurn || undefined} role="status">
            <b>{title}</b>
            {hint && <span>{hint}</span>}
            {myTurn && doing === 'placing' && (
              <button onClick={() => scene.current?.turn()}>Drehen</button>
            )}
          </div>
        )}
        <Players
          gold={g.mode === 'schatz'}
          seats={g.players.map((p, i) => ({
            id: p.id,
            name: p.id === myId ? 'Du' : p.name,
            color: p.color,
            score: g.mode === 'schatz' ? g.points[i]! : g.pulls[i]!,
            look: room.looks?.[p.id],
            on: playing ? i === g.current : g.winners.includes(p.id),
            away: dh.seats.some((s) => s.id === p.id && !s.isBot && !s.connected),
          }))}
        />
      </div>

      <AnimatePresence>{showWin && <DhWin g={g} myId={myId} looks={room.looks} isHost={isHost} onAgain={onAgain} onLeave={onLeave} />}</AnimatePresence>
      <AnimatePresence>{rules && <DhRules onClose={() => setRules(false)} />}</AnimatePresence>
    </div>
  );
}
