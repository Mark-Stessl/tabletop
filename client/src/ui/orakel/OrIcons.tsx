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

/** the twelve signs of the zodiac, coloured by element (fire, earth, air, water) */
export const SIGN_COLOR: Record<string, string> = {
  aries: '#ff7a59',
  taurus: '#9fd47a',
  gemini: '#ffe08a',
  cancer: '#8fd8ff',
  leo: '#ffb347',
  virgo: '#6fcf97',
  libra: '#f3b7ff',
  scorpio: '#5fa8ff',
  sagittarius: '#ff6f91',
  capricorn: '#c9b98a',
  aquarius: '#a8b8ff',
  pisces: '#5fe0d0',
};
export const SIGN_LABEL: Record<string, string> = {
  aries: 'Widder',
  taurus: 'Stier',
  gemini: 'Zwillinge',
  cancer: 'Krebs',
  leo: 'Löwe',
  virgo: 'Jungfrau',
  libra: 'Waage',
  scorpio: 'Skorpion',
  sagittarius: 'Schütze',
  capricorn: 'Steinbock',
  aquarius: 'Wassermann',
  pisces: 'Fische',
};

export const GLYPH_PATHS: Record<string, string> = {
  // sky signs
  moon: 'M15.5 3.5a9 9 0 1 0 5 15.2A7.5 7.5 0 0 1 15.5 3.5Z',
  sun: 'M12 7.2a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6ZM12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1',
  star: 'M12 1.8 14.2 9.8 22.2 12 14.2 14.2 12 22.2 9.8 14.2 1.8 12 9.8 9.8Z',
  comet: 'M16.5 4.5a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6ZM13.4 11 3 21.5M12.6 8.6 4.5 13M15.6 12.6 11 20.5',
  flame: 'M12 2c1 4 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.2 2.6-5.4.2 2 1 3 2.2 3.4C10.5 8 11 5 12 2Z',
  leaf: 'M20.5 3.5C11 3.5 4.5 8.5 4.5 15.5c0 1.6.4 3 1 4.2C7 13 11 9.5 16 8c-4.4 2.4-7.6 6.2-9 11.2 1.2.8 2.8 1.3 4.5 1.3 6.5 0 9-7 9-17Z',
  // zodiac (drawn as lines)
  aries: 'M12 21V10C12 5.5 10 3 7 3S3 5 3 7.5 4.8 11 6.5 11M12 10c0-4.5 2-7 5-7s4 2 4 4.5-1.8 3.5-3.5 3.5',
  taurus: 'M12 9.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11ZM3 3c1 4 4.5 6.5 9 6.5S20 7 21 3',
  gemini: 'M4 3.5c5 1.6 11 1.6 16 0M4 20.5c5-1.6 11-1.6 16 0M8.5 4.7v14.6M15.5 4.7v14.6',
  cancer: 'M20 8.5C17.5 5.2 13.5 4 9.5 4.8M4 15.5c2.5 3.3 6.5 4.5 10.5 3.7M6.5 5.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM17.5 12.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z',
  leo: 'M4 16.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0ZM10 16.5C10 12 6.5 9.5 6.5 6.5a4 4 0 0 1 8 0c0 4-3 7-3 11 0 2 1.4 3.5 3.4 3.5 1.8 0 3-1 4-2.5',
  virgo: 'M3 6c1.4 0 2 1 2 2.5V18M5 8.5c0-2 1.2-3 2.7-3s2.8 1 2.8 3V18M10.5 8.5c0-2 1.2-3 2.7-3S16 6.5 16 8.5V15c0 3 1.8 5 4.5 5.5M16 14.5c1.5-1.8 4.5-1.4 4.5 1s-2.3 3.8-4.5 4.3',
  libra: 'M3 20h18M3 16h5.2a5 5 0 1 1 7.6 0H21',
  scorpio: 'M3 6c1.4 0 2 1 2 2.5V18M5 8.5c0-2 1.2-3 2.7-3s2.8 1 2.8 3V18M10.5 8.5c0-2 1.2-3 2.7-3S16 6.5 16 8.5V17c0 1.5 1 2.5 2.5 2.5H21M18.6 17.1l2.4 2.4-2.4 2.4',
  sagittarius: 'M4 20 20 4M12 4h8v8M6.5 11.5l6 6',
  capricorn: 'M3 5c2 0 3 1.5 3.5 3.5L9 19l3.5-12c.5-2 1.5-3 3-3S18 5.5 18 7v9.5a2.5 2.5 0 1 0 2.5-2.5H18',
  aquarius: 'M3 9.5l3-3 3 3 3-3 3 3 3-3 3 3M3 16.5l3-3 3 3 3-3 3 3 3-3 3 3',
  pisces: 'M5.5 3c3.8 4.2 3.8 13.8 0 18M18.5 3c-3.8 4.2-3.8 13.8 0 18M4 12h16',
};
/** how a glyph is drawn: filled, a filled disc with line rays (sun), or only lines (zodiac) */
export type GlyphMode = 'fill' | 'disc' | 'line';
export function glyphMode(name: string): GlyphMode {
  if (name === 'sun' || name === 'comet') return 'disc';
  if (name in SIGN_LABEL) return 'line';
  return 'fill';
}

function Glyph({ name, style, className }: { name: string; style?: CSSProperties; className?: string }) {
  const mode = glyphMode(name);
  const d = GLYPH_PATHS[name] ?? GLYPH_PATHS.star!;
  const [disc, ...rest] = mode === 'disc' ? d.split('M').filter(Boolean).map((x) => 'M' + x) : [d];
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" className={className} style={style} aria-hidden>
      {mode === 'fill' && <path d={d} fill="currentColor" />}
      {mode === 'line' && <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
      {mode === 'disc' && (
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
