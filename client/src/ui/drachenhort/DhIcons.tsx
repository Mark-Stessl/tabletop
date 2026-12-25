// Drachenhort's little pictures: the six seats' signs and a gold coin.

import { DH_SEAT_COLORS } from '@tabletop/shared';

export const seatOf = (color: string) => Math.max(0, DH_SEAT_COLORS.indexOf(color as (typeof DH_SEAT_COLORS)[number]));

/** the signs on the six shields: tower, coin, flame, key, crown, egg */
export const SIGNS = [
  'M10 23.500V10.500h3v3h2v-3h2v3h2v-3h3v13h-5v-4a1 2 0 0 0-2 0v4Z',
  'M16 10a7 7 0 1 0 0 14a7 7 0 0 0 0-14Zm0 3.500l1.100 2.300 2.400.400-1.700 1.800.400 2.500-2.200-1.200-2.200 1.200.400-2.500-1.700-1.800 2.400-.4Z',
  'M17 9c1 4 6 5.500 6 10a7 6 0 0 1-14 0c0-2.500 1.500-4 3-5 0 2 1 3 2 3 1.500-2 .500-5 3-8Z',
  'M16 8.750a5 5 0 0 1 1.500 9.800V20.750h3v2h-3v2.500h-3V18.550A5 5 0 0 1 16 8.750Zm0 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4Z',
  'M8 23.500l-1-11 5 4 4-7 4 7 5-4-1 11Z',
  'M16 9c4 0 7 7 7 10.500a7 5.500 0 0 1-14 0C9 16 12 9 16 9Z',
];

/** just the sign, for a round face */
export function SeatSign({ seat, className = '' }: { seat: number; className?: string }) {
  return (
    <svg viewBox="6 7 20 20" className={className} aria-hidden>
      <path d={SIGNS[seat % 6]} fill="#fff8e6" fillRule="evenodd" />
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
