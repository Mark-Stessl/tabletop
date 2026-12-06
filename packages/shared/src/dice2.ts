// Two physical dice (Stadtgold). Same fairness model as the Mensch die (see mensch/types.ts,
// "physical dice"): the host pre-rolls both values when a roll becomes due and sends them privately
// to the roller; the roller's browser simulates the throw of both dice, rotates each die's pip mesh
// by a constant `faceOffset` so the resting top faces show the values, and sends the recording with
// the roll action. The host checks the recording ends on the pre-rolled values and attaches it to
// the broadcast `diceRolled` event, so everybody else replays the very same flight.

import { DIE_FACE_NORMALS, POSE_SIZE, THROW_FPS, THROW_MAX_SECONDS } from './mensch/types';

/** One die's part of a recorded throw. */
export interface DieTrack {
  /** poses, POSE_SIZE floats per frame (x, y, z, qx, qy, qz, qw), 4 decimals; the last frame is the die at rest */
  frames: number[];
  /** quaternion (x, y, z, w) applied to the pip mesh inside the body so the resting top face shows the value */
  faceOffset: [number, number, number, number];
}

/** A recorded throw of both Stadtgold dice; both tracks have the same number of frames. */
export interface DiceThrow2 {
  fps: number; // = THROW_FPS
  dice: [DieTrack, DieTrack];
}

/** Floats in a live hand pose of both dice ('sgDicePose'): two poses back to back. */
export const SG_DICE_POSE_SIZE = 2 * POSE_SIZE;

/**
 * The Stadtgold dice are thrown into a tray on the table in front of the player whose turn it is;
 * recorded / relayed poses must stay over the table: inside ±SG_DICE_BOUNDS on x and z (scene units,
 * table top y = 0, the table is about 47 wide, centred on the origin).
 */
export const SG_DICE_BOUNDS = 26;
const BOX_XZ = SG_DICE_BOUNDS;
const BOX_Y_MIN = -0.5;
const BOX_Y_MAX = 12;

/** Minimum gap between two accepted 'sgDicePose' messages of one connection. */
export const SG_DICE_POSE_MIN_INTERVAL_MS = 50;

function isFiniteArray(v: unknown): v is number[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'number' && Number.isFinite(x));
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function poseInBox(p: number[], o: number): boolean {
  return Math.abs(p[o]!) <= BOX_XZ && p[o + 1]! >= BOX_Y_MIN && p[o + 1]! <= BOX_Y_MAX && Math.abs(p[o + 2]!) <= BOX_XZ;
}

/** Rotates v by quaternion q = (x, y, z, w) (normalized first); null for a zero quaternion. */
function rotate(q: ArrayLike<number>, v: readonly [number, number, number]): [number, number, number] | null {
  const len = Math.hypot(q[0]!, q[1]!, q[2]!, q[3]!);
  if (!(len > 1e-6)) return null;
  const x = q[0]! / len;
  const y = q[1]! / len;
  const z = q[2]! / len;
  const w = q[3]! / len;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
}

const round4 = (n: number): number => Math.round(n * 10_000) / 10_000;

/** Is `p` a plausible live pose of both dice (SG_DICE_POSE_SIZE finite floats inside the dice box)? */
export function isDicePose2(p: unknown): p is number[] {
  return isFiniteArray(p) && p.length === SG_DICE_POSE_SIZE && poseInBox(p, 0) && poseInBox(p, POSE_SIZE);
}

/** Copy of a live pose rounded to 4 decimals. */
export function roundPose(p: number[]): number[] {
  return p.map(round4);
}

/** Does the last frame of `frames`, with the pip mesh rotated by `faceOffset`, show `value` on top? */
function endsOn(frames: number[], faceOffset: number[], value: number): boolean {
  const normal = DIE_FACE_NORMALS[value];
  if (!normal) return false;
  const local = rotate(faceOffset, normal);
  const world = local && rotate(frames.slice(frames.length - 4), local);
  return !!world && world[1] > 0.9;
}

/**
 * Returns a cleaned copy of a recorded two-dice throw, or null when it is malformed, leaves the dice
 * area, or does not end with `values[0]` on top of die 0 and `values[1]` on top of die 1.
 */
export function validateThrow2(raw: unknown, values: readonly [number, number]): DiceThrow2 | null {
  if (!isObject(raw) || raw.fps !== THROW_FPS || !Array.isArray(raw.dice) || raw.dice.length !== 2) return null;
  const out: DieTrack[] = [];
  let count = -1;
  for (let i = 0; i < 2; i++) {
    const d: unknown = raw.dice[i];
    if (!isObject(d)) return null;
    const { frames, faceOffset } = d;
    if (!isFiniteArray(frames) || !isFiniteArray(faceOffset) || faceOffset.length !== 4) return null;
    if (frames.length === 0 || frames.length % POSE_SIZE !== 0) return null;
    const n = frames.length / POSE_SIZE;
    if (n > THROW_FPS * THROW_MAX_SECONDS) return null;
    if (count >= 0 && n !== count) return null;
    count = n;
    for (let o = 0; o < frames.length; o += POSE_SIZE) if (!poseInBox(frames, o)) return null;
    if (!endsOn(frames, faceOffset, values[i]!)) return null;
    out.push({
      frames: frames.map(round4),
      faceOffset: [round4(faceOffset[0]!), round4(faceOffset[1]!), round4(faceOffset[2]!), round4(faceOffset[3]!)],
    });
  }
  return { fps: THROW_FPS, dice: [out[0]!, out[1]!] };
}
