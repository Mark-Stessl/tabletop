// The landing backdrop before (or instead of) the 3D board: a drawn board on the wooden table that
// drifts slowly, under the same blur as the real one. The 3D board is mounted only once the browser
// is idle, so the page answers right away instead of stalling while three.js starts up; on weak
// devices, with data saver or reduced motion it is never mounted and the drawing stays.

import { useEffect, useState } from 'react';

/** true once the page is idle (plus a short pause); stays false on devices that should skip 3D */
export function useIdleMount(delay = 600): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const lite = window.matchMedia('(prefers-reduced-motion: reduce)').matches || nav.connection?.saveData === true || (nav.deviceMemory ?? 8) <= 2;
    if (lite) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = () => {
      timer = setTimeout(() => setOn(true), delay);
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(go, { timeout: 2500 });
      return () => {
        window.cancelIdleCallback(id);
        clearTimeout(timer);
      };
    }
    timer = setTimeout(go, 300);
    return () => clearTimeout(timer);
  }, [delay]);
  return on;
}

const N = 11;
const CELL = 80;
const PAD = 40;
const at = (i: number) => PAD + CELL / 2 + i * CELL;

/** the track of a cross-shaped race board on an 11 x 11 grid */
const TRACK: [number, number][] = [];
for (let r = 0; r < N; r++)
  for (let c = 0; c < N; c++) {
    const arm = (c >= 4 && c <= 6) || (r >= 4 && r <= 6);
    const inner = c >= 4 && c <= 6 && r >= 4 && r <= 6;
    const lane = (c === 5 && r > 0 && r < N - 1) || (r === 5 && c > 0 && c < N - 1);
    if (arm && !inner && !lane) TRACK.push([c, r]);
  }

const HOMES: { color: string; cells: [number, number][]; lane: [number, number][] }[] = [
  { color: '#d84a3c', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], lane: [[1, 5], [2, 5], [3, 5], [4, 5]] },
  { color: '#e8b43a', cells: [[9, 0], [10, 0], [9, 1], [10, 1]], lane: [[5, 1], [5, 2], [5, 3], [5, 4]] },
  { color: '#4c9a5c', cells: [[9, 9], [10, 9], [9, 10], [10, 10]], lane: [[9, 5], [8, 5], [7, 5], [6, 5]] },
  { color: '#3f6fc4', cells: [[0, 9], [1, 9], [0, 10], [1, 10]], lane: [[5, 9], [5, 8], [5, 7], [5, 6]] },
];

const PAWNS: { color: string; c: number; r: number }[] = [
  { color: '#d84a3c', c: 4, r: 2 },
  { color: '#e8b43a', c: 8, r: 4 },
  { color: '#3f6fc4', c: 6, r: 9 },
  { color: '#4c9a5c', c: 0, r: 6 },
  { color: '#3f6fc4', c: 1, r: 9 },
  { color: '#d84a3c', c: 1, r: 1 },
];

export function BackdropBoard() {
  const size = PAD * 2 + CELL * N;
  return (
    <div className="bd-board" aria-hidden>
      <svg viewBox={`0 0 ${size} ${size}`} className="bd-board__svg">
        <defs>
          <radialGradient id="bd-pawn" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#fff" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.35" />
          </radialGradient>
        </defs>
        <rect x="8" y="14" width={size - 16} height={size - 16} rx="34" fill="#000" opacity="0.35" />
        <rect x="0" y="0" width={size} height={size} rx="34" fill="#ecd9b2" />
        <rect x="12" y="12" width={size - 24} height={size - 24} rx="26" fill="none" stroke="#b9925c" strokeWidth="4" />
        {TRACK.map(([c, r]) => (
          <circle key={`${c}:${r}`} cx={at(c)} cy={at(r)} r={CELL * 0.33} fill="#f8eedb" stroke="#8a6a44" strokeWidth="3" />
        ))}
        {HOMES.map((h) => (
          <g key={h.color}>
            {[...h.cells, ...h.lane].map(([c, r]) => (
              <circle key={`${c}:${r}`} cx={at(c)} cy={at(r)} r={CELL * 0.33} fill={h.color} stroke="#5b3f22" strokeWidth="3" opacity="0.92" />
            ))}
          </g>
        ))}
        {PAWNS.map((p, i) => (
          <g key={i}>
            <ellipse cx={at(p.c) + 6} cy={at(p.r) + 10} rx={CELL * 0.3} ry={CELL * 0.2} fill="#000" opacity="0.3" />
            <circle cx={at(p.c)} cy={at(p.r)} r={CELL * 0.27} fill={p.color} />
            <circle cx={at(p.c)} cy={at(p.r)} r={CELL * 0.27} fill="url(#bd-pawn)" />
          </g>
        ))}
      </svg>
    </div>
  );
}
