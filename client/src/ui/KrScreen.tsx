import { useEffect, useRef, useState } from 'react';
import { krone, type RoomInfo, type FbSeat } from '@tabletop/shared';
import { useTableUp } from '../net/loading';
import { setVolume, useSoundMuted, useVolumes } from '../audio/sound';
import { useEarned } from './MatchCoins';

interface Props {
  room: RoomInfo;
  seats: FbSeat[];
  game: krone.View | null;
  myId: string | null;
  host: boolean;
  onAdd(): void;
  onRemove(id: string): void;
  onStart(): void;
  onAction(a: krone.Action): void;
  onFaction(f: number): void;
  onPace(brisk: boolean): void;
  onLeave(): void;
}

export function KrScreen(p: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const earned = useEarned(),
    muted = useSoundMuted(),
    volume = useVolumes();
  useTableUp(ready);
  const latest = useRef(p);
  latest.current = p;
  useEffect(() => {
    function handle(e: MessageEvent) {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || !e.data?.kr) return;
      const v = latest.current;
      switch (e.data.kr) {
        case 'start':
          return v.onStart();
        case 'add':
          return v.onAdd();
        case 'remove':
          return v.onRemove(e.data.data);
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
          setReady(true);
      }
    }
    window.addEventListener('message', handle);
    return () => window.removeEventListener('message', handle);
  }, []);
  const { room, seats, game, myId, host } = p;
  useEffect(() => {
    if (ready)
      frame.current?.contentWindow?.postMessage(
        { kr: 'sync', seats, game, myId, host, code: room.code, earned, muted, volume },
        location.origin,
      );
  }, [room, seats, game, myId, host, ready, earned, muted, volume]);
  return (
    <iframe
      ref={frame}
      title="Die zersplitterte Krone"
      src={import.meta.env.BASE_URL + 'krone/index.html'}
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, zIndex: 5 }}
      allow="autoplay; fullscreen"
      onLoad={async (e) => {
        const win = e.currentTarget.contentWindow as
          (Window & { boot?: (three: unknown, rules: typeof krone) => void }) | null;
        const three = await import('three');
        if (win === frame.current?.contentWindow) win?.boot?.(three, krone);
      }}
    />
  );
}
