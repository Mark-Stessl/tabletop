// Rooms were too bright: one place to set how much light the renderer lets through (tone-mapping
// exposure, free on the GPU) per scene.

import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

export function Exposure({ value }: { value: number }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const before = gl.toneMappingExposure;
    gl.toneMappingExposure = value;
    invalidate();
    return () => {
      gl.toneMappingExposure = before;
    };
  }, [gl, value, invalidate]);
  return null;
}
