// Seeschlacht's battle music "Tiefenwache" (a recording), looped under the game by startTrack, which fades it
// in and out through the sound master.

import { startTrack } from '../track';
import musicUrl from './music.mp3?url';

/** start the loop; returns the stop function (it fades out by itself) */
export function startSeaMusic(gain = 0.31, fadeIn = 6): () => void {
  return startTrack(musicUrl, gain, fadeIn);
}
