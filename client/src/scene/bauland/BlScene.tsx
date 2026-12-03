// Bauland 3D table. Pure view: renders the snapshot, plays the events (money, dice), reports
// clicks and dice gestures. Never changes game state itself.

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import { BL_TOKENS, SG_COLORS, type BlSeat, type BlToken, type bauland } from '@tabletop/shared';
import { preloadModels, skyUrl } from './assets';
import { BlBank } from './BlBank';
import { BlBoard } from './BlBoard';
import { BlCamera } from './BlCamera';
import { BlCity } from './BlCity';
import { BlDice } from './BlDice';
import { BlLots } from './BlLots';
import { BlPath } from './BlPath';
import { BlTokens, type TokenInfo } from './BlTokens';
import { BlView, type CameraMode } from './view';

preloadModels();

export interface BlSceneProps {
  game: bauland.State | null;
  seats: BlSeat[];
  events: bauland.GameEvent[];
  eventsSeq: number;
  myId: string | null;
  cameraMode: CameraMode;
  onFieldClick: (i: number) => void;
  onGrab: () => void;
  onThrow: () => void;
  onOrderThrow: () => void;
}

const CANVAS_STYLE = { width: '100%', height: '100%', touchAction: 'none' } as const;

function Lights() {
  return (
    <>
      <hemisphereLight args={['#dfe9ff', '#5b4a36', 0.5]} />
      <directionalLight
        position={[120, 200, 90]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-190}
        shadow-camera-right={190}
        shadow-camera-top={190}
        shadow-camera-bottom={-190}
        shadow-camera-near={10}
        shadow-camera-far={600}
        shadow-bias={-0.0004}
        shadow-normalBias={0.6}
      />
    </>
  );
}

function tokenList(game: bauland.State | null, seats: BlSeat[]): TokenInfo[] {
  const ok = (t: string) => ((BL_TOKENS as readonly string[]).includes(t) ? (t as BlToken) : null);
  return game ? game.players.map((p) => ({ id: p.id, color: p.color, token: ok(p.token) })) : seats.map((s) => ({ id: s.id, color: s.color, token: s.token }));
}

export function BlScene(props: BlSceneProps) {
  const { game, seats, events, eventsSeq, myId, cameraMode } = props;
  const view = useMemo(() => new BlView(), []);
  view.cameraMode = cameraMode;
  useLayoutEffect(() => view.setSnapshot(game, seats, myId), [view, game, seats, myId]);
  const seen = useRef(eventsSeq);
  useEffect(() => {
    if (eventsSeq === seen.current) return;
    seen.current = eventsSeq;
    view.emit(events);
  }, [view, events, eventsSeq]);
  const tokens = useMemo(() => tokenList(game, seats), [game, seats]);

  return (
    <Canvas shadows dpr={[1, 2]} camera={{ fov: 40, near: 1, far: 2500 }} gl={{ antialias: true, powerPreference: 'high-performance' }} style={CANVAS_STYLE}>
      <color attach="background" args={['#1b1712']} />
      <fog attach="fog" args={['#1b1712', 500, 1100]} />
      <Lights />
      <Suspense fallback={null}>
        <Environment files={skyUrl} environmentIntensity={0.7} />
        <BlCity />
        <BlLots view={view} />
        <BlBank view={view} ids={tokens.map((t) => t.id)} />
      </Suspense>
      <BlBoard goSalary={game?.settings.goSalary} currency={game?.settings.currency} onFieldClick={props.onFieldClick} />
      <BlPath view={view} />
      <BlTokens view={view} players={tokens} />
      <BlDice view={view} onGrab={props.onGrab} onThrow={props.onThrow} onOrderThrow={props.onOrderThrow} />
      <BlCamera view={view} />
    </Canvas>
  );
}

/** Decorative slowly orbiting city for the lobby backdrop. */
export function BlCityPreview() {
  const view = useMemo(() => new BlView(), []);
  const seats = useMemo<BlSeat[]>(
    () => (['fox', 'badger', 'motorcycle', 'duck'] as BlToken[]).map((token, i) => ({ id: `p${i}`, name: '', color: SG_COLORS[i]!, token, connected: true })),
    [],
  );
  useLayoutEffect(() => view.setSnapshot(null, seats, null), [view, seats]);
  return (
    <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 40, near: 1, far: 2500 }} style={{ width: '100%', height: '100%', pointerEvents: 'none' }}>
      <color attach="background" args={['#1b1712']} />
      <Lights />
      <Suspense fallback={null}>
        <Environment files={skyUrl} environmentIntensity={0.7} />
        <BlCity />
        <BlLots view={view} />
      </Suspense>
      <BlBoard />
      <BlTokens view={view} players={seats.map((s) => ({ id: s.id, color: s.color, token: s.token }))} />
      <BlCamera view={view} interactive={false} />
    </Canvas>
  );
}
