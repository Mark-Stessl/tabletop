// Orakel game screen: the 3D tower table behind, the score table (bids, tricks, points), my hand,
// bidding / trump choice, banners for my turn and won tricks, the round summary and the final standings.

import { FLAT_VIEW } from '../../scene/quality';
import { CoinLine } from '../MatchCoins';
import { useHolding } from '../../net/loading';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { orakel, type RoomInfo } from '@tabletop/shared';
import type { OrRoomState, RoomError } from '../../net/useRoom';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { orSound } from '../../audio/orakelSound';
import { prepareTrack, startTrack } from '../../audio/track';
import musicUrl from '../../audio/orakel/nachtorakel.mp3?url';
import victoryUrl from '../../audio/orakel/sternenaufgang.mp3?url';

/** the music floats softly behind the cards */
const MUSIC_GAIN = 0.42;
import { CrownIcon, EASE_OUT, HostChip, SPRING, RULES_CARD, RULES_VEIL, XIcon } from '../common';
import { LeaveButton } from '../Game';
import { GameLoading, SceneBoundary, useSceneReady } from '../LazyScene';
import { useOrTable } from './useOrTable';
import { OrCard, OrCardBack, cardLabel } from './OrCard';
import { OrTurnPlaque } from './OrTurnPlaque';
import { OrOpening, openingCards } from './OrOpening';
import { OPENING } from './openingTime';
import { OrRoundEnd } from './OrRoundEnd';
import { BRASS, BRASS_BTN, BRASS_FRAME, CornerStars } from './brass';
import { FbConfetti } from '../farbblitz/FbConfetti';
import { OrakelOrb, SIGN_COLOR, SignIcon, SUIT_COLOR, SUIT_LABEL, SuitIcon, type OrSuit } from './OrIcons';
import { BAR_LINE, BAR_THEME, CornerBar } from '../CornerBar';

type View = orakel.View;

const OrScene = lazy(() =>
  FLAT_VIEW ? import('./OrFlat').then((m) => ({ default: m.OrFlat })) : import('../../scene/orakel/OrScene').then((m) => ({ default: m.OrScene })),
);

interface Props {
  room: RoomInfo;
  or: OrRoomState & { game: View };
  error: RoomError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAction: (a: orakel.Action) => void;
  onAgain: () => void;
  onLeave: () => void;
}

/** seconds between two cards dealt to me, and one card's flight: as in Wolkenkurbel */
const DEAL = { gap: 0.15, fly: 0.86 };
type Curve = [number, number, number, number];
const SOFT: Curve = [0.45, 0.05, 0.25, 1];
/** off the pile, over the table in an arc, into the hand */
const flight = (y0: number, y1: number, i: number) => ({
  animate: { y: [y0, Math.min(y0, y1) - 78, y1] },
  transition: { default: { duration: DEAL.fly, delay: i * DEAL.gap, ease: SOFT }, y: { duration: DEAL.fly, delay: i * DEAL.gap, times: [0, 0.36, 1], ease: [[0, 0, 0.4, 1], [0.45, 0, 0.2, 1]] as [Curve, Curve] } },
});
const BANNER_MS = 1500;
/** pulled straight up out of the fan; from there the card on the 3D table takes over (OrScene handPose) */
const PULLED = { opacity: 1, y: -118, scale: 1.1, rotate: 0, zIndex: 50, transition: { duration: 0.13, ease: [0.23, 1, 0.32, 1] as const, opacity: { delay: 0.6, duration: 0 }, zIndex: { duration: 0 } } };
export const SKY: Record<orakel.Sky, { name: string; text: string; color: string; path: string }> = {
  doppelmond: { name: 'Doppelmond', text: 'Alle Punkte zählen doppelt', color: '#c9d6ff', path: 'M9.5 3.5a7 7 0 1 0 5 11.8A6.2 6.2 0 0 1 9.5 3.5ZM17 7.5a4.6 4.6 0 1 0 4 6.6 4 4 0 0 1-4-6.6Z' },
  sonnenwende: { name: 'Sonnenwende', text: 'Die niedrigste Karte holt den Stich', color: '#ffd257', path: 'M4 15a8 8 0 0 1 16 0ZM2 17.4h20v1.8H2ZM11 2h2v3.4h-2ZM3.6 6.2 5 4.8l2.4 2.4L6 8.6ZM19 4.8l1.4 1.4L18 8.6l-1.4-1.4Z' },
  wandelstern: { name: 'Wandelstern', text: 'Nach jedem Stich wandert der Trumpf weiter', color: '#7fe0ff', path: 'M12 6.5 13.4 10.6 17.5 12 13.4 13.4 12 17.5 10.6 13.4 6.5 12 10.6 10.6ZM12 1.8a10.2 10.2 0 0 1 9.6 6.8l1.4-.5-1 4.4-3.6-2.8 1.5-.5A8.4 8.4 0 0 0 12 3.6ZM12 22.2a10.2 10.2 0 0 1-9.6-6.8l-1.4.5 1-4.4 3.6 2.8-1.5.5a8.4 8.4 0 0 0 7.9 5.6Z' },
  sternschnuppe: { name: 'Sternschnuppe', text: 'Der letzte Stich bringt 20 Punkte extra', color: '#ff9be0', path: 'M16.5 3 18 7.2 22.4 7.4 19 10.2 20.1 14.4 16.5 12 12.9 14.4 14 10.2 10.6 7.4 15 7.2ZM11 13.5 3 21.5 1.8 20.3 9.6 12.2ZM9 9.6 2.6 15.6 1.7 14.6 8 8.6ZM15 15.8 9.2 22.2 8.2 21.3 14 15Z' },
};

export function OrGame({ or, error, myId, isHost, hostTab, onAction, onAgain, onLeave }: Props) {
  const latest = or.game;
  const t = useOrTable(latest, or.events, or.eventsSeq);
  const v = t.view;
  const [sceneReady, onSceneReady] = useSceneReady();
  const meIdx = v.players.findIndex((p) => p.id === myId);
  const me = meIdx >= 0 ? v.players[meIdx]! : null;
  const cur = v.players[v.current];
  const nameOf = (id: string) => (id === myId ? 'Du' : (v.players.find((p) => p.id === id)?.name ?? '?'));

  // ---- acting: only on the newest view, once the table has caught up ----
  const [sentSeq, setSentSeq] = useState(-1);
  const [pendingCard, setPendingCard] = useState<number | null>(null);
  useEffect(() => {
    setSentSeq(-1);
    setPendingCard(null);
  }, [error]);
  useEffect(() => setPendingCard(null), [v.seq]);
  // the star tower's slow, mystical music while the game runs, the victory tune once the podium is up
  const over = v.phase === 'gameOver' && !t.busy;
  useEffect(() => {
    if (over) return startTrack(victoryUrl, 1, 0.02, false);
    prepareTrack(victoryUrl);
    return startTrack(musicUrl, MUSIC_GAIN, 5);
  }, [over]);
  // a new game: everyone draws a card, the highest one begins
  const holding = useHolding();
  const start = latest.seq === 0 && latest.round === 1;
  // the draw has been shown; the first player may still be thinking
  const [opened, setOpened] = useState(false);
  const fresh = sceneReady && !holding && start && !opened;
  useEffect(() => {
    if (!start) setOpened(false);
  }, [start]);
  const [opening, setOpening] = useState(false);
  // phones: the score card is folded into a small chip in the top left corner
  const [scoreOpen, setScoreOpen] = useState(false);
  useEffect(() => {
    if (fresh) setOpening(true);
  }, [fresh]);
  // it runs to its end, whatever the others already do
  useEffect(() => {
    if (!opening) return;
    const id = setTimeout(() => {
      setOpened(true);
      setOpening(false);
    }, orakel.OR_ANIM.opening);
    return () => clearTimeout(id);
  }, [opening]);
  // nothing gives away beforehand who it will be
  const intro = opening || fresh || (!sceneReady && start);
  // the one after the dealer bids and plays first
  const first = (latest.dealer + 1) % latest.players.length;
  const draw = useMemo(() => (opening ? { first, cards: openingCards(latest.players.map((p) => p.id), first, latest.trumpCard?.id ?? 0) } : null), [opening]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = !t.busy && !opening && v.seq === latest.seq;
  const myTurn = !!me && cur?.id === myId && v.phase !== 'gameOver';
  const canAct = live && myTurn && sentSeq !== latest.seq && sceneReady;
  const soonMine = t.busy && !!me && latest.players[latest.current]?.id === myId && latest.phase !== 'gameOver';
  const act = (a: orakel.Action) => {
    setSentSeq(latest.seq);
    onAction(a);
  };

  // ---- banners: my turn, won tricks ----
  const [banner, setBanner] = useState<{ key: number; text: string; sub?: string; color?: string; sign?: string } | null>(null);
  const bannerKey = useRef(0);
  /** `sign`: a big my-turn banner with my sky sign */
  const show = (text: string, sub?: string, color?: string, sign?: string) => {
    bannerKey.current += 1;
    setBanner({ key: bannerKey.current, text, sub, color, sign });
  };
  useEffect(() => {
    if (!banner) return;
    const id = setTimeout(() => setBanner(null), banner.sign ? 2300 : BANNER_MS);
    return () => clearTimeout(id);
  }, [banner]);
  const turnKey = canAct ? `${latest.seq}:${latest.phase}` : null;
  const shownTurn = useRef<string | null>(null);
  useEffect(() => {
    if (!turnKey || shownTurn.current === turnKey) return;
    // a new turn of mine (not every card of the same trick... each action of mine is its own turn)
    shownTurn.current = turnKey;
    orSound('dran');
    // the plaque at the top swings in (OrTurnPlaque); only when my turn begins
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnKey]);
  useEffect(() => {
    const e = t.last;
    if (!e) return;
    // who takes a trick is seen on the table: the cards fly there and a stone lights up
    if (e.type === 'trumpChosen') {
      show(`Trumpf: ${SUIT_LABEL[e.suit]}`, `${nameOf(e.player)} ${e.player === myId ? 'hast' : 'hat'} gewählt`, SUIT_COLOR[e.suit]);
    } else if (e.type === 'trumpMoved') {
      show(`Trumpf wandert: ${SUIT_LABEL[e.suit]}`, undefined, SUIT_COLOR[e.suit]);
    } else if (e.type === 'dealt') {
      const d = v.players.find((p) => p.id === e.dealer);
      const dealer = e.dealer === myId ? 'Du gibst' : `${d?.name ?? '?'} gibt`;
      if (orakel.isBlind(e.round)) show('Blinde Runde', `${dealer} · niemand sieht seine Karte`, d ? SIGN_COLOR[d.sign] : undefined);
      else if (!e.trumpCard) show('Letzte Runde', `${dealer} · alle Karten verteilt, kein Trumpf`, d ? SIGN_COLOR[d.sign] : undefined);
      else if (e.sky) show(SKY[e.sky].name, `${SKY[e.sky].text} · ${dealer}`, SKY[e.sky].color);
      else show(`Runde ${e.round}`, `${dealer} die Karten aus`, d ? SIGN_COLOR[d.sign] : undefined);
    }
    // only when a new event is shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.lastKey]);

  // ---- what I have to do (who is on turn: the hanging plaque says it) ----
  let status = '';
  if (myTurn && v.phase === 'trump') status = 'Ein Orakel liegt oben – wähle die Trumpffarbe';
  else if (myTurn && v.phase === 'play') {
    const led = orakel.ledSuit(v.trick);
    status = v.blind ? 'Deck deine Karte auf' : v.trick.length === 0 ? 'Du spielst aus' : led ? `Bediene ${orakel.SUIT_NAMES[led]} – wenn du kannst` : 'Spiel eine beliebige Karte';
  }
  if (!canAct) status = '';

  const plaqueWho = !t.busy && !intro && v.phase !== 'gameOver' && cur ? { id: cur.id, name: cur.id === myId ? 'Du' : cur.name, sign: cur.sign } : null;

  // the hand is dealt once the table is there (and, in a new game, after the opening draw)
  const holdDeal = !sceneReady || opening || fresh;
  // a card leaves the hand when the table shows it, and not a moment earlier: the 3D table takes it over from here
  const onTable = new Set([...t.trick, ...(t.sweep?.plays ?? [])].filter((p) => p.player === myId).map((p) => p.card.id));
  const hand = holdDeal ? [] : v.hand.filter((c) => c.id !== pendingCard && !onTable.has(c.id));
  const hidden = holdDeal ? 0 : pendingCard === orakel.BLIND_CARD || (v.blind && onTable.size) ? Math.max(0, v.hidden - 1) : v.hidden;
  const deckAt = useRef<{ x: number; y: number } | null>(null);
  /** cards that have arrived in my hand (they don't wait their turn again) */
  const landed = useRef(new Set<string>());
  useEffect(() => landed.current.clear(), [t.dealKey]);
  // each card is heard when it leaves the pile and when it reaches the hand
  const [dealt, setDealt] = useState(-1);
  const mineCount = hand.length + hidden;
  useEffect(() => {
    if (holdDeal || dealt === t.dealKey || !mineCount) return;
    setDealt(t.dealKey);
    for (let i = 0; i < mineCount; i++) {
      orSound('ziehen', 1, 0.25, i * DEAL.gap);
      orSound('legen', 0.28, 0, i * DEAL.gap + DEAL.fly - 0.06);
    }
  }, [holdDeal, dealt, t.dealKey, mineCount]);
  /** where card `i` of `n` starts: on the deck, seen from its place in the hand */
  const fromDeck = (i: number, n: number) => {
    const small = window.innerWidth <= 760;
    const [w, h, gap, row] = small ? [92, 129, -15, window.innerWidth - 44] : [146, 204, -22, Math.min(1100, window.innerWidth - 120)];
    const step = w + 2 * Math.min(gap, ((row - w) / Math.max(1, n - 1) - w) / 2);
    const at = deckAt.current ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.3 };
    const scale = 0.5;
    // cards are scaled around a point below them (transform-origin 50% 120%)
    return { scale, rotate: -10, x: at.x - (window.innerWidth / 2 + (i - (n - 1) / 2) * step), y: at.y - (window.innerHeight - 14 - h / 2) - 0.7 * h * (1 - scale) };
  };
  const playable = new Set(canAct && v.phase === 'play' ? v.playable : []);
  const bidSum = v.players.reduce((a, p) => a + (p.bid ?? 0), 0);
  const allBid = v.players.every((p) => p.bid !== null);
  const [rules, setRules] = useState(false);

  // hand: fan the cards (tighter as the hand grows)
  const fan = useMemo(() => {
    const n = hand.length;
    // a narrow screen has no room for a wide fan
    const spread = Math.min(4.5, (window.innerWidth <= 760 ? 14 : 42) / Math.max(1, n));
    const drop = Math.min(3, 30 / Math.max(1, n));
    return hand.map((c, i) => ({ c, rot: (i - (n - 1) / 2) * spread, lift: (Math.abs(i - (n - 1) / 2) - (n - 1) / 2) * drop }));
  }, [hand]);

  const standings = [...v.players].sort((a, b) => b.score - a.score);
  /** places are uncovered from the last to the first */
  const revealAt = (i: number) => 0.45 + (standings.length - 1 - i) * 0.4;
  const dealerP = intro || v.phase === 'gameOver' ? null : v.players[v.dealer];

  return (
    <div data-flat={FLAT_VIEW || undefined} className="or-game fixed inset-0 overflow-hidden [color:#e6ecff] [--glass:linear-gradient(180deg,_rgba(52,_44,_120,_0.34),_rgba(12,_10,_36,_0.58))] [--glass-line:rgba(233,_199,_123,_0.26)] [--glass-shadow:inset_0_1px_0_rgba(255,_255,_255,_0.1),_0_24px_60px_-28px_rgba(0,_0,_0,_0.9)]" data-my-turn={canAct || undefined} style={{ ['--me' as string]: me ? SIGN_COLOR[me.sign] : '#e9c77b' }}>
      <div className="or-turnglow absolute inset-0 z-[7] pointer-events-none opacity-[0] [box-shadow:inset_0_0_56px_-16px_color-mix(in_srgb,_var(--me)_60%,_transparent)] [transition:opacity_0.5s_ease]" aria-hidden />
      {/* slow stardust over the room and gold filigree in the corners */}
      <div className="or-dust absolute inset-0 z-[1] overflow-hidden pointer-events-none" aria-hidden>
        <i />
        <i />
      </div>
      <div className="or-frame" aria-hidden>
        {['tl', 'tr', 'bl', 'br'].map((c) => (
          <svg key={c} data-c={c} viewBox="0 0 120 120">
            <path d="M4 116V40C4 20 20 4 40 4h76" />
            <path d="M14 116V46c0-18 14-32 32-32h70" opacity="0.45" />
            <circle cx="40" cy="4" r="3" />
            <circle cx="4" cy="40" r="3" />
            <path d="M22 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" />
          </svg>
        ))}
      </div>
      <div className="absolute inset-0">
        <SceneBoundary fallback={<div className="scene-fallback">3D-Ansicht nicht verfügbar</div>}>
          <Suspense fallback={null}>
            <OrScene
              onReady={onSceneReady}
              players={v.players.map((p) => ({ id: p.id, name: p.name, sign: p.sign, count: p.id === myId ? 0 : p.count, bid: p.bid, won: t.won[p.id] ?? 0 }))}
              lowest={v.sky === 'sonnenwende'}
              meIdx={Math.max(0, meIdx)}
              current={t.busy || intro || v.phase === 'gameOver' ? -1 : v.current}
              dealer={intro ? -1 : v.dealer}
              trick={t.trick}
              sweep={t.sweep}
              deckAt={deckAt}
              opening={draw}
              trumpCard={v.trumpCard}
              trump={v.trump}
              dealKey={t.dealKey}
              round={v.round}
            />
          </Suspense>
          <GameLoading game="orakel" show={!sceneReady} />
        </SceneBoundary>
      </div>

      {/* ---- top bar ---- */}
      <header className="or-top absolute [top:calc(var(--safe-t)_+_26px)] [left:calc(var(--safe-l)_+_36px)] [right:calc(var(--safe-r)_+_36px)] z-[10] flex items-center justify-end gap-[14px] pointer-events-none max-[760px]:[top:calc(var(--safe-t)_+_14px)] max-[760px]:[left:calc(var(--safe-l)_+_18px)] max-[760px]:[right:calc(var(--safe-r)_+_18px)] max-[760px]:gap-[10px]">
        <CornerBar className={BAR_THEME.orakel}>
          {hostTab && (
            <>
              <HostChip compact />
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <SoundToggle bar />
          <i className={BAR_LINE} aria-hidden />
          <LeaveButton onLeave={onLeave} confirm={v.phase !== 'gameOver'} compact />
        </CornerBar>
      </header>

      {/* ---- whose turn: a medallion hanging from the top ---- */}
      <div className="max-[760px]:hidden"><OrTurnPlaque who={plaqueWho} mine={canAct} soon={false} turnKey={turnKey} /></div>

      {/* ---- trump seal: a turning star ring with the trump colour, at the left edge of the table ---- */}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={v.trump ?? (v.phase === 'trump' ? 'choosing' : 'none')}
          className="or-seal"
          data-none={!v.trump || undefined}
          style={{ ['--tc' as string]: v.trump ? SUIT_COLOR[v.trump] : '#9aa6c8' }}
          initial={{ opacity: 0, scale: 0.5, rotate: -120 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={{ opacity: 0, scale: 0.7, rotate: 60 }}
          transition={{ type: 'spring', duration: 0.8, bounce: 0.3 }}
          role="img"
          aria-label={v.trump ? `Trumpf: ${SUIT_LABEL[v.trump as OrSuit]}` : 'Kein Trumpf'}
        >
          <span className="relative grid [place-items:center] w-[108px] h-[108px] before:content-[''] before:absolute before:[inset:6px] before:rounded-[50%] before:[background:radial-gradient(circle,_color-mix(in_srgb,_var(--tc)_30%,_transparent),_transparent_70%)] before:[filter:blur(6px)] max-[760px]:w-[72px] max-[760px]:h-[72px]">
            <svg viewBox="0 0 100 100" className="or-seal__ring absolute inset-0 overflow-visible [animation:or-spin_48s_linear_infinite] motion-reduce:[animation:none]" aria-hidden>
              <defs>
                <path id="or-seal-arc" d="M50 50m-40 0a40 40 0 1 1 80 0a40 40 0 1 1-80 0" />
              </defs>
              <circle cx="50" cy="50" r="48.5" className="[fill:rgba(12,_10,_36,_0.62)] [stroke:rgba(233,_199,_123,_0.55)] [stroke-width:1]" />
              <circle cx="50" cy="50" r="32" className="[fill:none] [stroke:color-mix(in_srgb,_var(--tc)_70%,_transparent)] [stroke-width:0.8] [stroke-dasharray:1.5_3]" />
              <text>
                <textPath href="#or-seal-arc" textLength="250" lengthAdjust="spacing">
                  TRUMPF ✦ TRUMPF ✦ TRUMPF ✦ TRUMPF ✦
                </textPath>
              </text>
            </svg>
            <span className="or-seal__core relative grid [place-items:center] w-[54px] h-[54px] p-[13px] rounded-[50%] [color:var(--tc)] [background:radial-gradient(circle_at_35%_30%,_color-mix(in_srgb,_var(--tc)_42%,_#1c1648),_#0b0920_75%)] [box-shadow:inset_0_2px_5px_rgba(255,_255,_255,_0.18),_0_0_0_1.5px_var(--tc),_0_0_24px_-2px_var(--tc)] max-[760px]:w-[36px] max-[760px]:h-[36px] max-[760px]:p-[8px]">
              {v.trump ? <SuitIcon suit={v.trump as OrSuit} /> : <span className="[font:800_22px/1_var(--font-display)]">{v.phase === 'trump' ? '?' : '–'}</span>}
            </span>
          </span>
          <b className="or-seal__name p-[3px_12px_4px] rounded-[999px] [border:1px_solid_color-mix(in_srgb,_var(--tc)_50%,_transparent)] [background:rgba(12,_10,_36,_0.7)] [color:var(--tc)] [font:800_15px/1.25_var(--font-display)] whitespace-nowrap [text-shadow:0_0_12px_color-mix(in_srgb,_var(--tc)_55%,_transparent)] max-[760px]:p-[2px_8px_3px] max-[760px]:text-[12px]">{v.trump ? SUIT_LABEL[v.trump as OrSuit] : v.phase === 'trump' ? 'wird gewählt' : 'kein Trumpf'}</b>
        </motion.div>
      </AnimatePresence>

      {/* ---- the sign over this round ---- */}
      <AnimatePresence>
        {v.sky && v.phase !== 'gameOver' && (
          <motion.div
            key={`${v.round}${v.sky}`}
            className="absolute z-[9] right-[36px] top-[104px] flex items-center gap-[14px] rounded-[16px] p-[12px_20px_12px_14px] [border:1px_solid_color-mix(in_srgb,var(--sk)_60%,#e9c77b)] [background:radial-gradient(120%_160%_at_0%_50%,color-mix(in_srgb,var(--sk)_26%,#1a1548),#0d0a26_70%)] [box-shadow:0_18px_40px_-18px_#000,0_0_34px_-12px_var(--sk)]"
            style={{ ['--sk' as string]: SKY[v.sky].color }}
            initial={{ opacity: 0, x: 40, filter: 'blur(6px)' }}
            animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.25 }}
          >
            <span className="grid place-items-center size-[46px] flex-none rounded-full [color:var(--sk)] [background:#0b0920] [box-shadow:0_0_0_1.5px_var(--sk),0_0_22px_-4px_var(--sk)]" aria-hidden>
              <svg viewBox="0 0 24 24" width="27" height="27" fill="currentColor"><path d={SKY[v.sky].path} /></svg>
            </span>
            <span className="grid gap-[4px]">
              <b className="[font:800_18px/1.1_var(--font-display)] [color:#fff6de]">{SKY[v.sky].name}</b>
              <small className="max-w-[210px] [font:600_13px/1.3_var(--font-sans)] [color:rgba(226,232,255,0.82)]">{SKY[v.sky].text}</small>
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- score table ---- */}
      <button
        type="button"
        aria-expanded={scoreOpen}
        onClick={() => setScoreOpen((o) => !o)}
        className="absolute z-[12] flex items-center gap-[8px] rounded-[999px] p-[7px_12px_7px_14px] text-[13px] font-[800] text-[#f2e6c0] min-[761px]:hidden [border:1.5px_solid_rgba(233,199,123,0.6)] [background:rgba(8,8,34,0.88)] [box-shadow:0_6px_16px_-8px_rgba(0,0,0,0.8)] [top:calc(var(--safe-t)_+_20px)] [left:calc(var(--safe-l)_+_20px)] active:scale-[0.96] [transition:transform_0.15s]"
      >
        <span className="[font-family:var(--font-display)]">Runde {v.round}<span className="opacity-60"> / {v.rounds}</span></span>
        <span aria-hidden className="[transition:transform_0.25s] text-[10px]" style={{ transform: scoreOpen ? 'rotate(180deg)' : 'none' }}>▼</span>
      </button>
      <aside className={`or-score ${scoreOpen ? '' : 'max-[760px]:!hidden'} ${BRASS} !p-[18px_14px_14px] min-[761px]:![top:calc(var(--safe-t)_+_28px)] max-[760px]:![top:calc(var(--safe-t)_+_66px)] min-[761px]:![left:calc(var(--safe-l)_+_36px)] min-[761px]:!w-[348px] max-[760px]:!p-[8px]`} aria-label="Punktestand">
        <CornerStars />
        <h2 className="or-score__title max-[760px]:hidden">Punktestand</h2>
        {/* round and dealer, each with its own room */}
        <div className="grid [grid-template-columns:auto_minmax(0,_1fr)_auto] items-stretch gap-[10px] m-[14px_0_10px] max-[760px]:m-[0_0_6px]">
          <span className="grid justify-items-center content-center gap-[5px] p-[8px_16px] rounded-[12px] [border:1px_solid_rgba(233,199,123,0.35)] [background:rgba(6,5,22,0.55)] max-[760px]:p-[4px_10px]">
            <small className="[font:800_12px/1_var(--font-sans)] [letter-spacing:0.2em] uppercase [color:rgba(246,220,152,0.85)]">Runde</small>
            <b className="whitespace-nowrap [color:#fff6de] [font:800_20px/1_var(--font-display)] [font-variant-numeric:tabular-nums] max-[760px]:text-[15px]">
              <NumberFlow value={v.round} />
              <span className="[color:rgba(214,224,255,0.45)] text-[13px]"> / {v.rounds}</span>
            </b>
          </span>
          {dealerP && (
            <span className="flex items-center gap-[12px] min-w-[0] max-[760px]:hidden p-[8px_12px] rounded-[12px] [border:1px_solid_rgba(233,199,123,0.35)] [background:rgba(6,5,22,0.55)] max-[760px]:p-[4px_10px] max-[760px]:gap-[8px]" title="Der Geber hat gemischt und ausgeteilt und sagt als Letzter an">
              <span className="flex-none size-[34px] p-[7px] rounded-[50%] [background:#0c0a24] [color:var(--sc)] [box-shadow:0_0_0_1.5px_var(--sc),_0_0_14px_-4px_var(--sc)] max-[760px]:size-[24px] max-[760px]:p-[4px]" style={{ ['--sc' as string]: SIGN_COLOR[dealerP.sign] }}>
                <SignIcon sign={dealerP.sign} />
              </span>
              <span className="grid gap-[5px] min-w-[0]">
                <small className="[font:800_12px/1_var(--font-sans)] [letter-spacing:0.2em] uppercase [color:rgba(246,220,152,0.85)]">Geber</small>
                <b className="truncate [color:#fff6de] [font:800_20px/1.1_var(--font-display)] max-[760px]:text-[15px]">{dealerP.id === myId ? 'Du' : dealerP.name}</b>
              </span>
            </span>
          )}
          <button className={`col-start-3 grid justify-items-center content-center gap-[5px] p-[8px_10px] rounded-[12px] pointer-events-auto [font:800_11px/1_var(--font-sans)] [letter-spacing:0.1em] uppercase max-[760px]:p-[4px_8px] ${BRASS_BTN}`} onClick={() => setRules(true)}>
            <span className="text-[18px] leading-none" aria-hidden>✦</span>
            Regeln
          </button>
        </div>
        <p className="m-[8px_0_6px] text-center [font:700_11px/1_var(--font-sans)] [letter-spacing:0.14em] uppercase [color:rgba(191,_210,_255,_0.7)] max-[760px]:hidden">
          {v.phase === 'bid' || v.phase === 'trump' ? `Ansagen · ${bidSum} von ${v.round}` : `Stich ${Math.min(v.trickNo + (v.trick.length ? 1 : 0), v.round)} / ${v.round}`}
        </p>
        <div className="or-score__bar h-[3px] m-[0_6px_10px] rounded-[99px] [background:rgba(191,_210,_255,_0.14)] overflow-hidden max-[760px]:hidden" aria-hidden>
          <motion.span animate={{ scaleX: v.round ? (v.phase === 'play' ? v.trickNo / v.round : allBid ? 1 : 0) : 0 }} transition={SPRING} />
        </div>
        <div className="or-score__head grid [grid-template-columns:minmax(0,_1fr)_minmax(96px,_auto)_50px] items-center gap-[4px] p-[0_8px_6px] [font:600_11px/1_var(--font-sans)] [color:rgba(191,_210,_255,_0.6)] max-[760px]:hidden" aria-hidden>
          <span>Spieler</span>
          <span>Stiche / Ansage</span>
          <span>Punkte</span>
        </div>
        <ul className="[list-style:none] m-[0] p-[0] grid gap-[2px] max-[760px]:flex max-[760px]:gap-[4px] max-[760px]:[overflow-x:auto] max-[760px]:[scrollbar-width:none]">
          {v.players.map((p, i) => {
            const hit = p.bid !== null && p.tricks === p.bid;
            const over = p.bid !== null && p.tricks > p.bid;
            return (
              <li key={p.id} className="or-score__row grid [grid-template-columns:minmax(0,_1fr)_minmax(96px,_auto)_50px] items-center gap-[4px] p-[8px] rounded-[10px] [transition:background_0.25s_ease,_box-shadow_0.25s_ease] data-[current]:[background:linear-gradient(90deg,_color-mix(in_srgb,_var(--sc)_26%,_transparent),_transparent)] data-[current]:[box-shadow:inset_3px_0_0_var(--sc)] max-[760px]:[flex:1_0_0] max-[760px]:min-w-[76px] max-[760px]:[grid-template-columns:auto_auto] max-[760px]:[grid-template-areas:'who_who'_'num_pts'] max-[760px]:gap-[2px_6px] max-[760px]:p-[6px]" data-current={(!t.busy && !intro && i === v.current && v.phase !== 'gameOver') || undefined} data-me={p.id === myId || undefined} style={{ ['--sc' as string]: SIGN_COLOR[p.sign] }}>
                <span className="flex items-center gap-[8px] min-w-[0] max-[760px]:[grid-area:who] max-[760px]:gap-[5px]">
                  <span className="or-score__sign [flex:none] grid [place-items:center] w-[26px] h-[26px] p-[4px] rounded-[50%] [background:rgba(6,_10,_28,_0.8)] [box-shadow:0_0_0_1px_var(--sc)] max-[760px]:w-[20px] max-[760px]:h-[20px] max-[760px]:p-[3px]">
                    <SignIcon sign={p.sign} />
                  </span>
                  <span className="or-score__name grid min-w-[0] [font:600_13px/1.2_var(--font-sans)] max-[760px]:text-[11px]">
                    <span className="truncate">{p.id === myId ? 'Du' : p.name}</span>
                    {!intro && i === v.dealer && <em className="or-score__dealer">Geber</em>}
                  </span>
                </span>
                <span className="or-score__stars flex items-center justify-center gap-[6px] min-h-[22px] max-[760px]:[grid-area:num] max-[760px]:justify-start max-[760px]:gap-[4px]" data-state={p.bid === null ? undefined : over ? 'over' : hit ? 'hit' : 'under'} aria-label={p.bid === null ? 'noch keine Ansage' : `${p.tricks} von ${p.bid} Stichen`}>
                  <BidStars bid={p.bid} tricks={p.tricks} asking={v.phase === 'bid' && i === v.current && !t.busy && !intro} />
                </span>
                <span className="text-center [font:600_14px/1_var(--font-sans)] [font-variant-numeric:tabular-nums] font-[800] [color:#f6e7c1] max-[760px]:text-[12px] max-[760px]:text-left">
                  <NumberFlow value={p.score} />
                </span>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* ---- turn panel: status + bid / trump choice ---- */}
      <section className="or-turn absolute left-[50%] [bottom:calc(var(--safe-b)_+_232px)] z-[8] [transform:translateX(-50%)] grid [justify-items:center] gap-[10px] w-[min(560px,_calc(100vw_-_24px))] pointer-events-none max-[760px]:[bottom:calc(var(--safe-b)_+_152px)]" data-mine={canAct || soonMine || undefined}>
        <AnimatePresence initial={false}>
          {canAct && v.phase === 'bid' && (
            <motion.div key="bid" className={`or-ask ![border:1px_solid_#e9c77b] ![background:radial-gradient(130%_130%_at_50%_0%,_#2c2364,_#100c29_72%)]`} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.25 }}>
              <CornerStars />
              <h3 className="or-ask__title">Sag deine Stiche an</h3>
              <p className="or-ask__info m-[0_0_6px] [color:rgba(226,_230,_255,_0.78)] [font:600_13px/1.2_var(--font-sans)]">
                {v.round} Karte{v.round === 1 ? '' : 'n'} · bisher angesagt: {bidSum}
                {v.minBid > 0 && <b> · mindestens {v.minBid}</b>}
              </p>
              <div className="or-bids" data-many={v.round >= 10 || undefined} style={{ ['--h' as string]: Math.max(1, v.round / 2) }}>
              {Array.from({ length: v.round + 1 }, (_, n) => {
                const banned = n < v.minBid;
                return (
                  <motion.button
                    key={n}
                    className="or-bid or-orb"
                    style={{ ['--k' as string]: n - v.round / 2, ['--d' as string]: `${n * 0.04}s` }}
                    disabled={banned}
                    title={banned ? `Es fehlen noch ${v.minBid} Stiche – mindestens ${v.minBid} ansagen` : `${n} Stich${n === 1 ? '' : 'e'}`}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => {
                      play('orClick');
                      act({ type: 'bid', seq: latest.seq, bid: n });
                    }}
                  >
                    <span>{n}</span>
                  </motion.button>
                );
              })}
              </div>
            </motion.div>
          )}
          {canAct && v.phase === 'trump' && (
            <motion.div key="trump" className="or-bids" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.22, ease: EASE_OUT }}>
              {orakel.SUITS.map((s) => (
                <motion.button
                  key={s}
                  className="or-bid or-bid--suit"
                  style={{ ['--tc' as string]: SUIT_COLOR[s] }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    play('orClick');
                    act({ type: 'trump', seq: latest.seq, suit: s });
                  }}
                >
                  <i>
                    <SuitIcon suit={s} />
                  </i>
                  {SUIT_LABEL[s]}
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

      </section>

      {/* ---- what I have to do: always at the same height ---- */}
      {status && !(canAct && v.phase === 'bid') && <p className={`or-turn__status absolute left-[50%] [translate:-50%_0] [bottom:calc(var(--safe-b)_+_308px)] z-[9] w-max max-w-[calc(100vw_-_24px)] max-[760px]:[bottom:calc(var(--safe-b)_+_222px)] ![border:1px_solid_#e9c77b] ![background:radial-gradient(130%_160%_at_50%_0%,_#2c2364,_#100c29_72%)] m-[0] p-[10px_26px_11px] rounded-[16px] [border:1px_solid_rgba(246,_220,_152,_0.55)] [background:var(--glass)] [backdrop-filter:blur(18px)_saturate(1.3)] [font:700_17px/1.2_var(--font-display)] text-center [transition:border-color_0.25s_ease,_box-shadow_0.25s_ease] [border-color:var(--glass-line)] [box-shadow:var(--glass-shadow),_0_0_0_3px_rgba(233,_199,_123,_0.08)] [-webkit-backdrop-filter:blur(18px)_saturate(1.3)] [color:#f6e7c1] [letter-spacing:0.01em] [text-shadow:0_1px_8px_rgba(0,_0,_0,_0.6)] before:[content:'✦'] before:absolute before:top-[50%] before:[translate:0_-50%] before:[color:#e9c77b] before:text-[9px] before:opacity-[0.8] after:[content:'✦'] after:absolute after:top-[50%] after:[translate:0_-50%] after:[color:#e9c77b] after:text-[9px] after:opacity-[0.8] before:left-[10px] after:right-[10px]`}>{status}</p>}

      {/* ---- my hand ---- */}
      {me && (
        <div style={{ ['--n1' as string]: Math.max(1, hand.length + hidden - 1) }} className="or-hand absolute left-[50%] [bottom:calc(var(--safe-b)_+_14px)] z-[8] [transform:translateX(-50%)] flex justify-center w-[min(1100px,_calc(100vw_-_24px))] h-[204px] items-end pointer-events-none max-[760px]:h-[133px]" aria-label="Deine Karten" data-live={(canAct && v.phase === 'play') || undefined}>
          <AnimatePresence initial={false}>
            {Array.from({ length: hidden }, (_, i) => {
              const ok = playable.has(orakel.BLIND_CARD);
              return (
                <motion.button
                  key={`blind-${v.round}-${i}`}
                  className="or-hand__card"
                  data-playable={ok || undefined}
                  disabled={!ok}
                  aria-label="Verdeckte Karte ausspielen"
                  initial={fromDeck(i, hidden)}
                  animate={{ x: 0, scale: 1, rotate: 0, ...(landed.current.has('blind') ? { y: 0 } : flight(fromDeck(i, hidden).y, 0, i).animate) }}
                  onAnimationComplete={() => landed.current.add('blind')}
                  data-orcard="blind"
                  variants={{ gone: PULLED }}
                  exit="gone"
                  transition={landed.current.has('blind') ? { type: 'spring', duration: 0.5, bounce: 0.18 } : flight(0, 0, i).transition}
                  whileHover={ok ? { y: -18 } : undefined}
                  onClick={() => {
                    if (!ok) return;
                    setPendingCard(orakel.BLIND_CARD);
                    act({ type: 'play', seq: latest.seq, card: orakel.BLIND_CARD });
                  }}
                >
                  <OrCardBack />
                </motion.button>
              );
            })}
            {fan.map(({ c, rot, lift }, i) => {
              const ok = playable.has(c.id);
              return (
                <motion.button
                  key={c.id}
                  layout
                  className="or-hand__card group [@media(hover:hover)]:data-[playable]:hover:![z-index:40]"
                  onPointerMove={ok ? lean : undefined}
                  onPointerLeave={straighten}
                  data-playable={ok || undefined}
                  data-dim={(canAct && v.phase === 'play' && !ok) || undefined}
                  disabled={!ok}
                  aria-label={cardLabel(c)}
                  style={{ zIndex: i }}
                  initial={fromDeck(i, fan.length)}
                  animate={{ x: 0, scale: 1, rotate: rot, ...(landed.current.has(`${c.id}`) ? { y: lift } : flight(fromDeck(i, fan.length).y, lift, i).animate) }}
                  onAnimationComplete={() => landed.current.add(`${c.id}`)}
                  data-orcard={c.id}
                  variants={{ gone: PULLED }}
                  exit="gone"
                  transition={landed.current.has(`${c.id}`) ? { type: 'spring', duration: 0.5, bounce: 0.18 } : flight(0, 0, i).transition}
                  whileHover={ok ? { y: lift - 36, rotate: 0, scale: 1.16, transition: { type: 'spring', duration: 0.35, bounce: 0.3 } } : undefined}
                  whileTap={ok ? { scale: 1.08 } : undefined}
                  onClick={() => {
                    if (!ok) return;
                    setPendingCard(c.id);
                    act({ type: 'play', seq: latest.seq, card: c.id });
                  }}
                >
                  <span className="block w-full h-full [transform:perspective(600px)_rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))] [transition:transform_0.12s_ease-out] motion-reduce:![transform:none]">
                    <motion.span className="relative block w-full h-full [transform-style:preserve-3d]" style={{ transformPerspective: 700 }} initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ delay: i * DEAL.gap + DEAL.fly * 0.14, duration: DEAL.fly * 0.62, ease: [0.45, 0, 0.3, 1] }}>
                      <span className="absolute inset-0 [backface-visibility:hidden]">
                        <OrCard card={c} trump={!!v.trump && c.suit === v.trump} />
                      </span>
                      <span className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]" aria-hidden>
                        <OrCardBack />
                      </span>
                    </motion.span>
                  </span>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <AnimatePresence>
        {opening && <OrOpening key="opening" winner={{ name: nameOf(latest.players[first]!.id), sign: latest.players[first]!.sign }} after={(OPENING.from + (latest.players.length - 1) * OPENING.gap + OPENING.fly + OPENING.show) * 1000 + 150} />}
      </AnimatePresence>

      {/* ---- banner ---- */}
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.key}
            className={`or-banner ![border:1px_solid_#e9c77b] ![background:radial-gradient(130%_160%_at_50%_0%,_#2c2364,_#100c29_72%)] ![box-shadow:0_0_0_3px_#0c0a22,_0_0_0_4px_rgba(233,199,123,0.7),_0_18px_40px_-18px_#000]`}
            data-kind={banner.sign ? 'turn' : undefined}
            style={{ ['--bc' as string]: banner.color ?? '#e9c77b' }}
            initial={{ opacity: 0, y: -14, scale: banner.sign ? 0.7 : 0.94, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -8, scale: banner.sign ? 1.06 : 1, transition: { duration: 0.25 } }}
            transition={banner.sign ? { type: 'spring', duration: 0.6, bounce: 0.4 } : { duration: 0.35, ease: EASE_OUT }}
            role="status"
          >
            {banner.sign && (
              <span className="relative grid [place-items:center] w-[68px] h-[68px] p-[15px] rounded-[50%] [color:var(--bc)] [background:radial-gradient(circle,_color-mix(in_srgb,_var(--bc)_28%,_#0c0a24),_#0c0a24_72%)] [box-shadow:0_0_0_2px_var(--bc),_0_0_40px_-2px_var(--bc)] max-[760px]:w-[54px] max-[760px]:h-[54px] max-[760px]:p-[12px]" aria-hidden>
                <span className="absolute [inset:-34px] z-[-1] rounded-[50%] [background:repeating-conic-gradient(from_0deg,_color-mix(in_srgb,_var(--bc)_45%,_transparent)_0_6deg,_transparent_6deg_24deg)] [-webkit-mask:radial-gradient(circle,_#000_30%,_transparent_70%)] [mask:radial-gradient(circle,_#000_30%,_transparent_70%)] [animation:or-spin_12s_linear_infinite] motion-reduce:[animation:none]" />
                <SignIcon sign={banner.sign} />
              </span>
            )}
            <span className="or-banner__text [font:800_26px/1.1_var(--font-display)] [color:var(--bc)] max-[760px]:text-[21px]">{banner.text}</span>
            {banner.sub && <span className="or-banner__sub [font:600_13px/1.2_var(--font-sans)] [color:rgba(226,_232,_255,_0.8)]">{banner.sub}</span>}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- round summary ---- */}
      <AnimatePresence>{t.scored && v.phase !== 'gameOver' && <OrRoundEnd key={t.scored.round} scored={t.scored} players={v.players} myId={myId} />}</AnimatePresence>

      {/* ---- game over ---- */}
      <AnimatePresence>
        {v.phase === 'gameOver' && !t.busy && (
          <motion.div key="over" className="or-over" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className={`or-over__card ${BRASS_FRAME}`} initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', duration: 0.6, bounce: 0.3 }}>
              <span className="grid [place-items:center] w-[64px] h-[64px] rounded-[50%] [color:#9cc8ff] [background:radial-gradient(circle_at_40%_35%,_#23408a,_#0b1230)] [box-shadow:0_0_40px_-6px_rgba(90,_150,_255,_0.8)]" aria-hidden>
                <OrakelOrb />
              </span>
              <h2 className="or-over__title">{v.winners.includes(myId ?? '') ? (v.winners.length > 1 ? 'Geteilter Sieg!' : 'Du gewinnst!') : `${standings[0]?.name} gewinnt`}</h2>
              {/* star-sign circle: the winner a bright sun on top, places 2 and 3 as stars on the ring */}
              <div className="relative w-full h-[158px]" aria-hidden>
                <svg viewBox="0 0 240 158" className="absolute inset-0 size-full">
                  <ellipse cx="120" cy="104" rx="104" ry="40" fill="none" stroke="#b8963e" strokeWidth="1.2" strokeDasharray="3 6" opacity=".7" />
                  <path d="M120 44 36 112M120 44 204 112M36 112h168" stroke="#8aa6ee" strokeWidth=".8" opacity=".45" fill="none" />
                  {[[14, 16], [226, 30], [60, 146], [186, 148], [100, 12], [150, 8]].map(([x, y], k) => <circle key={k} cx={x} cy={y} r="1.3" fill="#dfe7ff" opacity=".7" />)}
                </svg>
                {standings.slice(0, 3).map((p, i) => {
                  const win = i === 0;
                  const at = i === 0 ? ['50%', '34%'] : i === 1 ? ['15%', '72%'] : ['85%', '72%'];
                  const size = win ? 64 : 42;
                  return (
                    <motion.div
                      key={p.id}
                      className="absolute grid justify-items-center gap-[2px] -translate-x-1/2 -translate-y-1/2"
                      style={{ left: at[0], top: at[1] }}
                      initial={{ opacity: 0, scale: 0.3 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.5 + (2 - i) * 0.35, type: 'spring', duration: 0.7, bounce: 0.35 }}
                    >
                      <span
                        className="grid place-items-center rounded-full [color:#0b1230]"
                        style={{ width: size, height: size, padding: win ? 14 : 8, background: win ? 'radial-gradient(circle at 40% 35%,#fff3c4,#e0b84a)' : 'radial-gradient(circle at 40% 35%,#c8d6ff,#6d7fc0)', boxShadow: win ? '0 0 34px 6px rgba(224,184,74,.55)' : '0 0 14px rgba(138,166,238,.45)' }}
                      >
                        <SignIcon sign={p.sign} />
                      </span>
                      <span className="max-w-[92px] truncate text-[11px] font-[800] [color:#fff]">{win ? '♛ ' : `${i + 1}. `}{p.id === myId ? 'Du' : p.name}</span>
                    </motion.div>
                  );
                })}
              </div>
              <ol className="or-over__list [list-style:none] w-full m-[0] p-[0] grid gap-[4px]">
                {standings.map((p, i) => (
                  <motion.li key={p.id} initial={{ opacity: 0, x: -18, scale: 0.94 }} animate={{ opacity: 1, x: 0, scale: 1 }} transition={{ delay: revealAt(i), type: 'spring', duration: 0.6, bounce: 0.35 }} style={{ ['--sc' as string]: SIGN_COLOR[p.sign] }} data-win={v.winners.includes(p.id) || undefined}>
                    <span className="w-[18px] [color:rgba(191,_210,_255,_0.6)]">{i + 1}.</span>
                    <span className="or-score__sign [flex:none] grid [place-items:center] w-[26px] h-[26px] p-[4px] rounded-[50%] [background:rgba(6,_10,_28,_0.8)] [box-shadow:0_0_0_1px_var(--sc)] max-[760px]:w-[20px] max-[760px]:h-[20px] max-[760px]:p-[3px]">
                      <SignIcon sign={p.sign} />
                    </span>
                    <span className="truncate">{p.id === myId ? 'Du' : p.name}</span>
                    {v.winners.includes(p.id) && <CrownIcon size={13} />}
                    <b>{p.score}</b>
                  </motion.li>
                ))}
              </ol>
              <CoinLine className="[color:#dfe7ff]" />
              <div className="flex flex-wrap justify-center items-center gap-[10px]">
                {isHost ? (
                  <button className="or-pill or-pill--go" onClick={onAgain}>
                    Nochmal spielen
                  </button>
                ) : (
                  <p className="orl__hint">Warten auf den Host …</p>
                )}
                <button className="or-ghost min-h-[34px] p-[0_14px] rounded-[10px] [border:1px_solid_rgba(191,_210,_255,_0.22)] [background:var(--glass)] [color:#dfe7ff] [font:600_13px/1_var(--font-sans)] cursor-pointer [backdrop-filter:blur(18px)_saturate(1.3)] [transition:background_0.18s_ease] hover:[background:rgba(30,_44,_96,_0.75)] [border-color:var(--glass-line)] [box-shadow:var(--glass-shadow)] [-webkit-backdrop-filter:blur(18px)_saturate(1.3)]" onClick={onLeave}>
                  Zur Spieleauswahl
                </button>
              </div>
            </motion.div>
            <FbConfetti delay={revealAt(0) + 0.25} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{rules && <OrRules key="rules" onClose={() => setRules(false)} />}</AnimatePresence>
    </div>
  );
}

/** the hovered card leans towards the pointer */
function lean(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const b = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - 0.5) * 26}deg`);
  e.currentTarget.style.setProperty('--rx', `${(0.5 - (e.clientY - b.top) / b.height) * 22}deg`);
}
function straighten(e: React.PointerEvent<HTMLElement>) {
  e.currentTarget.style.removeProperty('--rx');
  e.currentTarget.style.removeProperty('--ry');
}

/** a player's tricks and bid: a star (hollow: none yet, gold, green: met, red: past the bid) and "taken/bid" */
function BidStars({ bid, tricks, asking }: { bid: number | null; tricks: number; asking: boolean }) {
  if (bid === null) return asking ? <span className="or-stars__asking">sagt an …</span> : <span className="[color:rgba(214,_224,_255,_0.35)]">–</span>;
  return (
    <>
      <span className="or-stars flex" aria-hidden>
        <i data-s={tricks > bid ? 'over' : tricks > 0 || bid === 0 ? 'won' : 'open'}>
          <svg viewBox="0 0 24 24">
            <path d="M12 2.5 14.6 9.4 22 12 14.6 14.6 12 21.5 9.4 14.6 2 12 9.4 9.4Z" />
          </svg>
        </i>
      </span>
      <span className="or-stars__count [font:700_12px/1_var(--font-sans)] [font-variant-numeric:tabular-nums] [color:rgba(214,_224,_255,_0.7)] max-[760px]:text-[10.5px]">
        <NumberFlow value={tricks} />/{bid}
      </span>
    </>
  );
}

/** example cards for the rules: one of each suit, an Orakel and a Narr */
const RULE_CARDS = [6, 25, 28, 48, 52, 56].map(orakel.cardById);

function OrRules({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const steps: [string, string, string][] = [
    ['Geben', 'Der Geber teilt aus', 'Runde 1 bringt jedem 1 Karte, Runde 2 zwei, und so weiter. Der Geber wechselt jede Runde reihum. Runde 1 ist blind: niemand sieht seine Karte, bis sie liegt.'],
    ['Trumpf', 'Die oberste Karte entscheidet', 'Sie liegt offen auf dem Stapel und gibt die Trumpffarbe vor. Ein Narr: kein Trumpf. Ein Orakel: der Geber wählt die Farbe.'],
    ['Ansagen', 'Wie viele Stiche holst du?', 'Reihum, der Geber zuletzt. Zusammen müssen die Ansagen mindestens so viele Stiche sein, wie es Karten gibt: der Geber muss auffüllen, mehr ist erlaubt.'],
    ['Spielen', 'Farbe bedienen', 'Wer ausspielt, gibt die Farbe vor. Hast du sie, musst du sie spielen. Orakel und Narr darfst du immer legen.'],
  ];
  return (
    <motion.div className="or-rules" {...RULES_VEIL} onClick={onClose}>
      <motion.div className={`or-rules__card ${BRASS_FRAME}`} {...RULES_CARD} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Spielregeln">
        <button className="sticky top-[0] z-[3] [justify-self:end] grid [place-items:center] w-[36px] h-[36px] m-[-10px_-6px_-36px_0] rounded-[50%] [border:1px_solid_rgba(233,_199,_123,_0.45)] [background:rgba(12,_10,_36,_0.85)] [color:#f2dfae] cursor-pointer [-webkit-backdrop-filter:blur(8px)] [backdrop-filter:blur(8px)] [transition:transform_0.15s_ease,_border-color_0.15s_ease,_box-shadow_0.15s_ease] hover:[border-color:#f2dfae] hover:[box-shadow:0_0_16px_-4px_rgba(233,_199,_123,_0.8)] hover:[transform:rotate(90deg)] active:[transform:scale(0.92)] max-[640px]:w-[32px] max-[640px]:h-[32px] max-[640px]:m-[-6px_-2px_-32px_0]" onClick={onClose} aria-label="Regeln schließen" title="Schließen">
          <XIcon size={16} />
        </button>
        <header className="orr__head grid [justify-items:center] gap-[6px] text-center">
          <span className="grid [place-items:center] w-[52px] h-[52px] rounded-[50%] [color:#9cc8ff] [background:radial-gradient(circle_at_40%_35%,_#23408a,_#0b1230)] [box-shadow:0_0_0_1px_rgba(233,_199,_123,_0.5),_0_0_30px_-4px_rgba(90,_150,_255,_0.7)]" aria-hidden>
            <OrakelOrb />
          </span>
          <h2>So spielst du Orakel</h2>
          <p>Sag voraus, wie viele Stiche du holst – und triff genau.</p>
        </header>

        <section className="orr__sec">
          <h3>Das Deck · 60 Karten</h3>
          <div className="flex justify-center gap-[6px] p-[6px_0_2px] max-[640px]:gap-[4px]">
            {RULE_CARDS.map((c, i) => (
              <motion.span key={c.id} className="orr__mini" initial={{ opacity: 0, y: 10, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: (i - 2.5) * 3 }} transition={{ delay: 0.1 + i * 0.05 }}>
                <OrCard card={c} small />
              </motion.span>
            ))}
          </div>
          <p className="orr__note">
            Wald, Stern, Feuer und Sonne von 1 bis 13. Dazu 4 <b>Orakel</b> – sie holen immer den Stich – und 4 <b>Narren</b>, die nie gewinnen.
          </p>
        </section>

        <section className="orr__sec">
          <h3>Eine Runde</h3>
          <ol className="orr__steps [list-style:none] m-[0] p-[0] grid gap-[10px]">
            {steps.map(([tag, title, text], i) => (
              <li key={tag}>
                <span className="grid [place-items:center] w-[32px] h-[32px] rounded-[50%] [border:1px_solid_rgba(233,_199,_123,_0.6)] [background:rgba(233,_199,_123,_0.1)] [color:#f6dc98] [font:800_16px/1_var(--font-display)]">{i + 1}</span>
                <div>
                  <small>{tag}</small>
                  <b>{title}</b>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="orr__sec">
          <h3>Wer holt den Stich?</h3>
          <ol className="orr__rank [list-style:none] m-[0] p-[0] grid gap-[6px]">
            <li>
              <i>1</i>das erste <b>Orakel</b>
            </li>
            <li>
              <i>2</i>sonst der höchste <b>Trumpf</b>
            </li>
            <li>
              <i>3</i>sonst die höchste Karte der <b>ausgespielten Farbe</b>
            </li>
          </ol>
          <p className="orr__note">Liegen nur Narren, holt der erste Narr den Stich.</p>
        </section>

        <section className="orr__sec">
          <h3>Punkte</h3>
          <div className="orr__score grid [grid-template-columns:1fr_1fr] gap-[10px] max-[760px]:[grid-template-columns:1fr]">
            <div data-good>
              <b>Genau getroffen</b>
              <span>20 + 10 pro Stich</span>
              <small>2 angesagt, 2 geholt → +40</small>
            </div>
            <div>
              <b>Daneben</b>
              <span>−10 pro Stich Abstand</span>
              <small>1 angesagt, 3 geholt → −20</small>
            </div>
          </div>
          <p className="orr__note">Nach der letzten Runde gewinnt, wer die meisten Punkte hat.</p>
        </section>

        <button className="or-pill or-pill--go" onClick={onClose}>
          Verstanden
        </button>
      </motion.div>
    </motion.div>
  );
}
