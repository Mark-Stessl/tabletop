// Stadtgold game screen: full-screen 3D scene + compact HUD (players, turn panel, auction,
// property card, side dock with assets / trading / history / rules), toasts, card overlay,
// game over. Every action carries game.seq; while one is in flight the buttons are disabled.

import { useTableUp } from '../../net/loading';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import { stadtgold, type DiceThrow2, type RoomInfo } from '@tabletop/shared';
import type { SgActionError, SgRoomState } from '../../net/useRoom';
import { sendSgBusy, sendSgDicePose, subscribeSgDicePose, useSgPreroll } from '../../net/sgDiceLink';
import { play } from '../../audio/sound';
import { EASE_OUT, ERROR_TOAST_MS, HostChip, XIcon } from '../common';
import { LeaveButton } from '../Game';
import { LazySgScene } from './LazySgScene';
import { INTRO_S } from '../../scene/stadtgold/SgCamera';
import { ViewPanel, type CameraView } from './ViewPanel';
import { findLegal, type SgCtx } from './ctx';
import { PlayersPanel } from './PlayersPanel';
import { TurnPanel } from './TurnPanel';
import { AuctionStage } from './AuctionPanel';
import { PropertyCard } from './PropertyCard';
import { AssetsPanel } from './AssetsPanel';
import { StreetsRail } from './StreetsRail';
import { TokenIcon } from './TokenIcon';
import { TradeAlert, TradeEditor, TradeList, type TradeDraft } from './Trades';
import { CardOverlay, HistoryList, type DrawnCard } from './Overlays';
import { SgGameOver } from './WinScreen';
import { SettingsForm } from './SettingsForm';
import { HandPanel } from './HandPanel';
import { useBanners, type Banner } from './EventBanner';
import { cardReveal } from '../../scene/stadtgold/cardReveal';
import type { SgSceneProps } from '../../scene/stadtgold/contract';
import { SgRules } from './SgRules';

type SafeArea = NonNullable<SgSceneProps['safeArea']>;
import { TALER, boardOf, clock, money, playerName, setLang, SG_ERROR_TEXT, spaceName, useLang } from './sg';
import { BAR_ICON, BAR_LINE, CornerBar } from '../CornerBar';
import { startTrack } from '../../audio/track';
import musicUrl from '../../audio/stadtgold/music.mp3?url';

/** the waltz is meant to sit softly behind the sounds */
const MUSIC_GAIN = 0.42;

interface Props {
  room: RoomInfo;
  sg: SgRoomState & { game: stadtgold.State };
  sgError: SgActionError | null;
  myId: string | null;
  isHost: boolean;
  hostTab: boolean;
  /** `t` = recorded physical throw of both dice (roll actions only) */
  onAction: (a: stadtgold.Action, t?: DiceThrow2) => void;
  onLeave: () => void;
}

type Dock = 'assets' | 'trade' | 'history' | 'view';

/** a request the host never answered unlocks the buttons again */
const BUSY_TIMEOUT_MS = 8000;
/** if the scene never reports onDiceSettled / animation end, show things anyway (a physical throw can take a while) */
const DICE_FALLBACK_MS = 10_000;
/** the dice in my hand / my throw never turned into a roll: unlock the Roll button again */
const THROW_STUCK_MS = 15_000;
// long enough to outlast a deck waiting for my click (15 s) plus the card itself: the card text must not show before it is pulled
const DEFER_FALLBACK_MS = 25_000;
/** marker in the deferred queue: nothing after it shows while my card waits on its deck */
const CARD_HOLD = () => {};
/** payment notices stay up this long */
/** payments that get a notice (purchases, auctions and building have their own) */
const PAY_LABEL: Partial<Record<stadtgold.PayReason, string>> = {
  go: 'Über Los',
  rent: 'Miete',
  tax: 'Steuer',
  card: 'Karte',
  jailFine: 'Turm-Strafe',
  mortgageInterest: 'Hypothekenzinsen',
  trade: 'Tausch',
  pot: 'Topf',
};

export function SgGame({ room, sg, sgError, myId, isHost, hostTab, onAction, onLeave }: Props) {
  const { game, seats, events } = sg;
  const lang = useLang();
  const board = useMemo(() => boardOf(game), [game]);
  const me = game.players.find((p) => p.id === myId) ?? null;

  const [selected, setSelected] = useState<number | null>(null);
  const [dock, setDock] = useState<Dock | null>(null);
  const { ref: dockEl } = useGlidingHeight(dock);
  // camera: the view, a nonce (pick the same view again = fly there again) and, for 'player', whose figure
  const [cam, setCam] = useState<{ view: CameraView; n: number; player: string | null }>({ view: 'follow', n: 0, player: null });
  const pickView = useCallback((view: CameraView, player: string | null = null) => setCam((c) => ({ view, n: c.n + 1, player })), []);
  // T / "Von oben" toggles back to the view from before
  const beforeTop = useRef<{ view: CameraView; player: string | null }>({ view: 'follow', player: null });
  useEffect(() => {
    if (cam.view !== 'topDown') beforeTop.current = { view: cam.view, player: cam.player };
  }, [cam]);
  const toggleTop = useCallback(
    () => setCam((c) => (c.view === 'topDown' ? { ...beforeTop.current, n: c.n + 1 } : { view: 'topDown', n: c.n + 1, player: c.player })),
    [],
  );
  const toggleFree = useCallback(() => setCam((c) => ({ view: c.view === 'free' ? 'follow' : 'free', n: c.n + 1, player: null })), []);
  const [rules, setRules] = useState(false);
  // a fresh match opens with a flight over the city (SgCamera, INTRO_S, as long as its music); nobody throws meanwhile
  const [introOn, setIntroOn] = useState(
    () =>
      (game.phase === 'orderRoll' || game.phase === 'awaitRoll') &&
      !game.dice &&
      game.players.every((p) => p.position === 0) &&
      !Object.keys(game.startRolls ?? {}).length,
  );
  // a loading screen covers the scene until it has loaded and drawn its first frames; the flight starts then
  const [ready, setReady] = useState(false);
  const onSceneReady = useCallback(() => setReady(true), []);
  useTableUp(ready);
  const introNonce = ready && introOn ? 1 : 0;
  useEffect(() => {
    if (introNonce) play('sgIntro');
  }, [introNonce]);
  useEffect(() => {
    if (!introOn || !ready) return;
    const end = setTimeout(() => setIntroOn(false), INTRO_S * 1000);
    const skip = () => setTimeout(() => setIntroOn(false), 600);
    window.addEventListener('pointerdown', skip, { once: true });
    window.addEventListener('keydown', skip, { once: true });
    return () => {
      clearTimeout(end);
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
    };
  }, [introOn, ready]);
  // soft waltz under the game once the flight is over (the intro has its own music)
  useEffect(() => {
    if (!ready || introOn) return;
    return startTrack(musicUrl, MUSIC_GAIN);
  }, [ready, introOn]);
  const [assetsFor, setAssetsFor] = useState<string>(myId ?? game.players[0]!.id);
  const [editor, setEditor] = useState<{ initial: TradeDraft | null } | null>(null);
  const [sentSeq, setSentSeq] = useState(-1);
  const [shownDice, setShownDice] = useState<{ dice: [number, number]; player: string } | null>(null);
  const [rolling, setRolling] = useState(false);
  const [card, setCard] = useState<DrawnCard | null>(null);
  const pendingCard = useRef<DrawnCard | null>(null);
  /** >0 while my drawn card has not been opened yet: the deferred queue stops at CARD_HOLD (counts idle retries) */
  const cardHold = useRef(0);
  const myIdRef = useRef(myId);
  myIdRef.current = myId;
  const flushRef = useRef<(force?: boolean) => void>(() => {});
  useEffect(
    () =>
      cardReveal.subscribe((deck, cardId) => {
        const p = pendingCard.current;
        if (!p || p.deck !== deck || p.cardId !== cardId) return;
        pendingCard.current = null;
        setCard(p);
        // my card is open: what it caused may follow now
        if (p.player === myIdRef.current) (cardHold.current = 0), timers.current.push(setTimeout(() => flushRef.current(), 50));
      }),
    [],
  );
  useEffect(() => {
    cardReveal.open = !!card;
    return () => void (cardReveal.open = false);
  }, [card]);
  const [overHidden, setOverHidden] = useState(false);
  /** "Deine Hand" inventory; while it is open my dice stay locked */
  const [hand, setHand] = useState(false);
  /** whose hand is shown (null = mine) */
  const [handWho, setHandWho] = useState<string | null>(null);
  // the free-camera guide: appears by itself every time the free camera is switched on; the X (or "?") hides it for this flight
  const [freeHint, setFreeHint] = useState(true);
  const hideFreeHint = (hide: boolean) => setFreeHint(!hide);
  const freeOn = cam.view === 'free';
  useEffect(() => {
    if (freeOn) setFreeHint(true);
  }, [freeOn]);
  /** turn / doubles announcement; the dice stay locked until it has gone */
  const [announce, setAnnounce] = useState<{ kind: 'mine' | 'other' | 'doubles'; player: string; key: number } | null>(null);
  const gameRef = useRef(game);
  gameRef.current = game;

  const busy = sentSeq === game.seq && game.phase !== 'gameOver';
  const legal = useMemo(() => (myId && !busy ? stadtgold.legalActions(game, myId) : []), [game, myId, busy]);

  // ---- physical dice ----
  /** the dice are in my hand or flying from my throw, before the host's roll arrived */
  const [throwing, setThrowing] = useState(false);
  /** bumped to make the dice throw themselves (Roll button) */
  const [autoThrow, setAutoThrow] = useState(0);
  const preroll = useSgPreroll();
  const myRollDue = !!myId && game.current === myId && (game.phase === 'orderRoll' || game.phase === 'awaitRoll' || game.phase === 'jailDecision');
  const [animatingNow, setAnimatingNow] = useState(false);
  // central dice lock: my turn by the rules, no request in flight, no announcement, every animation
  // (walk, card, money) finished, no card being read and my hand closed. The host still validates
  // every roll (player, phase, seq), so this only keeps the local controls honest.
  const banners = useBanners();
  // back from another tab: old banners that piled up are stale news, drop them (the scene catches up too)
  const clearBanners = banners.clear;
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt = performance.now();
      else if (hiddenAt && performance.now() - hiddenAt > 1500) clearBanners();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [clearBanners]);
  const canRoll = myRollDue && ready && !introOn && !cardReveal.waiting && !busy && !throwing && !announce && !animatingNow && !card && !hand && !banners.busy && !!findLegal(legal, 'roll');

  // ---- sending ----
  const act = useCallback(
    (draft: stadtgold.ActionDraft) => {
      if (busy) return;
      setSentSeq(game.seq);
      onAction({ ...draft, seq: game.seq } as stadtgold.Action);
    },
    [busy, game.seq, onAction],
  );
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => setSentSeq(-1), BUSY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [busy]);

  // "Nochmal spielen": a fresh game starts over at a low seq
  useEffect(() => {
    setSentSeq(-1);
    setShownDice(null);
    setSelected(null);
  }, [game.startedAt]);

  // an error from before this screen mounted is old news
  const seenError = useRef(sgError?.id ?? 0);
  useEffect(() => {
    if (!sgError || sgError.id === seenError.current) return;
    seenError.current = sgError.id;
    setSentSeq(-1);
    setThrowing(false);
    toast.error(SG_ERROR_TEXT[sgError.code] ?? sgError.message, { id: 'sg-error', duration: ERROR_TOAST_MS });
  }, [sgError]);

  const inspect = useCallback((space: number) => setSelected(space), []);
  const auctioning = game.phase === 'auction' ? game.auction?.space : undefined;
  useEffect(() => {
    if (auctioning === undefined) return;
    setHand(false);
    setSelected(null);
  }, [auctioning]);

  const ctx: SgCtx = { game, seats, board, lang, myId, me, legal, busy, act, inspect };
  // the money shown changes only once the scene is done (the figure has arrived, the coins have flown):
  // the cash from before the latest events is held until then
  // (worked out while rendering: an effect would let the new sum flash up for a frame first)
  const cashOf = (g: typeof game) => Object.fromEntries(g.players.map((p) => [p.id, p.cash]));
  const [purse, setPurse] = useState(() => ({ game, cash: cashOf(game), held: null as Record<string, number> | null, gen: 0 }));
  if (purse.game !== game) {
    const moved = events.length > 0 && game.players.some((p) => p.id in purse.cash && purse.cash[p.id] !== p.cash);
    setPurse({ game, cash: cashOf(game), held: moved ? (purse.held ?? purse.cash) : purse.held, gen: purse.gen + (moved ? 1 : 0) });
  }
  const heldCash = purse.held;
  const shownPlayers = heldCash ? game.players.map((p) => (p.id in heldCash ? { ...p, cash: heldCash[p.id]! } : p)) : null;
  const shownCtx: SgCtx = shownPlayers ? { ...ctx, game: { ...game, players: shownPlayers }, me: shownPlayers.find((p) => p.id === myId) ?? null } : ctx;

  // ---- deferring messages until the scene's animations are done ----
  const animatingRef = useRef(false);
  const [animating, setAnimating] = useState(false);
  const queue = useRef<(() => void)[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // the batch of events the deferred notices belong to, and the last batch the scene has fully shown:
  // notices wait for their figure to arrive, never just for a pause in the animations
  // (what was already there when the game screen opened counts as shown: the scene does not replay it)
  const wantSeq = useRef(sg.eventsSeq);
  const shownSeq = useRef(sg.eventsSeq);
  const flush = useCallback((force = false, upto?: () => void) => {
    if (animatingRef.current && !force) return;
    if (!force && shownSeq.current < wantSeq.current && !cardReveal.waiting) return;
    // everything up to my own waiting card shows now; what the card caused waits until I have drawn it
    const end = upto ? queue.current.indexOf(upto) + 1 : queue.current.length;
    const q = queue.current.slice(0, end);
    const rest = queue.current.slice(end);
    // safety: if the card never shows (the scene skipped ahead), let go after a few idle retries
    if (cardHold.current > 0 && !cardReveal.waiting && !animatingRef.current) cardHold.current++;
    if (cardHold.current > 10) cardHold.current = 0;
    const stop = cardHold.current > 0 ? q.indexOf(CARD_HOLD) : -1;
    const run = stop >= 0 ? q.slice(0, stop) : q.filter((f) => f !== CARD_HOLD);
    queue.current = stop >= 0 ? [...q.slice(stop), ...rest] : rest;
    if (stop >= 0) timers.current.push(setTimeout(() => flush(force, upto), 800));
    run.forEach((f) => f());
  }, []);
  flushRef.current = flush;
  const defer = useCallback(
    (f: () => void) => {
      queue.current.push(f);
      // the scene marks itself animating right after it receives the events: give it a moment
      timers.current.push(setTimeout(() => flush(), 180));
      timers.current.push(setTimeout(() => queue.current.includes(f) && flush(true, f), DEFER_FALLBACK_MS));
    },
    [flush],
  );
  /** Start salaries waiting for their figure to cross Start */
  const goWaiting = useRef<{ player: string; show: () => void }[]>([]);
  const onPassGo = useCallback((player: string) => {
    goWaiting.current.find((g) => g.player === player)?.show();
  }, []);
  const onEventsShown = useCallback(
    (seq: number) => {
      shownSeq.current = Math.max(shownSeq.current, seq);
      timers.current.push(setTimeout(() => flush(), 0));
    },
    [flush],
  );
  const onAnimatingChange = useCallback(
    (a: boolean) => {
      animatingRef.current = a;
      setAnimating(a);
      setAnimatingNow(a);
      if (!a) flush();
    },
    [flush],
  );

  /** notices held back until the drawn card is closed */
  const afterCard = useRef<(() => void)[]>([]);
  useEffect(() => {
    if (card) return;
    const q = afterCard.current;
    afterCard.current = [];
    q.forEach((f) => f());
  }, [card]);

  // the announcement shows ~2 s (shorter for someone else's turn), then the dice unlock
  useEffect(() => {
    if (!announce) return;
    const t = setTimeout(() => setAnnounce(null), announce.kind === 'other' ? 2000 : 2600);
    return () => clearTimeout(t);
  }, [announce]);

  // ---- dice ----
  const pendingDice = useRef<{ dice: [number, number]; player: string } | null>(null);
  const diceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const revealDice = useCallback((d?: [number, number]) => {
    clearTimeout(diceTimer.current);
    const p = pendingDice.current;
    pendingDice.current = null;
    if (p) setShownDice({ dice: d ?? p.dice, player: p.player });
    setRolling(false);
  }, []);

  // ---- big moments as banners ----
  const who = (id: string): Pick<Banner, 'color' | 'token'> => {
    const seat = seats.find((x) => x.id === id);
    return { color: game.players.find((p) => p.id === id)?.color ?? '#e0ae3a', token: seat?.token ?? null };
  };

  // ---- react to what just happened ----
  useEffect(() => {
    const gen = purse.gen;
    if (!gen) return;
    // the new sums show only once the scene has played this whole batch: a card of mine has been
    // drawn and the figure it sends somewhere has arrived (a mere pause in between is not enough)
    const seq = sg.eventsSeq;
    const latest = performance.now() + 60_000;
    const release = () => {
      // (a card waiting for my click is not "done": its money must not show yet)
      if ((shownSeq.current >= seq && !animatingRef.current && !cardReveal.waiting) || performance.now() > latest) setPurse((p) => (p.gen === gen ? { ...p, held: null } : p));
      else timers.current.push(setTimeout(release, 200));
    };
    timers.current.push(setTimeout(release, 200));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purse.gen]);
  useEffect(() => {
    if (!events.length) return;
    wantSeq.current = Math.max(wantSeq.current, sg.eventsSeq);
    const name = (id: string) => (id === myId ? 'Du' : playerName(game, seats, id));
    const sp = (i: number) => spaceName(board, i, lang);
    let landed: number | null = null;
    for (const ev of events) {
      switch (ev.type) {
        case 'turnStarted': {
          const player = ev.player;
          defer(() => {
            if (player === myId) play('yourTurn');
            setAnnounce({ kind: player === myId ? 'mine' : 'other', player, key: Date.now() });
          });
          break;
        }
        case 'diceRolled':
          if (ev.forRent) break;
          if (ev.player === myId) setThrowing(false);
          if (!ev.forStart && ev.dice[0] === ev.dice[1]) {
            const player = ev.player;
            // once everything this roll caused is done: still the same player's roll → doubles, again
            defer(() => {
              const g = gameRef.current;
              if (g.current === player && g.phase === 'awaitRoll') {
                if (player === myId) play('cheer');
                setAnnounce({ kind: 'doubles', player, key: Date.now() });
              }
            });
          }
          pendingDice.current = { dice: ev.dice, player: ev.player };
          setRolling(true);
          clearTimeout(diceTimer.current);
          diceTimer.current = setTimeout(() => revealDice(), DICE_FALLBACK_MS);
          break;
        case 'cardDrawn':
        {
          // opened by the 3D card when it reaches the camera (cardReveal); after the animations at the latest
          const drawn = { key: Date.now() + Math.random(), player: ev.player, deck: ev.deck, cardId: ev.cardId };
          pendingCard.current = drawn;
          // someone else's card opens only when the 3D card has been pulled and flies over (cardReveal),
          // never earlier; mine waits behind my click, with a late fallback
          if (ev.player === myId) {
            cardHold.current = 1;
            queue.current.push(CARD_HOLD);
            defer(() => {
              if (pendingCard.current !== drawn) return;
              pendingCard.current = null;
              setCard(drawn);
            });
          }
        }
          break;
        case 'moved':
          landed = ev.to;
          break;
        case 'rentWaived': {
          // house rule: no rent while the owner sits in the Tower – say so, or it looks like a bug
          const b: Banner = {
            kind: 'jail',
            title: 'Keine Miete',
            line: `${ev.owner === myId ? 'Du sitzt' : `${playerName(game, seats, ev.owner)} sitzt`} im Turm · ${sp(ev.space)} ist frei`,
            ...who(ev.owner),
          };
          defer(() => banners.push(b));
          break;
        }
        case 'paid': {
          if (ev.reason === 'card' && events.some((e) => e.type === 'snack') && !events.some((e) => e.type === 'cardDrawn')) break;
          const label = PAY_LABEL[ev.reason];
          if (!label || ev.amount <= 0) break;
          // taxes, rent, the Start salary and the Tower fine get a banner
          if ((ev.reason === 'tax' || ev.reason === 'jailFine') && ev.from !== 'bank' && ev.from !== 'pot') {
            const b: Banner = {
              kind: ev.reason === 'tax' ? 'tax' : 'jailFine',
              title: ev.reason === 'tax' ? 'Steuern' : 'Turm-Strafe',
              line: ev.reason === 'tax' ? `${name(ev.from)} ${ev.from === myId ? 'zahlst' : 'zahlt'} ${landed !== null ? sp(landed) : 'Steuer'}` : `${name(ev.from)} ${ev.from === myId ? 'kaufst dich' : 'kauft sich'} frei`,
              amount: ev.amount,
              dir: 'out',
              ...who(ev.from),
            };
            defer(() => banners.push(b));
            break;
          }
          if (ev.reason === 'rent' && ev.from !== 'bank' && ev.from !== 'pot' && ev.to !== 'bank' && ev.to !== 'pot') {
            const b: Banner = {
              kind: 'rent',
              title: 'Miete',
              line: `${name(ev.from)} → ${ev.to === myId ? 'dich' : playerName(game, seats, ev.to)}${landed !== null ? ` · ${sp(landed)}` : ''}`,
              amount: ev.amount,
              dir: ev.to === myId ? 'in' : 'out',
              ...who(ev.to === myId ? ev.to : ev.from),
            };
            defer(() => banners.push(b));
            break;
          }
          if (ev.reason === 'go' && ev.to !== 'bank' && ev.to !== 'pot') {
            const b: Banner = { kind: 'go', title: 'Über Start', line: `${name(ev.to)} ${ev.to === myId ? 'kassierst' : 'kassiert'} das Gehalt`, amount: ev.amount, dir: 'in', ...who(ev.to) };
            // announced the moment the figure steps onto Start (onPassGo), also when a card sends it
            // there; a fallback in case the walk is never shown
            {
              const show = () => {
                const i = goWaiting.current.indexOf(entry);
                if (i < 0) return;
                goWaiting.current.splice(i, 1);
                banners.push(b);
                play('sgStart');
              };
              const entry = { player: ev.to, show };
              goWaiting.current.push(entry);
              timers.current.push(setTimeout(show, 60_000));
            }
            break;
          }
          // everything else (cards, interest, trades, the pot): a banner too, from my side where I'm involved
          const party = (id: string) => (id === 'bank' ? 'Bank' : id === 'pot' ? 'Topf' : id === myId ? 'dich' : playerName(game, seats, id));
          const payer = ev.from === 'bank' ? 'Die Bank' : ev.from === 'pot' ? 'Der Topf' : name(ev.from);
          const holder = ev.from !== 'bank' && ev.from !== 'pot' ? ev.from : ev.to;
          const face = ev.to === myId ? ev.to : ev.from === myId ? ev.from : holder;
          const b: Banner = {
            kind: ev.reason === 'card' ? 'card' : 'pay',
            title: ev.reason === 'card' ? 'Karte' : label,
            line: `${payer} → ${party(ev.to)}`,
            amount: ev.amount,
            dir: ev.to === myId ? 'in' : ev.from === myId ? 'out' : ev.from === 'bank' || ev.from === 'pot' ? 'in' : 'out',
            ...who(face),
          };
          const show = () => banners.push(b);
          defer(() => (ev.reason === 'card' ? afterCard.current.push(show) : show()));
          break;
        }
        case 'bought': {
          const b: Banner = { kind: 'bought', title: 'Gekauft', line: `${name(ev.player)} · ${sp(ev.space)}`, amount: ev.price, dir: 'out', ...who(ev.player) };
          defer(() => {
            banners.push(b);
          });
          break;
        }
        case 'startRollTie':
          defer(() => toast('Gleichstand!', { description: `${ev.players.map(name).join(' und ')} würfeln nochmal (${ev.total} Augen)` }));
          break;
        case 'startDecided': {
          const b: Banner = {
            kind: 'go',
            title: ev.player === myId ? 'Du fängst an!' : `${playerName(game, seats, ev.player)} fängt an`,
            line: `Höchster Wurf: ${ev.rolls[ev.player]} Augen`,
            ...who(ev.player),
          };
          defer(() => {
            banners.push(b);
            play('cheer');
          });
          break;
        }
        case 'sentToJail': {
          const b: Banner = { kind: 'jail', title: 'Ab in den Turm', line: `${name(ev.player)} ${ev.player === myId ? 'musst' : 'muss'} einsitzen${ev.reason === 'tripleDoubles' ? ' · drei Pasche' : ''}`, ...who(ev.player) };
          defer(() => banners.push(b));
          break;
        }
        case 'snack': {
          const snack = stadtgold.snackById(ev.snack);
          if (!snack) break;
          const mine = ev.player === myId;
          const gain = snack.kind === 'gain' || snack.kind === 'fromAll';
          const others = game.players.filter((p) => p.id !== ev.player && !p.eliminated).length;
          const b: Banner = {
            kind: 'snack',
            title: 'Würstelstand',
            line: `${mine ? 'Du' : playerName(game, seats, ev.player)}: ${snack.text}`,
            amount: snack.kind === 'fromAll' || snack.kind === 'toAll' ? snack.amount * others : snack.amount,
            dir: gain ? 'in' : 'out',
            ...who(ev.player),
          };
          defer(() => {
            banners.push(b);
            play('sgRest');
          });
          break;
        }
        case 'potCollected':
          defer(() => toast.success(`${name(ev.player)} ${ev.player === myId ? 'räumst' : 'räumt'} den Topf ab`, { description: money(ev.amount) }));
          break;
        case 'bankrupt': {
          const b: Banner = { kind: 'bankrupt', title: 'Bankrott', line: `${name(ev.player)} ${ev.player === myId ? 'bist' : 'ist'} pleite`, ...who(ev.player) };
          defer(() => {
            banners.push(b);
            play('sgBankrupt');
          });
          break;
        }
        case 'tradeProposed':
        case 'tradeCountered':
          // the gold offer card (TradeAlert) shows it
          if (ev.trade.to === myId) play('sgOffer');
          break;
        case 'tradeAccepted':
          play('sgDeal');
          if (ev.trade.from === myId) toast.success(`${playerName(game, seats, ev.trade.to)} nimmt dein Angebot an`);
          break;
        case 'tradeDeclined':
          if (ev.trade.from === myId) toast(`${playerName(game, seats, ev.trade.to)} lehnt dein Angebot ab`);
          break;
        case 'gameOver':
          defer(() => play('gameOver'));
          break;
      }
    }
    // only for a new snapshot's events
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);

  useEffect(() => {
    const t = timers.current;
    return () => {
      t.forEach(clearTimeout);
      clearTimeout(diceTimer.current);
    };
  }, []);

  useEffect(() => {
    if (game.phase !== 'gameOver') setOverHidden(false);
  }, [game.phase]);

  // ---- timers ----
  const limitMs = game.settings.house.timeLimitMinutes * 60_000;
  const needClock = game.turnDeadline !== null || limitMs > 0;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!needClock || game.phase === 'gameOver') return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [needClock, game.phase]);
  const turnLeft = game.turnDeadline !== null && game.phase !== 'gameOver' ? Math.max(0, game.turnDeadline - now) : null;
  const limitLeft = limitMs > 0 && game.phase !== 'gameOver' ? Math.max(0, game.startedAt + limitMs - now) : null;

  // ---- keyboard ----
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // H: open / close my hand
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if ((e.key === 'h' || e.key === 'H') && !typing && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && me) {
        play('click');
        setHandWho(null), setHand((o) => !o);
        return;
      }
      // C: free camera on / off (back to the figure)
      if ((e.key === 'c' || e.key === 'C') && !typing && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
        play('click');
        toggleFree();
        return;
      }
      // F / O: follow the figure / overview (F flies down in the free camera, so it only counts outside it)
      if ((e.key === 'f' || e.key === 'F' || e.key === 'o' || e.key === 'O') && !typing && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && cam.view !== 'free') {
        play('click');
        pickView(e.key === 'f' || e.key === 'F' ? 'follow' : 'overview');
        return;
      }
      // T: view from straight above on / off (back to the view from before)
      if ((e.key === 't' || e.key === 'T') && !typing && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
        play('click');
        toggleTop();
        return;
      }
      if (e.key !== 'Escape') return;
      if (rules) setRules(false);
      else if (hand) setHand(false);
      else if (editor) setEditor(null);
      else if (card) setCard(null);
      else if (selected !== null) setSelected(null);
      else if (dock) setDock(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hand, editor, card, selected, dock, me, rules, toggleFree, toggleTop, pickView, cam.view]);

  // the turn moved on (timeout, game over) while a throw was under way: unlock
  useEffect(() => {
    if (!myRollDue) setThrowing(false);
  }, [myRollDue]);
  useEffect(() => {
    if (!throwing) return;
    const t = setTimeout(() => setThrowing(false), THROW_STUCK_MS);
    return () => clearTimeout(t);
  }, [throwing]);

  /** Roll button: the dice pick themselves up and are thrown with a natural gesture */
  const roll = useCallback(() => {
    if (!canRoll) return;
    play('click');
    setAutoThrow((n) => n + 1);
  }, [canRoll]);
  const onThrowStart = useCallback(() => setThrowing(true), []);
  /** the scene recorded my throw (steered to the host's pre-rolled values): send it with the roll */
  const onThrow = useCallback(
    (t: DiceThrow2 | null) => {
      setSentSeq(game.seq);
      onAction({ type: 'roll', seq: game.seq }, t ?? undefined);
    },
    [game.seq, onAction],
  );

  // my turn is over but for "end turn": while I click or type around (not just the camera) it stays mine
  const mayLinger = game.phase === 'awaitEndTurn' && game.current === myId;
  useEffect(() => {
    if (!mayLinger) return;
    let last = 0;
    const touch = (e: Event) => {
      if (e.target instanceof HTMLCanvasElement) return;
      const now = Date.now();
      if (now - last < 4000) return;
      last = now;
      sendSgBusy();
    };
    const kinds = ['pointerdown', 'keydown', 'wheel', 'input'] as const;
    kinds.forEach((k) => window.addEventListener(k, touch, { capture: true, passive: true }));
    return () => kinds.forEach((k) => window.removeEventListener(k, touch, { capture: true }));
  }, [mayLinger]);

  const incoming = game.trades.filter((t) => t.to === myId).length;
  // "Kamera auf …": everyone still in the game
  const viewPlayers = game.players
    .filter((p) => !p.eliminated)
    .map((p) => ({ id: p.id, name: playerName(game, seats, p.id), color: p.color, token: seats.find((x) => x.id === p.id)?.token ?? null }));
  // every player strip entry opens "Deine Hand", on that player
  const openAssets = (id: string) => {
    if (me) {
      play('click');
      setSelected(null);
      setHandWho(id);
      setHand(true);
      return;
    }
    setAssetsFor(id);
    setDock('assets');
  };
  const [laterTrades, setLaterTrades] = useState<number[]>([]);
  const offers = game.trades.filter((t) => t.to === myId && !laterTrades.includes(t.id));
  const toggleDock = (d: Dock) => setDock((cur) => (cur === d ? null : d));

  // the turn panel's height as --sg-bottom-h: on a phone it spans the width, so the hand button,
  // the street list tab and the banners stack above it instead of on it
  const rootRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bottomRef.current;
    const root = rootRef.current;
    if (!el || !root || typeof ResizeObserver === 'undefined') return;
    // and the player strip's as --sg-top-h: on a phone it spans the top, the buttons go below it
    const top = root.querySelector<HTMLElement>('.sg-players');
    const ro = new ResizeObserver(() => {
      root.style.setProperty('--sg-bottom-h', `${Math.round(el.getBoundingClientRect().height)}px`);
      if (top) root.style.setProperty('--sg-top-h', `${Math.round(top.getBoundingClientRect().bottom)}px`);
    });
    ro.observe(el);
    if (top) ro.observe(top);
    return () => ro.disconnect();
  }, []);

  // the part of the screen no HUD panel covers: the top-down view (and my card's glide to it) fits
  // the whole board in there. Each panel cuts the free rectangle from the side that keeps it most square.
  const [safeArea, setSafeArea] = useState<SafeArea | undefined>(undefined);
  const measureSafe = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const R = root.getBoundingClientRect();
    if (R.width < 1 || R.height < 1) return;
    const f = { l: R.left, t: R.top, r: R.right, b: R.bottom };
    const boxes = Array.from(root.querySelectorAll<HTMLElement>(SAFE_PANELS), (e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .sort((a, b) => b.width * b.height - a.width * a.height);
    const M = 12;
    for (const x of boxes) {
      const l = x.left - M;
      const t = x.top - M;
      const r = x.right + M;
      const b = x.bottom + M;
      if (r <= f.l || l >= f.r || b <= f.t || t >= f.b) continue;
      let best: typeof f | null = null;
      let score = -Infinity;
      for (const o of [{ ...f, l: r }, { ...f, r: l }, { ...f, t: b }, { ...f, b: t }]) {
        const w = o.r - o.l;
        const h = o.b - o.t;
        if (w <= 0 || h <= 0) continue;
        const s = Math.min(w, h) * 1e5 + w * h;
        if (s > score) (score = s), (best = o);
      }
      if (best) Object.assign(f, best);
    }
    const next = { top: f.t - R.top, right: R.right - f.r, bottom: R.bottom - f.b, left: f.l - R.left };
    setSafeArea((p) =>
      p && Math.abs(p.top - next.top) < 4 && Math.abs(p.right - next.right) < 4 && Math.abs(p.bottom - next.bottom) < 4 && Math.abs(p.left - next.left) < 4 ? p : next,
    );
  }, []);
  useEffect(() => {
    measureSafe();
    // panels open and close with short animations, the street list folds in and out: a light re-check
    const t = setInterval(measureSafe, 700);
    window.addEventListener('resize', measureSafe);
    return () => {
      clearInterval(t);
      window.removeEventListener('resize', measureSafe);
    };
  }, [measureSafe]);
  useEffect(() => {
    const t = setTimeout(measureSafe, 320);
    return () => clearTimeout(t);
  }, [measureSafe, dock, freeHint, cam.view, hand, game.phase]);

  return (
    <div ref={rootRef} className="game sg-game [&_.sg-kbd]:![opacity:1] [&_.sg-kbd]:![border:0] [&_.sg-kbd]:![height:22px] [&_.sg-kbd]:![min-width:22px] [&_.sg-kbd]:![padding:0_8px] [&_.sg-kbd]:![font:700_12px/22px_var(--font-sans)] [&_.sg-kbd]:![text-align:center] [&_.sg-kbd]:![border-radius:7px] [&_.sg-kbd]:![background:#13203a] [&_.sg-kbd]:![color:#fff8ec] [&_.sg-kbd]:![box-shadow:0_0_0_1px_rgba(247,_217,_138,_0.55),_0_2px_0_rgba(0,_0,_0,_0.4)]" data-my-turn={(game.current === myId && game.phase !== 'gameOver') || undefined}>
      <div className="game__scene">
        <LazySgScene
          game={game}
          heldCash={heldCash}
          seats={seats}
          events={events}
          eventsSeq={sg.eventsSeq}
          myId={myId}
          lang={lang}
          animationSpeed={game.settings.animationSpeed}
          selectedSpace={selected}
          onSpaceClick={inspect}
          onDiceSettled={revealDice}
          onAnimatingChange={onAnimatingChange}
          onEventsShown={onEventsShown}
          onPassGo={onPassGo}
          canRoll={canRoll}
          preroll={myRollDue ? (preroll?.dice ?? null) : null}
          autoThrow={autoThrow}
          onThrowStart={onThrowStart}
          onThrow={myId ? onThrow : undefined}
          onDicePose={sendSgDicePose}
          subscribeDicePose={subscribeSgDicePose}
          cameraView={cam.view}
          cameraNonce={cam.n}
          cameraPlayer={cam.player}
          safeArea={safeArea}
          introNonce={introNonce}
          onReady={onSceneReady}
          cinematic={false}
        />
      </div>

      {/* free camera: a calm, compact key card at the right edge, vertically centred (left of the dock while that is open) */}
      <AnimatePresence>
        {cam.view === 'free' &&
          freeHint && (
            <motion.aside
              key="help"
              ref={(el: HTMLElement | null) => rootRef.current?.style.setProperty('--sg-help-h', el ? `${el.offsetHeight}px` : '0px')}
              className="sg-cam-help"
              data-dock={dock ? '' : undefined}
              aria-label="Freie Kamera steuern"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12, transition: { duration: 0.18, ease: EASE_OUT } }}
              transition={{ duration: 0.5, delay: 0.2, ease: [0.32, 0.72, 0, 1] }}
            >
              <header className="flex items-center justify-between mb-[6px] [color:var(--gold-hi,_#f7d98a)] text-[11px] font-[700] [letter-spacing:0.08em] uppercase">
                <span>Freie Kamera</span>
                <button type="button" className="sg-cam-help__x grid [place-items:center] w-[22px] h-[22px] [border:0] rounded-[999px] [background:transparent] [color:inherit] cursor-pointer [transition:background-color_0.15s_ease-out,_transform_0.15s_ease-out] hover:[background:rgb(255_255_255_/_0.1)] active:[transform:scale(0.92)]" onClick={() => hideFreeHint(true)} aria-label="Anleitung ausblenden" title="Ausblenden">
                  <XIcon />
                </button>
              </header>
              <dl className="sg-cam-help__keys grid [grid-template-columns:auto_1fr] gap-[5px_12px] m-[0] items-center">
                <dt>Rechte Taste halten</dt>
                <dd>umschauen</dd>
                <dt>Links / Mitte ziehen</dt>
                <dd>lenken / verschieben</dd>
                <dt>
                  <kbd>W</kbd>
                  <kbd>A</kbd>
                  <kbd>S</kbd>
                  <kbd>D</kbd>
                </dt>
                <dd>fliegen</dd>
                <dt>
                  <kbd>E</kbd>
                  <kbd>Q</kbd>
                </dt>
                <dd>hoch / runter</dd>
                <dt>Rechte Taste + Rad</dt>
                <dd>Flugtempo</dd>
                <dt>Mausrad</dt>
                <dd>vor / zurück</dd>
                <dt>
                  <kbd>⇧</kbd>
                  <kbd>Alt</kbd>
                </dt>
                <dd>schneller / langsamer</dd>
                <dt>Doppelklick</dt>
                <dd>hinfliegen</dd>
              </dl>
            </motion.aside>
          )}
      </AnimatePresence>

      <div className="hud sg-hud absolute inset-0 pointer-events-none p-[calc(var(--safe-t)_+_16px)_calc(var(--safe-r)_+_16px)_calc(var(--safe-b)_+_16px)_calc(var(--safe-l)_+_16px)]">
        <PlayersPanel ctx={shownCtx} roomCode={room.code} onSelect={openAssets} onRules={() => (play('click'), setRules(true))} />

        <CornerBar className={`sg-bar absolute ${game.phase === 'auction' ? 'z-[41]' : 'z-[6]'} [top:calc(var(--safe-t)_+_16px)] [right:calc(var(--safe-r)_+_16px)] max-[640px]:[top:calc(var(--sg-top-h,_70px)_+_8px)] max-[640px]:[right:calc(var(--safe-r)_+_8px)]`}>
          {limitLeft !== null && (
            <span className="sg-limit glass inline-flex items-center gap-[6px] h-[34px] p-[0_10px] rounded-[10px] text-[13px] font-[600] [font-variant-numeric:tabular-nums] [color:var(--sg-sage)]" title="Restzeit des Spiels" aria-label={`Restzeit ${clock(limitLeft)}`}>
              <ClockIcon /> {clock(limitLeft)}
            </span>
          )}
          {hostTab && (
            <>
              <span className="inline-flex pl-[2px]">
                <HostChip compact />
              </span>
              <i className={BAR_LINE} aria-hidden />
            </>
          )}
          <nav className="inline-flex gap-[2px]" aria-label="Bereiche">
            <DockTab id="trade" dock={dock} onClick={() => toggleDock('trade')} label="Handel" icon={<SwapIcon />} badge={incoming} />
            <DockTab id="view" dock={dock} onClick={() => toggleDock('view')} label="Ansicht" icon={<EyeIcon />} />
            <DockTab id="history" dock={dock} onClick={() => toggleDock('history')} label="Verlauf" icon={<ListIcon />} />
          </nav>
          <i className={BAR_LINE} aria-hidden />
          <div className="inline-flex gap-[2px]" role="group" aria-label="Kamera">
            <button
              type="button"
              className={BAR_ICON}
              aria-pressed={cam.view === 'free'}
              aria-label={cam.view === 'free' ? 'Zur Figur (C)' : 'Freie Kamera (C)'}
              onClick={() => (play('click'), toggleFree())}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <circle cx="12" cy="12.5" r="3.5" />
              </svg>
            </button>
            {/* the help button grows out of the camera button and shrinks back into it */}
            <span
              className={`grid [transition:grid-template-columns_0.45s_cubic-bezier(0.32,0.72,0,1)] ${cam.view === 'free' ? '[grid-template-columns:1fr]' : '[grid-template-columns:0fr]'}`}
              inert={cam.view !== 'free'}
            >
              <span className="min-w-0 overflow-hidden">
                <span className={`inline-flex [transition:opacity_0.35s_ease,transform_0.45s_cubic-bezier(0.32,0.72,0,1)] ${cam.view === 'free' ? '[transition-delay:0.08s]' : 'opacity-0 [transform:scale(0.4)_rotate(-90deg)]'}`}>
                  <button
                    type="button"
                    className={BAR_ICON}
                    aria-pressed={freeHint}
                    onClick={() => (play('click'), hideFreeHint(freeHint))}
                    aria-label="Steuerung der freien Kamera ein- oder ausblenden"
                  >
                    ?
                  </button>
                </span>
              </span>
            </span>
          </div>
          <LeaveButton onLeave={onLeave} confirm={game.phase !== 'gameOver'} compact />
        </CornerBar>

        <AnimatePresence>
          {dock && (
            <motion.section
              key="dock"
              id="sg-dock"
              className="sg-dock glass"
              aria-label={DOCK_TITLE[dock]}
              // unfolds downwards out of its tab and folds back into it
              ref={dockEl}
              style={{ transformOrigin: `${{ trade: '30%', view: '62%', history: '92%', assets: '62%' }[dock]} top` }}
              initial={{ opacity: 0, y: -14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96, transition: { duration: 0.24, ease: EASE_OUT } }}
              transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
            >
              <header className="sg-dock__head flex items-center justify-between gap-[8px] p-[14px_14px_8px_18px]">
                <h2 className="[font-family:var(--font-display)] text-[19px] font-[600] [line-height:1.2] m-[0]">{DOCK_TITLE[dock]}</h2>
                <button type="button" className="icon-btn" onClick={() => setDock(null)} aria-label="Bereich schließen">
                  <XIcon />
                </button>
              </header>
              <div className="relative min-h-0 p-[4px_14px_16px_18px] [overflow-x:hidden] [overflow-y:auto] [overscroll-behavior:contain] [[data-gliding]_&]:![overflow:hidden]">
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.div key={dock} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.14 } }} transition={{ duration: 0.3, delay: 0.05, ease: EASE_OUT }}>
                    {dock === 'assets' && <AssetsPanel ctx={shownCtx} playerId={assetsFor} onPickPlayer={setAssetsFor} />}
                    {dock === 'trade' && (
                      <TradeList ctx={ctx} onNew={() => setEditor({ initial: null })} onCounter={(d) => setEditor({ initial: d })} />
                    )}
                    {dock === 'view' && (
                      <ViewPanel view={cam.view} player={cam.player} players={viewPlayers} myId={myId} onView={(v, p) => pickView(v, p ?? null)} />
                    )}
                    {dock === 'history' && <HistoryList game={game} board={board} lang={lang} myId={myId} />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        <div className="sg-card-wrap">
          <AnimatePresence>{selected !== null && <PropertyCard key={selected} ctx={ctx} space={selected} onClose={() => setSelected(null)} />}</AnimatePresence>
        </div>

        <div ref={bottomRef} className={`sg-bottom ${game.phase === 'awaitBuyDecision' && game.current === myId ? 'min-[641px]:!w-[min(600px,_calc(100%_-_32px))]' : ''} [transition:opacity_0.5s_ease,translate_0.5s_cubic-bezier(0.32,0.72,0,1),visibility_0.5s] ${introOn ? 'invisible opacity-0 translate-y-[14px]' : ''}`}>
          <TurnPanel
            ctx={ctx}
            dice={shownDice}
            rolling={rolling || throwing}
            turnLeft={turnLeft}
            onOpenAssets={() => openAssets(myId ?? assetsFor)}
            onRoll={roll}
            canRoll={canRoll}
            // nothing about the landing space (buying, debts) before my drawn card has been opened and shown
            settled={!animating && !cardReveal.waiting && cardHold.current === 0 && !card}
            drawing={cardReveal.waiting && !animating}
          />
        </div>
      </div>

      {banners.node}
      {/* on a wide screen the drawer stays and the card opens beside it; on smaller ones the card takes its place */}
      {me && !hand && (selected === null || window.innerWidth > 640) && <StreetsRail ctx={shownCtx} selected={selected} onFold={() => setSelected(null)} />}
      {me && !hand && (selected === null || window.innerWidth > 640) && (
        <button type="button" className="sg-hand-btn min-[641px]:![min-width:300px] min-[641px]:![min-height:68px] min-[641px]:justify-center min-[641px]:![padding:16px_26px] min-[641px]:![font-size:16px] ![font-weight:700] ![letter-spacing:0.04em] [&>strong]:[font-weight:700]" onClick={() => (play('click'), setHandWho(null), setHand(true))}>
          <HandIcon />
          <span>Deine Hand</span>
          <strong><NumberFlow value={shownCtx.me?.cash ?? me.cash} locales="de-DE" suffix={` ${TALER}`} /></strong>
          <span className="sg-kbd ml-[6px] inline-block [@media_(hover:_none)]:hidden">H</span>
        </button>
      )}
      <AnimatePresence>{hand && <HandPanel key="hand" ctx={shownCtx} initialWho={handWho} onClose={() => setHand(false)} />}</AnimatePresence>

      <AnimatePresence>
        {!ready && (
          <motion.div
            key="loading"
            className="sg-loading"
            role="status"
            exit={{ opacity: 0, transition: { duration: 0.8, ease: EASE_OUT } }}
          >
            <span className="sg-loading__eyebrow [font:800_12px/1_var(--font-display)] [letter-spacing:0.24em] uppercase [color:rgba(247,_217,_138,_0.8)]">Willkommen in</span>
            <strong className="sg-loading__title">Stadtgold</strong>
            <span className="sg-loading__bar relative w-[min(260px,_60vw)] h-[6px] mt-[10px] overflow-hidden rounded-[999px] [background:rgba(247,_217,_138,_0.14)] [box-shadow:inset_0_0_0_1px_rgba(247,_217,_138,_0.25)]" aria-hidden>
              <span />
            </span>
            <span className="[font:600_14px/1.3_var(--font-sans)] opacity-[0.75]">Die Stadt wird aufgebaut …</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {introOn && ready && (
          <motion.div
            key="intro"
            className="sg-intro"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 1.02 }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
          >
            <span className="[font:800_12px/1_var(--font-display)] [letter-spacing:0.24em] uppercase [color:rgba(247,_217,_138,_0.8)]">Willkommen in</span>
            <strong className="sg-intro__title">Stadtgold</strong>
            <span className="[font:600_14px/1.3_var(--font-sans)] opacity-[0.85]">{game.phase === 'orderRoll' ? 'Gleich wird ausgewürfelt, wer anfängt' : 'Gleich geht es los'}</span>
            <span className="mt-[6px] [font:600_11px/1_var(--font-sans)] opacity-[0.5]">Klicken zum Überspringen</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {announce && (
          <motion.div
            key={announce.key}
            className={`sg-announce sg-announce--${announce.kind}`}
            style={{ '--c': game.players.find((p) => p.id === announce.player)?.color ?? '#ffd166' } as React.CSSProperties}
            initial={{ opacity: 0, scale: 0.94, y: 14, filter: 'blur(6px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 1.02, y: -8, filter: 'blur(4px)', transition: { duration: 0.6, ease: EASE_OUT } }}
            transition={{ duration: 0.7, ease: EASE_OUT }}
            role="status"
          >
            {/* an art-deco turn plate: the player's portrait in a gold ring between two fans */}
            <span className="absolute [inset:8px] rounded-[20px] overflow-hidden opacity-[0.35] [background:repeating-conic-gradient(from_270deg_at_0%_100%,_rgba(247,_217,_138,_0.5)_0_1.2deg,_transparent_1.2deg_7deg),_repeating-conic-gradient(from_0deg_at_100%_100%,_rgba(247,_217,_138,_0.5)_0_1.2deg,_transparent_1.2deg_7deg)] [mask-image:linear-gradient(180deg,_transparent,_#000_70%)]" aria-hidden />
            <span className="sg-announce__medal absolute top-[0] left-[50%] [translate:-50%_-50%] grid [place-items:center] w-[84px] h-[84px] rounded-[50%] [background:radial-gradient(circle_at_35%_30%,_color-mix(in_oklab,_var(--c)_35%,_#fff8ec),_color-mix(in_oklab,_var(--c)_65%,_#13203a))] [box-shadow:0_0_0_3px_#e0ae3a,_0_0_0_7px_#111a2e,_0_0_0_8px_rgba(247,_217,_138,_0.45),_0_0_40px_-4px_var(--c)]" aria-hidden>
              <TokenIcon token={seats.find((st) => st.id === announce.player)?.token ?? null} color={game.players.find((p) => p.id === announce.player)?.color ?? '#ffd166'} size={announce.kind === 'other' ? 40 : 58} />
            </span>
            <span className="relative [font:700_12px/1.2_var(--font-display)] [letter-spacing:0.32em] uppercase [color:#f7d98a]">{announce.kind === 'doubles' ? 'Pasch' : announce.kind === 'mine' ? 'Dein Zug' : 'Am Zug'}</span>
            <span className="sg-announce__title">
              {announce.kind === 'mine' && 'Du bist dran'}
              {announce.kind === 'other' && playerName(game, seats, announce.player)}
              {announce.kind === 'doubles' && (announce.player === myId ? 'Nochmal würfeln' : `${playerName(game, seats, announce.player)} würfelt nochmal`)}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
      {/* it sits where the side panel opens, so it steps aside for it */}
      {game.phase === 'orderRoll' && !introOn && !dock && (
        <motion.div key="order" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: EASE_OUT }} className="sg-order glass absolute [top:calc(var(--safe-t)_+_132px)] [right:calc(var(--safe-r)_+_16px)] z-[6] w-[min(250px,_calc(100%_-_32px))] p-[12px_14px] rounded-[16px]" role="status" aria-label="Startreihenfolge">
          <h2>Wer fängt an?</h2>
          <p className="muted small">Der höchste Wurf beginnt.</p>
          <ol>
            {[...game.players]
              .sort((a, b) => (game.startRolls?.[b.id] ?? -1) - (game.startRolls?.[a.id] ?? -1))
              .map((p) => {
                const r = game.startRolls?.[p.id];
                const waiting = game.startContenders?.includes(p.id) && r === undefined;
                return (
                  <li key={p.id} style={{ '--c': p.color } as React.CSSProperties} data-now={game.current === p.id || undefined}>
                    <span className="w-[12px] h-[12px] rounded-[50%] [background:var(--c)]" />
                    <span className="[flex:1]">{p.id === myId ? 'Du' : playerName(game, seats, p.id)}</span>
                    <strong>{r ?? (game.current === p.id ? 'würfelt…' : waiting ? 'wartet' : '–')}</strong>
                  </li>
                );
              })}
          </ol>
        </motion.div>
      )}
      </AnimatePresence>

      <div className="absolute inset-0 grid [place-items:center] pointer-events-none [perspective:900px] z-[30]">
        <AnimatePresence>
          {card && <CardOverlay key={card.key} card={card} game={game} seats={seats} board={board} lang={lang} myId={myId} onClose={() => setCard(null)} />}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {offers.length > 0 && dock !== 'trade' && !editor && !introOn && game.phase !== 'gameOver' && (
          <TradeAlert
            key={offers[0]!.id}
            ctx={ctx}
            trade={offers[0]!}
            more={offers.length - 1}
            onOpen={() => (play('click'), setHand(false), setDock('trade'))}
            onLater={() => (play('click'), setLaterTrades((l) => [...l, offers[0]!.id]))}
          />
        )}
      </AnimatePresence>

      <AuctionStage ctx={ctx} left={turnLeft} />

      <AnimatePresence>{rules && <SgRules key="rules" game={game} board={board} onClose={() => setRules(false)} />}</AnimatePresence>

      <AnimatePresence>{editor && me && <TradeEditor key="editor" ctx={ctx} initial={editor.initial} onClose={() => setEditor(null)} />}</AnimatePresence>

      <AnimatePresence>
        {game.phase === 'gameOver' && !overHidden && (
          <SgGameOver game={game} seats={seats} myId={myId} onHome={onLeave} onViewBoard={() => setOverHidden(true)} />
        )}
      </AnimatePresence>
      {game.phase === 'gameOver' && overHidden && (
        <button className="btn btn--secondary btn--sm absolute [top:calc(var(--safe-t)_+_64px)] [right:calc(var(--safe-r)_+_16px)] z-[5] max-[640px]:top-[auto] max-[640px]:right-[auto] max-[640px]:left-[50%] max-[640px]:[bottom:calc(var(--safe-b)_+_84px)] max-[640px]:[transform:translateX(-50%)]" onClick={() => setOverHidden(false)}>
          Ergebnis anzeigen
        </button>
      )}
    </div>
  );
}

/** HUD panels the top-down view keeps the board clear of */
/** Glides the side panel from the old tab's height to the new one. */
function useGlidingHeight(tab: Dock | null) {
  const [el, ref] = useState<HTMLElement | null>(null);
  const last = useRef(0);
  const anim = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    if (!el || !tab) return;
    // while old and new content overlap and the height is still on its way, no scrollbar may flash up
    el.dataset.gliding = '';
    const done = setTimeout(() => delete el.dataset.gliding, 420);
    anim.current?.cancel();
    const from = last.current;
    const to = el.offsetHeight;
    if (from && from !== to) anim.current = el.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 340, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
    return () => clearTimeout(done);
  }, [el, tab]);
  useEffect(() => {
    if (!el) return;
    const seen = new ResizeObserver(() => (last.current = el.offsetHeight));
    seen.observe(el);
    return () => {
      seen.disconnect();
      last.current = 0;
    };
  }, [el]);
  return { ref };
}


const SAFE_PANELS = '.sg-players, .sg-bar, .sg-dock, .sg-bottom, .sg-cam-help, .sg-rail[data-open], .sg-hand-btn';

const DOCK_TITLE: Record<Dock, string> = { assets: 'Besitz & Finanzen', trade: 'Handel', history: 'Verlauf', view: 'Ansicht & Ton' };

function DockTab({ id, dock, onClick, label, icon, badge = 0 }: { id: Dock; dock: Dock | null; onClick: () => void; label: string; icon: ReactNode; badge?: number }) {
  return (
    <button type="button" className="sg-dock-tab relative inline-flex items-center gap-[6px] h-[44px] p-[0_13px] [&_svg]:size-[21px] [border:0] rounded-[12px] [background:none] text-[13px] font-[600] text-muted [transition:background-color_160ms_var(--ease-out),_color_160ms_var(--ease-out),_transform_160ms_var(--ease-out)] active:[transform:scale(0.96)] aria-[pressed=true]:text-text aria-[pressed=true]:[background:rgba(63,_122,_76,_0.35)] aria-[pressed=true]:[box-shadow:inset_0_0_0_1px_rgba(169,_196,_164,_0.25)] max-[1100px]:w-[46px] max-[1100px]:justify-center max-[1100px]:p-[0] max-[640px]:w-[40px] max-[640px]:h-[42px] max-[400px]:w-[36px] motion-reduce:active:[transform:none]" aria-pressed={dock === id} aria-controls="sg-dock" onClick={onClick}>
      {icon}
      <span className="max-[1100px]:hidden">{label}</span>
      {badge > 0 && (
        <span className="inline-grid [place-items:center] min-w-[18px] h-[18px] p-[0_5px] rounded-[999px] text-[11px] [color:var(--sg-ink)] [background:var(--sg-gold)] [animation:sg-pop_250ms_var(--ease-out)] max-[1100px]:absolute max-[1100px]:top-[2px] max-[1100px]:right-[2px] max-[1100px]:min-w-[16px] max-[1100px]:h-[16px] max-[1100px]:text-[10px]" aria-label={`${badge} neue`}>
          {badge}
        </span>
      )}
    </button>
  );
}


const ic = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
function SwapIcon() {
  return (
    <svg {...ic}>
      <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
    </svg>
  );
}
function ListIcon() {
  return (
    <svg {...ic}>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
    </svg>
  );
}
function GearIcon() {
  return (
    <svg {...ic}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" />
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg {...ic}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function BookIcon() {
  return (
    <svg {...ic} width={16} height={16}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
    </svg>
  );
}function HandIcon() {
  return (
    <svg {...ic} width={20} height={20}>
      <rect x="3" y="6" width="11" height="15" rx="1.5" transform="rotate(-12 8.5 13.5)" />
      <rect x="9" y="4" width="11" height="15" rx="1.5" transform="rotate(8 14.5 11.5)" />
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg {...ic} width={14} height={14}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

