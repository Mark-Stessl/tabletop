// Crocodoc game screen: the 3D table plus a small HUD (whose turn, the players, game over). Pressing a
// tooth sends one action with game.seq; while it is in flight, or while the table still shows what
// just happened, the teeth cannot be clicked.

import { CoinLine } from '../MatchCoins';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { crToast } from './crToast';
import { crocodoc, type CrAnimal, type RoomInfo } from '@tabletop/shared';
import type { CrRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { TopDownButton } from '../TopDownButton';
import { play } from '../../audio/sound';
import { startTrack } from '../../audio/track';
import musicUrl from '../../audio/crocodoc/music.mp3?url';
import { CodeTip, copyText, EASE_OUT, HostChip, LinkIcon } from '../common';
import { roomLink } from '../../net/session';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { CrBubbles } from './CrBubbles';
import { BAR_LINE, BAR_THEME, CornerBar } from '../CornerBar';
import { CrRules } from './CrRules';
import { AnimalIcon, ToothIcon } from './CrIcons';
import { AnimalSwitch } from './CrLobby';
import { GO, LABEL, PANEL, PILL } from './crStyle';

type View = crocodoc.View;

const CrScene = lazy(() => import('../../scene/crocodoc/CrScene'));

const BUSY_TIMEOUT_MS = 6000;

interface Props {
  room: RoomInfo;
  cr: CrRoomState & { game: View };
  error: RoomError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAction: (a: crocodoc.Action) => void;
  onAgain: () => void;
  onAnimal: (a: CrAnimal) => void;
  onLeave: () => void;
}

export function CrGame({ room, cr, error, myId, isHost, hostTab, onAction, onAgain, onAnimal, onLeave }: Props) {
  const g = cr.game;
  const [sceneReady, onSceneReady] = useSceneReady();
  const me = g.players.find((p) => p.id === myId) ?? null;
  const cur = g.players[g.current];
  const playing = g.phase !== 'gameOver';
  const iWon = g.phase === 'gameOver' && g.winner === myId;
  const myTurn = playing && !!me && !me.out && cur?.id === me.id;
  const [sentSeq, setSentSeq] = useState(-1);
  /** the table is still showing a press */
  const [showing, setShowing] = useState(false);
  const [rules, setRules] = useState(false);
  /** a big sign for what matters to me: my turn, I was bitten */
  const [banners, setBanners] = useState<{ id: number; kind: 'turn' | 'bite'; text: string; sub: string; color?: string; others?: boolean }[]>([]);
  const banner = banners[0] ?? null;
  const bannerId = useRef(0);
  const showBanner = (kind: 'turn' | 'bite', text: string, sub: string, color?: string, others = false) => setBanners((q) => (kind === 'turn' && q.some((b) => b.kind === 'turn' && !!b.others === others) ? q : [...q, { id: ++bannerId.current, kind, text, sub, color, others }]));
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanners((q) => q.filter((b) => b.id !== banner.id)), banner.kind === 'bite' ? 3600 : banner.others ? 1500 : 2000);
    return () => clearTimeout(t);
  }, [banner]);
  const busy = sentSeq === g.seq || showing;
  const name = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?';
  const canPress = myTurn && !busy;

  useEffect(() => startTrack(musicUrl, 0.09, 4), []);
  useEffect(() => setSentSeq(-1), [error?.id]);
  useEffect(() => {
    if (sentSeq !== g.seq) return;
    const t = setTimeout(() => setSentSeq(-1), BUSY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [sentSeq, g.seq]);

  const press = (tooth: number) => {
    if (!myTurn || busy) return;
    setSentSeq(g.seq);
    onAction({ type: 'press', seq: g.seq, tooth });
  };

  // notices and sounds once the table has shown the events
  const lastSeq = useRef(cr.eventsSeq);
  const wasMyTurn = useRef(myTurn);
  const pendingEvents = useRef<crocodoc.GameEvent[]>([]);
  useEffect(() => {
    if (myTurn && !showing) showBanner('turn', 'Du bist dran!', 'Drück einen Zahn.');
    // once, when the game screen opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (lastSeq.current === cr.eventsSeq) return;
    lastSeq.current = cr.eventsSeq;
    if (cr.events.some((e) => e.type === 'pressed')) pendingEvents.current = [...pendingEvents.current, ...cr.events];
    else if (myTurn && !wasMyTurn.current) {
      play('yourTurn');
      showBanner('turn', 'Du bist dran!', 'Drück einen Zahn.');
    }
    wasMyTurn.current = myTurn;
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cr.eventsSeq]);
  // the table has finished: now say what happened
  const wasShowing = useRef(false);
  useEffect(() => {
    if (showing || !wasShowing.current) {
      wasShowing.current = showing;
      return;
    }
    wasShowing.current = false;
    const events = pendingEvents.current;
    pendingEvents.current = [];
    for (const e of events) {
      if (e.type === 'out') {
        if (e.player === myId) play('crOut');
        if (e.player === myId) showBanner('bite', 'Zugeschnappt!', (cr.animal === 'bear' ? 'Der Bär' : cr.animal === 'lion' ? 'Der Löwe' : 'Das Krokodil') + ' hat dich erwischt – du bist raus.');
        else showBanner('bite', 'Zugeschnappt!', `${name(e.player)} ist raus.`);
      } else if (e.type === 'won') play(e.player === myId ? 'crWin' : 'gameOver');
    }
    if (myTurn && !wasMyTurn.current) {
      play('yourTurn');
      showBanner('turn', 'Du bist dran!', 'Drück einen Zahn.');
    }
    wasMyTurn.current = myTurn;
    // only when the table is done
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing]);

  // somebody else is up: say so with their colour, once the table has shown what happened
  const shownTurn = useRef(-1);
  useEffect(() => {
    if (showing || shownTurn.current === g.seq) return;
    shownTurn.current = g.seq;
    if (playing && cur && !myTurn) showBanner('turn', `${cur.name} ist dran`, '', cur.color, true);
    // only when the turn changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.seq, showing]);

  async function copyInvite() {
    const link = roomLink(room.code);
    if (await copyText(link)) crToast('Link kopiert', 'Schick ihn an deine Mitspieler.');
    else crToast('Link zum Teilen', link, 10_000);
  }

  const out = !!me?.out;
  const left = g.used.filter((u) => !u).length;
  const [eyebrow, line] = myTurn ? ['Dein Zug', 'Drück einen Zahn'] : [out ? 'Du bist raus' : 'Am Zug', cur?.name ?? '?'];
  const winner = g.players.find((p) => p.id === g.winner);
  /** the winner first, then whoever was bitten last */
  const ranking = [...g.players].sort((a, b) => Number(b.id === g.winner) - Number(a.id === g.winner) || (b.outRank ?? 0) - (a.outRank ?? 0));
  const revealAt = (place: number) => 0.9 + (ranking.length - 1 - place) * 0.28;

  return (
    <div className="fixed inset-0 overflow-hidden select-none [-webkit-user-select:none] [background:#063251]">
      <div className="absolute inset-0">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <Suspense fallback={null}>
            <CrScene animal={cr.animal} game={g} events={cr.events} eventsSeq={cr.eventsSeq} color={me?.color ?? '#35b8e0'} canPress={canPress} onPress={press} onBusy={setShowing} onReady={onSceneReady} />
          </Suspense>
          <GameLoading game="crocodoc" show={!sceneReady} />
        </SceneBoundary>
      </div>

      <div className="absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] [right:calc(var(--safe-r)_+_12px)] flex justify-between items-start pointer-events-none z-[40]">
        <span />
        <CornerBar className={BAR_THEME.crocodoc}>
          {hostTab && (
            <>
              <HostChip compact />
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <TopDownButton />
          <SoundToggle bar />
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={playing} compact />
        </CornerBar>
      </div>

      {/* room code, rules and the players */}
      <section className={`absolute [top:calc(var(--safe-t)_+_12px)] [left:calc(var(--safe-l)_+_12px)] z-[30] w-[256px] p-[14px_14px_12px] rounded-[32px] max-[520px]:w-[190px] max-[520px]:p-[10px_9px_9px] ${PANEL}`}>
        <header className="flex justify-between gap-[6px] m-[0_0_10px] p-[0_0_12px] [border-bottom:2px_dashed_rgba(190,245,255,0.3)]">
          <button className={`${PILL} group relative !h-[30px] !p-[0_11px] !text-[13px] [letter-spacing:0.18em] aria-[disabled]:cursor-default max-[520px]:!h-[27px] max-[520px]:!p-[0_8px] max-[520px]:!text-[12px]`} aria-disabled={playing || undefined} onClick={playing ? undefined : copyInvite}>
            {!playing && <LinkIcon size={13} />}
            {room.code}
            <CodeTip playing={playing} className="[--code-bg:linear-gradient(165deg,#116693,#064473)] [--code-ink:#eafcff] [--code-line:#6bdaf6] [--code-head:#c0fa62]" />
          </button>
          <button className={`${PILL} !h-[30px] !p-[0_11px] !text-[13px] max-[520px]:!h-[27px] max-[520px]:!p-[0_8px] max-[520px]:!text-[12px]`} onClick={() => setRules(true)}>
            <ToothIcon size={14} /> Regeln
          </button>
        </header>
        <ul className="grid gap-[4px] m-0 p-0 list-none">
          {g.players.map((p, i) => (
            <li key={p.id} className="grid [grid-template-columns:auto_1fr_auto] items-center gap-[10px] p-[7px_10px] rounded-full [transition:background-color_250ms,opacity_250ms] data-[current]:[background:color-mix(in_srgb,var(--pc)_34%,transparent)] data-[current]:[box-shadow:0_0_0_2px_var(--pc),0_0_16px_color-mix(in_srgb,var(--pc)_55%,transparent)] data-[out]:opacity-[0.5]" data-current={(playing && i === g.current) || undefined} data-out={p.out || undefined} style={{ ['--pc' as string]: p.color }}>
              <span className="size-[17px] rounded-full [background:var(--pc)] [box-shadow:0_0_0_3px_rgba(255,255,255,0.85)]" aria-hidden />
              <span className="flex items-center gap-[5px] min-w-0 [font:800_13px/1.2_system-ui,sans-serif]">
                <span className="truncate">
                  {p.name}
                  {p.id === myId && <small> · Du</small>}
                </span>
                {playing && i === g.current && (
                  <motion.span layoutId="cr-turn-tooth" className="flex flex-none [color:#c0fa62]" transition={{ type: 'spring', duration: 0.55, bounce: 0.3 }}>
                    <ToothIcon size={15} />
                  </motion.span>
                )}
              </span>
              {p.out && <small className="[color:#95edff] [font:800_11px/1_system-ui,sans-serif] uppercase">raus</small>}
            </li>
          ))}
        </ul>
        <p className={`m-[12px_0_0] p-[12px_10px_0] [border-top:2px_dashed_rgba(190,245,255,0.3)] ${LABEL} !text-[12px] flex justify-between items-center gap-[12px]`}>
          <span>Runde {g.round}</span>
          <span className="inline-flex items-center gap-[4px] [color:#c0fa62]" aria-label={left === 1 ? '1 Zahn übrig' : `${left} Zähne übrig`}>
            <ToothIcon size={12} /> {left}
          </span>
        </p>
      </section>

      <AnimatePresence mode="wait">
        {banner && (
          <motion.div
            key={banner.id}
            className={`absolute left-1/2 [top:calc(var(--safe-t)_+_74px)] z-[45] flex items-center gap-[14px] p-[10px_22px_10px_12px] rounded-full pointer-events-none [translate:-50%_0] ${PANEL} max-[640px]:[top:calc(var(--safe-t)_+_132px)]`}
            role="status"
            initial={{ y: -160, rotate: -5 }}
            animate={{ y: 0, rotate: [-5, 3, -1.5, 0] }}
            exit={{ y: -170, opacity: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
            transition={{ type: 'spring', duration: 0.7, bounce: 0.4, rotate: { duration: 0.9 } }}
          >
            <span className="grid place-items-center size-[50px] flex-none rounded-full [color:#fff] [box-shadow:inset_0_-4px_0_rgba(0,0,0,0.18),0_0_0_3px_#eafcff]" style={{ background: banner.kind === 'turn' ? (banner.color ?? me?.color ?? '#35b8e0') : '#d6402f' }}>
              <AnimalIcon animal={cr.animal} size={34} />
            </span>
            <span className="grid">
              <b className="[font:900_22px/1.15_system-ui,sans-serif]">{banner.text}</b>
              {banner.sub && <small className="text-[13px] [color:#bfe9f5]">{banner.sub}</small>}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute left-1/2 [bottom:calc(var(--safe-b)_+_14px)] [transform:translateX(-50%)] flex justify-center w-[min(440px,calc(100vw_-_24px))] pointer-events-none z-[40]">
        <AnimatePresence>
          {playing && (
            <motion.div
              key="plate"
              className={`pointer-events-auto w-full p-[12px_22px_12px_14px] rounded-full [transition:box-shadow_300ms] data-[mine]:[box-shadow:0_0_0_3px_color-mix(in_srgb,var(--pc)_70%,transparent),0_0_26px_color-mix(in_srgb,var(--pc)_45%,transparent),inset_0_0_20px_rgba(150,240,255,0.22)] ${PANEL}`}
              data-mine={myTurn || undefined}
              style={{ ['--pc' as string]: cur?.color ?? '#35b8e0' }}
              role="status"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16, transition: { duration: 0.18, ease: EASE_OUT } }}
              transition={{ type: 'spring', duration: 0.45, bounce: 0.2 }}
            >
              <div className="flex items-center gap-[14px]">
                <motion.span key={cur?.id} initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.45 }} className="grid place-items-center flex-none size-[54px] rounded-full [background:var(--pc)] [color:#fff] [box-shadow:inset_0_-3px_0_rgba(0,0,0,0.18),0_0_0_3px_#eafcff]">
                  <AnimalIcon animal={cr.animal} size={36} />
                </motion.span>
                <span className="grid min-w-0 flex-1">
                  <span className={LABEL}>{eyebrow}</span>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.b key={line} className="truncate [font:900_24px/1.25_system-ui,sans-serif]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease: EASE_OUT }}>
                      {line}
                    </motion.b>
                  </AnimatePresence>
                </span>
                {!myTurn && (
                  <span className="flex gap-[4px] pr-[4px]" aria-hidden>
                    {[0, 1, 2].map((i) => (
                      <motion.i key={i} className="size-[6px] rounded-full [background:#95edff]" animate={{ y: [0, -5, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }} />
                    ))}
                  </span>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>{rules && <CrRules key="rules" onClose={() => setRules(false)} />}</AnimatePresence>

      <AnimatePresence>
        {g.phase === 'gameOver' && !showing && (
          <motion.div className="absolute inset-0 z-[60] grid place-items-center p-[16px] [background:rgba(1,20,40,0.55)]" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.6 } }} exit={{ opacity: 0, transition: { duration: 0.25, delay: 0 } }}>
            <div className="relative w-[min(420px,100%)]">
                {iWon &&
                  [0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      aria-hidden
                      className="absolute z-[2] left-1/2 top-[50px] size-[110px] -ml-[55px] rounded-full pointer-events-none [border:2px_solid_rgba(192,250,98,0.7)]"
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: [0.6, 4.2], opacity: [0.8, 0] }}
                      transition={{ delay: 0.9 + i * 0.9, duration: 2.7, repeat: Infinity, ease: 'easeOut' }}
                    />
                  ))}
              <motion.div
              className={`relative w-full max-h-[calc(100dvh_-_32px)] overflow-x-hidden overflow-y-auto p-[34px_28px_22px] rounded-[44px] text-center ${PANEL} ${iWon ? '[border-color:#c0fa62] [box-shadow:0_14px_30px_-12px_rgba(3,20,43,0.75),inset_0_0_26px_rgba(192,250,98,0.3),0_0_42px_rgba(192,250,98,0.35)]' : ''}`}
              style={{ ['--pc' as string]: winner?.color ?? '#c0fa62' }}
              initial={{ y: 24, scale: 0.9, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1, transition: { delay: 0.6, type: 'spring', duration: 0.5, bounce: 0.35 } }}
            >
              <motion.span
                className="relative inline-grid place-items-center size-[84px] rounded-full [background:var(--pc)] [color:#fff] [box-shadow:inset_-6px_-8px_12px_rgba(0,0,0,0.22),inset_5px_5px_9px_rgba(255,255,255,0.4),0_0_0_4px_rgba(234,252,255,0.9),0_0_34px_rgba(192,250,98,0.55)]"
                initial={{ scale: 0, rotate: -40 }}
                animate={{ scale: 1, rotate: 0, transition: { delay: 0.85, type: 'spring', duration: 0.6, bounce: 0.5 } }}
              >
                <AnimalIcon animal={cr.animal} size={58} />
                <motion.svg
                  viewBox="0 0 48 32"
                  className="absolute -top-[34px] left-1/2 w-[54px] -ml-[27px] [filter:drop-shadow(0_3px_0_rgba(3,39,64,0.55))]"
                  initial={{ y: -26, opacity: 0, rotate: -16 }}
                  animate={{ y: 0, opacity: 1, rotate: [-16, 6, -3, 0], transition: { delay: 1.25, duration: 0.7, ease: EASE_OUT } }}
                >
                  <path d="M3 28 L1 8 L13 17 L24 2 L35 17 L47 8 L45 28 Z" fill="#c0fa62" stroke="#5a8a12" strokeWidth="2.5" strokeLinejoin="round" />
                  <circle cx="24" cy="2.5" r="3" fill="#fff" />
                  <circle cx="1.5" cy="8" r="2.6" fill="#fff" />
                  <circle cx="46.5" cy="8" r="2.6" fill="#fff" />
                  <rect x="3" y="23" width="42" height="5" rx="2" fill="#8fc92a" />
                </motion.svg>
              </motion.span>
              <p className={`m-[14px_0_0] ${LABEL}`}>Spielende</p>
              <motion.p
                className={`relative ${iWon ? 'm-[4px_0_4px] [font:900_44px/1.05_system-ui,sans-serif] tracking-[0.02em] uppercase' : 'm-[8px_0_4px] [font:900_28px/1.2_system-ui,sans-serif]'} [color:#c0fa62] [text-shadow:0_3px_0_#2d5a0a,0_0_26px_rgba(192,250,98,0.45)]`}
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1, transition: { delay: 1.0, type: 'spring', duration: 0.6, bounce: 0.5 } }}
              >
                {iWon ? 'Gewonnen!' : `${winner?.name ?? '?'} gewinnt!`}
              </motion.p>
              <p className="relative m-[0_0_18px] text-[14px] [color:#bfe9f5]">
                {iWon ? 'Du bist als Letzter am Tisch übrig geblieben.' : ''}
              </p>
              <ol className="m-[0_0_18px] p-0 grid gap-[6px] list-none text-left">
                {ranking.map((p, place) => (
                  <motion.li
                    key={p.id}
                    initial={{ opacity: 0, x: -18, scale: 0.96 }}
                    animate={{ opacity: 1, x: 0, scale: 1, transition: { delay: revealAt(place), type: 'spring', duration: 0.5, bounce: 0.3 } }}
                    className="grid [grid-template-columns:26px_1fr_auto] items-center gap-[10px] p-[7px_12px_7px_8px] rounded-full [background:rgba(255,255,255,0.1)] [border:1px_solid_rgba(190,245,255,0.35)] data-[first]:[background:rgba(192,250,98,0.18)] data-[first]:[border-color:#c0fa62] data-[first]:[box-shadow:0_0_16px_rgba(192,250,98,0.35)]"
                    data-first={place === 0 || undefined}
                  >
                    <b className="grid place-items-center size-[26px] rounded-full [background:var(--c)] [color:#fff] text-[13px]" style={{ ['--c' as string]: p.color }}>
                      {place + 1}
                    </b>
                    <span className="truncate [font:800_15px/1.2_system-ui,sans-serif]">{p.name}</span>
                    {place === 0 && <span className="[color:#c0fa62]"><ToothIcon size={16} /></span>}
                  </motion.li>
                ))}
              </ol>
              <CoinLine className="[color:#eafcff]" />
              <div className="mt-[14px]">
                <AnimalSwitch animal={cr.animal} isHost={isHost} onAnimal={onAnimal} />
              </div>
              <div className="flex justify-center items-center gap-[10px] flex-wrap">
                {isHost ? (
                  <button className={`${PILL} ${GO}`} onClick={onAgain}>
                    Nochmal spielen
                  </button>
                ) : (
                  <span className="text-[13px] [color:#bfe9f5]">Warten, bis der Host neu startet…</span>
                )}
                <button className={PILL} onClick={onLeave}>
                  Verlassen
                </button>
              </div>
            </motion.div>
            </div>
            <CrBubbles burst count={iWon ? 36 : 14} delay={revealAt(0)} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
