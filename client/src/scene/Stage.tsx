import { useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Board, Table } from './Board';
import type { SceneAnimator } from './animator';
import { fromViewerSpace } from './layout';
import { ORBIT_POINTS, SEAT_POINTS, fitCamera, hudInsets } from './framing';


const BG = '#16100c';

/** Table, board, lighting. Environment is built from Lightformers so it needs no network. */
export function Stage() {
  return (
    <>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 32, 75]} />
      <Environment resolution={128} frames={1} environmentIntensity={0.9}>
        {/* large warm ceiling softbox */}
        <Lightformer form="rect" intensity={2.4} color="#fff0da" position={[0, 9, 0]} scale={[12, 12, 1]} />
        {/* window light from one side, cooler fill from the other */}
        <Lightformer form="rect" intensity={1.6} color="#ffe2bd" position={[-10, 4, 3]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={0.7} color="#d6e4ff" position={[10, 3, -4]} scale={[8, 3, 1]} />
        {/* small round lamp for crisp highlights on glossy pieces */}
        <Lightformer form="circle" intensity={3} color="#ffffff" position={[3, 6, 8]} scale={2} />
        {/* dim warm floor bounce */}
        <Lightformer form="rect" intensity={0.25} color="#6b4428" position={[0, -6, 0]} scale={[20, 20, 1]} />
      </Environment>
      <ambientLight intensity={0.12} />
      <directionalLight
        castShadow
        position={[-6, 14, 5]}
        intensity={1.5}
        color="#fff1dc"
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-radius={4}
      >
        <orthographicCamera attach="shadow-camera" args={[-10, 10, 10, -10, 1, 40]} />
      </directionalLight>
      <Table />
      <Board />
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
}

const TARGET_Y = 0.3;

/**
 * Perspective camera angled over the board, turned to `azimuth`. The distance is solved from the
 * board's bounds and the viewport (see ./framing.ts) so the board, all pieces and the die always fit
 * between the HUD bars, on any screen. A view offset centres the picture in that free area.
 * Orbiting is allowed, but never closer than the fitted distance for the current angle.
 */
export function CameraRig({ azimuth, interactive = true, autoRotate = false }: CameraRigProps) {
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
  const elev = THREE.MathUtils.degToRad(portrait ? 50 : 50);
  const insets = autoRotate ? { top: 0, bottom: 0 } : hudInsets(W);
  const free = Math.max(H * 0.45, H - insets.top - insets.bottom);
  const heightFrac = free / H;
  // positive = picture moves up: the centre of the free area sits above the canvas centre
  const offsetY = autoRotate ? 0 : (H - free) / 2 - insets.top;

  const fit = useMemo(
    () =>
      fitCamera({
        points: autoRotate ? ORBIT_POINTS : SEAT_POINTS,
        elev,
        fovDeg: fov,
        aspect,
        heightFrac,
        targetY: TARGET_Y,
        targetZ: 0,
        solveTarget: !autoRotate,
      }),
    [autoRotate, elev, fov, aspect, heightFrac],
  );
  const { dist } = fit;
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
    camera.near = 0.1;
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
  useLayoutEffect(() => {
    if (firstFit.current) {
      firstFit.current = false;
      return;
    }
    const c = controls.current;
    const pivot = c ? c.target : target;
    const dir = camera.position.clone().sub(pivot);
    if (dir.lengthSq() === 0) return;
    camera.position.copy(target).add(dir.setLength(dist));
    if (c) {
      c.target.copy(target);
      c.update();
    }
  }, [dist, target, camera]);

  // keep the whole board in view while orbiting: the zoom range follows the current angle
  const lastAngles = useRef({ polar: NaN, az: NaN });
  useFrame(() => {
    const c = controls.current;
    if (!c || autoRotate) return;
    const polar = c.getPolarAngle();
    const az = c.getAzimuthalAngle();
    const prev = lastAngles.current;
    if (Math.abs(polar - prev.polar) < 1e-4 && Math.abs(az - prev.az) < 1e-4) return;
    prev.polar = polar;
    prev.az = az;
    const minDist = fitCamera({
      points: SEAT_POINTS,
      yaw: azimuth - az,
      elev: Math.PI / 2 - polar,
      fovDeg: fov,
      aspect,
      heightFrac,
      targetY: TARGET_Y,
      targetZ: fit.targetZ,
    }).dist;
    c.minDistance = minDist;
    c.maxDistance = minDist * 1.35;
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
      minPolarAngle={0.12}
      maxPolarAngle={1.18}
      minDistance={dist * (autoRotate ? 0.55 : 1)}
      maxDistance={dist * 1.35}
      autoRotate={autoRotate}
      autoRotateSpeed={0.35}
    />
  );
}
