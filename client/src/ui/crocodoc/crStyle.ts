// The look of Crocodoc's screens: the underwater cabin's blues with foam, and lime for the one thing to press.
// Plain Tailwind strings, shared by the lobby and the game.

/** a panel in the cabin's blue */
export const PANEL =
  '[border:2px_solid_#6bdaf6] [background:linear-gradient(165deg,#116693,#064473_60%,#063559)] [color:#eafcff] [box-shadow:0_5px_0_#032740,0_14px_26px_-10px_rgba(3,20,43,0.7),inset_0_2px_2px_rgba(186,255,255,0.22)]';

/** a small button */
export const PILL =
  'inline-flex items-center justify-center gap-[8px] h-[38px] p-[0_16px] rounded-full cursor-pointer [border:2px_solid_#6bdaf6] [background:linear-gradient(180deg,#1a78a8,#0a4f7c)] [color:#eafcff] [font:800_14px/1_system-ui,sans-serif] [box-shadow:0_3px_0_#032740,inset_0_1px_0_rgba(186,255,255,0.3)] [transition:transform_160ms_var(--ease-out),box-shadow_160ms,background-color_160ms] hover:enabled:[transform:translateY(-1px)] active:enabled:[transform:translateY(2px)] active:enabled:[box-shadow:0_1px_0_#032740] disabled:opacity-50 disabled:cursor-default max-[520px]:h-[34px] max-[520px]:p-[0_12px] max-[520px]:text-[13px]';

/** the lime button: the one thing to press now */
export const GO =
  '!border-[#8fd23b] ![background:linear-gradient(#d2ff80,#91dc43)] ![color:#144319] ![box-shadow:0_4px_0_#49871c,inset_0_1px_0_rgba(255,255,255,0.6)] hover:enabled:![background:linear-gradient(#dfff91,#9fe84f)] active:enabled:![box-shadow:0_1px_0_#49871c]';

/** the small caps label above things */
export const LABEL = '[font:800_12px/1_system-ui,sans-serif] [letter-spacing:0.14em] uppercase [color:#95edff]';
