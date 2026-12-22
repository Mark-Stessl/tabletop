// The slim pill in the top right corner of every game: same shape and places, each game's colours.

import type { ReactNode } from 'react';

/**
 * Each game's bar wears the frame and surface of that game's player panel. The colours are --bar-*
 * variables; frames that are built differently override border and shadow. Without a theme: Stadtgold.
 */
export const BAR_THEME = {
  // the cream board-game card with its walnut frame (.game .hud__players)
  // Flutwacht: deep sea in a wooden frame (.game .hud__players)
  mensch: '!rounded-full ![border:5px_solid_transparent] ![background:linear-gradient(#0e3547,#0e3547)_padding-box,repeating-linear-gradient(94deg,#a9693a_0_14px,#9a5c30_14px_19px,#b0713f_19px_37px,#955829_37px_40px)_border-box] ![box-shadow:0_4px_0_#4a2711,0_18px_36px_-18px_rgba(0,0,0,0.8)] [--bar-bg:#0e3547] [--bar-edge:#c98d55] [--bar-ink:#f4ead0]',
  // the green felt card with its gold rim (the panel on the left)
  farbblitz: '!rounded-[18px] [--bar-bg:radial-gradient(120%_140%_at_50%_0%,#1f6a47,#0e3624_80%)] [--bar-deep:#0e3624] [--bar-drop:#3a2415] [--bar-edge:#ffd23a] [--bar-line:#5a3a22] [--bar-ink:#fff3c4]',
  gnadenlos: '!rounded-[18px] [--bar-bg:radial-gradient(120%_140%_at_50%_0%,#4a1712,#170606_80%)] [--bar-deep:#170606] [--bar-drop:#000] [--bar-edge:#f5c518] [--bar-ink:#ffd9a0]',
  // the stump slice in its bark (.hp-board)
  hoppel: '!rounded-[24px] !p-[2px_4px] ![border:4px_solid_transparent] ![background:var(--hp-rings)_padding-box,var(--hp-barkface)_border-box] ![box-shadow:var(--hp-sapwood),0_5px_0_#3f1d0a,0_22px_36px_-18px_rgba(20,10,0,0.75)] [--bar-edge:#9a4f24] [--bar-ink:#4a2611] [--bar-on:#fff6e4]',
  // the cabin's blue with its foam rim (PANEL in crocodoc/crStyle)
  crocodoc: '!rounded-[24px] ![border:2px_solid_#6bdaf6] ![background:linear-gradient(165deg,#116693,#064473_60%,#063559)] ![box-shadow:0_4px_0_#032740,0_10px_24px_rgba(3,20,43,0.5),inset_0_2px_2px_rgba(186,255,255,0.22)] [--bar-edge:#6bdaf6] [--bar-ink:#eafcff] [--bar-on:#144319]',
  // the pine panel with its gold edge (PANEL in eichhoernchen/ecStyle)
  eichhoernchen: '!rounded-[24px] ![border:2px_solid_#c9985a] ![background:linear-gradient(#173f33,#0b261e)] ![box-shadow:0_0_0_2px_#3a2210,0_5px_12px_#20130666] [--bar-bg:linear-gradient(#173f33,#0b261e)] [--bar-edge:#c9985a] [--bar-ink:#fff0cf]',
  // dark castle stone with iron edges and torch light (PANEL in zinnenwacht/zwStyle)
  zinnenwacht: '!rounded-[12px] ![border:2px_solid_#8a929a] ![background:linear-gradient(#33383d,#23272b)] ![box-shadow:0_0_0_2px_#14171a,0_5px_12px_#000a] [--bar-bg:linear-gradient(#33383d,#23272b)] [--bar-edge:#aab0b6] [--bar-ink:#f0e6cf]',
  // the bridge's dark glass with a brass rim and radar green
  seeschlacht: '!rounded-[14px] ![border:2px_solid_#3f9bff] ![background:linear-gradient(165deg,#0b2342,#061427)] ![box-shadow:0_4px_0_#020a16,0_10px_24px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(70,170,255,0.22)] [--bar-edge:#3f9bff] [--bar-ink:#e3f2ff] [--bar-on:#04162e]',
  // the brass plate with the night sky (BRASS)
  orakel: '!rounded-[18px] ![border:1px_solid_#e9c77b] ![background:radial-gradient(130%_130%_at_50%_0%,#2c2364,#100c29_72%)] ![box-shadow:inset_0_1px_0_rgba(255,255,255,0.14),0_0_0_3px_#0c0a22,0_0_0_4px_rgba(233,199,123,0.6),0_16px_30px_-14px_#000] [--bar-edge:#e9c77b] [--bar-ink:#f6dc98]',
  // the plaster tablet with the red rim (PANEL in pecunia/marble)
  pecunia: '!rounded-[12px] ![border:2px_solid_#8c2a1b] ![background:radial-gradient(130%_80%_at_20%_0%,rgba(255,244,214,0.75),transparent_60%),radial-gradient(90%_70%_at_100%_100%,rgba(160,80,30,0.18),transparent_70%),linear-gradient(170deg,#f6e2b8,#e6c38a)] ![box-shadow:0_0_0_3px_#f2be76,0_0_0_5px_#7a2015,0_18px_34px_-16px_rgba(30,6,2,0.85)] [--bar-edge:#8c2a1b] [--bar-ink:#6e1d10] [--bar-on:#ffefc9]',
};

export const BAR_LINE = 'w-[1px] h-[24px] mx-[4px] flex-none opacity-40 [background:var(--bar-edge,#f7d98a)] max-[640px]:mx-[1px]';

export const BAR_ICON =
  'inline-flex items-center justify-center gap-[6px] min-w-[46px] h-[44px] max-[640px]:min-w-[40px] max-[640px]:h-[42px] max-[400px]:min-w-[36px] [&_svg]:size-[22px] p-0 border-0 rounded-full cursor-pointer bg-transparent text-[19px] font-[800] [color:var(--bar-ink,#f7d98a)] [transition:background-color_160ms_var(--ease-out),_transform_160ms_var(--ease-out)] hover:[background:color-mix(in_srgb,var(--bar-ink,#f7d98a)_13%,transparent)] active:[transform:scale(0.95)] aria-[pressed=true]:[color:var(--bar-on,#241a02)] aria-[pressed=true]:[background:var(--bar-edge,#e0ae3a)] aria-[expanded=true]:[background:color-mix(in_srgb,var(--bar-ink,#f7d98a)_20%,transparent)]';

export function CornerBar({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`pointer-events-auto flex items-center gap-[2px] p-[3px_5px] rounded-full [border:2px_solid_var(--bar-line,var(--bar-edge,#e0ae3a))] [color:#fff8ec] [background:var(--bar-bg,linear-gradient(180deg,#1c2b45,#13203a))] [box-shadow:inset_0_0_0_2px_var(--bar-deep,#13203a),inset_0_0_0_3px_color-mix(in_srgb,var(--bar-edge,#f7d98a)_30%,transparent),0_4px_0_var(--bar-drop,#0b1426),0_18px_36px_-18px_rgba(0,0,0,0.85)] max-[640px]:p-[2px_3px] max-[640px]:gap-0 ${className}`}
    >
      {children}
    </div>
  );
}
