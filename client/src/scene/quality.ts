// One switch for lighter rendering on phones and weak devices: touch screens, little memory or few cores.
// Scenes use it to drop the costliest extras (cube-map point-light shadows, huge shadow maps, a dpr above 1.5).

type Nav = Navigator & { deviceMemory?: number };

export const LOW_POWER: boolean = (() => {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Nav;
  const coarse = !!window.matchMedia?.('(pointer: coarse)').matches;
  const smallMem = (nav.deviceMemory ?? 8) <= 4;
  const fewCores = (nav.hardwareConcurrency ?? 8) <= 4;
  return coarse || smallMem || fewCores;
})();

/** device-pixel-ratio range for a Canvas: phones stop at 1.5 (sharp enough, far fewer pixels to shade) */
export const SCENE_DPR: [number, number] = LOW_POWER ? [1, 1.5] : [1, 2];
