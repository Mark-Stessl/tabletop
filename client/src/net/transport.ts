// Shared types for the two browser-to-browser transports (no game server any more):
// - HostTransport (host.ts): this tab runs the RoomManager; guests connect to it via PeerJS.
// - GuestTransport (guest.ts): this tab talks to a host tab over a WebRTC data channel.
// Both speak the ClientMessage / ServerMessage protocol from @tabletop/shared.

import type { PeerOptions } from 'peerjs';
import type { ClientMessage, ServerMessage } from '@tabletop/shared';

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting';

/** Fatal transport failures; the transport is dead afterwards. */
export type TransportFailure = 'ROOM_NOT_FOUND' | 'HOST_UNREACHABLE' | 'HOST_GONE';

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

/** PeerJS id of a room's host. */
export function hostPeerId(code: string): string {
  return `tabletop-mensch-${code}`;
}

/** Default PeerJS cloud signalling + default STUN servers; no accounts. */
export const PEER_OPTIONS: PeerOptions = { debug: 0 };

/** Guests ping this often; the host answers 'pong'. Silence for HEARTBEAT_TIMEOUT = connection lost. */
export const HEARTBEAT_MS = 4_000;
export const HEARTBEAT_TIMEOUT = 13_000;

/** PeerJS error types that mean "signalling server / network trouble" (retryable). */
export const NETWORK_ERRORS = new Set(['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected']);

export function parseMessage<T>(data: unknown): T | null {
  if (typeof data === 'string') {
    try {
      return JSON.parse(data) as T;
    } catch {
      return null;
    }
  }
  return typeof data === 'object' && data !== null ? (data as T) : null;
}
