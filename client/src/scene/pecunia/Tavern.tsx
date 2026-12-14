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
  shadow = true,
}: {
  x?: number;
  y?: number;
  z?: number;
  w: number;
  h: number;
  d: number;
  color?: string;
  map?: T.Texture;
  shadow?: boolean;
}) {
  return (
    <mesh castShadow={shadow && w < 17 && d < 14} receiveShadow position={[x, y, z]}>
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
    c.fillStyle = ['#94552f', '#874324', '#9c5831', '#81421f'][i % 4];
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
    for (let n = 0; n < 340; n++) {
      const x = rand() * 2048,
        h = y + rand() * 99;
      c.fillStyle = n % 4 ? '#270d0720' : '#ffce7740';
      c.fillRect(x, h, rand() * 78 + 3, 0.4 + rand() * 0.95);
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
  for (const x of [38, 2010])
    for (let n = 0; n < 12; n++) {
      const y = n * 100 + 50;
      c.fillStyle = '#351508';
      c.beginPath();
      c.arc(x, y, 10, 0, 7);
      c.fill();
      c.fillStyle = '#c68138';
      c.beginPath();
      c.arc(x, y - 1, 7, 0, 7);
      c.fill();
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
function WineCabinet({ timber }: { timber: T.Texture }) {
  return (
    <group position={[12.48, 0, 0]} rotation-y={-Math.PI / 2}>
      <Box w={5.06} h={5.64} d={0.24} y={0.72} color="#391a10" />
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 2.39}>
          <Box w={0.29} h={5.57} d={1.21} y={0.71} z={0.55} map={timber} color="#995e46" />
          <Box w={0.17} h={5.29} d={0.07} y={0.72} z={1.19} color="#69341d" />
          {[-1.85, -0.37, 3.2].map((y) => (
            <Box key={y} w={0.31} d={0.14} h={0.12} y={y} z={1.21} color="#c98b42" />
          ))}
        </group>
      ))}
      {[-1.98, -0.37, 0.91, 2.13, 3.43].map((y, i) => (
        <group key={y} position-y={y}>
          <Box w={i === 4 ? 5.4 : 5.03} h={0.16} d={1.36} z={0.61} map={timber} color="#ae7853" />
          <Box w={i === 4 ? 5.32 : 4.96} h={0.033} d={0.045} z={1.302} color="#d79c51" />
        </group>
      ))}
      <Box w={5.58} h={0.13} d={1.54} z={0.61} y={3.55} color="#55240f" />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 1.12, -1.17, 1.1]}>
          <Box w={2.2} d={0.18} h={1.43} color="#6d351b" />
          <Box w={1.93} d={0.12} h={1.17} z={0.09} map={timber} color="#c0865b" />
          <Box w={1.72} d={0.08} h={0.96} z={0.14} color="#6a3419" />
          <mesh position={[-side * 0.72, 0.07, 0.27]}>
            <torusGeometry args={[0.092, 0.024, 8, 24]} />
            <meshStandardMaterial color="#e1ae58" metalness={0.5} />
          </mesh>
          <Box w={0.105} d={0.13} h={0.11} z={0.22} x={-side * 0.72} y={0.16} color="#d4a457" />
        </group>
      ))}
      {[-2, -1, 0, 1, 2].map((i) => (
        <Jar key={i} x={i * 0.86} y={2.21} z={0.72} s={1.2 - 0.15 * Math.abs(i)} />
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position-x={1.64 * side}>
          <Jar x={0} y={0.99} z={0.68} s={1.08} />
          <Jar x={side * 0.17} y={-0.29} z={0.74} s={1.16} />
        </group>
      ))}
      <group position={[0, -0.29, 0.62]}>
        <Supper />
      </group>
      <Lamp x={0} y={1.12} z={0.81} />
      <pointLight position={[0, 1.56, 1.18]} color="#ffac46" intensity={3.6} distance={3.5} />
    </group>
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
function Candle({ height }: { height: number }) {
  const base = useMemo(
    () =>
      [
        [0, 0],
        [0.27, 0],
        [0.29, 0.032],
        [0.23, 0.066],
        [0.12, 0.071],
        [0.096, 0.15],
        [0.14, 0.2],
        [0.29, 0.25],
        [0.3, 0.29],
        [0.27, 0.28],
        [0.15, 0.24],
        [0, 0.24],
      ].map(([r, h]) => new T.Vector2(r, h)),
    [],
  );
  const wax = useMemo(
    () =>
      [
        [0.14, 0.24],
        [0.14, height - 0.03],
        [0.135, height],
        [0.107, height - 0.005],
        [0.065, height - 0.036],
        [0, height - 0.04],
      ].map(([r, h]) => new T.Vector2(r, h)),
    [height],
  );
  return (
    <group>
      <mesh castShadow>
        <latheGeometry args={[base, 36]} />
        <meshStandardMaterial side={T.DoubleSide} color="#a2632a" roughness={0.3} metalness={0.55} />
      </mesh>
      {[0.033, 0.274].map((y) => (
        <mesh key={y} position-y={y} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.29, 0.015, 8, 36]} />
          <meshStandardMaterial color="#f0bc63" metalness={0.4} />
        </mesh>
      ))}
      <mesh castShadow>
        <latheGeometry args={[wax, 32]} />
        <meshStandardMaterial color="#ffe2a6" emissive="#a74a11" emissiveIntensity={0.42} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[0.136 * Math.sin(i * 2.7), height - 0.042 - 0.018 * i, 0.136 * Math.cos(i * 2.7)]}
          scale={[0.028, 0.051 + i * 0.018, 0.028]}
        >
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color="#ffecbc" />
        </mesh>
      ))}
      <mesh position-y={height}>
        <cylinderGeometry args={[0.012, 0.017, 0.09, 8]} />
        <meshStandardMaterial color="#31150b" />
      </mesh>
      <Flame x={0} y={height + 0.16} z={0} s={0.92} />
    </group>
  );
}
function Lamp({ x, y, z, wall = false }: { x: number; y: number; z: number; wall?: boolean }) {
  return (
    <group position={[x, y, z]}>
      {wall && (
        <group>
          <mesh position={[0, -0.1, -0.28]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.066, 0.066, 0.58, 16]} />
            <meshStandardMaterial color="#966031" metalness={0.52} />
          </mesh>
          <mesh position={[0, -0.1, -0.46]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.22, 0.25, 0.07, 24]} />
            <meshStandardMaterial color="#a56c38" />
          </mesh>
        </group>
      )}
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
function Ceiling({ timber }: { timber: T.Texture }) {
  const roof = useRef<T.Group>(null),
    pool = useRef<T.PointLight>(null);
  useFrame(({ camera, clock }) => {
    // Keep the light in place while the camera passes the fixture.
    roof.current!.visible = camera.position.y < 4.08;
    const t = reduced() ? 0 : clock.elapsedTime;
    pool.current!.intensity = 36 + 1.4 * Math.sin(5.1 * t) + 0.85 * Math.sin(9 * t);
  });
  return (
    <>
      <pointLight ref={pool} position={[0, 4.14, 0]} color="#ffd89a" distance={10} />
      <group ref={roof}>
        <mesh position-y={6.41} rotation-x={Math.PI / 2}>
          <planeGeometry args={[26, 22]} />
          <meshStandardMaterial map={timber} color="#996344" />
        </mesh>
        {[-9, 0, 9].map((x) => (
          <group key={x} position={[x, 6.14, 0]}>
            <Box w={0.37} d={21.88} h={0.53} color="#814629" map={timber} />
          </group>
        ))}
        <group position-y={4.46}>
          {/* Beam underside y=5.875. The collar is fastened flush to its underside. */}
          {/* no shadow: up there it would fall as a lone square onto a seat */}
          <Box shadow={false} y={1.388} w={0.37} d={0.53} h={0.054} color="#b77938" />
          <mesh position-y={1.276}>
            <cylinderGeometry args={[0.171, 0.085, 0.17, 16]} />
            <meshStandardMaterial color="#b68042" />
          </mesh>
          {[0, 0.17].map((y) => (
            <mesh key={y} position-y={y} rotation-x={Math.PI / 2}>
              <torusGeometry args={[1.15, 0.048, 8, 56]} />
              <meshStandardMaterial metalness={0.44} color="#c4863a" />
            </mesh>
          ))}
          <mesh position-y={0.08}>
            <cylinderGeometry args={[1.15, 1.15, 0.15, 48, 1, true]} />
            <meshStandardMaterial side={T.DoubleSide} color="#713814" />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => (
            <group key={i} rotation-y={(i * Math.PI) / 4}>
              {i % 2 === 0 && (
                <mesh position={[0.575, 0.708, 0]} rotation-z={0.806}>
                  <cylinderGeometry args={[0.024, 0.029, 1.597, 8]} />
                  <meshStandardMaterial color="#bf8e4a" />
                </mesh>
              )}
              <group position={[1.15, 0.22, 0]}>
                <mesh>
                  <cylinderGeometry args={[0.205, 0.1, 0.14, 18]} />
                  <meshStandardMaterial metalness={0.35} color="#e2a04b" />
                </mesh>
                <Flame x={0} y={0.22} z={0} s={1.07} />
                <mesh position={[0.05, -0.14, 0]}>
                  <sphereGeometry args={[0.048, 10, 8]} />
                  <meshStandardMaterial color="#f0c07c" />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      </group>
    </>
  );
}
function CandleLight({ x, z }: { x: number; z: number }) {
  const ref = useRef<T.PointLight>(null);
  useFrame(({ clock }) => {
    const t = reduced() ? 0 : clock.elapsedTime;
    ref.current!.intensity = 4.6 + 0.47 * Math.sin(t * 7.3 + x) + 0.27 * Math.cos(t * 13.4 + z);
  });
  return <pointLight ref={ref} position={[x, 0.93, z]} color="#ffac46" distance={5.8} />;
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
      <ambientLight intensity={0.32} color="#ffdbbf" />
      {!reduced() && <Air />}
      <directionalLight
        ref={keyLight}
        castShadow
        position={[5, 10, -4]}
        intensity={0.74}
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
      <Ceiling timber={maps[0]} />
      <Box y={-2.2} w={26} d={22} h={0.2} map={maps[2]} />
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation-y={(i * Math.PI) / 2}>
          <Box y={2} z={i % 2 ? -13 : -11} w={i % 2 ? 22 : 26} d={0.3} h={9} map={maps[1]} />
          {(i === 2 ? [-4.4, 4.4] : [-3, 3]).map((x) => (
            <group key={x} position={[x, 1.35, i % 2 ? -12.36 : -10.36]}>
              <Lamp wall x={0} y={-0.22} z={0} />
              <sprite position={[0, 0.22, 0.21]} scale={[2.8, 2.8, 1]}>
                <spriteMaterial map={maps[3]} transparent depthWrite={false} blending={T.AdditiveBlending} />
              </sprite>
              <pointLight position={[0, 0.28, 0.45]} color="#ff8c28" intensity={7} distance={4.8} />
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
      <WineCabinet timber={maps[0]} />
      {[-1, 1].flatMap((a) =>
        [-1, 1].map((b) => (
          <group key={a + ':' + b} position={[a * 7.58, 0.002, b * 4.38]}>
            <CandleLight x={0} z={0} />
            <Candle height={a === b ? 0.68 : 0.55} />
            <sprite position={[0, a === b ? 0.83 : 0.7, 0]} scale={[1.04, 1.04, 1]}>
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
