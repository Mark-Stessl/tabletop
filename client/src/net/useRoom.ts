// React hook around RoomClient: holds room/state/events and exposes the game actions.

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Color, ErrorCode, GameEvent, GameState, RoomInfo, ServerMessage } from '@tabletop/shared';
import { RoomClient, serverUrl, type ConnectionStatus } from './client';
import { clearSession, dismissLastSession, getUrlRoom, loadLastSession, loadSession, saveSession, setUrlRoom, type Session } from './session';

export interface RoomError {
  code: ErrorCode | 'KICKED';
  message: string;
  /** increments so the same error twice still triggers effects */
  id: number;
}

interface RoomData {
  connection: ConnectionStatus;
  room: RoomInfo | null;
  state: GameState | null;
  events: GameEvent[];
  /** state.version the events belong to */
  eventsVersion: number;
  playerId: string | null;
  welcomeColor: Color | null;
  /** waiting for welcome after create/join */
  pending: boolean;
  /** a stored session is being restored via 'rejoin' */
  restoring: boolean;
  error: RoomError | null;
}

type Action =
  | { type: 'status'; status: ConnectionStatus }
  | { type: 'pending' }
  | { type: 'restore'; playerId: string }
  | { type: 'msg'; msg: ServerMessage }
  | { type: 'kicked' }
  | { type: 'reset' };

/** Only this tab's own session is rejoined automatically (reload); see session.ts. */
function initialSession(): Session | null {
  const s = loadSession();
  if (!s) return null;
  const urlRoom = getUrlRoom();
  // a shared link to another room wins over an old session
  if (urlRoom && urlRoom !== s.code) {
    clearSession(s);
    return null;
  }
  return s;
}

function init(session: Session | null): RoomData {
  return {
    connection: 'connecting',
    room: null,
    state: null,
    events: [],
    eventsVersion: -1,
    playerId: session?.playerId ?? null,
    welcomeColor: null,
    pending: false,
    restoring: !!session,
    error: null,
  };
}

function reducer(d: RoomData, a: Action): RoomData {
  switch (a.type) {
    case 'status':
      return { ...d, connection: a.status };
    case 'pending':
      return { ...d, pending: true };
    case 'restore':
      return { ...init(null), connection: d.connection, error: d.error, playerId: a.playerId, restoring: true };
    case 'reset':
      return { ...init(null), connection: d.connection, error: d.error };
    case 'kicked':
      return {
        ...init(null),
        connection: d.connection,
        error: { code: 'KICKED', message: 'Du wurdest aus dem Raum entfernt.', id: (d.error?.id ?? 0) + 1 },
      };
    case 'msg': {
      const m = a.msg;
      if (m.t === 'welcome') {
        return { ...d, room: m.room, playerId: m.playerId, welcomeColor: m.color, pending: false };
      }
      if (m.t === 'state') {
        return {
          ...d,
          room: m.room,
          state: m.state,
          events: m.events,
          eventsVersion: m.state.version,
          restoring: false,
          pending: false,
        };
      }
      if (m.t === 'error') {
        const error = { code: m.code, message: m.message, id: (d.error?.id ?? 0) + 1 };
        // a failed rejoin: the room is gone or our seat was taken away
        if (d.restoring && !d.state) return { ...init(null), connection: d.connection, error };
        return { ...d, pending: false, error };
      }
      return d;
    }
  }
}

export function useRoom() {
  const sessionRef = useRef<Session | null>(null);
  const [data, dispatch] = useReducer(reducer, null, () => {
    sessionRef.current = initialSession();
    return init(sessionRef.current);
  });
  const clientRef = useRef<RoomClient | null>(null);
  const hasStateRef = useRef(false);
  // another tab's (or an earlier visit's) game: offered on the landing page, never auto-joined
  const [lastSession, setLastSession] = useState<Session | null>(() => (sessionRef.current ? null : loadLastSession()));

  const forget = useCallback(() => {
    const s = sessionRef.current;
    sessionRef.current = null;
    hasStateRef.current = false;
    clearSession(s);
    setLastSession(loadLastSession());
    setUrlRoom(null);
  }, []);

  // keep the offer in sync when another tab starts, leaves or finishes a game
  useEffect(() => {
    const onStorage = () => setLastSession(sessionRef.current ? null : loadLastSession());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    const client = new RoomClient({
      url: serverUrl(),
      onOpenMessage: () => {
        const s = sessionRef.current;
        return s ? { t: 'rejoin', code: s.code, playerId: s.playerId, secret: s.secret } : null;
      },
      onStatus: (status) => dispatch({ type: 'status', status }),
      onMessage: (msg) => {
        if (msg.t === 'welcome') {
          const s = { code: msg.room.code, playerId: msg.playerId, secret: msg.secret };
          sessionRef.current = s;
          saveSession(s);
          setLastSession(null);
          setUrlRoom(msg.room.code);
        } else if (msg.t === 'state') {
          const s = sessionRef.current;
          // not in a room (e.g. just left): ignore late snapshots
          if (!s) return;
          if (!msg.state.players.some((p) => p.id === s.playerId)) {
            forget();
            dispatch({ type: 'kicked' });
            return;
          }
          hasStateRef.current = true;
        } else if (msg.t === 'error' && sessionRef.current && !hasStateRef.current) {
          // rejoin rejected (room gone, seat gone) → forget the stale session; the reducer resets the view
          forget();
        }
        dispatch({ type: 'msg', msg });
      },
    });
    clientRef.current = client;
    return () => {
      client.dispose();
      clientRef.current = null;
    };
  }, [forget]);

  const send = useCallback((m: Parameters<RoomClient['send']>[0]) => clientRef.current?.send(m), []);

  const actions = useMemo(
    () => ({
      create: (name: string) => {
        dispatch({ type: 'pending' });
        send({ t: 'create', name });
      },
      join: (code: string, name: string) => {
        dispatch({ type: 'pending' });
        send({ t: 'join', code: code.toUpperCase(), name });
      },
      addBot: () => send({ t: 'addBot' }),
      removePlayer: (playerId: string) => send({ t: 'removePlayer', playerId }),
      start: () => send({ t: 'start' }),
      roll: () => send({ t: 'roll' }),
      move: (piece: number) => send({ t: 'move', piece }),
      leave: () => {
        send({ t: 'leave' });
        forget();
        dispatch({ type: 'reset' });
      },
      /** explicitly continue the stored game from another tab / visit (the seat moves to this tab) */
      resume: () => {
        const s = loadLastSession();
        setLastSession(null);
        if (!s) return;
        sessionRef.current = s;
        hasStateRef.current = false;
        saveSession(s);
        setUrlRoom(s.code);
        dispatch({ type: 'restore', playerId: s.playerId });
        const client = clientRef.current;
        if (client?.isOpen) client.send({ t: 'rejoin', code: s.code, playerId: s.playerId, secret: s.secret });
        else client?.ensureConnected(); // onOpenMessage sends the rejoin
      },
      dismissResume: () => {
        dismissLastSession();
        setLastSession(null);
      },
    }),
    [send, forget],
  );

  const me = data.state?.players.find((p) => p.id === data.playerId) ?? null;
  const myColor: Color | null = me?.color ?? data.welcomeColor;
  const isHost = !!data.room && !!data.playerId && data.room.hostId === data.playerId;

  return { ...data, lastSession, me, myColor, isHost, ...actions };
}

export type RoomApi = ReturnType<typeof useRoom>;
