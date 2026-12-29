// Speaker button in a corner bar. It opens a small panel with a slider each for the music and the effects,
// dressed in the colours of the game's bar (all persisted in localStorage, see ./sound.ts).

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { play, setMuted, setVolume, useSoundMuted, useVolumes, type VolumeChannel } from './sound';
import { BAR_ICON } from '../ui/CornerBar';

const CHANNELS: { id: VolumeChannel; label: string }[] = [
  { id: 'music', label: 'Musik' },
  { id: 'sfx', label: 'Effekte' },
];
const AMBIENT: (typeof CHANNELS)[number] = { id: 'ambient', label: 'Umgebung' };

export function SoundToggle({ className = '', bar = false, bare = false, ambient = false }: { className?: string; /** the game has sounds of its room (fire, wind) that can be turned down on their own */ ambient?: boolean; /** an icon inside a CornerBar */ bar?: boolean; /** only the icon; the look comes from the place it sits in */ bare?: boolean }) {
  const muted = useSoundMuted();
  const vol = useVolumes();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState({ top: 0, right: 0, bg: '', edge: '', ink: '' });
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
        className={bare ? className : bar ? BAR_ICON : `btn btn--ghost btn--sm glass sound-btn ${className}`}
        data-muted={muted || undefined}
        aria-expanded={open}
        onClick={() => {
          const r = btn.current?.getBoundingClientRect();
          if (r && btn.current) {
            // the bar's own colours (--bar-*), so the panel always fits the game
            const st = getComputedStyle(btn.current);
            setAt({ top: r.bottom + 10, right: Math.max(8, window.innerWidth - r.right - 4), bg: st.getPropertyValue('--bar-bg').trim(), edge: st.getPropertyValue('--bar-edge').trim(), ink: st.getPropertyValue('--bar-ink').trim() });
          }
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
              className="fixed z-[200] w-[232px] rounded-[18px] p-[12px_14px] [font:700_14px/1.2_var(--font-sans)] [box-shadow:0_18px_40px_-12px_#000a]"
              style={{ ['--label' as string]: ambient ? '5.2em' : '3.4em', top: at.top, right: at.right, transformOrigin: 'top right', background: at.bg || 'linear-gradient(180deg,#1c2b45,#13203a)', border: `2px solid ${at.edge || '#e0ae3a'}`, color: at.ink || '#fff8ec' }}
              initial={{ opacity: 0, y: -12, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: { type: 'spring', duration: 0.45, bounce: 0.2 } }}
              exit={{ opacity: 0, y: -8, scale: 0.94, transition: { duration: 0.22, ease: [0.4, 0, 0.6, 1] } }}
            >
              {(ambient ? [...CHANNELS, AMBIENT] : CHANNELS).map((c, i) => (
                <motion.label key={c.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 + i * 0.05, duration: 0.3, ease: [0.23, 1, 0.32, 1] }} className="grid [grid-template-columns:var(--label)_1fr_2.2em] items-center gap-[8px] py-[5px]">
                  <span className="opacity-80">{c.label}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(vol[c.id] * 100)}
                    onChange={(e) => {
                      if (muted) setMuted(false);
                      setVolume(c.id, Number(e.target.value) / 100);
                    }}
                    onPointerUp={() => c.id === 'sfx' && play('click')}
                    aria-valuetext={`${Math.round(vol[c.id] * 100)} %`}
                    className="w-full cursor-pointer"
                    style={{ accentColor: at.edge || '#ffd23a' }}
                  />
                  <output className="text-right tabular-nums opacity-80">{Math.round(vol[c.id] * 100)}</output>
                </motion.label>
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
      <motion.path d="m22 9-6 6M16 9l6 6" initial={false} animate={{ opacity: muted ? 1 : 0, scale: muted ? 1 : 0.6 }} style={{ transformOrigin: '19px 12px' }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }} />
      <motion.path d="M15.5 8.5a5 5 0 0 1 0 7" initial={false} animate={{ opacity: muted ? 0 : 1, x: muted ? -3 : 0 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }} />
      <motion.path d="M18.6 5.4a9 9 0 0 1 0 13.2" initial={false} animate={{ opacity: muted ? 0 : 1, x: muted ? -4 : 0 }} transition={{ duration: 0.24, delay: muted ? 0 : 0.04, ease: [0.23, 1, 0.32, 1] }} />
    </svg>
  );
}
