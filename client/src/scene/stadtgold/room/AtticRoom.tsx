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
const outMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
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
