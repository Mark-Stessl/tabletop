// Pecunia's look: the tavern's walls. Beige plaster, wall red, ochre gold and chiselled Roman capitals.

/** player colours, in seat order (the same as on the table) */
export const COLORS = ['#c0392b', '#2f6fb8', '#4f7f3a', '#7d4aa0', '#9a7b55', '#cf7a12'];

export const SERIF = "[font-family:'Palatino_Linotype','Book_Antiqua',Palatino,Georgia,serif]";

/** beige plaster like the upper wall of the tavern, used as the background of every panel */
const PLASTER =
  '[background:radial-gradient(130%_80%_at_20%_0%,rgba(255,244,214,0.75),transparent_60%),radial-gradient(90%_70%_at_100%_100%,rgba(160,80,30,0.18),transparent_70%),linear-gradient(170deg,#f6e2b8,#e6c38a)]';

export const PANEL = `rounded-[12px] [border:2px_solid_#8c2a1b] ${PLASTER} [box-shadow:0_0_0_3px_#f2be76,0_0_0_5px_#7a2015,0_18px_34px_-16px_rgba(30,6,2,0.85)] [color:#3a170c]`;

/** every button is a key: it lifts under the mouse, sinks when pressed and clicks (pn-press, see ui/keyPress.ts) */
export const SINK =
  'pn-press cursor-pointer [transition:translate_0.12s_ease,scale_0.12s_ease,box-shadow_0.12s_ease,filter_0.16s_ease] enabled:hover:[translate:0_-2px] enabled:active:[translate:0_4px] enabled:active:[scale:0.94] enabled:active:![box-shadow:0_0_0_transparent]';
const PRESS = `${SINK} hover:[filter:brightness(1.05)] disabled:cursor-default disabled:opacity-45`;

/** a small plaster button */
export const BTN = `inline-flex items-center justify-center gap-[7px] min-h-[40px] px-[16px] rounded-[999px] [border:1px_solid_#8c2a1b] ${PLASTER} ![color:#6e1d10] ![font:700_13px/1.1_var(--font-sans)] [box-shadow:0_2px_0_#8c2a1b,0_8px_16px_-10px_rgba(30,6,2,0.85)] ${PRESS}`;

/** the one important button on a screen: wall red */
export const PRIMARY = `inline-flex items-center justify-center gap-[8px] min-h-[46px] px-[24px] rounded-[999px] [border:1px_solid_#f2be76] [background:linear-gradient(180deg,#b9452c,#8c2a1b_60%,#751f12)] ![color:#ffefc9] ![font:800_15px/1.1_var(--font-sans)] [box-shadow:inset_0_1px_0_rgba(255,226,170,0.45),0_3px_0_#4d130a,0_12px_22px_-10px_rgba(60,10,4,0.9)] ${PRESS}`;

/** the round red X that closes or removes something */
export const CLOSE = `grid place-items-center rounded-full p-0 [border:1px_solid_#f2be76] [background:#8c2a1b] ![color:#ffefc9] [box-shadow:0_3px_0_#4d130a] ${SINK}`;

/** chiselled capitals */
export const CHISEL = `${SERIF} uppercase [letter-spacing:0.16em] [color:#7a2015] [text-shadow:0_1px_0_rgba(255,240,205,0.85)]`;

export const LABEL = '![margin:0] [font:800_11px/1_var(--font-sans)] [letter-spacing:0.18em] uppercase [color:#9a4a1c]';

/** the toasts while Pecunia is on screen */
export const TOAST = '![border:2px_solid_#8c2a1b] ![background:linear-gradient(170deg,#f6e2b8,#e6c38a)] ![color:#3a170c] ![box-shadow:0_0_0_3px_#f2be76,0_12px_26px_-10px_rgba(30,6,2,0.85)] [&_[data-description]]:![color:#6e3a20] [&_[data-icon]]:![color:#8c2a1b]';

/** a mosaic band: gold, purple and marble tesserae */
export function Meander({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`h-[10px] [background:repeating-linear-gradient(90deg,#f2be76_0_10px,#8c2a1b_10px_20px,#e6c38a_20px_24px,#5a150c_24px_34px,#e6c38a_34px_38px)] ${className}`}
    />
  );
}

export function Laurel({ className = 'w-[30px]' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 24" className={`flex-none [color:#c07a28] ${className}`} fill="currentColor">
      <path d="M1 21Q26 20 46 3Q27 22 1 22" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          transform={'translate(' + (9 + i * 7) + ' ' + (21 - i * i * 0.58) + ') rotate(' + -i * 7 + ')'}
          d="M0 0Q-5 -3 -5 -9Q0 -7 0 0M0 1Q7 0 10 3Q4 6 0 1"
        />
      ))}
    </svg>
  );
}

/** a sesterce */
export function Coin({ className = 'size-[18px]' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-grid flex-none place-items-center rounded-full [border:1px_solid_#8a6412] [background:radial-gradient(circle_at_35%_30%,#fff0b8,#d9a935_65%,#a87a18)] [color:#4a3206] [font:800_10px/1_Georgia,serif] ![font-style:normal] ${className}`}
    >
      S
    </span>
  );
}
