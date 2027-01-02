// Protocol between players' browsers and the host's browser (which runs the room). All messages
// are JSON. The host is authoritative: it rolls the dice and validates every action with the
// rules engines (./mensch/rules.ts, ./stadtgold/engine.ts).

import type { DiceThrow2 } from './dice2';
import type { BoardSize, Color, DiceThrow, GameEvent, GameState } from './mensch/types';
import type * as SG from './stadtgold';
import type * as FB from './farbblitz';
import type * as HP from './hoppel';
import type * as KR from './krone';
import type * as DB from './donnerbalken';
import type * as WK from './wolkenkurbel';
import type * as OR from './orakel';
import type * as CR from './crocodoc';
import type * as SE from './seeschlacht';
import type * as EC from './eichhoernchen';
import type * as ZW from './zinnenwacht';
import type * as DH from './drachenhort';

export const DEFAULT_SERVER_PORT = 8787;
export const MAX_PLAYERS = 4;
export const MIN_PLAYERS = 2;

export type GameId = 'mensch' | 'stadtgold' | 'farbblitz' | 'hoppel' | 'orakel' | 'donnerbalken' | 'crocodoc' | 'eialarm' | 'seeschlacht' | 'eichhoernchen' | 'zinnenwacht' | 'drachenhort' | 'krone' | 'wolkenkurbel';

/** Drachenhort seats: 2–6 players, one banner colour each, in seat order. */
export const DH_SEAT_COLORS = ['#e0574a', '#4f9be0', '#e8b43a', '#59b27a', '#a878e0', '#e884b4'] as const;
export type DhSeat = FbSeat;

/** Eichhörnchenalarm seats: 2–6 players, one squirrel colour each, in seat order. */
export const EC_SEAT_COLORS = ['#ee8537', '#60b6ce', '#bb8bdc', '#91ba48', '#ee6770', '#e8b144'] as const;
export type EcSeat = FbSeat;

/** Donnerbalken seats: 2–4 players, one court colour each, in seat order. */
export const DB_SEAT_COLORS = ['#b3202f', '#2861a8', '#2f8a5a', '#a0741c'] as const;

/** Zinnenwacht seats: 2–4 players, one house colour each (red, blue, gold, green), in seat order. */
export const ZW_SEAT_COLORS = ['#d23d39', '#297ccc', '#df9a15', '#168663'] as const;
export type ZwSeat = FbSeat;

/** Orakel seats: 3–6 players, each with a sky sign (unique in the room; seat.color holds it). */
/** Orakel seats: the twelve signs of the zodiac */
export const OR_SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'] as const;
export type OrSign = (typeof OR_SIGNS)[number];
/** Orakel lobby seat (same shape as Farbblitz's; `color` is the sky sign). */
export type OrSeat = FbSeat;

/** Hoppelstumpf seats: 2–4 players, seat colours in seat order (the rabbits' bases, UI; the fur differs per seat). */
/** the Hoppelstumpf tables: the tree stump (default) or the stream with the carrot */
export const HP_MAPS = ['stump', 'bach', 'schlucht'] as const;
export type HpMap = (typeof HP_MAPS)[number];

export const HP_SEAT_COLORS = ['#4f86c6', '#e0574a', '#e8b43a', '#5fae6b'] as const;
/** Hoppelstumpf lobby seat (same shape as Farbblitz's). */
export type HpSeat = FbSeat;

/** Seeschlacht seats: exactly two captains. */
export const SE_SEAT_COLORS = ['#3ddc97', '#ff7a59'] as const;

/** Crocodoc seats: 2–6 players, colours in seat order. */
export const CR_ANIMALS = ['croco', 'bear', 'lion', 'dragon'] as const;
export type CrAnimal = (typeof CR_ANIMALS)[number];
export const CR_SEAT_COLORS = ['#35b8e0', '#e9604f', '#f2c14e', '#7ccf4b', '#a97be8', '#ee86b6'] as const;
/** Crocodoc lobby seat (same shape as Farbblitz's). */
export type CrSeat = FbSeat;

/** Farbblitz seats: 2–6 players, colours in seat order (not card colours). */
export const FB_MIN_PLAYERS = 2;
export const FB_MAX_PLAYERS = 6;
export const FB_SEAT_COLORS = ['#e07a2f', '#7b4fa3', '#2a9d8f', '#d6457a', '#4a6fa5', '#8d6e4f'] as const;

/** Farbblitz lobby seat (before and during the game). */
export interface FbSeat {
  id: string;
  name: string;
  color: string; // one of FB_SEAT_COLORS
  connected: boolean;
  isBot?: boolean;
  /** gone for so long that a bot plays the seat (Krone) */
  away?: boolean;
}

/** Stadtgold seats: 2–8 players, colours in seat order. */
export const SG_MIN_PLAYERS = 2;
export const SG_MAX_PLAYERS = 8;
export const SG_COLORS = ['#c8553d', '#2f6f9f', '#3c8d5a', '#d9a521', '#7b4fa3', '#e07a2f', '#2a9d8f', '#b5476b'] as const;
/** Token (character) ids; purely cosmetic. Stage 1 renders simple tokens, later stages full characters. */
export const SG_TOKENS = [
  'traveler', 'polarBear', 'robot', 'snake', 'beerMug', 'redhead',
  'capybara', 'raccoon', 'frog', 'fox', 'ghost', 'penguin', 'astronaut', 'duck', 'golem', 'bigBear',
] as const;
export type SgToken = (typeof SG_TOKENS)[number];

/** Lobby/room info that is not part of the game rules. */
export interface RoomInfo {
  code: string; // 4 uppercase letters, e.g. "KQZT"
  hostId: string; // player id of the host (can start game / add bots / change settings)
  game: GameId;
  /** id of the match being played or just finished, the same for everybody at the table */
  match?: string;
  /** the profile look of signed-in players: playerId → [avatar index, colour index, dice skin (0 or none = the game's own)]; bots and guests have none */
  looks?: Record<string, [number, number, number?]>;
  /** the account behind a signed-in player's seat (playerId → profile id), for their card and for adding friends */
  people?: Record<string, string>;
  /** a match has begun but these players are still loading their table: nothing moves yet */
  loading?: string[];
}

/** Stadtgold lobby seat (before and during the game). */
export interface SgSeat {
  id: string;
  name: string;
  color: string; // one of SG_COLORS
  token: SgToken | null; // null until picked; must be unique in the room; required to start
  connected: boolean;
  /** computer player (added by the host; plays by itself) */
  isBot?: boolean;
}

/** Donnerbalken: what the player on turn points at. `i` is the guest's place in the row or their own house. */
export interface DbPoint {
  k: 'guest' | 'house' | 'bell' | 'card';
  i: number;
}

// ---------- client → server ----------
export type ClientMessage =
  | { t: 'create'; name: string; game?: GameId } // game defaults to 'mensch'
  | { t: 'join'; code: string; name: string }
  /** a signed-in player shows their profile picture in the lobby (indexes into the profile figures and colours) */
  | { t: 'look'; avatar: number; color: number; dice?: number; /** the profile id */ id?: string }
  /** reconnect after reload: id + secret were issued in the 'welcome' message */
  | { t: 'rejoin'; code: string; playerId: string; secret: string }
  | { t: 'addBot' } // host only, lobby only (Mensch only)
  | { t: 'menschBoard'; board: BoardSize } // host only, lobby only
  | { t: 'menschMap'; harbour: boolean } // host only, lobby only
  | { t: 'menschQuick'; quick: boolean } // host only, lobby only: two boats home win
  | { t: 'removePlayer'; playerId: string } // host only, lobby only (bots or humans)
  | { t: 'start' } // host only, needs the game's minimum players
  /** Mensch, current player only; `throw` = recorded physical throw that must end with the pre-rolled value on top */
  | { t: 'roll'; throw?: DiceThrow }
  /** Mensch, current player only, while holding/shaking the die: one pose (POSE_SIZE floats), ≤ ~15/s */
  | { t: 'dicePose'; p: number[] }
  | { t: 'move'; piece: number } // Mensch, current player only, piece must be in legalMoves
  // ---- Stadtgold ----
  | { t: 'sgPickToken'; token: SgToken } // lobby only; unique per room
  | { t: 'sgSettings'; settings: SG.SettingsInput } // host only, lobby only
  /** any game action; `action.seq` must equal state.seq (stale/duplicate actions are rejected).
   *  `throw` (roll actions only) = recorded physical throw of both dice ending on the pre-rolled values */
  | { t: 'sgAction'; action: SG.Action; throw?: DiceThrow2 }
  /** Stadtgold, current player only, while holding/shaking the dice: both poses (SG_DICE_POSE_SIZE floats), ≤ ~15/s */
  | { t: 'sgDicePose'; p: number[] }
  /** Stadtgold, current player only, after the roll: still busy, restart the auto end-of-turn clock */
  | { t: 'sgBusy' }
  // ---- Farbblitz ----
  /** play / draw / pass carry the view's seq; call and catch may come at any time */
  | { t: 'fbAction'; action: FB.Action }
  /** host only, lobby only: classic or Gnadenlos */
  | { t: 'fbMode'; mode: FB.FbMode }
  // ---- Hoppelstumpf ----
  /** draw / move carry the state's seq */
  | { t: 'hpAction'; action: HP.Action }
  | { t: 'hpMap'; map: HpMap } // host only, lobby only
  | { t: 'sgMap'; map: SgMap } // Stadtgold: host only, lobby only
  // ---- Seeschlacht ----
  /** place / fire carry the view's seq */
  | { t: 'seAction'; action: SE.Action }
  /** host only, lobby only: how good the bot is */
  | { t: 'seLevel'; level: SE.BotLevel }
  // ---- Crocodoc ----
  /** press a tooth; carries the state's seq */
  | { t: 'crAction'; action: CR.Action }
  | { t: 'crAnimal'; animal: CrAnimal } // host only, lobby only
  // ---- Eichhörnchenalarm ----
  /** roll / take carry the state's seq; ready / done only count from the host's table */
  | { t: 'ecAction'; action: EC.Action }
  // ---- Drachenhort ----
  | { t: 'dhMode'; mode: DH.Mode } // host only, lobby only
  /** the result of a turn, from the browser that moved the stones */
  | { t: 'dhAction'; action: DH.Action }
  /** the stones on the move, from the browser that moves them: [index, x, y, z, quaternion] each, `d` = how restless the dragon is */
  | { t: 'dhPose'; p: number[]; d: number; seq: number }
  // ---- Zinnenwacht ----
  /** roll / move / place carry the state's seq */
  | { t: 'zwAction'; action: ZW.Action }
  /** lobby only: move into this house (0-3) */
  | { t: 'zwHouse'; house: number }
  // ---- Orakel ----
  /** trump / bid / play carry the view's seq */
  | { t: 'krFaction'; f: number }
  | { t: 'krPace'; brisk: boolean }
  /** the host picks the known island or shuffles a new one */
  | { t: 'krLands'; /** the seven islands instead of the one */ isles: boolean }
  | { t: 'krMode'; /** the last house standing wins instead of the splinters */ conquest: boolean }
  | { t: 'krAction'; action: KR.Action }
  | { t: 'dbAction'; action: DB.Action }
  | { t: 'wkAction'; action: WK.Action }
  /** lobby only: pick one of the six figures; a bot's is swapped */
  | { t: 'wkFigure'; f: number }
  /** the airship instead of the islands (looks only) */
  | { t: 'wkMap'; ship: boolean } // host only, lobby only
  /** current player only: the ghost hand the others see; hand cards are never named */
  | { t: 'dbPoint'; on: DbPoint | null; click?: boolean }
  | { t: 'orAction'; action: OR.Action }
  /** lobby only: pick a free sky sign */
  | { t: 'orSign'; sign: OrSign }
  /** my table is loaded and drawn (answer to being listed in `room.loading`) */
  | { t: 'ready' }
  | { t: 'leave' }
  | { t: 'ping' };

/** which city the table shows; the rules are the same on both */
/** the first one is the board a new room starts with */
export const SG_MAPS = ['vienna', 'classic'] as const;
export type SgMap = (typeof SG_MAPS)[number];

// ---------- server → client ----------
export type ServerMessage =
  /** sent once after create/join/rejoin succeeded; client stores id+secret in localStorage.
   *  `color` is a Mensch Color for Mensch rooms, an SG_COLORS hex string for Stadtgold rooms. */
  | { t: 'welcome'; room: RoomInfo; playerId: string; secret: string; color: Color | string }
  /** Mensch: full snapshot after every change; `events` describe what just happened (may be empty) */
  | { t: 'state'; room: RoomInfo; state: GameState; events: GameEvent[] }
  /** Stadtgold: full snapshot after every change. `game` is null in the lobby. */
  | {
      t: 'sgState';
      room: RoomInfo;
      seats: SgSeat[];
      settings: SG.Settings;
      map?: SgMap;
      game: SG.State | null;
      events: SG.GameEvent[];
    }
  /** Farbblitz: full snapshot for this player (own hand only) after every change. `game` is null in the lobby. */
  | { t: 'fbState'; room: RoomInfo; seats: FbSeat[]; mode: FB.FbMode; game: FB.View | null; events: FB.GameEvent[] }
  /** Hoppelstumpf: full snapshot after every change. `game` is null in the lobby. */
  | { t: 'hpState'; room: RoomInfo; seats: HpSeat[]; map?: HpMap; game: HP.View | null; events: HP.GameEvent[] }
  /** Crocodoc: full snapshot after every change. `game` is null in the lobby. */
  | { t: 'crState'; room: RoomInfo; seats: CrSeat[]; animal?: CrAnimal; game: CR.View | null; events: CR.GameEvent[] }
  /** Eichhörnchenalarm: full snapshot after every change. `game` is null in the lobby. */
  | { t: 'ecState'; room: RoomInfo; seats: EcSeat[]; game: EC.View | null; events: EC.GameEvent[] }
  /** Drachenhort: full snapshot after every change. `game` is null in the lobby. */
  | { t: 'dhState'; room: RoomInfo; seats: DhSeat[]; mode: DH.Mode; game: DH.View | null; events: DH.GameEvent[] }
  /** Drachenhort: the stones `playerId` is moving (not sent back to its sender) */
  | { t: 'dhPose'; playerId: string; p: number[]; d: number; seq: number }
  /** Zinnenwacht: full snapshot after every change. `game` is null in the lobby. */
  | { t: 'zwState'; room: RoomInfo; seats: ZwSeat[]; game: ZW.View | null; events: ZW.GameEvent[] }
  /** Seeschlacht: full snapshot for this captain (own fleet only) after every change. `game` is null in the lobby. */
  | { t: 'seState'; room: RoomInfo; seats: FbSeat[]; level: SE.BotLevel; game: SE.View | null; events: SE.GameEvent[] }
  /** Orakel: full snapshot for this player (own hand only) after every change. `game` is null in the lobby. */
  | { t: 'krState'; room: RoomInfo; seats: FbSeat[]; game: KR.View | null; /** the map of the next match */ lands: KR.Terrain[]; /** the next match is a conquest */ conquest: boolean }
  | { t: 'dbState'; room: RoomInfo; seats: FbSeat[]; game: DB.View | null }
  /** Wolkenkurbel: full snapshot for this player (own hand only). `game` is null in the lobby. */
  | { t: 'wkState'; room: RoomInfo; seats: FbSeat[]; game: WK.View | null; /** the map: the airship instead of the islands */ ship: boolean }
  | { t: 'orState'; room: RoomInfo; seats: OrSeat[]; game: OR.View | null; events: OR.GameEvent[] }
  /** Stadtgold: an action of yours was rejected by the rules engine */
  | { t: 'sgError'; code: SG.ErrorCode; message: string; seq: number }
  /** Stadtgold, private, only to the player whose roll is due: the values the next roll will show (game.seq when sent) */
  | { t: 'sgPreroll'; dice: [number, number]; seq: number }
  /** Stadtgold: relayed live pose of both dice in `playerId`'s hand (not sent back to its sender) */
  | { t: 'sgDicePose'; playerId: string; p: number[] }
  /** Mensch, private, only to the player whose roll it is: the value the next roll will show */
  | { t: 'preroll'; value: number; version: number }
  /** Mensch: relayed live pose of the die held by `color` (not sent back to its sender) */
  | { t: 'dicePose'; color: Color; p: number[] }
  | { t: 'dbPoint'; playerId: string; on: DbPoint | null; click: boolean }
  | { t: 'error'; code: ErrorCode; message: string }
  | { t: 'pong' };

export type ErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ALREADY_STARTED'
  | 'NOT_HOST'
  | 'NOT_YOUR_TURN'
  | 'ILLEGAL_MOVE'
  | 'TOKEN_TAKEN'
  | 'BAD_REQUEST';
