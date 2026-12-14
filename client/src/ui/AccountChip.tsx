// Next to "Dein Name": sign in with Google, or the signed-in player's small menu.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { deleteAccount, signInWithGoogle, signOut, useAccount } from '../net/account';

const CHIP =
  'inline-flex items-center gap-[6px] rounded-full px-[9px] py-[4px] cursor-pointer [border:1px_solid_#d8ccb0] [background:#fffdf8] [color:#2a2216] [font:600_12px/1.2_var(--font-sans)] [transition:translate_0.15s_ease,box-shadow_0.15s_ease] hover:[translate:0_-1px] hover:[box-shadow:0_4px_10px_-6px_rgba(0,0,0,0.5)] active:[translate:0_1px]';
const ITEM =
  'w-full rounded-[7px] border-0 bg-transparent px-[10px] py-[7px] text-left cursor-pointer [color:#2a2216] [font:600_13px/1.2_var(--font-sans)] [transition:background_0.15s_ease] hover:[background:#f0e6cf]';

export function AccountChip({ onName }: { onName: (name: string) => void }) {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const name = account.status === 'in' ? account.name : '';

  // the profile name fills the name field once it has loaded
  useEffect(() => {
    if (name) onName(name);
  }, [name]);

  useEffect(() => {
    if (!open) return setSure(false);
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', away);
    };
  }, [open]);

  if (account.status === 'off') return null;

  if (account.status === 'out')
    return (
      <button type="button" className={CHIP} onClick={() => void signInWithGoogle()}>
        <GoogleMark />
        Mit Google anmelden
      </button>
    );

  return (
    <div ref={box} className="relative">
      <button type="button" className={CHIP} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
        <GoogleMark />
        Angemeldet ▾
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute right-0 top-[calc(100%+6px)] z-20 grid w-[220px] gap-[2px] rounded-[10px] p-[6px] origin-top-right [border:1px_solid_#d8ccb0] [background:#fffdf8] [box-shadow:0_14px_30px_-14px_rgba(0,0,0,0.55)]"
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
          >
            <span className="truncate px-[10px] py-[5px] [color:#6b5d42] [font:500_12px/1.2_var(--font-sans)]">{account.email}</span>
            <button type="button" className={ITEM} onClick={() => void signOut()}>
              Abmelden
            </button>
            <button type="button" className={`${ITEM} ![color:#9c2a1e]`} onClick={() => (sure ? void deleteAccount() : setSure(true))}>
              {sure ? 'Sicher? Konto löschen' : 'Konto löschen'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="14" height="14" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.500 24 9.5Z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.500-4.8 7.200l7.7 6c4.500-4.200 6.900-10.3 6.900-17.700Z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.400-.8-3-.8-4.600s.3-3.200.8-4.600l-7.9-6.200C1 16.400 0 20.1 0 24s1 7.6 2.600 10.800l7.900-6.200Z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.100 15.900-5.800l-7.700-6c-2.100 1.400-4.900 2.300-8.200 2.300-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.200C6.5 42.600 14.600 48 24 48Z" />
    </svg>
  );
}
