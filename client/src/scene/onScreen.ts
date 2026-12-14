// drei <Html calculatePosition>: the default screen position, kept inside the screen,
// so a name plate over a seat at the edge of the screen never gets cut off (at the top either: the
// player opposite sits high up, and their plate belongs under the top bar, not above the window).
import * as THREE from 'three';

const v = new THREE.Vector3();
/** clear of the buttons along the top */
const TOP = 72;

export function plateOnScreen(el: THREE.Object3D, camera: THREE.Camera, size: { width: number; height: number }) {
  const p = v.setFromMatrixPosition(el.matrixWorld).project(camera);
  const x = (p.x * size.width) / 2 + size.width / 2;
  const y = (-p.y * size.height) / 2 + size.height / 2;
  const m = Math.min(72, size.width * 0.19);
  return [Math.min(size.width - m, Math.max(m, x)), Math.max(TOP, y)];
}
