// One switch for lighter rendering on phones and weak devices: touch screens, little memory or few cores.
// Scenes use it to drop the costliest extras (cube-map point-light shadows, huge shadow maps, a dpr above 1.5).

/** "Grafik: Niedrig" in the menu behind Esc (public/screen.js) */
const simple = () => (window as unknown as { tabletopScreen?: { get(): { quality: number } } }).tabletopScreen?.get().quality === 0;

type Nav = Navigator & { deviceMemory?: number };

export const LOW_POWER: boolean = (() => {
  if (typeof window === 'undefined') return false;
  if (simple()) return true;
  const nav = navigator as Nav;
  const coarse = !!window.matchMedia?.('(pointer: coarse)').matches;
  const smallMem = (nav.deviceMemory ?? 8) <= 4;
  const fewCores = (nav.hardwareConcurrency ?? 8) <= 4;
  return coarse || smallMem || fewCores;
})();

/** device-pixel-ratio range for a Canvas: phones stop at 1.5 (sharp enough, far fewer pixels to shade) */
export const SCENE_DPR: [number, number] = LOW_POWER ? [0.5, 1.5] : [0.5, 2];

/** phones get the flat card table (no 3D room): touch screens, or ?flat=1 to try it, ?flat=0 to force 3D */
export const FLAT_VIEW: boolean = (() => {
  if (typeof window === 'undefined') return false;
  const q = new URLSearchParams(location.search).get('flat');
  if (q === '1') return true;
  if (q === '0') return false;
  return !!window.matchMedia?.('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 820;
})();
