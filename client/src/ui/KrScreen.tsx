import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { krone, type RoomInfo, type FbSeat } from '@tabletop/shared';
import { usePageUp, useTableUp } from '../net/loading';
import { setOff, setVolume, useOff, useSoundMuted, useVolumes } from '../audio/sound';
import { GameLoading } from './LazyScene';
import { useVeiled } from './passage/veiled';
import { useEarned } from './MatchCoins';
import { diceOf } from './profile/dice';

interface Props {
  /** null: nobody is in a room yet, the page is only got ready while the menu shows this game */
  room: RoomInfo | null;
  seats: FbSeat[];
  game: krone.View | null;
  /** the map of the next match, already lying behind the lobby */
  lands: krone.Terrain[];
  myId: string | null;
  host: boolean;
  /** the match, or the next one, is a conquest */
  conquest: boolean;
  onAdd(): void;
  onRemove(id: string): void;
  onStart(): void;
  onLands(isles: boolean): void;
  onMode(conquest: boolean): void;
  onAction(a: krone.Action): void;
  onFaction(f: number): void;
  onPace(brisk: boolean): void;
  onLeave(): void;
}

const FADE_MS = 260;

type KroneWindow = Window & { boot?: (three: unknown, rules: unknown) => void; kroneClock?: () => number };

export function KrScreen(p: Props) {
  const { room, seats, game, myId, host } = p;
  const lands = game?.lands ?? p.lands,
    conquest = game ? !!game.conquest : p.conquest,
    isles = lands.length > krone.classic.length,
    map = lands.join();
  // A page holds one map. In the lobby both stay, so changing back is instant; building one stops everything for a moment,
  // so the page in front first puts up a picture of the new map (`cover`) and the building starts once that is there.
  const [pages, setPages] = useState([{ id: 0, map, booted: false, ready: false, built: false }]);
  const [front, setFront] = useState(0);
  const windows = useRef(new Map<number, HTMLIFrameElement>());
  const known = pages.some((v) => v.map === map),
    next = pages.find((v) => v.map === map && v.ready);
  if (next && next.id !== front) setFront(next.id);
  useEffect(() => {
    if (known) return;
    const wait = setTimeout(() => setPages((all) => [...all, { id: Math.max(...all.map((v) => v.id)) + 1, map, booted: false, ready: false, built: false }]), FADE_MS + 60);
    return () => clearTimeout(wait);
  }, [known, map]);
  // the match needs only its own map
  const playing = !!game && !!next?.built;
  useEffect(() => {
    if (!playing) return;
    const wait = setTimeout(() => setPages((all) => all.filter((v) => v.map === map)), FADE_MS + 60);
    return () => clearTimeout(wait);
  }, [playing, map]);
  useLayoutEffect(() => {
    if (front) windows.current.get(front)?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease' });
  }, [front]);
  const earned = useEarned(),
    muted = useSoundMuted(),
    volume = useVolumes(),
    off = useOff();
  usePageUp(pages.some((v) => v.ready));
  useTableUp(pages.some((v) => v.map === map && v.built));
  const veiled = useVeiled();
  const latest = useRef(p);
  latest.current = p;
  useEffect(() => {
    function handle(e: MessageEvent) {
      if (e.origin !== location.origin || !e.data?.kr) return;
      const id = [...windows.current].find(([, el]) => el.contentWindow === e.source)?.[0];
      if (id === undefined) return;
      const v = latest.current;
      switch (e.data.kr) {
        case 'start':
          return v.onStart();
        case 'add':
          return v.onAdd();
        case 'remove':
          return v.onRemove(e.data.data);
        case 'lands':
          return v.onLands(e.data.data);
        case 'mode':
          return v.onMode(e.data.data);
        case 'action':
          return v.onAction(e.data.data);
        case 'faction':
          return v.onFaction(e.data.data);
        case 'pace':
          return v.onPace(e.data.data);
        case 'volume':
          return setVolume(e.data.data.channel, e.data.data.value);
        case 'off':
          return setOff(e.data.data.channel, e.data.data.off);
        case 'leave':
          return v.onLeave();
        case 'drawn':
          return setPages((all) => all.map((x) => (x.id === id ? { ...x, booted: true } : x)));
        case 'built':
          return setPages((all) => all.map((x) => (x.id === id ? { ...x, built: true } : x)));
        case 'ready':
          return setPages((all) => all.map((x) => (x.id === id ? { ...x, ready: true } : x)));
      }
    }
    window.addEventListener('message', handle);
    return () => window.removeEventListener('message', handle);
  }, []);
  const clock = useRef<number | undefined>(undefined);
  useEffect(() => {
    const old = [...windows.current].find(([id]) => pages.some((v) => v.id === id && v.ready && v.map !== map))?.[1].contentWindow as KroneWindow | null | undefined;
    // water, ships and camera go on where the other map stood
    clock.current = old?.kroneClock?.() ?? clock.current;
    if (!room) return;
    for (const v of pages) {
      const own = v.map === map;
      // a page shows the lobby for any map, but only the match that is played on its own
      if (v.booted && (!game || own))
        windows.current.get(v.id)?.contentWindow?.postMessage(
          { kr: 'sync', seats, game, isles, conquest, myId, host, code: room.code, dice: diceOf(room.looks), earned, muted: muted || !own, volume, off, stage: own ? 'on' : next ? 'away' : 'cover', clock: v.ready ? clock.current : undefined },
          location.origin,
        );
    }
  }, [room, seats, game, isles, conquest, map, myId, host, pages, next, earned, muted, volume, off]);
  return (
    <>
      {pages.map((v) => (
        <iframe
          key={v.id}
          ref={(el) => {
            if (el) windows.current.set(v.id, el);
            else windows.current.delete(v.id);
          }}
          title="Die zersplitterte Krone"
          src={import.meta.env.BASE_URL + 'krone/index.html'}
          style={{
            position: 'fixed',
            inset: 0,
            width: '100%',
            height: '100%',
            border: 0,
            zIndex: v.id === front ? 6 : 5,
            visibility: room ? 'visible' : 'hidden',
            opacity: v.ready || pages.length === 1 ? 1 : 0,
            pointerEvents: v.id === front ? 'auto' : 'none',
          }}
          allow="autoplay; fullscreen"
          onLoad={async (e) => {
            const win = e.currentTarget.contentWindow as KroneWindow | null;
            // building the map stops the page, so the loading screen fades in first
            const [three] = await Promise.all([import('three'), new Promise((r) => setTimeout(r, veiled || !room ? 0 : 340))]);
            const its = v.map.split(',') as krone.Terrain[];
            if (win && win === windows.current.get(v.id)?.contentWindow) win.boot?.(three, { ...krone, ...krone.boardOf(its), lands: its });
          }}
        />
      ))}
      <GameLoading game="krone" show={!!room && !pages.some((v) => v.ready)} />
    </>
  );
}
