// WebSocket protocol between client and server. All messages are JSON.
// The server is authoritative: it rolls the dice and validates every move
// with the rules engine in ./mensch/rules.ts.

import type { Color, DiceThrow, GameEvent, GameState } from './mensch/types';

export const DEFAULT_SERVER_PORT = 8787;
export const MAX_PLAYERS = 4;
export const MIN_PLAYERS = 2;

/** Lobby/room info that is not part of the game rules. */
export interface RoomInfo {
  code: string; // 4–5 uppercase letters, e.g. "KQZT"
  hostId: string; // player id of the host (can start game / add bots)
  game: 'mensch';
}

// ---------- client → server ----------
export type ClientMessage =
  | { t: 'create'; name: string }
  | { t: 'join'; code: string; name: string }
  /** reconnect after reload: id + secret were issued in the 'welcome' message */
  | { t: 'rejoin'; code: string; playerId: string; secret: string }
  | { t: 'addBot' } // host only, lobby only
  | { t: 'removePlayer'; playerId: string } // host only, lobby only (bots or humans)
  | { t: 'start' } // host only, needs MIN_PLAYERS
  /** current player only; `throw` = recorded physical throw that must end with the pre-rolled value on top */
  | { t: 'roll'; throw?: DiceThrow }
  /** current player only, while holding/shaking the die: one pose (POSE_SIZE floats), ≤ ~15/s */
  | { t: 'dicePose'; p: number[] }
  | { t: 'move'; piece: number } // current player only, piece must be in legalMoves
  | { t: 'leave' }
  | { t: 'ping' };

// ---------- server → client ----------
export type ServerMessage =
  /** sent once after create/join/rejoin succeeded; client stores id+secret in localStorage */
  | { t: 'welcome'; room: RoomInfo; playerId: string; secret: string; color: Color }
  /** full snapshot after every change; `events` describe what just happened (may be empty) */
  | { t: 'state'; room: RoomInfo; state: GameState; events: GameEvent[] }
  /** private, only to the player whose roll it is: the value the next roll will show (sent when the
   *  roll becomes due and again on rejoin); `version` = state.version it belongs to */
  | { t: 'preroll'; value: number; version: number }
  /** relayed live pose of the die held by `color` (not sent back to its sender) */
  | { t: 'dicePose'; color: Color; p: number[] }
  | { t: 'error'; code: ErrorCode; message: string }
  | { t: 'pong' };

export type ErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ALREADY_STARTED'
  | 'NOT_HOST'
  | 'NOT_YOUR_TURN'
  | 'ILLEGAL_MOVE'
  | 'BAD_REQUEST';
