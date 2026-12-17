// Farbblitz on phones: no 3D room, just the middle of the table on a coloured backdrop (like the Uno video game).
// Same props as the 3D scene, so FbGame swaps one for the other. Everything here is plain DOM with transform / opacity
// only, so old phones stay smooth: cards are small pictures drawn once from the same canvas art the 3D cards use.

import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { farbblitz } from '@tabletop/shared';
import { backTexture, CARD_HEX, COLOR_LABEL, faceTexture } from '../../scene/farbblitz/cardArt';
import { roundRect } from '../../scene/canvasPath';
import type { FbSceneProps } from '../../scene/farbblitz/FbScene';

type Card = farbblitz.Card;
type FbColor = farbblitz.FbColor;

/** the canvas art has square corners behind the rounded card: cut them off so a flat picture has the same round card */
function rounded(cv: HTMLCanvasElement): string {
  const o = document.createElement('canvas');
  o.width = cv.width;
  o.height = cv.height;
  const g = o.getContext('2d')!;
  roundRect(g, 0, 0, o.width, o.height, o.width * 0.113);
  g.clip();
  g.drawImage(cv, 0, 0);
  return o.toDataURL('image/png');
}
const urls = new Map<string, string>();
function faceUrl(c: Card, harsh: boolean): string {
  const k = `${c.color ?? 'w'}-${c.kind}-${c.n ?? ''}${harsh ? 'h' : ''}`;
  let u = urls.get(k);
  if (!u) {
    u = rounded(faceTexture(c, harsh).image as HTMLCanvasElement);
    urls.set(k, u);
  }
  return u;
}
let backUrlCache = '';
const backUrl = () => backUrlCache || (backUrlCache = rounded(backTexture().image as HTMLCanvasElement));

/** a steady little tilt per card, so a pile looks tossed and not ruled */
const tilt = (id: number) => ((id * 47) % 29) - 14;
const shiftX = (id: number) => ((id * 31) % 17) - 8;
const shiftY = (id: number) => ((id * 13) % 11) - 5;

/** two arcs with a head each, opposite one another: the way round the table */
const ARROWS = (() => {
  const R = 39;
  const P = (deg: number, r = R): [number, number] => [50 + r * Math.cos((deg * Math.PI) / 180), 50 + r * Math.sin((deg * Math.PI) / 180)];
  return [215, 35].map((from) => {
    const to = from + 110;
    const [x0, y0] = P(from);
    const [x1, y1] = P(to);
    const rad = (to * Math.PI) / 180;
    const tip: [number, number] = [x1 - 7 * Math.sin(rad), y1 + 7 * Math.cos(rad)];
    const l = P(to, R + 6);
    const r = P(to, R - 6);
    return (
      <g key={from}>
        <path d={`M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <path d={`M${l[0]} ${l[1]}L${tip[0]} ${tip[1]}L${r[0]} ${r[1]}Z`} fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      </g>
    );
  });
})();

const SHAPE: Record<FbColor, string> = { red: 'M12 4 21 20H3Z', yellow: 'M5 5h14v14H5Z', green: 'M12 3 21 12 12 21 3 12Z', blue: 'M12 3a9 9 0 1 0 .01 0Z' };
const WORLD = {
  normal: '[background:radial-gradient(90%_70%_at_50%_42%,#6a2a9e_0%,#35176b_45%,#150a33_100%)]',
  harsh: '[background:radial-gradient(90%_70%_at_50%_42%,#c4271b_0%,#6e0f0b_50%,#1c0504_100%)]',
};

export function FbFlat({ game: g, myId, playable, onPlay, onDraw, canDraw, wild, onPickColor, onReady }: FbSceneProps) {
  const harsh = g.mode === 'gnadenlos';
  const meIdx = g.players.findIndex((p) => p.id === myId);
  const opponents = useMemo(() => {
    const n = g.players.length;
    const start = meIdx >= 0 ? meIdx : 0;
    const from = meIdx >= 0 ? 1 : 0;
    return Array.from({ length: meIdx >= 0 ? n - 1 : n }, (_, i) => ({ p: g.players[(start + from + i) % n]!, seat: (start + from + i) % n }));
  }, [g.players, meIdx]);
  const open = g.top[g.top.length - 1];
  const current = g.players[g.current]?.id;
  const m = opponents.length;

  return (
    <div className={`${harsh ? WORLD.harsh : WORLD.normal} absolute inset-0 overflow-hidden select-none`} ref={() => onReady?.()}>
      {/* soft light fan behind the table, no animation to keep phones cool */}
      <div
        aria-hidden
        className="absolute left-1/2 top-[46%] size-[150vmax] -translate-x-1/2 -translate-y-1/2 opacity-[0.16] [background:repeating-conic-gradient(from_0deg,#fff_0_7deg,transparent_7deg_22deg)] [mask-image:radial-gradient(closest-side,#000_0%,transparent_70%)]"
      />
      <div aria-hidden className="absolute left-1/2 top-[46%] h-[52vmin] w-[88vmin] max-w-[92%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] [border:2px_solid_rgba(255,255,255,0.16)] [box-shadow:0_0_60px_rgba(255,255,255,0.12)_inset]" />

      {/* the others, along an arc over the table */}
      {opponents.map(({ p, seat }, i) => {
        // all the way round the middle: from low on the left, over the top, to low on the right (my seat is the bottom)
        const a = Math.PI + 0.5 - (Math.PI + 1) * ((i + 0.5) / m);
        const x = 50 + 36 * Math.cos(a);
        const y = 46 - 25 * Math.sin(a);
        const crowd = m >= 4;
        const turn = g.phase === 'playing' && current === p.id;
        const shown = Math.min(p.count, crowd ? 4 : 5);
        const step = crowd ? 8 : 11;
        const ch = crowd ? 38 : 44;
        return (
          <div key={p.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%` }}>
            <div className="relative flex flex-col items-center gap-[4px]" style={{ opacity: p.out ? 0.4 : 1 }}>
              <div className="relative" style={{ width: 22 + shown * step, height: ch }} aria-hidden>
                {Array.from({ length: shown }, (_, k) => (
                  <img
                    key={k}
                    src={backUrl()}
                    alt=""
                    draggable={false}
                    className="absolute top-0 rounded-[4px] [box-shadow:0_2px_4px_rgba(0,0,0,0.45)]"
                    style={{ left: k * step, height: ch, width: ch * 0.7, transform: `rotate(${(k - (shown - 1) / 2) * 7}deg)` }}
                  />
                ))}
              </div>
              <div
                className={`relative flex items-center gap-[5px] rounded-[8px] px-[6px] py-[3px] text-[11px] font-[800] text-white [border:2px_solid_rgba(255,255,255,0.35)] [background:rgba(10,6,30,0.72)] [transition:box-shadow_0.3s,border-color_0.3s] ${turn ? '[border-color:#ffd23a] [box-shadow:0_0_14px_3px_rgba(255,210,58,0.65)]' : ''}`}
              >
                <i className="size-[9px] flex-none rounded-full" style={{ background: p.color }} />
                <span className={`truncate ${crowd ? "max-w-[13vw]" : "max-w-[22vw]"}`}>{p.name.replace(/^Bot /, "")}</span>
                <b className="rounded-[5px] px-[5px] [background:#fff8ec] text-[#1b1d2e] [font-variant-numeric:tabular-nums]">{p.out ? '✕' : p.done ? `${p.place}.` : p.count}</b>
              </div>
              <span className="sr-only">Platz {seat + 1}</span>
            </div>
          </div>
        );
      })}

      {/* the middle: draw pile, open pile, direction */}
      <div className="absolute left-1/2 top-[46%] flex -translate-x-1/2 -translate-y-1/2 items-center gap-[7vmin] [perspective:700px]">
        <button
          type="button"
          disabled={!canDraw}
          onClick={onDraw}
          aria-label={`Nachziehstapel, ${g.drawCount} Karten`}
          className={`relative h-[min(21vmin,128px)] w-[min(15vmin,92px)] appearance-none rounded-[8px] border-0 bg-transparent p-0 [transform:rotateX(18deg)] [transition:transform_0.2s,filter_0.2s] active:scale-95 ${canDraw ? '[filter:drop-shadow(0_0_12px_rgba(255,210,58,0.9))]' : ''}`}
        >
          {[3, 2, 1, 0].map((k) => (
            <img key={k} src={backUrl()} alt="" draggable={false} className="absolute inset-0 size-full rounded-[7px] [box-shadow:0_2px_5px_rgba(0,0,0,0.5)]" style={{ transform: `translate(${-k * 1.4}px, ${-k * 1.8}px)` }} />
          ))}
        </button>
        <div className="relative h-[min(21vmin,128px)] w-[min(15vmin,92px)] [transform:rotateX(18deg)]">
          <AnimatePresence initial={false}>
            {g.top.slice(-4).map((c) => (
              <motion.img
                key={c.id}
                src={faceUrl(c, harsh)}
                alt=""
                draggable={false}
                initial={{ opacity: 0, scale: 1.35, y: 80 }}
                animate={{ opacity: 1, scale: 1, x: shiftX(c.id), y: shiftY(c.id), rotate: tilt(c.id) }}
                exit={{ opacity: 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className="absolute inset-0 size-full rounded-[7px] [box-shadow:0_2px_6px_rgba(0,0,0,0.5)]"
              />
            ))}
          </AnimatePresence>
          {/* the colour in force */}
          <span
            aria-label={`Aktive Farbe: ${COLOR_LABEL[g.activeColor]}`}
            className="absolute -right-[10px] -top-[10px] size-[22px] rounded-full [border:3px_solid_#fff8ec] [box-shadow:0_0_10px_rgba(0,0,0,0.5)]"
            style={{ background: CARD_HEX[g.activeColor] }}
          />
          {g.pending > 0 && (
            <b className="absolute -bottom-[16px] left-1/2 -translate-x-1/2 rounded-[10px] px-[10px] py-[1px] text-[18px] font-[900] italic text-white [background:#e0413a] [border:2px_solid_#fff8ec]">+{g.pending}</b>
          )}
        </div>
      </div>
      {/* direction of play: a ring of two arrows, turning slowly (transform only) */}
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        className={`pointer-events-none absolute left-1/2 top-[46%] size-[min(64vmin,380px)] -translate-x-1/2 -translate-y-1/2 opacity-[0.28] ${g.dir === 1 ? '[animation:fb-flat-spin_24s_linear_infinite]' : '[animation:fb-flat-spin_24s_linear_infinite_reverse]'}`}
      >
        {/* mirrored when the direction flips, so the heads always lead the way they turn */}
        <g key={g.dir} transform={g.dir === 1 ? undefined : "translate(100 0) scale(-1 1)"}>{ARROWS}</g>
      </svg>

      {/* wild card: name a colour, four big quarters over the table */}
      <AnimatePresence>
        {wild && (
          <motion.div
            key="picker"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute left-1/2 top-[46%] grid size-[min(62vmin,340px)] -translate-x-1/2 -translate-y-1/2 grid-cols-2 gap-[6px] rounded-[26px] p-[6px] [background:rgba(10,6,30,0.82)] [box-shadow:0_0_0_2px_rgba(255,255,255,0.4),0_20px_50px_rgba(0,0,0,0.6)]"
          >
            {(['red', 'yellow', 'green', 'blue'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onPickColor(c)}
                aria-label={COLOR_LABEL[c]}
                className="flex flex-col items-center justify-center gap-[2px] rounded-[18px] text-[13px] font-[900] uppercase text-white [border:2px_solid_rgba(255,255,255,0.55)] active:scale-95 [transition:transform_0.12s]"
                style={{ background: CARD_HEX[c] }}
              >
                <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden>
                  <path d={SHAPE[c]} fill="#fff8ec" />
                </svg>
                {COLOR_LABEL[c]}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* my hand: one row, scrolls sideways when it grows (Gnadenlos), playable cards lift */}
      <div className="absolute inset-x-0 bottom-0 [padding-bottom:calc(var(--safe-b,0px)+138px)]">
        <div className="flex overflow-x-auto overflow-y-hidden px-[18px] pb-[6px] pt-[26px] [scrollbar-width:none] [-webkit-overflow-scrolling:touch]">
          <div className="mx-auto flex">
            <AnimatePresence initial={false}>
              {g.hand.map((c, i) => {
                const ok = playable.has(c.id);
                const n = g.hand.length;
                return (
                  <motion.button
                    key={c.id}
                    type="button"
                    layout="position"
                    initial={{ opacity: 0, y: 60 }}
                    animate={{ opacity: 1, y: ok ? -14 : 0, rotate: (i - (n - 1) / 2) * Math.min(3, 18 / n) }}
                    exit={{ opacity: 0, y: -80 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    disabled={!ok}
                    style={{ marginLeft: i === 0 ? 0 : `calc(min(19vmin, 107px) * -${n <= 6 ? 0.12 : n <= 9 ? 0.3 : 0.5})` }}
                    onClick={() => onPlay(c)}
                    aria-label={`${c.color ? COLOR_LABEL[c.color] : 'Wild'} ${c.kind === 'num' ? c.n : c.kind}`}
                    className="relative h-[min(27vmin,150px)] w-[min(19vmin,107px)] flex-none appearance-none border-0 bg-transparent p-0 first:[margin-left:0] [-webkit-tap-highlight-color:transparent]"
                  >
                    <img src={faceUrl(c, harsh)} alt="" draggable={false} className={`size-full rounded-[8px] [box-shadow:0_3px_8px_rgba(0,0,0,0.5)] ${ok ? '[filter:drop-shadow(0_0_8px_rgba(255,210,58,0.85))]' : '[filter:brightness(0.6)_saturate(0.8)]'}`} />
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
