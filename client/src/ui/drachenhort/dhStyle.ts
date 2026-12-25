// Drachenhort's look on top of the table: night-castle stone with a bronze edge, ember orange for the buttons.

export const PANEL = '[background:linear-gradient(180deg,#2f2844,#1b1628)] [border:2px_solid_#a98a5c] [box-shadow:0_0_0_3px_#0d0a17,0_18px_36px_-16px_#000] [color:#f6ead2]';
export const PILL =
  'inline-flex items-center justify-center gap-[6px] h-[38px] p-[0_16px] rounded-full cursor-pointer [border:1.5px_solid_#a98a5c] [background:linear-gradient(#3b3355,#241e36)] [box-shadow:0_3px_0_#0d0a17] [color:#f6ead2] [font:800_14px/1_system-ui,sans-serif] [transition:transform_160ms_var(--ease-out),filter_160ms] hover:brightness-125 active:[transform:scale(0.96)]';
export const EMBER =
  'inline-flex items-center justify-center gap-[8px] h-[48px] p-[0_28px] rounded-full cursor-pointer [border:2px_solid_#5a2408] [background:linear-gradient(#ffd07a,#f08a35_55%,#d6601c)] [box-shadow:inset_0_2px_0_#ffe7b8,0_5px_0_#5a2408] [color:#2a1002] [font:900_18px/1_Georgia,serif] [transition:transform_160ms_var(--ease-out),filter_160ms] hover:brightness-110 active:[transform:translateY(3px)] disabled:cursor-default disabled:[filter:grayscale(0.7)_brightness(0.7)] disabled:active:[transform:none]';
export const LABEL = 'text-[11px] font-[800] uppercase [letter-spacing:0.18em] [color:#c9a97a]';
export const TITLE = "[font-family:'Palatino_Linotype',Palatino,Georgia,serif] font-bold [color:#fbeed2] [text-shadow:0_3px_0_#0d0a17]";
export const DH_TOASTER = {
  toast: `flex items-center gap-[12px] w-[min(380px,calc(100vw_-_24px))] p-[11px_22px] rounded-[18px] ${PANEL}`,
  title: '[font:900_16px/1.2_Georgia,serif]',
  description: 'text-[13px] [color:#c9b9a0] [overflow-wrap:anywhere] [word-break:normal]',
  content: 'grid',
  icon: 'flex-none',
};
