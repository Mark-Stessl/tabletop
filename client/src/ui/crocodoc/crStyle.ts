// The look of Crocodoc's screens: the underwater cabin's blues with foam, and lime for the one thing to press.
// Plain Tailwind strings, shared by the lobby and the game.

/** a panel in the cabin's blue */
export const PANEL =
  '[border:1.5px_solid_rgba(190,245,255,0.6)] [background:radial-gradient(120%_150%_at_22%_6%,rgba(255,255,255,0.28),rgba(10,92,140,0.8)_52%,rgba(5,52,92,0.93))] backdrop-blur-[10px] [color:#eafcff] [box-shadow:0_14px_30px_-12px_rgba(3,20,43,0.75),inset_0_0_20px_rgba(150,240,255,0.22),inset_0_2px_2px_rgba(255,255,255,0.35)]';

/** a small button */
export const PILL =
  'inline-flex items-center justify-center gap-[8px] h-[38px] p-[0_16px] rounded-full cursor-pointer [border:1.5px_solid_rgba(200,248,255,0.75)] [background:radial-gradient(120%_160%_at_28%_8%,rgba(255,255,255,0.5),rgba(40,150,200,0.55)_55%,rgba(10,80,130,0.7))] [color:#f2fdff] [font:800_14px/1_system-ui,sans-serif] [box-shadow:0_4px_10px_-4px_rgba(3,20,43,0.7),inset_0_0_10px_rgba(190,250,255,0.35)] [transition:transform_220ms_cubic-bezier(0.3,1.5,0.5,1),box-shadow_160ms,background-color_160ms] hover:enabled:[transform:scale(1.05)] active:enabled:[transform:scale(0.96)] disabled:opacity-50 disabled:cursor-default max-[520px]:h-[34px] max-[520px]:p-[0_12px] max-[520px]:text-[13px]';

/** the lime button: the one thing to press now */
export const GO =
  '!border-[#8fd23b] ![background:linear-gradient(#d2ff80,#91dc43)] ![color:#144319] ![box-shadow:0_4px_0_#49871c,inset_0_1px_0_rgba(255,255,255,0.6)] hover:enabled:![background:linear-gradient(#dfff91,#9fe84f)] active:enabled:![box-shadow:0_1px_0_#49871c]';

/** the small caps label above things */
export const LABEL = '[font:800_12px/1_system-ui,sans-serif] [letter-spacing:0.14em] uppercase [color:#95edff]';

/** the Toaster's look on Crocodoc screens (sonner, unstyled): a water-glass pill */
export const CR_TOASTER = {
  toast: `flex items-center gap-[12px] w-[min(380px,calc(100vw_-_24px))] p-[10px_22px_10px_10px] rounded-full ${PANEL}`,
  title: '[font:900_16px/1.2_system-ui,sans-serif]',
  description: 'text-[13px] [color:#bfe9f5] break-all',
  content: 'grid',
  icon: 'flex-none',
};
