import * as T from 'three';
export const TAKEOFF = 0.89,
  AIR_TIME = 0.832,
  STAR_AT = TAKEOFF + AIR_TIME;
export const drift = (q: number) => 4.92 * q ** 1.57;
export const height = (q: number) => q * (9.6 - 6.86 * q) + 0.87 * q ** 4;
export const depthAt = (q: number) => -6.65 * q;
export const sizeAt = (q: number) => 1 - 0.997 * q ** 1.04;

// Sample the same flight curve at staggered times, independent of frame rate.
export function comet(scene: T.Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  g.translate(64, 64);
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, 64);
  halo.addColorStop(0, '#ffffff');
  halo.addColorStop(0.21, '#ffd36699');
  halo.addColorStop(0.52, '#ffb23335');
  halo.addColorStop(1, '#ffb00000');
  g.fillStyle = halo;
  g.fillRect(-64, -64, 128, 128);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.beginPath();
    g.moveTo(-14, 0);
    g.quadraticCurveTo(-4, -6, 0, -62);
    g.quadraticCurveTo(4, -6, 14, 0);
    g.fillStyle = '#ffeb99';
    g.fill();
  }
  g.scale(0.62, 0.62);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.beginPath();
    g.moveTo(-14, 0);
    g.quadraticCurveTo(-4, -6, 0, -62);
    g.quadraticCurveTo(4, -6, 14, 0);
    g.fillStyle = 'white';
    g.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const root = new T.Group();
  scene.add(root);
  root.visible = false;
  const stars = Array.from({ length: 44 }, () => {
    const spark = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false }));
    root.add(spark);
    return spark;
  });
  return {
    root,
    dispose() {
      root.removeFromParent();
      map.dispose();
      stars.forEach((s) => s.material.dispose());
    },
    frame(u: number, anchor: T.Object3D, calm: boolean) {
      root.visible = u > TAKEOFF + 0.16 && u < STAR_AT + 0.54;
      if (!root.visible) return;
      anchor.getWorldPosition(root.position);
      stars.forEach((s, i) => {
        const burst = i < 9,
          main = i === 0;
        const q = burst ? 1 : 0.21 + (0.78 * (i - 9)) / 35;
        const age = u - (TAKEOFF + AIR_TIME * q);
        const life = main ? 0.465 : burst ? 0.35 : 0.37 + 0.11 * Math.sin(i * 18) ** 2;
        const f = age / life;
        s.visible = f < 1 && f > -0.001 && (!calm || main);
        if (!s.visible) return;
        const a = i * 2.4,
          r = main ? 0 : burst ? 0.93 * Math.sqrt(f) : (0.08 + 0.27 * f) * Math.cos(14 * i);
        s.position.set(
          drift(q) + r * Math.sin(a),
          height(q) + sizeAt(q) * 1.24 + r * Math.cos(a) - (burst ? 0 : 0.24 * f * f),
          depthAt(q) + 0.15,
        );
        const peak = main ? 1.95 : burst ? 0.33 : 0.12 + 0.23 * Math.sin(i * 12) ** 2;
        const fade = T.MathUtils.smoothstep(f, 0, 0.135) * (1 - T.MathUtils.smoothstep(f, 0.19, 1));
        s.scale.setScalar(peak * fade);
        s.material.opacity = calm ? 0.45 : Math.min(1, fade * 2);
        s.material.rotation = main ? 0.74 * f - 0.14 : a + f * 0.85;
      });
    },
  };
}
