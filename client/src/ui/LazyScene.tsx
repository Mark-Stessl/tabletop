// Code-split the three.js scene so the landing page paints before the 3D bundle arrives.

import { Component, lazy, Suspense, type ReactNode } from 'react';
import type { Color } from '@tabletop/shared';
import type { GameSceneProps } from '../scene/contract';

const GameSceneImpl = lazy(() => import('../scene/GameScene').then((m) => ({ default: m.GameScene })));
const BoardPreviewImpl = lazy(() => import('../scene/GameScene').then((m) => ({ default: m.BoardPreview })));

/** If WebGL or the scene chunk fails, keep the UI usable instead of white-screening. */
export class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error('[scene]', err);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="scene-failed">
        {this.props.fallback}
        {this.props.fallback && (
          <button className="btn btn--secondary btn--sm" onClick={() => location.reload()}>
            Neu laden
          </button>
        )}
      </div>
    );
  }
}

/**
 * Calm loading state. It sits *behind* the scene rather than in the Suspense fallback only:
 * the canvas stays transparent until its first frame (chunk download + shader compile), and the
 * scene paints an opaque background over this as soon as it really draws.
 */
export function SceneLoading() {
  return (
    <div className="scene-loading" role="status">
      <span className="scene-loading__ring" aria-hidden />
      <span className="scene-loading__text">Lade Tisch …</span>
    </div>
  );
}

export function LazyGameScene(props: GameSceneProps) {
  const fallback = <div className="scene-fallback">3D-Ansicht nicht verfügbar</div>;
  return (
    <SceneBoundary fallback={fallback}>
      <SceneLoading />
      <Suspense fallback={null}>
        <GameSceneImpl {...props} />
      </Suspense>
    </SceneBoundary>
  );
}

/** Decorative landing/lobby board: fades in once loaded instead of popping. */
export function LazyBoardPreview({ players }: { players?: Color[] }) {
  return (
    <SceneBoundary fallback={null}>
      <Suspense fallback={null}>
        <div className="board-fade">
          <BoardPreviewImpl players={players} />
        </div>
      </Suspense>
    </SceneBoundary>
  );
}

const HpBoardPreviewImpl = lazy(() => import('../scene/hoppel/HpScene').then((m) => ({ default: m.HpBoardPreview })));

/** Decorative circling Hoppelstumpf table for the lobby backdrop. */
export function LazyHpBoardPreview({ seats }: { seats?: string[] }) {
  return (
    <SceneBoundary fallback={null}>
      <Suspense fallback={null}>
        <div className="board-fade">
          <HpBoardPreviewImpl seats={seats} />
        </div>
      </Suspense>
    </SceneBoundary>
  );
}
