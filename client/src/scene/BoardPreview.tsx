// Decorative, non-interactive board for the lobby / landing background: slow auto-rotation.

import { SCENE_DPR } from './quality';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { boardColors, type BoardSize, type Color } from '@tabletop/shared';
import { SceneAnimator, type Pieces } from './animator';
import { viewAzimuth } from './layout';
import { setMnHarbour } from './mnMap';
import { compiled, Unveil, usePrepared } from './bites';
import { SeaBoard } from './Board';
import { HarbourTown, Lamp } from './harbour/Harbour';
import { layHarbour } from './harbour/build';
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

/**
 * The sea chart and the harbour town, only one of them in sight. The other one is got ready in the background, so
 * that changing over costs no time. `onLaid` tells which board size the town is ready for, `onUp` that all is drawn.
 */
function Boards({ board, next, town, want, ahead, onLaid, onUp }: { board: BoardSize; next: BoardSize; town: boolean; want: boolean; ahead: boolean; onLaid: (board: BoardSize) => void; onUp: (what: string) => void }) {
  const { gl, scene, camera } = useThree();
  const azimuth = viewAzimuth('yellow', board);
  const built = usePrepared(town || want || ahead ? String(next) : null, () => layHarbour(next, viewAzimuth('yellow', next)));
  useEffect(() => {
    if (built) onLaid(+built.key as BoardSize);
  }, [built, onLaid]);
  const sea = !town || ahead;
  useEffect(() => {
    if (sea && town) void compiled(gl, scene, camera, scene);
  }, [sea, town, board, gl, scene, camera]);
  const up = useCallback(() => onUp(`${board}-${town}`), [onUp, board, town]);
  const lies = built && +built.key === board ? built.it : null;
  return (
    <>
      {sea && <SeaBoard key={board} board={board} azimuth={azimuth} visible={!town} />}
      <Lamp town={town ? lies : null} board={board} />
      {lies && <HarbourTown town={lies} board={board} visible={town} />}
      {town ? lies && <Unveil key={`town-${board}`} group={lies.group} onDone={up} /> : <Up key={`sea-${board}`} onDone={up} />}
    </>
  );
}
/** after a few drawn frames */
function Up({ onDone }: { onDone: () => void }) {
  const n = useRef(0);
  useFrame(() => {
    if (++n.current === 3) onDone();
  });
  return null;
}

/** how long the old board takes to fade before the other one is laid on the table */
const SWAP_MS = 350;

export function BoardPreview({ players, board = 4, harbour = false, onReady, active = true }: BoardPreviewProps) {
  // switching boards: fade out, swap, fade back in
  const [shown, setShown] = useState(board);
  const [town, setTown] = useState(harbour);
  const [visible, setVisible] = useState(true);
  /** the board size the harbour town is ready for, and what is completely drawn */
  const [laid, setLaid] = useState<BoardSize | null>(null);
  const [up, setUp] = useState('');
  const swap = board !== shown || harbour !== town;
  const waits = harbour && laid !== board;
  useEffect(() => {
    if (!swap) return setVisible(up === `${shown}-${town}`);
    setVisible(false);
  }, [swap, up, shown, town]);
  const [faded, setFaded] = useState(false);
  useEffect(() => {
    if (!swap) return setFaded(false);
    const t = setTimeout(() => setFaded(true), SWAP_MS);
    return () => clearTimeout(t);
  }, [swap]);
  useEffect(() => {
    if (swap && faded && !waits) (setShown(board), setTown(harbour));
  }, [swap, faded, waits, board, harbour]);
  /** the board out of sight is only prepared once the first one has been up for a while */
  const [ahead, setAhead] = useState(false);
  useEffect(() => {
    if (!up || !active) return;
    const t = setTimeout(() => setAhead(true), 900);
    return () => clearTimeout(t);
  }, [up, active]);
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
    <div data-away={!visible || undefined} className={`size-full [transition:opacity_350ms_var(--ease-out)] ${visible ? 'opacity-100' : 'opacity-0'}`}>
    <Canvas
      frameloop="never"
      shadows
      dpr={SCENE_DPR}
      camera={{ fov: 38, near: 0.1, far: 200, position: [0, 14, 14] }}
      gl={{ antialias: true }}
      style={{ width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <AnimatorDriver animator={animator} />
      <Stage board={shown} azimuth={viewAzimuth('yellow', shown)}>
        <Boards board={shown} next={board} town={town} want={harbour} ahead={ahead} onLaid={setLaid} onUp={setUp} />
      </Stage>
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
