// Orakel's own symbols: the sky signs players pick, the four suits, the Orakel orb and the Narr mask.
// Plain SVG paths in currentColor (sized by the parent), shared by the lobby, the HUD and the card faces.

import type { CSSProperties } from 'react';

export type OrSuit = 'wald' | 'stern' | 'feuer' | 'sonne';

export const SUIT_COLOR: Record<OrSuit, string> = {
  wald: '#5cc27a',
  stern: '#5aaeff',
  feuer: '#f0623f',
  sonne: '#f4c04a',
};
export const SUIT_LABEL: Record<OrSuit, string> = { wald: 'Wald', stern: 'Stern', feuer: 'Feuer', sonne: 'Sonne' };

export const SIGN_COLOR: Record<string, string> = {
  moon: '#c9d4ff',
  sun: '#f6c453',
  star: '#7fd4ff',
  comet: '#c99bff',
  flame: '#ff8a65',
  leaf: '#86d99a',
};
export const SIGN_LABEL: Record<string, string> = {
  moon: 'Mond',
  sun: 'Sonne',
  star: 'Stern',
  comet: 'Komet',
  flame: 'Flamme',
  leaf: 'Blatt',
};

export const GLYPH_PATHS: Record<string, string> = {
  // sky signs
  moon: 'M15.5 3.5a9 9 0 1 0 5 15.2A7.5 7.5 0 0 1 15.5 3.5Z',
  sun: 'M12 7.2a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6ZM12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1',
  star: 'M12 1.8 14.2 9.8 22.2 12 14.2 14.2 12 22.2 9.8 14.2 1.8 12 9.8 9.8Z',
  comet: 'M16.5 4.5a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6ZM13.4 11 3 21.5M12.6 8.6 4.5 13M15.6 12.6 11 20.5',
  flame: 'M12 2c1 4 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.2 2.6-5.4.2 2 1 3 2.2 3.4C10.5 8 11 5 12 2Z',
  leaf: 'M20.5 3.5C11 3.5 4.5 8.5 4.5 15.5c0 1.6.4 3 1 4.2C7 13 11 9.5 16 8c-4.4 2.4-7.6 6.2-9 11.2 1.2.8 2.8 1.3 4.5 1.3 6.5 0 9-7 9-17Z',
};
/** filled (true) or stroked (false) */
export const GLYPH_FILLED: Record<string, boolean> = { moon: true, sun: false, star: true, comet: false, flame: true, leaf: true };

function Glyph({ name, style, className }: { name: string; style?: CSSProperties; className?: string }) {
  const filled = GLYPH_FILLED[name] ?? true;
  const d = GLYPH_PATHS[name] ?? GLYPH_PATHS.star!;
  // the sun and comet draw their disc filled and their rays / tail as lines
  const [disc, ...rest] = name === 'sun' || name === 'comet' ? d.split('M').filter(Boolean).map((x) => 'M' + x) : [d];
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" className={className} style={style} aria-hidden>
      {filled ? (
        <path d={d} fill="currentColor" />
      ) : (
        <>
          <path d={disc} fill="currentColor" />
          <path d={rest.join(' ')} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function SignIcon({ sign, colored = true }: { sign: string; colored?: boolean }) {
  return <Glyph name={sign} style={colored ? { color: SIGN_COLOR[sign] } : undefined} />;
}

/** suit symbols: Wald = leaf, Stern = star, Feuer = flame, Sonne = sun */
export const SUIT_GLYPH: Record<OrSuit, string> = { wald: 'leaf', stern: 'star', feuer: 'flame', sonne: 'sun' };
export function SuitIcon({ suit, colored = true }: { suit: OrSuit; colored?: boolean }) {
  return <Glyph name={SUIT_GLYPH[suit]} style={colored ? { color: SUIT_COLOR[suit] } : undefined} />;
}

/** the Orakel: a glowing orb in a ring (also the game's logo) */
export function OrakelOrb() {
  return (
    <svg viewBox="0 0 32 32" width="70%" height="70%" aria-hidden>
      <circle cx="16" cy="16" r="8.5" fill="currentColor" opacity="0.95" />
      <ellipse cx="16" cy="16" rx="14" ry="4.6" fill="none" stroke="currentColor" strokeWidth="1.6" transform="rotate(-18 16 16)" />
      <circle cx="13.2" cy="13" r="2.4" fill="#fff" opacity="0.55" />
    </svg>
  );
}

/** the Narr: a two-pointed fool's cap */
export function NarrMask() {
  return (
    <svg viewBox="0 0 32 32" width="70%" height="70%" aria-hidden>
      <path d="M5 24c2-8 4-14 3-19 3 3 6 8 8 12 2-4 5-9 8-12-1 5 1 11 3 19Z" fill="currentColor" />
      <circle cx="8" cy="4.5" r="2" fill="currentColor" />
      <circle cx="24" cy="4.5" r="2" fill="currentColor" />
      <rect x="4" y="24" width="24" height="3.6" rx="1.8" fill="currentColor" opacity="0.8" />
    </svg>
  );
}
