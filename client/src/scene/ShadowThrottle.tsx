// Phones: shadow maps are redrawn only every `every`-th frame instead of every frame. The scene behind
// them is mostly static and pieces move slowly, so a frame of lag is invisible but the GPU saves a whole
// extra pass over the board on the other frames.
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

export function ShadowThrottle({ every = 2 }: { every?: number }) {
  const gl = useThree((s) => s.gl);
  const n = useRef(0);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useFrame(() => {
    if (n.current++ % every === 0) gl.shadowMap.needsUpdate = true;
  }, -1);
  return null;
}
