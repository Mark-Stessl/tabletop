import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAccount } from './net/account';
import { wearDice } from './ui/profile/dice';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { useRoom } from './net/useRoom';
import { Holding, useAnyPageUp, useAnyTableUp } from './net/loading';
import { calmWished, Passage, usePassage } from './ui/passage/Passage';
import { Veiled } from './ui/passage/veiled';
import { Waiting } from './ui/Waiting';
import { EscMenu } from './ui/EscMenu';
import { MatchCoins } from './ui/MatchCoins';
import { getUrlRoom, setUrlRoom } from './net/session';
import { FriendsHost } from './ui/friends/FriendsHost';
import { blinkTitle, openInvitation, takeInvitations, type Invitation } from './net/oneTab';
import { InviteCard } from './ui/Invitations';
import { Landing, loadGame } from './ui/Landing';
import { Lobby } from './ui/Lobby';
import { Game } from './ui/Game';
import { LazyBackdrop, type BackdropKind } from './ui/LazyScene';
import { BackdropBoard, useIdleMount, warmStills } from './ui/BackdropBoard';
import { LOW_POWER } from './scene/quality';
import { krone, SG_COLORS, stadtgold, type GameId, type RoomInfo, type SgSeat } from '@tabletop/shared';
import { ConnectionBanner } from './ui/ConnectionBanner';
import { loadStage, SgLobby } from './ui/stadtgold/SgLobby';
import { SgGame } from './ui/stadtgold/SgGame';

import { FbLobby } from './ui/farbblitz/FbLobby';
import { FbGame } from './ui/farbblitz/FbGame';
import { HpLobby } from './ui/hoppel/HpLobby';
import { HpGame } from './ui/hoppel/HpGame';
const loadEgg = () => import('./ui/eialarm/Game');
const EggGame = lazy(loadEgg);
/** Hildegard's barn, once it has been asked for */
let barn: Promise<typeof import('./ui/eialarm/nest')> | undefined;
import { CrLobby } from './ui/crocodoc/CrLobby';
import { CrGame } from './ui/crocodoc/CrGame';
import { SeLobby } from './ui/seeschlacht/SeLobby';
import { SeGame } from './ui/seeschlacht/SeGame';
import { SE_TOASTER } from './ui/seeschlacht/seStyle';
import { KrScreen } from './ui/KrScreen';
import { warmAvatars } from './ui/profile/avatars';
import { WkScreen } from './ui/WkScreen';
import { DbScreen } from './ui/donnerbalken/DbScreen';
import { CR_TOASTER } from './ui/crocodoc/crStyle';
import { ZwLobby } from './ui/zinnenwacht/ZwLobby';
import { ZwGame } from './ui/zinnenwacht/ZwGame';
import { ZW_TOASTER } from './ui/zinnenwacht/zwStyle';
import { EcLobby } from './ui/eichhoernchen/EcLobby';
import { EcGame } from './ui/eichhoernchen/EcGame';
import { EC_TOASTER } from './ui/eichhoernchen/ecStyle';
import { DhLobby } from './ui/drachenhort/DhLobby';
import { DhGame } from './ui/drachenhort/DhGame';
import { DH_GAME_TOASTER, DH_TOASTER } from './ui/drachenhort/dhStyle';
import { OrLobby } from './ui/orakel/OrLobby';
import { OrGame } from './ui/orakel/OrGame';
import { EASE_OUT, ERROR_TEXT, ERROR_TOAST_MS, Spinner, TOAST_MS } from './ui/common';

/** errors that mean "this room can't be joined" — drop the stale invite / code */
const JOIN_ERRORS = new Set(['ROOM_NOT_FOUND', 'ROOM_FULL', 'ALREADY_STARTED', 'ROOM_CLOSED', 'HOST_GONE']);

/**
 * The host badge (and its hover field) is built like each game's own buttons (by the screen name's first
 * letters): --tip-bg/--tip-ink/--tip-line/--host-bw/--lip the button, --glow its halo, --coin/--coin-ink
 * the crown, --tip-head the hover headline.
 */
const ACCENT: Record<string, string> = {
  // cream buttons in a wooden rim, the board's red
  me: '[--tip-bg:#0e3547] [--tip-ink:#f4ead0] [--tip-line:#a9693a] [--host-bw:3px] [--lip:0_3px_0_#4a2711] [--glow:240_166_60] [--coin:#f0a63c] [--coin-ink:#2b1a05] [--tip-head:#ffc86b]',
  // the navy and gold of the town's buttons
  sg: '[--tip-bg:linear-gradient(180deg,_#1d2c4d,_#131d36)] [--tip-ink:#fff8ec] [--tip-line:#e0ae3a] [--lip:0_8px_18px_-10px_#000] [--glow:247_217_138] [--coin:#e0ae3a] [--coin-ink:#2a1c00] [--tip-head:#f7d98a]',
  // the felt buttons of the table (Gnadenlos: fbLook.ts)
  fb: '[--tip-bg:radial-gradient(120%_140%_at_50%_0%,_#1f6a47,_#0e3624_80%)] [--tip-ink:#fff8ec] [--tip-line:#5a3a22] [--host-bw:3px] [--lip:0_4px_0_#3c2716] [--glow:255_210_58] [--coin:#ffd23a] [--coin-ink:#1b1d2e] [--tip-head:#ffd23a]',
  // light wood with a bark rim, the leaf green of the go button
  hp: '[--tip-bg:linear-gradient(180deg,_#f7d9a6,_#eab676)] [--tip-ink:#4a2611] [--tip-line:#6e3517] [--lip:0_3px_0_#4f260f] [--glow:126_196_98] [--coin:#4f8f42] [--coin-ink:#fffaf0] [--tip-head:#2f6a27]',
  // the cabin's blue with foam and lime
  cr: '[--tip-bg:linear-gradient(165deg,_#116693,_#064473)] [--tip-ink:#eafcff] [--tip-line:#6bdaf6] [--lip:0_4px_0_#032740] [--glow:192_250_98] [--coin:#c0fa62] [--coin-ink:#144319] [--tip-head:#c0fa62]',
  // the command bridge at night: radar green on dark glass with brass
  se: '[--tip-bg:linear-gradient(165deg,_#0b2342,_#061427)] [--tip-ink:#e3f2ff] [--tip-line:#3f9bff] [--lip:0_4px_0_#020a16] [--glow:70_170_255] [--coin:#3f9bff] [--coin-ink:#04162e] [--tip-head:#46b8ff]',
  // pine green with a gold edge
  ec: '[--tip-bg:linear-gradient(#214e3d,_#0c3028)] [--tip-ink:#fff5d8] [--tip-line:#edbe73] [--lip:0_4px_0_#432617] [--glow:255_218_136] [--coin:#ffd475] [--coin-ink:#502711] [--tip-head:#ffda88]',
  // Drachenhort: night stone with a bronze edge and ember orange
  dh: '[--tip-bg:linear-gradient(#2f2844,_#1b1628)] [--tip-ink:#f6ead2] [--tip-line:#a98a5c] [--lip:0_4px_0_#0d0a17] [--glow:255_157_77] [--coin:#ffc46b] [--coin-ink:#2a1002] [--tip-head:#ffc46b]',
  // dark castle stone with an iron edge and torch orange
  zw: '[--tip-bg:linear-gradient(#33383d,_#23272b)] [--tip-ink:#f0e6cf] [--tip-line:#8a929a] [--lip:0_4px_0_#0c0e10] [--glow:200_205_210] [--coin:#aab0b6] [--coin-ink:#15181a] [--tip-head:#eceef0]',
  // Donnerbalken: the tavern's dark wood with brass
  do: '[--tip-bg:linear-gradient(180deg,_#3b2313,_#24140b)] [--tip-ink:#ffebb0] [--tip-line:#d9a94a] [--host-bw:2px] [--lip:0_4px_0_#160b04] [--glow:255_190_90] [--coin:#e8ae45] [--coin-ink:#2a1207] [--tip-head:#ffd779]',
  // the night glass of the table with old gold
  or: '[--tip-bg:rgba(22,_28,_68,_0.88)] [--tip-ink:#dfe7ff] [--tip-line:rgba(191,_210,_255,_0.3)] [--host-bw:1px] [--lip:0_8px_20px_-12px_#000] [--glow:233_199_123] [--coin:#e9c77b] [--coin-ink:#1b1405] [--tip-head:#e9c77b]',
};

const screenMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4, transition: { duration: 0.15 } },
  transition: { duration: 0.25, ease: EASE_OUT },
};

// Stepping from the desk into a room and back. Only opacity and transform: blurring or clipping a
// whole screen is repainted every frame and stutters.
const deskMotion = {
  initial: { opacity: 0, scale: 1.04 },
  animate: { opacity: 1, scale: 1, transition: { duration: 0.3, ease: EASE_OUT } },
  exit: { opacity: 0, scale: 1.05, transition: { duration: 0.18 } },
} as const;
const roomMotion = {
  initial: { opacity: 0, y: 16, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease: EASE_OUT } },
  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.16 } },
} as const;

/** under the menu while the window opens */
const CUT = { initial: false, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, transition: { duration: 0 } } } as const;

/** what the Stadtgold lobby shows itself while nobody is in a room yet */
const SG_WAITING = {
  room: { code: '', hostId: 'me', game: 'stadtgold' } as RoomInfo,
  seats: [{ id: 'me', name: '', color: SG_COLORS[0]!, token: null, connected: true }] as SgSeat[],
  settings: stadtgold.defaultSettings(),
};

/** 3D backdrops kept alive at once (each is a WebGL context): fewer on phones */
const MAX_BACKDROPS = typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches ? 2 : 4;

export function App() {
  const r = useRoom();
  const [invite, setInvite] = useState<string | null>(() => getUrlRoom());
  const [joinFailed, setJoinFailed] = useState(0);
  // my profile picture goes to the room, so the lobbies show it (bots and guests keep the default)
  const account = useAccount();
  const lookAvatar = account.status === 'in' ? account.avatar : -1;
  const lookColor = account.status === 'in' ? account.color : -1;
  // my dice skin too, unless I keep this game's own die
  const lookDice = account.status === 'in' && !account.diceOff.includes(r.game ?? '') ? account.dice : 0;
  const lookId = account.status === 'in' ? account.id : '';
  const sendLook = useRef(r.look);
  sendLook.current = r.look;
  const lookRoom = r.room?.code;
  useEffect(() => {
    if (lookAvatar >= 0 && lookRoom && r.connection === 'open') sendLook.current(lookAvatar, lookColor, lookDice, lookId);
  }, [lookAvatar, lookColor, lookDice, lookId, lookRoom, r.playerId, r.connection]);
  const looks = r.room?.looks;
  useEffect(() => wearDice(looks), [looks]);
  useEffect(() => {
    const t = setTimeout(() => (window.requestIdleCallback ?? setTimeout)(() => warmAvatars()), 1500);
    return () => clearTimeout(t);
  }, []);
  const hasState = !!r.state || !!r.sg || !!r.fb || !!r.hp || !!r.or || !!r.kr || !!r.wk || !!r.db || !!r.cr || !!r.se || !!r.ec || !!r.zw || !!r.dh;

  // a new match waits for every table: say mine is up, and show whom the others wait for
  const loading = r.room?.loading;
  const tableUp = useAnyTableUp();
  const pageUp = useAnyPageUp();
  useEffect(() => {
    if (tableUp && r.playerId && loading?.includes(r.playerId)) r.ready();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableUp, loading]);
  const seated: { id: string; name: string; isBot?: boolean }[] = r.state?.players ?? r.sg?.seats ?? r.fb?.seats ?? r.hp?.seats ?? r.cr?.seats ?? r.ec?.seats ?? r.zw?.seats ?? r.dh?.seats ?? r.or?.seats ?? r.kr?.seats ?? r.wk?.seats ?? r.db?.seats ?? [];
  const waitingFor = tableUp ? seated.filter((p) => p.id !== r.playerId && loading?.includes(p.id)).map((p) => p.name) : [];

  useEffect(() => {
    if (!r.error) return;
    if (!hasState && JOIN_ERRORS.has(r.error.code)) {
      setInvite(null);
      setUrlRoom(null);
      setJoinFailed((n) => n + 1);
    }
    // one id: a repeated error replaces the visible toast instead of stacking
    toast.error(ERROR_TEXT[r.error.code] ?? r.error.message, { id: 'room-error', duration: ERROR_TOAST_MS });
    // only when a new error arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.error]);

  // from the menu into a room and back: a window in the shape of the game opens in the menu
  const { state: passage, begin, step } = usePassage();
  const menu = useRef<HTMLDivElement>(null);
  const inRoom = !!r.room && hasState;
  // music and effects are set per game: what you change in Seeschlacht stays in Seeschlacht
  const sgRoom = r.game === 'stadtgold' && !!r.sg;
  const fbRoom = r.game === 'farbblitz' && !!r.fb;
  const hpRoom = r.game === 'hoppel' && !!r.hp;
  const orRoom = r.game === 'orakel' && !!r.or;
  const crRoom = (r.game === 'crocodoc'||r.game==='eialarm') && !!r.cr;
  const seRoom = r.game === 'seeschlacht' && !!r.se;
  const ecRoom = r.game === 'eichhoernchen' && !!r.ec;
  const zwRoom = r.game === 'zinnenwacht' && !!r.zw;
  const dhRoom = r.game === 'drachenhort' && !!r.dh;
  const real =
    r.restoring && !inRoom
      ? 'restoring'
      : !inRoom
        ? 'landing'
        : r.kr ? 'krone' : r.wk ? 'wolkenkurbel' : r.db ? 'donnerbalken' : dhRoom ? (r.dh!.game ? 'dhGame' : 'dhLobby') : zwRoom
          ? r.zw!.game
            ? 'zwGame'
            : 'zwLobby'
          : ecRoom
          ? r.ec!.game
            ? 'ecGame'
            : 'ecLobby'
          : seRoom
          ? r.se!.game
            ? 'seGame'
            : 'seLobby'
          : crRoom
          ? r.cr!.game
            ? 'crGame'
            : 'crLobby'
          : orRoom
          ? r.or!.game
            ? 'orGame'
            : 'orLobby'
          : hpRoom
          ? r.hp!.game
            ? 'hpGame'
            : 'hpLobby'
          : fbRoom
          ? r.fb!.game
            ? 'fbGame'
            : 'fbLobby'
          : sgRoom
          ? r.sg!.game
            ? 'sgGame'
            : 'sgLobby'
          : r.state?.phase === 'lobby'
            ? 'lobby'
            : 'game';
  // joined by a code or a link: only now it is known which game it is
  const was = useRef(real);
  useLayoutEffect(() => {
    if (was.current === 'landing' && real !== 'landing' && real !== 'restoring' && r.game) begin(r.game, true);
    was.current = real;
  }, [real, r.game, begin]);
  const screen = real;
  // the menu lies on top until the window is wide open, and again while it closes
  const entering = was.current === 'landing' && real !== 'landing' && real !== 'restoring' && !!r.game && !calmWished();
  const atMenu = real === 'landing' || !!passage || entering;
  // under it nothing needs to fade; the pages in a frame say themselves when they are drawn
  const veiled = !!passage || entering;
  const desk = veiled ? CUT : deskMotion;
  const room = veiled ? CUT : roomMotion;
  const failed = !r.pending && real === 'landing';
  // these say themselves when there is something to see
  const slowPage = real === 'krone' || real === 'wolkenkurbel' || real === 'sgLobby' || r.game === 'eialarm';
  const there = passage?.into ? real !== 'landing' && (!slowPage || pageUp) : true;
  // the home page shows its own pictures: a board only sits behind the invite view
  const [landingGame, setLandingGame] = useState<GameId>(loadGame);
  /** the game whose page is got ready behind the menu; `visit` gives every room a fresh one */
  const [early, setEarly] = useState<GameId | null>(null);
  const [visit, setVisit] = useState(0);
  const inside = real === 'krone' || real === 'wolkenkurbel';
  useEffect(() => {
    if (!inside) return;
    return () => {
      setEarly(null);
      setVisit((n) => n + 1);
    };
  }, [inside]);
  useEffect(() => {
    if (LOW_POWER || real !== 'landing' || veiled || early === landingGame) return;
    const id = setTimeout(() => (window.requestIdleCallback ?? setTimeout)(() => {
      setEarly(landingGame);
      if (landingGame === 'stadtgold') void loadStage();
      if (landingGame === 'eialarm') {
        void loadEgg().catch(() => undefined);
        barn ??= import('./ui/eialarm/nest');
        void barn.then((b) => b.prepareNest()).catch(() => (barn = undefined));
      }
    }), 700);
    return () => clearTimeout(id);
  }, [real, veiled, early, landingGame]);
  useEffect(() => {
    if (!r.game || r.game === 'eialarm') return;
    void barn?.then((b) => b.dropNest());
    barn = undefined;
  }, [r.game]);
  const showBackdrop = !(screen === 'landing' && !invite) && r.game !== 'eialarm' && screen !== 'game' && screen !== 'sgGame' && screen !== 'fbGame' && screen !== 'hpGame' && screen !== 'crGame' && screen !== 'seGame' && screen !== 'seLobby' && screen !== 'orGame' && screen !== 'orLobby' && screen !== 'krone' && screen !== 'wolkenkurbel' && screen !== 'donnerbalken' && screen !== 'ecGame' && screen !== 'zwGame' && screen !== 'dhGame' && screen !== 'dhLobby';
  // the 3D board waits until the page is idle; a drawn board shows meanwhile (and on weak devices)
  const idle = useIdleMount();
  // the backdrop shows the game picked on the landing page, or the game of the lobby
  const kind: BackdropKind = screen === 'landing' ? landingGame === 'eialarm' || landingGame === 'krone' || landingGame === 'wolkenkurbel' || landingGame === 'donnerbalken' || landingGame === 'drachenhort' ? 'orakel' : landingGame : screen === 'ecLobby' ? 'eichhoernchen' : screen === 'zwLobby' ? 'zinnenwacht' : screen === 'hpLobby' ? 'hoppel' : screen === 'crLobby' ? 'crocodoc' : screen === 'sgLobby' ? 'stadtgold' : screen === 'fbLobby' ? 'farbblitz' : 'mensch';
  // 3D backdrops stay alive (paused) once loaded, so switching back is a plain cross-fade. A new one is
  // only started once you stop clicking through the games; the drawing covers the wait.
  const [mounted, setMounted] = useState<BackdropKind[]>([]);
  const [ready3d, setReady3d] = useState<BackdropKind[]>([]);
  useEffect(() => {
    if (!showBackdrop) {
      // a game screen: give the GPU back to the game
      if (mounted.length) {
        setMounted([]);
        setReady3d([]);
      }
      return;
    }
    // building it would stop the opening window for a moment
    if (veiled || mounted.includes(kind)) return;
    const id = setTimeout(() => {
      const next = mounted.slice(-(MAX_BACKDROPS - 1)).concat(kind);
      setMounted(next);
      setReady3d((rs) => rs.filter((k) => next.includes(k)));
    }, 750);
    return () => clearTimeout(id);
  }, [kind, showBackdrop, mounted, veiled]);
  // the menu covers it: painted beforehand, the picture of the lobby costs nothing when the window opens
  const laidOut = screen === 'landing' && early === landingGame;
  const board3d = mounted.includes(kind) && ready3d.includes(kind);
  const leaveFor = (to: Invitation | null) => {
    setInvite(to?.code ?? null);
    const go = () => {
      r.leave();
      if (to) openInvitation(to);
    };
    if (r.game) begin(r.game, false, go);
    else go();
  };
  const leave = () => leaveFor(null);
  // a friend's room: straight in, after leaving the one I am in
  const [follow, setFollow] = useState<string | null>(null);
  const joinFriend = (code: string) => {
    if (code === r.room?.code) return;
    setInvite(null);
    setFollow(code);
    if (r.game) leave();
  };
  // an invite link opened in a new tab lands here; in a room you are asked first
  const [invited, setInvited] = useState<Invitation | null>(null);
  const framed = r.kr ?? r.wk ?? r.db;
  const busy = real !== 'landing' || r.pending || veiled;
  const now = useRef({ busy, code: null as string | null });
  now.current = { busy, code: r.room?.code ?? null };
  useEffect(() => {
    let still = () => {};
    const stop = takeInvitations(
      () => now.current.code,
      (inv) => {
        still();
        still = blinkTitle(`● Einladung · ${inv.code}`);
        if (now.current.busy) return setInvited(inv);
        openInvitation(inv);
        setInvite(inv.code);
      },
    );
    return () => {
      still();
      stop();
    };
  }, []);
  useEffect(() => {
    if (!follow || busy || account.status !== 'in') return;
    setFollow(null);
    r.join(follow, account.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [follow, busy]);
  // the room ended meanwhile: no need to ask any more
  useEffect(() => {
    if (!invited || busy) return;
    openInvitation(invited);
    setInvite(invited.code);
    setInvited(null);
  }, [invited, busy]);

  // the lobby's picture is fetched while you look at the game's page, not when you click
  const next = r.game ?? landingGame;
  useEffect(() => {
    if (veiled) return;
    const id = setTimeout(() => (window.requestIdleCallback ?? setTimeout)(() => warmStills(next)), 500);
    return () => clearTimeout(id);
  }, [next, veiled]);

  return (
    <Veiled.Provider value={veiled}>
    <MotionConfig reducedMotion={veiled ? 'always' : 'user'}>
      <div className={`app relative min-h-[100dvh] [isolation:isolate] ${ACCENT[screen.slice(0, 2)] ?? ACCENT.me}`} data-screen={screen}>
        <div className="backdrop fixed inset-0 z-[0] opacity-[0] [transition:opacity_400ms_var(--ease-out)] pointer-events-none data-[visible]:opacity-[1]" data-visible={showBackdrop || laidOut || undefined} style={veiled ? { transition: 'none' } : undefined} data-3d={board3d || undefined} aria-hidden>
          <div className="backdrop__board absolute [inset:-4%] [filter:brightness(0.72)] [transform:scale(1.04)]">
            {(showBackdrop || laidOut) && <BackdropBoard kind={kind} animal={r.cr?.animal} map={kind === 'mensch' ? (r.state?.harbour ? 'harbour' : 'sea') : r.hp?.map} />}
            {showBackdrop &&
              idle &&
              mounted.map((k) => (
                <LazyBackdrop
                  key={k}
                  kind={k}
                  active={k === kind}
                  players={r.state?.players.map((p) => p.color)}
                  board={r.state?.board ?? 4}
                  seats={r.hp?.seats.map((s) => s.color)}
                  map={r.hp?.map}
                  harbour={!!r.state?.harbour}
                  onReady={() => setReady3d((rs) => (rs.includes(k) ? rs : [...rs, k]))}
                />
              ))}
          </div>
          <div className="backdrop__veil absolute inset-0 [background:radial-gradient(60%_45%_at_50%_8%,_rgba(255,_190,_120,_0.12),_transparent_70%),_radial-gradient(140%_100%_at_50%_40%,_transparent_35%,_rgba(10,_7,_5,_0.85)_100%),_linear-gradient(180deg,_rgba(18,_13,_10,_0.15),_rgba(18,_13,_10,_0.6))] after:content-[''] after:absolute after:inset-0 after:opacity-[0.06] after:[mix-blend-mode:overlay] after:[background-image:url('data:image/svg+xml,%3Csvg_xmlns='http://www.w3.org/2000/svg'_width='160'_height='160'%3E%3Cfilter_id='n'%3E%3CfeTurbulence_type='fractalNoise'_baseFrequency='.9'_numOctaves='2'_stitchTiles='stitch'/%3E%3C/filter%3E%3Crect_width='100%25'_height='100%25'_filter='url(%23n)'/%3E%3C/svg%3E')]" />
        </div>

        <Holding.Provider value={!!loading?.length}>
        {/* these two are pages of their own: the menu gets them ready while you look at the game, and the room moves in */}
        {(screen === 'krone' || (screen === 'landing' && early === 'krone')) && (
          <KrScreen key={'krone' + visit} room={r.kr ? r.room : null} seats={r.kr?.seats ?? []} game={r.kr?.game ?? null} lands={r.kr?.lands ?? krone.classic} conquest={!!r.kr?.conquest} myId={r.playerId} host={r.isHost} onAdd={r.addBot} onRemove={r.removePlayer} onStart={r.start} onLands={r.krLands} onMode={r.krMode} onAction={r.krAction} onFaction={r.krFaction} onPace={r.krPace} onLeave={leave} />
        )}
        {(screen === 'wolkenkurbel' || (screen === 'landing' && early === 'wolkenkurbel')) && (
          <WkScreen key={'wolkenkurbel' + visit} room={r.wk ? r.room : null} seats={r.wk?.seats ?? []} game={r.wk?.game ?? null} myId={r.playerId} host={r.isHost} onAdd={r.addBot} onRemove={r.removePlayer} onStart={r.start} onFigure={r.wkFigure} ship={!!r.wk?.ship} onMap={r.wkMap} onAction={r.wkAction} onLeave={leave} />
        )}
        <AnimatePresence mode="wait">
          {screen === 'restoring' && (
            <motion.div key="restoring" className="screen center" {...screenMotion}>
              <div className="flex flex-col items-center gap-[14px] text-muted">
                <span className="inline-flex items-center gap-[10px]">
                  <Spinner /> Verbinde mit deinem Raum…
                </span>
                <button className="btn btn--ghost btn--sm" onClick={r.leave}>
                  Abbrechen
                </button>
              </div>
            </motion.div>
          )}
          {screen === 'lobby' && r.room && r.state && (
            <motion.div key="lobby" className="screen" {...room}>
              <Lobby
                room={r.room}
                state={r.state}
                playerId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAddBot={r.addBot}
                onBoard={r.menschBoard}
                onMap={r.menschMap}
                onQuick={r.menschQuick}
                onRemove={r.removePlayer}
                onStart={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'game' && r.room && r.state && (
            <motion.div key="game" className="screen screen--game" {...screenMotion}>
              <Game
                // a new match is a new table
                key={r.room.match}
                room={r.room}
                state={r.state}
                events={r.events}
                eventsVersion={r.eventsVersion}
                myColor={r.myColor}
                playerId={r.playerId}
                hostTab={r.hostTab}
                onRoll={r.roll}
                onMove={r.move}
                onAgain={r.isHost ? r.start : undefined}
                onLeave={leave}
              />
            </motion.div>
          )}
          {/* its stage is a 3D picture: it stands ready behind the menu too */}
          {((screen === 'sgLobby' && r.room && r.sg) || (screen === 'landing' && early === 'stadtgold')) && (
            <motion.div key="sg-lobby" className="screen" {...room} inert={!r.sg} style={r.sg ? undefined : { position: 'fixed', inset: 0, overflow: 'hidden', visibility: 'hidden' }}>
              <SgLobby
                room={r.sg && r.room ? r.room : SG_WAITING.room}
                seats={r.sg?.seats ?? SG_WAITING.seats}
                settings={r.sg?.settings ?? SG_WAITING.settings}
                playerId={r.sg ? r.playerId : 'me'}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onPickToken={r.sgPickToken}
                onSettings={r.sgSettings}
                onRemove={r.removePlayer}
                onAddBot={r.addBot}
                onStart={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'sgGame' && r.room && r.sg?.game && (
            <motion.div key="sg-game" className="screen screen--game" {...screenMotion}>
              <SgGame
                key={r.room.match}
                room={r.room}
                sg={{ ...r.sg, game: r.sg.game }}
                sgError={r.sgError}
                myId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAction={r.sgAction}
                onAgain={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'fbLobby' && r.room && r.fb && (
            <motion.div key="fb-lobby" className="screen" {...room}>
              <FbLobby
                room={r.room}
                seats={r.fb.seats}
                mode={r.fb.mode}
                onMode={r.fbMode}
                playerId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAddBot={r.addBot}
                onRemove={r.removePlayer}
                onStart={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'fbGame' && r.room && r.fb?.game && (
            <motion.div key="fb-game" className="screen screen--game" {...screenMotion}>
              <FbGame
                room={r.room}
                fb={{ ...r.fb, game: r.fb.game }}
                error={r.error}
                myId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAction={r.fbAction}
                onAgain={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'hpLobby' && r.room && r.hp && (
            <motion.div key="hp-lobby" className="screen" {...room}>
              <HpLobby
                room={r.room}
                seats={r.hp.seats}
                map={r.hp.map}
                onMap={r.hpMap}
                playerId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAddBot={r.addBot}
                onRemove={r.removePlayer}
                onStart={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'hpGame' && r.room && r.hp?.game && (
            <motion.div key="hp-game" className="screen screen--game" {...screenMotion}>
              <HpGame
                room={r.room}
                hp={{ ...r.hp, game: r.hp.game }}
                error={r.error}
                myId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAction={r.hpAction}
                onAgain={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {(screen === 'crLobby'||screen==='crGame') && r.game==='eialarm' && r.room && r.cr && (
            <motion.div key="egg" className="screen screen--game" {...screenMotion}>
              <Suspense fallback={<div className="absolute inset-0 grid place-items-center bg-[#100e22] text-[#ffe5ae]">Hildegard zieht ein …</div>}>
                <EggGame seats={r.cr.seats} game={r.cr.game} events={r.cr.events} code={r.room.code} looks={r.room.looks}
                  myId={r.playerId} host={r.isHost} add={r.addBot} remove={r.removePlayer}
                  start={r.start} leave={leave} send={r.crAction} />
              </Suspense>
            </motion.div>
          )}
          {screen === 'crLobby' && r.game!=='eialarm' && r.room && r.cr && (
            <motion.div key="cr-lobby" className="screen" {...room}>
              <CrLobby room={r.room} seats={r.cr.seats} animal={r.cr.animal} onAnimal={r.crAnimal} playerId={r.playerId} isHost={r.isHost} hostTab={r.hostTab} onAddBot={r.addBot} onRemove={r.removePlayer} onStart={r.start} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'crGame' && r.game!=='eialarm' && r.room && r.cr?.game && (
            <motion.div key="cr-game" className="screen screen--game" {...screenMotion}>
              <CrGame room={r.room} cr={{ ...r.cr, game: r.cr.game }} error={r.error} myId={r.playerId} isHost={r.isHost} hostTab={r.hostTab} onAction={r.crAction} onAgain={r.start} onAnimal={r.crAnimal} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'zwLobby' && r.room && r.zw && (
            <motion.div key="zw-lobby" className="screen" {...room}>
              <ZwLobby room={r.room} seats={r.zw.seats} onHouse={r.zwHouse} playerId={r.playerId} isHost={r.isHost} hostTab={r.hostTab} onAddBot={r.addBot} onRemove={r.removePlayer} onStart={r.start} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'zwGame' && r.room && r.zw?.game && (
            <motion.div key="zw-game" className="screen screen--game" {...screenMotion}>
              <ZwGame room={r.room} zw={{ ...r.zw, game: r.zw.game }} error={r.error} myId={r.playerId} isHost={r.isHost} hostTab={r.hostTab} onAction={r.zwAction} onAgain={r.start} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'dhLobby' && r.room && r.dh && (
            <motion.div key="dh-lobby" className="screen" {...room}>
              <DhLobby room={r.room} seats={r.dh.seats} mode={r.dh.mode} playerId={r.playerId} isHost={r.isHost} hostTab={r.hostTab} onMode={r.dhMode} onAddBot={r.addBot} onRemove={r.removePlayer} onStart={r.start} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'dhGame' && r.room && r.dh?.game && (
            <motion.div key="dh-game" className="screen screen--game" {...screenMotion}>
              <DhGame room={r.room} dh={{ ...r.dh, game: r.dh.game }} error={r.error} myId={r.playerId} isHost={r.isHost} hostTab={r.hostTab} onAction={r.dhAction} onPose={r.dhPose} onAgain={r.start} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'ecLobby' && r.room && r.ec && (
            <motion.div key="ec-lobby" className="screen" {...room}>
              <EcLobby room={r.room} seats={r.ec.seats} playerId={r.playerId} isHost={r.isHost} hostTab={r.hostTab} onAddBot={r.addBot} onRemove={r.removePlayer} onStart={r.start} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'ecGame' && r.room && r.ec?.game && (
            <motion.div key="ec-game" className="screen screen--game" {...screenMotion}>
              <EcGame room={r.room} ec={{ ...r.ec, game: r.ec.game }} error={r.error} myId={r.playerId} isHost={r.isHost} hostTab={r.hostTab} onAction={r.ecAction} onAgain={r.start} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'seLobby' && r.room && r.se && (
            <motion.div key="se-lobby" className="screen" {...room}>
              <SeLobby room={r.room} seats={r.se.seats} level={r.se.level} onLevel={r.seLevel} playerId={r.playerId} isHost={r.isHost} hostTab={r.hostTab} onAddBot={r.addBot} onRemove={r.removePlayer} onStart={r.start} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'seGame' && r.room && r.se?.game && (
            <motion.div key="se-game" className="screen screen--game" {...screenMotion}>
              <SeGame room={r.room} se={{ ...r.se, game: r.se.game }} error={r.error} myId={r.playerId} isHost={r.isHost} hostTab={r.hostTab} onAction={r.seAction} onAgain={r.start} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'donnerbalken' && r.room && r.db && (
            // no blur or scale: the table's frame fills the window
            <motion.div key="donnerbalken" initial={veiled ? false : { opacity: 0 }} animate={{ opacity: 1, transition: roomMotion.animate.transition }} exit={{ opacity: 0 }}>
              <DbScreen room={r.room} seats={r.db.seats} game={r.db.game} myId={r.playerId} host={r.isHost} hostTab={r.hostTab} onAdd={r.addBot} onRemove={r.removePlayer} onStart={r.start} onAction={r.dbAction} onPoint={r.dbPoint} onLeave={leave} />
            </motion.div>
          )}
          {screen === 'orLobby' && r.room && r.or && (
            <motion.div key="or-lobby" className="screen screen--or" {...room}>
              <OrLobby
                room={r.room}
                seats={r.or.seats}
                playerId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAddBot={r.addBot}
                onRemove={r.removePlayer}
                onSign={r.orSign}
                onStart={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
          {screen === 'orGame' && r.room && r.or?.game && (
            <motion.div key="or-game" className="screen screen--game" {...screenMotion}>
              <OrGame
                room={r.room}
                or={{ ...r.or, game: r.or.game }}
                error={r.error}
                myId={r.playerId}
                isHost={r.isHost}
                hostTab={r.hostTab}
                onAction={r.orAction}
                onAgain={r.start}
                onLeave={leave}
              />
            </motion.div>
          )}
        </AnimatePresence>
        </Holding.Provider>
        <AnimatePresence>
          {atMenu && (
            <motion.div key="landing" className="fixed inset-0 z-[5] overflow-hidden" style={passage ? { zIndex: 800 } : undefined} inert={!!passage} {...desk}>
              <div ref={menu} className="absolute inset-0 overflow-x-hidden overflow-y-auto" style={{ opacity: passage && !passage.into && passage.phase === 'wait' ? 0.001 : 1, willChange: passage ? 'transform, clip-path' : undefined }}>
              <Landing
                connection={r.connection}
                pending={r.pending}
                inviteCode={invite}
                joinFailed={joinFailed}
                resumeCode={r.lastSession && (!invite || invite === r.lastSession.code) ? r.lastSession.code : null}
                onResume={r.resume}
                onDismissResume={r.dismissResume}
                onCreate={(name, game) => {
                  begin(game, true);
                  r.create(name, game);
                }}
                onJoin={r.join}
                onDismissInvite={() => setInvite(null)}
                onGameChange={setLandingGame}
              />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>{waitingFor.length > 0 && <Waiting key="waiting" names={waitingFor} />}</AnimatePresence>
        {passage && <Passage state={passage} there={there} failed={failed} menu={menu} step={step} />}
        <AnimatePresence>
          {invited && inRoom && !veiled && (
            <InviteCard
              key={invited.code}
              code={invited.code}
              playing={framed ? !!framed.game : !/lobby/i.test(real)}
              host={r.room?.hostId === r.playerId && seated.some((p) => p.id !== r.playerId && !p.isBot)}
              onStay={() => setInvited(null)}
              onSwitch={() => {
                setInvited(null);
                leaveFor(invited);
              }}
            />
          )}
        </AnimatePresence>
        <ConnectionBanner visible={r.connection === 'reconnecting' && (inRoom || r.restoring)} />
        <MatchCoins room={r} />
        <FriendsHost room={inRoom ? r.room : null} players={seated} me={r.playerId} lobby={inRoom && !atMenu && (framed ? !framed.game : /lobby/i.test(real))} quiet={veiled} onJoin={joinFriend} />
        <EscMenu room={r.room} game={inRoom && !atMenu ? (r.room?.game ?? null) : null} code={r.room?.code ?? ''} players={seated} me={r.playerId} playing={framed ? !!framed.game : !/lobby/i.test(real)} onLeave={leave} />
        <Toaster
          theme="dark"
          position="top-center"
          offset={{ top: `calc(env(safe-area-inset-top) + ${screen === 'dhGame' ? 132 : 16}px)` }}
          mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 64px)' }}
          duration={TOAST_MS}
          toastOptions={screen === 'dhGame' || screen === 'dhLobby' ? { unstyled: true, classNames: screen === 'dhGame' ? DH_GAME_TOASTER : DH_TOASTER, duration: TOAST_MS } : screen === 'zwGame' || screen === 'zwLobby' ? { unstyled: true, classNames: ZW_TOASTER, duration: TOAST_MS } : screen === 'ecGame' || screen === 'ecLobby' ? { unstyled: true, classNames: EC_TOASTER, duration: TOAST_MS } : screen === 'crGame' || screen === 'crLobby' ? { unstyled: true, classNames: CR_TOASTER, duration: TOAST_MS } : screen === 'seGame' || screen === 'seLobby' ? { unstyled: true, classNames: SE_TOASTER, duration: TOAST_MS } : { className: 'toast', duration: TOAST_MS }}
          visibleToasts={3}
        />
      </div>
    </MotionConfig>
    </Veiled.Provider>
  );
}
