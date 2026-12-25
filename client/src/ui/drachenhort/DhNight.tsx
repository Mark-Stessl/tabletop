// The still picture behind the lobby: the ruin on its hill at night, the moon and the glow of the hoard.

const STONES: [number, number, number, string][] = [
  [170, 214, 60, '#4a4458'], [172, 196, 56, '#5a3d30'], [170, 176, 60, '#544d63'], [173, 158, 54, '#4a4458'], [170, 141, 60, '#5a3d30'], [175, 122, 50, '#544d63'], [172, 104, 56, '#4a4458'],
];
/** the same scatter every time */
const rnd = (i: number) => (Math.sin(i * 12.9898) * 43758.5453) % 1;
const scatter = (i: number) => Math.abs(rnd(i));
const STARS = Array.from({ length: 80 }, (_, i) => [scatter(i) * 400, scatter(i + 200) * 170, i % 7 === 0 ? 1.1 : 0.6] as const);

export function DhNight() {
  return (
    <svg aria-hidden className="pointer-events-none fixed inset-0 size-full -z-10" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="dhsky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d0a1f" />
          <stop offset="0.6" stopColor="#2a2048" />
          <stop offset="0.82" stopColor="#6a3350" />
          <stop offset="1" stopColor="#1a1222" />
        </linearGradient>
        <radialGradient id="dhglow">
          <stop offset="0" stopColor="#ffb257" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffb257" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="260" fill="url(#dhsky)" />
      {STARS.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#ffeed8" opacity={0.4 + (i % 4) * 0.15} />
      ))}
      <circle cx="322" cy="48" r="17" fill="#ffe9bd" />
      <circle cx="322" cy="48" r="34" fill="url(#dhglow)" />
      <path d="M0 210V150h14v-10h8v10h14v26l26 8v-40h6v-8h8v8h6v52l30 10H0ZM400 214V132h-12v-9h-8v9h-12v44l-30 10v-30h-8v-7h-7v7h-9v48l-24 10h110Z" fill="#171029" />
      <ellipse cx="200" cy="232" rx="150" ry="36" fill="url(#dhglow)" />
      <path d="M0 236Q110 214 200 226T400 220V260H0Z" fill="#120d1e" />
      {STONES.map(([x, y, w, fill], i) => (
        <rect key={i} x={x + 0.5} y={y} width={w - 1} height="17" rx="2.5" fill={fill} opacity="0.85" />
      ))}
      {Array.from({ length: 60 }, (_, i) => (
        <ellipse key={i} cx={122 + scatter(i + 7) * 156} cy={231 + scatter(i + 99) * 15} rx="4" ry="1.7" fill={i % 3 ? '#e0a43a' : '#ffcf55'} />
      ))}
    </svg>
  );
}
