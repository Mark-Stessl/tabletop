// The owner's portrait for the sold sign: the token's illustration (ui/stadtgold/TokenIcon) on a
// cream plate ringed in the seat colour, drawn into a canvas texture.

import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import type { SgToken } from '@tabletop/shared';
import { GLYPH } from '../../ui/stadtgold/TokenIcon';

const SIZE = 256;

function plate(x: CanvasRenderingContext2D, color: string) {
  x.clearRect(0, 0, SIZE, SIZE);
  x.beginPath();
  x.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, Math.PI * 2);
  x.fillStyle = color;
  x.fill();
  x.beginPath();
  x.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 22, 0, Math.PI * 2);
  x.fillStyle = '#f6efe0';
  x.fill();
}

/** Call from an effect (renders the SVG synchronously); dispose the texture when done. */
export function portraitTexture(token: SgToken, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const x = canvas.getContext('2d')!;
  plate(x, color);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const div = document.createElement('div');
  const root = createRoot(div);
  flushSync(() =>
    root.render(
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width={SIZE} height={SIZE}>
        {GLYPH[token]}
      </svg>,
    ),
  );
  const markup = div.innerHTML;
  root.unmount();
  const img = new Image();
  img.onload = () => {
    plate(x, color);
    x.drawImage(img, 34, 30, SIZE - 68, SIZE - 68);
    tex.needsUpdate = true;
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  return tex;
}
