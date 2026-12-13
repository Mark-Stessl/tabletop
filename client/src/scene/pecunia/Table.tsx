import { Paper, Token } from './Materials';
import actions from '../../ui/pecunia/actions.jpg';
import { imageIndex } from '../../ui/pecunia/Actions';
import { useEffect, useMemo, useRef, useLayoutEffect, useState } from 'react';
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber';
import * as T from 'three';
import { pecunia as P } from '@tabletop/shared';
import { Box, paint, Tavern } from './Tavern';

import { portrait, guestName } from './guests';
type Props = {
  game: P.View;
  me: number;
  focus: number;
  top: boolean;
  reset: number;
  peek: (g: P.Guest | P.Trick) => void;
  inspect: (i: number) => void;
  select: (id: string) => void;
  high: string[];
  picked: string[];
};
import {
  type Seat,
  type Location,
  world,
  positions,
  origin,
  payouts,
  seatX,
  reduced,
  shortest,
  smooth,
} from './motion';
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
      scale = Math.max(1, 1.31 / aspect) * (1 + zoom);
    const a =
      start.current || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-dt * 8);
    start.current = false;
    const reach = Math.min(4.05, 2.95 * scale);
    const height = Math.sqrt((2.46 ** 2 + 2.95 ** 2) * scale ** 2 - reach ** 2);
    // Reserve room below the front edge of the queue for the hand and the narrow-screen inspector.
    const short = size.height <= 540;
    const portrait = !short && aspect <= 1.05;
    const reserved = short
      ? 72
      : portrait
        ? size.height < 740
          ? 204
          : 255
        : Math.max(114, size.height * 0.135 + 26);
    const bottom = Math.max(0.56, 1 - reserved / size.height);
    const queueAngle = Math.atan2(height - 0.05, reach - 1.425);
    const maxDrop = Math.atan((2 * bottom - 1) * Math.tan((33 * Math.PI) / 180));
    const tilt = Math.max(Math.atan2(height, reach) - 0.133, queueAngle - maxDrop);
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
  count = 1,
  active = false,
}: {
  guest?: P.Guest;
  back?: string;
  label?: string;
  action?: P.Trick;
  count?: number;
  active?: boolean;
}) {
  const symbols = useLoader(T.TextureLoader, actions).image as HTMLImageElement;
  const atlas = useLoader(T.TextureLoader, portrait(guest)).image as HTMLImageElement;
  const map = useMemo(
    () =>
      paint(480, 640, (c) => {
        c.scale(2, 2);
        const paper = c.createLinearGradient(0, 0, 200, 300);
        paper.addColorStop(0, back || '#efd7a1');
        paper.addColorStop(0.4, back || '#fff7df');
        paper.addColorStop(1, back || '#f4e1b5');
        c.fillStyle = paper;
        c.fillRect(0, 0, 240, 320);
        c.strokeStyle = active ? '#ffbf05' : back ? '#edb554' : '#95582f';
        c.lineWidth = active ? 7 : 2;
        c.beginPath();
        c.roundRect(6, 6, 228, 308, 11);
        c.stroke();
        if (back) {
          c.save();
          c.strokeStyle = '#ffde9238';
          c.lineWidth = 1;
          c.beginPath();
          c.roundRect(12, 12, 216, 296, 8);
          c.clip();
          for (let n = -320; n < 600; n += 18) {
            c.beginPath();
            c.moveTo(n, 0);
            c.lineTo(n + 320, 320);
            c.moveTo(n, 0);
            c.lineTo(n - 320, 320);
            c.stroke();
          }
          c.restore();
        }
        c.textAlign = 'center';
        c.fillStyle = back ? '#edb554' : '#35170f';
        if (guest) {
          const row = P.groups.indexOf(guest.group),
            col = guest.id % 4;
          const size = atlas.naturalWidth / 4;
          const ink = ['#751839', '#175154', '#813621', '#413766'][row];
          c.save();
          c.strokeStyle = ink;
          c.lineWidth = 2;
          c.beginPath();
          c.roundRect(12, 12, 216, 296, 8);
          c.stroke();
          c.fillStyle = ink;
          for (const x of [18, 222]) {
            c.fillRect(x - 2, 88, 4, 162);
            for (let i = 0; i < 13; i++) {
              c.save();
              c.translate(x, 94 + 12 * i);
              c.rotate(Math.PI / 4);
              c.fillRect(-3, -3, 6, 6);
              c.restore();
            }
          }
          c.fillStyle = '#956531';
          c.font = 'bold 14px Georgia';
          c.fillText('SPQR', 120, 33);
          c.beginPath();
          c.roundRect(26, 52, 188, 198, [94, 94, 0, 0]);
          c.strokeStyle = ink;
          c.lineWidth = 7;
          c.stroke();
          c.beginPath();
          c.roundRect(26, 52, 188, 198, [94, 94, 0, 0]);
          c.strokeStyle = '#c69454';
          c.lineWidth = 5;
          c.stroke();
          c.clip();
          c.globalCompositeOperation = 'multiply';
          c.drawImage(
            atlas,
            col * size,
            (row * atlas.naturalHeight) / 4,
            size,
            atlas.naturalHeight / 4,
            26,
            58,
            188,
            188,
          );
          c.restore();
          c.fillStyle = ink;
          c.strokeStyle = '#c39847';
          c.lineWidth = 2;
          const ribbon = new Path2D('M11 248L25 238H215L229 248V281L215 287H25L11 281Z');
          c.fill(ribbon);
          c.stroke(ribbon);
          for (const x of [51, 190]) {
            c.fillStyle = '#fff4d8';
            c.beginPath();
            c.roundRect(x - 37, 14, 74, 49, 10);
            c.fill();
            c.stroke();
          }
          c.fillStyle = '#35170f';
          c.font = 'bold 40px Georgia';
          c.fillText(String(guest.time), 34, 54);
          c.fillText(String(guest.fee), 175, 54);
          c.save();
          c.translate(66, 39);
          c.fillStyle = '#8c251b';
          c.fill(
            new Path2D(
              'M-10 -14H10V-11H8Q8 -4 3 0Q8 4 8 11H10V14H-10V11H-8Q-8 4 -3 0Q-8 -4 -8 -11H-10Z M-5 -10H5Q5 -6 0 -2Q-5 -6 -5 -10Z',
            ),
            'evenodd',
          );
          c.restore();
          c.fillStyle = '#e2ab2b';
          c.strokeStyle = '#94510d';
          c.lineWidth = 2;
          c.beginPath();
          c.arc(207, 39, 12, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.fillStyle = '#734412';
          c.font = 'bold 16px Georgia';
          c.fillText('S', 207, 45);
          c.fillStyle = '#ffefbe';
          c.font = 'bold 31px Georgia';
          c.fillText(guestName(guest), 120, 274, 192);
          c.fillStyle = ink;
          c.font = 'bold 17px Georgia';
          c.fillText(guest.group.toUpperCase().split('').join(' '), 120, 304, 193);
        } else {
          const icon = action ? imageIndex[action] : label === 'ROMA' ? 11 : 10;
          const w = symbols.naturalWidth / 4,
            h = symbols.naturalHeight / 3;
          c.save();
          if (back) {
            c.strokeStyle = '#e5b55d';
            c.lineWidth = 2;
            c.beginPath();
            c.roundRect(14, 14, 212, 292, 7);
            c.stroke();
            c.fillStyle = back;
            c.fillRect(20, 239, 200, 48);
            c.fillStyle = '#edb554';
            for (const x of [32, 208])
              for (const y of [32, 288]) {
                c.save();
                c.translate(x, y);
                c.rotate(Math.PI / 4);
                c.fillRect(-6, -6, 12, 12);
                c.restore();
              }
            c.beginPath();
            c.arc(120, 142, 88, 0, Math.PI * 2);
            c.clip();
          } else c.globalCompositeOperation = 'multiply';
          c.drawImage(symbols, w * (icon % 4), h * Math.floor(icon / 4), w, h, 26, 48, 188, 188);
          c.restore();
          if (action) {
            c.fillStyle = '#7d241b';
            c.fillRect(10, 236, 220, 53);
            c.fillStyle = '#ffedc8';
            c.font = 'bold 25px Georgia';
            c.fillText(label ?? '', 120, 270, 205);
            c.fillStyle = '#762d19';
            c.font = 'bold 17px Georgia';
            c.fillText('ACTIO', 120, 34);
            c.fillText(P.tricks[action][2] + '×', 205, 308);
          } else {
            c.font = 'bold 30px Georgia';
            c.fillText(label ?? '', 120, 275, 198);
          }
        }
      }),
    [symbols, action, atlas, guest?.id, guest?.time, guest?.fee, guest?.group, back, label, active],
  );
  useEffect(() => () => map.dispose(), [map]);
  return <Paper map={map} count={count} />;
}
function Disc({
  x,
  y,
  z,
  gold = false,
  origin,
  delay = 0,
}: {
  x: number;
  y: number;
  z: number;
  gold?: boolean;
  origin?: number;
  delay?: number;
}) {
  const ref = useRef<T.Group>(null);
  const progress = useRef(origin === undefined ? 1 : -delay);
  useFrame((_, dt) => {
    if (progress.current === 1) return;
    const t = (progress.current = reduced() ? 1 : Math.min(1, progress.current + Math.min(dt, 0.092) / 0.56));
    const object = ref.current!;
    object.visible = t >= 0;
    if (t < 0) return;
    const landing = Math.min(1, t / 0.78),
      bounce = Math.max(0, (t - 0.78) / 0.22);
    const arc = 4 * landing * (1 - landing),
      u = smooth(landing);
    object.position.set(
      T.MathUtils.lerp(origin!, x, u),
      T.MathUtils.lerp(0.32, y, landing) +
        0.086 * Math.abs(Math.sin(bounce * 2 * Math.PI)) * (1 - bounce) +
        arc * (0.54 + 0.12 * delay),
      T.MathUtils.lerp(-0.72, z, u) + arc * 0.13,
    );
    object.rotation.x =
      t === 1 ? 0 : landing * Math.PI * 2 + 0.14 * Math.sin(bounce * Math.PI * 2) * (1 - bounce);
    object.rotation.z = arc * 0.34;
  });
  return (
    <group ref={ref} visible={origin === undefined || reduced()} position={[x, y, z]}>
      <Token gold={gold} />
    </group>
  );
}
function Piece({
  at,
  source,
  peek,
  active,
  choose,
  leaving = false,
}: {
  at: Location;
  peek: Props['peek'];
  source?: ReturnType<typeof origin>;
  active: boolean;
  choose: () => void;
  leaving?: boolean;
}) {
  const ref = useRef<T.Group>(null),
    over = useRef(false);
  const { guest: g, x, y, z, yaw, slot, order } = at;
  const start = useRef(source?.pose ?? at);
  const flight = useRef({ age: 1, duration: 1, height: 0, turn: 0, delay: 0 });
  useLayoutEffect(() => {
    const obj = ref.current!;
    const placing = source?.kind === 'place';
    const prev = (start.current = placing
      ? source.pose
      : {
          x: obj.position.x,
          y: obj.position.y,
          z: obj.position.z,
          yaw: obj.rotation.y,
        });
    const distance = Math.hypot(x - prev.x, z - prev.z);
    const deal = source?.kind === 'deal';
    flight.current = {
      age: reduced() || distance < 0.001 ? 1 : 0,
      duration: placing ? 0.48 : distance > 3 ? 0.54 : 0.39,
      height: placing ? 0.16 : Math.min(1.05, 0.14 + distance * 0.19),
      turn: shortest(prev.yaw, yaw),
      delay: deal ? 0.49 + 0.045 * order : at.owner === -2 ? 0.07 : slot < 0 ? 0.12 : 0,
    };
  }, [x, y, z, yaw]);
  useFrame((_, dt) => {
    const obj = ref.current!,
      f = flight.current,
      prev = start.current;
    dt = Math.min(0.103, dt);
    f.delay -= dt;
    if (!leaving) obj.visible = f.age === 1 || f.delay <= 0 || source?.kind !== 'deal';
    if (f.delay < 0) f.age = Math.min(1, f.age + dt / f.duration);
    const t = f.age,
      u = smooth(t),
      lift = 4 * t * (1 - t);
    const lean = lift * (0.12 + (g.id % 4) * 0.025);
    obj.position.x = T.MathUtils.lerp(prev.x, x, u);
    obj.position.z = T.MathUtils.lerp(prev.z, z, u);
    if (t < 1) obj.position.y = T.MathUtils.lerp(prev.y, y, u) + lift * f.height;
    else
      obj.position.y =
        reduced() || leaving
          ? y
          : T.MathUtils.damp(
              obj.position.y,
              y + (over.current && !leaving ? 0.092 : active ? 0.045 : 0),
              22,
              dt,
            );
    obj.rotation.set(-lean, prev.yaw + f.turn * u, lean * (g.id % 2 ? 1 : -1) * 0.52, 'YXZ');
    if (leaving && t === 1) obj.visible = at.owner === -2;
  });
  return (
    <group
      ref={ref}
      position={useMemo<[number, number, number]>(
        () => [start.current.x, start.current.y, start.current.z],
        [],
      )}
      rotation-y={useMemo(() => start.current.yaw, [])}
      onPointerOver={(e) => {
        if (leaving || e.buttons || e.pointerType === 'touch') return;
        e.stopPropagation();
        over.current = true;
      }}
      onPointerOut={() => {
        over.current = false;
      }}
      onClick={(e) => {
        if (!leaving && e.button === 0 && e.delta < 6) {
          e.stopPropagation();
          peek(g);
          choose();
        }
      }}
    >
      <group position-y={0.004}>
        <Tile guest={g} active={active} />
      </group>
      {slot >= 0 &&
        !leaving &&
        Array.from({ length: g.left }, (_, i) => (
          <Disc key={i} x={-0.35} y={0.028 + Math.floor(i / 5) * 0.05} z={(i % 5) * 0.132 - 0.16} />
        ))}
    </group>
  );
}
// Keep card identity across seats and queues. Local coordinates would teleport on reparenting.
function Cards({ props, places, before }: { props: Props; places: Seat[]; before?: P.View }) {
  const { game, me, select, high, picked } = props;
  const here = useMemo(() => positions(game, places), [game]);
  const old = useMemo(() => (before ? positions(before, places) : null), [before]);
  const cards = [...here.values()];
  if (old && game.event === 'coins')
    for (const prev of old.values()) {
      if (!here.has(prev.guest.id))
        cards.push({
          ...prev,
          x: -2,
          y: 0.014,
          z: 0,
          yaw: 0,
          owner: game.lastGuest?.id === prev.guest.id ? -2 : -1,
        });
    }
  return (
    <>
      {cards.map((at) => {
        const id = 'g' + at.guest.id,
          seat = 's' + at.slot;
        const selected = high.includes(id) || picked.includes(id);
        const place = at.owner === me && high.includes(seat);
        const source = origin(at, old, before?.remaining[0] ?? 0);
        return (
          <Piece
            peek={props.peek}
            key={at.guest.id}
            at={at}
            source={source}
            leaving={at.owner < 0}
            active={selected || place}
            choose={() => (place ? select(seat) : selected ? select(id) : undefined)}
          />
        );
      })}
    </>
  );
}
// Draw face down so remote hands remain private. Only the public discard is shown face up.
function ActionFlight({ before, game, places }: { before: P.View; game: P.View; places: Seat[] }) {
  const draw = game.event === 'draw';
  const seat = world(places[before.current], 0, 0.21, 1.56);
  const from = draw ? { x: 1, y: 0.004 + before.remaining[1] * 0.008, z: 0, yaw: 0 } : seat;
  const to = draw ? seat : { x: 2, y: 0.017, z: 0, yaw: 0 };
  const ref = useRef<T.Group>(null),
    age = useRef(0);
  useFrame((_, dt) => {
    const obj = ref.current!;
    if (!obj || !obj.visible) return;
    const t = (age.current = Math.min(1, age.current + Math.min(0.1, dt) / 0.48)),
      u = smooth(t);
    obj.position.set(
      T.MathUtils.lerp(from.x, to.x, u),
      T.MathUtils.lerp(from.y, to.y, u) + 3.6 * t * (1 - t),
      T.MathUtils.lerp(from.z, to.z, u),
    );
    obj.rotation.set(
      -0.19 * Math.sin(Math.PI * t),
      from.yaw + shortest(from.yaw, to.yaw) * u,
      0.13 * Math.sin(Math.PI * t),
      'YXZ',
    );
    if (t === 1 && draw) obj.visible = false;
  });
  if (
    reduced() ||
    (!draw && !(game.event in P.tricks)) ||
    (draw && game.players[before.current].cards <= before.players[before.current].cards)
  )
    return null;
  return (
    <group ref={ref} position={[from.x, from.y, from.z]}>
      <group position-y={0.004}>
        {draw ? (
          <Tile back="#86201b" label="AKTION" />
        ) : (
          game.lastCard && <Tile action={game.lastCard} label={P.tricks[game.lastCard][0]} />
        )}
      </group>
    </group>
  );
}
function ReleasedMarkers({ before, game, places }: { before: P.View; game: P.View; places: Seat[] }) {
  const ref = useRef<T.Group>(null),
    age = useRef(0);
  const removed = useMemo(() => {
    const next = positions(game, places);
    return [...positions(before, places).values()].filter((a) => {
      const b = next.get(a.guest.id);
      return a.slot >= 0 && b && b.guest.left < a.guest.left;
    });
  }, [game.seq]);
  useFrame((_, dt) => {
    if (!ref.current || !ref.current.visible) return;
    age.current += Math.min(0.09, dt);
    ref.current.children.forEach((node, i) => {
      const t = T.MathUtils.clamp((age.current - 0.08 * i) / 0.34, 0, 1);
      node.position.y = 0.48 * t;
      const disc = node.children[0];
      disc.rotation.z = t * 1.35;
      disc.scale.setScalar(1 - t * t);
    });
    if (age.current > 0.34 + 0.08 * removed.length) ref.current.visible = false;
  });
  if (!removed.length || reduced()) return null;
  return (
    <group ref={ref}>
      {removed.map((a) => {
        const i = a.guest.left - 1,
          pos = world(
            [a.x, a.z, a.yaw],
            -0.35,
            a.y + 0.028 + Math.floor(i / 5) * 0.05,
            (i % 5) * 0.132 - 0.16,
          );
        return (
          <group key={a.guest.id} position={[pos.x, 0, pos.z]}>
            <group position-y={pos.y}>
              <Disc x={0} y={0} z={0} />
            </group>
          </group>
        );
      })}
    </group>
  );
}
function Mat({
  p,
  i,
  props,
  before,
}: {
  before?: P.View;
  p: P.View['players'][number];
  i: number;
  props: Props;
}) {
  const mine = i === props.me;
  const origins = payouts(before, props.game, i);
  const oldCount = before?.players[i].coins ?? p.coins;
  const hot = (id: string) => props.high.includes(id) || props.picked.includes(id);
  const click = (id: string) => (hot(id) ? props.select(id) : props.inspect(i));
  const [leather, stone] = useMemo(
    () =>
      ['#662115', '#eed8ac'].map((col, i) =>
        paint(720, 460, (c) => {
          c.fillStyle = col;
          c.fillRect(0, 0, 720, 460);
          for (let n = 0; n < 64000; n++) {
            c.fillStyle = n % 2 ? '#ffdab51c' : '#3107001c';
            c.fillRect(Math.random() * 720, Math.random() * 460, Math.random() * 4, 2);
          }
          if (i) {
            for (let n = 0; n < 16; n++) {
              c.beginPath();
              c.moveTo(n * 57 - 200, 0);
              for (let j = 1; j <= 46; j++)
                c.lineTo(n * 57 - 200 + 4 * j + 16 * Math.sin(n + j * 0.18) + 6 * Math.sin(n * j), 10 * j);
              c.strokeStyle = n % 2 ? '#80562b21' : '#fffbea66';
              c.lineWidth = (n % 4) + 1;
              c.stroke();
            }
            c.fillStyle = '#77522d';
            for (const x of [44, 676])
              for (const y of [32, 428]) {
                c.beginPath();
                c.arc(x, y, 10, 0, Math.PI * 2);
                c.fill();
              }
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
        const x = seatX(p.seats.length, j),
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
              <ringGeometry args={[0.19, 0.254, 48]} />
              <meshStandardMaterial color="#b38149" metalness={0.3} />
            </mesh>
            <mesh position-y={0.201} rotation-x={Math.PI / 2}>
              <torusGeometry args={[0.241, 0.012, 8, 48]} />
              <meshStandardMaterial color="#e7c182" metalness={0.35} />
            </mesh>
            <mesh position-y={0.2}>
              <cylinderGeometry args={[0.194, 0.18, 0.01, 32]} />
              <meshBasicMaterial color="#31180e" />
            </mesh>
          </group>
        );
      })}

      {Array.from({ length: p.coins }, (_, j) => (
        <Disc
          gold
          origin={origins[j - oldCount]}
          delay={Math.min(0.58, Math.max(0, j - oldCount) * 0.079)}
          key={j}
          x={p.seats.length === 4 ? 2.16 : 1.99}
          y={0.068 + 0.05 * (j % 10)}
          z={-1.22 + 0.33 * Math.floor(j / 10)}
        />
      ))}
    </group>
  );
}
export default function Table(props: Props) {
  const { game, focus, top, reset } = props;
  const [history, remember] = useState<{ now: P.View; before?: P.View }>({ now: game });
  if (game.seq !== history.now.seq)
    remember({ now: game, before: game.seq === history.now.seq + 1 ? history.now : undefined });
  const before = history.before;
  const discard = before && !reduced() && game.event in P.tricks ? before.lastCard : game.lastCard;
  const spent = before && game.event === 'coins' ? before.lastGuest : game.lastGuest;
  const places = layouts[game.players.length - 2].map((i) => spots[i]);
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.6]}
      camera={{ fov: 66, near: 0.04, far: 65 }}
      onContextMenu={(e) => e.preventDefault()}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#34180e']} />
      <Rig spot={places[focus]} top={top} reset={reset} />
      <Tavern />
      {before && <ActionFlight key={game.seq} before={before} game={game} places={places} />}
      {before && <ReleasedMarkers key={'markers' + game.seq} before={before} game={game} places={places} />}
      <Cards props={props} places={places} before={before} />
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
            <Mat before={before} p={p} i={i} props={props} />
          </group>
        );
      })}
      {['#192849', '#86201b'].map((color, i) => {
        const h = game.remaining[i] * 0.008;
        return (
          <group key={color} position={[i ? 1 : -1, 0, 0]}>
            {game.remaining[i] > 0 && (
              <group position-y={h}>
                <Tile count={game.remaining[i]} back={color} label={i ? 'AKTION' : 'ROMA'} />
              </group>
            )}
            <group
              position={[i ? 1 : -1, 0.01, 0]}
              onClick={(e) => {
                const face = i ? discard : spent;
                if (face && e.button === 0 && e.delta < 6) {
                  e.stopPropagation();
                  props.peek(face);
                }
              }}
            >
              {i
                ? discard && <Tile action={discard} label={P.tricks[discard][0]} />
                : spent && <Tile guest={spent} />}
            </group>
          </group>
        );
      })}
    </Canvas>
  );
}
