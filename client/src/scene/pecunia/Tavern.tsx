import { useEffect, useMemo, useRef } from 'react';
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
    <mesh position={[x, y, z]}>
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
      <mesh>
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
function Flame({ x, y, z, s = 1 }: { x: number; y: number; z: number; s?: number }) {
  const ref = useRef<T.Mesh>(null);
  useFrame(({ clock }) => {
    ref.current!.scale.y =
      s *
      (0.22 + 0.045 * Math.sin(clock.elapsedTime * 8 + x * 13) + 0.03 * Math.sin(clock.elapsedTime * 14 + x));
  });
  return (
    <mesh ref={ref} position={[x, y, z]} scale={[s * 0.085, s * 0.2, s * 0.085]}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshBasicMaterial color={s > 1.5 ? (x > 0 ? '#ff9d23' : '#ffbd35') : '#ffdf72'} />
    </mesh>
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
  const fire = useRef<T.PointLight>(null);
  useFrame(({ clock }) => {
    fire.current!.intensity = 23 + 4 * Math.sin(clock.elapsedTime * 8);
  });
  return (
    <>
      <ambientLight intensity={0.88} color="#ffe1c1" />
      <directionalLight position={[2, 10, 3]} intensity={1.32} color="#fff4e3" />
      <pointLight position={[0, 6, 0]} color="#ffce85" intensity={82} distance={14} />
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
        {[-1, 0, 1].map((i) => (
          <mesh key={i} position={[i * 0.7, 1.4 - Math.abs(i * 0.5), 1]}>
            <dodecahedronGeometry args={[0.86, 1]} />
            <meshStandardMaterial color="#3f633e" />
          </mesh>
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
