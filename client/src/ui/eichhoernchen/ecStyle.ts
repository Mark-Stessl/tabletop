// The look of Eichhörnchenalarm's screens: pine green panels with a gold edge, and gold for the one thing to press.
// Plain Tailwind strings, shared by the lobby and the game.

/** a panel in pine green */
export const PINE = '[background:linear-gradient(#214e3d,#0c3028)] [border:2px_solid_#edbe73] [box-shadow:0_0_0_2px_#432617,0_5px_12px_#20130666] [color:#fff5d8]';

export const PANEL = `${PINE} backdrop-blur-[6px]`;

/** a small button */
export const PILL =
  'inline-flex items-center justify-center gap-[8px] h-[38px] p-[0_16px] rounded-full cursor-pointer [border:2px_solid_#edbe73] [background:linear-gradient(#214e3d,#0c3028)] [color:#fff5d8] [font:800_14px/1_system-ui,sans-serif] [box-shadow:0_3px_0_#432617] [transition:transform_220ms_cubic-bezier(0.3,1.5,0.5,1),filter_160ms] hover:enabled:[transform:translateY(-1px)] hover:enabled:brightness-125 active:enabled:[transform:translateY(2px)] disabled:opacity-50 disabled:cursor-default max-[520px]:h-[34px] max-[520px]:p-[0_12px] max-[520px]:text-[13px]';

/** the gold button: the one thing to press now */
export const GO =
  '!border-[#693614] ![background:linear-gradient(#ffdf79,#f7a832)] ![color:#502711] ![box-shadow:0_3px_0_#8f481b,inset_0_2px_0_#fff3b6] hover:enabled:brightness-110 active:enabled:![box-shadow:0_0_0_#8f481b,inset_0_2px_0_#fff3b6]';

/** the small caps label above things */
export const LABEL = '[font:800_12px/1_system-ui,sans-serif] [letter-spacing:0.14em] uppercase [color:#ffd475]';

/** the Toaster's look on Eichhörnchenalarm screens (sonner, unstyled) */
export const EC_TOASTER = {
  toast: `flex items-center gap-[12px] w-[min(380px,calc(100vw_-_24px))] p-[10px_22px_10px_10px] rounded-full ${PANEL}`,
  title: '[font:900_16px/1.2_system-ui,sans-serif]',
  description: 'text-[13px] [color:#ffe3a3] break-all',
  content: 'grid',
  icon: 'flex-none',
};
