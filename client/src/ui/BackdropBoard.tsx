// The landing backdrop before (or instead of) the 3D board: a drawn board on the wooden table that
// drifts slowly, under the same blur as the real one. The 3D board is mounted only once the browser
// is idle, so the page answers right away instead of stalling while three.js starts up; on weak
// devices, with data saver or reduced motion it is never mounted and the drawing stays.

import { useEffect, useState } from 'react';
import { LOW_POWER } from '../scene/quality';
import { BoxLid } from './BoxLid';

/** true once the page is idle (plus a short pause); stays false on devices that should skip 3D */
export function useIdleMount(delay = 600): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    // phones and weak devices keep the drawn board: behind the blurred panels a live 3D board only costs battery
    const lite = LOW_POWER || window.matchMedia('(prefers-reduced-motion: reduce)').matches || nav.connection?.saveData === true || (nav.deviceMemory ?? 8) <= 2;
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

const SIZE = PAD * 2 + CELL * N;
const MID = SIZE / 2;
const ring = (n: number, r: number, start = 0) => Array.from({ length: n }, (_, i) => [MID + Math.cos(start + (i / n) * Math.PI * 2) * r, MID + Math.sin(start + (i / n) * Math.PI * 2) * r] as const);

/** the drawn stand-in for each game's 3D backdrop, under the same blur */
export function BackdropBoard({ kind = 'mensch', animal = 'croco' }: { kind?: string; animal?: string }) {
  // phones: the still lid of the game's box instead of a drawn board waiting for a 3D one
  if (LOW_POWER) return <BoxLid kind={kind} />;
  return (
    <div className="bd-board absolute inset-0 overflow-hidden [background:radial-gradient(90%_70%_at_60%_45%,_#8a6038_0%,_#6b4a2e_45%,_#3a2616_100%)] [perspective:1400px] [transition:opacity_1.2s_var(--ease-out),_background_0.6s_ease] data-[kind=stadtgold]:[background:radial-gradient(90%_70%_at_60%_45%,_#5d6b4a_0%,_#3e4a33_45%,_#20261a_100%)] data-[kind=farbblitz]:[background:radial-gradient(90%_70%_at_60%_45%,_#4a3328_0%,_#2e1f18_50%,_#140d0a_100%)] data-[kind=hoppel]:[background:radial-gradient(90%_70%_at_60%_45%,_#7fae6a_0%,_#4f7d45_50%,_#24401f_100%)] data-[kind=crocodoc]:[background:radial-gradient(90%_70%_at_60%_45%,_#1b88b5_0%,_#0b5a86_50%,_#04243f_100%)] data-[kind=zinnenwacht]:[background:radial-gradient(90%_70%_at_60%_45%,_#4a4f55_0%,_#2b2f33_50%,_#0f1113_100%)] data-[kind=eichhoernchen]:[background:radial-gradient(90%_70%_at_60%_45%,_#2f6b4c_0%,_#14382d_50%,_#07140f_100%)] data-[kind=orakel]:[background:radial-gradient(90%_70%_at_60%_45%,_#26305e_0%,_#141a3a_50%,_#070a1a_100%)]" data-kind={kind} aria-hidden>
      <svg key={kind === 'crocodoc' ? `${kind}-${animal}` : kind} viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute top-[50%] left-[60%] w-[min(120vh,_100vw)] [aspect-ratio:1] [translate:-50%_-50%] [transform:rotateX(52deg)_rotateZ(-24deg)] [animation:bd-in_0.6s_var(--ease-out)_both,_bd-drift_40s_ease-in-out_0.6s_infinite_alternate] max-[760px]:left-[50%] max-[760px]:top-[62%] max-[760px]:w-[150vw] motion-reduce:[animation:none]">
        {kind === 'stadtgold' ? <CityBoard /> : kind === 'farbblitz' ? <CardTable /> : kind === 'hoppel' ? <Stump /> : kind === 'orakel' ? <StarTable /> : kind === 'crocodoc' ? <CrocTable animal={animal} /> : kind === 'zinnenwacht' ? <CastleTable /> : kind === 'eichhoernchen' ? <OakTable /> : kind === 'seeschlacht' ? <SeaTable /> : <RaceBoard />}
      </svg>
    </div>
  );
}

/** Stadtgold: a square board, coloured street strips round the edge, a green park with houses in the middle */
function CityBoard() {
  const cols = ['#8a5a3c', '#7fb3d9', '#c9579a', '#e58a3a', '#d84a3c', '#e8c23a', '#4c9a5c', '#3f5fb4'];
  const side = 9;
  const cell = (SIZE - 80) / (side + 2 * 1.4);
  const corner = cell * 1.4;
  const strips: { x: number; y: number; w: number; h: number; c: string }[] = [];
  for (let s = 0; s < 4; s++)
    for (let i = 0; i < side; i++) {
      const c = cols[(s * 2 + Math.floor(i / 4.5)) % cols.length]!;
      const o = 40 + corner + i * cell;
      if (s === 0) strips.push({ x: o, y: 40 + corner - 22, w: cell - 4, h: 20, c });
      if (s === 1) strips.push({ x: SIZE - 40 - corner + 2, y: o, w: 20, h: cell - 4, c });
      if (s === 2) strips.push({ x: o, y: SIZE - 40 - corner + 2, w: cell - 4, h: 20, c });
      if (s === 3) strips.push({ x: 40 + corner - 22, y: o, w: 20, h: cell - 4, c });
    }
  return (
    <>
      <rect x="8" y="16" width={SIZE - 16} height={SIZE - 16} rx="20" fill="#000" opacity="0.35" />
      <rect x="0" y="0" width={SIZE} height={SIZE} rx="20" fill="#e9e2cc" />
      <rect x={40 + corner} y={40 + corner} width={SIZE - 80 - corner * 2} height={SIZE - 80 - corner * 2} fill="#5e9c5a" />
      {strips.map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} fill={s.c} />
      ))}
      {ring(10, 170, 0.3).map(([x, y], i) => (
        <rect key={i} x={x - 26} y={y - 26} width="52" height="52" rx="6" fill={i % 3 ? '#f0e6cf' : '#d9b77a'} stroke="#6b5338" strokeWidth="3" />
      ))}
      <circle cx={MID} cy={MID} r="70" fill="#e8b43a" stroke="#8a6420" strokeWidth="6" />
    </>
  );
}

/** Farbblitz: a round green felt table with a wooden rim, the two piles and fans of cards at the seats */
function CardTable() {
  const seats = ['#e0413a', '#f2b51d', '#2f9e5b', '#2f6fd6'];
  return (
    <>
      <circle cx={MID + 10} cy={MID + 18} r="440" fill="#000" opacity="0.35" />
      <circle cx={MID} cy={MID} r="440" fill="#6b4126" />
      <circle cx={MID} cy={MID} r="400" fill="#2f7a4a" />
      <circle cx={MID} cy={MID} r="300" fill="none" stroke="#3f9160" strokeWidth="10" strokeDasharray="40 30" />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={MID - 150 + i * 2} y={MID - 90 - i * 3} width="110" height="160" rx="12" fill="#232042" stroke="#fbf8f2" strokeWidth="8" />
      ))}
      <rect x={MID + 30} y={MID - 80} width="110" height="160" rx="12" fill="#e0413a" stroke="#fbf8f2" strokeWidth="8" transform={`rotate(12 ${MID + 85} ${MID})`} />
      {ring(4, 330, Math.PI / 2).map(([x, y], k) => (
        <g key={k} transform={`translate(${x} ${y}) rotate(${(k * 90 + 180) % 360})`}>
          {[-2, -1, 0, 1, 2].map((j) => (
            <rect key={j} x="-30" y="-46" width="60" height="88" rx="8" fill={j === 0 ? seats[k] : '#232042'} stroke="#fbf8f2" strokeWidth="5" transform={`rotate(${j * 12}) translate(0 -14)`} />
          ))}
        </g>
      ))}
    </>
  );
}

/** Hoppelstumpf: a tree stump with year rings, a spiral path of coloured stones and the rabbits */
function Stump() {
  const path = Array.from({ length: 30 }, (_, i) => {
    const a = i * 0.55;
    const r = 380 - i * 10.5;
    return [MID + Math.cos(a) * r, MID + Math.sin(a) * r] as const;
  });
  const cols = ['#4f86c6', '#e0574a', '#e8b43a', '#5fae6b'];
  return (
    <>
      <circle cx={MID + 12} cy={MID + 20} r="440" fill="#000" opacity="0.3" />
      <circle cx={MID} cy={MID} r="440" fill="#6b4a2c" />
      {[400, 330, 260, 190, 120].map((r, i) => (
        <circle key={r} cx={MID} cy={MID} r={r} fill={i % 2 ? '#c99a62' : '#d8ae74'} />
      ))}
      {path.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="24" fill={i % 6 === 5 ? '#e8b43a' : '#f4ead6'} stroke="#7a5532" strokeWidth="4" />
      ))}
      {[3, 9, 15, 21].map((i, k) => (
        <g key={k}>
          <ellipse cx={path[i]![0] - 10} cy={path[i]![1] - 34} rx="8" ry="22" fill={cols[k]} />
          <ellipse cx={path[i]![0] + 10} cy={path[i]![1] - 34} rx="8" ry="22" fill={cols[k]} />
          <circle cx={path[i]![0]} cy={path[i]![1]} r="24" fill={cols[k]} />
        </g>
      ))}
      <circle cx={MID} cy={MID} r="46" fill="#e8b43a" stroke="#8a6420" strokeWidth="6" />
    </>
  );
}

/** Seeschlacht: a radar screen of dark green glass with the grid, rings and a few blips */
function SeaTable() {
  const lines = Array.from({ length: 11 }, (_, i) => 80 + i * 24);
  return (
    <>
      <rect x={60} y={60} width={SIZE - 120} height={SIZE - 120} rx={14} fill="#071a33" stroke="#3f9bff" strokeWidth={5} />
      {lines.map((p) => (
        <g key={p} stroke="#46b8ff" strokeOpacity={0.28} strokeWidth={1.4}>
          <line x1={80} x2={SIZE - 80} y1={p} y2={p} />
          <line y1={80} y2={SIZE - 80} x1={p} x2={p} />
        </g>
      ))}
      {[40, 80, 120].map((r) => (
        <circle key={r} cx={MID} cy={MID} r={r} fill="none" stroke="#46b8ff" strokeOpacity={0.4} strokeWidth={1.6} />
      ))}
      <path d={`M${MID} ${MID} L${MID + 130} ${MID - 70} A148 148 0 0 0 ${MID + 90} ${MID - 118} Z`} fill="#46b8ff" fillOpacity={0.22} />
      {[[-60, 30], [48, -44], [20, 78]].map(([x, y]) => (
        <rect key={`${x}${y}`} x={MID + x! - 6} y={MID + y! - 6} width={12} height={12} fill="#8fd3ff" />
      ))}
    </>
  );
}

/** Zinnenwacht: the stone ring road around the castle, four coloured courts */
function CastleTable() {
  const courts = ['#d23d39', '#297ccc', '#df9a15', '#168663'];
  return (
    <>
      <rect x={MID - 430} y={MID - 330} width={860} height={660} rx={30} fill="#000" opacity="0.35" transform="translate(10 18)" />
      <rect x={MID - 430} y={MID - 330} width={860} height={660} rx={30} fill="#3a2616" />
      <rect x={MID - 400} y={MID - 300} width={800} height={600} rx={20} fill="#2f4a2c" />
      <path d={`M${MID - 330} ${MID + 200}H${MID + 330}M${MID - 330} ${MID}H${MID + 330}M${MID - 330} ${MID - 140}H${MID + 330}M${MID - 200} ${MID + 200}V${MID - 240}M${MID + 200} ${MID + 200}V${MID - 240}`} stroke="#8a8f94" strokeWidth="24" strokeLinecap="round" fill="none" />
      <rect x={MID - 70} y={MID - 290} width={140} height={110} rx={8} fill="#6c747c" stroke="#2a2e32" strokeWidth="8" />
      <path d={`M${MID - 70} ${MID - 290}v-24h24v24h24v-24h24v24h24v-24h24v24`} fill="none" stroke="#6c747c" strokeWidth="12" />
      <circle cx={MID} cy={MID - 240} r="20" fill="#ffbe37" />
      {courts.map((c, i) => (
        <circle key={c} cx={MID - 300 + i * 200} cy={MID + 250} r="46" fill={c} stroke="#f3c465" strokeWidth="7" />
      ))}
    </>
  );
}

/** Eichhörnchenalarm: the oak seen from above, its branches in three colours on a forest floor, squirrels around */
function OakTable() {
  const rods = [['#d6453a', 0.2], ['#2b86d4', 1.4], ['#e08a2e', 2.5], ['#d6453a', 3.7], ['#2b86d4', 4.6], ['#e08a2e', 5.7]] as const;
  const fur = ['#ee8537', '#60b6ce', '#bb8bdc', '#91ba48', '#ee6770', '#e8b144'];
  return (
    <>
      <circle cx={MID + 10} cy={MID + 18} r="430" fill="#000" opacity="0.35" />
      <circle cx={MID} cy={MID} r="430" fill="#3d2410" />
      <circle cx={MID} cy={MID} r="400" fill="#1d5a43" />
      <circle cx={MID} cy={MID} r="330" fill="#14382d" />
      <circle cx={MID} cy={MID} r="330" fill="none" stroke="#c9985a" strokeWidth="4" opacity="0.55" />
      {rods.map(([c, a], i) => (
        <line key={i} x1={MID} y1={MID} x2={MID + Math.cos(a) * 290} y2={MID + Math.sin(a) * 290} stroke={c} strokeWidth="22" strokeLinecap="round" opacity="0.9" />
      ))}
      <circle cx={MID} cy={MID} r="92" fill="#5a3216" />
      <circle cx={MID} cy={MID} r="62" fill="none" stroke="#3d2010" strokeWidth="6" />
      <circle cx={MID} cy={MID} r="30" fill="none" stroke="#3d2010" strokeWidth="5" />
      {ring(6, 372, 0.5).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="34" fill={fur[i]} stroke="#492619" strokeWidth="5" />
      ))}
    </>
  );
}

/** Schnappalarm: the round cabin table seen from above on a blue mat, Lumo (or the bear, Kora or Glimm) with an open mouth */
function CrocTable({ animal }: { animal: string }) {
  const low = Array.from({ length: 11 }, (_, i) => {
    const a = Math.PI * (0.1 + (i / 10) * 0.8);
    return [MID + Math.cos(a) * 128, MID + 60 + Math.sin(a) * 104, 1 - Math.abs(i - 5) / 12] as const;
  });
  const up = Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI * (0.16 + (i / 8) * 0.68);
    return [MID + Math.cos(a) * 156, MID - 60 + Math.sin(a) * 128] as const;
  });
  return (
    <>
      <circle cx={MID + 10} cy={MID + 18} r="430" fill="#000" opacity="0.35" />
      <circle cx={MID} cy={MID} r="430" fill="#6b4020" />
      <circle cx={MID} cy={MID} r="400" fill="#8c5a30" />
      <circle cx={MID} cy={MID} r="340" fill={animal === 'dragon' ? '#341842' : '#116693'} />
      <circle cx={MID} cy={MID} r="340" fill="none" stroke="#6bdaf6" strokeWidth="4" opacity="0.6" />
      <circle cx={MID} cy={MID} r="300" fill="none" stroke="#95edff" strokeWidth="2" strokeDasharray="4 16" opacity="0.5" />
      {animal !== 'bear' && (
        <>
      <ellipse cx={MID} cy={MID + 40} rx="158" ry="140" fill="#b80616" stroke="#6e0a12" strokeWidth="8" />
      <ellipse cx={MID} cy={MID + 62} rx="96" ry="64" fill="#db1427" />
      {low.map(([x, y, k], i) => (
        <ellipse key={i} cx={x} cy={y} rx={13 + 6 * k} ry={17 + 8 * k} fill="#f3f1e9" stroke="#9a948a" strokeWidth="3" />
      ))}
        </>
      )}
      {animal === 'bear' ? (
        <>
      {[-1, 1].map((k) => (
        <g key={k}>
          <circle cx={MID + k * 124} cy={MID - 196} r="58" fill="#b65a28" stroke="#48201a" strokeWidth="7" />
          <circle cx={MID + k * 124} cy={MID - 190} r="42" fill="#48201a" />
          <circle cx={MID + k * 124} cy={MID - 188} r="34" fill="#e38655" />
        </g>
      ))}
      <ellipse cx={MID} cy={MID - 78} rx="176" ry="150" fill="#b65a28" stroke="#48201a" strokeWidth="8" />
      <ellipse cx={MID} cy={MID - 118} rx="120" ry="90" fill="#c96d36" opacity="0.6" />
      {[-1, 1].map((k) => (
        <g key={k}>
          <path d={`M${MID + k * 98} ${MID - 168} Q${MID + k * 62} ${MID - 186} ${MID + k * 30} ${MID - 164}`} stroke="#48201a" strokeWidth="9" strokeLinecap="round" fill="none" />
          <ellipse cx={MID + k * 62} cy={MID - 128} rx="28" ry="32" fill="#f3f1e9" />
          <ellipse cx={MID + k * 58} cy={MID - 126} rx="19" ry="24" fill="#884323" />
          <ellipse cx={MID + k * 57} cy={MID - 125} rx="14" ry="18" fill="#140e12" />
          <circle cx={MID + k * 52} cy={MID - 135} r="5" fill="#fff" />
        </g>
      ))}
      <ellipse cx={MID} cy={MID - 52} rx="106" ry="66" fill="#f5b86b" stroke="#b9803f" strokeWidth="4" />
      <path d={`M${MID - 36} ${MID - 92} Q${MID} ${MID - 108} ${MID + 36} ${MID - 92} Q${MID + 30} ${MID - 66} ${MID} ${MID - 60} Q${MID - 30} ${MID - 66} ${MID - 36} ${MID - 92}Z`} fill="#281a1c" />
      <path d={`M${MID} ${MID - 60} V${MID - 36} M${MID - 52} ${MID - 22} Q${MID - 26} ${MID - 4} ${MID} ${MID - 36} Q${MID + 26} ${MID - 4} ${MID + 52} ${MID - 22}`} stroke="#48201a" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      ) : animal === 'dragon' ? (
        <>
      {[-1, 1].map((k) => (
        <g key={k}>
          <path d={`M${MID + k * 140} ${MID - 120}l${k * 130} -90l${-k * 20} 80l${k * 40} 50l${-k * 60} 10l${k * 10} 55l${-k * 110} -30Z`} fill="#ff7a2f" />
          <path d={`M${MID + k * 80} ${MID - 190}q${k * 90} -20 ${k * 80} -110q${-k * 90} 20 ${-k * 130} 90Z`} fill="#f7b733" />
        </g>
      ))}
      <ellipse cx={MID} cy={MID - 78} rx="180" ry="150" fill="#6b34b8" stroke="#3d1c72" strokeWidth="8" />
      <path d={`M${MID} ${MID - 208}l30 38l-30 38l-30 -38Z`} fill="#3ee0a0" stroke="#f7b733" strokeWidth="9" strokeLinejoin="round" />
      {[-1, 1].map((k) => (
        <g key={k}>
          <circle cx={MID + k * 70} cy={MID - 112} r="40" fill="#fff" />
          <circle cx={MID + k * 68} cy={MID - 109} r="28" fill="#ffc02e" />
          <ellipse cx={MID + k * 68} cy={MID - 108} rx="10" ry="25" fill="#150a24" />
          <circle cx={MID + k * 68 - 9} cy={MID - 120} r="8" fill="#fff" />
          <circle cx={MID + k * 26} cy={MID - 36} r="10" fill="#150a24" />
        </g>
      ))}
      {up.map(([x, y], i) => (
        <path key={i} d={`M${x - 11} ${y - 6}L${x} ${y + 24}L${x + 11} ${y - 6}Z`} fill="#fffbed" stroke="#9a948a" strokeWidth="3" strokeLinejoin="round" />
      ))}
        </>
      ) : animal === 'lion' ? (
        <>
      {[-1, 1].map((k) => (
        <path key={k} d={`M${MID + k * 150} ${MID - 150}l${k * 80} -50M${MID + k * 165} ${MID - 80}l${k * 95} 0M${MID + k * 150} ${MID - 20}l${k * 80} 55`} stroke="#ff4961" strokeWidth="34" strokeLinecap="round" fill="none" />
      ))}
      <path d={`M${MID - 60} ${MID - 215}l20 -70l40 50l40 -50l20 70Z`} fill="#c22852" />
      <ellipse cx={MID} cy={MID - 78} rx="180" ry="150" fill="#ff816f" stroke="#a02044" strokeWidth="8" />
      {[-1, 1].map((k) => (
        <g key={k}>
          <circle cx={MID + k * 70} cy={MID - 122} r="40" fill="#fff" />
          <circle cx={MID + k * 68} cy={MID - 119} r="28" fill="#38e2ce" />
          <circle cx={MID + k * 68} cy={MID - 117} r="22" fill="#0b1431" />
          <circle cx={MID + k * 68 - 9} cy={MID - 128} r="8" fill="#fff" />
        </g>
      ))}
      {up.map(([x, y], i) => (
        <path key={i} d={`M${x - 11} ${y - 6}L${x} ${y + 24}L${x + 11} ${y - 6}Z`} fill="#fffbed" stroke="#9a948a" strokeWidth="3" strokeLinejoin="round" />
      ))}
        </>
      ) : (
        <>
      {[-1, 1].map((k) => (
        <path key={k} d={`M${MID + k * 150} ${MID - 140}l${k * 110} -70l${-k * 30} 90l${k * 50} 60l${-k * 110} 20Z`} fill="#38e2ce" />
      ))}
      <ellipse cx={MID} cy={MID - 78} rx="180" ry="150" fill="#154590" stroke="#0a2a5e" strokeWidth="8" />
      <path d={`M${MID} ${MID - 224}q0 -90 90 -66`} stroke="#007fa0" strokeWidth="16" strokeLinecap="round" fill="none" />
      <circle cx={MID + 104} cy={MID - 272} r="62" fill="#ffdb70" opacity="0.25" />
      <circle cx={MID + 104} cy={MID - 272} r="30" fill="#ffdb70" />
      <circle cx={MID + 95} cy={MID - 282} r="8" fill="#fff" />
      {[-1, 1].map((k) => (
        <g key={k}>
          <circle cx={MID + k * 70} cy={MID - 122} r="40" fill="#fff" />
          <circle cx={MID + k * 68} cy={MID - 119} r="28" fill="#38e2ce" />
          <circle cx={MID + k * 68} cy={MID - 117} r="22" fill="#0b1431" />
          <circle cx={MID + k * 68 - 9} cy={MID - 128} r="8" fill="#fff" />
        </g>
      ))}
      {up.map(([x, y], i) => (
        <path key={i} d={`M${x - 11} ${y - 6}L${x} ${y + 24}L${x + 11} ${y - 6}Z`} fill="#fffbed" stroke="#9a948a" strokeWidth="3" strokeLinejoin="round" />
      ))}
        </>
      )}
    </>
  );
}

/** Orakel: a round slate table with a gold ring, candles round it and the deck in the middle */
function StarTable() {
  return (
    <>
      <circle cx={MID + 10} cy={MID + 18} r="420" fill="#000" opacity="0.4" />
      <circle cx={MID} cy={MID} r="420" fill="#2a2f45" />
      <circle cx={MID} cy={MID} r="380" fill="#363c58" />
      <circle cx={MID} cy={MID} r="330" fill="none" stroke="#d8b46a" strokeWidth="5" />
      <circle cx={MID} cy={MID} r="300" fill="none" stroke="#d8b46a" strokeWidth="2" strokeDasharray="6 14" />
      <path d={`M${MID} ${MID - 220}L${MID + 60} ${MID - 60}L${MID + 220} ${MID}L${MID + 60} ${MID + 60}L${MID} ${MID + 220}L${MID - 60} ${MID + 60}L${MID - 220} ${MID}L${MID - 60} ${MID - 60}Z`} fill="none" stroke="#d8b46a" strokeWidth="3" opacity="0.7" />
      {ring(12, 400).map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="60" fill="#ffb757" opacity="0.18" />
          <circle cx={x} cy={y} r="18" fill="#f3e6c8" />
          <circle cx={x} cy={y} r="8" fill="#ffd27a" />
        </g>
      ))}
      <rect x={MID - 50} y={MID - 70} width="100" height="140" rx="10" fill="#1b2b5e" stroke="#d6b169" strokeWidth="6" />
    </>
  );
}

/** Mensch ärgere dich nicht: the cross-shaped race board */
function RaceBoard() {
  const size = SIZE;
  return (
    <>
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
    </>
  );
}
