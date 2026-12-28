// Keeps the frame rate steady on weaker machines: when frames start to drop for a while the canvas
// renders fewer pixels, and it goes back to full sharpness once the machine copes again.
// Add `&perf=1` to the address to see an fps panel and the draw-call count (to report lag with numbers).

import { PerformanceMonitor, Stats } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';

const SHOW_PERF = typeof location !== 'undefined' && new URLSearchParams(location.search).has('perf');

function PerfReadout() {
  const gl = useThree((s) => s.gl);
  const el = useRef<HTMLDivElement | null>(null);
  useFrame(() => {
    if (!el.current) {
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:99999;padding:3px 7px;font:11px/1.3 monospace;color:#9f9;background:#000a;border-radius:4px;pointer-events:none';
      document.body.appendChild(d);
      el.current = d;
    }
    const i = gl.info.render;
    el.current.textContent = `calls ${i.calls} · tris ${(i.triangles / 1000).toFixed(0)}k · dpr ${gl.getPixelRatio().toFixed(2)}`;
  });
  return null;
}

/** `floor`: never fewer pixels than this (cards turn into blocks below 1) */
export function AdaptiveQuality({ floor = 0.75 }: { floor?: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const initial = useThree((s) => s.viewport.initialDpr);
  return (
    <>
      <PerformanceMonitor
        flipflops={4}
        onChange={({ factor }) => setDpr(Math.max(floor, initial * (0.55 + 0.45 * factor)))}
        onFallback={() => setDpr(Math.max(floor, initial * 0.6))}
      />
      {SHOW_PERF && <Stats />}
      {SHOW_PERF && <PerfReadout />}
    </>
  );
}
