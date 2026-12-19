// The squirrel head that stands for a player in Eichhörnchenalarm: lobby, scoreboard, toasts.

export const EC_FUR = ['#ee8537', '#60b6ce', '#bb8bdc', '#91ba48', '#ee6770', '#e8b144'];

/** `seat`: 0–5, picks the fur colour (the same as the seat colour in the lobby) */
export function Squirrel({ seat, className = 'size-full' }: { seat: number; className?: string }) {
  const fur = EC_FUR[seat % EC_FUR.length]!;
  return (
    <svg aria-hidden="true" className={`overflow-visible ${className}`} viewBox="0 0 72 72">
      <g stroke="#492619" strokeLinejoin="round" strokeWidth="3">
        <path fill={fur} d="M11 33Q4 19 8 9L11 12 10 3Q21 7 26 18L32 16 28 11Q35 10 39 15L39 11 46 18Q52 7 62 3L61 12 64 9Q68 19 61 33C80 59 51 66 36 66S-8 59 11 33Z" />
        <path fill="#ffc599" stroke="none" d="M13 14 20 21 13 27ZM59 14 52 21 59 27Z" />
        <path fill="#fff0cb" stroke="none" d="M6 48Q9 35 23 43Q29 47 33 34L36 24 39 34Q43 47 49 43Q63 35 66 48C65 68 7 68 6 48Z" />
        <g fill="#321e18" stroke="none">
          {[23, 49].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="36" rx="4.3" ry="6.4" />
              <circle fill="white" cx={x - 1} cy="34" r="1.7" />
            </g>
          ))}
          <path d="M30 44Q36 40 42 44Q36 55 30 44Z" />
        </g>
        <path fill="none" strokeWidth="2" strokeLinecap="round" d="M29 51Q32 55 36 49Q40 55 43 51" />
        <path fill="white" strokeWidth="1.5" d="M32 53v5h8v-5l-4-3Z" />
        <path stroke="#f59160" strokeWidth="4" strokeLinecap="round" d="M14 48h5m34 0h5" />
      </g>
    </svg>
  );
}

/** the colour die in the roll button: a die face in the rolled colour (or the pips before the roll) */
export function ColorDie({ color }: { color: number }) {
  const fill = ['#ed493c', '#188ad9', '#ffba17'][color] ?? '#643119';
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36" className="size-7 -rotate-12">
      <rect x="3" y="5" width="30" height="30" rx="7" fill="#995024" />
      <rect x="3" y="2" width="30" height="30" rx="7" fill="#fff9dc" stroke="#743a1b" strokeWidth="2" />
      {color < 0 ? (
        [[11, 10], [25, 10], [18, 17], [11, 24], [25, 24]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.6" fill={fill} />)
      ) : (
        <circle cx="18" cy="17" r="10" fill={fill} />
      )}
    </svg>
  );
}
