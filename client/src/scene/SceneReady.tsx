import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

/** Mount inside the scene's Suspense, after everything that loads: compiles every shader up front,
 * then reports ready after a few drawn frames, so a loading screen fades out onto a scene that
 * already runs smoothly. */
export function SceneReady({ onReady }: { onReady?: () => void }) {
  const { gl, scene, camera } = useThree();
  const frames = useRef(-1);
  const cb = useRef(onReady);
  cb.current = onReady;
  useEffect(() => {
    gl.compile(scene, camera);
    frames.current = 0;
  }, [gl, scene, camera]);
  useFrame(() => {
    if (frames.current < 0 || frames.current > 4) return;
    if (++frames.current === 4) cb.current?.();
  });
  return null;
}
