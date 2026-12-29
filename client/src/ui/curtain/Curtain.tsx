// The way from the menu into a room and back: the game's own curtain closes, the screens change behind it, it opens again.
// All the building of the new screen happens while the picture stands still, so nothing of it is seen as a stutter.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameId } from '@tabletop/shared';
import { HOME_GAMES } from '../home/games';
import { CURTAINS, sheet, type Curtain as Kind, type Draw } from './paint';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** a curtain moves too fast for more dots than this */
const MAX_W = 1600;
const size = () => {
  const s = Math.min(1, MAX_W / innerWidth);
  return [Math.round(innerWidth * s), Math.round(innerHeight * s)] as const;
};

/** the picture of the menu, exactly as it lies there (object-fit: cover) */
async function picture(game: GameId, w: number, h: number) {
  const g = HOME_GAMES.find((x) => x.id === game);
  if (!g) return null;
  const img = new Image();
  img.src = g.img;
  await img.decode();
  const [fx = 50, fy = 50] = g.focus.split(' ').map(parseFloat);
  const s = Math.max(w / img.width, h / img.height);
  return sheet(w, h, (c) => c.drawImage(img, ((w - img.width * s) * fx) / 100, ((h - img.height * s) * fy) / 100, img.width * s, img.height * s));
}

/** the last one that was painted, ready to be used again */
let ready: { key: string; draw: Draw } | null = null;
const keyOf = (game: GameId) => [game, ...size()].join();
async function make(game: GameId) {
  const key = keyOf(game);
  if (ready?.key === key) return ready.draw;
  const [w, h] = size();
  const kind = CURTAINS[game];
  const pic = kind.picture ? await picture(game, w, h).catch(() => null) : null;
  const draw = kind.make(w, h, pic);
  // drawn once out of sight, so the first real frame has nothing left to upload
  sheet(w, h, (c) => {
    draw(c, 0.5, false);
    draw(c, 0.5, true);
  });
  ready = { key, draw };
  return draw;
}
/** paints the curtain of a game while nobody waits for it */
export function warmCurtain(game: GameId) {
  if (!calm()) void make(game);
}

export interface CurtainState {
  game: GameId;
  /** into a room, or back to the menu */
  into: boolean;
  phase: 'closing' | 'closed' | 'opening';
}

/**
 * `begin` closes it and then calls `then`; it opens again by itself once the new screen stands.
 * With less motion wished, or while one is up already, `then` is called at once.
 */
export function useCurtain() {
  const [state, setState] = useState<CurtainState | null>(null);
  const now = useRef(state);
  now.current = state;
  const then = useRef<(() => void) | undefined>(undefined);
  const begin = useCallback((game: GameId, into: boolean, next?: () => void) => {
    if (now.current || calm()) {
      next?.();
      return;
    }
    then.current = next;
    setState((now.current = { game, into, phase: 'closing' }));
  }, []);
  const step = useCallback((phase: CurtainState['phase'] | null) => {
    setState((s) => (s && phase ? { ...s, phase } : null));
    if (phase === 'closed') {
      then.current?.();
      then.current = undefined;
    }
  }, []);
  return { state, begin, step };
}

const WAIT_MAX = 9000;

export function Curtain({ state, there, step }: { state: CurtainState; there: boolean; step: (phase: CurtainState['phase'] | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [slow, setSlow] = useState(false);
  const [late, setLate] = useState(false);
  const { game, phase } = state;
  const kind: Kind = CURTAINS[game];
  const draw = useRef<Draw | null>(null);

  useLayoutEffect(() => {
    const el = canvas.current!;
    [el.width, el.height] = size();
  }, []);
  const run = (open: boolean, ms: number, done: () => void) => {
    const el = canvas.current!;
    const c = el.getContext('2d')!;
    let id = 0;
    let t = 0;
    let last = 0;
    const paint = (u: number) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.clearRect(0, 0, el.width, el.height);
      draw.current?.(c, u, open);
    };
    const finish = () => {
      cancelAnimationFrame(id);
      clearTimeout(end);
      paint(1);
      done();
    };
    // in a tab that is not looked at no frames come
    const end = setTimeout(finish, ms * 2 + 600);
    const frame = (at: number) => {
      // a frame that comes late makes it a little longer instead of making it jump
      t += last ? Math.min(at - last, 34) : 0;
      last = at;
      if (t >= ms) return finish();
      paint(t / ms);
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(end);
    };
  };

  useEffect(() => {
    if (phase !== 'closing') return;
    let stop: (() => void) | undefined;
    let gone = false;
    void make(game).then((d) => {
      if (gone) return;
      draw.current = d;
      stop = run(false, kind.ms[0], () => step('closed'));
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [phase, game]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'closed') return;
    const a = setTimeout(() => setSlow(true), 900);
    const b = setTimeout(() => setLate(true), WAIT_MAX);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [phase]);

  // the new screen is there: wait until it has stopped building (a few quick frames in a row), at most a moment
  useEffect(() => {
    if (phase !== 'closed' || !(there || late)) return;
    let id = 0;
    let calmFrames = 0;
    let last = performance.now();
    const from = last;
    const hold = state.into ? (kind.hold ?? 200) : 90;
    const go = () => {
      cancelAnimationFrame(id);
      clearTimeout(end);
      step('opening');
    };
    const end = setTimeout(go, 1500);
    const frame = () => {
      const at = performance.now();
      // the lobby makes its entrance unseen: skip it, or the page is painted anew when it ends, just as the curtain opens
      for (const a of document.getAnimations()) if (Number(a.effect?.getComputedTiming().endTime) < 3000 && !(a.effect as KeyframeEffect).target?.closest('[data-curtain]')) a.finish();
      calmFrames = at - last < 24 ? calmFrames + 1 : 0;
      last = at;
      if (calmFrames >= 4 && at - from > hold) return go();
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(end);
    };
  }, [phase, there, late, step, state.into, kind.hold]);

  useEffect(() => {
    if (phase !== 'opening') return;
    return run(true, kind.ms[1], () => step(null));
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div data-curtain={phase} className="fixed inset-0 z-[900]" style={{ pointerEvents: phase === 'opening' ? 'none' : 'auto' }}>
      <canvas ref={canvas} className="block size-full" aria-hidden />
      <div
        role="status"
        className="absolute left-1/2 bottom-[7%] flex -translate-x-1/2 items-center gap-[9px] rounded-full bg-[#0b0d14d9] p-[11px_20px] font-sans text-[15px] font-[700] text-white transition-opacity duration-200"
        style={{ opacity: slow && phase === 'closed' ? 1 : 0 }}
      >
        <span className="size-[15px] animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden />
        {slow && phase === 'closed' ? 'Gleich geht’s los' : ''}
      </div>
    </div>
  );
}
