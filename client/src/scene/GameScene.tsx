// 3D Mensch ärgere dich nicht table. Pure view: renders `state`, replays `events` as animations,
// reports clicks. See ./contract.ts.

import { SCENE_DPR } from './quality';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useWornDice, wornDice } from '../ui/profile/dice';
import type { GameEvent } from '@tabletop/shared';
import type { GameSceneProps } from './contract';
import { SceneAnimator } from './animator';
import { viewAzimuth } from './layout';
import { setMnHarbour } from './mnMap';
import { AnimatorDriver, CameraRig, Stage } from './Stage';
import { TopDownRig } from './topDown';
import { AdaptiveQuality } from './AdaptiveQuality';
import { Exposure } from './Exposure';
import { Targets } from './Targets';
import { Piece } from './Piece';
import { Buoys } from './Buoys';
import { Dice } from './Dice';
import { SceneReady } from './SceneReady';

export type { GameSceneProps } from './contract';
export { BoardPreview } from './BoardPreview';

const CANVAS_STYLE = { width: '100%', height: '100%', touchAction: 'none' } as const;

export function GameScene(props: GameSceneProps) {
  return (
    <Canvas
      shadows
      dpr={SCENE_DPR}
      camera={{ fov: 38, near: 0.5, far: 200, position: [0, 14, 14] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={CANVAS_STYLE}
      onPointerMissed={() => (document.body.style.cursor = '')}
    >
      <SceneContent {...props} />
    </Canvas>
  );
}

function lastRoll(events: GameEvent[]): number | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.type === 'rolled') return e.value;
  }
  return null;
}

function SceneContent({
  state,
  events,
  eventsVersion,
  myColor,
  canMove,
  canRoll,
  onPieceClick,
  onAction,
  onDiceSettled,
  preroll,
  autoThrow,
  onThrowStart,
  onThrow,
  onDicePose,
  subscribeDicePose,
  onReady,
  onAnimatingChange,
}: GameSceneProps) {
  setMnHarbour(!!state.harbour);
  const animator = useMemo(() => {
    const a = new SceneAnimator(state.pieces, state.board);
    a.diceValue = state.dice ?? lastRoll(events) ?? 6;
    a.sounds = true;
    return a;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  animator.onDiceSettled = onDiceSettled;
  animator.onAction = onAction;

  // gentle chime when the turn passes to the local player (after the previous moves have played)
  const current = state.players[state.turn]?.color;
  const myTurn = state.phase === 'playing' && !!myColor && current === myColor;
  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (myTurn && !wasMyTurn.current) animator.turnChime = true;
    if (!myTurn) animator.turnChime = false;
    wasMyTurn.current = myTurn;
  }, [animator, myTurn]);

  // tell the HUD while moves are still playing (my turn starts once the bot's piece has arrived)
  const animCb = useRef(onAnimatingChange);
  animCb.current = onAnimatingChange;
  const reportedBusy = useRef(false);
  const reportBusy = () => {
    if (animator.busy === reportedBusy.current) return;
    reportedBusy.current = animator.busy;
    animCb.current?.(animator.busy);
  };
  useFrame(reportBusy);

  // Replay events only when eventsVersion changes; otherwise just follow the state.
  const seenVersion = useRef(eventsVersion);
  useLayoutEffect(() => {
    if (eventsVersion !== seenVersion.current) {
      seenVersion.current = eventsVersion;
      animator.play(events, state.pieces);
      reportBusy();
    } else {
      animator.setTruth(state.pieces);
    }
  }, [animator, eventsVersion, events, state.pieces]);

  // The scene mounted mid-turn with a fresh roll: let the HUD reveal it without a tumble.
  useEffect(() => {
    const v = lastRoll(events);
    if (v != null) onDiceSettled?.(v);
    return () => {
      document.body.style.cursor = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!canMove && !canRoll) document.body.style.cursor = '';
  }, [canMove, canRoll]);

  const skin = useWornDice(state.phase === 'playing' ? state.players[state.turn]?.id : null);
  const board = state.board ?? 4;
  const azimuth = viewAzimuth(myColor ?? 'red', board);

  return (
    <>
      <AnimatorDriver animator={animator} />
      <Stage board={board} actions={!!state.actions} azimuth={azimuth} />
      {state.actions && <Buoys board={board} animator={animator} />}
      <SceneReady onReady={onReady} />
      {/* only seated colours get pieces: empty seats leave their base empty */}
      {state.players.map((p) =>
        [0, 1, 2, 3].map((i) => {
          const choosing = canMove && p.color === current;
          const legal = choosing && state.legalMoves.includes(i);
          return (
            <Piece
              key={`${p.color}-${i}`}
              color={p.color}
              index={i}
              animator={animator}
              legal={legal}
              dimmed={choosing && !legal}
              ringed={!!state.ringed?.some((r) => r.color === p.color && r.piece === i)}
              onSelect={onPieceClick}
            />
          );
        }),
      )}
      {canMove && current && state.dice !== null && <Targets state={state} color={current} animator={animator} onSelect={onPieceClick} />}
      <Dice
        skin={skin}
        skinOf={(color) => wornDice(state.players.find((p) => p.color === color)?.id)}
        animator={animator}
        azimuth={azimuth}
        canRoll={canRoll}
        myColor={myColor}
        preroll={preroll}
        autoThrow={autoThrow}
        onThrowStart={onThrowStart}
        onThrow={onThrow ?? (() => undefined)}
        onDicePose={onDicePose}
        subscribeDicePose={subscribeDicePose}
      />
      <CameraRig azimuth={azimuth} board={board} />
      <Exposure value={0.85} />
      <AdaptiveQuality />
      <TopDownRig />
    </>
  );
}
