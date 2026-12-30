// Donnerbalken: the table is its own page (public/donnerbalken) inside a frame, so its 3D tavern, cards
// and sounds stay as they are. This screen is the room around it: the lobby and the messages in between.

import { useEffect, useRef, useState } from 'react';
import type { DbPoint, donnerbalken, FbSeat, RoomInfo } from '@tabletop/shared';
import { subscribeDbPoint } from '../../net/dbPointLink';
import { setOff, setVolume, useOff, useSoundMuted, useVolumes, type VolumeChannel } from '../../audio/sound';
import { useTableUp } from '../../net/loading';
import { GameLoading } from '../LazyScene';
import { useEarned } from '../MatchCoins';
import { diceOf } from '../profile/dice';
import { DbLobby } from './DbLobby';
import tavern from './tavern.webp';
import { Painting } from '../Painting';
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
const BOOK = `${import.meta.env.BASE_URL}donnerbalken/buch.html`;
const FILES = ['style.css', 'three.js', 'art.js', 'game.js', 'net.js', 'media/motifs.webp', ...[1, 2, 3, 4, 5].map((n) => `media/art${n}.webp`)];

export function DbScreen({ room, seats, game, myId, host, hostTab, onAdd, onRemove, onStart, onAction, onPoint, onLeave }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  // the page has loaded its art and asked for the table
  const [ready, setReady] = useState(0);
  // the rulebook lives in the frame: the lobby steps aside while it is open
  const [rules, setRules] = useState(false);
  // Setting up the table stops the page for a moment, so the lobby lies on a painting of it and the table itself comes
  // with the match. Its files are fetched beforehand. The rule book of the lobby is a page of its own without the table.
  const book = useRef<HTMLIFrameElement>(null);
  const [bookUp, setBookUp] = useState(false);
  const [shelf, setShelf] = useState(false);
  const [reading, setReading] = useState(false);
  const [table, setTable] = useState(false);
  const wanted = !!game;
  useEffect(() => {
    if (!wanted) return;
    const wait = setTimeout(() => setTable(true), 340); // the loading screen is up by then
    return () => clearTimeout(wait);
  }, [wanted]);
  // the book is fetched once the lobby stands, so that a click opens it at once
  useEffect(() => {
    if (wanted) {
      setShelf(false);
      setBookUp(false);
      setRules(false);
      setReading(false);
      return;
    }
    const wait = setTimeout(() => setShelf(true), 900);
    return () => clearTimeout(wait);
  }, [wanted]);
  useEffect(() => {
    const links = FILES.map((file) => Object.assign(document.createElement('link'), { rel: 'prefetch', href: `${import.meta.env.BASE_URL}donnerbalken/${file}` }));
    document.head.append(...links);
    return () => links.forEach((l) => l.remove());
  }, []);
  useTableUp(ready > 0);
  const { stage, pictures } = usePortraits(seats, room.looks);
  const coins = useEarned();
  const volume = useVolumes(), off = useOff(), muted = useSoundMuted();

  const post = (message: object) => frame.current?.contentWindow?.postMessage(message, location.origin);

  const handlers = useRef({ onAction, onPoint, onStart, onLeave });
  handlers.current = { onAction, onPoint, onStart, onLeave };
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin) return;
      const m = e.data as { db?: string; action?: donnerbalken.Action; on?: DbPoint | null; click?: boolean; channel?: VolumeChannel; value?: number; off?: boolean };
      if (book.current && e.source === book.current.contentWindow) {
        if (m.db === 'bookReady') setBookUp(true);
        else if (m.db === 'rulesClosed') setRules(false);
        return;
      }
      if (e.source !== frame.current?.contentWindow) return;
      if (m.db === 'ready') setReady((n) => n + 1);
      else if (m.db === 'action' && m.action) handlers.current.onAction(m.action);
      else if (m.db === 'point') handlers.current.onPoint(m.on ?? null, !!m.click);
      else if (m.db === 'volume' && m.channel) setVolume(m.channel, m.value ?? 1);
      else if (m.db === 'off' && m.channel) setOff(m.channel, !!m.off);
      else if (m.db === 'again') handlers.current.onStart();
      else if (m.db === 'leave') handlers.current.onLeave();
    };
    addEventListener('message', onMessage);
    return () => removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (!bookUp || !reading) return;
    setReading(false);
    setRules(true);
    book.current?.contentWindow?.postMessage({ db: 'rules' }, location.origin);
    book.current?.focus();
  }, [bookUp, reading]);

  useEffect(() => {
    if (ready && game) post({ db: 'state', game, seats, hostId: room.hostId, playerId: myId, dice: diceOf(room.looks) });
  }, [ready, game, seats, room.hostId, myId]);

  useEffect(() => {
    if (ready) post({ db: 'portraits', pictures });
  }, [ready, pictures]);

  // the coins line on the end screen
  useEffect(() => {
    if (ready) post({ db: 'coins', coins });
  }, [ready, coins]);

  useEffect(() => {
    if (ready) post({ db: 'sound', volume, off, muted });
  }, [ready, volume, off, muted]);

  // the ghost hand of the player on turn
  useEffect(() => subscribeDbPoint((from, on, click) => post({ db: 'point', from, on, click })), []); // eslint-disable-line react-hooks/exhaustive-deps

  // keys (1–3 for the view, Escape, arrows) go to the table
  useEffect(() => {
    if (ready && game) frame.current?.focus();
  }, [ready, !!game]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="fixed inset-0 z-[5] [background:#160b06]">
      {stage}
      <Painting src={tavern} className="absolute inset-0 size-full object-cover" />
      {table && (
        <iframe
          ref={frame}
          src={PAGE}
          title="Donnerbalken"
          allow="autoplay; fullscreen"
          className="absolute inset-0 size-full border-0 [transition:opacity_0.5s_ease]"
          style={{ opacity: ready ? 1 : 0 }}
        />
      )}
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
          onRules={reading ? undefined : () => setReading(true)}
        />
        </div>
      )}
      {!game && (shelf || reading) && (
        <iframe
          ref={book}
          src={BOOK}
          title="Regelbuch"
          className="absolute inset-0 size-full border-0"
          style={{ pointerEvents: rules ? 'auto' : 'none' }}
        />
      )}
      <GameLoading game="donnerbalken" show={!!game && !ready} />
    </div>
  );
}
