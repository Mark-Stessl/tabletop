// The castle wall behind the lobby and the winners' page: one painted wall (no tiles, so no seams) with arched
// niches built into it, a torch over each and a shield inside. Everything is laid out on a 1600×1000 stage that
// is scaled to the window.

import { useEffect, useId, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { Avatar, PROFILE_COLORS } from '../profile/avatars';
import type { Look } from '../profile/SeatFace';
import { SIGNS } from './DhIcons';
import './dh.css';
import './wall.css';

const W = 2600;
const H = 1600;
const OX = 500; // stage x = wall x - OX
const OY = 300;
const COURSE = 54;
const TOP = 200; // stage y of the merlons' top

function paintWall(): HTMLCanvasElement {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const between = (a: number, b: number) => a + rnd() * (b - a);
  const k = 1.5;
  const canvas = document.createElement('canvas');
  canvas.width = W * k;
  canvas.height = H * k;
  const g = canvas.getContext('2d')!;
  g.scale(k, k);

  // stars above the wall
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255,240,215,${between(0.15, 0.7)})`;
    g.beginPath();
    g.arc(between(0, W), between(0, TOP + OY - 20), between(0.5, 1.3), 0, 7);
    g.fill();
  }

  const stone = (x: number, y: number, w: number, h: number, light = 0) => {
    const l = between(24, 30) + light;
    const hue = between(248, 262);
    const fill = g.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, `hsl(${hue} 19% ${l + 5}%)`);
    fill.addColorStop(0.55, `hsl(${hue} 19% ${l}%)`);
    fill.addColorStop(1, `hsl(${hue} 22% ${l - 5}%)`);
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x + 2, y + 2, w - 4, h - 4, [between(4, 9), between(4, 9), between(4, 9), between(4, 9)]);
    g.fill();
    g.save();
    g.clip();
    // grain: soft blotches and fine speckles
    for (let i = 0; i < 7; i++) {
      const bx = x + rnd() * w;
      const by = y + rnd() * h;
      const r = between(10, 34);
      const blot = g.createRadialGradient(bx, by, 0, bx, by, r);
      blot.addColorStop(0, rnd() > 0.5 ? 'rgba(200,190,235,0.07)' : 'rgba(10,6,24,0.11)');
      blot.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = blot;
      g.fillRect(bx - r, by - r, r * 2, r * 2);
    }
    for (let i = 0; i < (w * h) / 90; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(225,215,255,0.09)' : 'rgba(8,4,20,0.16)';
      g.fillRect(x + rnd() * w, y + rnd() * h, between(1, 2.2), between(1, 2.2));
    }
    g.fillStyle = 'rgba(232,224,255,0.14)';
    g.fillRect(x, y + 2, w, 1.5);
    g.restore();
  };

  /** one course of stones between two x positions */
  const course = (from: number, to: number, y: number) => {
    let x = from;
    while (x < to) {
      let w = between(78, 150);
      if (to - (x + w) < 55) w = to - x;
      stone(x, y, w, COURSE);
      x += w;
    }
  };
  const mortar = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = '#191530';
    g.fillRect(x, y, w, h);
  };

  const top = TOP + OY;
  const body = top + COURSE * 2;
  mortar(0, body, W, H - body);
  // merlons stand on the same courses as the wall, centred on the stage
  const PERIOD = 208;
  const MERLON = 124;
  const first = OX + 800 - MERLON / 2 - PERIOD * 7;
  for (let x = first; x < W; x += PERIOD) {
    mortar(x, top, MERLON, COURSE * 2);
    course(x, x + MERLON, top);
    course(x, x + MERLON, top + COURSE);
    stone(x - 6, top - 12, MERLON + 12, 18, 9);
  }
  for (let y = body + COURSE, row = 0; y < H; y += COURSE, row++) course(-between(0, 120) - (row % 2) * 40, W, y);
  course(0, W, body);
  for (let x = first; x < W; x += PERIOD) stone(x + MERLON - 4, body - 8, PERIOD - MERLON + 8, 17, 9);

  // moonlight from above, darkness towards the ground
  g.globalCompositeOperation = 'source-atop';
  const light = g.createLinearGradient(0, top, 0, OY + 1040);
  light.addColorStop(0, 'rgba(120,120,220,0.14)');
  light.addColorStop(0.3, 'rgba(20,12,40,0.12)');
  light.addColorStop(1, 'rgba(8,5,16,0.82)');
  g.fillStyle = light;
  g.fillRect(0, top - 14, W, H);
  return canvas;
}

/** painted once, copied onto every new screen */
let painted: HTMLCanvasElement | null = null;

const subscribe = (l: () => void) => {
  window.addEventListener('resize', l);
  return () => window.removeEventListener('resize', l);
};
const fit = () => Math.min(window.innerWidth / 1600, window.innerHeight / 1000);

/** fills its parent with the wall; the children are placed in stage pixels */
export function DhStage({ children }: { children: ReactNode }) {
  const scale = useSyncExternalStore(subscribe, fit);
  const wall = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = wall.current!;
    painted ??= paintWall();
    c.width = painted.width;
    c.height = painted.height;
    c.getContext('2d')!.drawImage(painted, 0, 0);
  }, []);
  return (
    <div className="dhw">
      <div className="dhw__stage" style={{ scale }}>
        <canvas ref={wall} className="dhw__wall" aria-hidden />
        <div className="dhw__shade" aria-hidden />
        {children}
      </div>
    </div>
  );
}

/** a block centred on a point of the stage */
export function At({ x, y, className = '', style, children }: { x: number; y: number; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div className={`dhw__at ${className}`} style={{ left: x, top: y, ...style }}>
      {children}
    </div>
  );
}

export function Heading({ title, sub }: { title: string; sub: string }) {
  return (
    <header>
      <h1 className="dhw__title">{title}</h1>
      <div className="dhw__orn" aria-hidden>
        <i />
        <b />
        <i />
      </div>
      <p className="dhw__sub">{sub}</p>
    </header>
  );
}

export type NicheState = 'lit' | 'dark' | 'gold';

/** an arched niche built into the wall: wedge stones over it, blocks beside it, a sill below */
export function Niche({ x, top, w, h, state }: { x: number; top: number; w: number; h: number; state: NicheState }) {
  const id = useId().replace(/\W/g, '');
  const r = w / 2;
  const R = r + 24;
  const cy = top + R; // where the arch springs
  const bottom = top + 24 + h;
  const pt = (rad: number, a: number) => `${x + rad * Math.cos(a)} ${cy + rad * Math.sin(a)}`;
  const stoneFill = (i: number) => (state === 'gold' ? ['#8d7f7c', '#85766f', '#968676'] : ['#635b7c', '#5a5374', '#6b6385'])[i % 3];
  const edge = { stroke: '#1b1630', strokeWidth: 3, strokeLinejoin: 'round' as const };
  const N = 9;
  const rows = Math.max(2, Math.round((bottom - cy) / 48));
  const step = (bottom - cy) / rows;
  const hole = `M${x - r} ${bottom}V${cy}A${r} ${r} 0 0 1 ${x + r} ${cy}V${bottom}Z`;
  const glow = { lit: ['#8a4c1e', '#3a1c10', '#0f0910'], dark: ['#241c34', '#130f20', '#080610'], gold: ['#c98a34', '#5a3214', '#160c0c'] }[state];
  return (
    <svg className="dhw__niche" data-state={state} aria-hidden>
      <defs>
        <radialGradient id={`in${id}`} cx=".5" cy="1" r="1.05">
          <stop offset="0" stopColor={glow[0]} />
          <stop offset=".45" stopColor={glow[1]} />
          <stop offset="1" stopColor={glow[2]} />
        </radialGradient>
        <linearGradient id={`gold${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5dc9a" />
          <stop offset="1" stopColor="#a8781f" />
        </linearGradient>
        <clipPath id={`c${id}`}>
          <path d={hole} />
        </clipPath>
        <filter id={`soft${id}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <path d={hole} fill={`url(#in${id})`} />
      <g clipPath={`url(#c${id})`}>
        <path d={hole} fill="none" stroke="#000" strokeWidth="30" opacity=".75" filter={`url(#soft${id})`} transform="translate(0 8)" />
      </g>
      {Array.from({ length: N }, (_, i) => {
        const a = Math.PI + (i / N) * Math.PI;
        const b = Math.PI + ((i + 1) / N) * Math.PI;
        const key = i === (N - 1) / 2;
        const out = key ? R + 9 : R;
        return <path key={i} d={`M${pt(r, a)}L${pt(out, a)}A${out} ${out} 0 0 1 ${pt(out, b)}L${pt(r, b)}A${r} ${r} 0 0 0 ${pt(r, a)}Z`} fill={key && state === 'gold' ? `url(#gold${id})` : stoneFill(i)} {...edge} />;
      })}
      {Array.from({ length: rows }, (_, i) => {
        const wide = i % 2 ? 24 : 32;
        return (
          <g key={i}>
            <rect x={x - r - wide} y={cy + i * step} width={wide} height={step} rx="4" fill={stoneFill(i + 1)} {...edge} />
            <rect x={x + r} y={cy + i * step} width={wide} height={step} rx="4" fill={stoneFill(i)} {...edge} />
          </g>
        );
      })}
      <rect x={x - r - 42} y={bottom} width={w + 84} height="22" rx="5" fill={stoneFill(2)} {...edge} />
      <rect x={x - r - 40} y={bottom + 2} width={w + 80} height="3" rx="1.5" fill="#ffffff2e" />
    </svg>
  );
}

/** an iron-held torch; `smoke` is one that has just gone out */
export function Torch({ x, y, lit, smoke = false }: { x: number; y: number; lit: boolean; smoke?: boolean }) {
  return (
    <>
      {lit && <div className="dhw__glow" style={{ left: x, top: y }} aria-hidden />}
      <svg className="dhw__torch" style={{ left: x - 24, top: y - 40 }} viewBox="0 0 48 104" aria-hidden>
        {lit && (
          <g className="dhw__flame">
            <path d="M24 2C30 18 40 24 38 38c-1 10-8 14-14 14S11 48 10 39C9 28 20 20 24 2Z" fill="#f2762a" opacity=".92" />
            <path d="M24 18c3 9 9 12 8 21-1 6-4 9-8 9s-8-3-8-9c0-7 6-11 8-21Z" fill="#ffc45a" />
            <path d="M24 32c2 4 4 6 4 10s-2 6-4 6-4-2-4-6 2-6 4-10Z" fill="#fff3c4" />
          </g>
        )}
        {smoke && <path d="M24 46c-8-9 7-14 0-24s4-14 2-20" fill="none" stroke="#b9b4cc" strokeWidth="2" strokeLinecap="round" opacity=".35" />}
        <path d="M14 52h20l-4 14H18Z" fill="#2a2636" stroke="#0f0d18" strokeWidth="2" />
        <path d="M14 52h20" stroke="#6d6782" strokeWidth="3" />
        <path d="M20 66h8l-2 30h-4Z" fill="#6b3f1e" stroke="#1d1008" strokeWidth="1.5" />
        <path d="M12 78h24" stroke="#2a2636" strokeWidth="6" strokeLinecap="round" />
        <circle cx="12" cy="78" r="4" fill="#4a4560" />
        <circle cx="36" cy="78" r="4" fill="#4a4560" />
      </svg>
    </>
  );
}

/** the six seats' colours as paint on a shield */
const PAINT = ['#b4493c', '#3f74ad', '#b98a2e', '#47855c', '#7c55a8', '#b05f86'];
const SHIELD = 'M4 4h24v13c0 7-5 11-12 13C9 28 4 24 4 17Z';

/** a painted shield on a nail; a signed-in player's own figure takes the place of the seat's sign */
export function Shield({ seat, look, x, y, size, fallen = false }: { seat: number; look: Look; x: number; y: number; size: number; fallen?: boolean }) {
  const id = useId().replace(/\W/g, '');
  const paint = look ? (PROFILE_COLORS[look[1]] ?? PROFILE_COLORS[0]!).hex : PAINT[seat % 6];
  return (
    <div className="dhw__shield" data-fallen={fallen || undefined} style={{ left: x - size / 2, top: y, width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 32 32">
        <defs>
          <linearGradient id={`sh${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".3" />
            <stop offset=".45" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".42" />
          </linearGradient>
        </defs>
        <path d={SHIELD} fill={paint} />
        <path d={SHIELD} fill={`url(#sh${id})`} stroke="#c9b68a" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M6.300 6.300h19.400v10.500c0 5.500-3.800 9-9.700 10.800-5.900-1.800-9.700-5.300-9.700-10.800Z" fill="none" stroke="#f1e2b8" strokeWidth=".45" opacity=".6" />
        {/* a shield tapers, so its middle to the eye sits a little above the middle of its box */}
        {!look && <path d={SIGNS[seat % 6]} fill="#f4ead0" fillRule="evenodd" transform="translate(0 -0.8)" style={{ filter: 'drop-shadow(0 .6px .4px #0009)' }} />}
        <circle cx="16" cy="4" r="1.1" fill="#3a3548" stroke="#f1e2b8" strokeWidth=".4" />
      </svg>
      {look && (
        <span className="dhw__figure">
          <Avatar index={look[0]} className="block size-full" />
        </span>
      )}
    </div>
  );
}
