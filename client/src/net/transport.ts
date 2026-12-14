// Shared types for the two transports (no game server: the host's browser runs the room):
// - HostTransport (host.ts): this tab runs the RoomManager; guests reach it through the relay.
// - GuestTransport (guest.ts): this tab talks to a host tab through the relay.
// The relay is a Supabase Realtime broadcast channel per room (relay.ts); every guest↔host
// connection on it is end-to-end encrypted (secure.ts). Both speak the ClientMessage /
// ServerMessage protocol from @tabletop/shared.

import type { ClientMessage, ServerMessage } from '@tabletop/shared';

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting';

/** Fatal transport failures; the transport is dead afterwards. */
export type TransportFailure = 'ROOM_NOT_FOUND' | 'HOST_UNREACHABLE' | 'HOST_GONE' | 'IMPOSTOR';

export interface TransportEvents {
  /** called on every (re)connect; return a message (e.g. rejoin) to send before anything queued */
  onOpenMessage(): ClientMessage | null;
  onMessage(msg: ServerMessage): void;
  onStatus(status: ConnectionStatus): void;
  onFail(failure: TransportFailure): void;
}

export interface Transport {
  readonly kind: 'host' | 'guest';
  send(msg: ClientMessage): void;
  /** `leaving`: the player left on purpose (host: close the room for everyone, forget the snapshot) */
  dispose(leaving?: boolean): void;
}

/** Guests ping this often; the host answers 'pong'. Silence for HEARTBEAT_TIMEOUT = connection lost. */
export const HEARTBEAT_MS = 5_000;
export const HEARTBEAT_TIMEOUT = 16_000;
