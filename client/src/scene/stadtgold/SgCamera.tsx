// Camera for the Stadtgold table: an angled overview from the local player's seat. The distance is
// solved from the board's bounds and the viewport so the whole board (and tokens standing on its
// edge) fits between the HUD bars on any screen; orbiting is allowed within limits, panning is not.
// Same approach as ../framing.ts (kept separate so this chunk doesn't pull in the Mensch dice).
// In the attic (`room`) the orbit and zoom range is wider so players can look around the room, and
// the distance is clamped every frame against the attic shape (walls, roof slopes and beams, tall
// furniture, pendant lamps; see ./room/bounds.ts). Named presets for stage 4: CAMERA_PRESETS.

import { useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { BOARD_K, BOARD_SIZE, BOARD_TOP, CITY_SOLIDS, HALF, HOUSE_SOLIDS, LANDMARK_SOLIDS, PIGGY_SOLID, PRINT_Y, TOKEN_H, fromViewer, type Vec3 } from './geometry';
import { atticRange } from './room/bounds';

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
  // the tall landmarks and towers on the far side stay in the picture too
  [-4.6 * BOARD_K, PRINT_Y + 3.6 * BOARD_K, -4.6 * BOARD_K],
  [4.6 * BOARD_K, PRINT_Y + 3.6 * BOARD_K, -4.6 * BOARD_K],
];

/** boxes the camera must not enter (city buildings, street landmarks, house strips): x, z, half w, half d, top, yaw */
const SOLIDS = [...CITY_SOLIDS, ...LANDMARK_SOLIDS, ...HOUSE_SOLIDS, PIGGY_SOLID];
/** lift a camera that sank into a building to just above its roof */
function clearOfBuildings(p: THREE.Vector3): boolean {
  let moved = false;
  for (const { x, z, hw, hd, top, yaw } of SOLIDS) {
    if (p.y > top + 0.25) continue;
    const dx = p.x - x;
    const dz = p.z - z;
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    if (Math.abs(dx * c - dz * sn) < hw + 0.15 && Math.abs(dx * sn + dz * c) < hd + 0.15) {
      p.y = top + 0.25;
      moved = true;
    }
  }
  return moved;
}
/** how low (polar angle) the camera swings while it follows a walking figure: a cinematic street view */
const ARRIVE_POLAR = 0.98;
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
/** free camera: how close it may get (street level in the little city), how low it may tilt,
 * how far the look-at point may wander, and the keyboard pan speed (fraction of the distance / s) */
/** free camera: from straight down to a little above the horizon */
const FREE_MAX_POLAR = 1.85;
const FREE_REACH = 12;
const FREE_KEY_SPEED = 0.9;
/** free camera: the orbit pivot sits this close in front of the lens, so dragging looks around from where you are */
const FLY_D = 0.4;
const MIN_POLAR = 0.1;
const MAX_POLAR = 1.2;
/** in the attic: a lower look across the room, closer and farther zoom */
const ROOM_MAX_POLAR = 1.32;
/** in the attic: straight down is allowed (passes between the two pendant lamps) */
const ROOM_MIN_POLAR = 0.08;
/**
 * In the attic the fitted distance must leave room under the collar beams: narrow portrait
 * screens get a wider lens instead of backing the camera into the roof.
 */
const ROOM_FIT_MAX = 46;
const ROOM_FOV_MAX = 54;
const ZOOM = {
  plain: { seat: [0.55, 1.45], orbit: [0.6, 1.35] },
  room: { seat: [0.5, 1.9], orbit: [0.6, 1.5] },
} as const;

// ---- presets (stage 4: camera buttons) ----------------------------------------------------------

export type CameraPresetName = 'overview' | 'topDown' | 'roomOverview';

export interface CameraPreset {
  /** angle from straight down (OrbitControls polar angle); null = the seat camera's default */
  polar: number | null;
  /** turn relative to the seat azimuth (radians) */
  azOffset: number;
  /** multiple of the fitted board distance (clamped to the room) */
  distScale: number;
}

export const CAMERA_PRESETS: Record<CameraPresetName, CameraPreset> = {
  /** the default angled view from the local seat */
  overview: { polar: null, azOffset: 0, distScale: 1 },
  /** straight down onto the board */
  topDown: { polar: ROOM_MIN_POLAR + 0.04, azOffset: 0, distScale: 1.12 },
  /** pulled back and turned a little, showing the board with the room around it */
  roomOverview: { polar: 1.02, azOffset: 0.6, distScale: 1.85 },
};

export interface PresetInput {
  /** seat azimuth (geometry.seatAzimuth) */
  azimuth: number;
  /** orbit target (the controls' target) */
  target: THREE.Vector3;
  /** fitted board distance for the default view (SgCamera computes it) */
  fitDist: number;
  /** default polar angle of the seat view */
  defaultPolar: number;
  /** clamp against the attic */
  room?: boolean;
}

/** Camera position for a preset; animate the camera there and keep the controls' target. */
export function cameraPresetPose(name: CameraPresetName, { azimuth, target, fitDist, defaultPolar, room = true }: PresetInput) {
  const p = CAMERA_PRESETS[name];
  const polar = p.polar ?? defaultPolar;
  const az = azimuth + p.azOffset;
  const dir = new THREE.Vector3(Math.sin(polar) * Math.sin(az), Math.cos(polar), Math.sin(polar) * Math.cos(az));
  let dist = fitDist * p.distScale;
  if (room) {
    const [lo, hi] = atticRange(target, dir);
    dist = Math.min(Math.max(dist, lo), hi);
  }
  return { position: target.clone().addScaledVector(dir, dist), target: target.clone() };
}

export interface SgCameraProps {
  /** seat azimuth the camera looks from (see geometry.seatAzimuth) */
  azimuth: number;
  interactive?: boolean;
  autoRotate?: boolean;
  insets?: Insets;
  /** inside the attic: wider orbit/zoom, clamped against the room */
  room?: boolean;
  /** camera view chosen in the HUD; the camera flies there whenever view or viewNonce changes */
  view?: CameraView;
  viewNonce?: number;
  /** slow automatic orbit around the board */
  cinematic?: boolean;
  /** 'follow' view: where the active figure is right now */
  followPos?: () => THREE.Vector3 | null;
  /** 'mine' view: the local player's figure */
  minePos?: () => THREE.Vector3 | null;
  /** the figure that is walking right now (null = nobody); the camera zooms along unless in free mode */
  moverPos?: () => THREE.Vector3 | null;
  /** follow walking figures automatically */
  autoZoom?: boolean;
}

export type CameraView = CameraPresetName | 'follow' | 'mine' | 'free';

export function SgCamera({
  azimuth,
  interactive = true,
  autoRotate = false,
  insets,
  room = false,
  view,
  viewNonce = 0,
  cinematic = false,
  followPos,
  minePos,
  moverPos,
  autoZoom = true,
}: SgCameraProps) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);

  const W = Math.max(1, size.width);
  const H = Math.max(1, size.height);
  const aspect = W / H;
  const portrait = aspect < 0.9;
  const baseFov = portrait ? 34 : 36;
  const elev = THREE.MathUtils.degToRad(portrait ? 56 : 52);
  const ins = autoRotate ? { top: 0, bottom: 0 } : (insets ?? defaultInsets(W));
  const free = Math.max(H * 0.45, H - ins.top - ins.bottom);
  const heightFrac = free / H;
  const offsetY = autoRotate ? 0 : (H - free) / 2 - ins.top;

  const fit = useMemo(() => {
    const run = (fovDeg: number) => ({
      fov: fovDeg,
      ...fitCamera({
        points: autoRotate ? ORBIT_POINTS : SEAT_POINTS,
        elev,
        fovDeg,
        aspect,
        heightFrac,
        targetY: TARGET_Y,
        solveTarget: !autoRotate,
      }),
    });
    let r = run(baseFov);
    while (room && r.dist > ROOM_FIT_MAX && r.fov < ROOM_FOV_MAX) r = run(r.fov + 2);
    return r;
  }, [autoRotate, elev, baseFov, aspect, heightFrac, room]);
  const { dist, fov } = fit;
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
    camera.far = room ? 420 : 250;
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
  }, [azimuth, fov, elev, camera, room]);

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

  const zoom = ZOOM[room ? 'room' : 'plain'][autoRotate ? 'orbit' : 'seat'];
  const freeView = interactive && view === 'free';
  const maxPolar = freeView ? FREE_MAX_POLAR : room ? ROOM_MAX_POLAR : MAX_POLAR;
  const minPolar = room ? ROOM_MIN_POLAR : MIN_POLAR;

  // attic: the zoom range follows the current angle so the camera never leaves the free space;
  // angles so low that the board could no longer be seen from inside are blocked
  const lastAngles = useRef({ polar: NaN, az: NaN });
  // props re-applied on a re-render (resize) override the dynamic limits: recompute them
  useLayoutEffect(() => {
    lastAngles.current.polar = NaN;
  });
  const dirTmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const c = controls.current;
    if (!room || !c || fly.current || freeView) return;
    const polar = c.getPolarAngle();
    const az = c.getAzimuthalAngle();
    const prev = lastAngles.current;
    // near straight down the azimuth is numerically unstable: ignore its jitter there (top view twitch)
    const azMoved = polar > 0.15 && Math.abs(az - prev.az) > 1e-3;
    if (Math.abs(polar - prev.polar) < 1e-3 && !azMoved && !Number.isNaN(prev.polar)) return;
    prev.polar = polar;
    prev.az = az;
    const rangeAt = (p: number) =>
      atticRange(c.target, dirTmp.set(Math.sin(p) * Math.sin(az), Math.cos(p), Math.sin(p) * Math.cos(az)));
    // an angle is usable when the camera can stand back far enough to see the board (or at least
    // somewhat: the fitted distance may not fit everywhere) and still clear the furniture
    const need = dist * 0.85;
    const ok = (p: number) => {
      const [lo, hi] = rangeAt(p);
      return lo <= Math.min(hi, dist * zoom[1]) && hi >= Math.min(need, rangeAt(minPolar)[1]);
    };
    let mp = maxPolar;
    if (!ok(mp)) {
      let lo = minPolar;
      let hi = mp;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (ok(mid)) lo = mid;
        else hi = mid;
      }
      mp = lo;
    }
    c.maxPolarAngle = mp;
    const [tMin, tMax] = rangeAt(Math.min(polar, mp));
    c.maxDistance = Math.max(0.5, Math.min(dist * zoom[1], tMax));
    // never push the camera outward by itself when the user tilts (only limit zooming further in)
    c.minDistance = Math.min(Math.max(freeView ? FLY_D * 0.5 : dist * zoom[0], tMin), c.maxDistance, c.getDistance());
  });

  // preset views: fly camera + target there in ~0.9 s. 'follow' keeps the target on the active
  // figure, 'mine' flies to the local player's figure, 'free' lets the user pan anywhere.
  const fly = useRef<{ from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number } | null>(null);
  const startFly = (to: THREE.Vector3, tTo: THREE.Vector3) => {
    const c = controls.current;
    if (!c) return;
    fly.current = { from: camera.position.clone(), to, tFrom: c.target.clone(), tTo, t: 0 };
    lastAngles.current.polar = NaN;
  };
  useEffect(() => {
    const c = controls.current;
    if (!view || !c || view === 'free') return;
    if (view === 'follow' || view === 'mine') {
      const p = view === 'mine' ? minePos?.() : followPos?.();
      const tTo = p ? new THREE.Vector3(p.x, TARGET_Y, p.z) : c.target.clone();
      startFly(tTo.clone().add(camera.position.clone().sub(c.target).setLength(dist * 0.62)), tTo);
      return;
    }
    const pose = cameraPresetPose(view, { azimuth, target, fitDist: dist, defaultPolar: Math.PI / 2 - elev, room });
    startFly(pose.position, pose.target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, viewNonce]);

  // ---- free camera (no fixed point): drag looks around, WASD / arrows fly where you look, R / F up / down,
  // wheel or +/- fly forward / back, Shift faster, double-click flies to a spot ----
  useEffect(() => {
    const c = controls.current;
    if (!freeView || !c) return;
    const d = new THREE.Vector3();
    camera.getWorldDirection(d);
    c.target.copy(camera.position).addScaledVector(d, FLY_D);
    c.update();
  }, [freeView, camera]);
  const gl = useThree((s) => s.gl);
  const held = useRef(new Set<string>());
  useEffect(() => {
    if (!freeView) {
      held.current.clear();
      return;
    }
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    };
    const KEYS = new Set(['w', 'a', 's', 'd', 'r', 'f', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', '+', '-', '=', 'shift']);
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!KEYS.has(k) || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      held.current.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => held.current.delete(e.key.toLowerCase());
    const blur = () => held.current.clear();
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TARGET_Y);
    const hit = new THREE.Vector3();
    const dbl = (e: MouseEvent) => {
      const c = controls.current;
      if (!c) return;
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      if (!ray.ray.intersectPlane(plane, hit) || Math.hypot(hit.x, hit.z) > FREE_REACH) return;
      const dn = hit.clone().sub(camera.position).normalize();
      const to = hit.clone().addScaledVector(dn, -Math.max(2, camera.position.distanceTo(hit) * 0.4));
      startFly(to, to.clone().addScaledVector(dn, FLY_D));
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      wheelAcc.current += -e.deltaY;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    gl.domElement.addEventListener('dblclick', dbl);
    gl.domElement.addEventListener('wheel', wheel, { passive: false });
    return () => {
      gl.domElement.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      gl.domElement.removeEventListener('dblclick', dbl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freeView, gl, camera]);
  const fwd = useMemo(() => new THREE.Vector3(), []);
  const side = useMemo(() => new THREE.Vector3(), []);
  const wheelAcc = useRef(0);
  useFrame((_, rawDt) => {
    const c = controls.current;
    if (!freeView || !c || fly.current) {
      wheelAcc.current = 0;
      return;
    }
    const dt = Math.min(0.1, rawDt);
    const h = held.current;
    const fast = h.has('shift') ? 2.6 : 1;
    let mx = 0;
    let mz = 0;
    let my = 0;
    if (h.has('w') || h.has('arrowup')) mz += 1;
    if (h.has('s') || h.has('arrowdown')) mz -= 1;
    if (h.has('d') || h.has('arrowright')) mx += 1;
    if (h.has('a') || h.has('arrowleft')) mx -= 1;
    if (h.has('r')) my += 1;
    if (h.has('f')) my -= 1;
    mz += (h.has('+') || h.has('=') ? 1 : 0) - (h.has('-') ? 1 : 0);
    // speed grows with height: slow between the houses, quick high above the city
    const speed = Math.max(1.2, camera.position.y - TARGET_Y) * FREE_KEY_SPEED * fast;
    camera.getWorldDirection(fwd);
    side.crossVectors(fwd, camera.up).normalize();
    const move = new THREE.Vector3()
      .addScaledVector(fwd, mz * speed * dt + wheelAcc.current * 0.0015 * speed)
      .addScaledVector(side, mx * speed * dt)
      .addScaledVector(camera.up, my * speed * dt);
    wheelAcc.current = 0;
    if (move.lengthSq() === 0) return;
    const p = camera.position.clone().add(move);
    // stay above the table and within reach of the board
    p.y = THREE.MathUtils.clamp(p.y, TARGET_Y + 0.25, 14);
    const r = Math.hypot(p.x, p.z);
    if (r > FREE_REACH * 1.5) p.set((p.x * FREE_REACH * 1.5) / r, p.y, (p.z * FREE_REACH * 1.5) / r);
    const shift = p.sub(camera.position);
    camera.position.add(shift);
    c.target.add(shift);
    c.update();
  });

  const follow = useMemo(() => new THREE.Vector3(), []);
  /** camera pose before an automatic move-zoom, restored afterwards */
  const beforeZoom = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const sph = useMemo(() => new THREE.Spherical(), []);
  useFrame((_, rawDt) => {
    const c = controls.current;
    if (!c) return;
    // never inside a house or tower, whatever moved the camera there (orbit, zoom, free flight)
    if (clearOfBuildings(camera.position)) c.update();
    const dt = Math.min(0.1, rawDt);
    const f = fly.current;
    if (f) {
      f.t = Math.min(1, f.t + dt / 0.9);
      const e = f.t * f.t * (3 - 2 * f.t);
      camera.position.lerpVectors(f.from, f.to, e);
      c.target.lerpVectors(f.tFrom, f.tTo, e);
      c.update();
      if (f.t >= 1) fly.current = null;
      return;
    }
    // while a figure walks (not in free mode): glide closer and keep it in the middle
    const mover = view !== 'free' && autoZoom ? moverPos?.() : null;
    const track = mover ?? (view === 'follow' ? followPos?.() : null);
    if (mover && !beforeZoom.current) beforeZoom.current = { pos: camera.position.clone(), target: c.target.clone() };
    if (track) {
      const k = 1 - Math.exp(-dt * 3);
      follow.set(track.x, TARGET_Y, track.z).sub(c.target).multiplyScalar(k);
      c.target.add(follow);
      camera.position.add(follow);
      if (mover) {
        const off = camera.position.clone().sub(c.target);
        const want = Math.max(c.minDistance, dist * 0.55);
        sph.setFromVector3(off);
        sph.radius += (want - sph.radius) * k * 0.6;
        // swing lower for a street-level look (only ever down, never above the allowed limit)
        const low = Math.min(ARRIVE_POLAR, maxPolar);
        if (sph.phi < low) sph.phi += (low - sph.phi) * k * 0.5;
        camera.position.copy(c.target).add(off.setFromSpherical(sph));
      }
      c.update();
    }
    if (!mover && beforeZoom.current) {
      // arrived: back to the view from before the walk
      const b = beforeZoom.current;
      beforeZoom.current = null;
      if (view !== 'follow') startFly(b.pos, b.target);
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={target}
      enablePan={false}
      screenSpacePanning={!freeView}
      enableRotate={interactive}
      enableZoom={interactive && !freeView}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.55}
      zoomSpeed={0.6}
      minPolarAngle={minPolar}
      maxPolarAngle={maxPolar}
      minDistance={freeView ? FLY_D * 0.5 : dist * zoom[0]}
      maxDistance={dist * zoom[1]}
      autoRotate={autoRotate || cinematic}
      autoRotateSpeed={autoRotate ? 0.35 : 0.22}
    />
  );
}
