// The home page as a stage, like a console menu: the picked game fills the screen, a rail at the
// bottom switches between games. The games come from ./games.ts.

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { GameId } from '@tabletop/shared';
import { useAccount } from '../../net/account';
import { AccountChip } from '../AccountChip';
import { FullScreenButton } from '../FullScreen';
import { Spinner } from '../common';
import { swipeGames, swipeRail } from './swipe';
import { CodeTicket } from './CodeTicket';
import { Credits } from './Credits';
import { News } from './News';
import { FriendsButton } from '../friends/FriendsHost';
import { HOME_GAMES, type HomeGame } from './games';

interface Props {
  game: GameId;
  newest: GameId;
  onPick: (g: GameId) => void;
  name: string;
  nameMax: number;
  nameError: boolean;
  nameRef: RefObject<HTMLInputElement | null>;
  onName: (v: string) => void;
  code: string;
  onCode: (v: string) => void;
  pending: boolean;
  connecting: boolean;
  hasName: boolean;
  onCreate: () => void;
  /** double-click on a game: pick it and make the room */
  onQuick: (g: GameId) => void;
  /** a room was wanted but no name was there yet */
  wantRoom: boolean;
  onJoin: (code: string) => void;
  /** connection hint and the "game still running" note */
  top?: ReactNode;
}

type Kind = 'alle' | HomeGame['kind'];

const icon = (d: string, size = 17) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const KINDS: { id: Kind; name: string; path: string }[] = [
  { id: 'alle', name: 'Alle', path: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z' },
  { id: 'brett', name: 'Brettspiele', path: 'M3 3h18v18H3zM3 12h18M12 3v18' },
  { id: 'karten', name: 'Kartenspiele', path: 'M3 7.5 12 6l2 13-9 1.5zM11 3.5 21 5l-2 13.5-4-.6' },
];
const PEOPLE = 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.4c2.2.7 3.5 2.7 3.5 5.6';
const SPARK = 'M12 3l2.2 5.6L20 10.5l-5.8 2L12 18l-2.2-5.5L4 10.5l5.8-1.9z';

export const GLASS = 'bg-[#14101a99] backdrop-blur-[18px] backdrop-saturate-150 [box-shadow:inset_0_1px_0_#ffffff24,inset_0_0_0_1px_#ffffff14,0_18px_40px_-20px_#000]';
export const SERIF = "[font-family:'Palatino_Linotype','Book_Antiqua',Palatino,Georgia,serif]";
export const PLAY_LIP = '[box-shadow:inset_0_1.5px_0_#ffffffb0,0_6px_0_color-mix(in_srgb,var(--home-c)_45%,#000),0_20px_44px_-12px_color-mix(in_srgb,var(--home-c)_75%,#0000)] hover:[box-shadow:inset_0_1.5px_0_#ffffffb0,0_9px_0_color-mix(in_srgb,var(--home-c)_45%,#000),0_28px_56px_-12px_color-mix(in_srgb,var(--home-c)_90%,#0000)] active:[box-shadow:inset_0_1.5px_0_#ffffffb0,0_2px_0_color-mix(in_srgb,var(--home-c)_45%,#000)]';

export function StageHome(p: Props) {
  const phone = usePhone();
  const [kind, setKind] = useState<Kind>('alle');
  const rootRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  const current = HOME_GAMES.find((g) => g.id === p.game) ?? HOME_GAMES[0]!;
  useEffect(() => {
    if (!HOME_GAMES.some((g) => g.id === p.game)) p.onPick(HOME_GAMES[0]!.id);
  }, [p.game]);
  const list = HOME_GAMES.filter((g) => kind === 'alle' || g.kind === kind);

  // the big pictures are 2560 px wide: only the shown one, its neighbours and the one fading out are kept in memory
  const before = useRef(current.id);
  const [fading, setFading] = useState<GameId>(current.id);
  useEffect(() => {
    setFading(before.current);
    before.current = current.id;
  }, [current.id]);
  const at = list.findIndex((g) => g.id === current.id);
  const near = new Set<GameId>([current.id, before.current, fading, ...[1, -1].flatMap((d) => list[(at + d + list.length) % list.length]?.id ?? [])]);

  const step = (d: number) => {
    const at = list.findIndex((g) => g.id === current.id);
    p.onPick(list[(at + d + list.length) % list.length]!.id);
  };
  // the key handler must see the newest list and game
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.closest?.('dialog') || history.state?.profile) return;
      if (e.key === 'ArrowRight') stepRef.current(1);
      if (e.key === 'ArrowLeft') stepRef.current(-1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  // keep the picked card in view (only the rail scrolls, never the page)
  useEffect(() => {
    const rail = railRef.current;
    const card = rail?.querySelector<HTMLElement>(`[data-game="${current.id}"]`);
    if (!rail || !card) return;
    const from = card.offsetLeft - rail.offsetLeft;
    if (from < rail.scrollLeft) rail.scrollTo({ left: from - 12, behavior: 'smooth' });
    else if (from + 260 > rail.scrollLeft + rail.clientWidth) rail.scrollTo({ left: from + 260 - rail.clientWidth, behavior: 'smooth' });
  }, [current.id, kind]);

  /** the picture drifts a little against the pointer */
  function drift(e: PointerEvent) {
    const el = rootRef.current;
    if (!el || e.pointerType !== 'mouse') return;
    el.style.setProperty('--px', `${(e.clientX / window.innerWidth - 0.5) * -18}px`);
    el.style.setProperty('--py', `${(e.clientY / window.innerHeight - 0.5) * -12}px`);
  }

  function pickKind(k: Kind) {
    setKind(k);
    const next = HOME_GAMES.filter((g) => k === 'alle' || g.kind === k);
    if (!next.some((g) => g.id === current.id)) p.onPick(next[0]!.id);
  }

  return (
    <div ref={rootRef} onPointerMove={drift} onPointerDown={(e) => swipeGames(e.nativeEvent, rootRef.current!, wordsRef.current, (d) => stepRef.current(d))} className="home relative cursor-grab data-[swiping]:cursor-grabbing h-[100dvh] overflow-clip bg-[#0c0a10] text-white [transition:--home-c_0.7s_ease] select-none" style={{ '--home-c': current.color, '--home-ink': current.ink, '--home-top': current.light, '--home-hi': current.light, '--home-shine': current.light && '#ffffff3a', '--home-paper': current.paper?.[0], '--home-paper-2': current.paper?.[1], '--home-paper-lip': current.paper?.[2] } as CSSProperties}>
      {HOME_GAMES.filter((g) => near.has(g.id)).map((g) => (
        <img
          key={g.id}
          src={g.img}
          alt=""
          aria-hidden
          decoding="async"
          // the small picture stands in until the big one is there
          style={{ objectPosition: g.focus, background: `url(${g.thumb}) ${g.focus} / cover` }}
          className={`pointer-events-none starting:opacity-0 absolute left-[-24px] top-[-24px] h-[calc(100%+48px)] w-[calc(100%+48px)] max-w-none object-cover [transition:opacity_0.8s_ease,scale_7s_cubic-bezier(0.2,0.6,0.2,1)] [translate:var(--px,0px)_var(--py,0px)] motion-reduce:[transition:opacity_0.3s] ${g.id === current.id ? 'scale-100 opacity-100' : 'scale-[1.07] opacity-0'}`}
        />
      ))}
      <div aria-hidden className="pointer-events-none absolute inset-0 [background:linear-gradient(90deg,#0c0a10f2_0%,#0c0a10b0_30%,#0c0a1000_60%),linear-gradient(0deg,#0c0a10f5_0%,#0c0a10a0_18%,#0c0a1000_45%),linear-gradient(180deg,#0c0a10a8,#0c0a1000_20%)]" />
      <div aria-hidden className="pointer-events-none absolute bottom-[-35vh] left-[-20vw] h-[70vh] w-[70vw] [background:radial-gradient(closest-side,color-mix(in_srgb,var(--home-c)_34%,#0000),#0000)]" />

      <div className="relative h-full overflow-y-auto overflow-x-hidden">
        <div className="relative flex min-h-full flex-col px-[clamp(16px,3.4vw,52px)] pb-[calc(var(--safe-b)+18px)] pt-[calc(var(--safe-t)+20px)]">
          <header className="flex animate-home-down items-start justify-between gap-[14px] motion-reduce:animate-none max-[760px]:flex-wrap max-[760px]:items-center max-[760px]:gap-[10px]">
            <nav aria-label="Spiele filtern" className={`flex self-start rounded-[18px] p-[5px] max-[760px]:min-w-0 max-[760px]:flex-1 max-[760px]:self-center ${GLASS}`}>
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  aria-pressed={kind === k.id}
                  onClick={() => pickKind(k.id)}
                  className={`relative flex cursor-pointer items-center justify-center gap-[8px] rounded-[13px] bg-transparent px-[16px] py-[9px] max-[760px]:flex-1 max-[760px]:px-[6px] font-sans text-[15px] font-[650] [border:0] [transition:color_0.25s,scale_0.12s] active:scale-[0.96] max-[640px]:px-[11px] max-[640px]:text-[13px] ${kind === k.id ? 'text-[#15111c]' : 'text-[#ffffffc4] hover:text-white'}`}
                >
                  {kind === k.id && <motion.span layoutId="home-kind" className="absolute inset-0 rounded-[13px] bg-white [box-shadow:0_6px_18px_-6px_#000a]" transition={{ type: 'spring', duration: 0.45, bounce: 0.25 }} />}
                  <span className="relative flex items-center gap-[8px]">
                    <span className="max-[640px]:hidden">{icon(k.path)}</span>
                    {k.name}
                    <b className={`min-w-[20px] rounded-[7px] px-[5px] py-[1px] text-center text-[11px] max-[760px]:hidden ${kind === k.id ? 'bg-[#15111c14]' : 'bg-[#ffffff1f]'}`}>{HOME_GAMES.filter((g) => k.id === 'alle' || g.kind === k.id).length}</b>
                  </span>
                </button>
              ))}
            </nav>
            {p.top && <div className="flex flex-col items-center gap-[8px] self-center text-[#ffffffd6] max-[760px]:order-last max-[760px]:w-full">{p.top}</div>}
            <div className="flex items-start gap-[10px]">
              <FriendsButton className={GLASS} />
              <News className={GLASS} />
              <FullScreenButton size={19} className={`grid size-[46px] flex-none cursor-pointer place-items-center rounded-full border-0 text-[#ffffffd6] transition-transform duration-150 active:scale-95 ${GLASS}`} />
              {phone ? <PlayerPhone {...p} /> : <Player {...p} />}
            </div>
          </header>

          <main className="flex flex-1 items-end pb-[22px] pt-[28px]">
            <div className="w-full max-w-[780px]">
              <div ref={wordsRef}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={current.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.14 } }} transition={{ duration: 0.32, ease: [0.2, 1, 0.3, 1] }}>
                  <h1 className={`max-[640px]:hidden m-0 mb-[10px] text-[clamp(40px,6.4vw,92px)] max-[640px]:text-[36px] font-[700] leading-[0.98] text-balance [text-shadow:0_6px_30px_#0009] ${SERIF}`}>{current.name}</h1>
                  <p className="m-0 mb-[16px] max-w-[480px] max-[640px]:hidden text-[18px] text-[#ffffffd6] [text-shadow:0_2px_12px_#000] max-[640px]:text-[15px]">{current.text}</p>
                  <div className="mb-[24px] flex flex-wrap gap-[8px] max-[640px]:hidden">
                    {[
                      [PEOPLE, `${current.players} Spieler`],
                      [SPARK, current.about],
                    ].map(([path, label]) => (
                      <span key={label} className={`flex items-center gap-[7px] rounded-[12px] px-[12px] py-[7px] text-[13.5px] font-[650] ${GLASS}`}>
                        <span className="flex text-[var(--home-hi,var(--home-c))]">{icon(path!, 16)}</span>
                        {label}
                      </span>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
              </div>

              <div className="flex flex-wrap items-center gap-[16px] max-[640px]:flex-nowrap max-[640px]:gap-[8px]">
                <button
                  type="button"
                  onClick={p.onCreate}
                  disabled={p.pending}
                  className={`group relative isolate flex h-[76px] max-[640px]:h-[64px] max-[640px]:min-w-0 max-[640px]:flex-1 max-[640px]:gap-[8px] max-[640px]:rounded-[20px] max-[640px]:!pl-[8px] max-[640px]:!pr-[8px] cursor-pointer items-center gap-[14px] rounded-[24px] pl-[14px] pr-[24px] text-left text-[var(--home-ink,#171019)] [border:0] [background:linear-gradient(180deg,color-mix(in_srgb,var(--home-c)_55%,var(--home-top,#fff)),var(--home-c)_55%,color-mix(in_srgb,var(--home-c)_82%,#000))] [transition:translate_0.16s_cubic-bezier(0.2,1,0.3,1),box-shadow_0.16s] hover:[translate:0_-3px] active:[translate:0_4px] max-[640px]:w-full ${PLAY_LIP}`}
                >
                  <span aria-hidden className="absolute inset-0 z-[-1] animate-home-shine rounded-[inherit] [background:linear-gradient(105deg,#0000_35%,var(--home-shine,#ffffffa6)_50%,#0000_65%)_no-repeat] [background-size:250%_100%] motion-reduce:hidden" />
                  <span className="grid h-[50px] w-[50px] max-[640px]:h-[38px] max-[640px]:w-[38px] flex-none place-items-center rounded-[15px] bg-[#171019] text-[var(--home-hi,var(--home-c))] [transition:rotate_0.5s_cubic-bezier(0.3,1.5,0.4,1),scale_0.3s] group-hover:scale-[1.06] group-hover:[rotate:90deg]">
                    {p.pending ? (
                      <Spinner />
                    ) : (
                      <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                        <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
                        {['8,8', '16,8', '12,12', '8,16', '16,16'].map((c) => (
                          <circle key={c} cx={c.split(',')[0]} cy={c.split(',')[1]} r="1.7" />
                        ))}
                      </svg>
                    )}
                  </span>
                  <span className="flex-1">
                    <b className="block font-sans text-[21px] max-[640px]:text-[15px] font-[800] leading-[1.15] tracking-[-0.01em]">{p.pending ? 'Erstelle Raum…' : 'Raum erstellen'}</b>
                    <small className="block text-[12.5px] font-[650] opacity-70 max-[640px]:hidden">{p.connecting ? 'Verbinde… dann geht’s los' : 'Freunde per Link einladen'}</small>
                  </span>
                  <span className="ml-[8px] flex max-[640px]:hidden [transition:translate_0.25s_cubic-bezier(0.3,1.5,0.4,1)] group-hover:[translate:6px_0]">{icon('M5 12h14M13 6l6 6-6 6', 22)}</span>
                </button>
                <CodeTicket value={p.code} onChange={p.onCode} onJoin={p.onJoin} onComplete={(c) => p.hasName && p.onJoin(c)} pending={p.pending} />
              </div>
            </div>
          </main>

          <div className="flex animate-home-up items-center gap-[12px] motion-reduce:animate-none">
            <Arrow label="Vorheriges Spiel" path="M15 6l-6 6 6 6" onClick={() => step(-1)} />
            <div ref={railRef} role="radiogroup" aria-label="Spiel wählen" onPointerDown={(e) => swipeRail(e.nativeEvent, railRef.current!)} onDragStart={(e) => e.preventDefault()} className="flex data-[swiping]:[&_button]:cursor-grabbing min-w-0 flex-1 items-end gap-[14px] overflow-x-auto px-[6px] pb-[10px] pt-[14px] [scrollbar-width:none] max-[760px]:snap-x max-[760px]:[mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
              {list.map((g) => {
                const on = g.id === current.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={g.name}
                    data-game={g.id}
                    onClick={() => p.onPick(g.id)}
                    onDoubleClick={() => p.onQuick(g.id)}
                    className={`relative flex-none cursor-pointer overflow-hidden rounded-[18px] p-0 [border:0] [transition:width_0.45s_cubic-bezier(0.3,1.15,0.4,1),height_0.45s_cubic-bezier(0.3,1.15,0.4,1),filter_0.3s,translate_0.25s_cubic-bezier(0.2,1,0.3,1),box-shadow_0.3s] ${
                      on
                        ? 'h-[132px] w-[236px] [box-shadow:0_0_0_3px_var(--home-c),0_20px_36px_-14px_color-mix(in_srgb,var(--home-c)_70%,#0000)] max-[640px]:h-[96px] max-[640px]:w-[164px]'
                        : 'h-[104px] w-[172px] brightness-[0.78] saturate-[0.75] [box-shadow:inset_0_0_0_1px_#ffffff2a,0_14px_26px_-16px_#000] hover:brightness-100 hover:saturate-100 hover:[translate:0_-6px] max-[640px]:h-[76px] max-[640px]:w-[122px]'
                    }`}
                  >
                    <img src={g.thumb} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: g.focus }} />
                    {g.id === p.newest && <em className="absolute right-[8px] top-[8px] rounded-full bg-[var(--home-c)] px-[8px] py-[2px] text-[11px] font-[800] not-italic text-[var(--home-ink,#171019)]">Neu</em>}
                    <span className="absolute inset-x-0 bottom-0 truncate px-[13px] pb-[9px] pt-[24px] text-left text-[13.5px] font-[750] text-white [background:linear-gradient(#0000,#000000e0)]">{g.name}</span>
                  </button>
                );
              })}
              <span aria-label="Bald mehr Spiele" className="grid h-[104px] w-[172px] flex-none place-items-center rounded-[18px] border-2 border-dashed border-[#ffffff33] bg-[#ffffff0a] text-[28px] font-[700] text-[#ffffff80] max-[640px]:h-[76px] max-[640px]:w-[122px]">+</span>
            </div>
            <Arrow label="Nächstes Spiel" path="M9 6l6 6-6 6" onClick={() => step(1)} />
          </div>
          <Credits />
        </div>
      </div>
    </div>
  );
}

function Arrow({ label, path, onClick }: { label: string; path: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`grid h-[42px] w-[42px] flex-none cursor-pointer place-items-center rounded-[14px] p-0 text-white [border:0] [transition:scale_0.15s,background_0.2s] hover:bg-[#ffffff2e] active:scale-[0.92] max-[760px]:hidden ${GLASS}`}>
      {icon(path, 20)}
    </button>
  );
}

const usePhone = () => {
  const q = '(max-width: 760px)';
  const [on, setOn] = useState(() => typeof matchMedia === 'function' && matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const h = () => setOn(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  return on;
};

/** phones: one profile icon; guests get the name field and Google in a little card under it, signed in the profile chip */
function PlayerPhone(p: Props) {
  const signedIn = useAccount().status === 'in';
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (p.nameError || (p.wantRoom && !p.hasName)) setOpen(true);
  }, [p.nameError, p.wantRoom, p.hasName]);
  useEffect(() => {
    if (!open) return;
    const away = (e: globalThis.PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    addEventListener('pointerdown', away);
    return () => removeEventListener('pointerdown', away);
  }, [open]);
  if (signedIn) return <AccountChip onName={p.onName} />;
  return (
    <div ref={box} className="relative flex-none">
      <button
        type="button"
        aria-label="Profil und Name"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`relative grid size-[48px] cursor-pointer place-items-center rounded-[16px] p-0 text-white [border:0] active:scale-[0.92] [transition:transform_0.25s_cubic-bezier(0.3,1.5,0.4,1),box-shadow_0.3s] ${open ? '[box-shadow:0_0_0_2px_var(--home-c),0_10px_26px_-10px_var(--home-c)]' : ''} ${GLASS}`}
      >
        <svg className={`[transition:transform_0.4s_cubic-bezier(0.3,1.5,0.4,1)] ${open ? 'scale-[1.12] -rotate-[8deg]' : ''}`} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="8.5" r="3.8" />
          <path d="M4.5 20c1-4 4-5.5 7.5-5.5s6.500 1.500 7.500 5.500" />
        </svg>
        {!p.hasName && <i className="absolute right-[6px] top-[6px] size-[9px] rounded-full bg-[var(--home-hi,var(--home-c))]" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className={`absolute right-0 top-[calc(100%+10px)] z-30 flex w-[min(300px,calc(100vw-32px))] origin-top-right flex-col gap-[8px] rounded-[22px] p-[12px] ${GLASS} !bg-[#14101af5]`}
            initial={{ opacity: 0, y: -14, scale: 0.5 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.7, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
            transition={{ type: 'spring', duration: 0.5, bounce: 0.3 }}
          >
            <label htmlFor="home-name" className="text-[12.5px] font-[700] text-[#ffffffb0]">
              Dein Name
            </label>
            <input
              id="home-name"
              ref={p.nameRef}
              autoFocus={!p.name}
              className="w-full rounded-[13px] bg-[#ffffff14] px-[13px] py-[10px] font-sans text-[16px] font-[650] text-white outline-none [border:0] placeholder:text-[#ffffff66]"
              value={p.name}
              maxLength={p.nameMax}
              placeholder="z. B. Oma Hilde"
              autoComplete="nickname"
              enterKeyHint="go"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setOpen(false);
                  if (p.hasName && !p.pending) p.onCreate();
                }
              }}
              onChange={(e) => p.onName(e.target.value)}
            />
            {p.nameError && <span className="text-[12.5px] font-[650] text-[#ff9d93]">{p.wantRoom ? 'Erst ein Name, dann geht’s los: tippe ihn ein und drücke Enter.' : 'Bitte gib einen Namen ein.'}</span>}
            <span className="[&_button]:w-full [&_button]:justify-center [&_button]:py-[10px] [&_button]:text-[14px]">
              <AccountChip onName={p.onName} />
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** top right: signed in the player card, otherwise the name to type (and Google) */
function Player(p: Props) {
  const signedIn = useAccount().status === 'in';
  if (signedIn) return <AccountChip card onName={p.onName} />;
  return (
    <div className={`flex w-[290px] flex-col gap-[8px] rounded-[22px] p-[12px] max-[760px]:w-full max-[760px]:gap-[6px] max-[760px]:p-[10px] ${GLASS}`}>
      <div className="flex items-center justify-between gap-[8px] max-[760px]:contents">
        <label htmlFor="home-name" className="text-[12.5px] font-[700] text-[#ffffffb0] max-[760px]:order-1">
          Dein Name
        </label>
        <span className="max-[760px]:order-3 max-[760px]:[&_button]:w-full max-[760px]:[&_button]:justify-center max-[760px]:[&_button]:py-[10px] max-[760px]:[&_button]:text-[14px]">
          <AccountChip onName={p.onName} />
        </span>
      </div>
      <input
        id="home-name"
        ref={p.nameRef}
        className={`max-[760px]:order-2 w-full rounded-[13px] bg-[#ffffff14] px-[13px] py-[10px] font-sans text-[16px] font-[650] text-white outline-none [border:0] [transition:box-shadow_0.2s,background_0.2s] placeholder:text-[#ffffff66] focus:bg-[#ffffff22] focus:[box-shadow:inset_0_-3px_0_var(--home-hi,var(--home-c))] ${p.nameError ? 'animate-home-shake [box-shadow:inset_0_0_0_2px_#ff7a6e]' : ''}`}
        value={p.name}
        maxLength={p.nameMax}
        placeholder="z. B. Oma Hilde"
        autoComplete="nickname"
        autoFocus={!p.name}
        enterKeyHint="go"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && p.hasName && !p.pending) {
            e.preventDefault();
            p.onCreate();
          }
        }}
        onChange={(e) => p.onName(e.target.value)}
      />
      {p.nameError && <span className="text-[12.5px] font-[650] text-[#ff9d93]">{p.wantRoom ? 'Erst ein Name, dann geht’s los: tippe ihn ein und drücke Enter.' : 'Bitte gib einen Namen ein.'}</span>}
      {p.wantRoom && !p.nameError && p.hasName && <span className="text-[12.5px] text-[#ffffffb0]">Enter drücken – dann erstellen wir den Raum.</span>}
    </div>
  );
}
