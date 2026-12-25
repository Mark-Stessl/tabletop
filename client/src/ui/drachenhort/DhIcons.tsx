// Drachenhort's little pictures: a player's shield, the sleeping dragon and a gold coin.

import { DH_SEAT_COLORS } from '@tabletop/shared';

export const seatOf = (color: string) => Math.max(0, DH_SEAT_COLORS.indexOf(color as (typeof DH_SEAT_COLORS)[number]));

/** the signs on the six shields: tower, coin, flame, key, crown, egg */
const SIGNS = [
  'M11 24V11h3v3h2v-3h2v3h2v-3h3v13h-5v-4a1 2 0 0 0-2 0v4Z',
  'M16 10a7 7 0 1 0 0 14a7 7 0 0 0 0-14Zm0 3.500l1.100 2.300 2.400.400-1.700 1.800.400 2.500-2.200-1.200-2.200 1.200.400-2.500-1.700-1.800 2.400-.4Z',
  'M17 9c1 4 6 5.500 6 10a7 6 0 0 1-14 0c0-2.500 1.500-4 3-5 0 2 1 3 2 3 1.500-2 .500-5 3-8Z',
  'M13 9a5 5 0 0 1 1.500 9.800V21h3v2h-3v2.500h-3V18.800A5 5 0 0 1 13 9Zm0 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4Z',
  'M8 22l-1-11 5 4 4-7 4 7 5-4-1 11Z',
  'M16 9c4 0 7 7 7 10.500a7 5.500 0 0 1-14 0C9 16 12 9 16 9Z',
];

export function Crest({ seat, className = '' }: { seat: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M4 4h24v13c0 7-5 11-12 13C9 28 4 24 4 17Z" fill={DH_SEAT_COLORS[seat % 6]} stroke="#fbeed2" strokeWidth="2" strokeLinejoin="round" />
      <path d="M5 5h11v24C10 27 5 23.500 5 17Z" fill="#fff" opacity="0.14" />
      <path d={SIGNS[seat % 6]} fill="#fff8e6" fillRule="evenodd" />
    </svg>
  );
}

/** just the sign, for a round face */
export function SeatSign({ seat, className = '' }: { seat: number; className?: string }) {
  return (
    <svg viewBox="6 7 20 20" className={className} aria-hidden>
      <path d={SIGNS[seat % 6]} fill="#fff8e6" fillRule="evenodd" />
    </svg>
  );
}

/** the dragon's head; asleep with shut eyes, awake with two glowing ones */
export function DragonHead({ awake = false, className = '' }: { awake?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M16 24L8 6l18 12ZM48 24l8-18-18 12Z" fill="#f1e0b8" stroke="#5a2a14" strokeWidth="2" strokeLinejoin="round" />
      <path d="M32 12c14 0 21 10 21 22 0 6-4 8-7 10 0 8-6 14-14 14s-14-6-14-14c-3-2-7-4-7-10 0-12 7-22 21-22Z" fill="#d2504a" stroke="#5a1a1a" strokeWidth="2.500" />
      <path d="M20 44c4-5 20-5 24 0 0 7-5 12-12 12s-12-5-12-12Z" fill="#e8736a" />
      <circle cx="27" cy="47" r="1.900" fill="#3a0f0f" />
      <circle cx="37" cy="47" r="1.900" fill="#3a0f0f" />
      {awake ? (
        <g>
          <ellipse cx="23" cy="31" rx="6" ry="6.500" fill="#ffd34a" />
          <ellipse cx="41" cy="31" rx="6" ry="6.500" fill="#ffd34a" />
          <path d="M23 26v10M41 26v10" stroke="#2a1002" strokeWidth="2.600" strokeLinecap="round" />
        </g>
      ) : (
        <path d="M17 31q6 5 12 0M35 31q6 5 12 0" fill="none" stroke="#3a0f0f" strokeWidth="3" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function Gold({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden>
      <circle cx="10" cy="10" r="8.500" fill="#ffcf55" stroke="#8a5a12" strokeWidth="1.800" />
      <circle cx="10" cy="10" r="4.500" fill="none" stroke="#b8801f" strokeWidth="1.500" />
    </svg>
  );
}
