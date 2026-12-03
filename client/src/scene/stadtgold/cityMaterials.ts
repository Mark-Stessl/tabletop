// Materials of the realistic centre city (models/city.glb from assets/city_real.py). Every mesh of
// the city is one material ("city_m_<key>"); its UVs are in world units, one texture repeat per UV
// unit, so the textures drawn here line up with the model: a facade tile is 8 bays × 8 storeys, a
// shop tile 4 shop fronts × 1 storey, and so on. Textures are drawn once on canvases (no downloads):
// light, mostly neutral colours that the model's vertex colours tint (plaster shades, roof colours,
// car paint). Lit windows glow through an emissive map. The city has its own look, independent of
// the attic room around the table.

import * as THREE from 'three';

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvas(w = 512, h = 512) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  // glTF UVs run top-down (the exporter flips v): canvas row 0 is the top of a storey
  t.flipY = false;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** speckle noise over the whole canvas */
function noise(x: CanvasRenderingContext2D, w: number, h: number, n: number, dark: number, light: number, size = 2) {
  for (let i = 0; i < n; i++) {
    const v = rnd();
    x.fillStyle = v < 0.5 ? `rgba(0,0,0,${dark * rnd()})` : `rgba(255,255,255,${light * rnd()})`;
    x.fillRect(rnd() * w, rnd() * h, size, size);
  }
}

/** a window with frame, glass (sky reflection), sill and lintel; returns nothing, draws into x */
function windowAt(x: CanvasRenderingContext2D, wx: number, wy: number, ww: number, wh: number, frame: string, lit: boolean, curtain: boolean) {
  // reveal shadow
  x.fillStyle = 'rgba(0,0,0,0.35)';
  x.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
  x.fillStyle = frame;
  x.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
  const g = x.createLinearGradient(wx, wy, wx + ww, wy + wh);
  if (lit) {
    g.addColorStop(0, '#ffe3a8');
    g.addColorStop(1, '#e8a85a');
  } else {
    g.addColorStop(0, '#9fb6c8');
    g.addColorStop(0.45, '#3e5368');
    g.addColorStop(1, '#22303e');
  }
  x.fillStyle = g;
  x.fillRect(wx, wy, ww, wh);
  if (curtain && !lit) {
    x.fillStyle = 'rgba(240,232,218,0.75)';
    x.fillRect(wx, wy, ww * 0.22, wh);
    x.fillRect(wx + ww * 0.78, wy, ww * 0.22, wh);
  }
  // glazing bars
  x.fillStyle = frame;
  x.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
  x.fillRect(wx, wy + wh * 0.32, ww, 3);
  // sill and lintel
  x.fillStyle = 'rgba(255,255,255,0.85)';
  x.fillRect(wx - 5, wy + wh + 2, ww + 10, 5);
  x.fillStyle = 'rgba(0,0,0,0.25)';
  x.fillRect(wx - 5, wy + wh + 7, ww + 10, 2);
  x.fillStyle = 'rgba(255,255,255,0.5)';
  x.fillRect(wx - 3, wy - 7, ww + 6, 4);
}

type Facade = 'plaster' | 'brick' | 'stone';

/** 8 bays × 8 storeys of a city house (canvas top = top of the tile) */
function facade(kind: Facade) {
  const [c, x] = canvas();
  const [e, ex] = canvas();
  ex.fillStyle = '#000';
  ex.fillRect(0, 0, 512, 512);
  if (kind === 'brick') {
    x.fillStyle = '#d8c8bf';
    x.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 512 / 8; row++) {
      for (let k = -1; k < 512 / 20 + 1; k++) {
        const v = 0.75 + rnd() * 0.25;
        x.fillStyle = `rgb(${Math.round(168 * v)}, ${Math.round(84 * v)}, ${Math.round(62 * v)})`;
        x.fillRect(k * 20 + (row % 2) * 10, row * 8, 18, 6.5);
      }
    }
  } else if (kind === 'stone') {
    x.fillStyle = '#ece6da';
    x.fillRect(0, 0, 512, 512);
    noise(x, 512, 512, 5000, 0.08, 0.1);
    x.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < 512; y += 16) x.fillRect(0, y, 512, 1.5);
  } else {
    x.fillStyle = '#f4f1ea';
    x.fillRect(0, 0, 512, 512);
    noise(x, 512, 512, 7000, 0.06, 0.08);
  }
  for (let s = 0; s < 8; s++) {
    // a storey band
    if (kind !== 'brick') {
      x.fillStyle = 'rgba(0,0,0,0.06)';
      x.fillRect(0, s * 64 + 60, 512, 4);
    }
    for (let b = 0; b < 8; b++) {
      const lit = rnd() < 0.14;
      const wx = b * 64 + 18;
      const wy = s * 64 + (kind === 'stone' ? 10 : 14);
      const ww = 28;
      const wh = kind === 'stone' ? 42 : 36;
      windowAt(x, wx, wy, ww, wh, kind === 'brick' ? '#efe9df' : '#ffffff', lit, rnd() < 0.3);
      if (lit) {
        ex.fillStyle = '#ffd9a0';
        ex.fillRect(wx, wy, ww, wh);
      }
    }
  }
  return { map: tex(c), emissive: tex(e) };
}

/** glass curtain wall: 8 panels × 8 floors with mullions and spandrels */
function office(ribbon: boolean) {
  const [c, x] = canvas();
  const [e, ex] = canvas();
  ex.fillStyle = '#000';
  ex.fillRect(0, 0, 512, 512);
  for (let s = 0; s < 8; s++) {
    for (let b = 0; b < 8; b++) {
      const lit = rnd() < 0.18;
      const g = x.createLinearGradient(b * 64, s * 64, b * 64 + 64, s * 64 + 64);
      const k = rnd() * 0.15;
      g.addColorStop(0, lit ? '#f6e6c2' : `rgb(${150 + k * 200}, ${178 + k * 150}, ${198 + k * 100})`);
      g.addColorStop(1, lit ? '#d8b77a' : `rgb(${52 + k * 60}, ${74 + k * 60}, ${96 + k * 60})`);
      x.fillStyle = g;
      x.fillRect(b * 64, s * 64, 64, 64);
      if (lit) {
        ex.fillStyle = '#ffe1b0';
        ex.fillRect(b * 64 + 3, s * 64 + (ribbon ? 26 : 4), 58, ribbon ? 34 : 46);
      }
    }
    // spandrel / ribbon band
    x.fillStyle = ribbon ? '#e3e0d8' : '#5d6a76';
    x.fillRect(0, s * 64, 512, ribbon ? 24 : 8);
  }
  if (!ribbon) {
    x.fillStyle = '#c9d0d6';
    for (let b = 0; b <= 8; b++) x.fillRect(b * 64 - 2, 0, 4, 512);
  }
  // a broad diagonal sky reflection across the whole wall
  const r = x.createLinearGradient(0, 0, 512, 512);
  r.addColorStop(0, 'rgba(255,255,255,0.22)');
  r.addColorStop(0.5, 'rgba(255,255,255,0)');
  r.addColorStop(1, 'rgba(255,255,255,0.12)');
  x.fillStyle = r;
  x.fillRect(0, 0, 512, 512);
  return { map: tex(c), emissive: tex(e) };
}

/** 4 shop fronts × 1 storey: sign band, big windows, a door */
function shop() {
  const [c, x] = canvas(512, 128);
  const [e, ex] = canvas(512, 128);
  ex.fillStyle = '#000';
  ex.fillRect(0, 0, 512, 128);
  x.fillStyle = '#e9e3d8';
  x.fillRect(0, 0, 512, 128);
  const signs = ['#7a2f2a', '#2f4a5f', '#3f5a3a', '#6a5a3a', '#30302f', '#8a6a2a'];
  for (let b = 0; b < 4; b++) {
    const ox = b * 128;
    x.fillStyle = signs[Math.floor(rnd() * signs.length)]!;
    x.fillRect(ox + 6, 6, 116, 20);
    x.fillStyle = 'rgba(255,255,255,0.85)';
    x.fillRect(ox + 30, 13, 68, 6);
    const g = x.createLinearGradient(ox, 30, ox, 124);
    g.addColorStop(0, '#f3d9a6');
    g.addColorStop(1, '#a9845a');
    x.fillStyle = '#3a3c40';
    x.fillRect(ox + 8, 32, 112, 92);
    x.fillStyle = g;
    x.fillRect(ox + 12, 36, 70, 84);
    x.fillStyle = '#5b4632';
    x.fillRect(ox + 88, 40, 28, 84);
    x.fillStyle = '#d8c39a';
    x.fillRect(ox + 92, 46, 20, 40);
    ex.fillStyle = '#ffcf8f';
    ex.fillRect(ox + 12, 36, 70, 84);
  }
  return { map: tex(c), emissive: tex(e) };
}

function tiles(base: string, draw: (x: CanvasRenderingContext2D) => void, srgb = true) {
  const [c, x] = canvas(256, 256);
  x.fillStyle = base;
  x.fillRect(0, 0, 256, 256);
  draw(x);
  return tex(c, srgb);
}

let cache: Record<string, THREE.Material> | null = null;

/** material per city mesh key (created once) */
export function cityMaterials(): Record<string, THREE.Material> {
  if (cache) return cache;
  seed = 7;
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, ...o });
  const fac = (k: Facade) => {
    const t = facade(k);
    return std({ map: t.map, emissiveMap: t.emissive, emissive: '#ffffff', emissiveIntensity: 0.7, roughness: k === 'stone' ? 0.75 : 0.85 });
  };
  const off = (ribbon: boolean) => {
    const t = office(ribbon);
    return new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      flatShading: true,
      map: t.map,
      emissiveMap: t.emissive,
      emissive: '#ffffff',
      emissiveIntensity: 0.65,
      roughness: ribbon ? 0.35 : 0.14,
      metalness: ribbon ? 0.2 : 0.55,
      clearcoat: ribbon ? 0 : 0.8,
      envMapIntensity: 1.6,
    });
  };
  const sh = shop();
  cache = {
    plaster: fac('plaster'),
    brick: fac('brick'),
    stone: fac('stone'),
    office: off(false),
    office2: off(true),
    shop: std({ map: sh.map, emissiveMap: sh.emissive, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.6 }),
    roof: std({
      map: tiles('#e8e2dc', (x) => {
        for (let r = 0; r < 16; r++)
          for (let k = 0; k < 17; k++) {
            const v = 0.82 + rnd() * 0.18;
            x.fillStyle = `rgba(${Math.round(255 * v)},${Math.round(250 * v)},${Math.round(245 * v)},1)`;
            x.fillRect(k * 16 + (r % 2) * 8 - 8, r * 16, 15, 13);
            x.fillStyle = 'rgba(0,0,0,0.28)';
            x.fillRect(k * 16 + (r % 2) * 8 - 8, r * 16 + 13, 15, 3);
          }
      }),
      roughness: 0.8,
    }),
    flatroof: std({ map: tiles('#a9a69f', (x) => noise(x, 256, 256, 6000, 0.25, 0.2, 2)), roughness: 0.95 }),
    concrete: std({ map: tiles('#d9d5cc', (x) => noise(x, 256, 256, 3000, 0.08, 0.08, 3)), roughness: 0.9 }),
    asphalt: std({
      map: tiles('#55585d', (x) => {
        noise(x, 256, 256, 9000, 0.35, 0.18, 2);
      }),
      roughness: 0.92,
    }),
    sidewalk: std({
      map: tiles('#cfcac0', (x) => {
        noise(x, 256, 256, 2500, 0.08, 0.1, 2);
        x.fillStyle = 'rgba(0,0,0,0.16)';
        for (let i = 0; i <= 256; i += 64) {
          x.fillRect(i - 1, 0, 2, 256);
          x.fillRect(0, i - 1, 256, 2);
        }
      }),
      roughness: 0.88,
    }),
    plaza: std({
      map: tiles('#d8cdb8', (x) => {
        for (let r = 0; r < 16; r++)
          for (let k = 0; k < 9; k++) {
            const v = 0.85 + rnd() * 0.15;
            x.fillStyle = `rgb(${Math.round(222 * v)},${Math.round(208 * v)},${Math.round(184 * v)})`;
            x.fillRect(k * 32 + (r % 2) * 16 - 16, r * 16, 30, 14);
          }
      }),
      roughness: 0.8,
    }),
    grass: std({
      map: tiles('#6f9c4c', (x) => {
        noise(x, 256, 256, 12000, 0.25, 0.15, 2);
        x.fillStyle = 'rgba(255,255,255,0.05)';
        for (let i = 0; i < 256; i += 64) x.fillRect(i, 0, 32, 256);
      }),
      roughness: 0.95,
    }),
    sand: std({ map: tiles('#e8d6aa', (x) => noise(x, 256, 256, 8000, 0.12, 0.2, 2)), roughness: 0.95 }),
    leaf: std({ map: tiles('#d8dcd0', (x) => noise(x, 256, 256, 9000, 0.45, 0.35, 4), true), roughness: 0.9 }),
    bark: std({ map: tiles('#6e5440', (x) => noise(x, 256, 256, 3000, 0.4, 0.1, 3)), roughness: 0.95 }),
    wood: std({
      map: tiles('#9a7652', (x) => {
        x.fillStyle = 'rgba(0,0,0,0.3)';
        for (let i = 0; i < 256; i += 32) x.fillRect(0, i, 256, 2);
        noise(x, 256, 256, 2000, 0.15, 0.1, 3);
      }),
      roughness: 0.8,
    }),
    container: std({
      map: tiles('#e8e6e1', (x) => {
        for (let i = 0; i < 256; i += 16) {
          x.fillStyle = 'rgba(0,0,0,0.18)';
          x.fillRect(i, 0, 5, 256);
        }
      }),
      roughness: 0.6,
      metalness: 0.3,
    }),
    seats: std({
      map: tiles('#ffffff', (x) => {
        x.fillStyle = 'rgba(0,0,0,0.3)';
        for (let i = 0; i < 256; i += 32) x.fillRect(i, 0, 4, 256);
      }),
      roughness: 0.6,
    }),
    metal: std({ roughness: 0.32, metalness: 0.8, envMapIntensity: 1.3 }),
    glass: new THREE.MeshPhysicalMaterial({ vertexColors: true, color: '#9fb8c8', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.55, envMapIntensity: 2 }),
    lit: std({ emissive: '#ffd08a', emissiveIntensity: 1.4, roughness: 0.4 }),
    paint: std({ roughness: 0.45, metalness: 0.1 }),
  };
  return cache;
}
