import { useVienna, cityDecks, setVienna } from './cityView';
// 3D Stadtgold table. Pure view: renders `game`, replays `events` as animations, reports clicks.
// See ./contract.ts. Building blocks:
//   geometry.ts      space positions / rects / facing, token slots, seats   (reuse in later stages)
//   boardTexture.ts  procedural board print            SgBoard.tsx      board mesh, hover/selection
//   animator.ts      event replay + character paths    SgTokens.tsx     animated characters
//   SgProperties.tsx ownership plaques, houses/hotels  SgDice.tsx       two physical dice (../dice2)
//   SgCamera.tsx     seat camera + orbit limits        SgEnvironment.tsx lights + room (room/: the attic)

import { LOW_POWER, SCENE_DPR } from '../quality';
import { AdaptiveQuality } from '../AdaptiveQuality';
import { Exposure } from '../Exposure';
import { ShadowThrottle } from '../ShadowThrottle';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { trayAt } from '../dice2/tray';
import { Canvas, useFrame } from '@react-three/fiber';
import { SG_COLORS, SG_TOKENS, stadtgold, type SgSeat, type SgToken } from '@tabletop/shared';
import type { SgSceneProps } from './contract';
import { SPEED_FACTOR, SgAnimator, truthFrom, type Truth } from './animator';
import { seatAzimuth } from './geometry';
import { cardReveal } from './cardReveal';
import { inBites, Unveil } from '../bites';
import { printSteps } from './boardTexture';
import type { Vienna } from './vienna.js';
import { printResolution, SgBoard } from './SgBoard';
import { PreviewWarmup, SceneReady } from '../SceneReady';
import { SgCamera, type Insets } from './SgCamera';
import { SgDice } from './SgDice';
import { useWornDice } from '../../ui/profile/dice';
import { SgEnvironment } from './SgEnvironment';
import { SgFx } from './SgFx';
import { DECK_TOP_Y, SgTable } from './SgTable';
import { AtticRoom } from './room/AtticRoom';
import { DEFAULT_ATTIC_THEME } from './room/theme';
import { SgLandmarks, SgProperties } from './SgProperties';
import { SgCity, SgPiggy } from './SgCity';
import { SgTokens, type TokenInfo } from './SgTokens';

export type { SgSceneProps } from './contract';

const SgVienna = lazy(() => import('./SgVienna'));
const CANVAS_STYLE = { width: '100%', height: '100%', touchAction: 'none' } as const;

/**
 * Optional extras beyond the contract:
 * - `insets`: px of the canvas covered by HUD bars (top / bottom); the board is framed between them.
 *   Defaults to the shared HUD layout (see SgCamera.defaultInsets).
 */
export type SgSceneExtraProps = SgSceneProps & { insets?: Insets };

export function SgScene(props: SgSceneExtraProps) {
  return (
    <Canvas
      shadows
      dpr={SCENE_DPR}
      performance={{ min: 0.55, debounce: 250 }}
      camera={{ fov: 36, near: 0.1, far: 250, position: [0, 18, 18] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={CANVAS_STYLE}
      onPointerMissed={() => (document.body.style.cursor = '')}
    >
      <Exposure value={0.8} />
      <AdaptiveQuality />
      <SceneContent {...props} />
    </Canvas>
  );
}

/** Advances the timeline; mounted before tokens/dice so it runs first each frame. */
function AnimatorDriver({ animator }: { animator: SgAnimator }) {
  useFrame((state) => animator.update(state.clock.elapsedTime * 1000));
  return null;
}

function tokenList(game: stadtgold.State | null, seats: SgSeat[]): TokenInfo[] {
  if (game) return game.players.map((p) => ({ id: p.id, color: p.color, token: (SG_TOKENS as readonly string[]).includes(p.token) ? (p.token as SgToken) : null }));
  return seats.map((s) => ({ id: s.id, color: s.color, token: s.token }));
}

function lastRoll(events: stadtgold.GameEvent[]): [number, number] | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.type === 'diceRolled') return e.dice;
  }
  return null;
}

function SceneContent({
  game,
  seats,
  events,
  eventsSeq,
  myId,
  heldCash,
  lang,
  animationSpeed,
  selectedSpace,
  onSpaceClick,
  onDiceSettled,
  onAnimatingChange,
  onEventsShown,
  onPassGo,
  canRoll,
  preroll,
  autoThrow,
  onThrowStart,
  onThrow,
  onDicePose,
  subscribeDicePose,
  insets,
  cameraView,
  cameraNonce,
  cameraPlayer,
  safeArea,
  introNonce = 0,
  cinematic,
  onReady,
}: SgSceneExtraProps) {
  const truth: Truth = useMemo(() => truthFrom(game, seats), [game, seats]);

  // seat order around the table: turn order in the game, seat list in the lobby
  const order = useMemo(() => (game ? game.players.map((p) => p.id) : seats.map((s) => s.id)), [game, seats]);
  const mySeat = myId ? order.indexOf(myId) : -1;
  const azimuth = seatAzimuth(Math.max(0, mySeat), order.length);

  const animator = useMemo(() => {
    const a = new SgAnimator();
    a.speed = SPEED_FACTOR[animationSpeed] ?? 1;
    a.viewAz = azimuth;
    a.diceAz = azimuth;
    a.setTruth(truth, true);
    return a;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  animator.speed = SPEED_FACTOR[animationSpeed] ?? 1;

  // callbacks through refs: the animator calls them from the frame loop
  const cb = useRef({ onDiceSettled, onAnimatingChange, onEventsShown, onPassGo });
  cb.current = { onDiceSettled, onAnimatingChange, onEventsShown, onPassGo };
  useEffect(() => {
    animator.onPassGo = (p) => cb.current.onPassGo?.(p);
    animator.onShown = (seq) => cb.current.onEventsShown?.(seq);
    animator.onDiceSettled = (d) => cb.current.onDiceSettled?.(d);
    animator.onAnimatingChange = (a) => cb.current.onAnimatingChange?.(a);
  }, [animator]);

  // back from another tab: the frame loop slept meanwhile, so jump to the latest state instead of
  // replaying everything that piled up
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt = performance.now();
      else if (hiddenAt && performance.now() - hiddenAt > 1500) animator.catchUp();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [animator]);

  // only the local player draws their own cards by hand
  useEffect(() => {
    animator.localId = myId ?? null;
  }, [animator, myId]);

  // the lobby line-up faces the local seat
  useEffect(() => {
    if (animator.viewAz !== azimuth) {
      animator.viewAz = azimuth;
      animator.setTruth(truth);
    }
  }, [animator, azimuth, truth]);

  // replay events only when eventsSeq changes; otherwise just follow the state
  const seenSeq = useRef(eventsSeq);
  useLayoutEffect(() => {
    if (eventsSeq !== seenSeq.current) {
      seenSeq.current = eventsSeq;
      animator.play(events, truth, eventsSeq);
    } else {
      animator.setTruth(truth);
    }
  }, [animator, eventsSeq, events, truth]);

  // mounted mid-turn with a fresh roll: let the HUD reveal it without a tumble
  useEffect(() => {
    const d = lastRoll(events);
    if (d) {
      animator.diceShown = d;
      onDiceSettled?.(d);
    }
    return () => {
      document.body.style.cursor = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tokens = useMemo(() => tokenList(game, seats), [game, seats]);
  const colors = useMemo(() => Object.fromEntries(tokens.map((t) => [t.id, t.color])), [tokens]);
  const tokenMap = useMemo(() => Object.fromEntries(tokens.map((t) => [t.id, t.token])), [tokens]);
  const current = game && game.phase !== 'gameOver' ? game.current : null;
  // the roll for who starts goes into one shared tray (seat 1's) until it has been shown; then every
  // player throws into their own (canRoll changes when the animations end, so this re-renders then)
  const orderTray = useRef(false);
  const orderEnd = useRef<number | null>(null);
  const [, bump] = useReducer((n: number) => n + 1, 0);
  if (game?.phase === 'orderRoll') (orderTray.current = true), (orderEnd.current = null);
  else if (orderTray.current) {
    orderEnd.current ??= eventsSeq;
    // a newer batch (the first real throw) always goes to its own tray
    if (eventsSeq !== orderEnd.current) orderTray.current = false;
  }
  // the last throw of the roll-off has been played (that batch only plays after this render):
  // the tray and its result stay in view a moment longer, then the camera goes back to the figures
  const rollOffShown = orderTray.current && game?.phase !== 'orderRoll' && seenSeq.current === eventsSeq && !animator.animating;
  useEffect(() => {
    if (!rollOffShown) return;
    const t = setTimeout(() => {
      orderTray.current = false;
      bump();
    }, 2500); // the host's bot waits for this before its first throw (START_LOOK_MS)
    return () => clearTimeout(t);
  }, [rollOffShown]);
  const sharedTray = orderTray.current;
  // the shared tray is looked at while the start is rolled out, then the camera goes back to the figures
  const trayFocus = sharedTray && game ? trayAt(seatAzimuth(0, order.length)) : null;
  // follow camera: the active figure (it stays on the figure while a street is for sale too)
  const followPos = useMemo(() => () => (current ? (animator.motions.get(current)?.pos ?? null) : null), [animator, current]);
  const minePos = useMemo(() => () => (myId ? (animator.motions.get(myId)?.pos ?? null) : null), [animator, myId]);
  const playerPos = useMemo(() => () => (cameraPlayer ? (animator.motions.get(cameraPlayer)?.pos ?? null) : null), [animator, cameraPlayer]);

  // follow camera: at the dice while the current player has to throw and until they rest, then back
  animator.diceCam = cameraView === 'follow';
  const rollDue = !!game && (game.phase === 'awaitRoll' || game.phase === 'jailDecision');
  const dueAz = current ? seatAzimuth(Math.max(0, order.indexOf(current)), order.length) : null;
  const diceFocus = useMemo(
    () => () => {
      const az = animator.diceOnCamera() ?? (rollDue && !animator.animating ? dueAz : null);
      return az === null ? null : trayAt(az);
    },
    [animator, rollDue, dueAz],
  );

  // my card is due: the camera looks at its deck while I pull it and while it is open, then goes back.
  // After the pull, the drawn card's flight may take a moment to arrive from the host: a short grace.
  const deckHold = useRef<{ deck: stadtgold.DeckId; seen: boolean; since: number } | null>(null);
  const vienna = useVienna();
  const skin = useWornDice(current);
  const deckFocus = useMemo(
    () => () => {
      const w = animator.cardWait;
      const now = performance.now();
      if (w?.mine) deckHold.current = { deck: w.deck, seen: false, since: now };
      const h = deckHold.current;
      if (!h) return null;
      if (!w?.mine) {
        const busy = !!animator.cardFx || cardReveal.open;
        if (busy) h.seen = true;
        else if (h.seen || now - h.since > 2500) {
          deckHold.current = null;
          return null;
        }
      }
      const s = cityDecks(vienna)[h.deck];
      return { x: s.x, y: DECK_TOP_Y, z: s.z, size: Math.max(s.w, s.d) };
    },
    [animator, vienna],
  );

  return (
    <>
      <AnimatorDriver animator={animator} />
      <SgEnvironment theme={DEFAULT_ATTIC_THEME} room={<AtticRoom theme={DEFAULT_ATTIC_THEME} />} lite={LOW_POWER} />
      {LOW_POWER && <ShadowThrottle />}
      <SgBoard
        vienna={vienna}
        lang={lang}
        boardId={game?.boardId}
        goSalary={game?.settings.official.goSalary}
        selectedSpace={selectedSpace}
        onSpaceClick={onSpaceClick}
      />
      <SgProperties animator={animator} boardId={game?.boardId} colors={colors} tokens={tokenMap} lang={lang} />
      <SgTokens animator={animator} players={tokens} current={current} />
      <SgFx animator={animator} boardId={game?.boardId} lang={lang} />
      <Suspense fallback={null}>
        {vienna ? <SgVienna animator={animator} lang={lang} /> : (
          <>
            <SgCity />
            <SgPiggy animator={animator} />
            <SgLandmarks animator={animator} boardId={game?.boardId} />
          </>
        )}
        <SgTable animator={animator} game={game} colors={colors} lang={lang} myId={myId ?? null} heldCash={heldCash} />
        <SceneReady onReady={onReady} />
      </Suspense>
      <SgDice
        skin={skin}
        animator={animator}
        myId={myId}
        azimuth={azimuth}
        trayAz={sharedTray ? seatAzimuth(0, order.length) : current ? seatAzimuth(Math.max(0, order.indexOf(current)), order.length) : azimuth}
        sounds={!!game}
        canRoll={canRoll}
        preroll={preroll}
        autoThrow={autoThrow}
        onThrowStart={onThrowStart}
        onThrow={onThrow}
        onDicePose={onDicePose}
        subscribeDicePose={subscribeDicePose}
      />
      <SgCamera azimuth={azimuth} insets={insets} room view={cameraView} viewNonce={cameraNonce} introNonce={introNonce} trayFocus={trayFocus} deckFocus={deckFocus} cinematic={cinematic} followPos={followPos} minePos={minePos} playerPos={playerPos} diceFocus={diceFocus} safeArea={safeArea} />
    </>
  );
}

// ---------- menu preview ----------

const PREVIEW_PLAYERS: TokenInfo[] = [
  { id: 'a', color: SG_COLORS[0], token: 'fox' },
  { id: 'b', color: SG_COLORS[1], token: 'robot' },
  { id: 'c', color: SG_COLORS[2], token: 'duck' },
  { id: 'd', color: SG_COLORS[3], token: 'astronaut' },
];

function previewTruth(): Truth {
  const owners: (string | null)[] = Array(40).fill(null);
  const buildings: number[] = Array(40).fill(0);
  const mortgaged: boolean[] = Array(40).fill(false);
  const own: [number, string, number?][] = [
    [1, 'a', 2], [3, 'a', 2], [6, 'b'], [8, 'b'], [9, 'b'], [11, 'c', 1], [13, 'c', 1], [14, 'c', 5],
    [15, 'd'], [21, 'd'], [26, 'a'], [28, 'b'], [31, 'c'], [37, 'd', 3], [39, 'd', 3],
  ];
  for (const [s, p, lvl] of own) {
    owners[s] = p;
    buildings[s] = lvl ?? 0;
  }
  mortgaged[26] = true;
  return {
    players: [
      { id: 'a', space: 13, inJail: false, hidden: false },
      { id: 'b', space: 13, inJail: false, hidden: false },
      { id: 'c', space: 24, inJail: false, hidden: false },
      { id: 'd', space: 10, inJail: true, hidden: false },
    ],
    owners,
    buildings,
    mortgaged,
    dice: [4, 3],
  };
}

/** what SgBoard below will ask for */
const previewPrint = (lang: 'de' | 'en') => ({ board: stadtgold.CITY_GOLD_BOARD, lang, goSalary: 200, vienna: true, size: printResolution(4096) });

/** Decorative, non-interactive, slowly rotating board for menus. */
export function SgBoardPreview({ lang = 'de', onReady, active = true }: { lang?: 'de' | 'en'; onReady?: () => void; active?: boolean } = {}) {
  // decks and end lots sit where the Vienna board has them
  useEffect(() => setVienna(true), []);
  const animator = useMemo(() => {
    const a = new SgAnimator();
    a.setTruth(previewTruth(), true);
    return a;
  }, []);
  const colors = useMemo(() => Object.fromEntries(PREVIEW_PLAYERS.map((p) => [p.id, p.color])), []);
  // print and city are made between the frames, so the lobby in front never stands still
  const [made, setMade] = useState<Vienna | null>(null);
  useEffect(() => {
    let dead = false;
    void (async () => {
      await document.fonts?.load('16px Taler').catch(() => {});
      await inBites(printSteps(previewPrint(lang)), () => dead);
      const { viennaSteps } = await import('./vienna.js');
      const city = await inBites(viennaSteps(stadtgold.CITY_GOLD_SPACES, lang), () => dead);
      if (dead) city?.dispose();
      else setMade(city);
    })();
    return () => {
      dead = true;
    };
  }, [lang]);
  // then one part after the other is set on the table
  const [laid, setLaid] = useState(0);
  useEffect(() => {
    if (!made || laid > 2) return;
    const t = setTimeout(() => setLaid(laid + 1), 60);
    return () => clearTimeout(t);
  }, [made, laid]);
  if (!made) return null;
  return (
    <Canvas
      shadows
      dpr={SCENE_DPR}
      camera={{ fov: 36, near: 0.1, far: 250, position: [0, 18, 18] }}
      gl={{ antialias: true }}
      frameloop="never"
      style={{ width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <AnimatorDriver animator={animator} />
      <SgEnvironment lite />
      <SgBoard lang={lang} vienna />
      <Suspense fallback={null}>
        <SgVienna animator={animator} lang={lang} made={made} />
        <Unveil group={made.board} onDone={() => {}} />
        {laid > 2 && <PreviewWarmup active={active} onReady={onReady} />}
      </Suspense>
      {laid > 0 && <SgProperties animator={animator} colors={colors} />}
      {laid > 1 && <SgTokens animator={animator} players={PREVIEW_PLAYERS} />}
      <SgDice animator={animator} />
      <SgCamera azimuth={-Math.PI / 5} interactive={false} autoRotate />
    </Canvas>
  );
}
