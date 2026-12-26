import { hpMap } from '../../scene/hoppel/hpMap';
// Hoppelstumpf icons (our own rabbit and acorn shapes).

export function RabbitIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden>
      <ellipse cx="11" cy="7" rx="2.6" ry="6.5" transform="rotate(-14 11 7)" />
      <ellipse cx="17" cy="6.5" rx="2.6" ry="6.5" transform="rotate(10 17 6.5)" />
      <circle cx="14.5" cy="15" r="6" />
      <ellipse cx="15" cy="24" rx="9" ry="6.5" />
      <circle cx="24.5" cy="25" r="2.6" />
    </svg>
  );
}

export function AcornIcon({ size = 18 }: { size?: number }) {
  // on the stream map the goal is a lucky clover
  if (hpMap() === 'bach')
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
        <path d="M16 15q1 9 7 15" fill="none" stroke="#2f6a26" strokeWidth="2.6" strokeLinecap="round" />
        {[45, 135, 225, 315].map((a) => (
          <path key={a} d="M16 15C9 11 8 2 12.5 2Q15 2 16 4.5Q17 2 19.5 2C24 2 23 11 16 15Z" transform={`rotate(${a} 16 15)`} fill="#5fb84a" stroke="#2f6a26" strokeWidth="1.5" strokeLinejoin="round" />
        ))}
      </svg>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path d="M8 14c0 8 5 13 8 15 3-2 8-7 8-15Z" fill="#e6b84a" stroke="#6b4520" strokeWidth="1.6" />
      <path d="M5 14c0-5 5-8 11-8s11 3 11 8Z" fill="#8a6532" stroke="#6b4520" strokeWidth="1.6" />
      <rect x="15" y="2" width="2.4" height="5" rx="1" fill="#5a4020" />
    </svg>
  );
}
