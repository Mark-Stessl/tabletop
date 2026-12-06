// The whole Stadtgold room for SgEnvironment's `room` slot: the attic clubhouse modelled in Blender
// (assets/room.py in assets/props.blend -> ../models/room.glb), vertex coloured with baked soft
// shadows. Table top at y = 0, same layout as ./dims.ts (the camera bounds and lights use it).

import { Suspense, useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { glowTexture } from '../../room/roomTextures';
import roomUrl from '../models/room.glb?url';
import { CM, FLOOR_Y, HALF_D, PENDANTS } from './dims';
import type { AtticTheme } from './theme';

type Nodes = Record<'room_shell' | 'room_furn' | 'room_glass' | 'room_out' | 'room_glow', THREE.Mesh>;
useGLTF.preload(roomUrl);

const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
const furnMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: '#d8e8ff', transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
// 8 pm: the painted sunset outside is dimmed to a late blue dusk
const outMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, color: '#5d6390' });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

/** fairy-light bulbs over the window (same formula as fairy_points in assets/room.py) */
function fairyBulbs(n = 19): [number, number, number][] {
  const y1 = FLOOR_Y + 225 * CM;
  return Array.from({ length: n }, (_, t) => {
    const f = ((t * 3) / (n - 1)) % 1;
    return [-36 + (72 * t) / (n - 1), y1 + 4 - 3.2 * Math.sin(Math.PI * f) - 0.75, -HALF_D + 0.8];
  });
}

function RoomModel() {
  const n = (useGLTF(roomUrl) as unknown as { nodes: Nodes }).nodes;
  // the room surrounds the camera: never cull it as a whole
  return (
    <group>
      <mesh geometry={n.room_shell.geometry} material={solidMat} receiveShadow frustumCulled={false} />
      <mesh geometry={n.room_furn.geometry} material={furnMat} castShadow receiveShadow frustumCulled={false} />
      <mesh geometry={n.room_out.geometry} material={outMat} frustumCulled={false} />
      <mesh geometry={n.room_glow.geometry} material={glowMat} frustumCulled={false} />
      <mesh geometry={n.room_glass.geometry} material={glassMat} frustumCulled={false} renderOrder={1} />
    </group>
  );
}

export function AtticRoom(_props: { theme?: AtticTheme }) {
  return (
    <Suspense fallback={null}>
      <RoomModel />
      <Curtains />
      <Glows />
    </Suspense>
  );
}

const glowVert = /* glsl */ `
  attribute float size;
  uniform float uScale;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uScale / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const glowFrag = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 uColor;
  void main() {
    float a = texture2D(map, gl_PointCoord).r;
    gl_FragColor = vec4(uColor * a * 0.55, 1.0);
  }
`;

/** soft additive halos around the pendant lamps and fairy-light bulbs: one draw call */
function Glows() {
  const gl = useThree((s) => s.gl);
  const { geometry, material } = useMemo(() => {
    const spots: [number, number, number, number][] = [
      ...PENDANTS.positions.map(([x, y, z]) => [x, y - 2, z, 16] as [number, number, number, number]),
      ...fairyBulbs().map(([x, y, z]) => [x, y, z, 2.2] as [number, number, number, number]),
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(spots.flatMap((s) => s.slice(0, 3))), 3));
    g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(spots.map((s) => s[3])), 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: glowVert,
      fragmentShader: glowFrag,
      uniforms: { map: { value: glowTexture() }, uScale: { value: 500 }, uColor: { value: new THREE.Color('#ffb468') } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geometry: g, material: m };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      (material.uniforms.map!.value as THREE.Texture).dispose();
      material.dispose();
    },
    [geometry, material],
  );

  // halo sizes in world units: pixels per unit at distance 1
  useFrame(({ camera }) => {
    const cam = camera as THREE.PerspectiveCamera;
    material.uniforms.uScale!.value = gl.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
  });

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />;
}

// ---- velvet curtains half drawn in front of the big window, on a brass rod ----------------------
const WIN = { hw: 100 * CM, y0: FLOOR_Y + 62 * CM, y1: FLOOR_Y + 225 * CM };
const ROD_Y = WIN.y1 + 7;
const CURTAIN_Z = -HALF_D + 3.2;
const DRAPE_W = 26;

/** one drape: deep folds, gathered by a tie-back a third of the way up; side -1 left, +1 right */
function drapeGeometry(side: number): THREE.BufferGeometry {
  const h = ROD_Y - WIN.y0 - 0.6;
  const g = new THREE.PlaneGeometry(DRAPE_W, h, 64, 40);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / DRAPE_W + 0.5; // 0 = outer edge, 1 = inner edge (after the mirror below)
    const v = p.getY(i) / h + 0.5; // 0 = bottom, 1 = rod
    // tie-back at v = 0.33: the inner part is pulled outwards, most at the tie, less at top and hem
    const tie = v < 0.33 ? 0.55 + 0.45 * (1 - v / 0.33) * 0.5 : 0.55 + 0.45 * ((v - 0.33) / 0.67) ** 1.4;
    const x = u * DRAPE_W * Math.min(1, tie);
    const fold = Math.sin(u * Math.PI * 11) * (0.7 + 0.5 * (1 - tie));
    p.setXYZ(i, side * (WIN.hw + 6 - x), WIN.y0 + 0.6 + v * h, fold);
  }
  g.computeVertexNormals();
  return g;
}

function Curtains() {
  const { left, right, mat, brass } = useMemo(
    () => ({
      left: drapeGeometry(-1),
      right: drapeGeometry(1),
      mat: new THREE.MeshPhysicalMaterial({ color: '#4c1622', roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#c25a6a'), sheenRoughness: 0.45, side: THREE.DoubleSide }),
      brass: new THREE.MeshStandardMaterial({ color: '#c99a4a', metalness: 0.85, roughness: 0.3 }),
    }),
    [],
  );
  useEffect(() => () => (left.dispose(), right.dispose(), mat.dispose(), brass.dispose()), [left, right, mat, brass]);
  return (
    <group position={[0, 0, CURTAIN_Z]}>
      <mesh geometry={left} material={mat} castShadow receiveShadow />
      <mesh geometry={right} material={mat} castShadow receiveShadow />
      <mesh material={brass} position={[0, ROD_Y + 0.6, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.45, 0.45, 2 * (WIN.hw + 12), 16]} />
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} material={brass} position={[sd * (WIN.hw + 12.6), ROD_Y + 0.6, 0]}>
          <sphereGeometry args={[1.1, 16, 12]} />
        </mesh>
      ))}
    </group>
  );
}
