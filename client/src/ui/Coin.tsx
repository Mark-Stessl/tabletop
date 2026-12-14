// The app's currency: a struck gold coin with a ridged edge and our pawn on it.
import { useId } from 'react';

export function Coin({ className = 'size-[18px]' }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={`flex-none ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3b8" />
          <stop offset="0.45" stopColor="#f0b829" />
          <stop offset="1" stopColor="#a8700a" />
        </linearGradient>
        <linearGradient id={`${id}face`} x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffdd66" />
          <stop offset="1" stopColor="#d99a12" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="15.5" fill={`url(#${id}rim)`} />
      <circle cx="16" cy="16" r="14" fill="none" stroke="#8a5a06" strokeWidth="2" strokeDasharray="0.9 1.3" opacity="0.55" />
      <circle cx="16" cy="16" r="11.5" fill={`url(#${id}face)`} stroke="#fff0a8" strokeWidth="0.9" />
      {/* the pawn, pressed in: a light edge under the dark figure */}
      {['#fff0a8', '#8a5a06'].map((c, i) => (
        <g key={c} fill={c} transform={i ? undefined : 'translate(0.5 0.7)'}>
          <circle cx="16" cy="11.6" r="3.4" />
          <path d="M13 15.4h6l-1 1.4c.3 2.4 1.5 4.4 3 5.8v1.2H11v-1.2c1.5-1.4 2.7-3.4 3-5.8Z" />
        </g>
      ))}
      <path d="M6.6 11.5A10.5 10.5 0 0 1 13 6" fill="none" stroke="#fffbe0" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}
