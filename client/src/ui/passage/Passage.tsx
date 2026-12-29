// The way from the menu into a room and back: a window in the shape of the game opens where you clicked,
// the room behind it, until it fills the screen. Going back it closes on the menu again.
// The menu lies on top with a hole in it; the room is built underneath, unseen, before the window opens.

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { motion } from 'motion/react';
import type { GameId } from '@tabletop/shared';
import { ALL_GAMES } from '../home/games';
import { EASE_OUT } from '../common';
import { outline, SHAPES } from './shapes';

export const calmWished = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const { PI, cos, sin, hypot, max, min, floor } = Math;
const INTO_MS = 950;
const BACK_MS = 700;
const WAIT_MAX = 9000;
/** milliseconds a lobby gets to build before the window opens: these have a 3D stage of their own */
const HOLD: Partial<Record<GameId, number>> = { stadtgold: 750, crocodoc: 420 };
/** size of the little window that waits at the button */
const SEED = 92;

type Point = [number, number];
export interface PassageState {
  game: GameId;
  /** into a room, or back to the menu */
  into: boolean;
  phase: 'wait' | 'move';
  from: Point;
}

/** where the last click was: the window opens there and closes there again */
let click: { at: Point; when: number } | null = null;
let last: Point | null = null;
if (typeof window !== 'undefined')
  window.addEventListener('click', (e) => (click = e.clientX || e.clientY ? { at: [e.clientX, e.clientY], when: performance.now() } : null), true);

/** `begin` starts it. Back: `then` is called once the menu covers everything. With less motion wished it is called at once. */
export function usePassage() {
  const [state, setState] = useState<PassageState | null>(null);
  const now = useRef(state);
  now.current = state;
  const then = useRef<(() => void) | undefined>(undefined);
  const begin = useCallback((game: GameId, into: boolean, next?: () => void) => {
    if (now.current || calmWished()) {
      next?.();
      return;
    }
    then.current = next;
    if (into) last = click && performance.now() - click.when < 15_000 ? click.at : null;
    const from: Point = last ? [min(last[0], innerWidth), min(last[1], innerHeight)] : [innerWidth * 0.125, innerHeight * 0.74];
    setState((now.current = { game, into, phase: 'wait', from }));
  }, []);
  const step = useCallback((phase: 'move' | null) => {
    if (!phase) {
      now.current = null;
      then.current?.();
      then.current = undefined;
    }
    setState((s) => (s && phase ? { ...s, phase } : null));
  }, []);
  return { state, begin, step };
}

const rnd = (i: number) => {
  const x = sin(i * 127.1 + 11.7) * 43758.5453;
  return x - floor(x);
};
const clamp = (x: number) => min(1, max(0, x));
const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const soft = (x: number) => x * x * (3 - 2 * x);

/** t 0: the small window at the button, 1: it is larger than the screen */
function paint(c: CanvasRenderingContext2D, menu: HTMLElement, game: GameId, color: string, from: Point, t: number) {
  const W = innerWidth;
  const H = innerHeight;
  const k = c.canvas.width / W;
  const { points, near } = outline(game);
  const e = inOut(t);
  const s = 0.02 + (SEED / 100) * min(1, t * 9) + ((hypot(W, H) * 0.56) / near) * e ** 2.2;
  const m = soft(clamp(t / 0.75));
  const x = from[0] + (W / 2 - from[0]) * m;
  const y = from[1] + (H / 2 - from[1]) * m;
  const a = -0.5 * (1 - t) ** 4;
  const [ca, sa] = [cos(a) * s, sin(a) * s];
  const at = points.map(([u, w]): Point => [x + u * ca - w * sa, y + u * sa + w * ca]);

  // the hole lives in the menu's own space, which comes a little nearer
  const z = 1 + 0.07 * e;
  const hole = at.map(([px, py]) => `${(W / 2 + (px - W / 2) / z).toFixed(1)}px ${(H / 2 + (py - H / 2) / z).toFixed(1)}px`);
  menu.style.transform = `scale(${z})`;
  menu.style.clipPath = `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${hole.join()},${hole[0]})`;

  c.setTransform(k, 0, 0, k, 0, 0);
  c.clearRect(0, 0, W, H);
  const line = new Path2D();
  at.forEach((p, i) => (i ? line.lineTo(...p) : line.moveTo(...p)));
  line.closePath();
  const dark = new Path2D(line);
  dark.rect(0, 0, W, H);
  c.fillStyle = `rgba(6,5,10,${0.55 * e})`;
  c.fill(dark, 'evenodd');
  c.lineJoin = 'round';
  const thick = min(1, 0.25 + s / 3);
  for (const [w, al, col] of [[34, 0.13, color], [18, 0.25, color], [7, 0.95, '#fff6dc']] as const) {
    c.strokeStyle = col;
    c.globalAlpha = al * min(1, (1 - t) * 4) * min(1, t * 12);
    c.lineWidth = w * thick;
    c.stroke(line);
  }
  const fly = clamp((t - 0.05) / 0.65);
  c.globalAlpha = (1 - clamp((t - 0.45) / 0.5)) * 0.9 * min(1, t * 12);
  for (let i = 0; i < 46; i++) {
    const p = at[floor(rnd(i) * at.length)]!;
    const d = (20 + 90 * rnd(i + 50)) * fly;
    const n = hypot(p[0] - x, p[1] - y) || 1;
    c.fillStyle = i % 3 ? color : '#fff';
    c.beginPath();
    c.arc(p[0] + ((p[0] - x) / n) * d, p[1] + ((p[1] - y) / n) * d, 1 + 3 * rnd(i + 99), 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
}

export function Passage({ state, there, failed, menu, step }: { state: PassageState; there: boolean; failed: boolean; menu: RefObject<HTMLElement | null>; step: (phase: 'move' | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [slow, setSlow] = useState(false);
  const [late, setLate] = useState(false);
  const { game, into, phase, from } = state;
  const info = ALL_GAMES.find((g) => g.id === game);
  const color = info?.light ?? info?.color ?? '#ffd45e';

  useEffect(() => {
    if (phase !== 'wait') return;
    const a = setTimeout(() => setSlow(true), 900);
    const b = setTimeout(() => setLate(true), WAIT_MAX);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [phase]);

  // no room after all: the menu simply stays
  useEffect(() => {
    if (!into || !failed) return;
    const id = setTimeout(() => step(null), 400);
    return () => clearTimeout(id);
  }, [into, failed, step]);

  // the other screen is there: wait until it has stopped building (a few quick frames in a row), at most a moment
  useEffect(() => {
    if (phase !== 'wait' || !(there || late)) return;
    let id = 0;
    let calm = 0;
    let before = performance.now();
    const start = before;
    const go = () => {
      cancelAnimationFrame(id);
      clearTimeout(end);
      step('move');
    };
    const end = setTimeout(go, 1500);
    const frame = () => {
      const at = performance.now();
      // the lobby makes its entrance unseen: skip it, or the page is painted anew when it ends, just as the window opens
      for (const a of document.getAnimations()) {
        const el = (a.effect as KeyframeEffect | null)?.target;
        if (Number(a.effect?.getComputedTiming().endTime) < 3000 && !el?.closest('[data-passage]') && !(into && el && menu.current?.contains(el))) a.finish();
      }
      calm = at - before < 24 ? calm + 1 : 0;
      before = at;
      if (calm >= 4 && at - start > (into ? (HOLD[game] ?? 260) : 60)) return go();
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(end);
    };
  }, [phase, there, late, into, game, menu, step]);

  useEffect(() => {
    const el = menu.current;
    const cv = canvas.current;
    const c = cv?.getContext('2d');
    if (phase !== 'move' || !el || !cv || !c) return;
    // the glow needs no more dots than this
    const k = min(1, 1600 / innerWidth);
    cv.width = Math.round(innerWidth * k);
    cv.height = Math.round(innerHeight * k);
    const ms = into ? INTO_MS : BACK_MS;
    let id = 0;
    let t = 0;
    let before = 0;
    let still = 3;
    const finish = () => {
      cancelAnimationFrame(id);
      clearTimeout(end);
      if (!into) {
        el.style.transform = '';
        el.style.clipPath = '';
      } else el.style.visibility = 'hidden';
      step(null);
    };
    // in a tab that is not looked at no frames come
    const end = setTimeout(finish, ms * 2 + 600);
    const frame = (at: number) => {
      // a frame that comes late makes it a little longer instead of making it jump
      // and the first one always does: the page is laid out anew, so the window stands still for that long
      t += still-- > 0 ? 0 : min(at - before, 34);
      before = at;
      if (t >= ms) return finish();
      paint(c, el, game, color, from, into ? t / ms : 1 - t / ms);
      el.style.visibility = '';
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(end);
    };
  }, [phase, game, into, color, from, menu, step]);

  const waiting = into && phase === 'wait';
  return (
    <div data-passage={phase} className="fixed inset-0 z-[900]">
      <canvas ref={canvas} className="block size-full" aria-hidden />
      {into && (
        <motion.svg
          viewBox="0 0 100 100"
          width={SEED}
          height={SEED}
          className="pointer-events-none absolute overflow-visible"
          style={{ left: from[0] - (SEED * SHAPES[game].at[0]) / 100, top: from[1] - (SEED * SHAPES[game].at[1]) / 100, transformOrigin: `${SHAPES[game].at.join('% ')}%`, color }}
          initial={{ opacity: 0, transform: 'scale(0.6) rotate(-28deg)' }}
          animate={waiting ? { opacity: 1, transform: 'scale(1) rotate(-28deg)' } : { opacity: 0, transform: 'scale(1.2) rotate(-20deg)' }}
          transition={{ duration: waiting ? 0.28 : 0.16, ease: EASE_OUT }}
          aria-hidden
        >
          <path d={SHAPES[game].d} fill="#0c0a12" stroke="currentColor" strokeWidth="13" strokeOpacity="0.28" strokeLinejoin="round" />
          <path d={SHAPES[game].d} fill="currentColor" fillOpacity="0.22" stroke="#fff6dc" strokeWidth="4" strokeLinejoin="round" className="passage-breath" />
        </motion.svg>
      )}
      <div
        role="status"
        className="absolute bottom-[7%] left-1/2 flex -translate-x-1/2 items-center gap-[9px] rounded-full bg-[#0b0d14d9] p-[11px_20px] font-sans text-[15px] font-[700] text-white transition-opacity duration-200"
        style={{ opacity: slow && phase === 'wait' ? 1 : 0 }}
      >
        <span className="size-[15px] animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden />
        {slow && phase === 'wait' ? 'Gleich geht’s los' : ''}
      </div>
    </div>
  );
}
