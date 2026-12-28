// A bought figure is unlocked: it flies from its place into the middle, breaks open to drums and flies back.
// Common, rare and legendary each have their own length. Everything is made ready while it is only looked at.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useIsPresent, useMotionValue, useReducedMotion } from 'motion/react';
import { playCue, prepareCue } from '../../audio/cue';
import { Avatar, AVATARS, RARITY, type AvatarItem } from './avatars';
import { DISC, SIZE, unlockShow } from './unlockArt';
import { UNLOCK, type Tier } from './unlockTimes';

const OUT = [0.23, 1, 0.32, 1] as const;
const tierOf = (a: AvatarItem): Tier => (a.rarity === 'legendaer' ? 2 : a.rarity === 'selten' ? 1 : 0);
const cueOf = (tier: Tier) => `${import.meta.env.BASE_URL}unlock/${['gewoehnlich', 'selten', 'legendaer'][tier]}.mp3`;

const asData = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(r.result as string);
    r.onerror = fail;
    r.readAsDataURL(blob);
  });
/** the drawing as a picture the canvas can take; pictures inside it have to be carried along */
async function picture(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', '512');
  copy.setAttribute('height', '512');
  copy.removeAttribute('class');
  await Promise.all([...copy.querySelectorAll('image')].map(async (i) => i.setAttribute('href', await asData(await (await fetch(i.href.baseVal || i.getAttribute('href')!)).blob()))));
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();
  return img;
}
/** the two faces of the figure on its plate, exactly as the profile page shows them */
async function faces(a: AvatarItem, open: SVGSVGElement, shut: SVGSVGElement, tone: string, mine: string) {
  const full = a.round && !a.shape;
  const paint = async (svg: SVGSVGElement, locked: boolean) => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d')!, pic = await picture(svg);
    const plate = g.createRadialGradient(256, locked ? 205 : 180, 0, 256, locked ? 205 : 180, 300);
    if (locked) {
      g.fillStyle = '#1a120a';
      g.fillRect(0, 0, 512, 512);
      plate.addColorStop(0, `${tone}55`);
      plate.addColorStop(1, `${tone}00`);
    } else {
      plate.addColorStop(0, '#fff8e6');
      plate.addColorStop(1, `color-mix(in srgb, ${mine} 45%, #efe4c8)`);
    }
    g.fillStyle = plate;
    g.fillRect(0, 0, 512, 512);
    if (full || (a.round && !locked)) {
      if (locked) g.filter = 'grayscale(1) brightness(0.6)';
      g.drawImage(pic, 0, 0, 512, 512);
    } else {
      const s = 512 * 0.78, o = (512 - s) / 2;
      if (locked) {
        g.filter = 'brightness(0) invert(1)';
        g.globalAlpha = 0.4;
      }
      g.drawImage(pic, o, o, s, s);
    }
    return c;
  };
  return Promise.all([paint(open, false), paint(shut, true)]);
}

/** the last few figures looked at: canvas and show, set up and warm */
const painted = new Map<string, { canvas: HTMLCanvasElement; draw: (t: number, leave?: number) => void }>();
function setUp(tier: Tier, tone: string, face: HTMLCanvasElement, grey: HTMLCanvasElement) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  canvas.className = 'block size-full';
  const draw = unlockShow(canvas.getContext('2d')!, face, grey, tier, tone), { boom } = UNLOCK[tier];
  // once through the break, unseen: the first time costs a tenth of a second, and that would show in the hit.
  // (Taking a picture of it makes the browser really draw; otherwise it would skip what is wiped again.)
  for (const t of [boom - 0.1, boom + 0.05]) {
    draw(t);
    void createImageBitmap(canvas).then((b) => b.close());
  }
  draw(0);
  return { canvas, draw };
}
const keyOf = (index: number, mine: string) => `${index} ${mine}`;
/** put it on the page while a locked figure is looked at: paints both faces and decodes the drums */
export function UnlockReady({ index, mine, onReady }: { index: number; mine: string; onReady?: () => void }) {
  const art = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false;
    const a = AVATARS[index]!, key = keyOf(index, mine), tone = RARITY[a.rarity].color;
    void prepareCue(cueOf(tierOf(a)));
    if (painted.has(key)) return onReady?.();
    const [real, dark] = art.current!.querySelectorAll('svg');
    void faces(a, real!, dark!, tone, mine).then(([face, grey]) => {
      painted.set(key, setUp(tierOf(a), tone, face, grey));
      if (painted.size > 4) painted.delete(painted.keys().next().value!);
      if (!gone) onReady?.();
    }, () => undefined);
    return () => {
      gone = true;
    };
  }, [index, mine]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={art} aria-hidden className="invisible absolute size-0 overflow-hidden">
      <Avatar index={index} />
      <Avatar index={index} shadow />
    </div>
  );
}

const FLY = 0.42, INOUT = [0.65, 0, 0.35, 1] as const;
/**
 * `mine`: the player's colour, behind figures without a ground of their own. `from`: the round place on the page it
 * leaves and returns to. `paid`: it takes off at once and waits in the middle until the purchase went through.
 */
export function Unlock({ index, mine, from, paid, onTakeOff, onDone }: { index: number; mine: string; from?: DOMRect; paid: boolean; /** from now on it is not in its place any more */ onTakeOff?: () => void; onDone: () => void }) {
  const a = AVATARS[index]!, tier = tierOf(a), tone = RARITY[a.rarity].color, { boom } = UNLOCK[tier];
  const still = useReducedMotion(), here = useIsPresent();
  const seat = useRef<HTMLDivElement>(null);
  const kept = useRef<ReturnType<typeof setUp> | null>(null);
  const x = useMotionValue(0), y = useMotionValue(0), scale = useMotionValue(0.9);
  const [ready, setReady] = useState(() => painted.has(keyOf(index, mine)));
  const [open, setOpen] = useState(false);
  const [home, setHome] = useState<{ x: number; y: number; scale: number } | null>(null);
  const show = useRef<((t: number, leave?: number) => void) | null>(null);
  const clock = useRef(0), left = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;
  if (!here && !left.current) left.current = performance.now();

  // the first picture is there before the page is painted
  useLayoutEffect(() => {
    if (!ready) return;
    const key = keyOf(index, mine), { canvas, draw } = (kept.current ??= painted.get(key)!);
    painted.delete(key); // each one breaks only once
    seat.current!.replaceChildren(canvas);
    show.current = draw;
    const box = seat.current!.parentElement!.getBoundingClientRect();
    const start = from && !still ? { x: from.x + from.width / 2 - box.x - box.width / 2, y: from.y + from.height / 2 - box.y - box.height / 2, scale: from.width / (box.width * DISC) } : { x: 0, y: 0, scale: 0.9 };
    for (const [value, first, end] of [[x, start.x, 0], [y, start.y, 0], [scale, start.scale, 1]] as const) {
      value.set(first);
      animate(value, end, { duration: FLY, ease: INOUT });
    }
    setHome(start);
    onTakeOff?.();
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!home || !paid) return;
    let raf = 0, quiet = () => {};
    if (still) {
      show.current!(boom + 20);
      setOpen(true);
      return;
    }
    const step = (now: number) => {
      if (!clock.current) {
        clock.current = now;
        quiet = playCue(cueOf(tier));
      }
      const t = (now - clock.current) / 1000;
      show.current!(t, left.current ? Math.min(1, (now - left.current) / 250) : 0);
      // the name comes when the first shards are gone, not in the same moment as the hit
      if (t >= boom + 0.22) setOpen(true);
      raf = requestAnimationFrame(step);
    };
    const wait = setTimeout(() => (raf = requestAnimationFrame(step)), FLY * 1000);
    return () => {
      clearTimeout(wait);
      cancelAnimationFrame(raf);
      quiet();
    };
  }, [!!home, paid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (clock.current || still) done.current();
    };
    document.addEventListener('keydown', esc, true);
    return () => document.removeEventListener('keydown', esc, true);
  }, [still]);

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={open ? `${a.name} freigeschaltet` : 'Wird freigeschaltet'}
      className="fixed inset-0 z-[1100] grid place-items-center overflow-hidden text-center text-[#fff6da]"
      exit={{ opacity: 1, transition: { duration: FLY } }}
      onClick={() => open && onDone()}
    >
      <motion.div aria-hidden className="absolute inset-0 [background:radial-gradient(60%_60%_at_50%_44%,#241a10f5,#0a0704fa)]" initial={{ opacity: 0 }} animate={{ opacity: home ? 1 : 0, transition: { duration: FLY, ease: 'easeOut' } }} exit={{ opacity: 0, transition: { duration: FLY, ease: 'easeIn' } }} />
      {!ready && <UnlockReady index={index} mine={mine} onReady={() => setReady(true)} />}
      <div className="relative grid justify-items-center">
        <div className="size-[min(720px,74vh,96vw)]">
          <motion.div ref={seat} aria-hidden className="size-full" style={{ x, y, scale }} exit={from && !still ? { ...home, transition: { duration: FLY, ease: INOUT } } : { opacity: 0, transition: { duration: 0.2 } }} />
        </div>
        <motion.div className="mt-[-5vh] grid h-[130px] content-start justify-items-center gap-[9px]" exit={{ opacity: 0, transition: { duration: 0.14 } }}>
          {open && (
            <>
              <motion.span className="uppercase [font:800_13px/1_var(--font-sans)] [letter-spacing:0.16em]" style={{ color: tone }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.03, duration: 0.35, ease: OUT } }}>
                {RARITY[a.rarity].name}
              </motion.span>
              <motion.b className="[font:700_36px/1.1_Georgia,serif]" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.1, duration: 0.4, ease: OUT } }}>
                {a.name}
              </motion.b>
              <motion.button
                type="button"
                autoFocus
                className="mt-[6px] cursor-pointer rounded-full border-0 px-[28px] py-[12px] text-[#3a2206] outline-offset-4 [background:linear-gradient(#ffeb9c,#ffc53a_55%,#d68a0e)] [box-shadow:0_4px_0_#7a4a08] [font:700_16px/1_var(--font-sans)] [transition:translate_0.14s_cubic-bezier(0.23,1,0.32,1),box-shadow_0.14s_ease] active:[box-shadow:0_0_0_#7a4a08] active:[translate:0_4px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { delay: 0.45, duration: 0.3 } }}
                onClick={onDone}
              >
                Weiter
              </motion.button>
            </>
          )}
        </motion.div>
      </div>
    </motion.div>,
    document.body,
  );
}
