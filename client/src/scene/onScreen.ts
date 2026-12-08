// drei <Html calculatePosition>: the default screen position, kept inside the screen,
// so a name plate over a seat at the edge of a phone screen never gets cut off.
import * as THREE from 'three';

const v = new THREE.Vector3();

export function plateOnScreen(el: THREE.Object3D, camera: THREE.Camera, size: { width: number; height: number }) {
  const p = v.setFromMatrixPosition(el.matrixWorld).project(camera);
  const x = (p.x * size.width) / 2 + size.width / 2;
  const y = (-p.y * size.height) / 2 + size.height / 2;
  const m = Math.min(72, size.width * 0.19);
  return [Math.min(size.width - m, Math.max(m, x)), y];
}
