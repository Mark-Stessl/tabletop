// Orakel's brass-and-stars look for plates and buttons: a double gold rim on midnight blue, engraved
// corner stars, a glow on hover. (Full class strings, so Tailwind finds them.)

export const BRASS = '![border:1px_solid_#e9c77b] ![background:radial-gradient(130%_130%_at_50%_0%,_#2c2364,_#100c29_72%)] ![box-shadow:inset_0_1px_0_rgba(255,255,255,0.14),_0_0_0_3px_#0c0a22,_0_0_0_4px_rgba(233,199,123,0.6),_0_16px_30px_-14px_#000]';

export const BRASS_BTN = `${BRASS} ![color:#f6dc98] cursor-pointer [transition:box-shadow_0.2s_ease,_color_0.2s_ease,_translate_0.2s_ease] hover:![color:#fff6dd] hover:![box-shadow:inset_0_1px_0_rgba(255,255,255,0.22),_0_0_0_3px_#0c0a22,_0_0_0_4px_#f6dc98,_0_0_24px_0_rgba(246,220,152,0.7)] hover:[translate:0_-1px] active:[translate:0_1px]`;

/** the big gold double rim of the rule book and the final card */
export const BRASS_FRAME = '![border:2px_solid_#e9c77b] ![box-shadow:0_0_0_4px_#0c0a22,_0_0_0_6px_#e9c77b,_0_0_40px_-4px_rgba(233,199,123,0.45),_0_34px_80px_-24px_#000]';

/** four little engraved stars in a plate's corners */
export function CornerStars() {
  return (
    <>
      {['top-[5px] left-[7px]', 'top-[5px] right-[7px]', 'bottom-[5px] left-[7px]', 'bottom-[5px] right-[7px]'].map((at) => (
        <i key={at} className={`absolute ${at} not-italic text-[10px] leading-none [color:#e9c77b] [text-shadow:0_0_8px_rgba(233,199,123,0.9)] pointer-events-none`} aria-hidden>
          ✦
        </i>
      ))}
    </>
  );
}
