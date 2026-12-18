// The look of Seeschlacht's screens: the bridge at night. Dark glass with a brass rim, radar green for
// what is alive, brass for the one thing to press. Plain Tailwind strings, shared by lobby and game.

/** a panel of dark bridge glass */
export const PANEL =
  '[border:1.5px_solid_rgba(70,150,255,0.7)] [background:radial-gradient(120%_150%_at_20%_0%,rgba(70,170,255,0.14),rgba(8,36,38,0.92)_55%,rgba(4,18,22,0.96))] backdrop-blur-[10px] [color:#e3f2ff] [box-shadow:0_14px_30px_-12px_rgba(0,0,0,0.8),inset_0_0_22px_rgba(70,170,255,0.12),inset_0_1px_1px_rgba(255,255,255,0.18)]';

/** a small button */
export const PILL =
  'inline-flex items-center justify-center gap-[8px] h-[38px] p-[0_16px] rounded-[12px] cursor-pointer [border:1.5px_solid_rgba(70,150,255,0.75)] [background:linear-gradient(180deg,rgba(70,170,255,0.2),rgba(10,50,48,0.8))] [color:#eef6ff] [font:800_14px/1_system-ui,sans-serif] [box-shadow:0_3px_0_#020a16,inset_0_0_10px_rgba(70,170,255,0.2)] [transition:transform_200ms_cubic-bezier(0.3,1.5,0.5,1),box-shadow_160ms,background-color_160ms] hover:enabled:[transform:translateY(-1px)] active:enabled:[transform:translateY(2px)] active:enabled:[box-shadow:0_1px_0_#020a16] disabled:opacity-50 disabled:cursor-default max-[520px]:h-[34px] max-[520px]:p-[0_12px] max-[520px]:text-[13px]';

/** the brass button: the one thing to press now */
export const GO =
  '!border-[#7cc4ff] ![background:linear-gradient(#8fd3ff,#3f9bff)] ![color:#04162e] ![box-shadow:0_4px_0_#1b4f94,inset_0_1px_0_rgba(255,255,255,0.6)] hover:enabled:![background:linear-gradient(#bfe6ff,#5aaeff)] active:enabled:![box-shadow:0_1px_0_#1b4f94]';

/** the small caps label above things */
export const LABEL = '[font:800_12px/1_system-ui,sans-serif] [letter-spacing:0.16em] uppercase [color:#8cc8ff]';

/** the Toaster's look on Seeschlacht screens (sonner, unstyled) */
export const SE_TOASTER = {
  toast: `flex items-center gap-[12px] w-[min(380px,calc(100vw_-_24px))] p-[10px_22px_10px_10px] rounded-[16px] ${PANEL}`,
  title: '[font:900_16px/1.2_system-ui,sans-serif]',
  description: 'text-[13px] [color:#a9c7e6] break-all',
  content: 'grid',
  icon: 'flex-none',
};
