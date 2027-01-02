// The player's own page, laid out like a game's inventory: the figure on stage with its equipment
// slots around it, and a drawer with what fits the chosen slot. Locked things can be looked at:
// the stage shows them as a silhouette with their price.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type ComponentType } from 'react';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import { buy as buyItem, cleanName, deleteAccount, saveLook, saveProfileName, signOut, type Account } from '../../net/account';
import { saveName } from '../../net/session';
import { Coin } from '../Coin';
import { Avatar, AVATARS, AVATAR_SETS, byRarity, PROFILE_COLORS, RARITY } from './avatars';
import { DICE, DICE_GAMES, DICE_SHOWN, diceFile, GIFT, warmPictures } from './dice';
import { OPEN_GIFT } from './Gift';
import { Unlock, UnlockReady } from './Unlock';
import { playCue, prepareCue } from '../../audio/cue';
import { Ink } from './Ink';
import { Titles } from './TitleDrawer';
import { titleName } from './titles';
import { useFriends } from '../../net/friends';
import { show as showStage } from '../friends/view';

type Stage = ComponentType<{ skin: number; roll?: number; away?: boolean; className?: string }>;
let loadedStage: Stage | null = null;
const loadStage = () => import('./DiceStage').then((m) => ((loadedStage = m.default), m));
const LazyStage = lazy(loadStage);
const DiceDemo = lazy(() => import('./DiceDemo'));
/** Loads and builds everything for the die, so that it is there at the first click. */
export function warmDice(skin: number) {
  warmPictures();
  void loadStage().then((m) => m.prepareTable(skin)).catch(() => undefined);
}
/** Once loaded it is used directly: React holds back whatever comes out of a Suspense for 0.3 s. */
function DiceStage(p: { skin: number; roll: number; away: boolean; className: string }) {
  const [Stage] = useState<Stage>(() => loadedStage ?? LazyStage);
  return (
    <Suspense fallback={<img src={diceFile(p.skin, 'bild')} alt="" className="size-full" />}>
      <Stage {...p} />
    </Suspense>
  );
}
/** what a bought colour and a bought die sound like */
const SOUND = { color: `${import.meta.env.BASE_URL}unlock/farbe.mp3`, dice: `${import.meta.env.BASE_URL}unlock/wuerfel.mp3` };

type Slot = 'avatar' | 'farbe' | 'titel' | 'wuerfel' | 'figur' | 'karten';
/** a locked thing the player is looking at */
type Peek = { kind: 'avatar' | 'color' | 'dice'; i: number } | null;

const TITLES: Record<Slot, string> = { avatar: 'Avatare', farbe: 'Farben', titel: 'Titel', wuerfel: 'Würfel', figur: 'Spielfiguren', karten: 'Kartenrücken' };
/** coins, sparks and the price rising out of the coin when a purchase went through */
function BuyBurst({ price }: { price: number }) {
  const bits = useMemo(
    () => ({
      coins: Array.from({ length: 5 }, (_, i) => {
        const a = ((-150 + i * 30) * Math.PI) / 180;
        const d = 34 + Math.random() * 26;
        return { x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d - 10) };
      }),
      sparks: Array.from({ length: 8 }, (_, i) => {
        const a = ((i * 45 + Math.random() * 20) * Math.PI) / 180;
        const d = 22 + Math.random() * 22;
        return { x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d) };
      }),
    }),
    [],
  );
  const at = { left: 30, top: '50%' } as const;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className="buy-ring absolute size-[20px] rounded-full border-2 border-[#ffe27a] [margin:-10px_0_0_-10px]" style={at} />
      {bits.coins.map((c, i) => (
        <span key={i} className="buy-coin absolute size-[13px] [margin:-6px_0_0_-6px] [perspective:60px]" style={{ ...at, '--x': `${c.x}px`, '--y': `${c.y}px` } as CSSProperties}>
          <Coin className="size-full" />
        </span>
      ))}
      {bits.sparks.map((s, i) => (
        <span key={i} className="buy-spark absolute size-[7px] [margin:-3px_0_0_-3px] [background:#fff6c0] [clip-path:polygon(50%_0,62%_38%,100%_50%,62%_62%,50%_100%,38%_62%,0_50%,38%_38%)]" style={{ ...at, '--x': `${s.x}px`, '--y': `${s.y}px` } as CSSProperties} />
      ))}
      <span className="buy-rise absolute top-[-6px] left-[30px] inline-flex items-center gap-[4px] [color:#ffd86a] [font:700_20px/1_Fredoka,var(--font-sans)] [text-shadow:0_2px_0_#5a3a00,0_0_8px_#ffb02088]">
        −{price}
        <Coin className="size-[16px]" />
      </span>
    </span>
  );
}

const PRESS = '[transition:translate_0.14s_cubic-bezier(0.23,1,0.32,1),scale_0.14s_cubic-bezier(0.23,1,0.32,1),box-shadow_0.14s_ease,border-color_0.15s_ease] active:[scale:0.95] motion-reduce:[transition:none]';
/** the page's own buttons: the same dark, pressed-in look as its slots */
const BTN = `cursor-pointer rounded-[13px] [border:2px_solid_#ffffff1f] [background:#2c2013] [color:#f4ead0] [font:700_13px/1_var(--font-sans)] [box-shadow:0_4px_0_#0009] hover:[border-color:#ffffff55] hover:[translate:0_-1px] active:[translate:0_3px] active:[box-shadow:0_1px_0_#0009] ${PRESS}`;
const SLOT = `relative grid aspect-square w-full cursor-pointer place-items-center rounded-[12px] p-0 [border:2px_solid_#0006] [background:#2c2013] [color:#f4ead0] [box-shadow:inset_0_3px_10px_#0009] hover:[translate:0_-2px] hover:[border-color:#ffffff66] aria-pressed:[border-color:#ffd23a] aria-pressed:[box-shadow:0_0_0_2px_#ffd23a,0_0_18px_-2px_#ffd23a] ${PRESS}`;
/** a picture covers its slot up to the border */
const FILL = 'size-full !rounded-[10px]';
/** one card holds the whole page; only fine lines inside */
const CARD = 'relative rounded-[26px] [background:linear-gradient(180deg,#221810,#17100a)] [box-shadow:inset_0_1px_0_#ffffff33,0_0_0_1px_#f7d98a55,0_40px_70px_-30px_#000]';
/** behind it: an arch in my colour with a gold edge, game pieces pressed into it (still layers, no animation) */
const ARCH = 'absolute left-[-30vw] right-[-30vw] top-[-62vh] h-[122vh] rounded-[50%] [background:radial-gradient(40%_34%_at_50%_66%,#ffffff4d,#0000_70%),linear-gradient(180deg,color-mix(in_srgb,var(--pf-me)_70%,#000)_45%,var(--pf-me)_75%,color-mix(in_srgb,var(--pf-me)_78%,#fff)_100%)] [box-shadow:0_2px_0_#f7d98a,0_8px_0_#17100a,0_9px_0_#f7d98a66,0_40px_90px_-20px_color-mix(in_srgb,var(--pf-me)_70%,#0000)]';
const PIECES = 'absolute inset-x-0 top-0 h-[55vh] [transition:opacity_0.7s_cubic-bezier(0.4,0,0.2,1)] [mask-image:linear-gradient(180deg,#000_45%,#0000)]';
/** pawn, die, star and card, tiled; a style value because Tailwind would leave its "_" inside url() */
const PIECES_ART = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180' fill='white'><path d='M40 18a10 10 0 0 1 6 18l8 24H26l8-24a10 10 0 0 1 6-18Z'/><path fill-rule='evenodd' d='M122 104h28a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6h-28a6 6 0 0 1-6-6v-28a6 6 0 0 1 6-6Zm8 8a5 5 0 1 0 .1 0Zm12 14a5 5 0 1 0 .1 0Z'/><path d='M136 22l6 13 14 2-10 10 3 14-13-7-13 7 3-14-10-10 14-2Z'/><rect x='30' y='108' width='26' height='38' rx='4' transform='rotate(-14 43 127)'/></svg>",
)}")`;
const SILHOUETTE = '[filter:brightness(0)_invert(1)] opacity-20';
/** each game's category tile: its colour and the figure that stands for it */
const SET_LOOK: Record<string, { color: string; icon: number }> = Object.fromEntries(
  Object.entries({ eichhoernchen: ['#a2582a', 0], tiere: ['#5d7a3a', 0], mensch: ['#a06a3c', 0], stadtgold: ['#2a7f86', 2], farbblitz: ['#1f6a47', 0], hoppel: ['#8a5a33', 0], orakel: ['#4d3876', 0], donnerbalken: ['#9c3b2b', 0], krone: ['#3b4d8f', 0], wolkenkurbel: ['#3a4f9a', 0], glutruine: ['#7d2430', 0], eialarm: ['#a7391e', 0], crocodoc: ['#2f8f6a', 0], zinnenwacht: ['#6c747c', 0], seeschlacht: ['#1f5fa8', 0] } as const).map(
    ([id, [color, n]]) => [id, { color, icon: AVATAR_SETS.find((s) => s.id === id)!.items[n]!.index }],
  ),
);
/** slots in the drawer: at least four full rows; a bigger set gets more rows and the drawer glides open */
const CELLS = 16;
const cellsFor = (items: number) => Math.max(CELLS, Math.ceil(items / 4) * 4);
const EMPTY = 'aspect-square rounded-[12px] [background:#2c2013] [box-shadow:inset_0_3px_10px_#0009] opacity-40';
/** a new view of the drawer fades up in place: no waiting for the old one to leave */
const SWAP = '[animation:pf-swap_0.28s_cubic-bezier(0.23,1,0.32,1)] motion-reduce:[animation:none]';
const NOTE = 'rounded-full [background:#00000059] p-[5px_10px] [color:#fff6da] [font:700_12px/1_var(--font-sans)]';
const SOFT = { type: 'spring', duration: 0.45, bounce: 0.3 } as const;

/** `from`: where the page opens out of and closes back into (the Profil button) */
export function ProfilePage({ me, onClose, from }: { me: Extract<Account, { status: 'in' }>; onClose: () => void; from?: { x: number; y: number } }) {
  const still = useReducedMotion();
  const friends = useFriends().ready;
  const at = from ? `${from.x}px ${from.y}px` : '50% 0px';
  const [draft, setDraft] = useState(me.name);
  const [slot, setSlot] = useState<Slot>('avatar');
  const [set, setSet] = useState(AVATARS[me.avatar]?.set ?? 'tiere');
  const [peek, setPeek] = useState<Peek>(null);
  const [menu, setMenu] = useState(false);
  const stage = useRef<HTMLElement>(null);

  const [buying, setBuying] = useState(false);
  const [burst, setBurst] = useState(0);
  /** the figure that is being unlocked right now */
  const [unlocked, setUnlocked] = useState<{ i: number; paid: boolean; from?: DOMRect } | null>(null);
  /** its place on the stage is empty while it is in the middle of the page */
  const [away, setAway] = useState(false);
  const plate = useRef<HTMLDivElement>(null);
  const [roll, setRoll] = useState(0);
  /** the window to try the dice in */
  const [demo, setDemo] = useState(false);
  /** the die is over there, until the window has closed */
  const [trying, setTrying] = useState(false);
  const closeDemo = useCallback(() => setDemo(false), []);
  const [ink, setInk] = useState(0);
  const peekAvatar = peek?.kind === 'avatar' ? AVATARS[peek.i]! : null;
  /** a figure that costs coins and is not yet mine */
  const locked = (a: (typeof AVATARS)[number]) => a.price > 0 && !me.owned.includes(a.index);
  const lockedColor = (i: number) => PROFILE_COLORS[i]!.price > 0 && !me.colors.includes(i);
  const peekColor = peek?.kind === 'color' ? PROFILE_COLORS[peek.i]! : null;
  const color = (peekColor ?? PROFILE_COLORS[me.color] ?? PROFILE_COLORS[0]!).hex;
  // on a light arch the pressed-in pieces are dark, or nobody would see them
  const pale = [1, 3, 5].reduce((sum, at, i) => sum + parseInt(color.slice(at, at + 2), 16) * [0.3, 0.59, 0.11][i]!, 0) > 175;
  const peekDice = peek?.kind === 'dice' ? DICE[peek.i]! : null;
  const lockedDice = (i: number) => i > 0 && !me.ownDice.includes(i);
  const onDice = slot === 'wuerfel';
  const peeked = peekAvatar ?? peekDice;
  const peekPrice = (peeked ?? peekColor)?.price ?? 0;
  const buyTone = peeked && peeked.rarity !== 'gewoehnlich' ? RARITY[peeked.rarity].color : '#aeb7bf';
  const ringTone = peeked ? RARITY[peeked.rarity].color : 'var(--pf-me)';
  const shown = AVATAR_SETS.find((s) => s.id === set)!;

  useEffect(() => setDraft(me.name), [me.name]);
  // normally the table for the dice is laid before the page opens (see AccountChip); if not, once it has opened
  useEffect(() => {
    const t = setTimeout(() => warmDice(me.dice), 600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      // my stage lies over it: that one closes first
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      if (unlocked !== null) return;
      if (menu) setMenu(false);
      else onClose();
    };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose, menu, unlocked]);
  // on a narrow screen the stage may be above the drawer: bring the looked-at thing into view
  useEffect(() => {
    // only where the figure is above the list; beside it the whole page would jump
    if (peek && innerWidth <= 760) stage.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [peek]);

  function rename() {
    const name = cleanName(draft);
    if (!name) return setDraft(me.name);
    saveName(name);
    void saveProfileName(name);
  }
  function open(next: Slot) {
    setSlot(next);
    setPeek(null);
  }
  function pickAvatar(i: number) {
    if (locked(AVATARS[i]!)) return setPeek({ kind: 'avatar', i });
    setPeek(null);
    void saveLook({ avatar: i });
  }
  async function buy({ kind, i }: NonNullable<Peek>) {
    if (buying) return;
    setBuying(true);
    // it takes off right away; the purchase catches up on the way
    if (kind === 'avatar') setUnlocked({ i, paid: false, from: plate.current?.firstElementChild?.getBoundingClientRect() });
    // colour and die answer the click itself, not the database
    else {
      playCue(SOUND[kind]);
      if (kind === 'dice') setRoll((n) => n + 1);
      else setInk((n) => n + 1);
    }
    const shown = new Promise((r) => setTimeout(r, kind === 'dice' ? 1300 : 1150));
    const result = await buyItem(kind, i);
    if (result === 'ok' && kind === 'avatar') {
      setUnlocked((u) => u && { ...u, paid: true });
      setPeek(null);
      void saveLook({ avatar: i });
    } else if (result === 'ok') {
      setBurst((n) => n + 1);
      await shown;
      setBurst(0);
      setPeek(null);
      void saveLook({ [kind]: i });
    } else {
      setUnlocked(null);
      toast.error(result === 'poor' ? 'Zu wenige Münzen' : 'Kauf hat nicht geklappt');
    }
    setBuying(false);
  }
  function pickColor(i: number) {
    if (lockedColor(i)) {
      void prepareCue(SOUND.color);
      return setPeek({ kind: 'color', i });
    }
    setPeek(null);
    void saveLook({ color: i });
  }

  function pickDice(i: number) {
    if (i === GIFT && lockedDice(i)) return void window.dispatchEvent(new Event(OPEN_GIFT));
    if (lockedDice(i)) {
      void prepareCue(SOUND.dice);
      return setPeek({ kind: 'dice', i });
    }
    setPeek(null);
    void saveLook({ dice: i });
  }

  const gear = (key: Slot, label: string, art: ReactNode, locked = false, full = false) => (
    <div className="grid justify-items-center gap-[5px]">
      <button type="button" className={SLOT} aria-pressed={slot === key} aria-label={locked ? `${label} (gesperrt)` : label} onClick={() => open(key)}>
        <span className={`grid ${full ? 'size-full' : 'size-[68%]'} place-items-center ${locked ? SILHOUETTE : ''}`}>{art}</span>
        {locked && <Lock />}
      </button>
      <span className="[font:600_11px/1_var(--font-sans)] opacity-75">{label}</span>
    </div>
  );

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Dein Profil"
      className="fixed inset-0 z-[1000] overflow-y-auto [color:#f4ead0] [transition:--pf-me_0.7s_cubic-bezier(0.4,0,0.2,1)] [background-color:#17100a]"
      style={{ '--pf-me': color } as CSSProperties}
      initial={still ? { opacity: 0 } : { clipPath: `circle(0% at ${at})` }}
      animate={still ? { opacity: 1 } : { clipPath: `circle(150% at ${at})`, transition: { duration: 0.7, ease: [0.65, 0, 0.35, 1] } }}
      exit={still ? { opacity: 0 } : { clipPath: `circle(0% at ${at})`, transition: { duration: 0.55, ease: [0.65, 0, 0.35, 1] } }}
    >
      {peekAvatar && <UnlockReady index={peekAvatar.index} mine={color} />}
      <AnimatePresence onExitComplete={() => setAway(false)}>{unlocked && <Unlock key={unlocked.i} index={unlocked.i} mine={color} from={unlocked.from} paid={unlocked.paid} onTakeOff={() => setAway(true)} onDone={() => setUnlocked(null)} />}</AnimatePresence>
      <AnimatePresence onExitComplete={() => setTrying(false)}>
        {demo && (
          <Suspense key="demo" fallback={null}>
            <DiceDemo skin={peekDice ? peek!.i : me.dice} onClose={closeDemo} />
          </Suspense>
        )}
      </AnimatePresence>
      <MotionConfig reducedMotion="user">
        <div className="relative min-h-full overflow-clip">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-clip">
          <div className={ARCH} />
          {/* white ones and dark ones: they pass into each other as slowly as the colour behind them */}
          <div className={PIECES} style={{ backgroundImage: PIECES_ART, opacity: pale ? 0 : 0.14 }} />
          <div className={`${PIECES} [filter:brightness(0)]`} style={{ backgroundImage: PIECES_ART, opacity: pale ? 0.2 : 0 }} />
        </div>
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0, transition: { delay: 0.1, duration: 0.45, ease: [0.23, 1, 0.32, 1] } }}
          exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.2 } }}
          className="relative mx-auto grid min-h-[100dvh] w-[min(980px,100%)] content-center p-[16px_14px_40px] max-[760px]:content-start max-[760px]:pt-[96px] min-[1200px]:w-[min(1180px,100%)]">
          <div className={CARD}>
          <header className="relative z-[40] flex items-center justify-between gap-[12px] p-[14px_16px] [border-bottom:1px_solid_#ffffff17] max-[760px]:absolute max-[760px]:inset-x-0 max-[760px]:top-0 max-[760px]:border-0">
            <button type="button" className={`${BTN} flex h-[42px] items-center gap-[7px] p-[0_16px_0_12px] max-[760px]:w-[42px] max-[760px]:justify-center max-[760px]:p-0`} onClick={onClose} autoFocus aria-label="Zurück">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
              <span className="max-[760px]:sr-only">Zurück</span>
            </button>
            <div className="flex items-center gap-[12px]">
            <Coins amount={me.coins} className="max-[760px]:hidden" />
            {friends && <button type="button" className={`${BTN} h-[42px] p-[0_16px]`} onClick={() => showStage({ stage: me })}>Meine Bühne</button>}
            </div>
            <SettingsMenu email={me.email} open={menu} setOpen={setMenu} />
          </header>

          <div className="grid items-stretch grid-cols-[1fr_340px] max-[760px]:grid-cols-1 min-[1200px]:grid-cols-[1fr_440px]">
            <section
              ref={stage}
              className="relative grid grid-cols-[84px_1fr_84px] items-center gap-[10px] p-[18px] max-[760px]:items-start max-[760px]:pt-[84px] max-[520px]:grid-cols-[60px_1fr_60px] max-[520px]:px-[12px] min-[1200px]:grid-cols-[112px_1fr_112px] min-[1200px]:p-[30px]"
            >
              <div className="grid gap-[14px] min-[1200px]:gap-[26px]">
                {gear('avatar', 'Avatar', <Avatar index={me.avatar} className={AVATARS[me.avatar]?.round ? FILL : 'size-full'} />, false, AVATARS[me.avatar]?.round)}
                {gear('farbe', 'Farbe', <span className="block size-[80%] rounded-full [border:2px_solid_#ffffff73]" style={{ background: PROFILE_COLORS[me.color]?.hex }} />)}
                {gear('titel', 'Titel', <Glyph d="M32 6 40 24 60 26 45 39 50 58 32 48 14 58 19 39 4 26 24 24Z" />, !me.titleReady)}
              </div>

              {ink > 0 && <Ink key={ink} color={color} />}
              {/* on a phone the figure sticks out of the card, up into the arch */}
              <div className="relative z-[30] grid min-w-0 justify-items-center max-[760px]:mt-[-159px]">
                {/* no entrance of its own when it comes back from being unlocked */}
                <div ref={plate} className={`grid w-full justify-items-center ${away ? 'invisible' : ''}`}>
                <motion.div
                  key={onDice ? 'dice' : peekAvatar ? `peek-${peekAvatar.index}` : me.avatar}
                  className="grid aspect-square w-[min(190px,100%)] place-items-center rounded-full max-[760px]:w-[min(150px,100%)] min-[1200px]:w-[min(300px,100%)]"
                  style={{
                    background: onDice ? 'radial-gradient(circle at 50% 30%, #4a3a28, #17100a 78%)' : peekAvatar ? `radial-gradient(circle at 50% 40%, ${RARITY[peekAvatar.rarity].color}55, #1a120a 75%)` : 'radial-gradient(circle at 50% 35%, #fff8e6, color-mix(in srgb, var(--pf-me) 45%, #efe4c8))',
                    boxShadow: `0 0 0 5px ${ringTone}, 0 0 0 6.5px #ffffff59, 0 16px 26px -12px #000b`,
                  }}
                  initial={{ scale: 0.84, rotate: -7 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={SOFT}
                >
                  {onDice ? (
                    <DiceStage skin={peekDice ? peek!.i : me.dice} roll={roll} away={trying} className="size-full overflow-clip rounded-full" />
                  ) : (
                  <Avatar index={peekAvatar?.index ?? me.avatar} shadow={!!peekAvatar} className={`${AVATARS[peekAvatar?.index ?? me.avatar]?.round && !peekAvatar?.shape ? 'size-full !rounded-full' : 'size-[78%]'} ${peekAvatar ? (peekAvatar.round && !peekAvatar.shape ? '[filter:grayscale(1)_brightness(0.6)]' : '[filter:brightness(0)_invert(1)] opacity-40') : ''}`} />
                  )}
                </motion.div>
                {onDice && (
                  <button type="button" className={`${BTN} relative mt-[-26px] h-[42px] p-[0_20px]`} onClick={() => (setTrying(true), setDemo(true))}>
                    Ausprobieren
                  </button>
                )}
                </div>
                <div className="mt-[14px] h-[30px] w-[min(210px,100%)] rounded-[50%] [background:radial-gradient(#000a,#0000_70%)]" />

                <div className="grid min-h-[104px] w-full content-start justify-items-center">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {peek ? (
                      <motion.div key={`${peek.kind}-${peek.i}`} className="grid justify-items-center gap-[6px] text-center" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                        <span className="uppercase [font:800_11px/1_var(--font-sans)] [letter-spacing:0.14em]" style={{ color: peeked ? RARITY[peeked.rarity].color : '#f4ead0' }}>
                          {peeked ? RARITY[peeked.rarity].name : 'Farbe'}
                        </span>
                        <span className="[font:700_22px/1.1_Georgia,serif]">{(peeked ?? peekColor)?.name}</span>
                          <button
                            type="button"
                            disabled={!burst && !buying && me.coins < peekPrice}
                            style={{ '--f': buyTone } as CSSProperties}
                            className={`group relative mt-[8px] inline-flex cursor-pointer items-center gap-[10px] whitespace-nowrap rounded-full border-0 p-[6px_24px_6px_6px] [background:var(--f)] [box-shadow:inset_0_2px_0_color-mix(in_srgb,var(--f)_55%,#fff),inset_0_-2px_0_color-mix(in_srgb,var(--f)_65%,#000),0_5px_0_color-mix(in_srgb,var(--f)_45%,#000),0_9px_8px_#000a] hover:[translate:0_-2px] active:[translate:0_5px] active:[box-shadow:inset_0_2px_0_color-mix(in_srgb,var(--f)_55%,#fff),inset_0_-2px_0_color-mix(in_srgb,var(--f)_65%,#000),0_0_0_#0000,0_2px_4px_#000a] disabled:cursor-default disabled:[filter:saturate(0.2)_brightness(0.7)] disabled:hover:[translate:0_0] disabled:active:[translate:0_0] ${PRESS}`}
                            onClick={() => void buy(peek)}
                          >
                            <span className="relative inline-flex items-center gap-[6px] rounded-full p-[9px_12px_9px_10px] [background:color-mix(in_srgb,var(--f)_22%,#1a120a)] [color:color-mix(in_srgb,var(--f)_25%,#fff)] [font:800_14px/1_var(--font-sans)] [font-variant-numeric:tabular-nums] [box-shadow:inset_0_2px_4px_#0008]">
                              <span key={burst} className={`inline-flex [perspective:60px] ${burst ? 'buy-flip' : ''}`}>
                                <Coin className="size-[17px]" />
                              </span>
                              {peekPrice}
                            </span>
                            {burst > 0 && <BuyBurst key={burst} price={peekPrice} />}
                            <span className="[color:color-mix(in_srgb,var(--f)_4%,#000)] [font:700_21px/1_Fredoka,var(--font-sans)] [letter-spacing:0.03em] [text-shadow:0_1px_0_color-mix(in_srgb,var(--f)_45%,#fff)]">{burst ? 'Deins!' : buying ? '…' : me.coins < peekPrice ? 'Zu wenig' : 'Kaufen'}</span>
                          </button>
                      </motion.div>
                    ) : (
                      <motion.input
                        key="name"
                        aria-label="Dein Name"
                        className="w-full max-w-[220px] border-0 bg-transparent p-[0_0_3px] text-center outline-none [border-bottom:1px_solid_#f4ead088] [color:#fff6da] [font:italic_27px_'Segoe_Print','Bradley_Hand',cursive] focus:[border-bottom:2px_solid_#ffd23a]"
                        value={draft}
                        maxLength={16}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={rename}
                        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      />
                    )}
                  </AnimatePresence>
                  {!peek && titleName(me.title) && <span className="mt-[9px] text-center [color:#ffd86a] [font:italic_700_18px/1.2_Georgia,serif]">{titleName(me.title)}</span>}
                </div>
                <Coins amount={me.coins} className="min-[761px]:hidden" />
              </div>

              <div className="grid gap-[14px] min-[1200px]:gap-[26px]">
                {gear('wuerfel', 'Würfel', <img src={diceFile(me.dice, 'bild')} alt="" className="size-full [transform:scale(1.35)]" />)}
                {gear('figur', 'Figur', <Glyph d="M32 6a12 12 0 0 1 7 22l10 26H15l10-26a12 12 0 0 1 7-22Z" />, true)}
                {gear('karten', 'Karten', <Glyph d="M18 6H46a4 4 0 0 1 4 4V54a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4Z" />, true)}
              </div>
            </section>

            <section className="grid content-start gap-[12px] p-[16px] [border-left:1px_solid_#ffffff17] max-[760px]:border-l-0 max-[760px]:[border-top:1px_solid_#ffffff17]">
              <header className="flex h-[42px] items-center justify-between gap-[8px]">
                <h2 className="![margin:0] !text-[18px] ![color:#f4ead0] [font-family:Georgia,serif]">{TITLES[slot]}</h2>
                {slot === 'farbe' && <span className={NOTE}>{peekColor?.name ?? PROFILE_COLORS[me.color]?.name}</span>}
              </header>

              <div className="grid">
                {/* holds the room of the fullest view, so nothing jumps when the content changes */}
                <div aria-hidden className="invisible grid content-start gap-[12px] [grid-area:1/1]">
                  <div className="grid grid-cols-8 gap-[6px]">
                    {AVATAR_SETS.map((s) => (
                      <span key={s.id} className="aspect-square" />
                    ))}
                  </div>
                  <div className="h-[13px]" />
                  <div className="grid grid-cols-4 gap-[8px]">
                    {Array.from({ length: CELLS }, (_, i) => (
                      <span key={i} className="aspect-square" />
                    ))}
                  </div>
                </div>

                <Glide className="min-w-0 [grid-area:1/1]">
                  <div key={slot} className={`grid content-start gap-[12px] ${SWAP}`}>
                      {slot === 'avatar' && (
                        <>
                          <div className="grid grid-cols-8 gap-[6px]">
                            {AVATAR_SETS.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                aria-pressed={set === s.id}
                                aria-label={s.name}
                                title={s.name}
                                className={`group relative grid aspect-square cursor-pointer place-items-center rounded-[11px] border-0 p-0 [box-shadow:inset_0_-4px_0_#0006] hover:[translate:0_-2px] ${PRESS}`}
                                style={{ background: `linear-gradient(160deg, ${SET_LOOK[s.id]!.color}, #1f160c 135%)` }}
                                onClick={() => setSet(s.id)}
                              >
                                <Avatar index={SET_LOOK[s.id]!.icon} className={`${AVATARS[SET_LOOK[s.id]!.icon]?.round ? 'size-full !rounded-[11px]' : 'size-[70%] [filter:drop-shadow(0_2px_2px_#0009)]'} opacity-60 [transition:opacity_0.15s_ease] group-hover:opacity-100 group-aria-pressed:opacity-100`} />
                                {set === s.id && <motion.span layoutId="profile-set" className="pointer-events-none absolute inset-[-2px] rounded-[13px] [border:2px_solid_#ffd23a] [box-shadow:0_0_14px_-3px_#ffd23a]" transition={{ type: 'spring', duration: 0.4, bounce: 0.2 }} />}
                              </button>
                            ))}
                          </div>
                          <div className="flex h-[13px] items-center gap-[8px] [font:700_13px/1_Georgia,serif] [color:#fff6da]">
                            <span className="h-[2px] w-[14px] rounded-full [transition:background-color_0.3s_ease]" style={{ backgroundColor: SET_LOOK[set]!.color }} />
                            {shown.name}
                            <span className="h-[1px] flex-1 [background:linear-gradient(90deg,#ffffff33,transparent)]" />
                            <span className="[font:700_11px/1_var(--font-sans)] [color:#ffe38a]">
                              {shown.items.filter((a) => !locked(a)).length}/{shown.items.length}
                            </span>
                          </div>
                          <div key={set} className={`grid content-start grid-cols-4 gap-[8px] ${SWAP}`}>
                              {byRarity(shown.items).map((a) => (
                                <button
                                  key={a.index}
                                  type="button"
                                  className={`${SLOT} ${peek?.kind === 'avatar' && peek.i === a.index ? '![border-color:#fff]' : ''}`}
                                  aria-pressed={me.avatar === a.index}
                                  aria-label={locked(a) ? `${a.name} (gesperrt, ${a.price} Münzen)` : a.name}
                                  title={a.name}
                                  onClick={() => pickAvatar(a.index)}
                                >
                                  <Avatar index={a.index} shadow={locked(a)} className={`${a.round && !(locked(a) && a.shape) ? FILL : 'size-[78%]'} ${locked(a) ? (a.round && !a.shape ? '[filter:grayscale(1)_brightness(0.5)]' : SILHOUETTE) : ''}`} />
                                  {locked(a) && <Lock />}
                                  {locked(a) && <span className="absolute inset-x-[8px] bottom-0 h-[3px] rounded-full" style={{ background: RARITY[a.rarity].color }} />}
                                </button>
                              ))}
                              {Array.from({ length: cellsFor(shown.items.length) - shown.items.length }, (_, i) => (
                                <span key={`empty-${i}`} className={EMPTY} />
                              ))}
                            </div>
                        </>
                      )}

                      {slot === 'farbe' && (
                        <div className="grid justify-items-center gap-[11px] grid-cols-[repeat(auto-fill,minmax(36px,1fr))]">
                          {PROFILE_COLORS.map((c, i) => (
                            <button
                              key={c.name}
                              type="button"
                              aria-pressed={me.color === i}
                              aria-label={lockedColor(i) ? `${c.name} (gesperrt, ${c.price} Münzen)` : c.name}
                              title={c.name}
                              className={`relative grid size-[34px] cursor-pointer place-items-center rounded-full p-0 [border:2px_solid_#ffffff73] [box-shadow:inset_0_3px_6px_#fff5,inset_0_-4px_8px_#0006] hover:[scale:1.15] aria-pressed:[outline:3px_solid_#ffd23a] aria-pressed:[outline-offset:2px] ${PRESS}`}
                              style={{ background: c.hex }}
                              onClick={() => pickColor(i)}
                            >
                              {lockedColor(i) && <Lock middle />}
                            </button>
                          ))}
                        </div>
                      )}

                      {slot === 'titel' && me.titleReady && <Titles me={me} />}

                      {onDice && (
                        <>
                          <div className="grid grid-cols-4 gap-[8px]">
                            {DICE_SHOWN.map((i) => [DICE[i]!, i] as const).map(([d, i]) => (
                              <button
                                key={d.name}
                                type="button"
                                className={`${SLOT} ${peekDice && peek!.i === i ? '![border-color:#fff]' : ''}`}
                                aria-pressed={me.dice === i}
                                aria-label={i === GIFT && lockedDice(i) ? `${d.name} (Geschenk, noch nicht abgeholt)` : lockedDice(i) ? `${d.name} (gesperrt, ${d.price} Münzen)` : d.name}
                                title={d.name}
                                onClick={() => pickDice(i)}
                              >
                                <img src={diceFile(i, 'bild')} alt="" className={`size-full ${lockedDice(i) && i !== GIFT ? '[filter:grayscale(1)_brightness(0.5)]' : ''}`} />
                                {lockedDice(i) && (i === GIFT ? <span className="absolute inset-x-[6px] bottom-[6px] rounded-full [background:#ffc53a] py-[3px] text-center [color:#3a2206] [font:800_10px/1_var(--font-sans)]">Geschenk</span> : <Lock />)}
                                {lockedDice(i) && i !== GIFT && <span className="absolute inset-x-[8px] bottom-0 h-[3px] rounded-full" style={{ background: RARITY[d.rarity].color }} />}
                              </button>
                            ))}
                            {Array.from({ length: -DICE.length & 3 }, (_, i) => (
                              <span key={i} className={EMPTY} />
                            ))}
                          </div>
                          <div className="mt-[6px] grid gap-[8px]">
                            <span className="[font:700_13px/1.2_Georgia,serif] [color:#fff6da]">Wo soll dein Skin gelten?</span>
                            {DICE_GAMES.map((g) => {
                              const on = !me.diceOff.includes(g.id);
                              return (
                                <button
                                  key={g.id}
                                  type="button"
                                  role="switch"
                                  aria-checked={on}
                                  aria-label={`${g.name}: ${on ? 'mein Skin' : 'Würfel des Spiels'}`}
                                  className={`group flex cursor-pointer items-center justify-between gap-[10px] rounded-[13px] p-[7px_7px_7px_14px] text-left [border:0] [background:#2c2013] [color:#f4ead0] [box-shadow:inset_0_3px_10px_#0009] ${PRESS}`}
                                  onClick={() => void saveLook({ diceOff: on ? [...me.diceOff, g.id] : me.diceOff.filter((x) => x !== g.id) })}
                                >
                                  <span className="[font:700_14px/1_var(--font-sans)]">{g.name}</span>
                                  <span className="relative grid grid-cols-2 rounded-[10px] [background:#0006] p-[3px] text-center [font:700_12px/1_var(--font-sans)]">
                                    <span aria-hidden className={`absolute bottom-[3px] left-[3px] top-[3px] w-[calc(50%-3px)] rounded-[8px] [transition:translate_0.28s_cubic-bezier(0.32,0.72,0,1),background-color_0.28s_ease] motion-reduce:[transition:none] ${on ? '[background-color:#ffd23a]' : 'translate-x-full [background-color:#cdbfa3]'}`} />
                                    <span className={`relative p-[8px_12px] [transition:color_0.2s_ease] ${on ? '[color:#2a1a06]' : 'opacity-70'}`}>Mein Skin</span>
                                    <span className={`relative p-[8px_12px] [transition:color_0.2s_ease] ${on ? 'opacity-70' : '[color:#2a1a06]'}`}>Vom Spiel</span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}

                      {slot !== 'avatar' && slot !== 'farbe' && !onDice && !(slot === 'titel' && me.titleReady) && (
                        <>
                          <div className="grid grid-cols-4 gap-[8px]">
                            {Array.from({ length: CELLS }, (_, i) => (
                              <span key={i} className={EMPTY} />
                            ))}
                          </div>
                          <p className="![margin:0] [font:500_13px/1.4_var(--font-sans)] opacity-70">Kommt mit dem Shop.</p>
                        </>
                      )}
                    </div>
                </Glide>
              </div>
            </section>
          </div>
          </div>
        </motion.div>
        </div>
      </MotionConfig>
    </motion.div>
  );
}

/** as tall as its content; when that changes, it glides to the new height instead of jumping */
function Glide({ className, children }: { className: string; children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const watch = new ResizeObserver(() => setHeight(inner.current!.offsetHeight));
    watch.observe(inner.current!);
    return () => watch.disconnect();
  }, []);
  return (
    // the margin and padding leave room for the glow around the chosen slot
    <div className={`-m-[10px] overflow-clip [transition:height_0.42s_cubic-bezier(0.32,0.72,0,1)] motion-reduce:[transition:none] ${className}`} style={{ height: height && height + 20 }}>
      <div ref={inner} className="m-[10px]">
        {children}
      </div>
    </div>
  );
}

function Coins({ amount, className }: { amount: number; className: string }) {
  return (
    <span className={`inline-flex h-[40px] items-center gap-[9px] rounded-full pl-[4px] pr-[18px] [background:linear-gradient(#2c2013,#1a120a)] [border:2px_solid_#c98f0099] [box-shadow:inset_0_2px_6px_#0009,0_4px_0_#0009,0_0_18px_-6px_#ffcc33] ${className}`} aria-label={`${amount} Münzen`}>
      <Coin className="size-[32px] [filter:drop-shadow(0_2px_2px_#0008)]" />
      <NumberFlow value={amount} locales="de-DE" className="[color:#ffe38a] [font:800_18px/1_var(--font-sans)] [font-variant-numeric:tabular-nums_lining-nums]" />
    </span>
  );
}

const ROW = { shut: { opacity: 0, x: 10 }, open: { opacity: 1, x: 0 } };

function SettingsMenu({ email, open, setOpen }: { email: string; open: boolean; setOpen: (open: boolean) => void }) {
  const [sure, setSure] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const ITEM = 'w-full cursor-pointer rounded-[9px] border-0 bg-transparent p-[10px] text-left [font:600_13px/1.2_var(--font-sans)] hover:[background:#ffffff14]';

  useEffect(() => {
    if (!open) return setSure(false);
    const outside = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, setOpen]);

  return (
    <div ref={box} className="relative">
      <button type="button" className={`${BTN} grid size-[42px] place-items-center p-0`} aria-label="Einstellungen" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="[transition:rotate_0.55s_cubic-bezier(0.34,1.3,0.5,1)] motion-reduce:[transition:none]" style={{ rotate: open ? '135deg' : '0deg' }}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1.1V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.1a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.3 1.3Z" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute right-0 top-[48px] z-[20] w-[230px] rounded-[14px] [background:#2a1e11] p-[6px] [color:#f4ead0] [border:2px_solid_#ffffff1f] [box-shadow:0_20px_44px_-14px_#000c] [transform-origin:top_right]"
            initial="shut"
            animate="open"
            exit="shut"
            variants={{
              shut: { opacity: 0, scale: 0.8, y: -10, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } },
              open: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', duration: 0.45, bounce: 0.22, staggerChildren: 0.05, delayChildren: 0.06 } },
            }}
          >
            <motion.div variants={ROW} className="truncate p-[8px_10px] [color:#f4ead099] [font:500_12px/1.2_var(--font-sans)]">
              {email}
            </motion.div>
            <motion.button variants={ROW} type="button" className={`${ITEM} [color:#f4ead0]`} onClick={() => void signOut()}>
              Abmelden
            </motion.button>
            <div className="m-[4px_0] [border-top:1px_solid_#ffffff1f]" />
            <motion.button variants={ROW} type="button" className={`${ITEM} [color:#ff8a7a]`} onClick={() => (sure ? void deleteAccount() : setSure(true))}>
              {sure ? 'Sicher? Endgültig löschen' : 'Konto löschen'}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Lock({ middle = false }: { middle?: boolean }) {
  return (
    <span className={`absolute ${middle ? 'inset-0 m-auto' : 'bottom-[3px] right-[3px]'} grid size-[17px] place-items-center rounded-[6px] [background:#000b]`}>
      <svg viewBox="0 0 24 24" width="11" height="11" fill="#ffd23a" aria-hidden="true">
        <path d="M7 10V8a5 5 0 0 1 10 0v2h1a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zm2 0h6V8a3 3 0 0 0-6 0z" />
      </svg>
    </span>
  );
}

function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 64 64" className="size-full" aria-hidden="true">
      <path d={d} fill="currentColor" />
    </svg>
  );
}
