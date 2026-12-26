import { useEffect, useRef, useState } from 'react';
import { krone, type RoomInfo, type FbSeat } from '@tabletop/shared';
import { useTableUp } from '../net/loading';
import { setVolume, useSoundMuted, useVolumes } from '../audio/sound';
import { useEarned } from './MatchCoins';

interface Props {
  room: RoomInfo;
  seats: FbSeat[];
  game: krone.View | null;
  /** the map of the next match, already lying behind the lobby */
  lands: krone.Terrain[];
  myId: string | null;
  host: boolean;
  onAdd(): void;
  onRemove(id: string): void;
  onStart(): void;
  onLands(isles: boolean): void;
  onAction(a: krone.Action): void;
  onFaction(f: number): void;
  onPace(brisk: boolean): void;
  onLeave(): void;
}

const FADE_MS = 260;

export function KrScreen(p: Props) {
  const { room, seats, game, myId, host } = p;
  const lands = game?.lands ?? p.lands,
    isles = lands.length > krone.classic.length,
    map = lands.join();
  // The island is built once per page. A new map gets a page of its own on top, and the old one stays until it is drawn.
  const [pages, setPages] = useState([{ id: 0, map, drawn: false }]);
  const windows = useRef(new Map<number, HTMLIFrameElement>());
  const top = pages[pages.length - 1]!;
  if (top.map !== map) setPages([...pages.filter((v) => v.drawn).slice(-1), { id: top.id + 1, map, drawn: false }]);
  const earned = useEarned(),
    muted = useSoundMuted(),
    volume = useVolumes();
  useTableUp(pages.some((v) => v.drawn));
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
        case 'action':
          return v.onAction(e.data.data);
        case 'faction':
          return v.onFaction(e.data.data);
        case 'pace':
          return v.onPace(e.data.data);
        case 'volume':
          return setVolume(e.data.data.channel, e.data.data.value);
        case 'leave':
          return v.onLeave();
        case 'drawn':
          setPages((all) => all.map((x) => (x.id === id ? { ...x, drawn: true } : x)));
          // covered by now
          setTimeout(() => setPages((all) => all.filter((x) => x.id >= id)), FADE_MS);
      }
    }
    window.addEventListener('message', handle);
    return () => window.removeEventListener('message', handle);
  }, []);
  useEffect(() => {
    for (const v of pages)
      // a page shows the lobby for any map, but only the match that is played on its own
      if (v.drawn && (!game || v.map === map))
        windows.current.get(v.id)?.contentWindow?.postMessage(
          { kr: 'sync', seats, game, isles, myId, host, code: room.code, earned, muted, volume },
          location.origin,
        );
  }, [room, seats, game, isles, map, myId, host, pages, earned, muted, volume]);
  return pages.map((v) => (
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
        zIndex: 5,
        opacity: v.drawn || pages.length === 1 ? 1 : 0,
        pointerEvents: v.drawn ? 'auto' : 'none',
        transition: `opacity ${FADE_MS}ms ease`,
      }}
      allow="autoplay; fullscreen"
      onLoad={async (e) => {
        const win = e.currentTarget.contentWindow as (Window & { boot?: (three: unknown, rules: unknown) => void }) | null;
        const three = await import('three');
        const its = v.map.split(',') as krone.Terrain[];
        if (win && win === windows.current.get(v.id)?.contentWindow) win.boot?.(three, { ...krone, ...krone.boardOf(its), lands: its });
      }}
    />
  ));
}
