// The Farbblitz table's surface detail (canvas textures, no image assets). Both textures are light
// and multiply the model's vertex colours, so the greens, browns and the brass line stay as built:
//  - felt: fibres, soft mottling, a worn darker edge, a stitched seam, the centre ring, faint lettering
//  - wood: lacquered grain on the rim, the top's edge and the pedestal
// The glb has no UVs: they are projected from above (felt) or from above plus height (wood).

import * as THREE from 'three';
import { makeWoodTexture } from '../textures';
import { rng } from '../room/kit';

const R_FELT = 0.72;

function feltTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  const m = S / 2;
  const R = S / 2;
  const r = rng(17);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, S, S);
  // soft mottling
  for (let i = 0; i < 260; i++) {
    const px = r() * S;
    const py = r() * S;
    const rad = 20 + r() * 70;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    const dark = r() > 0.5;
    g.addColorStop(0, dark ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  // fibres
  x.lineWidth = 1;
  for (let i = 0; i < 30000; i++) {
    const px = r() * S;
    const py = r() * S;
    const a = r() * Math.PI;
    const l = 2 + r() * 5;
    x.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${0.05 + r() * 0.08})` : `rgba(0,0,0,${0.04 + r() * 0.07})`;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    x.stroke();
  }
  // worn, darker edge where hands rest and the felt meets the rim
  const v = x.createRadialGradient(m, m, R * 0.55, m, m, R);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.8, 'rgba(0,0,0,0.12)');
  v.addColorStop(1, 'rgba(0,0,0,0.32)');
  x.fillStyle = v;
  x.fillRect(0, 0, S, S);
  const circle = (rad: number, style: string, w: number, dash: number[] = []) => {
    x.setLineDash(dash);
    x.strokeStyle = style;
    x.lineWidth = w;
    x.beginPath();
    x.arc(m, m, rad, 0, Math.PI * 2);
    x.stroke();
    x.setLineDash([]);
  };
  // stitched seam: a pressed groove with light thread on it
  circle(R * 0.94, 'rgba(0,0,0,0.22)', 7);
  circle(R * 0.94, 'rgba(255,250,235,0.75)', 3, [11, 8]);
  // centre ring (the play area), a fine double line
  circle(R * 0.42, 'rgba(0,0,0,0.2)', 5);
  circle(R * 0.42 + 6, 'rgba(255,255,255,0.22)', 1.5);
  // the name, faintly pressed into the felt along both arcs
  x.font = '800 44px system-ui, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = 'rgba(255,255,255,0.16)';
  const word = 'FARBBLITZ';
  for (const [mid, flip] of [[-Math.PI / 2, false], [Math.PI / 2, true]] as const) {
    const rad = R * 0.7;
    const step = 0.085;
    for (let i = 0; i < word.length; i++) {
      const a = mid + (flip ? -1 : 1) * (i - (word.length - 1) / 2) * step;
      x.save();
      x.translate(m + Math.cos(a) * rad, m + Math.sin(a) * rad);
      x.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2));
      x.fillText(word[i]!, 0, 0);
      x.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** copy of `geo` with UVs projected from above (felt) or from above plus height (wood) */
function withUV(geo: THREE.BufferGeometry, felt: boolean) {
  const g = geo.clone();
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    if (felt) {
      uv[i * 2] = p.getX(i) / (2 * R_FELT) + 0.5;
      uv[i * 2 + 1] = 0.5 - p.getZ(i) / (2 * R_FELT);
    } else {
      uv[i * 2] = p.getX(i) * 0.9 + 0.5;
      uv[i * 2 + 1] = (p.getZ(i) + p.getY(i)) * 0.9;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

let cache: { wood: THREE.Material; felt: THREE.Material } | null = null;

/** lacquered wood and fibrous felt for the table (made once) */
export function tableMaterials() {
  if (cache) return cache;
  const grain = makeWoodTexture({ base: '#f1e2cf', dark: '#b08a66', light: '#ffffff', seed: 23, rings: 120, size: 1024 }, 1);
  cache = {
    wood: new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      flatShading: true,
      map: grain,
      roughness: 0.42,
      metalness: 0.05,
      clearcoat: 0.6,
      clearcoatRoughness: 0.22,
    }),
    felt: new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      flatShading: true,
      map: feltTexture(),
      roughness: 1,
      metalness: 0,
      sheen: 1,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color('#7fd6ad'),
    }),
  };
  return cache;
}

export const tableGeometry = (() => {
  const seen = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
  return (geo: THREE.BufferGeometry, felt: boolean) => {
    let g = seen.get(geo);
    if (!g) seen.set(geo, (g = withUV(geo, felt)));
    return g;
  };
})();
