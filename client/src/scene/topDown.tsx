// "Von oben": one shared switch (button / T key) and one rig per scene that glides the camera
// straight above the table and back. The rig works with drei's default OrbitControls (Mensch,
// Hoppelstumpf, Orakel) and with a fixed camera (Farbblitz: pass `target` and `height`).

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface TopState {
  on: boolean;
  n: number;
}
let state: TopState = { on: false, n: 0 };
const subs = new Set<() => void>();
const set = (next: TopState) => {
  state = next;
  subs.forEach((f) => f());
};
export const toggleTopDown = () => set({ on: !state.on, n: state.n + 1 });
export const resetTopDown = () => {
  if (state.on) set({ on: false, n: state.n + 1 });
};
export function useTopDown(): TopState {
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => state,
  );
}

/** a scene that knows its board writes the exact top view here: the point to look at and the distance */
export const topFit: { current: { target: [number, number, number]; dist: number } | null } = { current: null };

const FLY_S = 0.9;
/** polar angle of the top view: a hair off vertical keeps the camera's "up" well defined */
const TOP_POLAR = 0.06;

interface Pose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

export function TopDownRig({ target, height, scale = 1, polar = TOP_POLAR }: { target?: [number, number, number]; height?: number; scale?: number; polar?: number }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as
    | { target: THREE.Vector3; minPolarAngle: number; update: () => void }
    | null;
  const invalidate = useThree((s) => s.invalidate);
  const regress = useThree((s) => s.performance.regress);
  const st = useTopDown();
  const saved = useRef<{ pose: Pose; minPolar: number } | null>(null);
  const fly = useRef<{ from: Pose; to: Pose; t: number; restoreMin: boolean } | null>(null);
  const first = useRef(true);

  useEffect(() => () => resetTopDown(), []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const fit = topFit.current;
    const here: Pose = {
      pos: camera.position.clone(),
      target: controls ? controls.target.clone() : new THREE.Vector3(...(target ?? [0, 0.6, 0])),
    };
    if (st.on) {
      saved.current = { pose: { pos: here.pos.clone(), target: here.target.clone() }, minPolar: controls?.minPolarAngle ?? 0 };
      const off = here.pos.clone().sub(here.target);
      const flat = new THREE.Vector3(off.x, 0, off.z);
      if (flat.lengthSq() < 1e-6) flat.set(0, 0, 1);
      flat.normalize();
      // scale: a top view needs more distance than the tilted one to keep a square board inside the HUD
      const d = fit ? fit.dist : Math.max(off.length() * scale, height ?? 0);
      // the board's own middle, not wherever the tilted view happened to look
      const mid = fit ? new THREE.Vector3(...fit.target) : here.target.clone();
      const to = mid.clone().addScaledVector(flat, Math.sin(polar) * d).addScaledVector(new THREE.Vector3(0, 1, 0), Math.cos(polar) * d);
      if (controls) controls.minPolarAngle = 0;
      fly.current = { from: here, to: { pos: to, target: mid }, t: 0, restoreMin: false };
    } else if (saved.current) {
      fly.current = { from: here, to: saved.current.pose, t: 0, restoreMin: true };
    }
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.n]);

  const tmp = useRef(new THREE.Vector3());
  useFrame((_, dt) => {
    const f = fly.current;
    if (!f) return;
    // the swing shows the whole table at once: render fewer pixels until the camera has landed
    regress();
    f.t = Math.min(1, f.t + Math.min(0.05, dt) / FLY_S);
    const e = f.t * f.t * (3 - 2 * f.t);
    const tgt = tmp.current.lerpVectors(f.from.target, f.to.target, e);
    // swing round the target (not along the chord): lerp the offset's direction and length
    const a = f.from.pos.clone().sub(f.from.target);
    const b = f.to.pos.clone().sub(f.to.target);
    const len = THREE.MathUtils.lerp(a.length(), b.length(), e);
    const off = a.normalize().lerp(b.normalize(), e).setLength(len);
    camera.position.copy(tgt).add(off);
    if (controls) {
      controls.target.copy(tgt);
      controls.update();
    } else camera.lookAt(tgt);
    invalidate();
    if (f.t >= 1) {
      fly.current = null;
      if (f.restoreMin && controls && saved.current) controls.minPolarAngle = saved.current.minPolar;
    }
  });
  return null;
}
