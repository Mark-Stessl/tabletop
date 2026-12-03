// React hook around the room transport: holds room/state/events and exposes the game actions.
// "Raum erstellen" makes this tab the host (HostTransport runs the room); "Beitreten" connects
// to a host tab (GuestTransport) through the Supabase Realtime relay. A reload restores the seat: as host from the saved snapshot,
// as guest by reconnecting + 'rejoin'.

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  COLORS,
  type ClientMessage,
  type Color,
  type DiceThrow,
  type DiceThrow2,
  type ErrorCode,
  type GameEvent,
  type GameId,
  type GameState,
  type RoomInfo,
  type ServerMessage,
  type SgSeat,
  type SgToken,
  type stadtgold,
  type bauland,
  type BlSeat,
  type BlToken,
} from '@tabletop/shared';
import { emitBlRemotePose, noteHostNow, setBlPoseSender, setBlPreroll } from './blLink';
import { emitRemotePose, setPoseSender, setPreroll } from './diceLink';
import { emitSgRemotePose, setSgPoseSender, setSgPreroll } from './sgDiceLink';
import { GuestTransport } from './guest';
import { HostTransport } from './host';
import { hostSnapshotFor } from './hostStore';
import { onlineSupport, type OnlineSupport } from './relay';
import { clearSession, dismissLastSession, getUrlRoom, loadLastSession, loadSession, saveSession, setUrlRoom, type Session } from './session';
import type { ConnectionStatus, Transport, TransportEvents, TransportFailure } from './transport';

export type { ConnectionStatus } from './transport';

export interface RoomError {
  /** ROOM_CLOSED: the room went away while we were in it; `message` says why */
  code: ErrorCode | 'KICKED' | 'ROOM_CLOSED' | 'ONLINE_UNAVAILABLE' | Exclude<TransportFailure, 'ROOM_NOT_FOUND'>;
  message: string;
  /** increments so the same error twice still triggers effects */
  id: number;
}

const FAILURE_TEXT: Record<TransportFailure, string> = {
  ROOM_NOT_FOUND: 'Diesen Raum gibt es nicht (mehr).',
  HOST_UNREACHABLE: 'Verbindung zum Host nicht möglich. Prüf deine Internetverbindung.',
  HOST_GONE: 'Der Host ist nicht mehr da.',
};

const UNAVAILABLE_TEXT: Record<Exclude<OnlineSupport, 'ok'>, string> = {
  'not-configured': 'Online-Spiel ist nicht eingerichtet.',
  // Web Crypto (end-to-end encryption) needs https or localhost
  insecure: 'Online-Spiel braucht eine sichere Verbindung (https).',
};

/** Stadtgold room snapshot (lobby: game === null). */
export interface SgRoomState {
  seats: SgSeat[];
  settings: stadtgold.Settings;
  game: stadtgold.State | null;
  events: stadtgold.GameEvent[];
  /** game.seq the events belong to (-1 in the lobby) */
  eventsSeq: number;
}

/** A Stadtgold action of ours that the rules engine rejected. */
export interface SgActionError {
  code: stadtgold.ErrorCode;
  message: string;
  /** the seq the rejected action carried */
  seq: number;
  /** increments so the same error twice still triggers effects */
  id: number;
}

/** Bauland room snapshot (lobby: game === null). */
export interface BlRoomState {
  seats: BlSeat[];
  settings: bauland.Settings;
  game: bauland.State | null;
  events: bauland.GameEvent[];
  eventsSeq: number;
}

export interface BlActionError {
  code: bauland.ErrorCode;
  message: string;
  seq: number;
  id: number;
}

interface RoomData {
  /** Bauland snapshot (null in other rooms) */
  bl: BlRoomState | null;
  blError: BlActionError | null;
  connection: ConnectionStatus;
  room: RoomInfo | null;
  /** Mensch snapshot (null in Stadtgold rooms) */
  state: GameState | null;
  events: GameEvent[];
  /** state.version the events belong to */
  eventsVersion: number;
  /** Stadtgold snapshot (null in Mensch rooms) */
  sg: SgRoomState | null;
  sgError: SgActionError | null;
  playerId: string | null;
  /** Mensch Color, or an SG_COLORS hex string in Stadtgold rooms */
  welcomeColor: string | null;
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
  /** the room is gone for us (host closed it, host gone, kicked, …) */
  | { type: 'closed'; code: RoomError['code']; message: string }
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
    // no transport yet: nothing to wait for
    connection: session ? 'connecting' : 'open',
    room: null,
    state: null,
    events: [],
    eventsVersion: -1,
    sg: null,
    sgError: null,
    bl: null,
    blError: null,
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
      return { ...init(null), error: d.error };
    case 'kicked':
      return {
        ...init(null),
        error: { code: 'KICKED', message: 'Du wurdest aus dem Raum entfernt.', id: (d.error?.id ?? 0) + 1 },
      };
    case 'closed':
      return { ...init(null), error: { code: a.code, message: a.message, id: (d.error?.id ?? 0) + 1 } };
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
      if (m.t === 'sgState') {
        return {
          ...d,
          room: m.room,
          sg: { seats: m.seats, settings: m.settings, game: m.game, events: m.events, eventsSeq: m.game?.seq ?? -1 },
          restoring: false,
          pending: false,
        };
      }
      if (m.t === 'blState') {
        return {
          ...d,
          room: m.room,
          bl: { seats: m.seats, settings: m.settings, game: m.game, events: m.events, eventsSeq: m.game?.seq ?? -1 },
          restoring: false,
          pending: false,
        };
      }
      if (m.t === 'blError') {
        return { ...d, blError: { code: m.code, message: m.message, seq: m.seq, id: (d.blError?.id ?? 0) + 1 } };
      }
      if (m.t === 'sgError') {
        return { ...d, sgError: { code: m.code, message: m.message, seq: m.seq, id: (d.sgError?.id ?? 0) + 1 } };
      }
      if (m.t === 'error') {
        const error = { code: m.code, message: m.message, id: (d.error?.id ?? 0) + 1 };
        // a failed rejoin: the room is gone or our seat was taken away
        if (d.restoring && !d.state && !d.sg && !d.bl) return { ...init(null), error };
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
  const transportRef = useRef<Transport | null>(null);
  const hasStateRef = useRef(false);
  /** this tab runs the room (host) */
  const [hostTab, setHostTab] = useState(false);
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

  const closeTransport = useCallback((leaving: boolean) => {
    const t = transportRef.current;
    transportRef.current = null;
    t?.dispose(leaving);
    setHostTab(false);
  }, []);

  // keep the offer in sync when another tab starts, leaves or finishes a game
  useEffect(() => {
    const onStorage = () => setLastSession(sessionRef.current ? null : loadLastSession());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /** Callbacks for a new transport; they go quiet once it is replaced. */
  const makeEvents = useCallback((): TransportEvents => {
    const self = { t: null as Transport | null };
    const live = () => !!self.t && transportRef.current === self.t;
    const ev: TransportEvents & { bind(t: Transport): Transport } = {
      bind(t) {
        self.t = t;
        return t;
      },
      onOpenMessage: () => {
        const s = sessionRef.current;
        return s ? { t: 'rejoin', code: s.code, playerId: s.playerId, secret: s.secret } : null;
      },
      onStatus: (status) => {
        // the constructor reports before bind(): accept that first status too
        if (!self.t || live()) dispatch({ type: 'status', status });
      },
      onFail: (failure) => {
        if (!live()) return;
        transportRef.current = null;
        setHostTab(false);
        forget();
        dispatch({ type: 'closed', code: failure, message: FAILURE_TEXT[failure] });
      },
      onMessage: (msg) => {
        if (!live()) return;
        // physical die side channel: never part of the React state
        if (msg.t === 'preroll') {
          setPreroll({ value: msg.value, version: msg.version });
          return;
        }
        if (msg.t === 'dicePose') {
          emitRemotePose(msg.color, msg.p);
          return;
        }
        if (msg.t === 'state') {
          // a roll used up the pre-rolled value; the host sends the next one when it is due
          const st = msg.state;
          if (st.phase !== 'playing' || st.dice !== null || msg.events.some((e) => e.type === 'rolled')) setPreroll(null);
        }
        // Stadtgold physical dice: same side channel idea
        if (msg.t === 'sgPreroll') {
          setSgPreroll({ dice: [msg.dice[0], msg.dice[1]], seq: msg.seq });
          return;
        }
        if (msg.t === 'sgDicePose') {
          emitSgRemotePose(msg.playerId, msg.p);
          return;
        }
        if (msg.t === 'sgState') {
          // a roll used up the pre-rolled pair; the host sends the next one (right after this) when due
          const g = msg.game;
          const due = !!g && (g.phase === 'orderRoll' || g.phase === 'awaitRoll' || g.phase === 'jailDecision');
          if (!due || msg.events.some((e) => e.type === 'diceRolled' && !e.forRent)) setSgPreroll(null);
        }
        // Bauland side channel
        if (msg.t === 'blPreroll') {
          setBlPreroll({ dice: msg.dice, rollId: msg.rollId, order: msg.order });
          return;
        }
        if (msg.t === 'blDicePose') {
          emitBlRemotePose(msg.playerId, msg.p);
          return;
        }
        if (msg.t === 'blState') {
          noteHostNow(msg.hostNow);
          const g = msg.game;
          const due = !!g && ['READY_TO_ROLL', 'JAIL_DECISION', 'HOLDING_DICE', 'STARTING_ORDER'].includes(g.phase);
          if (!due || msg.events.some((e) => e.type === 'diceRolled' || e.type === 'orderRolled')) setBlPreroll(null);
          const s = sessionRef.current;
          if (!s) return;
          if (!msg.seats.some((p) => p.id === s.playerId)) {
            closeTransport(false);
            forget();
            dispatch({ type: 'kicked' });
            return;
          }
          hasStateRef.current = true;
          dispatch({ type: 'msg', msg });
          return;
        }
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
            closeTransport(false);
            forget();
            dispatch({ type: 'kicked' });
            return;
          }
          hasStateRef.current = true;
        } else if (msg.t === 'sgState') {
          const s = sessionRef.current;
          if (!s) return;
          if (!msg.seats.some((p) => p.id === s.playerId)) {
            closeTransport(false);
            forget();
            dispatch({ type: 'kicked' });
            return;
          }
          hasStateRef.current = true;
        } else if (msg.t === 'error' && sessionRef.current && (!hasStateRef.current || msg.code === 'ROOM_NOT_FOUND')) {
          // rejoin rejected (room gone, seat gone), kicked, or the host closed the room
          const inRoom = hasStateRef.current;
          closeTransport(false);
          forget();
          if (inRoom) {
            dispatch({ type: 'closed', code: msg.code === 'ROOM_NOT_FOUND' ? 'ROOM_CLOSED' : msg.code, message: msg.message });
            return;
          }
        }
        dispatch({ type: 'msg', msg });
      },
    };
    return ev;
  }, [forget, closeTransport]);

  const startTransport = useCallback(
    (kind: 'host' | 'guest', code: string | null, resume: boolean, session: Session | null) => {
      closeTransport(false);
      const ev = makeEvents() as TransportEvents & { bind(t: Transport): Transport };
      let t: Transport;
      if (kind === 'host') {
        const snapshot = session ? hostSnapshotFor(session) : null;
        t = new HostTransport(ev, snapshot ?? undefined);
      } else {
        t = new GuestTransport(code!, ev, resume);
      }
      transportRef.current = ev.bind(t);
      setHostTab(kind === 'host');
      return t;
    },
    [closeTransport, makeEvents],
  );

  /** Online play impossible in this build/page: say so instead of starting a transport. */
  const unavailable = useCallback((): boolean => {
    const support = onlineSupport();
    if (support === 'ok') return false;
    closeTransport(false);
    forget();
    dispatch({ type: 'closed', code: 'ONLINE_UNAVAILABLE', message: UNAVAILABLE_TEXT[support] });
    return true;
  }, [closeTransport, forget]);

  /** Reconnect a stored seat: as host if this device holds the room's snapshot, else as guest. */
  const restoreSeat = useCallback(
    (s: Session) => {
      if (unavailable()) return;
      if (hostSnapshotFor(s)) startTransport('host', s.code, true, s);
      else startTransport('guest', s.code, true, s);
    },
    [startTransport, unavailable],
  );

  // reload: rejoin this tab's seat (deferred so StrictMode's mount/unmount/mount doesn't register twice)
  useEffect(() => {
    const s = sessionRef.current;
    const timer = s ? setTimeout(() => restoreSeat(s), 0) : undefined;
    return () => {
      clearTimeout(timer);
      closeTransport(false);
    };
  }, [restoreSeat, closeTransport]);

  const send = useCallback((m: ClientMessage) => transportRef.current?.send(m), []);

  useEffect(() => {
    setPoseSender((p) => transportRef.current?.send({ t: 'dicePose', p }));
    setSgPoseSender((p) => transportRef.current?.send({ t: 'sgDicePose', p }));
    setBlPoseSender((p) => transportRef.current?.send({ t: 'blDicePose', p }));
    return () => {
      setBlPoseSender(null);
      setBlPreroll(null);
      setPoseSender(null);
      setPreroll(null);
      setSgPoseSender(null);
      setSgPreroll(null);
    };
  }, []);

  const actions = useMemo(
    () => ({
      create: (name: string, game: GameId = 'mensch') => {
        if (unavailable()) return;
        dispatch({ type: 'pending' });
        startTransport('host', null, false, null).send({ t: 'create', name, game });
      },
      join: (code: string, name: string) => {
        if (unavailable()) return;
        const c = code.toUpperCase();
        dispatch({ type: 'pending' });
        startTransport('guest', c, false, null).send({ t: 'join', code: c, name });
      },
      addBot: () => send({ t: 'addBot' }),
      removePlayer: (playerId: string) => send({ t: 'removePlayer', playerId }),
      start: () => send({ t: 'start' }),
      /** `t` = the recorded physical throw (absent: the host's value is used without a recording) */
      roll: (t?: DiceThrow) => send(t ? { t: 'roll', throw: t } : { t: 'roll' }),
      move: (piece: number) => send({ t: 'move', piece }),
      // ---- Stadtgold ----
      sgPickToken: (token: SgToken) => send({ t: 'sgPickToken', token }),
      sgSettings: (settings: stadtgold.SettingsInput) => send({ t: 'sgSettings', settings }),
      /** `action.seq` must be the current game.seq; `t` = recorded physical throw (roll actions only) */
      sgAction: (action: stadtgold.Action, t?: DiceThrow2) =>
        send(t && action.type === 'roll' ? { t: 'sgAction', action, throw: t } : { t: 'sgAction', action }),
      // ---- Bauland ----
      blPickToken: (token: BlToken) => send({ t: 'blPickToken', token }),
      blSettings: (settings: bauland.SettingsInput) => send({ t: 'blSettings', settings }),
      /** `action.seq` must be the current game.seq */
      blAction: (action: bauland.Action) => send({ t: 'blAction', action }),
      leave: () => {
        send({ t: 'leave' });
        closeTransport(true);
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
        restoreSeat(s); // the transport sends the rejoin once it is connected
      },
      dismissResume: () => {
        dismissLastSession();
        setLastSession(null);
      },
    }),
    [send, forget, startTransport, restoreSeat, closeTransport, unavailable],
  );

  const me = data.state?.players.find((p) => p.id === data.playerId) ?? null;
  const wc = data.welcomeColor;
  const myColor: Color | null = me?.color ?? (wc && (COLORS as readonly string[]).includes(wc) ? (wc as Color) : null);
  const isHost = !!data.room && !!data.playerId && data.room.hostId === data.playerId;
  /** which game the room plays (null before the first snapshot) */
  const game: GameId | null = data.room?.game ?? (data.bl ? 'bauland' : data.sg ? 'stadtgold' : data.state ? 'mensch' : null);
  const mySeat = data.sg?.seats.find((s) => s.id === data.playerId) ?? null;

  return { ...data, lastSession, me, myColor, mySeat, myId: data.playerId, game, isHost, hostTab, ...actions };
}

export type RoomApi = ReturnType<typeof useRoom>;
