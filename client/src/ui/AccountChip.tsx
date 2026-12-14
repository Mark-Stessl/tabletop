// Next to "Dein Name": sign in with Google, or the way to the player's profile page.
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence } from 'motion/react';
import { signInWithGoogle, useAccount } from '../net/account';
import { Avatar } from './profile/avatars';
import { ProfilePage } from './profile/ProfilePage';

const CHIP =
  'inline-flex items-center gap-[6px] rounded-full px-[9px] py-[4px] cursor-pointer [border:1px_solid_#d8ccb0] [background:#fffdf8] [color:#2a2216] [font:600_12px/1.2_var(--font-sans)] [transition:translate_0.15s_ease,box-shadow_0.15s_ease] hover:[translate:0_-1px] hover:[box-shadow:0_4px_10px_-6px_rgba(0,0,0,0.5)] active:[translate:0_1px]';
/** the name field asks the chip to open the profile */
const OPEN = 'tabletop:profile';
type Spot = { x: number; y: number };
const middle = (el: Element): Spot => {
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};

/** Signed in, the name is the profile's: shown, not typed, and a click leads to where it is changed. */
export function ProfileName({ id, className }: { id: string; className: string }) {
  const account = useAccount();
  if (account.status !== 'in') return null;
  return (
    <button
      type="button"
      id={id}
      className={`group flex cursor-pointer items-center gap-[8px] text-left ${className}`}
      aria-label={`${account.name}: Profil öffnen`}
      onClick={(e) => window.dispatchEvent(new CustomEvent<Spot>(OPEN, { detail: middle(e.currentTarget) }))}
    >
      <span className="min-w-0 truncate [background:linear-gradient(currentColor,currentColor)_left_bottom/0%_2px_no-repeat] [transition:background-size_0.25s_cubic-bezier(0.23,1,0.32,1)] group-hover:[background-size:100%_2px] group-focus-visible:[background-size:100%_2px]">
        {account.name}
      </span>
      {/* says that a click leads somewhere; on touch screens it is there from the start */}
      <span aria-hidden className="ml-auto flex-none rounded-full px-[9px] py-[4px] [background:#2a2216] [color:#fff6da] [font:700_11px/1_var(--font-sans)] [transition:opacity_0.2s_ease,translate_0.25s_cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:[translate:-6px_0] group-hover:!opacity-100 group-hover:![translate:0_0] group-focus-visible:!opacity-100 group-focus-visible:![translate:0_0]">
        Profil →
      </span>
    </button>
  );
}

export function AccountChip({ onName }: { onName: (name: string) => void }) {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  /** the Profil button's middle: the page opens out of it */
  const [from, setFrom] = useState<Spot>();
  const name = account.status === 'in' ? account.name : '';

  // the profile name fills the name field once it has loaded
  useEffect(() => {
    if (name) onName(name);
  }, [name]);

  useEffect(() => {
    const show = (e: Event) => {
      setFrom((e as CustomEvent<Spot>).detail);
      setOpen(true);
    };
    window.addEventListener(OPEN, show);
    return () => window.removeEventListener(OPEN, show);
  }, []);

  // the profile is its own page: the browser's back button closes it too
  useEffect(() => {
    if (!open) return;
    history.pushState({ ...history.state, profile: true }, '');
    const back = () => setOpen(false);
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [open]);
  const close = useCallback(() => history.back(), []);

  // signed out or account deleted while the page was open
  useEffect(() => {
    if (open && account.status !== 'in') history.back();
  }, [open, account.status]);

  if (account.status === 'off') return null;

  if (account.status === 'out')
    return (
      <button type="button" className={CHIP} onClick={() => void signInWithGoogle()}>
        <GoogleMark />
        Mit Google anmelden
      </button>
    );

  return (
    <>
      <button
        type="button"
        className={CHIP}
        onClick={(e) => {
          setFrom(middle(e.currentTarget));
          setOpen(true);
        }}
      >
        <Avatar index={account.avatar} className="size-[18px]" />
        Profil
      </button>
      {createPortal(<AnimatePresence>{open && <ProfilePage key="profile" me={account} onClose={close} from={from} />}</AnimatePresence>, document.body)}
    </>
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
