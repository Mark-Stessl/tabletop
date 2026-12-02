// Simple illustrated character chips for the 16 Stadtgold tokens (stage 1: flat glyphs on a
// coloured disc; the 3D scene renders the real figures).

import type { ReactNode } from 'react';
import type { SgToken } from '@tabletop/shared';
import { TOKEN_NAME } from './sg';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const F = { fill: 'currentColor' } as const;

const GLYPH: Record<SgToken, ReactNode> = {
  traveler: (
    <>
      <ellipse cx="12" cy="15" rx="8" ry="2.2" {...S} />
      <path d="M7.5 14.5V9.5c0-1.6 2-2.5 4.5-2.5s4.5.9 4.5 2.5v5" {...S} />
      <path d="M7.5 12h9" {...S} />
    </>
  ),
  polarBear: (
    <>
      <circle cx="7.5" cy="7.5" r="2" {...S} />
      <circle cx="16.5" cy="7.5" r="2" {...S} />
      <circle cx="12" cy="13" r="6" {...S} />
      <ellipse cx="12" cy="15.5" rx="2.4" ry="1.8" {...S} />
      <circle cx="12" cy="14.8" r=".9" {...F} />
      <circle cx="9.7" cy="11.5" r=".8" {...F} />
      <circle cx="14.3" cy="11.5" r=".8" {...F} />
    </>
  ),
  robot: (
    <>
      <rect x="6" y="8" width="12" height="10" rx="2.5" {...S} />
      <path d="M12 8V5M12 5h.01" {...S} />
      <circle cx="12" cy="4.6" r="1" {...F} />
      <circle cx="9.5" cy="12.5" r="1.2" {...F} />
      <circle cx="14.5" cy="12.5" r="1.2" {...F} />
      <path d="M9.5 15.5h5" {...S} />
    </>
  ),
  snake: (
    <>
      <path d="M5 18c3 0 4-2 7-2s4 2 6 0-1-4-4-4-6-1-5-4 4-2 5-1" {...S} />
      <circle cx="15.3" cy="6.6" r=".8" {...F} />
    </>
  ),
  beerMug: (
    <>
      <path d="M6 8h9v10a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 6 18V8Z" {...S} />
      <path d="M15 10h1.5a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H15" {...S} />
      <path d="M5.5 8c0-2 1.5-3 3-2.4C9.2 4.5 11.5 4.2 12.5 5.6c1.4-.6 3 .2 3 2.4" {...S} />
      <path d="M9 11v5M12 11v5" {...S} />
    </>
  ),
  redhead: (
    <>
      <circle cx="12" cy="13" r="5" {...S} />
      <path d="M6.2 12.5C5.5 7.5 9 5 12 5s6.5 2.5 5.8 7.5c-1-2-3-3-5.8-3s-4.8 1-5.8 3Z" {...F} />
      <circle cx="10" cy="13.5" r=".8" {...F} />
      <circle cx="14" cy="13.5" r=".8" {...F} />
      <path d="M10.5 16c.9.6 2.1.6 3 0" {...S} />
    </>
  ),
  motorcycle: (
    <>
      <circle cx="6.5" cy="15.5" r="3" {...S} />
      <circle cx="17.5" cy="15.5" r="3" {...S} />
      <path d="M6.5 15.5 10 11h5l2.5 4.5M10 11l1.5 4.5H14M14 8h2l1.5 3" {...S} />
    </>
  ),
  badger: (
    <>
      <path d="M5 13c0-4 3-7 7-7s7 3 7 7c0 3-3 5-7 5s-7-2-7-5Z" {...S} />
      <path d="M12 6v6" {...S} strokeWidth={3} />
      <circle cx="9" cy="12" r=".9" {...F} />
      <circle cx="15" cy="12" r=".9" {...F} />
      <circle cx="12" cy="15.5" r="1" {...F} />
    </>
  ),
  capybara: (
    <>
      <rect x="5" y="7.5" width="14" height="10" rx="5" {...S} />
      <path d="M7.5 7.8 7 6M16.5 7.8 17 6" {...S} />
      <circle cx="9" cy="11.5" r=".8" {...F} />
      <circle cx="15" cy="11.5" r=".8" {...F} />
      <path d="M10.5 15h3" {...S} />
    </>
  ),
  raccoon: (
    <>
      <path d="M6 7 8 10M18 7l-2 3" {...S} />
      <circle cx="12" cy="12" r="5.5" {...S} />
      <path d="M7 11.5c1.5-1 3-1 5 0 2-1 3.5-1 5 0-1 1.5-3 1.5-5 .5-2 1-4 1-5-.5Z" {...F} />
      <path d="m11 18.5 1 1.5 1-1.5-1-1-1 1Z" {...F} />
    </>
  ),
  frog: (
    <>
      <circle cx="8.5" cy="8.5" r="2.3" {...S} />
      <circle cx="15.5" cy="8.5" r="2.3" {...S} />
      <circle cx="8.5" cy="8.5" r=".8" {...F} />
      <circle cx="15.5" cy="8.5" r=".8" {...F} />
      <path d="M5 13c0 3 3 5 7 5s7-2 7-5" {...S} />
      <path d="M8.5 14.5c2 1.3 5 1.3 7 0" {...S} />
    </>
  ),
  fox: (
    <>
      <path d="M5 6l3 5M19 6l-3 5" {...S} />
      <path d="M5 6c2 0 4 2 4.5 3h5C15 8 17 6 19 6c0 5-3 12-7 12S5 11 5 6Z" {...S} />
      <circle cx="9.5" cy="12" r=".8" {...F} />
      <circle cx="14.5" cy="12" r=".8" {...F} />
      <circle cx="12" cy="16" r=".9" {...F} />
    </>
  ),
  ghost: (
    <>
      <path d="M6 19V11a6 6 0 0 1 12 0v8l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 19Z" {...S} />
      <circle cx="10" cy="11" r="1" {...F} />
      <circle cx="14" cy="11" r="1" {...F} />
    </>
  ),
  penguin: (
    <>
      <ellipse cx="12" cy="12.5" rx="5.5" ry="7" {...S} />
      <ellipse cx="12" cy="14" rx="3" ry="4.5" {...S} />
      <circle cx="10.5" cy="8.5" r=".8" {...F} />
      <circle cx="13.5" cy="8.5" r=".8" {...F} />
      <path d="m11 10 1 1 1-1" {...S} />
    </>
  ),
  astronaut: (
    <>
      <circle cx="12" cy="11" r="6.5" {...S} />
      <rect x="8" y="8.5" width="8" height="5" rx="2.5" {...F} />
      <path d="M8 18.5c1 .8 2.5 1.2 4 1.2s3-.4 4-1.2" {...S} />
    </>
  ),
  duck: (
    <>
      <path d="M6 15c0 2.5 2.5 4 6 4s6-1.5 6-4c0-2-1.5-3-3-3h-1.5a3 3 0 1 0-4.5-2.6" {...S} />
      <path d="M8.5 9.4 5.5 10l3 1" {...S} />
      <circle cx="11" cy="8" r=".8" {...F} />
    </>
  ),
};

interface Props {
  token: SgToken | null;
  /** seat colour */
  color: string;
  size?: number;
  className?: string;
}

/** Round chip: token glyph on the seat colour. `token` null = dashed placeholder. */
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
        <svg viewBox="0 0 24 24" width="72%" height="72%" aria-hidden>
          {GLYPH[token]}
        </svg>
      )}
    </span>
  );
}
