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
    c.fillStyle = '#32150d';
    c.fillRect(0, y, 2048, 3);
    c.fillStyle = '#ffcb7577';
    c.fillRect(0, y + 3, 2048, 2);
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
      <meshBasicMaterial color="#ffdf72" />
    </mesh>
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
        for (const n of [100, 113]) {
          c.strokeStyle = '#6c2417';
          c.lineWidth = 7;
          c.strokeRect(n, n, 1024 - n * 2, 1024 - n * 2);
        }
      }),
    ],
    [],
  );
  useEffect(() => () => maps.forEach((t) => t.dispose()), [maps]);
  const fire = useRef<T.PointLight>(null);
  useFrame(({ clock }) => {
    fire.current!.intensity = 45 + 7 * Math.sin(clock.elapsedTime * 8);
  });
  return (
    <>
      <ambientLight intensity={1.15} color="#ffe1c1" />
      <directionalLight position={[2, 10, 3]} intensity={1.6} color="#fff4e3" />
      <pointLight position={[0, 6, 0]} color="#ffce85" intensity={62} distance={14} />
      <Box y={-2.2} w={26} d={22} h={0.2} map={maps[2]} />
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation-y={(i * Math.PI) / 2}>
          <Box y={2} z={i % 2 ? -13 : -11} w={i % 2 ? 22 : 26} d={0.3} h={9} map={maps[1]} />
          <Box y={4.9} z={i % 2 ? -12.7 : -10.7} w={i % 2 ? 22 : 26} d={0.45} h={0.4} color="#4d2214" />
          {[-3, 3].map((x) => (
            <group key={x} position={[x, 1.35, i % 2 ? -12.36 : -10.36]}>
              <Box y={-0.2} w={0.43} d={0.65} h={0.16} color="#714019" />
              <Flame x={0} y={0.07} z={0} />
              <pointLight position={[0, 0.28, 0.45]} color="#ff8c28" intensity={11} distance={5} />
            </group>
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
      <group position={[6.3, -2, -9.6]}>
        <Box w={3.6} y={1.8} d={1} h={4} color="#34140e" />
        <Box w={4.1} y={3.6} d={2.1} h={0.42} color="#b07952" />
        {[-1, 1].map((k) => (
          <Box key={k} x={1.68 * k} y={1.7} w={0.58} d={1.9} h={3.4} color="#c78e66" />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <Flame key={i} x={i * 0.26 - 1} y={0.54} z={0.7} s={2 + (i % 3)} />
        ))}
        <pointLight ref={fire} position={[0, 1, 1.45]} color="#ff641b" distance={8} />
      </group>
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
