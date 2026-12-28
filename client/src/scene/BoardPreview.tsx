// Decorative, non-interactive board for the lobby / landing background: slow auto-rotation.

import { SCENE_DPR } from './quality';
import { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { boardColors, type BoardSize, type Color } from '@tabletop/shared';
import { SceneAnimator, type Pieces } from './animator';
import { viewAzimuth } from './layout';
import { setMnHarbour } from './mnMap';
import { AnimatorDriver, CameraRig, Stage } from './Stage';
import { Piece } from './Piece';
import { Dice } from './Dice';
import { PreviewWarmup } from './SceneReady';

export interface BoardPreviewProps {
  /** colours whose pieces stand on the board (default: all four) */
  players?: Color[];
  /** the board the lobby has picked */
  board?: BoardSize;
  /** the harbour town instead of the sea chart */
  harbour?: boolean;
  /** shaders compiled and a few frames drawn */
  onReady?: () => void;
  /** false: kept alive behind another game's backdrop, paused */
  active?: boolean;
}

/** A plausible mid-game arrangement so the preview doesn't look empty. */
function demoPieces(): Pieces {
  return {
    red: [6, 23, -1, -1],
    blue: [3, -1, -1, 41],
    orange: [17, -1, -1, -1],
    green: [14, -1, -1, -1],
    yellow: [9, 30, -1, 43],
    purple: [34, -1, -1, -1],
  };
}

/** how long the old board takes to fade before the other one is laid on the table */
const SWAP_MS = 350;

export function BoardPreview({ players, board = 4, harbour = false, onReady, active = true }: BoardPreviewProps) {
  // switching boards: fade out, swap, fade back in
  const [shown, setShown] = useState(board);
  const [town, setTown] = useState(harbour);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const swap = board !== shown || harbour !== town;
    if (swap) setVisible(false);
    const t = setTimeout(() => (swap ? (setShown(board), setTown(harbour)) : setVisible(true)), swap ? SWAP_MS : 120);
    return () => clearTimeout(t);
  }, [board, shown, harbour, town]);
  if (active) setMnHarbour(town);
  const animator = useMemo(() => {
    const a = new SceneAnimator(demoPieces(), shown);
    a.diceValue = 6;
    return a;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, town]);
  const colors = boardColors(shown);
  const seated = (players ?? colors).filter((c) => colors.includes(c));

  return (
    <div className={`size-full [transition:opacity_350ms_var(--ease-out),scale_450ms_var(--ease-out)] ${visible ? 'opacity-100' : 'opacity-0 scale-[0.96]'}`}>
    <Canvas
      frameloop="never"
      shadows
      dpr={SCENE_DPR}
      camera={{ fov: 38, near: 0.1, far: 200, position: [0, 14, 14] }}
      gl={{ antialias: true }}
      style={{ width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <AnimatorDriver animator={animator} />
      <Stage key={String(town)} board={shown} azimuth={viewAzimuth('yellow', shown)} />
      {seated.map((c) =>
        [0, 1, 2, 3].map((i) => <Piece key={`${town}-${shown}-${c}-${i}`} color={c} index={i} animator={animator} />),
      )}
      <Dice animator={animator} azimuth={viewAzimuth('yellow')} />
      <CameraRig azimuth={viewAzimuth('yellow')} board={shown} interactive={false} autoRotate />
      <PreviewWarmup active={active} onReady={onReady} />
    </Canvas>
    </div>
  );
}
