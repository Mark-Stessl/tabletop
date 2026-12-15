// Camera for the Stadtgold table: an angled overview from the local player's seat. The distance is
// solved from the board's bounds and the viewport so the whole board (and tokens standing on its
// edge) fits between the HUD bars on any screen; orbiting is allowed within limits, panning is not.
// Same approach as ../framing.ts (kept separate so this chunk doesn't pull in the Mensch dice).
// In the attic (`room`) the orbit and zoom range is wider so players can look around the room, and
// the distance is clamped every frame against the attic shape (walls, roof slopes and beams, tall
// furniture, pendant lamps; see ./room/bounds.ts). Named presets for stage 4: CAMERA_PRESETS.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { BOARD_K, BOARD_SIZE, BOARD_TOP, CITY_SOLIDS, HALF, HOUSE_SOLIDS, LANDMARK_SOLIDS, PIGGY_SOLID, PRINT_Y, TOKEN_H, fromViewer, type Vec3 } from './geometry';
import { atticRange, clampToAttic } from './room/bounds';
import { diceHold } from '../dice2/tray';
import { FLOOR_Y, TABLE } from './room/dims';
import { moveFreeCamera } from './freeCameraCollision';
import { SCENE_DPR } from '../quality';

const B = BOARD_SIZE / 2;
const TOP = PRINT_Y + TOKEN_H;

/** points that must stay in view from the seat (viewer on +z) */
const SEAT_POINTS: Vec3[] = [
  [-B, BOARD_TOP, -B],
  [B, BOARD_TOP, -B],
  [-B, 0, B],
  [B, 0, B],
  // my banker's tray, deeds and dice tray in front of the board
  [-7.5, 0, B + 4.6],
  [11.8, 0, B + 6.1],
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
/** the lowest the camera may be at its spot so it is not inside a house or tower */
function clearHeight(p: THREE.Vector3): number {
  let need = -Infinity;
  for (const { x, z, hw, hd, top, yaw } of SOLIDS) {
    if (p.y > top + 0.25) continue;
    const dx = p.x - x;
    const dz = p.z - z;
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    if (Math.abs(dx * c - dz * sn) < hw + 0.15 && Math.abs(dx * sn + dz * c) < hd + 0.15) {
      need = Math.max(need, top + 0.25);
    }
  }
  return need;
}
/** critically damped spring towards a target (Unity-style SmoothDamp), per axis; framerate independent */
function smoothDamp(cur: THREE.Vector3, to: THREE.Vector3, vel: THREE.Vector3, time: number, dt: number, out: THREE.Vector3) {
  const w = 2 / time;
  const x = w * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  for (const k of ['x', 'y', 'z'] as const) {
    const ch = cur[k] - to[k];
    const tmp = (vel[k] + w * ch) * dt;
    vel[k] = (vel[k] - w * tmp) * e;
    out[k] = to[k] + (ch + tmp) * e;
  }
  return out;
}
/** character camera: polar angle of its view (radians from straight down) */
const FOLLOW_POLAR = 0.95;
/** portrait follow: the view aims this share of the camera distance past the figure */
const PORTRAIT_LEAD = 0.17;
/** length of the opening flight over the city */
export const INTRO_S = 7;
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
/** the card shot: this share of the whole-board top-down distance (smaller = closer) */
const CARD_ZOOM = 0.088;
const dragFlipped = () => localStorage.getItem(DRAG_FLIP_KEY) === '1';
/** how much of the view (in deck lengths) stays around my card: the camera cannot come closer than the
 *  room and the houses allow, so the lens zooms the rest of the way */
const CARD_VIEW = 4.6;
/** "Ansicht": free camera drag the other way round (as it was before) */
export const DRAG_FLIP_KEY = 'sg.cam.flip';
/** character camera distance as a share of the fitted board distance */
const FOLLOW_R = 0.34;
/**
 * In the attic the fitted distance must leave room under the collar beams: narrow portrait
 * screens get a wider lens instead of backing the camera into the roof.
 */
const ROOM_FIT_MAX = 46;
const ROOM_FOV_MAX = 54;
const ZOOM = {
  plain: { seat: [0.34, 1.45], orbit: [0.6, 1.35] },
  room: { seat: [0.34, 1.9], orbit: [0.6, 1.5] },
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
  /** while set: look at this dice tray (the shared tray of the roll for who starts) */
  trayFocus?: { x: number; z: number } | null;
  /** polled every frame: while it returns a spot, the camera glides over to that card deck and stays
   * (my card is due, pulled and read); when it returns null again it glides back */
  deckFocus?: () => { x: number; y: number; z: number; size: number } | null;
  /** opening flight over the city: plays whenever this changes (0 = none) */
  introNonce?: number;
  /** 'mine' view: the local player's figure */
  minePos?: () => THREE.Vector3 | null;
  /** while set: the follow camera looks into this dice tray */
  diceFocus?: () => { x: number; z: number } | null;
  /** 'player' view: the chosen player's figure */
  playerPos?: () => THREE.Vector3 | null;
  /** px of the screen covered by HUD panels at each edge (the top-down view fits the board into the rest) */
  safeArea?: SafeArea;
}

export type CameraView = CameraPresetName | 'follow' | 'mine' | 'player' | 'free';

export interface SafeArea {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** top-down view: angle from straight down (a hair off, so "up" on screen stays the far side) */
const TOP_POLAR = 0.1;
/** top-down view: the board's half size plus its rim and the figures standing on the edge */
const TOP_EXT = B * 1.05;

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
  diceFocus,
  introNonce = 0,
  trayFocus = null,
  deckFocus,
  playerPos,
  safeArea,
}: SgCameraProps) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const setDpr = useThree((s) => s.setDpr);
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

  // character / own-figure / free views own the camera: a HUD panel resizing on someone else's turn
  // must not refit (zoom out) the picture there
  // (the top-down view refits itself, see below)
  const tracking = view === 'follow' || view === 'mine' || view === 'player' || view === 'free' || view === 'topDown';
  /** views that stay with one figure (the active one or a chosen player's) */
  const charView = view === 'follow' || view === 'player';
  const charPos = view === 'player' ? playerPos : followPos;
  const trackingRef = useRef(tracking);
  trackingRef.current = tracking;
  const resetKey = useRef('');

  // full reset when the seat changes or the layout flips between portrait and landscape
  useLayoutEffect(() => {
    camera.fov = fov;
    camera.near = 0.1;
    camera.far = room ? 420 : 250;
    camera.updateProjectionMatrix();
    const key = [azimuth, elev, room].join();
    const onlyFov = key === resetKey.current;
    resetKey.current = key;
    if (onlyFov && trackingRef.current) return;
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
    if (trackingRef.current) return;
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
  // leaving the free camera: it flies on from exactly where it is (position and the way it looks) to the
  // pose of the next view, with the orbit controls switched off until it has landed, so their angle and
  // distance limits cannot snap it anywhere on the way
  interface FreeExit {
    go: boolean;
    wait: number;
    p0: THREE.Vector3;
    q0: THREE.Quaternion;
    p1: THREE.Vector3;
    q1: THREE.Quaternion;
    tFrom: THREE.Vector3;
    tTo: THREE.Vector3;
    t: number;
    secs: number;
    arc: number;
  }
  const exit = useRef<FreeExit | null>(null);
  const wasFree = useRef(false);
  const [, bump] = useState(0);
  if (freeView) exit.current = null;
  else if (wasFree.current && !exit.current) {
    exit.current = { go: false, wait: 0, p0: new THREE.Vector3(), q0: new THREE.Quaternion(), p1: new THREE.Vector3(), q1: new THREE.Quaternion(), tFrom: new THREE.Vector3(), tTo: new THREE.Vector3(), t: 0, secs: 1.4, arc: 0 };
  }
  wasFree.current = freeView;
  const maxPolar = freeView ? FREE_MAX_POLAR : room ? ROOM_MAX_POLAR : MAX_POLAR;
  const minPolar = room ? ROOM_MIN_POLAR : MIN_POLAR;

  // attic: the zoom range follows the current angle so the camera never leaves the free space;
  // angles so low that the board could no longer be seen from inside are blocked
  const lastAngles = useRef({ polar: NaN, az: NaN, d: NaN });
  const tiltSph = useMemo(() => new THREE.Spherical(), []);
  // props re-applied on a re-render (resize) override the dynamic limits: recompute them
  useLayoutEffect(() => {
    lastAngles.current.polar = NaN;
  });
  const dirTmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const c = controls.current;
    // (also while the camera glides along with a walking figure, so any tilt happens softly on the way
    // in and not as a jolt once the figure has landed)
    if (!room || !c || fly.current || freeView || exit.current) return;
    // character camera: fixed generous limits, so moving on to another figure (another player's turn,
    // their dice) never pushes the camera out or tilts it
    if (charView) {
      c.minDistance = Math.min(c.minDistance, dist * 0.08);
      c.maxPolarAngle = Math.min(maxPolar, FOLLOW_POLAR + 0.12);
      // but never zoom out through the attic walls or roof (the fitted distance is large on a phone);
      // past the wall the limit closes in softly instead of snapping
      const fp = c.getPolarAngle();
      const fa = c.getAzimuthalAngle();
      const hi = atticRange(c.target, dirTmp.set(Math.sin(fp) * Math.sin(fa), Math.cos(fp), Math.sin(fp) * Math.cos(fa)))[1];
      const fd = c.getDistance();
      const cap = fd > hi ? fd - (fd - hi) * 0.1 : hi;
      c.maxDistance = Math.max(0.5, Math.min(dist * zoom[1], cap));
      return;
    }
    const polar = c.getPolarAngle();
    const az = c.getAzimuthalAngle();
    const prev = lastAngles.current;
    // near straight down the azimuth is numerically unstable: ignore its jitter there (top view twitch)
    const azMoved = polar > 0.15 && Math.abs(az - prev.az) > 1e-3;
    const d = c.getDistance();
    if (Math.abs(polar - prev.polar) < 1e-3 && Math.abs(d - prev.d) < 1e-3 && !azMoved && !Number.isNaN(prev.polar)) return;
    prev.polar = polar;
    prev.az = az;
    prev.d = d;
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
    // a tighter limit closes in softly (the controls would otherwise snap the camera to it)
    c.maxPolarAngle = mp < c.maxPolarAngle ? c.maxPolarAngle + (mp - c.maxPolarAngle) * 0.08 : mp;
    let [tMin, tMax] = rangeAt(Math.min(polar, mp));
    // zooming in from a low angle would dip below the chair backs: tilt up just enough instead of
    // refusing to zoom (the camera rises along with the zoom)
    if (d < tMin - 1e-3) {
      let lo = minPolar;
      let hi = Math.min(polar, mp);
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (rangeAt(mid)[0] <= d) lo = mid;
        else hi = mid;
      }
      tiltSph.setFromVector3(camera.position.clone().sub(c.target));
      tiltSph.phi += (lo - tiltSph.phi) * 0.12;
      camera.position.copy(c.target).add(new THREE.Vector3().setFromSpherical(tiltSph));
      [tMin, tMax] = rangeAt(tiltSph.phi);
      prev.polar = NaN; // keep easing next frame
    }
    c.maxDistance = Math.max(0.5, Math.min(dist * zoom[1], tMax));
    // the closest zoom is the one seen from straight above; lower angles tilt up when zooming past theirs
    const floorMin = freeView ? FLY_D * 0.5 : dist * zoom[0];
    c.minDistance = Math.min(Math.max(floorMin, rangeAt(minPolar)[0]), c.maxDistance);
  });

  // preset views: fly camera + target there in ~0.9 s. 'follow' keeps the target on the active
  // figure, 'mine' flies to the local player's figure, 'free' lets the user pan anywhere.
  // flights swing around what they look at (direction, angle and distance blend one by one): a straight
  // line to the other side of the board would cross its middle and whip the view round there
  const fly = useRef<{ a: THREE.Spherical; b: THREE.Spherical; turn: number; secs: number; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number } | null>(null);
  const flySph = useMemo(() => new THREE.Spherical(), []);
  const flyRoom = useMemo(() => new THREE.Vector3(), []);
  /** character camera pose around a figure: the given viewing direction, its fixed distance, never grazing */
  const followPose = (tgt: THREE.Vector3, dir: THREE.Vector3, zoom = dist * FOLLOW_R) => {
    const o = new THREE.Spherical().setFromVector3(dir);
    o.radius = zoom;
    o.phi = Math.min(o.phi, FOLLOW_POLAR);
    return tgt.clone().add(new THREE.Vector3().setFromSpherical(o));
  };
  const startFly = (to: THREE.Vector3, tTo: THREE.Vector3) => {
    const c = controls.current;
    if (!c) return;
    const a = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target));
    const b = new THREE.Spherical().setFromVector3(to.clone().sub(tTo));
    const turn = Math.atan2(Math.sin(b.theta - a.theta), Math.cos(b.theta - a.theta)); // the short way round
    fly.current = { a, b, turn, secs: 1.15 + (Math.abs(turn) / Math.PI) * 1.25, tFrom: c.target.clone(), tTo, t: 0 };
    // the limits of the view being left must not cut into the way (they would snap the camera)
    c.minDistance = Math.min(c.minDistance, a.radius, b.radius);
    c.maxDistance = Math.max(c.maxDistance, a.radius, b.radius);
    c.minPolarAngle = Math.min(c.minPolarAngle, a.phi, b.phi);
    c.maxPolarAngle = Math.max(c.maxPolarAngle, a.phi, b.phi);
    lastAngles.current.polar = NaN;
  };
  /** straight down onto the board, the whole board (and the figures on its edge) inside the screen
   * area the HUD leaves free: the distance is solved from the lens, the target shifted so the board's
   * centre sits in the middle of that area */
  const safeRef = useRef(safeArea);
  safeRef.current = safeArea;
  const geomRef = useRef({ W, H, offsetY, insTop: ins.top, insBottom: ins.bottom });
  geomRef.current = { W, H, offsetY, insTop: ins.top, insBottom: ins.bottom };
  const topDownPose = (focus?: THREE.Vector3, zoom = 1) => {
    const g = geomRef.current;
    const s = safeRef.current ?? { top: g.insTop, bottom: g.insBottom, left: 0, right: 0 };
    const tv = Math.tan((camera.fov * Math.PI) / 360);
    // the camera looks at the board's exact middle, so the board is centred on the lens: it may grow
    // only as far as the nearer HUD edge allows on each axis
    const cy = g.H / 2 - g.offsetY;
    const halfW = Math.max(90, Math.min(g.W / 2 - s.left, g.W / 2 - s.right));
    const halfH = Math.max(90, Math.min(cy - s.top, g.H - s.bottom - cy));
    // the board turned by the seat's angle: its screen extent grows towards the diagonal
    const ext = TOP_EXT * (Math.abs(Math.cos(azimuth)) + Math.abs(Math.sin(azimuth)));
    const h = (ext * g.H) / (2 * tv * Math.min(halfW, halfH) * 0.96);
    const tgt = focus ? focus.clone() : new THREE.Vector3(0, TARGET_Y, 0);
    const dir = new THREE.Vector3(Math.sin(TOP_POLAR) * Math.sin(azimuth), Math.cos(TOP_POLAR), Math.sin(TOP_POLAR) * Math.cos(azimuth));
    let d = h * zoom;
    if (room) {
      const [lo, hi] = atticRange(tgt, dir);
      d = Math.min(Math.max(d, lo), hi);
    }
    return { position: tgt.clone().addScaledVector(dir, d), target: tgt };
  };
  useEffect(() => {
    const c = controls.current;
    if (!view || !c || view === 'free') {
      if (exit.current && !freeView) {
        exit.current = null;
        bump((n) => n + 1);
      }
      return;
    }
    const go = (position: THREE.Vector3, tgt: THREE.Vector3) => {
      const ex = exit.current;
      if (!ex || ex.go) return startFly(position, tgt);
      ex.p0.copy(camera.position);
      ex.q0.copy(camera.quaternion);
      ex.p1.copy(position);
      ex.tFrom.copy(c.target);
      ex.tTo.copy(tgt);
      const look = new THREE.Object3D();
      look.position.copy(position);
      look.lookAt(tgt);
      ex.q1.copy(look.quaternion);
      const far = ex.p0.distanceTo(position);
      ex.secs = THREE.MathUtils.clamp(1.1 + far * 0.03 + ex.q0.angleTo(ex.q1) * 0.25, 1.3, 2.6);
      // a gentle rise on the way, so the line from one pose to the other clears the roofs
      ex.arc = Math.min(6, far * 0.18);
      ex.t = 0;
      ex.go = true;
      fly.current = null;
    };
    if (view === 'follow' || view === 'mine' || view === 'player') {
      const p = view === 'mine' ? minePos?.() : view === 'player' ? playerPos?.() : followPos?.();
      const tTo = p ? new THREE.Vector3(p.x, TARGET_Y, p.z) : c.target.clone();
      go(followPose(tTo, camera.position.clone().sub(c.target)), tTo);
      return;
    }
    const pose = view === 'topDown' ? topDownPose() : cameraPresetPose(view, { azimuth, target, fitDist: dist, defaultPolar: Math.PI / 2 - elev, room });
    go(pose.position, pose.target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, viewNonce]);
  // from straight above every pixel shows the detailed city (and its shadows): cap the resolution there
  useEffect(() => {
    const dpr = window.devicePixelRatio || 1;
    setDpr(view === 'topDown' ? Math.min(dpr, 1.25) : Math.min(Math.max(dpr, SCENE_DPR[0]), SCENE_DPR[1]));
  }, [view, setDpr]);
  // the top-down view refits when the screen or the HUD around it changes (a panel opens, a resize)
  const safeKey = safeArea ? `${Math.round(safeArea.top)},${Math.round(safeArea.right)},${Math.round(safeArea.bottom)},${Math.round(safeArea.left)}` : '';
  const firstSafe = useRef(true);
  useEffect(() => {
    if (firstSafe.current) {
      firstSafe.current = false;
      return;
    }
    if (view !== 'topDown' || shot.current || intro.current) return;
    const pose = topDownPose();
    // a flight is already under way (the HUD settles while it runs): bend its goal instead of starting
    // a new one, so the glide never stops halfway
    const f = fly.current;
    if (f) {
      f.b.setFromVector3(pose.position.clone().sub(pose.target));
      f.turn = Math.atan2(Math.sin(f.b.theta - f.a.theta), Math.cos(f.b.theta - f.a.theta));
      f.tTo = pose.target;
      return;
    }
    // already there: only a tiny correction, no new glide
    const c = controls.current;
    if (c && camera.position.distanceTo(pose.position) < 0.05 && c.target.distanceTo(pose.target) < 0.05) return;
    startFly(pose.position, pose.target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeKey, W, H]);

  // ---- free camera, like the fly camera of the Unreal Engine editor (the orbit controls are off):
  // hold the right mouse button and move the mouse to look (the cursor is hidden meanwhile), WASD /
  // arrows fly where you look, E / Q up / down, with the right button held the wheel sets the flight
  // speed (shown for a moment), without it the wheel dollies forward / back, left drag steers
  // (turn + forward / back), middle drag slides sideways / up, Shift faster, Alt slower, double-click
  // glides to a spot. A finger drag still looks around. Everything eases in and out:
  // looking follows the mouse with a short lag, flying speeds up and coasts to a stop. It may roam
  // the whole attic (walls, roof and lamps stop it) and look in any direction. ----
  const scene = useThree(s => s.scene);
  const gl = useThree((s) => s.gl);
  const held = useRef(new Set<string>());
  /** an automatic shot moved the free camera: re-read its angles before flying on */
  const freeResync = useRef(false);
  const fr = useRef({
    yaw: 0,
    pitch: 0,
    goalYaw: 0,
    goalPitch: 0,
    vel: new THREE.Vector3(),
    pan: new THREE.Vector2(),
    wheel: 0,
    spin: new THREE.Vector2(),
    dragging: false,
    /** flight speed factor, set with the wheel while the right button is held */
    mult: 1,
    rmb: false,
    glide: null as null | { to: THREE.Vector3; look: THREE.Vector3 },
  });
  useEffect(() => {
    const c = controls.current;
    if (!freeView || !c) return;
    const d = new THREE.Vector3();
    camera.getWorldDirection(d);
    const st = fr.current;
    st.yaw = st.goalYaw = Math.atan2(-d.x, -d.z);
    st.pitch = st.goalPitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
    st.vel.set(0, 0, 0);
    st.pan.set(0, 0);
    st.wheel = 0;
    st.glide = null;
    fly.current = null;
  }, [freeView, camera]);
  useEffect(() => {
    if (!freeView) {
      held.current.clear();
      return;
    }
    const st = fr.current;
    const el = gl.domElement;
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    };
    const KEYS = new Set(['w', 'a', 's', 'd', 'q', 'e', 'r', 'f', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', '+', '-', '=', 'shift', 'alt']);
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!KEYS.has(k) || typing(e) || e.ctrlKey || e.metaKey) return;
      held.current.add(k);
      st.glide = null;
      if (k.startsWith('arrow') || k === 'alt') e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      held.current.delete(k);
      // a lone Alt release would move focus to the browser menu and swallow the next key-ups (stuck keys)
      if (k === 'alt') e.preventDefault();
    };
    const blur = () => held.current.clear();
    let drag: { id: number; mode: 'look' | 'drive' | 'pan'; touch: boolean; x: number; y: number; t: number } | null = null;
    // the speed read-out: a small label that fades in while the speed changes and out again
    const tag = document.createElement('div');
    tag.style.cssText = 'position:fixed;left:50%;bottom:18%;transform:translateX(-50%) translateY(6px);padding:6px 16px;border-radius:999px;background:rgba(11,20,38,.82);color:#f7d98a;font:700 15px var(--font-display,system-ui);box-shadow:inset 0 0 0 1px rgba(224,174,58,.55);pointer-events:none;opacity:0;transition:opacity .25s ease,transform .25s ease;z-index:50;font-variant-numeric:tabular-nums';
    document.body.appendChild(tag);
    let tagTimer = 0;
    const showSpeed = () => {
      tag.textContent = `Flugtempo ${st.mult.toFixed(st.mult < 1 ? 2 : 1)}×`;
      tag.style.opacity = '1';
      tag.style.transform = 'translateX(-50%) translateY(0)';
      clearTimeout(tagTimer);
      tagTimer = window.setTimeout(() => {
        tag.style.opacity = '0';
        tag.style.transform = 'translateX(-50%) translateY(6px)';
      }, 900);
    };
    const unlock = () => {
      if (document.pointerLockElement === el) document.exitPointerLock();
    };
    const pdown = (e: PointerEvent) => {
      // a grab of the dice is the dice's, not the camera's
      if (drag || diceHold.held) return;
      const touch = e.pointerType !== 'mouse';
      const mode = touch || e.button === 2 ? 'look' : e.button === 1 ? 'pan' : 'drive';
      drag = { id: e.pointerId, mode, touch, x: e.clientX, y: e.clientY, t: performance.now() };
      st.spin.set(0, 0);
      st.dragging = true;
      st.rmb = !touch && e.button === 2;
      el.setPointerCapture(e.pointerId);
      st.glide = null;
      if (e.button === 1) e.preventDefault();
      // looking with the right button hides the cursor and never runs out of screen
      if (st.rmb) {
        try {
          (el.requestPointerLock() as Promise<void> | undefined)?.catch?.(() => {});
        } catch {
          /* no pointer lock here: the plain drag still works */
        }
      }
    };
    const pmove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (diceHold.held) {
        drag = null;
        return;
      }
      const locked = document.pointerLockElement === el;
      const dx = locked ? e.movementX : e.clientX - drag.x;
      const dy = locked ? e.movementY : e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (drag.mode === 'look') {
        // the mouse looks the way it moves (finger drags keep the "Ansicht" setting)
        const way = drag.touch && dragFlipped() ? -0.0036 : 0.0036;
        st.goalYaw += dx * way;
        st.goalPitch = THREE.MathUtils.clamp(st.goalPitch + dy * way, -1.5, 1.5);
        if (drag.touch) {
          // remember the swing, so it coasts out after letting go
          const now = performance.now();
          const ms = Math.max(8, now - drag.t);
          st.spin.set((dx * way * 1000) / ms, (dy * way * 1000) / ms).clampScalar(-3, 3);
          drag.t = now;
        }
      } else if (drag.mode === 'drive') {
        // left drag: turn sideways, push forward / back along the ground
        st.goalYaw -= dx * 0.0036;
        const flat = Math.max(1.2, (camera.position.y - TARGET_Y + 1) * FREE_KEY_SPEED) * st.mult;
        st.vel.x += -Math.sin(st.yaw) * -dy * 0.02 * flat;
        st.vel.z += -Math.cos(st.yaw) * -dy * 0.02 * flat;
      } else {
        st.pan.x -= dx;
        st.pan.y += dy;
      }
    };
    const pup = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      // held still before letting go: no coasting
      if (performance.now() - drag.t > 80) st.spin.set(0, 0);
      drag = null;
      st.dragging = false;
      st.rmb = false;
      unlock();
    };
    // Esc (or anything else) took the pointer lock away: the look is over
    const lockChange = () => {
      if (drag && drag.mode === 'look' && !drag.touch && document.pointerLockElement !== el && st.rmb && performance.now() - drag.t > 300) {
        drag = null;
        st.dragging = false;
        st.rmb = false;
      }
    };
    const menu = (e: MouseEvent) => e.preventDefault();
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TARGET_Y);
    const hit = new THREE.Vector3();
    const dbl = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      if (!ray.ray.intersectPlane(plane, hit) || Math.hypot(hit.x, hit.z) > FREE_REACH * 2) return;
      const dn = hit.clone().sub(camera.position).normalize();
      const to = hit.clone().addScaledVector(dn, -Math.max(2, camera.position.distanceTo(hit) * 0.4));
      if (room) clampToAttic(to);
      st.glide = { to, look: hit.clone() };
      st.vel.set(0, 0, 0);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      st.glide = null;
      if (st.rmb) {
        // Unreal: right button + wheel = how fast the camera flies
        st.mult = THREE.MathUtils.clamp(st.mult * (e.deltaY < 0 ? 1.25 : 0.8), 0.1, 10);
        showSpeed();
      } else st.wheel += THREE.MathUtils.clamp(-e.deltaY, -200, 200);
    };
    document.addEventListener('pointerlockchange', lockChange);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    el.addEventListener('pointerdown', pdown);
    el.addEventListener('pointermove', pmove);
    el.addEventListener('pointerup', pup);
    el.addEventListener('pointercancel', pup);
    el.addEventListener('contextmenu', menu);
    el.addEventListener('dblclick', dbl);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      document.removeEventListener('pointerlockchange', lockChange);
      unlock();
      clearTimeout(tagTimer);
      tag.remove();
      st.rmb = false;
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      el.removeEventListener('pointerdown', pdown);
      el.removeEventListener('pointermove', pmove);
      el.removeEventListener('pointerup', pup);
      el.removeEventListener('pointercancel', pup);
      el.removeEventListener('contextmenu', menu);
      el.removeEventListener('dblclick', dbl);
      el.removeEventListener('wheel', wheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freeView, gl, camera]);
  const fwd = useMemo(() => new THREE.Vector3(), []);
  const side = useMemo(() => new THREE.Vector3(), []);
  const wish = useMemo(() => new THREE.Vector3(), []);
  const euler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), []);
  const UP = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useFrame((_, rawDt) => {
    const c = controls.current;
    if (!freeView || !c) return;
    const st = fr.current;
    // my card's top-down shot (and the glide back) has the camera: pick up from wherever it left it
    if (shot.current || fly.current) {
      freeResync.current = true;
      return;
    }
    if (freeResync.current) {
      freeResync.current = false;
      const d = new THREE.Vector3();
      camera.getWorldDirection(d);
      st.yaw = st.goalYaw = Math.atan2(-d.x, -d.z);
      st.pitch = st.goalPitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
      st.vel.set(0, 0, 0);
      st.pan.set(0, 0);
      st.wheel = 0;
      st.glide = null;
    }
    const dt = Math.min(0.05, rawDt);
    const h = held.current;
    const start = camera.position.clone();
    const buildings = scene.userData.viennaSolids ?? SOLIDS;
    // glide to a double-clicked spot: look there, ease the position in
    if (st.glide) {
      const k = 1 - Math.exp(-dt * 3.2);
      camera.position.lerp(st.glide.to, k);
      const d = st.glide.look.clone().sub(camera.position).normalize();
      st.goalYaw = Math.atan2(-d.x, -d.z);
      st.goalPitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
      if (camera.position.distanceToSquared(st.glide.to) < 1e-4) st.glide = null;
    }
    // a flick keeps turning and dies out
    if (!st.dragging && st.spin.lengthSq() > 1e-4) {
      st.goalYaw += st.spin.x * dt;
      st.goalPitch = THREE.MathUtils.clamp(st.goalPitch + st.spin.y * dt, -1.5, 1.5);
      st.spin.multiplyScalar(Math.exp(-dt * 5));
    }
    // look: follow the mouse with a short, smooth lag (shortest way round for the yaw)
    const kl = 1 - Math.exp(-dt * 12);
    let dy = st.goalYaw - st.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    st.yaw += dy * kl;
    st.pitch += (st.goalPitch - st.pitch) * kl;
    camera.quaternion.setFromEuler(euler.set(st.pitch, st.yaw, 0));
    camera.getWorldDirection(fwd);
    side.crossVectors(fwd, UP).normalize();

    // fly: speed grows with height (slow between the houses, quick high up), Shift faster, Alt slower
    const fast = (h.has('shift') ? 2.6 : h.has('alt') ? 0.35 : 1) * st.mult;
    const speed = THREE.MathUtils.clamp((camera.position.y - TARGET_Y + 1) * FREE_KEY_SPEED, 1.2, 14) * fast;
    let mx = 0;
    let mz = 0;
    let my = 0;
    if (h.has('w') || h.has('arrowup')) mz += 1;
    if (h.has('s') || h.has('arrowdown')) mz -= 1;
    if (h.has('d') || h.has('arrowright')) mx += 1;
    if (h.has('a') || h.has('arrowleft')) mx -= 1;
    if (h.has('e') || h.has('r')) my += 1;
    if (h.has('q') || h.has('f')) my -= 1;
    mz += (h.has('+') || h.has('=') ? 1 : 0) - (h.has('-') ? 1 : 0);
    wish.set(0, 0, 0).addScaledVector(fwd, mz).addScaledVector(side, mx).addScaledVector(UP, my);
    if (wish.lengthSq() > 1) wish.normalize();
    wish.multiplyScalar(speed);
    // the wheel and a right-drag add a push that coasts out
    if (st.wheel) {
      st.vel.addScaledVector(fwd, st.wheel * 0.008 * speed);
      st.wheel = 0;
    }
    if (st.pan.x || st.pan.y) {
      st.vel.addScaledVector(side, st.pan.x * 0.02 * speed).addScaledVector(UP, st.pan.y * 0.02 * speed);
      st.pan.set(0, 0);
    }
    // speed up quickly, coast to a stop softly
    const ka = 1 - Math.exp(-dt * (wish.lengthSq() > 0 ? 5 : 2.8));
    st.vel.lerp(wish, ka);
    if (st.vel.lengthSq() < 1e-6 && !st.glide) {
      if (room) clampToAttic(camera.position);
      moveFreeCamera(start, camera.position, st.vel, buildings);
      c.target.copy(camera.position).addScaledVector(fwd, FLY_D);
      return;
    }
    const step = st.vel.clone().multiplyScalar(dt);
    const len = step.length();
    if (len > 0) {
      // walls, roof and lamps stop the flight (glide along them instead of passing through)
      const reach = room ? atticRange(camera.position, step.clone().divideScalar(len))[1] - 0.2 : Infinity;
      if (len > reach) {
        step.setLength(Math.max(0, reach));
        st.vel.multiplyScalar(0.3);
      }
      camera.position.add(step);
    }
    // not through the table: above it while over it, otherwise down to just above the floor
    const overTable = Math.abs(camera.position.x) < TABLE.size / 2 + 1 && Math.abs(camera.position.z) < TABLE.size / 2 + 1;
    const floor = overTable || !room ? TARGET_Y + 0.2 : FLOOR_Y + 5;
    if (camera.position.y < floor) {
      camera.position.y = floor;
      st.vel.y = Math.max(0, st.vel.y);
    }
    // never out of the house, whatever moved it (glide, a push along a wall)
    if (room) clampToAttic(camera.position);
    if (!room) {
      const r = Math.hypot(camera.position.x, camera.position.z);
      const max = FREE_REACH * 2;
      if (r > max) camera.position.multiplyScalar(max / r);
      camera.position.y = Math.min(camera.position.y, 30);
    }
    if (moveFreeCamera(start, camera.position, st.vel, buildings)) st.glide = null;
    c.target.copy(camera.position).addScaledVector(fwd, FLY_D);
  });

  // opening flight: from high above, a slow descending spiral round the city that ends exactly on the
  // seat view the camera had; any click or key ends it early
  const intro = useRef<{ t: number; target: THREE.Vector3; end: THREE.Spherical } | null>(null);
  useEffect(() => {
    const c = controls.current;
    if (!introNonce || !c) return;
    const end = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target));
    intro.current = { t: 0, target: c.target.clone(), end };
    const stop = () => {
      if (intro.current) intro.current.t = Math.max(intro.current.t, 0.92);
    };
    window.addEventListener('pointerdown', stop);
    window.addEventListener('keydown', stop);
    return () => {
      window.removeEventListener('pointerdown', stop);
      window.removeEventListener('keydown', stop);
    };
  }, [introNonce]); // eslint-disable-line react-hooks/exhaustive-deps
  const introSph = useMemo(() => new THREE.Spherical(), []);
  useFrame((_, rawDt) => {
    const it = intro.current;
    const c = controls.current;
    if (!it || !c) return;
    it.t = Math.min(1, it.t + Math.min(0.05, rawDt) / INTRO_S);
    const e = it.t * it.t * (3 - 2 * it.t);
    // starts close above the city (inside the room), circles once round it while it rises to the seat view
    introSph.set(it.end.radius * (0.55 + 0.45 * e), THREE.MathUtils.lerp(0.35, it.end.phi, e), it.end.theta - (1 - e) * Math.PI * 1.5);
    camera.position.copy(it.target).add(new THREE.Vector3().setFromSpherical(introSph));
    if (room) clampToAttic(camera.position);
    c.target.copy(it.target);
    if (it.t >= 1) intro.current = null;
  });

  // close-up of the shared tray: fly there, hold the pose, fly back to where we were
  const shot = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; ms: number; until: number; keepZoom?: boolean; back: { pos: THREE.Vector3; target: THREE.Vector3 } | null } | null>(null);
  // starts in the frame loop (after the opening flight, never during it)
  const beginShot = (pos: THREE.Vector3, tgt: THREE.Vector3, ms: number, keepZoom = false) => {
    shot.current = { pos, target: tgt, ms, until: -1, back: shot.current?.back ?? null, keepZoom };
  };
  const trayKey = trayFocus ? `${trayFocus.x.toFixed(2)},${trayFocus.z.toFixed(2)}` : '';
  useEffect(() => {
    if (!trayFocus || view === 'free') return;
    // from over the board, looking out at the tray (the throwing seats behind it)
    const tgt = new THREE.Vector3(trayFocus.x, BOARD_TOP, trayFocus.z);
    const inward = new THREE.Vector3(-trayFocus.x, 0, -trayFocus.z).normalize();
    beginShot(tgt.clone().addScaledVector(inward, 9).setY(BOARD_TOP + 9), tgt, 1e9, true);
    return () => {
      if (shot.current) (shot.current.until = 0), (shot.current.ms = 0);
    };
  }, [trayKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const deckKey = useRef('');
  const lead = useMemo(() => new THREE.Vector3(), []);
  const follow = useMemo(() => new THREE.Vector3(), []);
  const followVel = useMemo(() => new THREE.Vector3(), []);
  const want3 = useMemo(() => new THREE.Vector3(), []);
  const next3 = useMemo(() => new THREE.Vector3(), []);
  /** follow camera at the dice: the tray it looks at and the view (direction and zoom) to come back to */
  const diceKey = useRef('');
  const diceBack = useRef<THREE.Vector3 | null>(null);
  useFrame((_, rawDt) => {
    const c = controls.current;
    if (!c) return;
    // depth precision: a fixed tiny near plane makes far views flicker (z-fighting on the board's thin
    // layers), so it grows with the camera's height above the table
    const near = THREE.MathUtils.clamp((camera.position.y - BOARD_TOP) * 0.018, 0.05, 1.2);
    if (Math.abs(near - camera.near) > camera.near * 0.15) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    const lens = deckFocus?.() ?? null;
    let wantZoom = 1;
    if (lens) {
      const d = camera.position.distanceTo(want3.set(lens.x, lens.y, lens.z));
      const seen = lens.size * Math.max(CARD_VIEW, (CARD_VIEW * 0.7 * size.height) / Math.max(1, size.width));
      wantZoom = Math.max(1, (2 * d * Math.tan((camera.fov * Math.PI) / 360)) / seen);
    }
    if (Math.abs(wantZoom - camera.zoom) > 0.002) {
      camera.zoom += (wantZoom - camera.zoom) * (1 - Math.exp(-rawDt * 3.5));
      camera.updateProjectionMatrix();
    }
    // never inside a house or tower, whatever moved the camera there (orbit, zoom, free flight)
    if (intro.current) return;
    // flight out of the free camera (see FreeExit): ease position and look direction to the next view
    const ex = exit.current;
    if (ex) {
      if (!ex.go) {
        // no flight was started for it (the view did not change): hand the controls back
        if (++ex.wait > 3) {
          exit.current = null;
          bump((n) => n + 1);
        }
        return;
      }
      ex.t = Math.min(1, ex.t + Math.min(0.05, rawDt) / ex.secs);
      const e = ex.t * ex.t * ex.t * (ex.t * (ex.t * 6 - 15) + 10);
      camera.position.lerpVectors(ex.p0, ex.p1, e);
      camera.position.y += Math.sin(Math.PI * e) * ex.arc;
      camera.quaternion.slerpQuaternions(ex.q0, ex.q1, e);
      c.target.lerpVectors(ex.tFrom, ex.tTo, e);
      if (ex.t >= 1) {
        // landed: the controls take over exactly here, their limits opened around this pose first
        camera.position.copy(ex.p1);
        c.target.copy(ex.tTo);
        const o = new THREE.Spherical().setFromVector3(ex.p1.clone().sub(ex.tTo));
        c.minDistance = Math.min(c.minDistance, o.radius);
        c.maxDistance = Math.max(c.maxDistance, o.radius);
        c.minPolarAngle = Math.min(c.minPolarAngle, o.phi);
        c.maxPolarAngle = Math.max(c.maxPolarAngle, o.phi);
        lastAngles.current.polar = NaN;
        exit.current = null;
        bump((n) => n + 1);
      }
      return;
    }
    // my card is due (I landed on a card field): glide to the top-down view, where the deck and the
    // whole board are easy to click, stay there while the card is pulled and read, then glide back to
    // the view from before (the free camera too: it picks up where it was)
    const df = deckFocus?.() ?? null;
    const dk = df ? `${df.x.toFixed(2)},${df.z.toFixed(2)}` : '';
    if (dk !== deckKey.current) {
      if (deckKey.current && shot.current) (shot.current.until = 0), (shot.current.ms = 0);
      deckKey.current = dk;
      if (df) {
        // close on the deck, straight above: the card is big and easy to hit
        const pose = topDownPose(new THREE.Vector3(df.x, TARGET_Y, df.z), CARD_ZOOM);
        beginShot(pose.position, pose.target, 1e9);
      }
    }
    const sh = shot.current;
    if (sh) {
      const c2 = controls.current!;
      if (sh.until < 0 && sh.ms > 0) {
        sh.back ??= { pos: camera.position.clone(), target: c2.target.clone() };
        // dice shots only turn: as far away as the view was when they start
        if (sh.keepZoom) sh.pos.sub(sh.target).setLength(camera.position.distanceTo(c2.target)).add(sh.target);
        sh.until = performance.now() + sh.ms;
        startFly(sh.pos, sh.target);
      }
      if (performance.now() < sh.until) {
        // hold the close-up (the controls' angle limits would otherwise pull it back)
        if (!fly.current) {
          // the throw views can be zoomed: the distance follows the hand, the direction stays
          if (sh.keepZoom) sh.pos.sub(sh.target).setLength(camera.position.distanceTo(c2.target)).add(sh.target);
          camera.position.copy(sh.pos);
          c2.target.copy(sh.target);
          // the orbit controls are off in free mode: aim by hand
          if (freeView) camera.lookAt(c2.target);
          return;
        }
      } else {
        shot.current = null;
        if (sh.back) {
          if (charView) {
            const p = charPos?.();
            const tt = p ? new THREE.Vector3(p.x, TARGET_Y, p.z) : sh.back.target;
            // back to the character distance, not to the far pose the shot started from
            const off = sh.back.pos.clone().sub(sh.back.target);
            startFly(followPose(tt, off, off.length()), tt);
          } else if (view === 'topDown') {
            const pose = topDownPose();
            startFly(pose.position, pose.target);
          } else startFly(sh.back.pos, sh.back.target);
        }
      }
    }
    const dt = Math.min(1 / 20, rawDt);
    // follow camera: over to the dice to watch the throw, then back to the figure with my own zoom
    const tray = view === 'follow' && !shot.current ? (diceFocus?.() ?? null) : null;
    const tk = tray ? `${tray.x.toFixed(2)},${tray.z.toFixed(2)}` : '';
    if (tk !== diceKey.current) {
      if (tray) {
        if (!diceKey.current) {
          const off = camera.position.clone().sub(c.target);
          diceBack.current = off;
        }
        const tgt = new THREE.Vector3(tray.x, BOARD_TOP, tray.z);
        const inward = new THREE.Vector3(-tray.x, 0, -tray.z).normalize();
        const reach = diceBack.current!.length();
        startFly(tgt.clone().add(inward.multiplyScalar(6).setY(8.5).setLength(reach)), tgt);
      } else if (view === 'follow' && diceBack.current) {
        const p = charPos?.();
        if (p) {
          const tt = new THREE.Vector3(p.x, TARGET_Y, p.z);
          startFly(followPose(tt, diceBack.current, diceBack.current.length()), tt);
        }
      }
      diceKey.current = tk;
    }
    // never inside a house or tower: rise over it softly instead of popping up
    // (OrbitControls updates itself every frame; a second update here doubled its damping and stuttered)
    const need = clearHeight(camera.position);
    if (!freeView && camera.position.y < need) camera.position.y += (need - camera.position.y) * (1 - Math.exp(-dt * 10));
    const f = fly.current;
    if (f) {
      f.t = Math.min(1, f.t + dt / f.secs);
      // smootherstep: no jolt at the start, a long soft landing
      const e = f.t * f.t * f.t * (f.t * (f.t * 6 - 15) + 10);
      c.target.lerpVectors(f.tFrom, f.tTo, e);
      flySph.set(THREE.MathUtils.lerp(f.a.radius, f.b.radius, e), THREE.MathUtils.lerp(f.a.phi, f.b.phi, e), f.a.theta + f.turn * e);
      camera.position.setFromSpherical(flySph).add(c.target);
      // on the way round, stay inside the attic (not at the two ends, which are where they are)
      if (room) {
        flyRoom.copy(camera.position);
        clampToAttic(flyRoom);
        camera.position.lerp(flyRoom, Math.min(1, Math.sin(Math.PI * e) * 2));
      }
      if (freeView) camera.lookAt(c.target);
      if (f.t >= 1) fly.current = null;
      return;
    }
    // the character camera keeps the figure in the middle; the zoom stays whatever the player chose
    const track = charView && !diceKey.current ? charPos?.() : null;
    if (track) {
      // soft, unhurried follow: a damped spring glides the view after the figure (no jolts on its hops)
      want3.set(track.x, TARGET_Y, track.z);
      if (portrait) {
        // a tall phone screen: look a little past the figure, so it stands in the lower part and the
        // city fills the view instead of the empty table behind the board's edge
        lead.copy(c.target).sub(camera.position).setY(0);
        if (lead.lengthSq() > 1e-6) want3.addScaledVector(lead.normalize(), c.getDistance() * PORTRAIT_LEAD);
      }
      smoothDamp(c.target, want3, followVel, 0.55, dt, next3);
      follow.copy(next3).sub(c.target);
      c.target.add(follow);
      camera.position.add(follow);
    } else followVel.set(0, 0, 0);
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={!freeView && !exit.current}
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
      minDistance={freeView ? FLY_D * 0.5 : charView ? dist * 0.08 : dist * zoom[0]}
      maxDistance={dist * zoom[1]}
      autoRotate={autoRotate || cinematic}
      autoRotateSpeed={autoRotate ? 0.35 : 0.22}
    />
  );
}
