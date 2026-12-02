// Code-split Stadtgold 3D scene (same pattern as ../LazyScene for Mensch).

import { lazy, Suspense } from 'react';
import type { SgSceneProps } from '../../scene/stadtgold/contract';
import { SceneBoundary, SceneLoading } from '../LazyScene';

const SgSceneImpl = lazy(() => import('../../scene/stadtgold/SgScene').then((m) => ({ default: m.SgScene })));
const SgBoardPreviewImpl = lazy(() => import('../../scene/stadtgold/SgScene').then((m) => ({ default: m.SgBoardPreview })));

export function LazySgScene(props: SgSceneProps) {
  const fallback = <div className="scene-fallback">3D-Ansicht nicht verfügbar</div>;
  return (
    <SceneBoundary fallback={fallback}>
      <SceneLoading />
      <Suspense fallback={null}>
        <SgSceneImpl {...props} />
      </Suspense>
    </SceneBoundary>
  );
}

/** Decorative rotating Stadtgold board for the lobby backdrop. */
export function LazySgBoardPreview() {
  return (
    <SceneBoundary fallback={null}>
      <Suspense fallback={null}>
        <div className="board-fade">
          <SgBoardPreviewImpl />
        </div>
      </Suspense>
    </SceneBoundary>
  );
}
