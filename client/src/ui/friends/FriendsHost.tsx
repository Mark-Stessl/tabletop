// What of the friends is always there: the connection, the right-click on a name, an invitation that arrives, and
// telling friends which lobby I wait in. The windows themselves are loaded when one opens.

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { RoomInfo } from '@tabletop/shared';
import { useAccount } from '../../net/account';
import { dropInvite, startFriends, useFriends, waitIn } from '../../net/friends';
import { blinkTitle } from '../../net/oneTab';
import { ALL_GAMES } from '../home/games';
import { Avatar, AVATARS, PROFILE_COLORS } from '../profile/avatars';
import { playerIn } from './find';
import { show, useView } from './view';
import './bar.css';

const load = () => import('./Friends');
const Windows = lazy(load);
const INVITE_MS = 40_000;
const PEOPLE = 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-4 2.500-6 6-6s6 2 6 6M16 4.500a3.500 3.500 0 0 1 0 6.500M17.500 14.500c2.300.700 3.500 2.600 3.500 5.500';

/** opens the list; only there with an account and once the database knows friends */
export function FriendsButton({ className, label = 'Freunde' }: { className: string; label?: string }) {
  const { ready, list } = useFriends();
  const asks = list.filter((f) => f.state === 'in').length;
  if (!ready) return null;
  return (
    <button type="button" aria-haspopup="dialog" aria-label={asks ? `${label}, ${asks} neue Anfragen` : label} className={`fr-knopf ${className}`} onPointerEnter={() => void load()} onClick={() => show({ panel: true })}>
      <svg viewBox="0 0 24 24" aria-hidden><path d={PEOPLE} /></svg>
      <span>{label}</span>
      {asks > 0 && <i>{asks}</i>}
    </button>
  );
}

interface Mate { id: string; name: string; isBot?: boolean }
interface Props { room: RoomInfo | null; players: Mate[]; me: string | null; /** waiting in the room's lobby */ lobby: boolean; /** nothing may lie over the page now */ quiet: boolean; onJoin(code: string): void }
/** the player of this seat, for the card */
export const whoIs = (room: RoomInfo | null, p: Mate) => ({ id: room?.people?.[p.id] ?? null, name: p.name, avatar: room?.looks?.[p.id]?.[0], color: room?.looks?.[p.id]?.[1] });

export function FriendsHost({ room, players, me, lobby, quiet, onJoin }: Props) {
  const account = useAccount(), { ready, list, invite } = useFriends(), view = useView();
  const id = account.status === 'in' ? account.id : '';
  useEffect(() => (id ? startFriends(id) : undefined), [id]);

  // ---- right-click on a name, also in the games that are pages of their own ----
  const now = useRef({ room, players, ready, quiet });
  now.current = { room, players, ready, quiet };
  useEffect(() => {
    let down = { x: 0, y: 0 };
    const press = (e: PointerEvent) => void (down = { x: e.screenX, y: e.screenY });
    const menu = (frame?: HTMLIFrameElement) => (e: MouseEvent) => {
      const n = now.current;
      // turning the camera with the right button is no click
      if (!n.ready || n.quiet || !n.room || Math.hypot(e.screenX - down.x, e.screenY - down.y) > 6) return;
      const p = playerIn(e.target, n.players);
      if (!p || p.isBot) return;
      e.preventDefault();
      const r = frame?.getBoundingClientRect();
      show({ card: { who: whoIs(n.room, p), x: e.clientX + (r?.x ?? 0), y: e.clientY + (r?.y ?? 0) } });
    };
    const heard = new WeakSet<Document>();
    const own = menu();
    // a frame is listened to once the pointer is over it; one that loads anew is a new document
    const over = (e: PointerEvent) => {
      const f = e.target;
      if (!(f instanceof HTMLIFrameElement)) return;
      try {
        const d = f.contentDocument;
        if (!d || heard.has(d)) return;
        heard.add(d);
        d.addEventListener('pointerdown', press, true);
        d.addEventListener('contextmenu', menu(f), true);
      } catch { /* not ours */ }
    };
    addEventListener('pointerdown', press, true);
    addEventListener('contextmenu', own, true);
    addEventListener('pointerover', over, true);
    return () => {
      removeEventListener('pointerdown', press, true);
      removeEventListener('contextmenu', own, true);
      removeEventListener('pointerover', over, true);
    };
  }, []);

  // ---- friends may come along while I wait in a lobby ----
  const code = lobby ? (room?.code ?? null) : null, game = room?.game, some = list.some((f) => f.state === 'friend');
  useEffect(() => {
    if (!ready || !some || !code) return;
    const say = () => void waitIn(code, game);
    say();
    const t = setInterval(say, 60_000);
    return () => {
      clearInterval(t);
      void waitIn(null);
    };
  }, [ready, some, code, game]);

  // ---- an invitation ----
  const here = invite && invite.code === room?.code;
  useEffect(() => {
    if (!invite) return;
    if (here) return dropInvite();
    const still = blinkTitle(`● ${invite.name} lädt dich ein`), t = setTimeout(dropInvite, INVITE_MS);
    return () => {
      clearTimeout(t);
      still();
    };
  }, [invite, here]);

  // once opened, the windows stay loaded
  const [loaded, setLoaded] = useState(false);
  const any = view.panel || !!view.card || !!view.stage;
  useEffect(() => { if (any) setLoaded(true); }, [any]);
  useEffect(() => { if (!ready) show({ panel: false, card: null, stage: null }); }, [ready]);
  const others = players.some((p) => p.id !== me && !p.isBot), face = invite && AVATARS[invite.avatar];

  return (
    <>
      {ready && lobby && !quiet && <FriendsButton className={room?.game === 'krone' ? 'fr-lobby rechts' : 'fr-lobby'} label="Freunde einladen" />}
      <AnimatePresence>
        {invite && !here && !quiet && (
          <motion.div key={invite.id + invite.code} role="status" className="fr-ruf" initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.23, 1, 0.32, 1] } }} exit={{ opacity: 0, y: -12, transition: { duration: 0.15 } }}>
            <span className="bild" style={{ background: (PROFILE_COLORS[invite.color] ?? PROFILE_COLORS[0]!).hex }}>{face && <Avatar index={invite.avatar} className={face.round ? 'size-full !rounded-none' : 'size-[78%]'} />}</span>
            <div><b>{invite.name} lädt dich ein</b><small>{ALL_GAMES.find((g) => g.id === invite.game)?.name ?? 'Tabletop'}{room && (room.hostId === me && others ? ', dein Raum endet dann für alle' : ', du verlässt dafür deinen Raum')}</small></div>
            <button type="button" className="ja" onClick={() => { dropInvite(); onJoin(invite.code); }}>Mitspielen</button>
            <button type="button" className="nein" aria-label="Ablehnen" onClick={dropInvite}><svg viewBox="0 0 24 24" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button>
          </motion.div>
        )}
      </AnimatePresence>
      {(loaded || any) && ready && <Suspense fallback={null}><Windows room={room ? { code: room.code, game: room.game } : null} onJoin={onJoin} /></Suspense>}
    </>
  );
}
