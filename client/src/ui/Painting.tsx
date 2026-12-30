// A picture that fills its box and is there at once. The browser unpacks an <img> only when it is first seen, which
// stops everything for a moment with pictures of this size. Here that is done beforehand, beside the page.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const KEEP = 8;
const kept = new Map<string, { job: Promise<ImageBitmap | null>; bitmap: ImageBitmap | null }>();

/** fetches and unpacks it, in the size of the screen */
export function layOut(src: string) {
  let one = kept.get(src);
  if (one) {
    // the last used ones stay
    kept.delete(src);
    kept.set(src, one);
    return one.job;
  }
  one = { bitmap: null, job: Promise.resolve(null) };
  const it = one;
  const width = Math.min(2560, Math.ceil(Math.max(innerWidth, (innerHeight * 16) / 9) * Math.min(devicePixelRatio, 2) * 1.12));
  it.job = fetch(src)
    .then((r) => r.blob())
    .then((b) => createImageBitmap(b, { resizeWidth: width, resizeQuality: 'high' }))
    .then((b) => (it.bitmap = b))
    .catch(() => (kept.delete(src), null));
  kept.set(src, it);
  if (kept.size > KEEP) kept.delete(kept.keys().next().value!);
  return it.job;
}

export function Painting({ src, className, onLoad }: { src: string; className: string; onLoad?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [plain, setPlain] = useState(false);
  const loaded = useRef(onLoad);
  loaded.current = onLoad;
  const paint = (b: ImageBitmap) => {
    const c = canvas.current;
    if (!c) return;
    c.width = b.width;
    c.height = b.height;
    c.getContext('2d')?.drawImage(b, 0, 0);
    loaded.current?.();
  };
  useLayoutEffect(() => {
    const b = kept.get(src)?.bitmap;
    if (b) paint(b);
  }, [src]);
  useEffect(() => {
    if (kept.get(src)?.bitmap) return;
    let dead = false;
    void layOut(src).then((b) => !dead && (b ? paint(b) : setPlain(true)));
    return () => {
      dead = true;
    };
  }, [src]);
  if (plain) return <img src={src} alt="" draggable={false} className={className} onLoad={onLoad} />;
  return <canvas ref={canvas} className={className} aria-hidden />;
}
