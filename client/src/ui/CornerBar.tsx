// The slim pill in the top right corner of every game: same shape and places, each game's colours.

import type { ReactNode } from 'react';

/** colours per game, set as --bar-* variables (without one: Stadtgold's navy and gold) */
export const BAR_THEME = {
  mensch: '[--bar-bg:linear-gradient(180deg,#6b4226,#432610)] [--bar-deep:#4a2b13] [--bar-drop:#2a1505] [--bar-edge:#d9a866] [--bar-ink:#ffe7b8]',
  farbblitz: '[--bar-bg:linear-gradient(180deg,#1f6a47,#0e3624)] [--bar-deep:#0e3624] [--bar-drop:#3a2415] [--bar-edge:#ffd23a] [--bar-ink:#fff3c4]',
  gnadenlos: '[--bar-bg:linear-gradient(180deg,#4a1712,#170606)] [--bar-deep:#170606] [--bar-drop:#000] [--bar-edge:#f5c518] [--bar-ink:#ffd9a0]',
  hoppel: '[--bar-bg:linear-gradient(180deg,#8e4c24,#5a2c12)] [--bar-deep:#6e3517] [--bar-drop:#3f1d0a] [--bar-edge:#eab676] [--bar-ink:#fff1d6]',
  orakel: '[--bar-bg:radial-gradient(130%_130%_at_50%_0%,#2c2364,#100c29_72%)] [--bar-deep:#100c29] [--bar-drop:#0c0a22] [--bar-edge:#e9c77b] [--bar-ink:#f6dc98]',
  pecunia: '[--bar-bg:linear-gradient(170deg,#f6e2b8,#e6c38a)] [--bar-deep:#efd5a5] [--bar-drop:#5c1c10] [--bar-edge:#8c2a1b] [--bar-ink:#6e1d10] [--bar-on:#ffefc9]',
};

export const BAR_LINE = 'w-[1px] h-[22px] mx-[6px] flex-none opacity-40 [background:var(--bar-edge,#f7d98a)] max-[640px]:mx-[2px]';

export const BAR_ICON =
  'inline-flex items-center justify-center gap-[6px] min-w-[40px] h-[38px] p-0 border-0 rounded-full cursor-pointer bg-transparent text-[15px] font-[800] [color:var(--bar-ink,#f7d98a)] [transition:background-color_160ms_var(--ease-out),_transform_160ms_var(--ease-out)] hover:[background:color-mix(in_srgb,var(--bar-ink,#f7d98a)_13%,transparent)] active:[transform:scale(0.95)] aria-[pressed=true]:[color:var(--bar-on,#241a02)] aria-[pressed=true]:[background:var(--bar-edge,#e0ae3a)] aria-[expanded=true]:[background:color-mix(in_srgb,var(--bar-ink,#f7d98a)_20%,transparent)]';

export function CornerBar({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`pointer-events-auto flex items-center gap-[4px] p-[7px_10px] rounded-full [border:2px_solid_var(--bar-edge,#e0ae3a)] [color:#fff8ec] [background:var(--bar-bg,linear-gradient(180deg,#1c2b45,#13203a))] [box-shadow:inset_0_0_0_3px_var(--bar-deep,#13203a),inset_0_0_0_4px_color-mix(in_srgb,var(--bar-edge,#f7d98a)_30%,transparent),0_4px_0_var(--bar-drop,#0b1426),0_18px_36px_-18px_rgba(0,0,0,0.85)] max-[640px]:p-[5px_6px] max-[640px]:gap-[1px] ${className}`}
    >
      {children}
    </div>
  );
}
