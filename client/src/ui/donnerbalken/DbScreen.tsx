// Donnerbalken: the table is its own page (public/donnerbalken) inside a frame, so its 3D tavern, cards
// and sounds stay as they are. This screen is the room around it: the lobby and the messages in between.

import { useEffect, useRef, useState } from 'react';
import type { DbPoint, donnerbalken, FbSeat, RoomInfo } from '@tabletop/shared';
import { subscribeDbPoint } from '../../net/dbPointLink';
import { useTableUp } from '../../net/loading';
import { useEarned } from '../MatchCoins';
import { DbLobby } from './DbLobby';
import { usePortraits } from './usePortraits';

interface Props {
  room: RoomInfo;
  seats: FbSeat[];
  game: donnerbalken.View | null;
  myId: string | null;
  host: boolean;
  hostTab: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onStart: () => void;
  onAction: (action: donnerbalken.Action) => void;
  onPoint: (on: DbPoint | null, click: boolean) => void;
  onLeave: () => void;
}

const PAGE = `${import.meta.env.BASE_URL}donnerbalken/index.html`;

export function DbScreen({ room, seats, game, myId, host, hostTab, onAdd, onRemove, onStart, onAction, onPoint, onLeave }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  // the page has loaded its art and asked for the table
  const [ready, setReady] = useState(0);
  // the rulebook lives in the frame: the lobby steps aside while it is open
  const [rules, setRules] = useState(false);
  useTableUp(ready > 0);
  const { stage, pictures } = usePortraits(seats, room.looks);
  const coins = useEarned();

  const post = (message: object) => frame.current?.contentWindow?.postMessage(message, location.origin);

  const handlers = useRef({ onAction, onPoint, onStart, onLeave });
  handlers.current = { onAction, onPoint, onStart, onLeave };
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      const m = e.data as { db?: string; action?: donnerbalken.Action; on?: DbPoint | null; click?: boolean };
      if (m.db === 'ready') setReady((n) => n + 1);
      else if (m.db === 'action' && m.action) handlers.current.onAction(m.action);
      else if (m.db === 'point') handlers.current.onPoint(m.on ?? null, !!m.click);
      else if (m.db === 'again') handlers.current.onStart();
      else if (m.db === 'leave') handlers.current.onLeave();
      else if (m.db === 'rulesClosed') setRules(false);
    };
    addEventListener('message', onMessage);
    return () => removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (ready && game) post({ db: 'state', game, seats, hostId: room.hostId, playerId: myId });
  }, [ready, game, seats, room.hostId, myId]);

  useEffect(() => {
    if (ready) post({ db: 'portraits', pictures });
  }, [ready, pictures]);

  // the coins line on the end screen
  useEffect(() => {
    if (ready) post({ db: 'coins', coins });
  }, [ready, coins]);

  // the ghost hand of the player on turn
  useEffect(() => subscribeDbPoint((from, on, click) => post({ db: 'point', from, on, click })), []); // eslint-disable-line react-hooks/exhaustive-deps

  // keys (1–3 for the view, Escape, arrows) go to the table
  useEffect(() => {
    if (ready && game) frame.current?.focus();
  }, [ready, !!game]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="fixed inset-0 z-[5] [background:#160b06]">
      {stage}
      <iframe
        ref={frame}
        src={PAGE}
        title="Donnerbalken"
        allow="autoplay; fullscreen"
        className="absolute inset-0 size-full border-0 [transition:opacity_0.5s_ease]"
        style={{ opacity: ready ? 1 : 0 }}
      />
      {/* the lobby stays where it is and only fades while the rule book is read */}
      {!game && (
        <div className="absolute inset-0" style={{ opacity: rules ? 0 : 1, visibility: rules ? 'hidden' : 'visible', transition: 'opacity 0.25s ease, visibility 0.25s' }}>
        <DbLobby
          room={room}
          seats={seats}
          myId={myId}
          host={host}
          hostTab={hostTab}
          onAdd={onAdd}
          onRemove={onRemove}
          onStart={onStart}
          onLeave={onLeave}
          onRules={
            ready
              ? () => {
                  setRules(true);
                  post({ db: 'rules' });
                  frame.current?.focus();
                }
              : undefined
          }
        />
        </div>
      )}
      {game && !ready && (
        <p className="absolute inset-0 grid place-items-center [color:#ffdf9c] [font:700_18px/1.3_var(--font-display)]" role="status">
          Die Schänke wird geöffnet …
        </p>
      )}
    </div>
  );
}
