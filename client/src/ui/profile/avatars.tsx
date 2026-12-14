// The drawn figures a player can pick (our own). The database stores only the index.
import type { ReactNode } from 'react';

const INK = '#2a2216';
const eyes = (y = 33, dx = 9) => (
  <>
    <circle cx={32 - dx} cy={y} r="2.8" fill={INK} />
    <circle cx={32 + dx} cy={y} r="2.8" fill={INK} />
  </>
);

export const AVATARS: { name: string; art: ReactNode }[] = [
  {
    name: 'Fuchs',
    art: (
      <>
        <path d="M10 8 L26 18 L38 18 L54 8 L52 32 Q50 52 32 56 Q14 52 12 32Z" fill="#e0742a" />
        <path d="M14 34 Q24 34 32 46 Q40 34 50 34 Q46 52 32 56 Q18 52 14 34Z" fill="#fbf1de" />
        {eyes(32)}
        <circle cx="32" cy="47" r="3.4" fill={INK} />
      </>
    ),
  },
  {
    name: 'Frosch',
    art: (
      <>
        <circle cx="19" cy="20" r="10" fill="#5c9a3c" />
        <circle cx="45" cy="20" r="10" fill="#5c9a3c" />
        <ellipse cx="32" cy="38" rx="24" ry="18" fill="#6fae45" />
        <circle cx="19" cy="20" r="6" fill="#fbf1de" />
        <circle cx="45" cy="20" r="6" fill="#fbf1de" />
        {eyes(20, 13)}
        <path d="M18 40 Q32 52 46 40" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: 'Eisbär',
    art: (
      <>
        <circle cx="16" cy="17" r="8" fill="#f4f7f8" />
        <circle cx="48" cy="17" r="8" fill="#f4f7f8" />
        <circle cx="32" cy="35" r="22" fill="#f4f7f8" />
        <ellipse cx="32" cy="43" rx="11" ry="8" fill="#dbe6ea" />
        {eyes(31)}
        <ellipse cx="32" cy="39" rx="4" ry="3" fill={INK} />
      </>
    ),
  },
  {
    name: 'Hase',
    art: (
      <>
        <ellipse cx="22" cy="18" rx="6" ry="16" fill="#b08a68" />
        <ellipse cx="42" cy="18" rx="6" ry="16" fill="#b08a68" />
        <ellipse cx="22" cy="18" rx="2.6" ry="11" fill="#e9b8a8" />
        <ellipse cx="42" cy="18" rx="2.6" ry="11" fill="#e9b8a8" />
        <circle cx="32" cy="40" r="19" fill="#c29c78" />
        {eyes(37, 8)}
        <circle cx="32" cy="45" r="2.8" fill="#8a3b3b" />
        <path d="M29 49 H35 V54 H29Z" fill="#fbf1de" />
      </>
    ),
  },
  {
    name: 'Eule',
    art: (
      <>
        <path d="M12 10 L24 17 H40 L52 10 V38 Q52 56 32 56 Q12 56 12 38Z" fill="#7a5a9e" />
        <circle cx="23" cy="30" r="10" fill="#fbf1de" />
        <circle cx="41" cy="30" r="10" fill="#fbf1de" />
        {eyes(30)}
        <path d="M27 39 H37 L32 46Z" fill="#e0a526" />
      </>
    ),
  },
  {
    name: 'Katze',
    art: (
      <>
        <path d="M12 8 L28 20 L14 30Z M52 8 L36 20 L50 30Z" fill="#4c4a52" />
        <circle cx="32" cy="36" r="21" fill="#5b5963" />
        {eyes(33)}
        <path d="M29 42 H35 L32 46Z" fill="#e9a0a0" />
        <path d="M8 40 L22 43 M8 49 L22 47 M56 40 L42 43 M56 49 L42 47" stroke="#fbf1de" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
];

export function Avatar({ index, className }: { index: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {(AVATARS[index] ?? AVATARS[0]!).art}
    </svg>
  );
}
