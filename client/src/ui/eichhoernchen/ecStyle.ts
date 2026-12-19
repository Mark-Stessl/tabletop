// The look of Eichhörnchenalarm's screens: pine green panels with a light-wood edge, and a wooden button for the one
// thing to press. Plain Tailwind strings, shared by the lobby and the game.

/** a panel in pine green */
export const PINE = '[background:linear-gradient(#173f33,#0b261e)] [border:2px_solid_#c9985a] [box-shadow:0_0_0_2px_#3a2210,0_5px_12px_#20130666] [color:#fff0cf]';

export const PANEL = `${PINE} backdrop-blur-[6px]`;

/** a small button */
export const PILL =
  'inline-flex items-center justify-center gap-[8px] h-[38px] p-[0_16px] rounded-full cursor-pointer [border:2px_solid_#c9985a] [background:linear-gradient(#173f33,#0b261e)] [color:#fff0cf] [font:800_14px/1_system-ui,sans-serif] [box-shadow:0_3px_0_#3a2210] [transition:transform_220ms_cubic-bezier(0.3,1.5,0.5,1),filter_160ms] hover:enabled:[transform:translateY(-1px)] hover:enabled:brightness-125 active:enabled:[transform:translateY(2px)] disabled:opacity-50 disabled:cursor-default max-[520px]:h-[34px] max-[520px]:p-[0_12px] max-[520px]:text-[13px]';

/** the wooden button: the one thing to press now (grain comes from WoodButton) */
export const GO =
  '!border-[#4a2a12] ![background:linear-gradient(#d39a5c,#b9783e_45%,#7d4a22)] ![color:#fff0cf] ![text-shadow:0_2px_0_#2e1a0c] ![box-shadow:inset_0_2px_0_#f3c88f,inset_0_-3px_0_#5a3416,0_5px_0_#4a2a12,0_10px_10px_#0008] hover:enabled:brightness-110 active:enabled:![box-shadow:inset_0_3px_0_#5a3416,0_0_0_#4a2a12,0_3px_5px_#0008]';

/** the small caps label above things */
export const LABEL = '[font:800_12px/1_system-ui,sans-serif] [letter-spacing:0.14em] uppercase [color:#e9c796]';

/** the colours of the three branch colours (Rot, Blau, Orange): face, light, dark */
export const EC_TINTS = [
  { face: '#d6453a', light: '#e8665a', dark: '#8e241c' },
  { face: '#2b86d4', light: '#4a9fe6', dark: '#175a96' },
  { face: '#e08a2e', light: '#eda24e', dark: '#9a5a14' },
] as const;

/** "ziehe einen roten Ast" */
export const EC_ADJ = ['roten', 'blauen', 'orangenen'] as const;

/** the Toaster's look on Eichhörnchenalarm screens (sonner, unstyled) */
export const EC_TOASTER = {
  toast: `flex items-center gap-[12px] w-[min(380px,calc(100vw_-_24px))] p-[10px_22px_10px_10px] rounded-full ${PANEL}`,
  title: '[font:900_16px/1.2_system-ui,sans-serif]',
  description: 'text-[13px] [color:#e9c796] break-all',
  content: 'grid',
  icon: 'flex-none',
};
