import { useEffect, useMemo, useRef } from 'react';
import { reduced } from './motion';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';

type C = CanvasRenderingContext2D;
export function paint(w: number, h: number, draw: (c: C) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function Box({
  x = 0,
  y = 0,
  z = 0,
  w,
  h,
  d,
  color,
  map,
}: {
  x?: number;
  y?: number;
  z?: number;
  w: number;
  h: number;
  d: number;
  color?: string;
  map?: T.Texture;
}) {
  return (
    <mesh castShadow={w < 17 && d < 14} receiveShadow position={[x, y, z]}>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={color} map={map ?? null} />
    </mesh>
  );
}
function wood(c: C) {
  let seed = 25;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 12; i++) {
    const y = i * 100;
    c.fillStyle = ['#a65c31', '#9a4f26', '#a96032', '#86401f'][i % 4];
    c.fillRect(0, y, 2048, 100);
    for (let n = 0; n < 175; n++) {
      c.strokeStyle = rand() > 0.5 ? '#ffcd7917' : '#42110030';
      c.lineWidth = 0.2 + rand() * 2;
      let a = rand() * 2300 - 500,
        b = y + rand() * 99;
      c.beginPath();
      c.moveTo(a, b);
      c.bezierCurveTo(a + 160, b + rand() * 31 - 15, a + 300, b - 18, a + 740, b + rand() * 4);
      c.stroke();
    }
    for (let j = 0; j < 4; j++) {
      const x = rand() * 2048;
      c.strokeStyle = '#53180c44';
      for (let f = 1; f < 6; f++) {
        c.beginPath();
        c.ellipse(x, y + 48, 12 * f, 3 * f, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }
    const wash = c.createLinearGradient(0, y, 0, y + 100);
    wash.addColorStop(0, '#2d100c55');
    wash.addColorStop(0.08, '#ffb25b15');
    wash.addColorStop(0.6, '#8e3e1009');
    wash.addColorStop(1, '#37120352');
    c.fillStyle = wash;
    c.fillRect(0, y, 2048, 100);
    c.fillStyle = '#32150d';
    c.fillRect(0, y, 2048, 3);
    c.fillStyle = '#ffcb7577';
    c.fillRect(0, y + 3, 2048, 2);
  }
  const shade = c.createRadialGradient(1024, 600, 160, 1024, 600, 1170);
  shade.addColorStop(0, '#ffbc6717');
  shade.addColorStop(0.65, '#4d170d17');
  shade.addColorStop(1, '#160a0785');
  c.fillStyle = shade;
  c.fillRect(0, 0, 2048, 1200);
  c.strokeStyle = '#e2a35a';
  c.lineWidth = 3;
  c.strokeRect(22, 22, 2004, 1156);
  c.strokeRect(31, 31, 1986, 1138);
  for (let i = 0; i < 58; i++)
    for (const y of [51, 1149]) {
      c.save();
      c.translate(55 + i * 34, y);
      c.rotate(Math.PI / 4);
      c.strokeRect(-6, -6, 12, 12);
      c.restore();
    }
}
function wall(c: C) {
  c.fillStyle = '#d4935f';
  c.fillRect(0, 0, 2048, 768);
  c.fillStyle = '#922f20';
  c.fillRect(0, 420, 2048, 348);
  c.fillRect(0, 0, 2048, 84);
  for (const x of [60, 520, 760, 1260, 1500, 1940]) {
    c.fillStyle = '#8c301d';
    c.fillRect(x, 0, 22, 768);
    c.fillStyle = '#f1c474';
    c.fillRect(x + 4, 0, 3, 768);
  }
  for (const y of [65, 90, 120, 385, 410, 438, 660]) {
    c.fillStyle = '#f2be76';
    c.fillRect(0, y, 2048, 5);
  }
  c.fillStyle = '#802919';
  c.textAlign = 'center';
  c.font = '170px Georgia';
  for (let i = 0; i < 3; i++) {
    const x = 300 + i * 730;
    c.save();
    c.translate(x, 192);
    c.fill(
      new Path2D(
        'M-28 0H28V8H20Q16 28 40 56Q48 92 13 119L20 126H-20L-13 119Q-48 92 -40 56Q-16 28 -20 8H-28Z',
      ),
    );
    c.restore();
    for (const sign of [-1, 1])
      for (let n = 0; n < 12; n++) {
        c.beginPath();
        c.ellipse(
          x + sign * (65 + Math.sin(n * 0.18) * 67),
          325 - n * 13,
          18,
          6,
          sign * (n % 2 ? 0.4 : -0.85),
          0,
          Math.PI * 2,
        );
        c.fill();
      }
  }
  for (let n = 0; n < 32; n++) {
    const x = n * 64;
    c.strokeStyle = '#eab66c';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(x, 549);
    c.lineTo(x + 53, 549);
    c.lineTo(x + 53, 494);
    c.lineTo(x + 23, 494);
    c.lineTo(x + 23, 519);
    c.lineTo(x + 37, 519);
    c.stroke();
  }
  for (let i = 0; i < 50000; i++) {
    c.fillStyle = i % 2 ? '#3e120d17' : '#ffce931a';
    c.fillRect(Math.random() * 2048, Math.random() * 768, 4, 3);
  }
}
function Jar({ x, y, z, s = 1 }: { x: number; y: number; z: number; s?: number }) {
  const points = useMemo(
    () =>
      [
        [0.1, 0],
        [0.12, 0.08],
        [0.27, 0.46],
        [0.28, 0.6],
        [0.14, 0.73],
        [0.11, 0.85],
        [0.16, 0.88],
        [0.15, 0.92],
        [0.09, 0.92],
        [0.09, 0.81],
      ].map(([x, y]) => new T.Vector2(x, y)),
    [],
  );
  return (
    <group position={[x, y, z]} scale={s}>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[points, 20]} />
        <meshStandardMaterial color="#b85229" side={T.DoubleSide} />
      </mesh>
      {[-1, 1].map((a) => (
        <mesh key={a} position={[a * 0.21, 0.69, 0]} scale={[0.65, 1, 1]}>
          <torusGeometry args={[0.15, 0.032, 6, 16]} />
          <meshStandardMaterial color="#86391c" />
        </mesh>
      ))}
      <mesh position={[0, 0.52, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.275, 0.022, 6, 24]} />
        <meshStandardMaterial color="#edaf57" />
      </mesh>
    </group>
  );
}
// Layered tapered flames bend more near the tip, with a warmer outer mantle.
function Flame({ x, y, z, s = 1 }: { x: number; y: number; z: number; s?: number }) {
  const ref = useRef<T.Group>(null);
  const hearth = s > 1.5;
  const profile = useMemo(
    () =>
      [
        [0, 0],
        [0.64, 0.08],
        [1, 0.29],
        [0.86, 0.48],
        [0.5, 0.71],
        [0.19, 0.87],
        [0, 1],
      ].map(([r, h]) => new T.Vector2(r, h)),
    [],
  );
  useFrame(({ clock }) => {
    const t = reduced() ? 0 : clock.elapsedTime,
      phase = x * 13 + y * 7;
    const pulse = 0.83 + 0.17 * Math.sin(7 * t + phase) + 0.1 * Math.sin(13 * t + phase * 2);
    ref.current!.scale.set(0.075 * s, (hearth ? 0.53 : 0.36) * s * pulse, 0.073 * s);
    ref.current!.rotation.z = 0.15 * Math.sin(t * 5 + phase) + 0.12 * Math.cos(8 * t + phase);
  });
  return (
    <group ref={ref} position={[x, y - s * (hearth ? 0.21 : 0.148), z]}>
      <mesh>
        <latheGeometry args={[profile, 10]} />
        <meshBasicMaterial
          color={hearth ? '#ff6119' : '#ffb326'}
          transparent
          opacity={0.76}
          depthWrite={false}
        />
      </mesh>
      <mesh scale={[0.69, 0.67, 0.69]} position-y={0.035}>
        <latheGeometry args={[profile, 10]} />
        <meshBasicMaterial color="#ffe46b" />
      </mesh>
    </group>
  );
}
function Air() {
  const ref = useRef<T.Points>(null);
  const pos = useMemo(() => new Float32Array(126 * 3), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < 126; i++) {
      pos[3 * i] = Math.sin(i * 12.34) * 10.7 + Math.sin(t * 0.28 + i) * 0.3;
      pos[3 * i + 1] = 0.55 + ((i * 0.371 + t * 0.082) % 4);
      pos[3 * i + 2] = Math.cos(i * 26.73) * 9.4 + Math.sin(t * 0.3 + i) * 0.3;
    }
    ref.current!.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.018} color="#ffdb92" transparent opacity={0.46} depthWrite={false} />
    </points>
  );
}
function Drapes() {
  const ref = useRef<T.Mesh>(null);
  const fabric = useMemo(
    () =>
      paint(512, 512, (c) => {
        c.fillStyle = '#8c1821';
        c.fillRect(0, 0, 512, 512);
        for (const y of [15, 22, 452, 484, 490]) {
          c.fillStyle = '#e7ae54';
          c.fillRect(0, y, 512, 4);
        }
        for (let i = 0; i < 16; i++) {
          c.save();
          c.translate(i * 32 + 16, 470);
          c.rotate(Math.PI / 4);
          c.fillRect(-7, -7, 14, 14);
          c.restore();
        }
      }),
    [],
  );
  useEffect(() => () => fabric.dispose(), [fabric]);
  useFrame(({ clock }) => {
    const mesh = ref.current!,
      pos = mesh.geometry.attributes.position,
      t = reduced() ? 0 : clock.elapsedTime;
    if (reduced() && mesh.userData.set) return;
    for (let i = 0; i < pos.count; i++) {
      const u = (i % 41) / 40,
        v = Math.floor(i / 41) / 16;
      const wave = Math.sin(t * 1.35 + v * 4);
      pos.setXYZ(
        i,
        (u - 0.5) * (1.36 - 0.67 * Math.sin(v * Math.PI)) + 0.16 * v * wave,
        -5 * v + 0.07 * v * Math.cos(u * 22),
        0.13 * Math.sin(u * 29 + 0.7 * v * wave) + v * 0.14 * wave,
      );
    }
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.userData.set = true;
  });
  return (
    <mesh ref={ref} position-y={3.05}>
      <planeGeometry args={[1.3, 5, 40, 16]} />
      <meshStandardMaterial map={fabric} side={T.DoubleSide} />
    </mesh>
  );
}
function Supper() {
  const goblet = useMemo(
    () =>
      [
        [0, 0],
        [0.19, 0.01],
        [0.17, 0.045],
        [0.045, 0.085],
        [0.04, 0.23],
        [0.16, 0.27],
        [0.22, 0.37],
        [0.24, 0.53],
        [0.218, 0.53],
        [0.19, 0.37],
        [0, 0.3],
      ].map(([x, y]) => new T.Vector2(x, y)),
    [],
  );
  return (
    <>
      <mesh castShadow position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.53, 0.39, 0.24, 24]} />
        <meshStandardMaterial color="#874217" />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position-y={0.06 + i * 0.066} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.42 + 0.035 * i, 0.034, 6, 36]} />
          <meshStandardMaterial color={i % 2 ? '#c48842' : '#a45a21'} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <group key={i} position={[(i - 1) * 0.255, 0.27 + (i % 2) * 0.1, 0]} rotation-y={0.24 * i - 0.2}>
          <mesh castShadow scale={[0.156, 0.15, 0.395]}>
            <sphereGeometry args={[1, 14, 12]} />
            <meshStandardMaterial color="#dc933e" />
          </mesh>
          {[-1, 0, 1].map((n) => (
            <mesh
              key={n}
              position={[0, 0.143 - 0.016 * Math.abs(n), n * 0.146]}
              scale={[0.09, 0.015, 0.029]}
              rotation-y={0.37}
            >
              <sphereGeometry args={[1, 10, 6]} />
              <meshStandardMaterial color="#ffdb8d" />
            </mesh>
          ))}
        </group>
      ))}
      <group position={[0.82, 0, 0.25]}>
        <mesh castShadow>
          <latheGeometry args={[goblet, 32]} />
          <meshStandardMaterial color="#efa944" metalness={0.5} roughness={0.31} side={T.DoubleSide} />
        </mesh>
        <mesh position-y={0.47} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.215, 32]} />
          <meshStandardMaterial color="#660926" roughness={0.12} />
        </mesh>
      </group>
    </>
  );
}
function Mist() {
  const ref = useRef<T.Points>(null);
  const points = useMemo(() => new Float32Array(36 * 3), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < 36; i++) {
      const u = (t * 0.43 + i / 36) % 1;
      points[i * 3] = u * 0.11 * Math.sin(7 * u + t * 1.6) + 0.012 * Math.sin(83 * i);
      points[i * 3 + 1] = u * 1.16;
      points[i * 3 + 2] = 0.04 * Math.sin(i + u);
    }
    ref.current!.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref} position-y={0.56} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#d4c3b0" transparent opacity={0.037} size={0.117} depthWrite={false} />
    </points>
  );
}
function Courtyard() {
  const crown = useRef<T.Group>(null),
    leaves = useRef<T.InstancedMesh>(null);
  const sky = useMemo(
    () =>
      paint(512, 512, (c) => {
        const grad = c.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0, '#0d1c47');
        grad.addColorStop(0.64, '#31659e');
        grad.addColorStop(1, '#93b7d0');
        c.fillStyle = grad;
        c.fillRect(0, 0, 512, 512);
        c.fillStyle = '#ffedcd';
        for (let i = 0; i < 83; i++) c.fillRect((i * 179) % 512, (i * 71) % 273, (i % 3) + 1, 1.7);
        const moon = c.createRadialGradient(360, 120, 21, 360, 120, 85);
        moon.addColorStop(0, '#fffde9');
        moon.addColorStop(0.08, '#bde7ff9a');
        moon.addColorStop(1, '#a6dcff00');
        c.fillStyle = moon;
        c.fillRect(255, 24, 220, 210);
        for (let i = 0; i < 8; i++) {
          const y = 316 + Math.sin(i * 35) * 35;
          c.fillStyle = '#182842';
          c.fillRect(i * 67, y, 68, 230);
          c.beginPath();
          c.moveTo(i * 67 - 3, y);
          c.lineTo(i * 67 + 31, y - 27);
          c.lineTo(i * 67 + 73, y);
          c.fill();
          c.fillStyle = '#ffce7e';
          c.fillRect(i * 67 + 21, y + 22, 7, 13);
        }
      }),
    [],
  );
  useEffect(() => () => sky.dispose(), [sky]);
  useEffect(() => {
    const d = new T.Object3D();
    for (let i = 0; i < 360; i++) {
      const j = i % 5,
        angle = i * 2.39996,
        r = 0.64 * Math.sqrt((i + 0.5) / 360);
      d.position.set(
        (j - 2) * 0.49 + Math.cos(angle) * r,
        0.68 - Math.abs(j - 2) * 0.27 + Math.sin(angle) * r,
        0.22 * Math.sin(i * 7.7),
      );
      d.scale.set(0.071, 0.192, 0.042);
      d.rotation.set(i * 0.3, Math.sin(i) * 0.45, angle);
      d.updateMatrix();
      leaves.current!.setMatrixAt(i, d.matrix);
      leaves.current!.setColorAt(i, new T.Color(['#638243', '#819d57', '#294d37', '#537348'][i % 4]));
    }
    leaves.current!.instanceMatrix.needsUpdate = true;
    if (leaves.current!.instanceColor) leaves.current!.instanceColor.needsUpdate = true;
  }, []);
  useFrame(({ clock }) => {
    if (!reduced())
      crown.current!.rotation.z =
        Math.sin(clock.elapsedTime * 1.14) * 0.034 + Math.cos(clock.elapsedTime * 0.53) * 0.019;
  });
  return (
    <>
      <mesh position={[0, 0.32, 0.13]}>
        <planeGeometry args={[5, 5]} />
        <meshBasicMaterial map={sky} />
      </mesh>
      <group ref={crown} position={[-0.18, 0.56, 1]}>
        {[-1, 0, 1].map((i) => (
          <mesh key={i} position={[i * 0.45, -0.04, 0]} rotation-z={-i * 0.98}>
            <cylinderGeometry args={[0.044, 0.086, 1.33, 9]} />
            <meshStandardMaterial color="#583824" />
          </mesh>
        ))}
        <instancedMesh ref={leaves} args={[undefined, undefined, 360]} castShadow>
          <sphereGeometry args={[1, 6, 4]} />
          <meshStandardMaterial roughness={0.89} />
        </instancedMesh>
      </group>
      <Box y={2.99} w={5.8} h={0.42} d={0.86} color="#c9996c" />
    </>
  );
}
function Sparks() {
  const sparks = useRef<T.Points>(null);
  const coords = useMemo(() => new Float32Array(26 * 3), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < 26; i++) {
      const p = (t * (0.33 + (i % 7) * 0.07) + i * 0.618) % 1;
      coords[i * 3] = 6.3 + Math.sin(i * 15) * 0.71 * (1 - p * 0.45) + Math.cos(p * 8 + i) * 0.16;
      coords[i * 3 + 1] = -0.18 + 1.93 * p;
      coords[i * 3 + 2] = -8.64 + 0.1 * Math.sin(i * 4);
    }
    sparks.current!.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={sparks} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[coords, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#ffbe58"
        size={0.042}
        transparent
        opacity={0.88}
        depthWrite={false}
        blending={T.AdditiveBlending}
      />
    </points>
  );
}
function Hearth() {
  const blocks = ['#ac6843', '#975638', '#b6794e', '#9e623e'];
  return (
    <group position={[6.3, -1.98, -9.6]}>
      <Box w={3.86} y={2.2} d={1.04} h={4.6} color="#2a100a" />
      {[-1, 1].map((side) => (
        <group key={side} position-x={1.62 * side}>
          {Array.from({ length: 5 }, (_, i) => (
            <Box key={i} w={0.64} d={1.95} y={i * 0.46 + 0.23} h={0.448} color={blocks[i % 4]} />
          ))}
          <Box y={2.32} w={0.84} h={0.22} d={2.18} color="#c38b60" />
        </group>
      ))}
      {Array.from({ length: 13 }, (_, i) => {
        return (
          <mesh key={i} position={[0, 2.4, 0.51]} rotation-z={(i * Math.PI) / 13}>
            <ringGeometry args={[1.3, 1.96, 2, 1, 0.005, Math.PI / 13 - 0.01]} />
            <meshStandardMaterial color={blocks[i % 4]} />
          </mesh>
        );
      })}
      {Array.from({ length: 13 }, (_, i) => {
        const a = ((i + 0.5) * Math.PI) / 13;
        return (
          <group key={i} position={[Math.cos(a) * 1.62, 2.4 + Math.sin(a) * 1.62, 0.75]} rotation-z={a}>
            <Box w={i === 6 ? 0.87 : 0.65} h={0.365} d={i === 6 ? 0.86 : 0.64} color={blocks[i % 4]} />
          </group>
        );
      })}
      <Box w={4.35} h={0.24} y={4.52} d={2.1} color="#bc865f" />
      <Box w={4.2} h={0.41} y={0.22} d={2.18} color="#9d6040" />
      {[-1, 1].map((i) => (
        <group key={i} position={[0, 1.38, 0.83]} rotation-z={i * 0.24}>
          <Box w={2.42} h={0.23} d={0.49} color="#481b0b" />
        </group>
      ))}
      {Array.from({ length: 11 }, (_, i) => (
        <Flame
          key={i}
          x={i * 0.195 - 0.97}
          y={1.76 + 0.17 * Math.sin(i * 12)}
          z={0.75}
          s={1.65 + (i % 4) * 0.51}
        />
      ))}
    </group>
  );
}
function Lamp({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh position-z={-0.19} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.21, 0.2, 0.6, 12]} />
        <meshStandardMaterial color="#532614" />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.31, 0.14, 0.24, 16]} />
        <meshStandardMaterial color="#b76d2c" metalness={0.3} />
      </mesh>
      <mesh position-y={0.13} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.295, 0.025, 8, 24]} />
        <meshStandardMaterial color="#ffc75e" />
      </mesh>
      {!reduced() && <Mist />}
      <Flame x={0} y={0.37} z={0} s={1.28} />
    </group>
  );
}
export function Tavern() {
  const maps = useMemo(
    () => [
      paint(2048, 1200, wood),
      paint(2048, 768, wall),
      paint(1024, 1024, (c) => {
        for (let i = 0; i < 16; i++)
          for (let j = 0; j < 16; j++) {
            c.fillStyle = ['#b36a3c', '#b97950', '#ab633e'][(i * 7 + j) % 3];
            c.fillRect(i * 64, j * 64, 63, 63);
          }
        for (let i = 0; i < 42; i++)
          for (let j = 0; j < 4; j++) {
            c.save();
            c.translate(512, 512);
            c.rotate((j * Math.PI) / 2);
            c.translate(-512, -512);
            c.fillStyle = i % 2 ? '#702719' : '#efb568';
            c.fillRect(92 + i * 20, 94, 18, 16);
            c.restore();
          }
        for (let i = 0; i < 128; i++)
          for (let j = 0; j < 128; j++) {
            const r = Math.hypot(i - 64, j - 64);
            if (r < 42 || r > 48) continue;
            c.fillStyle = r < 43 || r > 47 ? '#431e16' : (i + j) % 3 ? '#e7b271' : '#8b3724';
            c.fillRect(i * 8, j * 8, 7.3, 7.3);
          }
        for (const n of [86, 117]) {
          c.strokeStyle = '#6c2417';
          c.lineWidth = 7;
          c.strokeRect(n, n, 1024 - n * 2, 1024 - n * 2);
        }
      }),
      paint(128, 128, (c) => {
        const glow = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        glow.addColorStop(0, '#fff7bbee');
        glow.addColorStop(0.21, '#ffaa3966');
        glow.addColorStop(1, '#ff630000');
        c.fillStyle = glow;
        c.fillRect(0, 0, 128, 128);
      }),
    ],
    [],
  );
  useEffect(() => () => maps.forEach((t) => t.dispose()), [maps]);
  const fire = useRef<T.PointLight>(null),
    keyLight = useRef<T.DirectionalLight>(null);
  useFrame(({ clock }) => {
    const t = reduced() ? 0 : clock.elapsedTime;
    fire.current!.intensity = 21 + 3.1 * Math.sin(t * 7) + 2.3 * Math.sin(t * 11.37) + 1.4 * Math.cos(t * 17);
    keyLight.current!.position.x = 5 + 0.11 * Math.sin(t * 2.5) + 0.055 * Math.cos(t * 4.8);
  });
  return (
    <>
      <ambientLight intensity={0.88} color="#ffe1c1" />
      {!reduced() && <Air />}
      <directionalLight
        ref={keyLight}
        castShadow
        position={[5, 10, -4]}
        intensity={1.52}
        color="#ffe6c3"
        shadow-mapSize-width={typeof window !== 'undefined' && window.innerWidth < 740 ? 1024 : 2048}
        shadow-mapSize-height={typeof window !== 'undefined' && window.innerWidth < 740 ? 1024 : 2048}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={0.3}
        shadow-camera-far={32}
        shadow-normalBias={0.009}
        shadow-bias={-0.00013}
        shadow-radius={2}
      />
      <pointLight position={[0, 6, 0]} color="#ffce85" intensity={82} distance={14} />
      <mesh position-y={6.41} rotation-x={Math.PI / 2}>
        <planeGeometry args={[26, 22]} />
        <meshStandardMaterial map={maps[0]} color="#996344" />
      </mesh>
      <Box y={-2.2} w={26} d={22} h={0.2} map={maps[2]} />
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation-y={(i * Math.PI) / 2}>
          <Box y={2} z={i % 2 ? -13 : -11} w={i % 2 ? 22 : 26} d={0.3} h={9} map={maps[1]} />
          <Box y={4.9} z={i % 2 ? -12.7 : -10.7} w={i % 2 ? 22 : 26} d={0.45} h={0.4} color="#4d2214" />
          {[-3, 3].map((x) => (
            <group key={x} position={[x, 1.35, i % 2 ? -12.36 : -10.36]}>
              <Lamp x={0} y={-0.22} z={0} />
              <sprite position={[0, 0.22, 0.21]} scale={[2.8, 2.8, 1]}>
                <spriteMaterial map={maps[3]} transparent depthWrite={false} blending={T.AdditiveBlending} />
              </sprite>
              <pointLight position={[0, 0.28, 0.45]} color="#ff8c28" intensity={11} distance={5} />
            </group>
          ))}
        </group>
      ))}
      {[-10.6, -4.1, 3.54, 9.12].map((x) => (
        <group key={x} position={[x, 0, -10.33]}>
          <mesh position-y={1.18}>
            <cylinderGeometry args={[0.29, 0.37, 6.52, 16]} />
            <meshStandardMaterial color="#c0895e" flatShading />
          </mesh>
          {[0.23, 0.49, 3.62, 3.99, 4.35].map((y, i) => (
            <Box
              key={y}
              w={i === 4 ? 1.12 : 0.84}
              h={0.16}
              d={0.86}
              y={y}
              color={i % 2 ? '#884624' : '#e0af72'}
            />
          ))}
        </group>
      ))}
      {[-11.8, 11.8].map((x) => (
        <Box key={x} x={x} y={5.32} z={0} w={0.32} d={21.8} h={0.5} color="#4d2214" />
      ))}
      <Box x={-6.8} z={-9.65} y={-1} w={6} d={1.75} h={2.2} color="#923e22" />
      {[-0.05, 1.23, 2.52].map((y) => (
        <Box
          key={y}
          x={-6.8}
          z={y < 0 ? -9.6 : -10.34}
          y={y}
          w={6.4}
          h={0.18}
          d={y < 0 ? 2.1 : 0.88}
          map={maps[0]}
        />
      ))}
      {Array.from({ length: 13 }, (_, i) => (
        <Jar
          key={i}
          x={-9.25 + (i % 7) * 0.81}
          y={i < 7 ? 0.04 : 1.32}
          z={i < 7 ? -9.6 : -10.34}
          s={0.85 + (i % 3) * 0.2}
        />
      ))}
      <Hearth />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 6.38, 0, side * 3.71]} rotation-y={side > 0 ? Math.PI : 0}>
          <Supper />
        </group>
      ))}
      <group position={[-6.75, 2.61, -10.31]}>
        <Supper />
      </group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 9.72, 0, -8.5]}>
          <Jar x={0} y={-2} z={0} s={2.7} />
          <Jar x={side * 0.8} y={-2} z={0.75} s={1.7} />
        </group>
      ))}
      {!matchMedia('(prefers-reduced-motion: reduce)').matches && <Sparks />}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 9.3, -1.98, 7.7]}>
          <Box w={3.5} d={1.3} h={0.86} y={0.43} color="#67331d" />
          {[-1, 0, 1].map((x) => (
            <group key={x} position={[x * 1.1, 0.94, 0]}>
              <Box w={1.06} d={1.22} h={0.19} color="#8c2016" />
              <Box w={1.07} d={1.23} h={0.026} color="#deb46e" />
            </group>
          ))}
          <Jar x={-2.2 * side} y={0} z={0} s={1.96} />
        </group>
      ))}
      <group position={[0, 0, 10.75]} rotation-y={Math.PI}>
        <Box y={0.44} w={4.7} h={5.1} d={0.14} color="#25140f" />
        {[-1, 1].map((x) => (
          <group key={x} position-x={x * 1.11}>
            <Box y={0.4} w={2.14} h={5} d={0.26} map={maps[0]} />
            {[-1.42, 0.42, 2.13].map((y) => (
              <Box key={y} y={y} z={0.16} w={2.15} h={0.21} d={0.09} color="#493123" />
            ))}
            <mesh position={[-0.66 * x, 0.21, 0.23]}>
              <torusGeometry args={[0.21, 0.044, 8, 24]} />
              <meshStandardMaterial color="#d79e49" metalness={0.3} />
            </mesh>
            <Box x={1.46 * x} y={0.56} w={0.61} d={0.72} h={5.5} color="#b98455" />
          </group>
        ))}
        <Box y={3.28} w={6.02} d={0.92} h={0.5} color="#dcaa73" />
      </group>
      <pointLight ref={fire} position={[6.3, 0.16, -7.96]} color="#ff7819" distance={7} />
      <sprite position={[6.3, 0.21, -8.4]} scale={[3.5, 2.6, 1]}>
        <spriteMaterial
          opacity={0.35}
          map={maps[3]}
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
        />
      </sprite>
      <group position={[12.6, 0, 0]} rotation-y={-Math.PI / 2}>
        <Box y={0.3} w={5} h={5} d={0.2} color="#172d52" />
        <pointLight position={[0, 2, 1]} intensity={40} color="#70baff" />
        <Jar x={0} y={-2} z={1} s={2} />
        <Box z={1} w={0.19} h={2.7} d={0.2} color="#603919" />
        <Courtyard />
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 2.08, 0, 1.3]}>
            <Drapes />
          </group>
        ))}
        {[-1, 1].map((i) => (
          <Box key={i} x={i * 2.52} y={0.5} w={0.5} h={5.3} d={0.8} color="#e1af81" />
        ))}
      </group>
      {[-1, 1].flatMap((a) =>
        [-1, 1].map((b) => (
          <group key={a + ':' + b} position={[a * 7.58, 0.04, b * 4.38]}>
            <Lamp x={0} y={0.18} z={0} />
            <sprite position={[0, 0.55, 0]} scale={[1.35, 1.35, 1]}>
              <spriteMaterial map={maps[3]} transparent depthWrite={false} blending={T.AdditiveBlending} />
            </sprite>
            <mesh position-y={0.006} rotation-x={-Math.PI / 2}>
              <planeGeometry args={[2.3, 2.3]} />
              <meshBasicMaterial transparent depthWrite={false} map={maps[3]} blending={T.AdditiveBlending} />
            </mesh>
          </group>
        )),
      )}
      <Box w={16.6} d={10.4} h={0.4} y={-0.2} map={maps[0]} />
      {[-1, 1].flatMap((a) =>
        [-1, 1].map((b) => (
          <group key={a + ',' + b} position={[a * 7.9, 0, b * 4.8]}>
            <Box w={0.76} d={0.76} h={0.05} color="#cf8a38" />
            <Box y={-1.08} w={0.52} d={0.52} h={2.13} color="#5a2917" />
          </group>
        )),
      )}
    </>
  );
}
