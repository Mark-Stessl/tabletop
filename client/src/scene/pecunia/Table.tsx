import actions from '../../ui/pecunia/actions.jpg';
import { imageIndex } from '../../ui/pecunia/Actions';
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber';
import * as T from 'three';
import { pecunia as P } from '@tabletop/shared';
import { Box, paint, Tavern } from './Tavern';

import portraits from './portraits.jpg';
type Props = {
  game: P.View;
  me: number;
  focus: number;
  top: boolean;
  reset: number;
  inspect: (i: number) => void;
  select: (id: string) => void;
  high: string[];
  picked: string[];
};
type Seat = [number, number, number];
const spots: Seat[] = [
  [-2.5, 3.16, 0],
  [-6.73, 0, -Math.PI / 2],
  [-2.5, -3.16, Math.PI],
  [2.5, -3.16, Math.PI],
  [6.73, 0, Math.PI / 2],
  [2.5, 3.16, 0],
];
const layouts = [
  [0, 3],
  [0, 2, 4],
  [0, 2, 3, 5],
  [0, 1, 2, 3, 4],
  [0, 1, 2, 3, 4, 5],
];
function Rig({ spot, top, reset }: { spot: Seat; top: boolean; reset: number }) {
  const { camera, gl, size } = useThree();
  const offset = useRef([0, 0, 0]),
    start = useRef(true);
  useEffect(() => {
    offset.current = [0, 0, 0];
  }, [spot, top, reset]);
  useEffect(() => {
    const el = gl.domElement;
    let touch: number | undefined;
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'touch') touch = e.pointerId;
    };
    const up = () => {
      touch = undefined;
    };
    const move = (e: PointerEvent) => {
      if ((e.buttons !== 2 && touch !== e.pointerId) || top) return;
      const o = offset.current;
      o[0] -= e.movementX * 0.005;
      o[1] = T.MathUtils.clamp(o[1] - e.movementY * 0.005, -0.7, 1.22);
    };
    const zoom = (e: WheelEvent) => {
      e.preventDefault();
      offset.current[2] = T.MathUtils.clamp(offset.current[2] + e.deltaY * 0.0005, -0.35, 0.4);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointermove', move);
    el.addEventListener('wheel', zoom, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('wheel', zoom);
    };
  }, [gl, top]);
  const dest = useMemo(() => new T.Vector3(), []),
    rot = useMemo(() => new T.Quaternion(), []);
  useFrame((_, dt) => {
    const [x, z, r] = spot,
      [yaw, pitch, zoom] = offset.current;
    const aspect = size.width / size.height,
      scale = Math.max(1, 1.24 / aspect) * (1 + zoom);
    const a =
      start.current || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-dt * 8);
    start.current = false;
    const reach = Math.min(4.05, 2.95 * scale);
    const height = Math.sqrt((2.46 ** 2 + 2.95 ** 2) * scale ** 2 - reach ** 2);
    const tilt = Math.atan2(height, reach) - 0.133;
    if (top) dest.set(0, Math.max(11.9, 14 / aspect) * (1 + zoom), 0);
    else dest.set(x + Math.sin(r) * reach, height, z + Math.cos(r) * reach);
    rot.setFromEuler(new T.Euler(top ? -Math.PI / 2 : -tilt + pitch, top ? 0 : r + yaw, 0, 'YXZ'));
    camera.position.lerp(dest, a);
    camera.quaternion.slerp(rot, a);
  });
  return null;
}
function Tile({
  guest,
  back,
  label,
  action,
  active = false,
}: {
  guest?: P.Guest;
  back?: string;
  label?: string;
  action?: P.Trick;
  active?: boolean;
}) {
  const symbols = useLoader(T.TextureLoader, actions).image as HTMLImageElement;
  const atlas = useLoader(T.TextureLoader, portraits).image as HTMLImageElement;
  const map = useMemo(
    () =>
      paint(240, 320, (c) => {
        const paper = c.createLinearGradient(0, 0, 200, 300);
        paper.addColorStop(0, back || '#f6ca83');
        paper.addColorStop(0.4, back || '#fff0d0');
        paper.addColorStop(1, back || '#f2d39d');
        c.fillStyle = paper;
        c.fillRect(0, 0, 240, 320);
        c.strokeStyle = active ? '#ffbf05' : back ? '#edb554' : '#95582f';
        c.lineWidth = active ? 13 : 4;
        c.strokeRect(7, 7, 226, 306);
        c.textAlign = 'center';
        c.fillStyle = back ? '#edb554' : '#35170f';
        if (guest) {
          const row = P.groups.indexOf(guest.group),
            col = guest.id % 4;
          const size = atlas.naturalWidth / 4;
          c.save();
          c.globalCompositeOperation = 'multiply';
          c.drawImage(
            atlas,
            col * size,
            (row * atlas.naturalHeight) / 4,
            size,
            atlas.naturalHeight / 4,
            30,
            70,
            180,
            180,
          );
          c.restore();
          c.fillStyle = ['#7b183a', '#125458', '#89401e', '#3e3869'][row];
          c.fillRect(11, 249, 218, 58);
          c.fillStyle = '#35170f';
          c.font = 'bold 53px Georgia';
          c.fillText(String(guest.time), 34, 63);
          c.fillText(String(guest.fee), 163, 63);
          c.font = '38px Georgia';
          c.fillStyle = '#942917';
          c.fill(
            new Path2D('M64 20H96V25H93Q93 39 83 42Q93 48 93 58H96V63H64V58H67Q67 48 77 42Q67 39 67 25H64Z'),
          );
          c.fillStyle = '#d49314';
          c.beginPath();
          c.arc(202, 43, 18, 0, 7);
          c.fill();
          c.strokeStyle = '#975713';
          c.lineWidth = 3;
          c.stroke();
          c.fillStyle = '#ffefbe';
          c.font = 'bold 32px Georgia';
          c.fillText(guest.group.toUpperCase(), 120, 282, 207);
        } else {
          const icon = action ? imageIndex[action] : label === 'ROMA' ? 11 : 10;
          const w = symbols.naturalWidth / 4,
            h = symbols.naturalHeight / 3;
          c.save();
          if (back) {
            c.strokeStyle = '#e5b55d';
            c.lineWidth = 2;
            c.strokeRect(16, 16, 208, 288);
            c.beginPath();
            c.arc(120, 142, 88, 0, Math.PI * 2);
            c.clip();
          } else c.globalCompositeOperation = 'multiply';
          c.drawImage(symbols, w * (icon % 4), h * Math.floor(icon / 4), w, h, 26, 48, 188, 188);
          c.restore();
          c.font = 'bold 30px Georgia';
          c.fillText(label ?? '', 120, 275, 198);
        }
      }),
    [symbols, action, atlas, guest?.id, guest?.time, guest?.fee, guest?.group, back, label, active],
  );
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh rotation-x={-Math.PI / 2}>
      <planeGeometry args={[0.8, 1.07]} />
      <meshBasicMaterial map={map} />
    </mesh>
  );
}
function Disc({ x, y, z, gold = false }: { x: number; y: number; z: number; gold?: boolean }) {
  const ref = useRef<T.Mesh>(null);
  const age = useRef(0);
  useFrame((_, dt) => {
    if (age.current >= 1) return;
    const t = (age.current = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 1
      : Math.min(1, age.current + dt * 2.7));
    ref.current!.position.set(x - (gold ? 1 - t : 0), y + (1 - t) * 0.24 + Math.sin(Math.PI * t) * 0.38, z);
  });
  return (
    <mesh ref={ref} position={[x, y, z]}>
      <cylinderGeometry args={[gold ? 0.14 : 0.059, gold ? 0.14 : 0.059, 0.045, 24]} />
      <meshStandardMaterial
        color={gold ? '#ffbc36' : '#b62115'}
        metalness={gold ? 0.36 : 0}
        roughness={0.5}
      />
    </mesh>
  );
}
function Piece({
  g,
  x,
  z,
  y,
  active,
  sitting,
  choose,
}: {
  g: P.Guest;
  x: number;
  z: number;
  y: number;
  active: boolean;
  sitting?: boolean;
  choose: () => void;
}) {
  const ref = useRef<T.Group>(null),
    over = useRef(false);
  useFrame((_, dt) => {
    const a = 1 - Math.exp(-14 * dt);
    const pos = ref.current!.position;
    pos.x += (x - pos.x) * a;
    pos.z += (z - pos.z) * a;
    pos.y += (y + (over.current ? 0.092 : active ? 0.045 : 0) - pos.y) * a;
  });
  return (
    <group
      ref={ref}
      position={useMemo<[number, number, number]>(() => [x, y + 0.22, z], [])}
      onPointerOver={() => (over.current = true)}
      onPointerOut={() => (over.current = false)}
      onClick={(e) => {
        if (e.button === 0 && e.delta < 6) {
          e.stopPropagation();
          choose();
        }
      }}
    >
      <mesh position={[0.018, -0.026, 0.018]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.84, 1.11]} />
        <meshBasicMaterial transparent opacity={0.38} color="#180800" />
      </mesh>
      {active && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.001}>
          <planeGeometry args={[0.86, 1.14]} />
          <meshBasicMaterial color="#ffdb42" />
        </mesh>
      )}
      <Box w={0.81} h={0.027} d={1.08} color="#c48544" />
      <group position-y={0.015}>
        <Tile guest={g} active={active} />
      </group>
      {sitting &&
        Array.from({ length: g.left }, (_, i) => (
          <Disc key={i} x={-0.35} y={0.05 + Math.floor(i / 5) * 0.05} z={(i % 5) * 0.132 - 0.16} />
        ))}
    </group>
  );
}
function Mat({ p, i, props }: { p: P.View['players'][number]; i: number; props: Props }) {
  const mine = i === props.me;
  const hot = (id: string) => props.high.includes(id) || props.picked.includes(id);
  const click = (id: string) => (hot(id) ? props.select(id) : props.inspect(i));
  const [leather, stone] = useMemo(
    () =>
      ['#712415', '#e1b481'].map((col, i) =>
        paint(720, 460, (c) => {
          c.fillStyle = col;
          c.fillRect(0, 0, 720, 460);
          for (let n = 0; n < 64000; n++) {
            c.fillStyle = n % 2 ? '#ffdab51c' : '#3107001c';
            c.fillRect(Math.random() * 720, Math.random() * 460, Math.random() * 4, 2);
          }
          c.strokeStyle = i ? '#ffe2ab' : '#ba6e35';
          c.setLineDash(i ? [] : [7, 4]);
          c.lineWidth = 2;
          c.strokeRect(8, 8, 704, 444);
          const shade = c.createLinearGradient(0, 0, 0, 460);
          shade.addColorStop(0, '#2c060326');
          shade.addColorStop(0.5, '#ffb04d0b');
          shade.addColorStop(1, '#320b064d');
          c.fillStyle = shade;
          c.fillRect(0, 0, 720, 460);
        }),
      ),
    [],
  );
  useEffect(
    () => () => {
      leather.dispose();
      stone.dispose();
    },
    [leather, stone],
  );
  const width = p.seats.length === 4 ? 1 : 1.1;
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta < 6) props.inspect(i);
      }}
    >
      <Box w={4.78} d={3.5} h={0.04} color="#5e2119" />
      <Box w={4.67} d={3.39} y={0.025} h={0.014} color="#ce8b40" />
      <Box w={4.63} d={3.35} y={0.035} h={0.014} map={leather} />
      <Box w={width * p.seats.length + 0.23} d={1.61} y={0.048} z={-0.68} h={0.01} color="#41180c" />
      <Box w={width * p.seats.length + 0.17} d={1.52} y={0.103} z={-0.72} h={0.125} color="#be8857" />
      {p.seats.map((slot, j) => {
        const x = (j - (p.seats.length - 1) / 2) * width,
          id = 's' + j;
        return (
          <group
            key={j}
            position={[x, 0, -0.72]}
            onClick={(e) => {
              e.stopPropagation();
              if (e.delta < 6) mine ? click(id) : props.inspect(i);
            }}
          >
            <Box
              w={width - 0.05}
              h={0.024}
              y={0.17}
              d={1.42}
              color={mine && hot(id) ? '#ffbf05' : '#ac7445'}
            />
            <Box
              w={width - (mine && hot(id) ? 0.21 : 0.12)}
              h={0.02}
              y={0.185}
              d={mine && hot(id) ? 1.26 : 1.35}
              map={stone}
            />
            <mesh position-y={0.2} rotation-x={-Math.PI / 2}>
              <ringGeometry args={[0.19, 0.25, 32]} />
              <meshStandardMaterial color="#99613a" />
            </mesh>
            <mesh position-y={0.2}>
              <cylinderGeometry args={[0.194, 0.18, 0.01, 32]} />
              <meshBasicMaterial color="#31180e" />
            </mesh>
            {slot.map((g, k) => (
              <Piece
                key={g.id}
                g={g}
                sitting
                active={hot('g' + g.id)}
                x={0}
                y={0.225 + k * 0.09}
                z={slot.length === 2 ? k * 0.33 - 0.165 : 0}
                choose={() => click(mine && hot(id) ? id : 'g' + g.id)}
              />
            ))}
          </group>
        );
      })}
      {p.queue.map((g, j) => (
        <Piece
          key={g.id}
          g={g}
          x={(j - (p.queue.length - 1) / 2) * 0.9}
          z={0.89}
          y={0.067}
          active={hot('g' + g.id)}
          choose={() => click('g' + g.id)}
        />
      ))}
      {Array.from({ length: p.coins }, (_, j) => (
        <Disc
          gold
          key={j}
          x={p.seats.length === 4 ? 2.16 : 1.99}
          y={0.075 + 0.05 * (j % 10)}
          z={-1.22 + 0.33 * Math.floor(j / 10)}
        />
      ))}
    </group>
  );
}
export default function Table(props: Props) {
  const { game, focus, top, reset } = props;
  const places = layouts[game.players.length - 2].map((i) => spots[i]);
  return (
    <Canvas
      dpr={[1, 1.6]}
      camera={{ fov: 66, near: 0.04, far: 65 }}
      onContextMenu={(e) => e.preventDefault()}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#34180e']} />
      <Rig spot={places[focus]} top={top} reset={reset} />
      <Tavern />
      {game.players.map((p, i) => {
        const [x, z, r] = places[i];
        return (
          <group key={p.id} position={[x, 0, z]} rotation-y={r}>
            <Box z={3.04} y={-1} w={1.4} d={1.1} h={0.2} color="#8f4421" />
            {[-0.49, 0.49].flatMap((a) =>
              [-0.39, 0.39].map((b) => (
                <Box key={a + ':' + b} z={3.04 + b} x={a} y={-1.6} w={0.17} d={0.17} h={1} color="#531e0d" />
              )),
            )}
            <Mat p={p} i={i} props={props} />
          </group>
        );
      })}
      {['#192849', '#86201b'].map((color, i) => {
        const h = 0.025 + game.remaining[i] * 0.008;
        return (
          <group key={color} position={[i ? 1 : -1, 0, 0]}>
            {game.remaining[i] > 0 && (
              <>
                <Box w={0.81} d={1.08} h={h} y={h / 2} color="#bb8d58" />
                <group position-y={h + 0.002}>
                  <Tile back={color} label={i ? 'AKTION' : 'ROMA'} />
                </group>
              </>
            )}
            <group position={[i ? 1 : -1, 0.035, 0]}>
              {i
                ? game.lastCard && <Tile action={game.lastCard} label={P.tricks[game.lastCard][0]} />
                : game.lastGuest && <Tile guest={game.lastGuest} />}
            </group>
          </group>
        );
      })}
    </Canvas>
  );
}
