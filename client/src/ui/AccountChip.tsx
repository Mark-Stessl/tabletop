// Next to "Dein Name": sign in with Google, or the way to the player's profile page.
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence } from 'motion/react';
import { signInWithGoogle, useAccount } from '../net/account';
import { Coin } from './Coin';
import { Avatar, AVATARS, PROFILE_COLORS } from './profile/avatars';
import { ProfilePage, warmDice } from './profile/ProfilePage';
import { Gift } from './profile/Gift';

const CHIP =
  'inline-flex items-center gap-[8px] rounded-[14px] px-[14px] py-[10px] cursor-pointer [border:0] bg-[#14101a99] text-white backdrop-blur-[18px] [font:650_14px/1.2_var(--font-sans)] [box-shadow:inset_0_1px_0_#ffffff24,inset_0_0_0_1px_#ffffff14,0_18px_40px_-20px_#000] [transition:translate_0.2s_cubic-bezier(0.3,1.5,0.4,1),scale_0.12s] hover:[translate:0_-2px] active:scale-[0.96]';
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
      className={`group flex cursor-pointer items-center text-left ${className}`}
      aria-label={`${account.name}: Profil öffnen`}
      onClick={(e) => window.dispatchEvent(new CustomEvent<Spot>(OPEN, { detail: middle(e.currentTarget) }))}
    >
      <span className="min-w-0 truncate [background:linear-gradient(currentColor,currentColor)_left_bottom/0%_2px_no-repeat] [transition:background-size_0.25s_cubic-bezier(0.23,1,0.32,1)] group-hover:[background-size:100%_2px] group-focus-visible:[background-size:100%_2px]">
        {account.name}
      </span>
    </button>
  );
}

/** `card`: signed in, the big player card of the home page instead of the small chip */
export function AccountChip({ onName, card }: { onName: (name: string) => void; card?: boolean }) {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  /** the Profil button's middle: the page opens out of it */
  const [from, setFrom] = useState<Spot>();
  const name = account.status === 'in' ? account.name : '';

  // in a quiet moment everything for the die in the profile is made ready, so that it is there at the first click
  const dice = account.status === 'in' && card ? account.dice : -1;
  useEffect(() => {
    if (dice < 0) return;
    const lay = () => warmDice(dice);
    let idle = 0;
    const t = setTimeout(() => {
      if ('requestIdleCallback' in window) idle = requestIdleCallback(lay, { timeout: 2500 });
      else lay();
    }, 900);
    return () => {
      clearTimeout(t);
      if (idle) cancelIdleCallback(idle);
    };
  }, [dice]);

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
      {card ? (
        <div className="flex items-center gap-[12px] self-end">
        <Gift me={account} />
        <button
          type="button"
          className="group flex cursor-pointer items-center gap-[12px] self-end rounded-[22px] bg-[#14101a99] py-[7px] pl-[7px] pr-[14px] text-left text-white backdrop-blur-[18px] [border:0] [box-shadow:inset_0_1px_0_#ffffff24,inset_0_0_0_1px_#ffffff14,0_18px_40px_-20px_#000] [transition:translate_0.2s_cubic-bezier(0.2,1,0.3,1),scale_0.12s] hover:[translate:0_-2px] active:scale-[0.97]"
          aria-label={`${account.name}: Profil öffnen`}
          onClick={(e) => {
            setFrom(middle(e.currentTarget));
            setOpen(true);
          }}
        >
          <span className="h-[52px] w-[52px] rounded-[16px] p-[2.5px] [background:conic-gradient(from_var(--home-a),var(--me),#ffffff30_35%,var(--me)_70%,#ffffff30,var(--me))] group-hover:animate-home-turn" style={{ '--me': PROFILE_COLORS[account.color]?.hex ?? PROFILE_COLORS[0]!.hex } as CSSProperties}>
            <span className="grid h-full w-full place-items-center overflow-hidden rounded-[13.5px] [background:linear-gradient(160deg,color-mix(in_srgb,var(--me)_80%,#fff),color-mix(in_srgb,var(--me)_60%,#000))]">
              <Avatar index={account.avatar} className={AVATARS[account.avatar]?.round ? 'size-full !rounded-none' : 'size-[40px]'} />
            </span>
          </span>
          <span className="min-w-0">
            <span className="block max-w-[170px] truncate text-[15px] font-[750] leading-[1.2]">{account.name}</span>
            <span className="flex items-center gap-[6px] font-[800] tabular-nums text-[#ffd980]">
              <Coin />
              {account.coins}
            </span>
          </span>
          <span aria-hidden className="text-[20px] opacity-55 [transition:translate_0.2s,opacity_0.2s] group-hover:translate-x-[3px] group-hover:opacity-100">›</span>
        </button>
        </div>
      ) : (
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
      )}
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
