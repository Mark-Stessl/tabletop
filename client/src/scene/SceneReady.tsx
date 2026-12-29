import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { warmAll } from './bites';

/** Mount inside the scene's Suspense, after everything that loads: compiles every shader up front,
 * then reports ready after a few drawn frames, so a loading screen fades out onto a scene that
 * already runs smoothly. */
export function SceneReady({ onReady }: { onReady?: () => void }) {
  const { gl, scene, camera } = useThree();
  const frames = useRef(-1);
  const cb = useRef(onReady);
  cb.current = onReady;
  useEffect(() => {
    gl.debug.checkShaderErrors = false; // asking after every shader makes the page wait for the graphics card
    gl.compile(scene, camera);
    frames.current = 0;
  }, [gl, scene, camera]);
  useFrame(() => {
    if (frames.current < 0 || frames.current > 4) return;
    if (++frames.current === 4) cb.current?.();
  });
  return null;
}

/**
 * For the backdrop previews: the canvas starts with frameloop "never"; this compiles every shader in
 * the background (a few at a time, no stall), then lets the scene run while it is the shown backdrop and
 * pauses it while another game's backdrop is shown (kept alive, so switching back is instant).
 * Reports ready after a few drawn frames.
 */
export function PreviewWarmup({ active = true, onReady }: { active?: boolean; onReady?: () => void }) {
  const { gl, scene, camera, setFrameloop } = useThree();
  const [warm, setWarm] = useState(false);
  const frames = useRef(0);
  const cb = useRef(onReady);
  cb.current = onReady;
  useEffect(() => {
    let dead = false;
    gl.debug.checkShaderErrors = false;
    warmAll(gl, scene, camera, () => dead)
      .catch(() => undefined)
      .then(() => {
        if (!dead) setWarm(true);
      });
    return () => {
      dead = true;
    };
  }, [gl, scene, camera]);
  useEffect(() => setFrameloop(warm && active ? 'always' : 'never'), [warm, active, setFrameloop]);
  useFrame(() => {
    if (frames.current > 30) return;
    if (++frames.current === 30) cb.current?.(); // about half a second of running: texture uploads and the first hitches are over before the fade
  });
  return null;
}
