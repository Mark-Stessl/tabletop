// Decorative, non-interactive board for the lobby / landing background: slow auto-rotation.

import { SCENE_DPR } from './quality';
import { useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { COLORS, type Color } from '@tabletop/shared';
import { SceneAnimator, type Pieces } from './animator';
import { viewAzimuth } from './layout';
import { AnimatorDriver, CameraRig, Stage } from './Stage';
import { Piece } from './Piece';
import { Dice } from './Dice';
import { PreviewWarmup } from './SceneReady';

export interface BoardPreviewProps {
  /** colours whose pieces stand on the board (default: all four) */
  players?: Color[];
  /** shaders compiled and a few frames drawn */
  onReady?: () => void;
  /** false: kept alive behind another game's backdrop, paused */
  active?: boolean;
}

/** A plausible mid-game arrangement so the preview doesn't look empty. */
function demoPieces(): Pieces {
  return {
    orange: [],
    purple: [],
    red: [6, 23, -1, -1],
    blue: [3, -1, -1, 41],
    green: [14, -1, -1, -1],
    yellow: [9, 30, -1, 43],
  };
}

export function BoardPreview({ players = [...COLORS], onReady, active = true }: BoardPreviewProps) {
  const animator = useMemo(() => {
    const a = new SceneAnimator(demoPieces());
    a.diceValue = 6;
    return a;
  }, []);
  useEffect(() => animator.setTruth(demoPieces()), [animator]);

  return (
    <Canvas
      frameloop="never"
      shadows
      dpr={SCENE_DPR}
      camera={{ fov: 38, near: 0.1, far: 200, position: [0, 14, 14] }}
      gl={{ antialias: true }}
      style={{ width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <AnimatorDriver animator={animator} />
      <Stage />
      {players.map((c) =>
        [0, 1, 2, 3].map((i) => <Piece key={`${c}-${i}`} color={c} index={i} animator={animator} />),
      )}
      <Dice animator={animator} azimuth={viewAzimuth('yellow')} />
      <CameraRig azimuth={viewAzimuth('yellow')} interactive={false} autoRotate />
      <PreviewWarmup active={active} onReady={onReady} />
    </Canvas>
  );
}
