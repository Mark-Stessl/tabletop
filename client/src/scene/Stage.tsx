import { useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Board, Table } from './Board';
import type { SceneAnimator } from './animator';
import { trayLoop } from './harbour/plan';
import { fromViewerSpace, type Vec3 } from './layout';
import { topFit } from './topDown';
import { HEX_SEAT_POINTS, HEX_TOWN_POINTS, ORBIT_POINTS, SEAT_POINTS, TOWN_POINTS, fitCamera, hudInsets } from './framing';
import { setDiceBoard } from './dice/constants';
import { mnHarbour } from './mnMap';
import type { BoardSize } from '@tabletop/shared';
import { roomReach } from './room/dims';


const BG = '#16100c';
const FOG = '#2a1d14';

/**
 * Room with the game table, board, lighting. Environment is built from Lightformers so it needs
 * no network. `children`: what lies on the table instead of the board of the match.
 */
export function Stage({ board = 4, actions = false, azimuth = 0, children }: { board?: BoardSize; actions?: boolean; azimuth?: number; children?: ReactNode }) {
  setDiceBoard(board, mnHarbour());
  return (
    <>
      <color attach="background" args={[BG]} />
      {/* gentle depth falloff toward the far corners of the room */}
      <fog attach="fog" args={[FOG, 70, 240]} />
      {/* reflections of a warm room: window behind the far side, lamps, cream walls, oak floor */}
      <Environment resolution={128} frames={1} environmentIntensity={0.8}>
        <color attach="background" args={['#2c1f15']} />
        <Lightformer form="rect" intensity={3} color="#ffe6c2" position={[1, 5, -10]} scale={[8, 7, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#fff0dc" position={[0, 10, 0]} scale={[14, 14, 1]} />
        <Lightformer form="rect" intensity={0.35} color="#ecd8bd" position={[-11, 2, 0]} scale={[16, 8, 1]} />
        <Lightformer form="rect" intensity={0.35} color="#ecd8bd" position={[11, 2, 0]} scale={[16, 8, 1]} />
        <Lightformer form="circle" intensity={5} color="#ffb05a" position={[10, 2, -1]} scale={1.2} />
        <Lightformer form="rect" intensity={1.2} color="#ffaa55" position={[-10, 4, 0]} scale={[10, 1, 1]} />
        {/* small round lamp for crisp highlights on glossy pieces */}
        <Lightformer form="circle" intensity={2.2} color="#fff6e8" position={[3, 6, 8]} scale={2} />
        <Lightformer form="rect" intensity={0.4} color="#8a5a36" position={[0, -6, 0]} scale={[20, 20, 1]} />
      </Environment>
      <hemisphereLight args={['#ffe9cc', '#5a3a22', 0.26]} />
      {/* golden late-afternoon sun from the window side: the one shadow caster, sized to the table */}
      <directionalLight
        castShadow
        position={[-12, 40, -34]}
        intensity={2}
        color="#ffdcb0"
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      >
        <orthographicCamera attach="shadow-camera" args={[-28, 28, 28, -28, 10, 110]} />
      </directionalLight>
      <Table />
      {children ?? <Board key={board} board={board} actions={actions} azimuth={azimuth} />}
    </>
  );
}

/** Advances the animation timeline; render it before pieces/dice so it runs first each frame. */
export function AnimatorDriver({ animator }: { animator: SceneAnimator }) {
  useFrame((state) => animator.update(state.clock.elapsedTime * 1000));
  return null;
}

interface CameraRigProps {
  azimuth: number;
  interactive?: boolean;
  autoRotate?: boolean;
  board?: BoardSize;
}

const TARGET_Y = 0.3;
// orbit range from straight above to a low look across the room
const MIN_POLAR = 0.12;
const MAX_POLAR = 1.25;
/** how close a pinch may go, as a share of the fitted distance */
const ZOOM_IN = 0.5;

/**
 * Perspective camera angled over the board, turned to `azimuth`. The distance is solved from the
 * board's bounds and the viewport (see ./framing.ts) so the board, all pieces and the die always fit
 * between the HUD bars, on any screen. A view offset centres the picture in that free area.
 * Orbiting is allowed, but never closer than the fitted distance for the current angle.
 */
export function CameraRig({ azimuth, interactive = true, autoRotate = false, board = 4 }: CameraRigProps) {
  const town = mnHarbour();
  const seatPoints = useMemo(() => town ? [...(board === 6 ? HEX_TOWN_POINTS : TOWN_POINTS), ...trayLoop(board, 24).map(([x, z]): Vec3 => [x, 0.3, z])] : board === 6 ? HEX_SEAT_POINTS : SEAT_POINTS, [board, town]);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);

  const W = Math.max(1, size.width);
  const H = Math.max(1, size.height);
  const aspect = W / H;
  const portrait = aspect < 0.9;
  // portrait screens are width-bound: a narrower lens (less flare at the near edge) and a flatter
  // angle (board stands taller) let the board grow into the spare height
  const fov = portrait ? 32 : 36;
  // steeper over the harbour town, so that the houses in front never hide the quay
  const elev = THREE.MathUtils.degToRad(town ? 58 : 50);
  const insets = autoRotate ? { top: 0, bottom: 0 } : hudInsets(W);
  const free = Math.max(H * 0.45, H - insets.top - insets.bottom);
  const heightFrac = free / H;
  // positive = picture moves up: the centre of the free area sits above the canvas centre
  const offsetY = autoRotate ? 0 : (H - free) / 2 - insets.top;

  const fit = useMemo(
    () =>
      fitCamera({
        points: autoRotate ? ORBIT_POINTS : seatPoints,
        elev,
        fovDeg: fov,
        aspect,
        heightFrac,
        targetY: TARGET_Y,
        targetZ: 0,
        solveTarget: !autoRotate,
      }),
    [autoRotate, elev, fov, aspect, heightFrac, seatPoints],
  );
  const { dist } = fit;
  // the view from straight above: looks at the board's exact middle, distance fits the board, the pieces
  // in the bases and the die into the free area between the HUD bars
  const topDist = useMemo(
    () => fitCamera({ points: seatPoints, elev: Math.PI / 2 - 0.06, fovDeg: fov, aspect, heightFrac, targetY: TARGET_Y, targetZ: 0 }).dist,
    [fov, aspect, heightFrac, seatPoints],
  );
  useEffect(() => {
    if (autoRotate) return;
    topFit.current = { target: [0, TARGET_Y, 0], dist: topDist };
    return () => {
      topFit.current = null;
    };
  }, [topDist, autoRotate]);
  const target = useMemo(
    () => new THREE.Vector3(...fromViewerSpace([0, TARGET_Y, fit.targetZ], azimuth)),
    [azimuth, fit.targetZ],
  );

  // shift the projection so the picture is centred between the top bar and the bottom HUD
  useLayoutEffect(() => {
    camera.aspect = W / H;
    if (offsetY !== 0) camera.setViewOffset(W, H, 0, offsetY, W, H);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }, [camera, W, H, offsetY]);
  useEffect(
    () => () => {
      camera.clearViewOffset();
    },
    [camera],
  );

  // full reset when the seat changes or the layout flips between portrait and landscape
  useLayoutEffect(() => {
    camera.fov = fov;
    // the camera is never closer than a few units: a farther near plane keeps depth precise on phones
    camera.near = 0.5;
    camera.far = 200;
    camera.updateProjectionMatrix();
    const horiz = dist * Math.cos(elev);
    camera.position.set(Math.sin(azimuth) * horiz, dist * Math.sin(elev), Math.cos(azimuth) * horiz).add(target);
    camera.lookAt(target);
    const c = controls.current;
    if (c) {
      c.target.copy(target);
      c.update();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [azimuth, fov, elev, camera]);

  // on plain resizes keep the user's orbit angle, only refit target and distance
  const firstFit = useRef(true);
  const lastDist = useRef(dist);
  useLayoutEffect(() => {
    const prevDist = lastDist.current;
    lastDist.current = dist;
    if (firstFit.current) {
      firstFit.current = false;
      return;
    }
    const c = controls.current;
    const pivot = c ? c.target : target;
    const dir = camera.position.clone().sub(pivot);
    if (dir.lengthSq() === 0) return;
    // keep the player's own zoom: scale it with the new fit instead of snapping back to the fitted
    // distance (on phones the address bar coming and going resizes the canvas all the time)
    camera.position.copy(target).add(dir.setLength(dir.length() * (dist / prevDist)));
    if (c) {
      c.target.copy(target);
      c.update();
    }
  }, [dist, target, camera]);

  // keep the whole board in view while orbiting: the zoom range follows the current angle, and the
  // camera never leaves the room (walls, ceiling): too-low angles that would need it are blocked
  const lastAngles = useRef({ polar: NaN, az: NaN, d: NaN });
  // props re-applied on a re-render (resize) override the dynamic limits: recompute them
  useLayoutEffect(() => {
    lastAngles.current.polar = NaN;
  });
  // before the first frame: sensible limits (the frame loop refines them)
  useLayoutEffect(() => {
    const c = controls.current;
    if (!c || autoRotate) return;
    c.maxPolarAngle = MAX_POLAR;
    c.minDistance = dist * ZOOM_IN;
    c.maxDistance = dist * 1.6;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRotate]);
  const lookDir = useMemo(() => new THREE.Vector3(), []);
  // the zoom limits glide to their new values instead of jumping: seen from straight above the
  // azimuth swings with every tiny move, and a hard clamp that follows it made the board twitch
  const goal = useRef({ min: NaN, max: NaN });
  const limitsSet = useRef(false);
  useFrame(() => {
    const c = controls.current;
    if (!c) return;
    const g = goal.current;
    if (!Number.isNaN(g.min)) {
      const k = 0.12;
      c.minDistance += Math.abs(g.min - c.minDistance) < 1e-3 ? g.min - c.minDistance : (g.min - c.minDistance) * k;
      c.maxDistance += Math.abs(g.max - c.maxDistance) < 1e-3 ? g.max - c.maxDistance : (g.max - c.maxDistance) * k;
    }
    const polar = c.getPolarAngle();
    const az = c.getAzimuthalAngle();
    const d = camera.position.distanceTo(c.target);
    const prev = lastAngles.current;
    if (Math.abs(polar - prev.polar) < 1e-4 && Math.abs(az - prev.az) < 1e-4 && Math.abs(d - prev.d) < 1e-3) return;
    prev.polar = polar;
    prev.az = az;
    prev.d = d;
    const reachAt = (p: number) =>
      roomReach(c.target, lookDir.set(Math.sin(p) * Math.sin(az), Math.cos(p), Math.sin(p) * Math.cos(az)));
    if (autoRotate) {
      g.max = Math.min(dist * 1.35, reachAt(polar));
      g.min = Math.min(dist * 0.55, g.max);
      return;
    }
    const need = (p: number) =>
      fitCamera({
        points: seatPoints,
        yaw: azimuth - az,
        elev: Math.PI / 2 - p,
        fovDeg: fov,
        aspect,
        heightFrac,
        targetY: TARGET_Y,
        targetZ: fit.targetZ,
      }).dist;
    // tilting lower stops where the room would force the camera closer: it never zooms in by itself
    const fits = (p: number) => Math.max(need(p), d) <= reachAt(p);
    let maxPolar = MAX_POLAR;
    if (!fits(MAX_POLAR)) {
      let lo = MIN_POLAR;
      let hi = MAX_POLAR;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) lo = mid;
        else hi = mid;
      }
      maxPolar = Math.max(lo, Math.min(polar, MAX_POLAR));
    }
    c.maxPolarAngle = maxPolar;
    const p = Math.min(polar, maxPolar);
    const minDist = need(p);
    const reach = reachAt(p);
    // pinch in up to about twice as close as the fitted view (small phone screens need it), out to 1.6x
    g.min = Math.min(minDist * ZOOM_IN, reach);
    g.max = Math.min(minDist * 1.6, reach);
    if (!limitsSet.current) {
      limitsSet.current = true;
      c.minDistance = g.min;
      c.maxDistance = g.max;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={target}
      enablePan={false}
      enableRotate={interactive}
      enableZoom={interactive}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.55}
      zoomSpeed={0.6}
      minPolarAngle={MIN_POLAR}
      // in a game the limits are only ever set in the frame loop below: as props, every re-render
      // (each move of a piece) put them back to the defaults for a frame, and the camera snapped
      {...(autoRotate ? { maxPolarAngle: MAX_POLAR, minDistance: dist * 0.55, maxDistance: dist * 1.35 } : null)}
      autoRotate={autoRotate}
      autoRotateSpeed={0.35}
    />
  );
}
