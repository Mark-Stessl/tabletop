// Small illustrated portraits of the 16 Stadtgold characters: the character in its own colours on a
// cream plate, ringed in the player's seat colour (so the chip still says "whose" at a glance).
// The 3D scene and the lobby preview render the real animated figures.

import type { ReactNode } from 'react';
import type { SgToken } from '@tabletop/shared';
import { TOKEN_NAME } from './sg';

/** outline used by every portrait */
const INK = '#2b2118';
const O = { stroke: INK, strokeWidth: 0.9, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const L = { fill: 'none', stroke: INK, strokeWidth: 0.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const eye = (cx: number, cy: number, r = 0.85) => <circle cx={cx} cy={cy} r={r} fill={INK} />;
const shine = (cx: number, cy: number) => <circle cx={cx} cy={cy} r={0.32} fill="#fff" />;

const GLYPH: Record<SgToken, ReactNode> = {
  traveler: (
    <>
      <path d="M7 21c.5-3 2.4-4.6 5-4.6s4.5 1.6 5 4.6Z" fill="#6f8f6a" {...O} />
      <circle cx="12" cy="12.6" r="4.2" fill="#f1c9a5" {...O} />
      <ellipse cx="12" cy="9.3" rx="7.4" ry="1.6" fill="#5b3a29" {...O} />
      <path d="M8.4 9.2c0-2.8 1.5-4.4 3.6-4.4s3.6 1.6 3.6 4.4Z" fill="#6d4834" {...O} />
      <path d="M8.6 8.3h6.8" stroke="#c99a3c" strokeWidth="1.1" />
      {eye(10.5, 12.8, 0.6)}
      {eye(13.5, 12.8, 0.6)}
      <path d="M10.9 14.7c.7.5 1.5.5 2.2 0" {...L} />
    </>
  ),
  polarBear: (
    <>
      <circle cx="7.2" cy="7.6" r="2.3" fill="#f4f4f0" {...O} />
      <circle cx="16.8" cy="7.6" r="2.3" fill="#f4f4f0" {...O} />
      <circle cx="7.2" cy="7.6" r="1" fill="#d9d4c7" />
      <circle cx="16.8" cy="7.6" r="1" fill="#d9d4c7" />
      <ellipse cx="12" cy="13.2" rx="6.6" ry="6" fill="#f4f4f0" {...O} />
      <ellipse cx="12" cy="15.4" rx="2.9" ry="2.2" fill="#e6e1d4" {...O} />
      <ellipse cx="12" cy="14.6" rx="1.1" ry=".8" fill={INK} />
      {eye(9.6, 11.8)}
      {eye(14.4, 11.8)}
    </>
  ),
  robot: (
    <>
      <path d="M12 6.4V4.2" {...L} />
      <circle cx="12" cy="3.6" r="1.2" fill="#e74c3c" {...O} />
      <rect x="5.6" y="6.4" width="12.8" height="11.6" rx="2.6" fill="#b8c2cc" {...O} />
      <rect x="4.2" y="10" width="1.6" height="4" rx=".6" fill="#8d98a3" {...O} />
      <rect x="18.2" y="10" width="1.6" height="4" rx=".6" fill="#8d98a3" {...O} />
      <rect x="7.6" y="9" width="8.8" height="4.4" rx="2.2" fill="#24313d" {...O} />
      <circle cx="10" cy="11.2" r="1" fill="#4fd1ff" />
      <circle cx="14" cy="11.2" r="1" fill="#4fd1ff" />
      <path d="M9.4 15.6h5.2" stroke="#6b7680" strokeWidth="1.1" strokeLinecap="round" strokeDasharray="1 .9" />
    </>
  ),
  snake: (
    <>
      <ellipse cx="12" cy="18" rx="7" ry="2.6" fill="#3f9a47" {...O} />
      <ellipse cx="12" cy="15" rx="5.2" ry="2.2" fill="#4caf50" {...O} />
      <path d="M14.5 14.6c1.6-1.6 1.2-4.2-.4-5.4" fill="none" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />
      <path d="M14.5 14.6c1.6-1.6 1.2-4.2-.4-5.4" fill="none" stroke="#5cbf62" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="12.4" cy="8" rx="3.3" ry="2.6" fill="#66bb6a" {...O} />
      <path d="M9.4 8.6 7.6 9.4m1.8-.8-1.6-.2" stroke="#d64541" strokeWidth=".7" strokeLinecap="round" />
      {eye(12, 7.2, 0.65)}
      {eye(14.2, 7.4, 0.65)}
      <path d="M8.4 17.6c1.2.6 2.4.6 3.6 0m1.4.6c1 .5 2 .4 3-.2" stroke="#2f7a37" strokeWidth=".8" fill="none" strokeLinecap="round" />
    </>
  ),
  beerMug: (
    <>
      <path d="M16.6 10.4h1.4a2.4 2.4 0 0 1 2.4 2.4v1.8a2.4 2.4 0 0 1-2.4 2.4h-1.4" fill="none" stroke={INK} strokeWidth="2.6" />
      <path d="M16.6 10.4h1.4a2.4 2.4 0 0 1 2.4 2.4v1.8a2.4 2.4 0 0 1-2.4 2.4h-1.4" fill="none" stroke="#c98d18" strokeWidth="1.2" />
      <path d="M5.6 8.4h11v10.4a1.8 1.8 0 0 1-1.8 1.8H7.4a1.8 1.8 0 0 1-1.8-1.8Z" fill="#e0a526" {...O} />
      <path d="M8.6 11v6.8M11.1 11v6.8M13.6 11v6.8" stroke="#f3c552" strokeWidth="1" strokeLinecap="round" />
      <path d="M4.9 8.8c-.3-2 1.3-3.4 3-2.8.6-1.5 3-2 4.3-.6 1.4-.9 3.6-.2 3.7 1.6 1 .2 1.6.9 1.4 1.8Z" fill="#fffaf0" {...O} />
      {eye(9.6, 13.6, 0.6)}
      {eye(12.6, 13.6, 0.6)}
      <path d="M10.4 15.4c.5.4 1.2.4 1.7 0" {...L} />
    </>
  ),
  redhead: (
    <>
      <path d="M5.2 18.6c-1-4.8-.2-9 2.4-11.2 2.6-2.2 6.2-2.2 8.8 0 2.6 2.2 3.4 6.4 2.4 11.2-1.2-1-2-1.2-3-1.4V12H8.2v5.2c-1 .2-1.8.4-3 1.4Z" fill="#d2462a" {...O} />
      <circle cx="12" cy="13" r="4.4" fill="#f1c9a5" {...O} />
      <path d="M7.6 11.6c1.6-.2 3.6-1.2 4.8-3 1 1.6 2.4 2.6 4 3-.4-2.6-2-4.4-4.4-4.4S7.9 9 7.6 11.6Z" fill="#d2462a" {...O} />
      {eye(10.4, 13.4, 0.6)}
      {eye(13.6, 13.4, 0.6)}
      <circle cx="9.6" cy="14.8" r=".7" fill="#f0a08a" />
      <circle cx="14.4" cy="14.8" r=".7" fill="#f0a08a" />
      <path d="M11 15.8c.6.4 1.4.4 2 0" {...L} />
    </>
  ),
  motorcycle: (
    <>
      <circle cx="6.4" cy="16" r="3.4" fill="#2b2b2b" {...O} />
      <circle cx="17.6" cy="16" r="3.4" fill="#2b2b2b" {...O} />
      <circle cx="6.4" cy="16" r="1.3" fill="#b9bec4" />
      <circle cx="17.6" cy="16" r="1.3" fill="#b9bec4" />
      <path d="M6.4 16 9.6 11h6l2 5" fill="none" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.6 12.4c.4-2 1.8-3 3.8-3h2.8c1.4 0 2 .8 2 1.8l-.8 2.2h-6Z" fill="#c0392b" {...O} />
      <path d="M15.6 8.2h2.2l1.2 2.6" fill="none" stroke="#9aa0a6" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M9.6 9.6h3.4" stroke="#5a1d16" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="18.9" cy="11" r=".9" fill="#ffd66b" {...O} />
    </>
  ),
  badger: (
    <>
      <path d="M4.6 12.6c0-4.4 3.2-7.2 7.4-7.2s7.4 2.8 7.4 7.2c0 3.8-3.4 6.4-7.4 6.4s-7.4-2.6-7.4-6.4Z" fill="#3a3a3a" {...O} />
      <path d="M12 5.4c-1.3 0-2 .9-2 2.4v5.4c0 1.6.9 2.6 2 2.6s2-1 2-2.6V7.8c0-1.5-.7-2.4-2-2.4Z" fill="#f2f2f2" />
      <path d="M5.6 9.6c1.4-.6 2.6-.2 3.4.8M18.4 9.6c-1.4-.6-2.6-.2-3.4.8" stroke="#f2f2f2" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <circle cx="8.4" cy="12.4" r="1" fill="#f2f2f2" />
      <circle cx="15.6" cy="12.4" r="1" fill="#f2f2f2" />
      {eye(8.4, 12.4, 0.55)}
      {eye(15.6, 12.4, 0.55)}
      <ellipse cx="12" cy="16.2" rx="1.3" ry=".9" fill="#111" />
    </>
  ),
  capybara: (
    <>
      <circle cx="7.6" cy="7.4" r="1.4" fill="#7a5230" {...O} />
      <circle cx="16.4" cy="7.4" r="1.4" fill="#7a5230" {...O} />
      <rect x="4.6" y="7" width="14.8" height="12" rx="5.6" fill="#9c6b3f" {...O} />
      <rect x="7.6" y="12.6" width="8.8" height="5.4" rx="2.7" fill="#8a5c34" {...O} />
      <ellipse cx="10.6" cy="14.4" rx=".55" ry=".8" fill={INK} />
      <ellipse cx="13.4" cy="14.4" rx=".55" ry=".8" fill={INK} />
      <path d="M8.2 10.6h1.8M14 10.6h1.8" stroke={INK} strokeWidth="1" strokeLinecap="round" />
      <circle cx="17.2" cy="5.6" r="1.5" fill="#f2a83b" {...O} />
      <path d="M17.2 4.1v-.8" stroke="#3c8d5a" strokeWidth="1" strokeLinecap="round" />
    </>
  ),
  raccoon: (
    <>
      <path d="M5.4 4.8 8.6 9 5 10.4ZM18.6 4.8 15.4 9l3.6 1.4Z" fill="#6d6d6d" {...O} />
      <path d="M4.6 12.2c0-3.8 3.2-5.8 7.4-5.8s7.4 2 7.4 5.8c0 3.2-3.2 5.8-7.4 5.8s-7.4-2.6-7.4-5.8Z" fill="#8d8d8d" {...O} />
      <path d="M5.6 11.2c1.6-1.4 4-1.6 6.4-.2 2.4-1.4 4.8-1.2 6.4.2-.8 2-3.4 2.4-6.4 1.2-3 1.2-5.6.8-6.4-1.2Z" fill="#2b2b2b" />
      <ellipse cx="12" cy="15" rx="3" ry="2" fill="#e8e4dc" {...O} />
      {shine(9.2, 11.6)}
      {shine(14.8, 11.6)}
      <ellipse cx="12" cy="14.3" rx=".9" ry=".6" fill={INK} />
      <path d="m10.6 18 1.4 1.2 1.4-1.2-.5 3.2h-1.8Z" fill="#2f6f9f" {...O} />
    </>
  ),
  frog: (
    <>
      <circle cx="8" cy="8.4" r="2.7" fill="#5cb85c" {...O} />
      <circle cx="16" cy="8.4" r="2.7" fill="#5cb85c" {...O} />
      <circle cx="8" cy="8.4" r="1.5" fill="#fff" />
      <circle cx="16" cy="8.4" r="1.5" fill="#fff" />
      {eye(8.2, 8.6, 0.8)}
      {eye(15.8, 8.6, 0.8)}
      <path d="M4 14.4c0-3.4 3.6-5 8-5s8 1.6 8 5c0 3.2-3.6 5-8 5s-8-1.8-8-5Z" fill="#5cb85c" {...O} />
      <path d="M6.4 14.6c2.6 1.8 8.6 1.8 11.2 0" {...L} />
      <circle cx="7" cy="16.6" r=".8" fill="#f08a8a" />
      <circle cx="17" cy="16.6" r=".8" fill="#f08a8a" />
    </>
  ),
  fox: (
    <>
      <path d="M4.2 4.6 9.4 8.6 6 12.4ZM19.8 4.6 14.6 8.6 18 12.4Z" fill="#e8742a" {...O} />
      <path d="M5.4 6.6 7.8 8.8M18.6 6.6l-2.4 2.2" stroke="#3a2416" strokeWidth="1" strokeLinecap="round" />
      <path d="M4.6 10.6c1.6-2.6 4.4-3 7.4-3s5.8.4 7.4 3c-.6 4.6-3.6 8.8-7.4 8.8s-6.8-4.2-7.4-8.8Z" fill="#e8742a" {...O} />
      <path d="M6.4 13.4c1.6.4 3.6 1.2 5.6 3.4 2-2.2 4-3 5.6-3.4-.8 3.4-2.8 6-5.6 6s-4.8-2.6-5.6-6Z" fill="#fff4e6" />
      {eye(9.4, 12.2, 0.7)}
      {eye(14.6, 12.2, 0.7)}
      <ellipse cx="12" cy="16.6" rx="1.1" ry=".8" fill={INK} />
    </>
  ),
  ghost: (
    <>
      <path d="M5.8 20V11a6.2 6.2 0 0 1 12.4 0v9l-2.1-1.6-2 1.6-2.1-1.6-2 1.6-2.1-1.6Z" fill="#f7f7ff" {...O} />
      <path d="M8 10.4a4.4 4.4 0 0 1 3-3.6" stroke="#d9dcff" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <ellipse cx="9.8" cy="11.6" rx="1" ry="1.3" fill={INK} />
      <ellipse cx="14.2" cy="11.6" rx="1" ry="1.3" fill={INK} />
      <ellipse cx="12" cy="14.8" rx="1.1" ry="1.3" fill="#5b4a6e" />
      <circle cx="8.4" cy="13.6" r=".8" fill="#f6c3d6" />
      <circle cx="15.6" cy="13.6" r=".8" fill="#f6c3d6" />
    </>
  ),
  penguin: (
    <>
      <ellipse cx="12" cy="12.8" rx="6.2" ry="7.4" fill="#1f2430" {...O} />
      <path d="M8 11.4c0-2.2 1.6-3.4 4-3.4s4 1.2 4 3.4c1 1.2 1.4 2.8 1.2 4.4-.4 2.6-2.4 4-5.2 4s-4.8-1.4-5.2-4c-.2-1.6.2-3.2 1.2-4.4Z" fill="#f4f4f0" />
      {eye(10.4, 10.6, 0.7)}
      {eye(13.6, 10.6, 0.7)}
      <path d="m10.8 12.2 1.2 1.8 1.2-1.8Z" fill="#f0a020" {...O} />
      <path d="M8.4 20.2h2.4M13.2 20.2h2.4" stroke="#f0a020" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  astronaut: (
    <>
      <path d="M6.2 21c.4-2.6 2.6-4 5.8-4s5.4 1.4 5.8 4Z" fill="#f2f2f2" {...O} />
      <circle cx="12" cy="11" r="7" fill="#f2f2f2" {...O} />
      <rect x="7.2" y="7.8" width="9.6" height="6.6" rx="3.3" fill="#28324a" {...O} />
      <path d="M9 9.6c.8-.6 1.8-.8 2.8-.6" stroke="#9fd3ff" strokeWidth="1" strokeLinecap="round" fill="none" />
      <circle cx="14.6" cy="12.4" r=".6" fill="#9fd3ff" />
      <rect x="15.6" y="17.6" width="1.8" height="1.4" rx=".3" fill="#c0392b" />
      <circle cx="18.6" cy="6" r=".6" fill="#ffd66b" />
    </>
  ),
  duck: (
    <>
      <path d="M5.4 15.2c0 3 2.8 4.6 6.6 4.6s6.6-1.6 6.6-4.6c0-2.2-1.6-3.4-3.4-3.4h-1.4a3.6 3.6 0 1 0-5.4-3" fill="#f7d33c" {...O} />
      <path d="M8.8 8.8c-1.6-.2-3 .2-3.8 1 1 .8 2.6 1 4 .6Z" fill="#f08a24" {...O} />
      {eye(11.2, 7.6, 0.75)}
      {shine(11.4, 7.3)}
      <path d="M9.6 15.4c1.2 1.4 3.4 1.8 5.4.8" stroke="#e2b51f" strokeWidth="1" strokeLinecap="round" fill="none" />
    </>
  ),
};

interface Props {
  token: SgToken | null;
  /** seat colour (ring) */
  color: string;
  size?: number;
  className?: string;
}

/** Round chip: the character's portrait on a cream plate, ringed in the seat colour. `token` null = dashed placeholder. */
export function TokenIcon({ token, color, size = 32, className = '' }: Props) {
  return (
    <span
      className={`sg-token ${className}`}
      data-empty={!token || undefined}
      style={{ ['--pc' as string]: color, width: size, height: size }}
      role={token ? 'img' : undefined}
      aria-label={token ? TOKEN_NAME[token] : undefined}
      aria-hidden={token ? undefined : true}
    >
      {token && (
        <svg viewBox="0 0 24 24" width="84%" height="84%" aria-hidden>
          {GLYPH[token]}
        </svg>
      )}
    </span>
  );
}
