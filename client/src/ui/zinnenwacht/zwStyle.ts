// The look of Zinnenwacht's screens: dark castle stone with iron edges and torch-orange for the one thing to press.
// Plain Tailwind strings, shared by the lobby and the game.

const COURSES = '[background-image:repeating-linear-gradient(0deg,transparent_0_26px,rgba(0,0,0,0.22)_26px_28px)]';

/** a panel of stone */
export const STONE = `[background-color:#2b2f33] ${COURSES} [border:2px_solid_#6c747c] [box-shadow:0_0_0_2px_#14171a,0_6px_14px_#000a,inset_0_0_34px_rgba(0,0,0,0.55)] [color:#e6e2d6]`;

export const PANEL = `${STONE} backdrop-blur-[6px]`;

/** a small button */
export const PILL =
  'inline-flex items-center justify-center gap-[8px] h-[38px] p-[0_16px] rounded-[10px] cursor-pointer [border:2px_solid_#8a929a] [background:linear-gradient(#41474d,#2f3438)] [color:#f0e6cf] [font:800_14px/1_system-ui,sans-serif] [box-shadow:0_3px_0_#0c0e10] [transition:transform_220ms_cubic-bezier(0.3,1.5,0.5,1),filter_160ms] hover:enabled:[transform:translateY(-1px)] hover:enabled:brightness-125 active:enabled:[transform:translateY(2px)] disabled:opacity-50 disabled:cursor-default aria-pressed:![border-color:#aab0b6] aria-pressed:![color:#eceef0] max-[520px]:h-[34px] max-[520px]:p-[0_12px] max-[520px]:text-[13px]';

/** the torch-orange button: the one thing to press now */
export const GO =
  '!border-[#dfe3e6] ![background:linear-gradient(#c9ced3,#aab0b6_45%,#7d848b)] ![color:#15181a] ![text-shadow:0_1px_0_rgba(255,255,255,0.6)] ![box-shadow:inset_0_2px_0_#f4f6f7,inset_0_-3px_0_#5d636a,0_5px_0_#40454a,0_10px_10px_#0008] hover:enabled:brightness-110 active:enabled:![box-shadow:inset_0_3px_0_#5d636a,0_0_0_#40454a,0_3px_5px_#0008]';

/** the small caps label above things */
export const LABEL = '[font:800_12px/1_system-ui,sans-serif] [letter-spacing:0.16em] uppercase [color:#aab0b6]';

export const TITLE = '[font:900_30px/1.1_Georgia,serif] [letter-spacing:0.14em] [color:#f0e6cf] [text-shadow:0_2px_0_#000]';

/** the Toaster's look on Zinnenwacht screens (sonner, unstyled) */
export const ZW_TOASTER = {
  toast: `flex items-center gap-[12px] w-[min(380px,calc(100vw_-_24px))] p-[10px_22px_10px_10px] rounded-[14px] ${PANEL}`,
  title: '[font:900_16px/1.2_Georgia,serif]',
  description: 'text-[13px] [color:#c9c3b2] [overflow-wrap:anywhere] [word-break:normal]',
  content: 'grid',
  icon: 'flex-none',
};
