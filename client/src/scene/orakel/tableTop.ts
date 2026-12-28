// Orakel's table top: midnight velvet with gold embroidery in a dark wooden rim with brass nails. Drawn
// three times from one set of strokes: colour, height, and roughness with metalness.

import * as THREE from 'three';
import { drawGlyph } from './cardArt';

const SIZE = 2048;
const TAU = Math.PI * 2;
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];

type Layer = 'colour' | 'height' | 'surface';
/** colour, height 0..1, roughness, metalness */
type Ink = [string, number, number, number];
const BRASS: Ink = ['#e2b45a', 0.72, 0.3, 1];
const BRASS_DARK: Ink = ['#b98533', 0.6, 0.38, 1];
const BRASS_LIGHT: Ink = ['#ffe3a0', 0.95, 0.25, 1];
const GROOVE: Ink = ['#150b06', 0.08, 0.85, 0];
const THREAD: Ink = ['#e8bd62', 0.78, 0.42, 0.75];
const THREAD_DARK: Ink = ['#b88a3a', 0.62, 0.5, 0.7];
const NIGHT: Ink = ['#0d0f3c', 0.2, 0.9, 0];

export interface TableTop {
  map: THREE.Texture;
  bump: THREE.Texture;
  surface: THREE.Texture;
}

let made: TableTop | null = null;
export function tableTop(): TableTop {
  return (made ??= { map: plate('colour'), bump: plate('height'), surface: plate('surface') });
}

function plate(layer: Layer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!;
  c.translate(SIZE / 2, SIZE / 2);
  c.scale(SIZE / 2, SIZE / 2);
  draw(c, layer);
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = 8;
  if (layer === 'colour') t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** the table's edge is at radius 1 */
function draw(c: CanvasRenderingContext2D, layer: Layer) {
  // the same strokes on every layer
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const between = (a: number, b: number) => a + rnd() * (b - a);
  const per = (colour: string, height: string, surface: string) => (layer === 'colour' ? colour : layer === 'height' ? height : surface);
  const ink = ([colour, h, rough, metal]: Ink) => per(colour, `rgb(${h * 255},${h * 255},${h * 255})`, `rgb(255,${rough * 255},${metal * 255})`);
  const circle = (r: number) => {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
  };
  const disc = (r: number, fill: string | CanvasGradient) => {
    circle(r);
    c.fillStyle = fill;
    c.fill();
  };
  const ring = (r: number, width: number, i: Ink) => {
    circle(r);
    c.lineWidth = width;
    c.strokeStyle = ink(i);
    c.stroke();
  };
  /** every point split into a light and a dark half */
  const star = (n: number, r0: number, r1: number) => {
    for (let i = 0; i < n; i++) {
      const m = (i / n) * TAU;
      for (const s of [-1, 1]) {
        const a = m + (s * TAU) / n / 2;
        c.fillStyle = ink(s < 0 ? THREAD : THREAD_DARK);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(r1 * Math.sin(m), -r1 * Math.cos(m));
        c.lineTo(r0 * Math.sin(a), -r0 * Math.cos(a));
        c.closePath();
        c.fill();
      }
    }
  };

  // the wooden rim, its grain running round
  disc(1.01, ink(['#4a2512', 0.6, 0.42, 0]));
  for (let i = 0; i < 2600; i++) {
    const a = between(0, TAU);
    c.strokeStyle = per(rnd() > 0.35 ? 'rgba(16,6,3,.32)' : 'rgba(150,84,48,.2)', 'rgba(0,0,0,.08)', 'rgba(255,170,0,.1)');
    c.lineWidth = between(0.0008, 0.002);
    c.beginPath();
    c.arc(0, 0, between(0.75, 1), a, a + between(0.05, 0.35));
    c.stroke();
  }

  // the velvet, and its nap: short strokes leaning every which way
  if (layer === 'colour') {
    const g = c.createRadialGradient(0, 0, 0.05, 0, 0, 0.78);
    g.addColorStop(0, '#232b78');
    g.addColorStop(0.6, '#181d5c');
    g.addColorStop(1, '#0d1038');
    disc(0.756, g);
  } else disc(0.756, ink(['', 0.4, 0.95, 0]));
  c.save();
  circle(0.756);
  c.clip();
  c.lineWidth = 0.002;
  for (let i = 0; i < 26000; i++) {
    const a = between(0, TAU);
    const r = 0.78 * Math.sqrt(rnd());
    const x = r * Math.cos(a);
    const y = r * Math.sin(a);
    const lean = 0.6 + 0.9 * Math.sin(x * 5 + 2 * Math.sin(y * 4));
    const light = rnd() > 0.5;
    c.strokeStyle = per(light ? 'rgba(130,150,255,.06)' : 'rgba(5,5,40,.1)', light ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.12)', 'rgba(255,255,0,.05)');
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 0.013 * Math.cos(lean), y + 0.013 * Math.sin(lean));
    c.stroke();
  }
  c.restore();

  /** gold thread, stitch by stitch, pressed a little into the velvet */
  const stitch = (path: () => void, width: number, length = 0.012) => {
    c.lineCap = 'round';
    path();
    c.lineWidth = width * 1.5;
    c.strokeStyle = ink(NIGHT);
    c.stroke();
    c.setLineDash([length, length * 0.42]);
    path();
    c.lineWidth = width;
    c.strokeStyle = ink(THREAD);
    c.stroke();
    c.setLineDash([]);
  };
  for (const [r, w] of [[0.35, 0.006], [0.37, 0.003], [0.715, 0.006], [0.73, 0.003], [0.135, 0.006]] as const) stitch(() => circle(r), w);
  // sun rays: straight and curled in turn
  for (let i = 0; i < 16; i++) {
    c.save();
    c.rotate((i / 16) * TAU);
    stitch(
      () => {
        c.beginPath();
        if (i % 2 === 0) {
          c.moveTo(-0.028, -0.15);
          c.lineTo(0, -0.325);
          c.lineTo(0.028, -0.15);
        } else {
          c.moveTo(0, -0.15);
          c.bezierCurveTo(0.03, -0.19, -0.03, -0.22, 0, -0.27);
        }
      },
      0.005,
      0.009,
    );
    c.restore();
  }
  star(8, 0.045, 0.115);
  for (let i = 0; i < 48; i++) {
    const a = ((i + 0.5) / 48) * TAU;
    const r = 0.45 + 0.2 * ((i * 0.618) % 1);
    const size = i % 4 ? 0.007 : 0.014;
    c.save();
    c.translate(r * Math.cos(a), r * Math.sin(a));
    star(4, size * 0.3, size);
    c.restore();
  }

  // brass rails, nails and the twelve signs
  ring(0.768, 0.005, GROOVE);
  ring(0.756, 0.014, BRASS);
  ring(0.905, 0.005, BRASS);
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU;
    c.save();
    c.translate(0.79 * Math.sin(a), -0.79 * Math.cos(a));
    disc(0.0095, ink(GROOVE));
    disc(0.0085, ink(BRASS_DARK));
    c.translate(-0.0015, -0.002);
    disc(0.005, ink(BRASS_LIGHT));
    c.restore();
  }
  SIGNS.forEach((sign, i) => {
    const a = ((i + 0.5) / 12) * TAU;
    c.save();
    c.translate(0.95 * Math.sin(a), -0.95 * Math.cos(a));
    c.rotate(a);
    drawGlyph(c, sign, 0, 0, 0.054, ink(BRASS));
    c.restore();
  });
}
