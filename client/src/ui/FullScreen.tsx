// The whole screen for the game. Sits beside the speaker in every game's bar and on the start page; the games in
// pages of their own have the same button in their own bars. The button again leaves it; Esc belongs to the menu (EscMenu.tsx).

import { useSyncExternalStore } from 'react';
import { motion } from 'motion/react';

const subscribe = (l: () => void) => {
  document.addEventListener('fullscreenchange', l);
  return () => document.removeEventListener('fullscreenchange', l);
};
const isFull = () => !!document.fullscreenElement;

export const useFull = () => useSyncExternalStore(subscribe, isFull, isFull);

export function toggleFullScreen() {
  // the browser may refuse (no click behind it, a policy): nothing to tell then
  void (isFull() ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => undefined);
}

export function FullScreenButton({ className, size = 16 }: { className: string; size?: number }) {
  const full = useFull();
  if (!document.fullscreenEnabled) return null;
  const label = full ? 'Vollbild verlassen' : 'Vollbild';
  return (
    <button type="button" className={className} onClick={toggleFullScreen} aria-label={label} title={label}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {[0, 90, 180, 270].map((turn) => (
          <g key={turn} transform={`rotate(${turn} 12 12)`}>
            {/* the corners turn round: outwards to fill the screen, inwards to leave it */}
            <motion.path d="M4 9V4h5" initial={false} animate={{ rotate: full ? 180 : 0 }} style={{ transformOrigin: '6.5px 6.5px', transformBox: 'view-box' }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }} />
          </g>
        ))}
      </svg>
    </button>
  );
}
