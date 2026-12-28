// Flutwacht's fields: brass portholes with bright water, a picture and a word. One sheet holds every kind;
// the 3D board (Portholes.tsx) and the flat board (seaChart.ts) both take their pictures from it.

import * as T from 'three';
import { actionAt, boardColors, type ActionKind, type BoardSize, type Color } from '@tabletop/shared';
import { BUOY_ICONS } from './buoyArt';
import { harborPoint } from './layout';

type Kind = 'plain' | 'safe' | ActionKind | `${'start' | 'goal' | 'home'}:${Color}`;
export interface Porthole {
  kind: Kind;
  x: number;
  z: number;
  r: number;
  /** a start field wears a raised ring in its colour: how wide the ring is and its hue */
  ring?: { width: number; hue: string };
}

const HUE: Record<Color, string> = { red: '#ff3d3a', blue: '#2b7bff', orange: '#ff8a24', green: '#2bd06f', yellow: '#ffd61f', purple: '#b65aff' };
/** light and deep tone, and the word below the icon */
const ACTION: Record<ActionKind, [string, string, string]> = {
  wind: ['#6fe0ff', '#1593e6', '+3'],
  current: ['#5cf0c4', '#0a9f80', '+10'],
  gull: ['#c3a0ff', '#7a3fe6', '2×'],
  cannon: ['#ff8a78', '#e02f2f', 'FEUER'],
  ring: ['#ffc06a', '#f07a10', 'SCHUTZ'],
  tug: ['#ffe680', '#e2a106', 'RAUS'],
};
const TAU = Math.PI * 2;
const mix = (a: string, b: string, u: number) => '#' + new T.Color(a).lerp(new T.Color(b), u).getHexString();

/** every field of a board, with its place and size */
export function portholes(board: BoardSize, actions: boolean): Porthole[] {
  // fields and rings just touch each other on the way round
  const k = board === 6 ? 0.8 : 1;
  const out: Porthole[] = [];
  boardColors(board).forEach((color, seat) => {
    for (let i = 0; i < 10; i++) {
      const [x, z] = harborPoint(color, i, 0, board);
      const action = actions ? actionAt(seat * 10 + i) : null;
      const kind: Kind = i === 0 ? `start:${color}` : (action ?? (board === 6 && i === 4 ? 'safe' : 'plain'));
      out.push({ kind, x, z, r: (action ? 0.33 : 0.312) * k, ring: i ? undefined : { width: board === 6 ? 0.03 : 0.044, hue: HUE[color] } });
    }
    for (let i = 0; i < 4; i++) {
      const [x, z] = harborPoint(color, board * 10 + i, 0, board);
      out.push({ kind: `goal:${color}`, x, z, r: 0.285 });
      const [u, v] = harborPoint(color, -1, i, board);
      out.push({ kind: `home:${color}`, x: u, z: v, r: 0.32 });
    }
  });
  return out;
}

const KINDS: Kind[] = [
  'plain',
  'safe',
  ...(Object.keys(ACTION) as ActionKind[]),
  ...(Object.keys(HUE) as Color[]).flatMap((c): Kind[] => [`start:${c}`, `goal:${c}`, `home:${c}`]),
];
const CELL = 320;
const GRID = 6;
/** the picture fills its cell but for a brass margin, so neighbours never bleed in from afar */
const FILL = 0.94;

/** where a kind lies on the sheet: middle and radius, 0..1 from the top left */
export function cellOf(kind: Kind) {
  const i = KINDS.indexOf(kind);
  return { u: ((i % GRID) + 0.5) / GRID, v: (Math.floor(i / GRID) + 0.5) / GRID, r: (FILL * 0.5) / GRID };
}

let sheet: HTMLCanvasElement | null = null;
export function portholeSheet(): HTMLCanvasElement {
  if (sheet) return sheet;
  sheet = document.createElement('canvas');
  sheet.width = sheet.height = CELL * GRID;
  const c = sheet.getContext('2d')!;
  c.fillStyle = '#b97a2c';
  c.fillRect(0, 0, sheet.width, sheet.height);
  for (const kind of KINDS) {
    const { u, v, r } = cellOf(kind);
    c.save();
    c.translate(u * sheet.width, v * sheet.height);
    c.scale(r * sheet.width, r * sheet.width);
    draw(c, kind);
    c.restore();
  }
  return sheet;
}

/** one porthole, radius 1 round the origin */
function draw(c: CanvasRenderingContext2D, kind: Kind) {
  const action = kind in ACTION ? (kind as ActionKind) : null;
  const [role, color] = kind.split(':') as [string, Color | undefined];
  const hue = color && HUE[color];
  const [hi, lo] = action ? ACTION[action] : hue ? [mix(hue, '#ffffff', 0.38), mix(hue, '#000000', 0.06)] : ['#a5fff0', '#12b9cc'];
  const R = 0.74;
  const disc = (r: number, fill: string | CanvasGradient) => {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fillStyle = fill;
    c.fill();
  };
  const down = (a: string, b: string) => {
    const g = c.createLinearGradient(0, -1, 0, 1);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  };
  // the brass ring with its rivets; a start field wears its colour instead, with a white line inside
  if (role === 'start') {
    disc(1, down(mix(hue!, '#ffffff', 0.3), mix(hue!, '#000000', 0.3)));
    disc(0.955, hue!);
    disc(0.81, '#fffaf0');
    disc(0.765, mix(hue!, '#000000', 0.45));
  } else {
    disc(1, down('#ffdc86', '#a3631b'));
    disc(0.955, down('#d9973a', '#f3c063'));
    disc(0.79, '#7a4512');
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    c.save();
    c.translate(0.87 * Math.cos(a), 0.87 * Math.sin(a));
    disc(0.05, '#7c4a16');
    c.translate(-0.008, -0.012);
    disc(0.038, '#ffe7a6');
    c.restore();
  }
  // the glass
  const glass = c.createRadialGradient(-0.12, -0.3, 0.05, 0, 0, R * 1.25);
  glass.addColorStop(0, hi!);
  glass.addColorStop(1, lo!);
  disc(R, glass);
  c.save();
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  c.clip();
  if (kind === 'plain') {
    c.lineCap = 'round';
    c.lineWidth = 0.055;
    for (const [y, w, o] of [[0.12, 0.34, 0.75], [0.33, 0.26, 0.45]] as const) {
      c.strokeStyle = `rgba(255,255,255,${o})`;
      c.beginPath();
      for (let x = -w; x <= w + 0.001; x += 0.02) c.lineTo(x, y + 0.055 * Math.sin((x / w) * TAU));
      c.stroke();
    }
  }
  if (action) {
    c.fillStyle = '#ffffff22';
    c.beginPath();
    c.moveTo(-1, 1);
    for (let x = -1; x <= 1; x += 0.04) c.lineTo(x, 0.3 + 0.05 * Math.sin(x * 9));
    c.lineTo(1, 1);
    c.fill();
  }
  // light on the glass: a soft bow above, a thin one below
  const gloss = c.createLinearGradient(0, -R, 0, 0.05);
  gloss.addColorStop(0, '#ffffffb0');
  gloss.addColorStop(1, '#ffffff00');
  c.fillStyle = gloss;
  c.beginPath();
  c.ellipse(0, -R * 0.55, R * 0.74, R * 0.38, 0, 0, TAU);
  c.fill();
  c.strokeStyle = '#ffffff55';
  c.lineWidth = 0.045;
  c.beginPath();
  c.arc(0, 0, R - 0.05, 0.5, Math.PI - 0.5);
  c.stroke();
  c.strokeStyle = '#00103038';
  c.lineWidth = 0.035;
  c.beginPath();
  c.arc(0, 0, R - 0.01, 0, TAU);
  c.stroke();
  c.restore();

  c.shadowColor = '#00163299';
  c.shadowBlur = 10;
  c.shadowOffsetY = 5;
  c.fillStyle = c.strokeStyle = '#fffaf0';
  c.lineCap = c.lineJoin = 'round';
  if (role === 'start') {
    c.beginPath();
    for (let j = 0; j < 10; j++) {
      const q = j % 2 ? 0.24 : 0.54;
      c.lineTo(q * Math.sin((j * TAU) / 10), -q * Math.cos((j * TAU) / 10) + 0.03);
    }
    c.closePath();
    c.fill();
  } else if (role === 'goal') {
    c.lineWidth = 0.09;
    c.beginPath();
    c.arc(0, 0, 0.32, 0, TAU);
    c.stroke();
  } else if (kind === 'safe') {
    c.beginPath();
    c.moveTo(-0.36, -0.36);
    c.quadraticCurveTo(-0.14, -0.36, 0, -0.48);
    c.quadraticCurveTo(0.14, -0.36, 0.36, -0.36);
    c.bezierCurveTo(0.38, 0.1, 0.24, 0.34, 0, 0.5);
    c.bezierCurveTo(-0.24, 0.34, -0.38, 0.1, -0.36, -0.36);
    c.fill();
  } else if (action) {
    c.save();
    c.translate(0, -0.17);
    c.scale(0.041, 0.041);
    c.translate(-12, -12);
    c.lineWidth = 2.7;
    c.stroke(new Path2D(BUOY_ICONS[action]));
    c.restore();
    const word = ACTION[action][2];
    c.scale(0.01, 0.01);
    const size = word.length > 5 ? 20 : word.length > 3 ? 25 : 38;
    const low = word.length > 3 ? 42 : 48;
    c.font = `800 ${size}px Fredoka, system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 7;
    c.strokeStyle = mix(ACTION[action][1], '#001030', 0.55);
    c.strokeText(word, 0, low);
    c.shadowColor = 'transparent';
    c.fillText(word, 0, low);
  }
}
