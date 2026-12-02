// Cozy teen room around the game table: built once, merged into ~one mesh per material.
// The table top is at y = 0 (the board sits on it); everything else stands on the floor below.

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Kit } from './kit';
import { createRoomMaterials } from './materials';
import { buildShell } from './shell';
import { buildFurniture } from './furniture';
import { glowTexture } from './roomTextures';
import type { GlowSpot } from './props';

export function Room() {
  const { mats, dispose } = useMemo(createRoomMaterials, []);
  const { batches, glows, lights } = useMemo(() => {
    const kit = new Kit();
    const glows: GlowSpot[] = [];
    buildShell(kit);
    const lights = buildFurniture(kit, glows);
    return { batches: kit.build(), glows, lights };
  }, []);

  useEffect(
    () => () => {
      dispose();
      for (const b of batches) b.geometry.dispose();
    },
    [dispose, batches],
  );

  return (
    <group>
      {batches.map((b) => (
        <mesh
          key={b.key}
          geometry={b.geometry}
          material={mats[b.material]}
          castShadow={b.cast}
          receiveShadow={b.material !== 'outside' && b.material !== 'glow' && b.material !== 'contact'}
          // the merged room is one big object: never cull it as a whole
          frustumCulled={false}
          renderOrder={b.material === 'curtain' || b.material === 'glass' ? 1 : 0}
        />
      ))}
      <Glows spots={glows} />
      {/* warm practical lights: the desk lamp and the fairy lights over the bed (no shadows) */}
      <pointLight position={lights.deskLamp} color="#ffb766" intensity={170} distance={70} decay={2} />
      <pointLight position={lights.fairy} color="#ffae5c" intensity={150} distance={80} decay={2} />
    </group>
  );
}

const glowVert = /* glsl */ `
  attribute float size;
  attribute vec3 color;
  uniform float uScale;
  varying vec3 vColor;
  void main() {
    vColor = color;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uScale / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const glowFrag = /* glsl */ `
  uniform sampler2D map;
  uniform float uStrength;
  varying vec3 vColor;
  void main() {
    float a = texture2D(map, gl_PointCoord).r;
    gl_FragColor = vec4(vColor * a * uStrength, 1.0);
  }
`;

/** Soft additive halos around lamps, candles and fairy-light bulbs: a single draw call. */
function Glows({ spots }: { spots: GlowSpot[] }) {
  const gl = useThree((s) => s.gl);
  const { geometry, material } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(spots.length * 3);
    const col = new Float32Array(spots.length * 3);
    const size = new Float32Array(spots.length);
    const c = new THREE.Color();
    spots.forEach((s, i) => {
      pos.set(s.p, i * 3);
      c.set(s.color);
      col.set([c.r, c.g, c.b], i * 3);
      size[i] = s.size;
    });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(size, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: glowVert,
      fragmentShader: glowFrag,
      uniforms: { map: { value: glowTexture() }, uScale: { value: 500 }, uStrength: { value: 0.55 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geometry: g, material: m };
  }, [spots]);

  useEffect(
    () => () => {
      geometry.dispose();
      (material.uniforms.map.value as THREE.Texture).dispose();
      material.dispose();
    },
    [geometry, material],
  );

  // keep halo sizes in world units: pixels per unit at distance 1
  useFrame(({ camera }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const h = gl.domElement.height;
    material.uniforms.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
  });

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />;
}
