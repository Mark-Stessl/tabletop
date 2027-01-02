import { useEffect, useRef, useState } from 'react';
import { wolkenkurbel, type FbSeat, type RoomInfo } from '@tabletop/shared';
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
  game: wolkenkurbel.View | null;
  myId: string | null;
  host: boolean;
  onAdd(): void;
  onRemove(id: string): void;
  onStart(): void;
  onFigure(f: number): void;
  /** the airship is the map instead of the islands */
  ship: boolean;
  onMap(ship: boolean): void;
  onAction(a: wolkenkurbel.Action): void;
  onLeave(): void;
}

type WkWindow = Window & { boot?: (three: unknown, rules: unknown, coat: unknown, loader: () => Promise<unknown>) => void };

/** the airship's escorts come as a model; its loader is only fetched once somebody picks that map */
const loader = () => import('three/examples/jsm/loaders/GLTFLoader.js').then((m) => new m.GLTFLoader());

/** Lobby, match and winners all live in one page of their own (client/public/wolkenkurbel); this hands it the room. */
export function WkScreen(p: Props) {
  const { room, seats, game, myId, host, ship } = p;
  const page = useRef<HTMLIFrameElement>(null);
  const [booted, setBooted] = useState(false);
  const [ready, setReady] = useState(false);
  const [built, setBuilt] = useState(false);
  const veiled = useVeiled();
  const earned = useEarned(),
    muted = useSoundMuted(),
    volume = useVolumes(),
    off = useOff();
  usePageUp(ready);
  useTableUp(built);
  const latest = useRef(p);
  latest.current = p;
  useEffect(() => {
    function handle(e: MessageEvent) {
      if (e.origin !== location.origin || !e.data?.wk || e.source !== page.current?.contentWindow) return;
      const v = latest.current;
      const { wk, data } = e.data;
      switch (wk) {
        case 'start':
          return v.onStart();
        case 'add':
          return v.onAdd();
        case 'remove':
          return v.onRemove(data);
        case 'figure':
          return v.onFigure(data);
        case 'action':
          return v.onAction(data);
        case 'volume':
          return setVolume(data.channel, data.value);
        case 'off':
          return setOff(data.channel, data.off);
        case 'map':
          return v.onMap(!!data);
        case 'leave':
          return v.onLeave();
        case 'drawn':
          return setBooted(true);
        case 'ready':
          return setReady(true);
        case 'built':
          return setBuilt(true);
      }
    }
    window.addEventListener('message', handle);
    return () => window.removeEventListener('message', handle);
  }, []);
  useEffect(() => {
    if (booted && room) page.current?.contentWindow?.postMessage({ wk: 'sync', seats, game, match: room.match, myId, host, hostId: room.hostId, code: room.code, ship, dice: diceOf(room.looks), earned, muted, volume, off }, location.origin);
  }, [booted, room, seats, game, myId, host, ship, earned, muted, volume, off]);
  return (
    <>
      <iframe
        ref={page}
        title="Wolkenkurbel"
        src={import.meta.env.BASE_URL + 'wolkenkurbel/index.html'}
        style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, zIndex: 5, visibility: room ? 'visible' : 'hidden' }}
        allow="autoplay; fullscreen; clipboard-write"
        onLoad={async (e) => {
          const win = e.currentTarget.contentWindow as WkWindow | null;
          // building the islands stops the page, so the loading screen fades in first
          const [three, { DieCoat }] = await Promise.all([import('three'), import('../scene/dice/coat'), new Promise((r) => setTimeout(r, veiled || !room ? 0 : 340))]);
          if (win && win === page.current?.contentWindow) win.boot?.(three, wolkenkurbel, DieCoat, loader);
        }}
      />
      <GameLoading game="wolkenkurbel" show={!!room && !ready} />
    </>
  );
}
