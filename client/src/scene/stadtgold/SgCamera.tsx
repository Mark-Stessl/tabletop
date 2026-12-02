// Camera for the Stadtgold table: an angled overview from the local player's seat. The distance is
// solved from the board's bounds and the viewport so the whole board (and tokens standing on its
// edge) fits between the HUD bars on any screen; orbiting is allowed within limits, panning is not.
// Same approach as ../framing.ts (kept separate so this chunk doesn't pull in the Mensch dice).

import { useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { BOARD_SIZE, BOARD_TOP, HALF, PRINT_Y, TOKEN_H, fromViewer, type Vec3 } from './geometry';

const B = BOARD_SIZE / 2;
const TOP = PRINT_Y + TOKEN_H;

/** points that must stay in view from the seat (viewer on +z) */
const SEAT_POINTS: Vec3[] = [
  [-B, BOARD_TOP, -B],
  [B, BOARD_TOP, -B],
  [-B, 0, B],
  [B, 0, B],
  [-HALF, TOP, -HALF],
  [HALF, TOP, -HALF],
  [-HALF, TOP, HALF],
  [HALF, TOP, HALF],
];
/** preview: the board's corner circle, so every angle fits while it turns */
const ORBIT_POINTS: Vec3[] = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  const r = B * Math.SQRT2;
  return [Math.cos(a) * r, BOARD_TOP, Math.sin(a) * r] as Vec3;
});

export interface Insets {
  top: number;
  bottom: number;
}

/** default HUD space to keep free (px) */
export function defaultInsets(width: number): Insets {
  return width <= 640 ? { top: 64, bottom: 150 } : { top: 56, bottom: 132 };
}

interface FitInput {
  points: Vec3[];
  elev: number;
  fovDeg: number;
  aspect: number;
  heightFrac: number;
  targetY: number;
  solveTarget: boolean;
  margin?: number;
}

/** Smallest distance (and a target shift that centres the content vertically) so all points fit. */
function fitCamera({ points, elev, fovDeg, aspect, heightFrac, targetY, solveTarget, margin = 0.03 }: FitInput) {
  const tv = Math.tan((fovDeg * Math.PI) / 360);
  const th = tv * aspect;
  const se = Math.sin(elev);
  const ce = Math.cos(elev);
  const ax = 1 - margin;
  const ay = heightFrac * (1 - margin);
  let dist = 25;
  let tz = 0;
  for (let it = 0; it < 14; it++) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let behind = false;
    for (const [px, py, pz] of points) {
      const ry = py - (targetY + dist * se);
      const rz = pz - (tz + dist * ce);
      const depth = -(ry * se + rz * ce);
      if (depth <= 0.1) {
        behind = true;
        break;
      }
      const x = px / (depth * th);
      const y = (ry * ce - rz * se) / (depth * tv);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    if (behind) {
      dist *= 1.5;
      continue;
    }
    const k = Math.max(Math.max(-minX, maxX) / ax, (maxY - minY) / 2 / ay);
    if (solveTarget) tz -= (((maxY + minY) / 2) * dist * tv) / se;
    dist *= k;
  }
  return { dist, targetZ: tz };
}

const TARGET_Y = 0.3;
const MIN_POLAR = 0.1;
const MAX_POLAR = 1.2;

export interface SgCameraProps {
  /** seat azimuth the camera looks from (see geometry.seatAzimuth) */
  azimuth: number;
  interactive?: boolean;
  autoRotate?: boolean;
  insets?: Insets;
}

export function SgCamera({ azimuth, interactive = true, autoRotate = false, insets }: SgCameraProps) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);

  const W = Math.max(1, size.width);
  const H = Math.max(1, size.height);
  const aspect = W / H;
  const portrait = aspect < 0.9;
  const fov = portrait ? 34 : 36;
  const elev = THREE.MathUtils.degToRad(portrait ? 56 : 52);
  const ins = autoRotate ? { top: 0, bottom: 0 } : (insets ?? defaultInsets(W));
  const free = Math.max(H * 0.45, H - ins.top - ins.bottom);
  const heightFrac = free / H;
  const offsetY = autoRotate ? 0 : (H - free) / 2 - ins.top;

  const fit = useMemo(
    () =>
      fitCamera({
        points: autoRotate ? ORBIT_POINTS : SEAT_POINTS,
        elev,
        fovDeg: fov,
        aspect,
        heightFrac,
        targetY: TARGET_Y,
        solveTarget: !autoRotate,
      }),
    [autoRotate, elev, fov, aspect, heightFrac],
  );
  const { dist } = fit;
  const target = useMemo(() => {
    const [x, z] = fromViewer(0, fit.targetZ, azimuth);
    return new THREE.Vector3(x, TARGET_Y, z);
  }, [azimuth, fit.targetZ]);

  // centre the picture in the free area between the HUD bars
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
    camera.far = 250;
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

  // plain resizes keep the user's orbit angle, only refit target and distance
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
      maxPolarAngle={MAX_POLAR}
      minDistance={dist * (autoRotate ? 0.6 : 0.55)}
      maxDistance={dist * (autoRotate ? 1.35 : 1.45)}
      autoRotate={autoRotate}
      autoRotateSpeed={0.35}
    />
  );
}
