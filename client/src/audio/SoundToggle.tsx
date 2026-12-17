// Speaker button in a corner bar. It opens a small panel: sound on/off and a slider each for the music
// and the effects (all persisted in localStorage, see ./sound.ts).

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { play, setVolume, toggleMuted, useSoundMuted, useVolumes, type VolumeChannel } from './sound';
import { BAR_ICON } from '../ui/CornerBar';

const CHANNELS: { id: VolumeChannel; label: string }[] = [
  { id: 'music', label: 'Musik' },
  { id: 'sfx', label: 'Effekte' },
];

export function SoundToggle({ className = '', bar = false }: { className?: string; /** an icon inside a CornerBar */ bar?: boolean }) {
  const muted = useSoundMuted();
  const vol = useVolumes();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState({ top: 0, right: 0 });
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  const label = 'Ton einstellen';
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={bar ? BAR_ICON : `btn btn--ghost btn--sm glass sound-btn ${className}`}
        data-muted={muted || undefined}
        aria-expanded={open}
        onClick={() => {
          const r = btn.current?.getBoundingClientRect();
          if (r) setAt({ top: r.bottom + 10, right: Math.max(8, window.innerWidth - r.right - 4) });
          setOpen((o) => !o);
        }}
        aria-label={label}
        title={bar ? undefined : label}
      >
        <SpeakerIcon muted={muted} />
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={panel}
              role="dialog"
              aria-label="Ton"
              className="fixed z-[200] w-[232px] rounded-[18px] p-[14px] text-[#f4f1ea] [background:rgba(18,20,30,0.94)] [box-shadow:0_0_0_1.5px_rgba(255,255,255,0.22),0_18px_40px_-12px_#000] [font:600_14px/1.2_var(--font-sans)]"
              style={{ top: at.top, right: at.right, transformOrigin: 'top right' }}
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            >
              <button
                type="button"
                role="switch"
                aria-checked={!muted}
                onClick={toggleMuted}
                className="mb-[12px] flex w-full cursor-pointer items-center justify-between border-0 bg-transparent p-0 text-inherit [font:inherit]"
              >
                <span>Ton</span>
                <span className={`relative h-[22px] w-[40px] rounded-full [transition:background-color_200ms] ${muted ? 'bg-white/20' : 'bg-[#6fd05a]'}`}>
                  <span className={`absolute top-[3px] left-[3px] size-[16px] rounded-full bg-white [transition:transform_200ms_cubic-bezier(0.23,1,0.32,1)] ${muted ? '' : 'translate-x-[18px]'}`} />
                </span>
              </button>
              {CHANNELS.map((c) => (
                <label key={c.id} className="grid [grid-template-columns:3.4em_1fr_2.2em] items-center gap-[8px] py-[5px]">
                  <span className="opacity-80">{c.label}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(vol[c.id] * 100)}
                    onChange={(e) => setVolume(c.id, Number(e.target.value) / 100)}
                    onPointerUp={() => c.id === 'sfx' && play('click')}
                    aria-valuetext={`${Math.round(vol[c.id] * 100)} %`}
                    className="w-full cursor-pointer accent-[#ffd23a]"
                  />
                  <output className="text-right tabular-nums opacity-80">{Math.round(vol[c.id] * 100)}</output>
                </label>
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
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
