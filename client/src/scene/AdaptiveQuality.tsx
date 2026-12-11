// Keeps the frame rate steady on weaker machines: when frames start to drop for a while the canvas
// renders fewer pixels, and it goes back to full sharpness once the machine copes again.

import { PerformanceMonitor } from '@react-three/drei';
import { useThree } from '@react-three/fiber';

export function AdaptiveQuality() {
  const setDpr = useThree((s) => s.setDpr);
  const initial = useThree((s) => s.viewport.initialDpr);
  return (
    <PerformanceMonitor
      flipflops={4}
      onChange={({ factor }) => setDpr(Math.max(0.75, initial * (0.55 + 0.45 * factor)))}
      onFallback={() => setDpr(Math.max(0.75, initial * 0.6))}
    />
  );
}
