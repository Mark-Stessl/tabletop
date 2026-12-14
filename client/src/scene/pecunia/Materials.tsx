import { useLayoutEffect, useRef, useMemo, useEffect } from 'react';
import * as T from 'three';
import { coinGeometry } from '../stadtgold/coinModel';

// Extrusion points down so the local origin is the printed surface.
function cardGeometry() {
  const s = new T.Shape(),
    x = 0.4,
    z = 0.535,
    r = 0.046;
  s.moveTo(-x + r, -z);
  s.lineTo(x - r, -z);
  s.quadraticCurveTo(x, -z, x, -z + r);
  s.lineTo(x, z - r);
  s.quadraticCurveTo(x, z, x - r, z);
  s.lineTo(-x + r, z);
  s.quadraticCurveTo(-x, z, -x, z - r);
  s.lineTo(-x, -z + r);
  s.quadraticCurveTo(-x, -z, -x + r, -z);
  const geo = new T.ExtrudeGeometry(s, { depth: 0.0066, bevelEnabled: false, curveSegments: 5 });
  const { position: p, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.8 + 0.5, p.getY(i) / 1.07 + 0.5);
  geo.translate(0, 0, -0.0066);
  geo.rotateX(-Math.PI / 2);
  return geo;
}
const sheet = cardGeometry();
const edge = new T.MeshStandardMaterial({ color: '#fff1d2', roughness: 0.89 });
export function Paper({ map, count = 1 }: { map: T.Texture; count?: number }) {
  const ref = useRef<T.InstancedMesh>(null);
  const faces = useMemo(
    () => [
      new T.MeshStandardMaterial({
        map,
        roughness: 0.84,
        emissiveMap: map,
        emissive: '#ffffff',
        emissiveIntensity: 0.34,
      }),
      edge,
    ],
    [map],
  );
  useEffect(() => () => faces[0].dispose(), [faces]);
  useLayoutEffect(() => {
    const mesh = ref.current!,
      m = new T.Matrix4();
    for (let i = 0; i < count; i++) {
      const shift = count > 1 ? 0.013 : 0;
      m.makeRotationY(shift * 1.65 * Math.sin(i * 3.92));
      m.setPosition(shift * Math.sin(i * 2.15), 0.008 * (i - count + 1), shift * Math.cos(i * 4.037));
      mesh.setMatrixAt(i, m);
      const tint = count === 1 || i === count - 1 ? 1 : 0.64 + 0.33 * Math.abs(Math.sin(i * 4.3));
      mesh.setColorAt(i, new T.Color(tint, tint, tint));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    mesh.computeBoundingSphere();
    return () => {
      mesh.dispose();
    };
  }, [count, faces]);
  return (
    <instancedMesh
      key={count}
      ref={ref}
      castShadow
      receiveShadow
      args={[sheet, faces, count]}
      dispose={null}
    />
  );
}

function struck(gold: boolean, relief: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.translate(128, 128);
  const shade = relief ? '#262626' : gold ? '#74400b' : '#591114',
    light = relief ? '#fdfdfd' : gold ? '#fff0a1' : '#ffd593';
  const grad = c.createLinearGradient(-90, -80, 60, 120);
  const colors = gold
    ? ['#a76814', '#ffdf77', '#b97c22', '#ffe28c']
    : ['#7e121d', '#e2442b', '#a51414', '#fb6136'];
  colors.forEach((v, i) => grad.addColorStop(i / 3, v));
  c.fillStyle = relief ? '#777' : grad;
  c.fillRect(-128, -128, 256, 256);
  for (const [r, w] of [
    [121, 12],
    [110, 4],
    [84, 3],
  ]) {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.strokeStyle = r === 121 ? light : shade;
    c.lineWidth = w;
    c.stroke();
  }
  for (let i = 0; i < 32; i++) {
    c.rotate(Math.PI / 16);
    c.fillStyle = light;
    c.beginPath();
    c.ellipse(0, -97, 4, 6, 0.45, 0, Math.PI * 2);
    c.fill();
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 92px Georgia';
  for (const offset of [5, 0]) {
    c.save();
    c.translate(offset, offset);
    c.fillStyle = offset ? shade : light;
    if (gold) {
      c.fillText('HS', 0, -2);
      c.fillRect(-26, 38, 52, 5);
    } else
      c.fill(
        new Path2D(
          'M-46 -60H46V-49H39Q39 -17 12 0Q39 17 39 49H46V60H-46V49H-39Q-39 17 -12 0Q-39 -17 -39 -49H-46Z M-25 -45Q-25 -23 0 -8Q25 -23 25 -45Z M-25 45H25Q25 23 0 8Q-25 23 -25 45Z',
        ),
        'evenodd',
      );
    c.restore();
  }
  const texture = new T.CanvasTexture(canvas);
  if (!relief) texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
function mint(gold: boolean) {
  const map = struck(gold, false),
    bumpMap = struck(gold, true);
  const rim = new T.MeshStandardMaterial({
    color: gold ? '#dca334' : '#ba2119',
    metalness: 0.43,
    roughness: 0.4,
  });
  const face = new T.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 1.55,
    roughness: 0.39,
    metalness: gold ? 0.48 : 0.23,
    emissiveMap: map,
    emissive: '#fff',
    emissiveIntensity: 0.16,
  });
  return { geometry: coinGeometry(gold ? 0.15 : 0.064, gold ? 0.049 : 0.043), materials: [rim, face, face] };
}
let money: ReturnType<typeof mint>, marker: ReturnType<typeof mint>;
export function Token({ gold }: { gold: boolean }) {
  const m = gold ? (money ??= mint(true)) : (marker ??= mint(false));
  return <mesh geometry={m.geometry} material={m.materials} castShadow receiveShadow dispose={null} />;
}
