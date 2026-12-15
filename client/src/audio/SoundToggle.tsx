// Speaker button that mutes/unmutes all sound effects (persisted in localStorage).

import { toggleMuted, useSoundMuted } from './sound';
import { BAR_ICON } from '../ui/CornerBar';

export function SoundToggle({ className = '', bar = false }: { className?: string; /** an icon inside a CornerBar */ bar?: boolean }) {
  const muted = useSoundMuted();
  const label = muted ? 'Ton an' : 'Ton aus';
  return (
    <button
      type="button"
      className={bar ? BAR_ICON : `btn btn--ghost btn--sm glass sound-btn ${className}`}
      data-muted={muted || undefined}
      onClick={toggleMuted}
      aria-label={label}
      title={bar ? undefined : label}
    >
      <SpeakerIcon muted={muted} />
    </button>
  );
}

function SpeakerIcon({ muted, size = 16 }: { muted: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5 6 9H3v6h3l5 4V5z" />
      {muted ? (
        <path d="m22 9-6 6M16 9l6 6" />
      ) : (
        <path d="M15.5 8.5a5 5 0 0 1 0 7M18.6 5.4a9 9 0 0 1 0 13.2" />
      )}
    </svg>
  );
}
